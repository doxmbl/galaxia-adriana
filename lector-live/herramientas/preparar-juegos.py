"""Prepara el arte y los sonidos de los juegos (Arena y Guerra) a partir de los originales, que no van en el repo.
Uso: python preparar-juegos.py <carpeta con e_*.png, oro.png, sombra.png, armas.png, castillos.png, s_*.mp3, m_*.mp3, v_locutor.mp3>"""
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ARTE = Path(sys.argv[1])
SALE = Path(__file__).resolve().parent.parent / "web/juegos"
(SALE / "arte").mkdir(parents=True, exist_ok=True)
(SALE / "son").mkdir(exist_ok=True)

for n in ("coliseo", "azotea", "barco", "volcan", "selva", "guerra"):
    Image.open(ARTE / f"e_{n}.png").convert("RGB").resize((1920, 1080), Image.LANCZOS).save(SALE / f"arte/{n}.webp", quality=80, method=6)


def piezas(hoja, nombres, columnas, alto):
    """Separa cada dibujo por su forma (hay celdas que se rozan) y lo recorta sin aire alrededor."""
    i = np.asarray(Image.open(ARTE / f"{hoja}.png").convert("RGBA")).copy()
    marca, n = ndimage.label(ndimage.binary_dilation(i[..., 3] > 30, iterations=5))
    grandes = [k for k in range(1, n + 1) if (marca == k).sum() > 12000]
    cajas = ndimage.find_objects(marca)
    grandes.sort(key=lambda k: cajas[k - 1][0].start + cajas[k - 1][0].stop)
    orden = [k for f in range(0, len(grandes), columnas) for k in sorted(grandes[f:f + columnas], key=lambda k: cajas[k - 1][1].start)]
    assert len(orden) == len(nombres), (hoja, len(orden))
    for k, nombre in zip(orden, nombres):
        c = i[cajas[k - 1]].copy()
        c[..., 3][marca[cajas[k - 1]] != k] = 0
        c = Image.fromarray(c)
        c = c.crop(c.getchannel("A").point(lambda v: 255 if v > 30 else 0).getbbox())
        e = alto[nombre] / c.height if isinstance(alto, dict) else alto / max(c.size)
        c.resize((round(c.width * e), round(c.height * e)), Image.LANCZOS).save(SALE / f"arte/{nombre}.webp", quality=88, method=6)


ALTOS = {"soldado": 190, "arquero": 200, "jinete": 270, "catapulta": 250, "gigante": 380, "dragon": 340}
for bando in ("oro", "sombra"):
    piezas(bando, [f"{bando}-{u}" for u in ALTOS], 3, {f"{bando}-{u}": h for u, h in ALTOS.items()})
piezas("armas", ["bate", "katana", "martillo", "laser", "hacha", "tridente", "espada", "escudo", "pocion"], 3, 300)


piezas("castillos", ["castillo-oro", "castillo-oro-roto", "castillo-sombra", "castillo-sombra-roto"], 2, {n: h for n, h in (("castillo-oro", 620), ("castillo-oro-roto", 560), ("castillo-sombra", 620), ("castillo-sombra-roto", 560))})


def corte(origen, nombre, a, z, volumen="loudnorm=I=-15:TP=-1.5"):
    cola = min(.25, (z - a) * .3)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(a), "-t", str(z - a), "-i", ARTE / f"{origen}.mp3", "-af",
                    f"{volumen},afade=t=out:st={z - a - cola}:d={cola}", "-ac", "1", "-ar", "44100", "-b:a", "80k", SALE / f"son/{nombre}.mp3"], check=True)


for i, (a, z) in enumerate([(.27, .62), (1.7, 2.1), (2.9, 3.3), (4.09, 4.5), (5.26, 5.7), (6.63, 7.1)]): corte("s_golpes", f"golpe{i + 1}", a, z)
for i, (a, z) in enumerate([(.53, .75), (1.3, 1.5), (2.07, 2.3)]): corte("s_aire", f"aire{i + 1}", a, z)
corte("s_espada", "acero", .03, 1.1)
corte("s_laser", "laser", 0, .7)
corte("s_ko", "ko", 0, 4.6)
corte("s_gong", "gong", 0, 3)
corte("s_cuerno", "cuerno", 0, 4)
corte("s_roca", "roca", .05, 1.7)
corte("s_dragon", "dragon", 0, 4)
corte("s_poder", "poder", 0, 2)
corte("s_derrumbe", "derrumbe", 0, 5)
VOZ = [("pelea", 0, 1.1), ("combo", 1.6, 2.2), ("combazo", 2.8, 4.06), ("fallo", 4.56, 5.1), ("nocaut", 5.6, 6.5), ("retador", 6.93, 8), ("imparable", 8.43, 9.8),
       ("nivel", 10.17, 11.3), ("arma", 11.78, 12.76), ("vida", 13.2, 14.2), ("guerra", 14.55, 15.85), ("refuerzos", 16.17, 17.1), ("gigante", 17.43, 18.7),
       ("despierta", 19.08, 20.46), ("cae", 20.83, 22.73), ("luz", 23.12, 24.1), ("sombra", 24.45, 25.55)]
for n, a, z in VOZ: corte("v_locutor", f"voz-{n}", a, z)
for m in ("pelea", "guerra"):
    # El final se funde con el principio para que el bucle no se note.
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", ARTE / f"m_{m}.mp3", "-filter_complex",
                    "[0]atrim=2:58,asetpts=PTS-STARTPTS,afade=t=out:st=54:d=2[c];[0]atrim=0:2,asetpts=PTS-STARTPTS,afade=t=in:d=2,adelay=54000|54000[i];[c][i]amix=2:duration=first:normalize=0,loudnorm=I=-20:TP=-2[o]",
                    "-map", "[o]", "-ar", "44100", "-b:a", "112k", SALE / f"son/musica-{m}.mp3"], check=True)
print(sum(f.stat().st_size for f in SALE.rglob("*") if f.is_file()) // 1024, "KB")
