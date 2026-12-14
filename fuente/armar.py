"""Conecta la miniapp de comandas con la carta.
Lee de la carta productos, precios, agotados, mesas y propina. Los perfiles ya no: desde la 0018 (30 nov 2026)
salen en vivo de la nómina de la app (D-13) y perfiles.json quedó en _RESPALDOS/.
Deja dos salidas:
  sincronizar.sql  ->  se aplica en la base de la miniapp (Supabase). Precios y agotados quedan al día sin tocar la página.
  sitio/index.html ->  la miniapp lista para publicar.
Uso: python armar.py"""
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

from lxml import html as lh

AQUI = Path(__file__).resolve().parent
CARTA = AQUI.parent / "propuesta_personalidad_22oct2026"
ICONOS = AQUI.parent / "pwa" / "sitio" / "icons"
CARTA_URL = "https://carta.rootslagoscafe.com/"  # la carta app en su dominio propio (14 nov 2026). Antes: https://joserdpcafe-ai.github.io/roots-carta/, que ahora lleva sola a esta. Antes: el artefacto https://claude.ai/artifact/2mk9EBiPLbB2VGcHkgL2NT, que queda de respaldo
API_URL = "https://kxmnnrdfmobzcaomlsjs.supabase.co"
API_LLAVE = (AQUI / "llave_publica.txt").read_text(encoding="utf8").strip()  # pública por diseño: solo deja llamar funciones


def q(s):
    return "'" + str(s).replace("'", "''") + "'"


sys.path.insert(0, str(AQUI.parent))
from carta_datos import exigir_ley, leer_carta  # noqa: E402  (un solo lector de la carta: CARTA/carta_datos.py)

salida = leer_carta(CARTA)

# Ley de Roots (14 nov 2026): el precio es el de DataE. El freno vive en carta_datos.exigir_ley.
estado_ley, aviso_ley = exigir_ley(salida)
if estado_ley == "no_cumple":
    sys.exit("NO SE ARMA COMANDAS. " + aviso_ley)
print(("AVISO: " if estado_ley == "sin_comparar" else "") + aviso_ley)

cw = (CARTA / "_fuente" / "cuenta_whatsapp.html").read_text(encoding="utf8")
wa = re.search(r"var WA = '(\d+)'", cw).group(1)
tasa = re.search(r"TASA = ([0-9.]+)", cw).group(1)
mesas = json.loads(re.search(r"var MESAS = (\[\[.*?\]\]);", cw).group(1).replace("'", '"'))

# Perfiles: desde la 0018 (30 nov 2026, D-13) no salen de aquí. El paquete NO lleva la llave "perfiles": así
# app.sincronizar no toca a nadie y el perfil sigue a la nómina de la app (disparador nomina_personal_a_perfil).


