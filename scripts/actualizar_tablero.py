"""
Tablero «Cómo vamos»: ocho indicadores del país desde que empezó el gobierno (28 de julio de 2026).

Cuatro se piden a la API del BCRP (precios, PBI, empleo y dólar) y cuatro se calculan con los
archivos que ya descargan los otros robots (impuestos, presupuesto, deuda y leyes), así que este
script va después de ellos.

Salida: data/tablero.json. Si una serie del BCRP falla, se conserva la que ya estaba guardada.

Uso:  python scripts/actualizar_tablero.py
"""
import json
import re
import sys
import unicodedata

from comun import ahora_lima, guardar_json, http, leer_json

INICIO = "2026-07-28"   # empieza el gobierno
API = "https://estadisticas.bcrp.gob.pe/estadisticas/series/api/{codigo}/json/{desde}/{hasta}"
PAGINA = "https://estadisticas.bcrp.gob.pe/estadisticas/series/{tipo}/resultados/{codigo}/html"
MESES = {"ene": 1, "feb": 2, "mar": 3, "abr": 4, "may": 5, "jun": 6, "jul": 7, "ago": 8, "set": 9, "sep": 9, "oct": 10, "nov": 11, "dic": 12}

# id: (código, frecuencia, decimales)
SERIES = {
    "precios": ("PN01273PM", "mensuales", 1),   # IPC de Lima Metropolitana, variación en 12 meses
    "pbi": ("PN01728AM", "mensuales", 1),       # PBI, variación frente al mismo mes del año anterior
    "empleo": ("PN38063GM", "mensuales", 1),    # Tasa de desempleo de Lima, promedio móvil de tres meses
    "dolar": ("PD04638PD", "diarias", 3),       # Tipo de cambio interbancario, venta
}


def periodo_iso(nombre):
    """'Nov.2026' -> '2026-11'; '21.Dic.26' -> '2026-12-21'."""
    p = nombre.split(".")
    if len(p) == 2:
        return f"{p[1]}-{MESES[p[0].lower()[:3]]:02d}"
    return f"20{p[2]}-{MESES[p[1].lower()[:3]]:02d}-{int(p[0]):02d}"


def serie_bcrp(codigo, frecuencia, decimales, hoy):
    if frecuencia == "diarias":
        desde, hasta = f"{hoy.year - 1}-{hoy.month:02d}-01", hoy.isoformat()
    else:
        desde, hasta = f"{hoy.year - 2}-1", f"{hoy.year}-12"
    d = json.loads(http(API.format(codigo=codigo, desde=desde, hasta=hasta), timeout=60, intentos=3).decode("utf-8", "replace"))
    puntos = []
    for p in d["periods"]:
        try:
            puntos.append([periodo_iso(p["name"]), round(float(p["values"][0]), decimales)])
        except (ValueError, TypeError):  # «n.d.»: feriado o dato que aún no sale
            continue
    if not puntos:
        raise RuntimeError(f"la serie {codigo} llegó vacía")
    return puntos


def una_por_semana(puntos):
    """El dólar es diario: para el gráfico basta el último dato de cada semana."""
    from datetime import date
    sem = {}
    for f, v in puntos:
        sem[date.fromisoformat(f).isocalendar()[:2]] = [f, v]
    return [sem[k] for k in sorted(sem)]


def sin_tildes(s):
    return "".join(c for c in unicodedata.normalize("NFD", s.upper()) if unicodedata.category(c) != "Mn")


def es_ley(titulo):
    """Las resoluciones legislativas (permisos de viaje, ingreso de naves, reglamentos) no son leyes."""
    t = sin_tildes(titulo)
    return "RESOLUCION LEGISLATIVA" not in t and re.search(r"\bLEY\b", t) is not None


