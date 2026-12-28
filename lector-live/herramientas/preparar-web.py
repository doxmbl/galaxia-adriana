"""Prepara lo que usa la página (web/) a partir de los recursos de la app.

Uso: pip install fonttools brotli numpy pillow; python3 herramientas/preparar-web.py  (necesita ffmpeg; con «datos» solo rehace datos.js)
"""
import json, pathlib, re, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

RAIZ = pathlib.Path(__file__).resolve().parent.parent
RES, ALERTAS, WEB = RAIZ / "app/src/main/res", RAIZ / "app/src/main/assets/alertas", RAIZ / "web"
PERSONAJES = ("animador", "chispa", "primo")
for d in ("img", "son", "voz", "letra"):
    (WEB / d).mkdir(parents=True, exist_ok=True)

# Letras: solo los signos del español.
for origen, destino in () if "datos" in sys.argv else (("lilita", "lilita"), ("nunito", "nunito"), ("nunito_negrita", "nunito-negrita")):
    subprocess.run(["python3", "-m", "fontTools.subset", RES / f"font/{origen}.ttf", "--flavor=woff2", "--layout-features=*",
                    "--unicodes=U+20-7E,U+A0-FF,U+2013,U+2014,U+2018-201D,U+2026", f"--output-file={WEB}/letra/{destino}.woff2"], check=True)

for f in (RES / "drawable-nodpi").glob("alerta_*.webp"):
    shutil.copy(f, WEB / "img" / f.name.removeprefix("alerta_"))

# Safari no abre .ogg en todos los iPhone: se pasa a .mp3.
frases, audios = {}, [(f, WEB / "son" / f"{f.stem}.mp3") for f in (ALERTAS / "sonido").glob("*.ogg")]
for linea in (ALERTAS / "frases.tsv").read_text().splitlines():
    archivo, clave, texto = linea.split("\t")
    quien = archivo.split("_")[0]
    if quien not in PERSONAJES or any(a.startswith(quien) for a, _ in frases.get(clave, [])):
        continue
    frases.setdefault(clave, []).append([archivo, texto])
    audios.append((ALERTAS / f"voz/{archivo}.ogg", WEB / f"voz/{archivo}.mp3"))
if "datos" not in sys.argv:
  with ThreadPoolExecutor(4) as grupo:
    list(grupo.map(lambda a: subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a[0], "-ac", "1", "-b:a", "64k", a[1]], check=True), audios))

# Escenas, regalos y malas palabras se leen del código de la app para que no se separen.
NUCLEO = RAIZ / "app/src/main/java/app/lectorlive/nucleo"
kt = (NUCLEO / "Alertas.kt").read_text()
escenas = [dict(clave=c.lower(), nombre=n, sonido=s.lower(), entrada=e.lower(), chispa=ch.lower(), color="#" + col, palabras=pal, frases=frases[c.lower()])
           for c, n, s, e, ch, col, pal in re.findall(r'^    (\w+)\("([^"]+)", Sonido\.(\w+), Entrada\.(\w+), Chispa\.(\w+), 0xFF(\w{6}), "([^"]+)"', kt, re.M)]
assert len(escenas) == 24, len(escenas)
regalos = {a: [b, c] for a, b, c in re.findall(r'^        "([^"]+)" to \("([^"]+)" to "([^"]+)"\)', (NUCLEO / "Frases.kt").read_text(), re.M)}
malas = re.search(r'BASE = """(.*?)"""', (NUCLEO / "Filtro.kt").read_text(), re.S)[1].split()
momentos = {k: frases[k] for k in ("seguidor", "compartir", "likes", "combo", "mega")}
assert len(regalos) > 35 and len(malas) > 60
(WEB / "datos.js").write_text("// Lo escribe herramientas/preparar-web.py\n" + "".join(
    f"const {n} = {json.dumps(d, ensure_ascii=False, indent=i)};\n" for n, d, i in (("ESCENAS", escenas, 1), ("MOMENTOS", momentos, None), ("REGALOS", regalos, None), ("MALAS", malas, None))))
if "datos" in sys.argv: sys.exit()

# El planeta: la misma Tierra de la app, vista desde el espacio, con Sudamérica al frente.
n, lat0, lon0 = 1400, np.radians(-6), np.radians(-72)
tierra = np.asarray(Image.open(RES / "drawable-nodpi/tierra.jpg").convert("RGB"), float) / 255
nubes = np.asarray(Image.open(RES / "drawable-nodpi/nubes.jpg").convert("L").resize((2048, 1024)), float) / 255
r = n * .46
y, x = np.mgrid[0:n, 0:n]
x, y = (x - n / 2) / r, (n / 2 - y) / r
d = np.hypot(x, y)
z = np.sqrt(np.clip(1 - d ** 2, 0, 1))
lat = np.arcsin(np.clip(y * np.cos(lat0) + z * np.sin(lat0), -1, 1))
lon = lon0 + np.arctan2(x, z * np.cos(lat0) - y * np.sin(lat0))
u, v = ((lon / (2 * np.pi) + .5) % 1 * 2047), (.5 - lat / np.pi) * 1023
def muestra(t):
    a, b = np.floor(u).astype(int), np.floor(v).astype(int)
    fa, fb = u - a, v - b
    if t.ndim == 3: fa, fb = fa[..., None], fb[..., None]
    a2, b2 = (a + 1) % 2048, np.clip(b + 1, 0, 1023)
    return (t[b, a] * (1 - fa) + t[b, a2] * fa) * (1 - fb) + (t[b2, a] * (1 - fa) + t[b2, a2] * fa) * fb
luz = np.clip(x * -.55 + y * .62 + z * .56, 0, 1)
nube = muestra(nubes)[..., None] * .75
color = (muestra(tierra) * 1.25 * (1 - nube) + nube) * (.05 + 1.05 * luz[..., None])
borde = np.clip(1 - z, 0, 1)[..., None] ** 2.6 * (.25 + luz[..., None])
color = np.clip(color + borde * np.array([.35, .62, 1.0]), 0, 1)
dentro = np.clip((1 - d) * r, 0, 1)
halo = np.exp(-np.clip(d - 1, 0, None) * 34) * np.clip(.35 + .65 * (y * .62 - x * .55 + .45), 0, 1) * .8
halo *= np.clip((n / 2 / r - d) / .05, 0, 1)
alfa = np.where(d < 1, np.maximum(dentro, halo), halo)
rgb = np.where((dentro > 0)[..., None], color * dentro[..., None] + np.array([.36, .6, 1.]) * (1 - dentro[..., None]), np.array([.36, .6, 1.]))
Image.fromarray((np.dstack([rgb, alfa]) * 255).astype("uint8")).save(WEB / "img/planeta.webp", quality=82, method=6)
