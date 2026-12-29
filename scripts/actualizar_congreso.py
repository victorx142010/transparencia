"""
Asistencia a los Plenos del Senado y de la Cámara de Diputados.

Fuente: las ACTAS oficiales que cada cámara publica en PDF en su web
(senado.congreso.gob.pe y diputados.congreso.gob.pe). En cada acta figura:
  "se constató ... la asistencia de los siguientes senadores: A, B, C...
   CON LICENCIA OFICIAL, el senador X.  AUSENTES, los senadores Y, Z."
Esa lista se pasa solo al empezar. Muchos "ausentes" llegan después, así que se
cruza con las votaciones de la misma acta: quien votó, asistió.

Las actas ya leídas se guardan en data/congreso_sesiones.json para no volver
a descargarlas. El resumen para la web va en data/congreso.json.

Uso:  python scripts/actualizar_congreso.py
"""
import html
import io
import json
import re
import sys
from collections import defaultdict

from pypdf import PdfReader

from comun import ahora_lima, clave, guardar_json, http, leer_json

CAMARAS = {
    "senado": {"nombre": "Senado", "base": "https://senado.congreso.gob.pe", "miembro": "senador", "tipo": "senador"},
    "diputados": {"nombre": "Cámara de Diputados", "base": "https://diputados.congreso.gob.pe", "miembro": "diputad", "tipo": "diputado"},
}
# Nombres oficiales de las agrupaciones (las fichas solo traen el "slug")
NOMBRES_GRUPO = {
    "fuerza-popular": "Fuerza Popular", "juntos-por-el-peru": "Juntos por el Perú",
    "partido-del-buen-gobierno": "Partido del Buen Gobierno", "renovacion-popular": "Renovación Popular",
    "partido-civico-obras": "Partido Cívico Obras", "ahora-nacion": "Ahora Nación",
}
DISTRITOS = {"nacional-distrito-unico": "Distrito nacional único", "peruanos-en-el-exterior": "Peruanos en el extranjero",
             "peruanos-en-el-extranjero": "Peruanos en el extranjero", "provincia-constitucional-del-callao": "Callao",
             "san-martin": "San Martín", "junin": "Junín", "huanuco": "Huánuco", "apurimac": "Apurímac"}
DESDE = "2026-07-01T00:00:00"  # inicio del Congreso bicameral
# Nombres de archivo de actas: "11_28.oct_.2026sen.pdf", "09-0622.oct_.2026-CD.pdf"
PATRON_ACTA = re.compile(r"^\d{1,3}[-_]\d{1,4}\.[a-z]+_?\.\d{4}(sen|senado|-cd|cd)(-\d+)?\.pdf$")
MESES = {m: i for i, m in enumerate(
    ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO",
     "SETIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"], 1)}
MESES["SEPTIEMBRE"] = 9


def listar_pdfs(base):
    pagina, out = 1, []
    while True:
        url = (f"{base}/wp-json/wp/v2/media?mime_type=application/pdf&per_page=100&page={pagina}"
               f"&after={DESDE}&_fields=id,date,source_url")
        try:
            lote = json.loads(http(url))
        except Exception as e:  # página fuera de rango devuelve 400
            if pagina > 1:
                break
            raise e
        if not lote:
            break
        out.extend(lote)
        pagina += 1  # WordPress a veces devuelve <100 aunque haya más páginas
    return out


def texto_pdf(contenido, paginas=8):
    r = PdfReader(io.BytesIO(contenido))
    t = "\n".join((p.extract_text() or "") for p in r.pages[:paginas])
    t = re.sub(r"\s+", " ", t)
    # Quitar notas al pie que caen en medio de las listas
    t = re.sub(r"\d{1,2} Enlace del video de la sesi[oó]n:\s*\S+", " ", t)
    # Quitar encabezados de página que cortan las listas de nombres
    return re.sub(r"DEPARTAMENTO DE RELATOR[IÍ]A, AGENDA Y ACTAS .{0,140}?- \d+ -", " ", t)