def main():
    ahora = ahora_lima()
    hoy = ahora.date()
    previo = (leer_json("tablero.json", {}) or {}).get("indicadores", {})
    ind = {}

    for clave, (codigo, frecuencia, dec) in SERIES.items():
        try:
            puntos = serie_bcrp(codigo, frecuencia, dec, hoy)
        except Exception as e:
            print(f"::warning::Tablero: no se pudo actualizar «{clave}» ({e}). Se conserva el dato anterior.")
            if clave in previo:
                ind[clave] = previo[clave]
            continue
        corte = INICIO if frecuencia == "diarias" else INICIO[:7]
        base = [p for p in puntos if p[0] <= corte][-1:]
        ultimo = puntos[-1]
        hace_un_anio = f"{int(ultimo[0][:4]) - 1}{ultimo[0][4:]}"
        anterior = [p for p in puntos if p[0] <= hace_un_anio][-1:]
        ind[clave] = {
            "base": base[0] if base else None, "ultimo": ultimo, "haceUnAnio": anterior[0] if anterior else None,
            "serie": una_por_semana(puntos) if frecuencia == "diarias" else puntos,
            "fuente": PAGINA.format(tipo=frecuencia, codigo=codigo),
        }

    # Impuestos: lo recaudado desde el primer mes completo del gobierno frente a los mismos meses de un año antes
    rec = leer_json("recaudacion.json", {}) or {}
    mes = {m["mes"]: m["total"] for m in rec.get("meses", [])}
    un_anio = lambda m: f"{int(m[:4]) - 1}{m[4:]}"
    del_gob = [m for m in sorted(mes) if m > INICIO[:7] and un_anio(m) in mes][-12:]
    if del_gob:
        total, antes = sum(mes[m] for m in del_gob), sum(mes[un_anio(m)] for m in del_gob)
        ind["impuestos"] = {
            "desde": del_gob[0], "hasta": del_gob[-1], "total": round(total, 1), "anterior": round(antes, 1),
            "variacion": round(100 * (total / antes - 1), 1), "serie": [[m, mes[m]] for m in sorted(mes)][-24:],
            "fuente": rec.get("fuente"),
        }

    # Presupuesto del año: cuánto se ha usado, y cuánto de obras y equipos
    pre = leer_json("presupuesto.json", {}) or {}
    tot = pre.get("total") or {}
    if tot.get("pim"):
        inv = next((g for g in pre.get("genericas", []) if sin_tildes(g["nombre"]) == "ADQUISICION DE ACTIVOS NO FINANCIEROS"), None)
        ind["presupuesto"] = {
            "anio": pre["anio"], "corte": pre["actualizado"][:10], "pim": tot["pim"], "dev": tot["dev"],
            "avance": round(100 * tot["dev"] / tot["pim"], 1),
            "inversion": round(100 * inv["dev"] / inv["pim"], 1) if inv and inv.get("pim") else None,
            "niveles": [[n["nombre"], round(100 * n["dev"] / n["pim"], 1)] for n in pre.get("niveles", []) if n.get("pim")],
            "fuente": pre.get("fuente"),
        }

    # Deuda: el último trimestre cerrado antes del gobierno es el segundo de 2026 (junio)
    deu = leer_json("deuda.json", {}) or {}
    puntos = [[f"20{t['periodo'][3:]}-{int(t['periodo'][1]) * 3:02d}", t["PN03371FQ"]] for t in deu.get("trimestres", [])]
    if puntos:
        ind["deuda"] = {"base": [p for p in puntos if p[0] < INICIO[:7]][-1], "ultimo": puntos[-1],
                        "serie": puntos[-13:], "fuente": deu.get("fuente")}

    # Leyes publicadas en El Peruano (sin contar resoluciones) y propuestas presentadas
    pro = leer_json("proyectos.json", {}) or {}
    if pro.get("proyectos"):
        publicadas = [p for p in pro["proyectos"] if "EL PERUANO" in sin_tildes(p["estado"])]
        leyes = [p for p in publicadas if es_ley(p["titulo"])]
        # Lo que Diputados aprueba y pasa al Senado recibe otro número: no se cuenta dos veces
        nuevas = [p for p in pro["proyectos"] if "REMITIDA POR LA CAMARA DE DIPUTADOS" not in sin_tildes(p["titulo"])]
        ind["leyes"] = {
            "corte": pro["actualizado"][:10], "leyes": len(leyes), "resoluciones": len(publicadas) - len(leyes),
            "propuestas": len(nuevas), "fuente": pro.get("fuente"),
            "lista": [[re.sub(r"^.*?DIPUTADOS\s*[-–]\s*", "", " ".join(p["titulo"].split()), flags=re.I), p["numero"]] for p in leyes],
        }

    guardar_json("tablero.json", {"actualizado": ahora.isoformat(timespec="minutes"), "inicio": INICIO, "indicadores": ind})
    for k, v in ind.items():
        print(f"  {k}: {({a: b for a, b in v.items() if a not in ('serie', 'fuente', 'niveles', 'lista')})}")


if __name__ == "__main__":
    sys.exit(main())
