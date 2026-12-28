"""Convierte las hojas de seis poses de cada tropa de la Guerra en tiras alineadas: tres pasos, prepara, pega y cae.
Uso: python preparar-poses.py <carpeta con p_oro-*.png y p_sombra-*.png>. El dragón dorado sale del rojo, recoloreado.
Imprime las medidas que usa guerra.js."""
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ARTE = Path(sys.argv[1])
SALE = Path(__file__).resolve().parent.parent / "web/juegos/arte"
ALTOS = {"soldado": 200, "arquero": 210, "jinete": 260, "catapulta": 240, "gigante": 380, "dragon": 330}


def dorar(i):
    """Escamas negras a oro, membranas rojas a crema y borde rojo a marrón oscuro."""
    c = i[..., :3].astype(float) / 255
    v, rojo = c.max(-1), c[..., 0] - np.maximum(c[..., 1], c[..., 2])
    rampa = lambda t, puntos: np.stack([np.interp(t, [p[0] for p in puntos], [int(p[1][k:k + 2], 16) / 255 for p in puntos]) for k in (0, 2, 4)], -1)
    oro = rampa(v, [(0, "3a2004"), (.12, "8a5608"), (.3, "dda11e"), (.5, "ffd45a"), (1, "fff6cf")])
    crema = rampa(v, [(.2, "8a5a22"), (.45, "d3ab6c"), (.7, "f4e2bd"), (1, "fffaf0")])
    m = np.clip((rojo - .22) / .25, 0, 1)[..., None]
    dentro = ndimage.distance_transform_edt(i[..., 3] > 100)
    b = np.clip((9 - dentro) / 4, 0, 1)[..., None]
    n = (oro * (1 - m) + crema * m) * (1 - b) + np.array([.2, .11, .02]) * b
    return np.dstack([(n * 255).astype(np.uint8), i[..., 3]])


def celdas(i):
    marca, n = ndimage.label(ndimage.binary_dilation(i[..., 3] > 40, iterations=3))
    areas = ndimage.sum(i[..., 3] > 40, marca, range(1, n + 1))
    centros = ndimage.center_of_mass(i[..., 3] > 40, marca, range(1, n + 1))
    h, w = i.shape[:2]
    sale = []
    for f in range(2):
        for c in range(3):
            suyas = [k + 1 for k in range(n) if areas[k] > 60 and int(centros[k][0] * 2 / h) == f and int(centros[k][1] * 3 / w) == c]
            j = i.copy()
            j[..., 3][~np.isin(marca, suyas)] = 0
            sale.append(j)
    return sale


def caja(j):
    y, x = np.where(j[..., 3] > 60)
    return x.min(), y.min(), x.max() + 1, y.max() + 1


def encaje(molde, j):
    """Cuánto hay que correr j para que su cuerpo caiga sobre el del molde."""
    e = 4
    # Cada recorte va solo en un lienzo grande: así un corrimiento nunca da la vuelta.
    a, b = np.zeros((2, 512, 512))
    for lienzo, x in ((a, molde), (b, j)):
        d = np.where(x[::e, ::e, 3:] > 60, x[::e, ::e, :3], 0).astype(float).mean(-1)
        lienzo[:d.shape[0], :d.shape[1]] = d
    c = np.fft.ifft2(np.fft.fft2(a) * np.conj(np.fft.fft2(b))).real
    y, x = np.unravel_index(c.argmax(), c.shape)
    return [(d - n if d > n / 2 else d) * e for d, n in ((x, c.shape[1]), (y, c.shape[0]))]


def tropa(bando, u):
    fuente = "sombra" if u == "dragon" else bando
    i = np.asarray(Image.open(ARTE / f"p_{fuente}-{u}.png").convert("RGBA")).copy()
    if u == "dragon" and bando == "oro":
        i = dorar(i)
    fs = celdas(i)
    cajas = [caja(j) for j in fs]
    x0, y0, x1, y1 = cajas[0]
    if u == "dragon":
        # El cuerpo es el mismo: se busca dónde coincide la mitad de abajo de la primera pose.
        molde = fs[0][y0:y1, x0:x1].copy()
        molde[:int((y1 - y0) * .55), :, 3] = 0
        anclas = []
        for k, j in enumerate(fs):
            if k == 5:
                a, b, c, d = cajas[5]
                anclas.append(((a + c) / 2, (b + d) / 2 + (y1 - y0) * .3))
            else:
                a, b, c, d = cajas[k]
                dx, dy = encaje(molde, j[b:d, a:c])
                anclas.append((a + (x1 - x0) / 2 - dx, b + (y1 - y0) - dy))
    elif u == "catapulta":
        # El armazón no cambia: manda el centro de las ruedas.
        anclas = []
        for j, (a, b, c, d) in zip(fs, cajas):
            x = np.where(j[d - int((y1 - y0) * .35):d][..., 3] > 60)[1]
            anclas.append(((x.min() + x.max()) / 2, d))
    else:
        anclas = []
        for k, j in enumerate(fs):
            a, b, c, d = cajas[k]
            # Al andar manda la cabeza, para que no tiemble; al pegar, los pies.
            franja = j[b:b + int((d - b) * .4)] if k < 3 else j[d - int((d - b) * .12):d]
            x = np.where(franja[..., 3] > 60)[1]
            anclas.append((float(np.median(x)) if k < 3 else (x.min() + x.max()) / 2, d))
    e = ALTOS[u] / (y1 - y0)
    izq = max(ax - c[0] for (ax, _), c in zip(anclas, cajas))
    der = max(c[2] - ax for (ax, _), c in zip(anclas, cajas))
    sube = max(ay - c[1] for (_, ay), c in zip(anclas, cajas))
    baja = max(c[3] - ay for (_, ay), c in zip(anclas, cajas))
    w, h = int((izq + der) * e) + 4, int((sube + baja) * e) + 4
    tira = Image.new("RGBA", (w * 6, h))
    for k, (j, (ax, ay), c) in enumerate(zip(fs, anclas, cajas)):
        t = Image.fromarray(j).crop(c)
        # Sin mezclar el negro transparente en los bordes al achicar.
        t = t.convert("RGBa").resize((max(1, round(t.width * e)), max(1, round(t.height * e))), Image.LANCZOS).convert("RGBA")
        tira.paste(t, (round(k * w + 2 + (izq - ax + c[0]) * e), round(2 + (sube - ay + c[1]) * e)))
    tira.save(SALE / f"poses-{bando}-{u}.webp", quality=84, method=6)
    return f"{bando}-{u}", [w, h, round(2 + izq * e), round(2 + sube * e), ALTOS[u]]


if __name__ == "__main__":
    with ProcessPoolExecutor(4) as p:
        print(json.dumps(dict(p.map(tropa, *zip(*[(b, u) for u in ALTOS for b in ("oro", "sombra")])))))