def separar_nombres(s):
    s = s.split(".")[0]  # la lista termina en el primer punto
    # "el senador", "los diputados" (el PDF a veces parte palabras: "s enador")
    s = re.sub(r"^\s*(?:el|la|los|las)\s+(?:señor(?:es|as|a)?\s+)?(?:s\s?e\s?n\s?a\s?d\s?o\s?r\w*|d\s?i\s?p\s?u\s?t\s?a\s?d\w*)\s*",
               "", s, flags=re.I)
    s = s.strip(" .;:")
    if not s:
        return []
    partes = re.split(r",\s*|\s+y\s+(?=[A-ZÁÉÍÓÚÑ])", s)
    return [re.sub(r"\s+", " ", p).strip(" .") for p in partes if len(clave(p)) >= 4]


def parsear_acta(t, miembro):
    m = re.search(r"ACTA DE LA (\d{1,3})\s*\.?\s*[aªº°]?\s*SESI[OÓ]N", t)
    if not m:
        return None
    numero = int(m.group(1))
    # "28 DE OCTUBRE DE 2026" o "6 Y JUEVES 22 DE OCTUBRE DE 2026" (se toma el primer día)
    f = re.search(r"(\d{1,2})(?: Y [A-ZÁÉÍÓÚ]+ \d{1,2})? DE ([A-ZÁÉÍÓÚ]+) DE (20\d\d)", t[m.start():m.start() + 600])
    fecha = None
    if f and f.group(2) in MESES:
        fecha = f"{f.group(3)}-{MESES[f.group(2)]:02d}-{int(f.group(1)):02d}"

    # Senado: "la asistencia de los siguientes senadores:"
    # Diputados: "la presencia de los diputados siguientes:"
    ini = re.search(rf"(?:asistencia|presencia) de l[oa]s (?:siguientes )?{miembro}\w*(?: siguientes)?\s*:", t, re.I)
    if not ini:
        return None
    resto = t[ini.end():]
    fin = re.search(r"Se registr[oó]|Registrad[ao]|se inici[oó] la sesi[oó]n|con el qu[oó]rum", resto, re.I)
    bloque = resto[: fin.start() if fin else 4000]
    despues = resto[fin.start(): fin.start() + 1200] if fin else ""

    # Separar por marcadores en mayúsculas: "CON LICENCIA OFICIAL,", "AUSENTES,", "SUSPENDIDOS,"…
    trozos = re.split(r"((?:CON LICENCIA[A-ZÁÉÍÓÚ ]*|AUSENTES?|SUSPENDID[OA]S?|EN COMISI[OÓ]N[A-ZÁÉÍÓÚ ]*)\s*,)", bloque)
    estado = {}
    for n in separar_nombres(trozos[0]):
        estado[clave(n)] = ("presente", n)
    for k in range(1, len(trozos) - 1, 2):
        marca = trozos[k].upper()
        tipo = "ausente" if marca.startswith("AUSENTE") else "licencia" if "LICENCIA" in marca else "otro"
        for n in separar_nombres(trozos[k + 1]):
            estado[clave(n)] = (tipo, n)

    # Quien preside la sesión no figura en la lista pero está presente.
    antes = t[max(0, ini.start() - 700): ini.start() + 50]
    p = re.search(r"bajo la Presidencia de(?:l|\s+la)\s+\w+\s+(.+?)(?:\s+e integrando|,)", antes)
    if p:
        n = p.group(1).strip()
        estado[clave(n)] = ("presente", n)
    # "Presidida por el senador Miguel Ángel Torres Morales" -> "Torres Morales"
    pres = re.search(r"Presidida por (?:el|la|los|las) \w+ (.{5,160}?) -=o=-", t[:ini.start()])
    if pres:
        for completo in re.split(r"\s+y\s+|,\s*", pres.group(1)):
            n = " ".join(completo.split()[-2:])
            if len(n.split()) == 2:
                estado.setdefault(clave(n), ("presente", n))
    # "integrando la Mesa Directiva los senadores A y B, se constató…" / "…, el PRESIDENTE"
    mesa = re.search(r"integrando la Mesa Directiva (?:el|la|los|las) \w+ (.{5,200}?), (?:el PRESIDENTE|se constat|se registr)", antes)
    if mesa:
        for n in separar_nombres(mesa.group(1)):
            estado[clave(n)] = ("presente", n)
    # Asistencias registradas después: "Se registró la asistencia de 35 senadores, más los
    # senadores A, B y C, cuya constancia dejó la Presidencia" / "más la asistencia del senador X"
    for post in re.finditer(rf"más (?:la asistencia )?(?:de )?(?:l[oa]s|el|la|del)\s+{miembro}\w*\s+(.+?)(?:,\s*(?:cuya|según|quien)|\.)", despues):
        for n in separar_nombres(post.group(1)):
            estado[clave(n)] = ("presente", n)
    for post in re.finditer(rf"[Cc]on posterioridad[^.]{{0,120}}?asistencia\s+(?:de\s+)?(?:l[oa]s?|el)\s+{miembro}\w*\s+([^.]+)\.", despues):
        for n in separar_nombres(post.group(1)):
            estado[clave(n)] = ("presente", n)

    if len(estado) < 20:
        return None
    return {"numero": numero, "fecha": fecha, "estado": {k: list(v) for k, v in estado.items()}}