version = hashlib.sha1(json.dumps([salida, mesas, tasa], ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:10]

# ---------- sincronizar.sql ----------
orden = 0
filas_mesas = []
for grupo, base, cant in mesas:
    for i in range(1, cant + 1):
        orden += 1
        filas_mesas.append({"n": f"{base} {i}", "g": grupo, "o": orden})
datos = {
    "v": version, "tasa": float(tasa), "url": CARTA_URL,
    "productos": [{"k": i["k"], "c": c["c"], "co": ci, "o": oi, "n": i["n"], "p": i["p"], "a": i["a"], "x": i["x"], "t": i["t"]}
                  for ci, c in enumerate(salida) for oi, i in enumerate(c["items"])],
    "mesas": filas_mesas,
}
# Parte del dueño: formularios de nota (de las plantillas de la bóveda) y botones. Van a la base, detrás de su sesión; nunca a sitio/.
# Si la bóveda no se puede leer, se omiten y la base conserva lo último que tenía.
RAIZ = AQUI.parent.parent
sys.path.insert(0, str(RAIZ / "_AUTOMATIZACION"))
try:
    import notas_zk
    datos["plantillas"] = [{"tipo": f["tipo"], "orden": f["orden"], "nombre": f["nombre"], "para_que": f["para_que"], "form": f}
                           for f in notas_zk.todos_formularios()]
except Exception as e:  # noqa: BLE001
    print("AVISO: sin formularios de nota (", e, ")")
try:
    rutas = json.loads((RAIZ / "_AUTOMATIZACION" / "rutas.json").read_text(encoding="utf8"))
    enlaces = []
    for i, e in enumerate(json.loads((AQUI / "enlaces.json").read_text(encoding="utf8"))["enlaces"]):
        url = e.get("url") or "https://docs.google.com/spreadsheets/d/%s/edit" % rutas["sheets"][e["sheet"]]["id"]
        enlaces.append({"orden": i, "grupo": e["grupo"], "nombre": e["nombre"], "url": url})
    datos["enlaces"] = enlaces
except Exception as e:  # noqa: BLE001
    print("AVISO: sin enlaces (", e, ")")

# Freno (auditoría de la 0018, 30 nov 2026): el paquete ya no lleva perfiles. Contra el app.sincronizar de antes de la 0018
# eso apagaría a todo el personal, así que el archivo se detiene solo si la base no tiene la 0018.
GUARDIA_0018 = ("do $guardia$ begin\n"
                "  if to_regprocedure('app.perfil_desde_nomina(text, jsonb, boolean)') is null then\n"
                "    raise exception 'ALTO: la base no tiene la 0018. Este paquete ya no lleva perfiles y apagaría a todo el personal. Pegue primero la 0018.';\n"
                "  end if;\n"
                "end $guardia$;\n")
(AQUI / "sincronizar.sql").write_text(
    GUARDIA_0018 + "select app.sincronizar(" + q(json.dumps(datos, ensure_ascii=False, separators=(",", ":"))) + "::jsonb);\n", encoding="utf8")

# ---------- sitio ----------
sitio = AQUI / "sitio"
(sitio / "icons").mkdir(parents=True, exist_ok=True)
for ico in ("apple-touch-180.png", "favicon-32.png", "icon-192.png", "icon-512.png", "icon-maskable-512.png"):
    shutil.copy2(ICONOS / ico, sitio / "icons" / ico)
# Personalidad Roots (5 nov 2026): el logo y las láminas de la marca, tal como los usa la carta. Salen de MERCADEO/MARCA; nada se dibuja aquí.
MARCA = AQUI.parent.parent / "MERCADEO" / "MARCA"
(sitio / "fonts").mkdir(exist_ok=True)  # las letras van dentro: sin señal no cambian (14 nov 2026)
for letra in ("figtree-latin-normal.woff2", "gloock-latin-400-normal.woff2"):
    shutil.copy2(AQUI.parent / "pwa" / "fuente" / "fonts" / letra, sitio / "fonts" / letra)
(sitio / "img").mkdir(exist_ok=True)
from PIL import Image  # noqa: E402
with Image.open(MARCA / "logo-roots-lagos-sin-fondo-1254.png") as _lg:  # sin el disco negro (14 nov 2026, orden de Roots)
    _lg.convert("RGBA").resize((240, 240), Image.LANCZOS).save(sitio / "img" / "logo-roots.webp", quality=90, method=6)
shutil.copy2(MARCA / "personalidad" / "laminas" / "granos-negro.svg", sitio / "img" / "granos-negro.svg")
(sitio / ".nojekyll").write_text("", encoding="utf8")
(sitio / "manifest.webmanifest").write_text(json.dumps({
    "name": "RootsTool", "short_name": "RootsTool", "lang": "es", "description": "RootsTool: comandas, caja y turnos de Roots Lagos Café.", "start_url": "./", "scope": "./", "display": "standalone",
    "background_color": "#000000", "theme_color": "#000000",
    "icons": [
        {"src": "icons/icon-192.png", "sizes": "192x192", "type": "image/png"},
        {"src": "icons/icon-512.png", "sizes": "512x512", "type": "image/png"},
        {"src": "icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
    ],
}, ensure_ascii=False, indent=2), encoding="utf8")

# La pantalla vive partida en modulos/ (18 nov 2026): un archivo por módulo, en el orden de su número. Aquí solo se juntan.
_mods = sorted((AQUI / "modulos").glob("[0-9][0-9]_*"))
assert _mods, "falta la carpeta modulos/"
pag = "".join(m.read_text(encoding="utf8") for m in _mods)
# Sello de versión (18 nov 2026): hash de la pantalla ANTES de poner las llaves; la página lo compara con version.json para avisar «hay versión nueva».
assert pag.count("__BUILD__") == 1, "__BUILD__"
build = hashlib.sha1(pag.encode("utf8")).hexdigest()[:12]
pag = pag.replace("__BUILD__", json.dumps(build))
for marca, valor in (("__API_URL__", API_URL), ("__API_LLAVE__", API_LLAVE), ("__WA__", wa)):
    assert pag.count(marca) == 1, marca
    pag = pag.replace(marca, json.dumps(valor, ensure_ascii=False))
(sitio / "index.html").write_text(pag, encoding="utf8")
# version.json va DESPUÉS de index.html: si algo falla antes, nadie ve un aviso de versión nueva de una página que no se escribió.
(sitio / "version.json").write_text(json.dumps({"v": build}) + "\n", encoding="utf8")

print("plantillas:", len(datos.get("plantillas", [])), "| enlaces:", len(datos.get("enlaces", [])))
print("productos:", sum(len(c["items"]) for c in salida), "| mesas:", orden, "| propina:", tasa, "| carta_v:", version)
print("perfiles: los lleva la nómina de la app (0018) | bytes pagina:", len(pag))