# Encabezados de las listas de voto: "SENADORES QUE VOTARON A FAVOR:", "SENADORA QUE VOTÓ EN ABSTENCIÓN:",
# "DIPUTADO QUE SE ABSTUVO:" (y erratas de las actas como "VOTRON" o "SEABSTUVO").
CABEZA_VOTO = re.compile(r"(?:SENADOR\w*|DIPUTAD\w*)\s+QUE\s+(?:VOT\w*\s+(A\s+FAVOR|EN\s+CONTRA|EN\s+ABSTENCI[OÓ]N)|SE\s*ABST\w*)\s*:")
MARCA_VOTACION = re.compile(r"(?:REGISTRO\s+DIGITAL\s+DE\s+(?:LA\s+)?VOTACI[OÓ]N|VOTACI[OÓ]N\s+DIGITAL)\s+(?:DE LA |DEL |DE LOS |DE LAS |DE )?")
# "dejó constancia del voto a favor de los senadores A y B, y el voto en contra del senador C."
VOTO_APARTE = re.compile(r"votos?\s+(?:(a\s+favor|en\s+contra|en\s+abstenci[oó]n)\s+)?(?:del|de\s+l[oa]s?)\s+(?:senador|diputad)\w*\s+(.{4,400}?)(?=\.|,\s*(?:cuy|seg[uú]n|y\s+(?:el|del)\s+voto)|\s+y\s+(?:el|del)\s+voto|$)")


def grupo_voto(texto):
    t = (texto or "abst").upper()
    return "favor" if "FAVOR" in t else "contra" if "CONTRA" in t else "abstencion"


def lista_de_voto(t, m):
    """Nombres que siguen a un encabezado de voto y posición donde termina la lista."""
    resto = t[m.end(): m.end() + 5000]
    corte = re.search(r"\.\s|\s-\S*\s|(?:SENADOR\w*|DIPUTAD\w*)\s+QUE\s+", resto)
    fin = corte.start() if corte else 3000
    # Descarta trozos de notas al pie o de prosa que no son apellidos
    nombres = [n for n in separar_nombres(resto[:fin]) if len(n) <= 45 and n[0].isupper() and not re.search(r"\d|Presiden|Consejo", n)]
    return nombres, m.end() + fin


def parsear_votaciones(t, miembro):
    """Lee cada votación digital del acta: tema y quiénes votaron a favor, en contra o se abstuvieron."""
    votos = []
    marcas = list(MARCA_VOTACION.finditer(t))
    for k, m in enumerate(marcas):
        limite = marcas[k + 1].start() if k + 1 < len(marcas) else m.end() + 15000
        seg = t[m.end():limite]
        cabezas = list(CABEZA_VOTO.finditer(seg))
        if not cabezas or cabezas[0].start() > 1500:
            continue
        titulo = re.sub(r"\s+", " ", seg[:cabezas[0].start()]).strip(" .-")
        grupos, fin = {}, 0
        for c in cabezas:
            g = grupo_voto(c.group(1))
            if g in grupos:  # empieza otra votación sin encabezado propio
                break
            grupos[g], fin = lista_de_voto(seg, c)
        # Votos que la Presidencia deja constancia justo después de las listas
        cola = seg[fin: fin + 700]
        aviso = re.search(r"constancia\s+del", cola[:260])
        if aviso:
            for x in VOTO_APARTE.finditer(cola[aviso.start():].split(".")[0] + "."):
                if x.group(1):
                    grupos.setdefault(grupo_voto(x.group(1)), []).extend(separar_nombres(x.group(2)))
        grupos = {g: grupos.get(g, []) for g in ("favor", "contra", "abstencion")}
        if sum(len(v) for v in grupos.values()) >= 10:
            filas = {}
            for g, v in grupos.items():
                filas[g] = list({clave(n): [clave(n), n] for n in v}.values())
            votos.append({"titulo": titulo[:300], **filas})
    return votos


# Frases del acta que prueban que alguien estuvo aunque no figure al pasar lista:
#   "Se registró la asistencia de 38 senadores, considerando a los senadores A y B…"
#   "…49 votos a favor, considerando el voto a favor de la senadora C, según indicó la Presidencia"
#   "Asumió la Presidencia el senador D" · "Presidida por los senadores E y F"
PRUEBAS = re.compile(r"(?:asistencia|presencia)\s+(?:de\s+[\d ]+(?:senador|diputad|parlament)|oral|y\s+del\s+voto|de(?:l|\s+l[oa]s?)\s+(?:sen|dip))[^.]{0,500}"
                     r"|(?:considerando|m[aá]s|inclu\w+|constancia\s+del?)\s+(?:el|la|los|las)?\s*(?:votos?|presencia|asistencia)[^.]{0,500}"
                     r"|asumi[oó]\s+la\s+Presidencia[^.;]{0,90}", re.I)


def corregir_con_votos(acta, t):
    """El acta solo pasa lista al empezar: quien llega después figura "AUSENTE" aunque vote ese día.
    Si alguien ausente o con licencia aparece votando, presidiendo, interviniendo en el debate (el
    acta escribe a los oradores en MAYÚSCULAS) o anotado por la Presidencia, sí asistió: pasa a "tarde".
    Si el acta no trae ninguna lista de votos no se puede saber: la sesión queda como no comprobable."""
    votaron, listas = set(), 0
    for c in CABEZA_VOTO.finditer(t):
        nombres, _ = lista_de_voto(t, c)
        listas += 1
        votaron |= {clave(n) for n in nombres}
    acta["comprobable"] = listas > 0
    sesion = t[max(0, t.find("AUSENTE")):]  # lo que viene después de pasar lista
    preside = re.search(r"Presidida por .{5,200}?-=o=-", t)
    pruebas = " | ".join([m.group() for m in PRUEBAS.finditer(sesion)] + ([preside.group()] if preside else []))
    for k, (tipo, nombre) in acta["estado"].items():
        if tipo in ("ausente", "licencia"):
            # Los apellidos a veces van abreviados en una de las dos listas
            patron = lambda n: r"\b" + r"\s*".join(re.escape(x) for x in n.replace(" ", "")) + r"\b"
            hablo = re.search(patron(nombre.upper()), sesion) or re.search(patron(nombre), pruebas, re.I)
            if hablo or k in votaron or any(len(v) >= 9 and (v.startswith(k) or k.startswith(v)) for v in votaron):
                acta["estado"][k] = ["tarde", nombre]


def nombre_slug(slug, tabla=None):
    if tabla and slug in tabla:
        return tabla[slug]
    menores = {"de", "del", "la", "las", "los", "el", "y", "por"}
    return " ".join(p if i and p in menores else p.capitalize() for i, p in enumerate(slug.split("-")))


def listar_integrantes(base, tipo):
    """Fichas oficiales de cada senador/diputado: bancada, partido por el que postuló y distrito electoral.
    Vienen como etiquetas del WordPress de cada cámara ("grupo_parlamentario-fuerza-popular", …)."""
    pagina, fichas = 1, []
    while True:
        try:
            lote = json.loads(http(f"{base}/wp-json/wp/v2/{tipo}?per_page=100&page={pagina}&_fields=title,link,class_list", intentos=2))
        except Exception:
            if pagina > 1:
                break
            raise
        if not lote:
            break
        fichas.extend(lote)
        pagina += 1
    out = []
    for f in fichas:
        etq = {}
        for c in f.get("class_list", []):
            for t in ("grupo_parlamentario", "partido_politico", "distrito_electoral", "condicion"):
                if c.startswith(t + "-"):
                    etq[t] = c[len(t) + 1:]
        titulo = html.unescape(f["title"]["rendered"])
        apellidos, _, nombres = titulo.partition(",")
        if "condicion" in etq and etq["condicion"] not in ("en-ejercicio", "electo"):
            continue  # p. ej. suspendidos o reemplazados
        bancada = etq.get("grupo_parlamentario") or etq.get("partido_politico")
        out.append({
            "apellidos": apellidos.strip(), "nombres": nombres.strip(), "url": f.get("link"),
            "bancada": nombre_slug(bancada, NOMBRES_GRUPO) if bancada else "Sin bancada",
            "partido": nombre_slug(etq["partido_politico"], NOMBRES_GRUPO) if etq.get("partido_politico") else None,
            "distrito": nombre_slug(etq["distrito_electoral"], DISTRITOS) if etq.get("distrito_electoral") else None,
        })
    return out


def emparejar(integrantes, nombre):
    """Busca la ficha de alguien de las actas ("Duarte Patiño de Pezet") por sus apellidos."""
    k = clave(nombre)
    exactos = [p for p in integrantes if clave(p["apellidos"]) == k]
    if len(exactos) == 1:
        return exactos[0]
    # Apellidos abreviados en una de las dos fuentes ("Duarte" ↔ "Duarte Patiño de Pezet")
    parecidos = [p for p in integrantes if clave(p["apellidos"]).startswith(k) or k.startswith(clave(p["apellidos"]))]
    return parecidos[0] if len(parecidos) == 1 else None


def main():
    cache = leer_json("congreso_sesiones.json", {"procesados": {}, "sesiones": {}})
    if cache.get("version") != 3:  # versión 3: cruza la lista inicial con los votos (se reprocesan las actas)
        cache = {"version": 3, "procesados": {}, "sesiones": {}}
    for cid, cam in CAMARAS.items():
        print(f"== {cam['nombre']}")
        pdfs = listar_pdfs(cam["base"])
        candidatos = [p for p in pdfs if PATRON_ACTA.match(p["source_url"].rsplit("/", 1)[-1].lower())]
        print(f"  {len(pdfs)} PDFs publicados, {len(candidatos)} parecen actas")
        for p in sorted(candidatos, key=lambda x: x["date"]):
            url = p["source_url"]
            if url in cache["procesados"]:
                continue
            try:
                contenido = http(url, timeout=120)
                acta = parsear_acta(texto_pdf(contenido), cam["miembro"])
                if acta:
                    completo = texto_pdf(contenido, paginas=400)
                    acta["votos"] = parsear_votaciones(completo, cam["miembro"])
                    corregir_con_votos(acta, completo)
            except Exception as e:
                print(f"  ! {url}: {e}")
                continue
            if not acta:
                cache["procesados"][url] = None
                print(f"  - sin lista de asistencia: {url}")
                continue
            llave = f"{cid}-{acta['numero']}"
            acta.update(camara=cid, url=url)
            cache["sesiones"][llave] = acta  # una versión más nueva reemplaza a la anterior
            cache["procesados"][url] = llave
            c = defaultdict(int)
            for tipo, _ in acta["estado"].values():
                c[tipo] += 1
            print(f"  + sesión {acta['numero']} ({acta['fecha']}): {dict(c)}, {len(acta.get('votos', []))} votaciones")
    guardar_json("congreso_sesiones.json", cache)

    # ---------- Resumen para la web ----------
    salida = {"actualizado": ahora_lima().isoformat(timespec="minutes"), "camaras": {}}
    for cid, cam in CAMARAS.items():
        sesiones = sorted((s for s in cache["sesiones"].values() if s["camara"] == cid),
                          key=lambda s: (s["fecha"] or "", s["numero"]))
        # Unificar apellidos abreviados ("Andrade Salguero" -> "Andrade Salguero de Alvarez")
        llaves = {k for s in sesiones for k in s["estado"]}
        alias = {}
        for k in llaves:
            largos = [o for o in llaves if o != k and o.startswith(k)]
            if len(largos) == 1:
                alias[k] = largos[0]
        personas = {}
        for s in sesiones:
            for k, (tipo, nombre) in s["estado"].items():
                k = alias.get(k, k)
                # "presente" cuenta a todos los que asistieron; "tarde" dice cuántas de esas veces llegó después de la lista
                p = personas.setdefault(k, {"nombre": nombre, "presente": 0, "tarde": 0, "licencia": 0, "ausente": 0, "otro": 0})
                if s.get("comprobable"):
                    p["presente" if tipo == "tarde" else tipo] += 1
                    p["tarde"] += tipo == "tarde"
                if nombre.count(" ") < p["nombre"].count(" "):  # el PDF a veces parte palabras
                    p["nombre"] = nombre
        lista = []
        for p in personas.values():
            total = p["presente"] + p["licencia"] + p["ausente"] + p["otro"]
            p["sesiones"] = total
            p["pct"] = round(100 * p["presente"] / total, 1) if total else 0
            lista.append(p)
        lista.sort(key=lambda p: (p["pct"], -p["ausente"]))
        resumen = [{"numero": s["numero"], "fecha": s["fecha"], "url": s["url"],
                    "comprobable": bool(s.get("comprobable")),
                    "presentes": sum(1 for t, _ in s["estado"].values() if t in ("presente", "tarde")),
                    "tarde": sum(1 for t, _ in s["estado"].values() if t == "tarde"),
                    "licencias": sum(1 for t, _ in s["estado"].values() if t == "licencia"),
                    "ausentes": sum(1 for t, _ in s["estado"].values() if t == "ausente")} for s in sesiones]
        # Votaciones nominales: se guardan los nombres tal como se muestran en la lista de asistencia
        nombre_de = {k: p["nombre"] for k, p in personas.items()}
        votaciones = []
        conteo = defaultdict(lambda: {"favor": 0, "contra": 0, "abstencion": 0})
        for s in sesiones:
            for v in s.get("votos", []):
                fila = {"sesion": s["numero"], "fecha": s["fecha"], "url": s["url"], "titulo": v["titulo"]}
                for g in ("favor", "contra", "abstencion"):
                    ks = [alias.get(k, k) for k, _ in v[g]]
                    fila[g] = [nombre_de.get(k, n) for k, (_, n) in zip(ks, v[g])]
                    for k in ks:
                        conteo[k][g] += 1
                votaciones.append(fila)
        for k, p in personas.items():
            p["votos"] = conteo.get(k, {"favor": 0, "contra": 0, "abstencion": 0})
        salida["camaras"][cid] = {"nombre": cam["nombre"], "sesiones": resumen, "miembros": lista,
                                  "votaciones": votaciones[::-1], "fuente": cam["base"]}

        # ---------- Composición: bancada y partido de cada integrante ----------
        try:
            integrantes = listar_integrantes(cam["base"], cam["tipo"])
        except Exception as e:
            print(f"  ! no se pudo leer la lista de integrantes: {e}")
            previo = (leer_json("congreso.json", {}) or {}).get("camaras", {}).get(cid, {})
            integrantes = previo.get("integrantes") or []
        for p in lista:
            ficha = emparejar(integrantes, p["nombre"])
            if ficha:
                p["bancada"] = ficha["bancada"]
                ficha["clave"] = clave(p["nombre"])  # para enlazar con su asistencia
        sin = [p["nombre"] for p in lista if "bancada" not in p]
        if sin:
            print(f"  ! sin bancada identificada: {', '.join(sin)}")
        print(f"  {len(integrantes)} integrantes con bancada")
        salida["camaras"][cid]["integrantes"] = sorted(integrantes, key=lambda x: clave(x["apellidos"]))
    guardar_json("congreso.json", salida)


if __name__ == "__main__":
    sys.exit(main())
