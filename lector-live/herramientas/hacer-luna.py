"""Luna original: relieve con cráteres y mares, hecha con números. python3 hacer-luna.py <carpeta drawable>"""
import sys
import numpy as np
from PIL import Image

W, H = 1024, 512
az = np.random.default_rng(12)
lat = np.pi * (.5 - (np.arange(H) + .5) / H)[:, None]
lon = 2 * np.pi * ((np.arange(W) + .5) / W - .5)[None, :]
P = np.stack([np.cos(lat) * np.sin(lon), np.sin(lat) * np.ones_like(lon), np.cos(lat) * np.cos(lon)], -1).astype(np.float32)


def ruido(escala, octavas, semilla):
    """Ruido por celdas en 3D: no deja costura ni pellizca los polos."""
    r = np.random.default_rng(semilla); total = 0; peso = 1; suma = 0
    for _ in range(octavas):
        t = r.random((64, 64, 64), dtype=np.float32); q = P * escala + 100.5
        i = np.floor(q).astype(int); f = q - i; f = f * f * (3 - 2 * f); v = 0
        for a in (0, 1):
            for b in (0, 1):
                for c in (0, 1):
                    v = v + t[(i[..., 0] + a) % 64, (i[..., 1] + b) % 64, (i[..., 2] + c) % 64] * (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if c else 1 - f[..., 2])
        total = total + v * peso; suma += peso; peso *= .5; escala *= 2.03
    return total / suma


alto = .5 * ruido(3, 7, 1) + .12 * ruido(24, 4, 2)
mares = np.clip((ruido(1.5, 5, 7) - .50) * 9, 0, 1)
tono = .66 + .30 * (ruido(5, 6, 3) - .5) + .16 * (ruido(40, 3, 4) - .5) - .27 * mares
alto = alto * (1 - .6 * mares)
for n in range(1500):
    c = az.normal(size=3); c /= np.linalg.norm(c)
    r = min(.20, .010 * az.pareto(1.7) + .010)
    x = np.arccos(np.clip(P @ c.astype(np.float32), -1, 1)) / r
    if r < .05: x = x * (1 + .06 * np.sin(n + 5 * alto * 9))
    k = np.sqrt(r) * .55
    fondo = np.where(x < 1, (x ** 2 - 1) * .8, 0); borde = np.exp(-((x - 1) / .16) ** 2) * .5
    pico = np.exp(-(x / .14) ** 2) * .45 if r > .07 else 0
    alto = alto + k * (fondo + borde + pico)
    tono = tono + (np.where(x < .9, -.035, 0) + np.exp(-((x - 1.05) / .22) ** 2) * .05)
    if n % 90 == 0 and r > .012:  # cráter joven: rayos claros
        e = np.cross(c, [0, 1, .1]); e /= np.linalg.norm(e); g = np.cross(c, e)
        ang = np.arctan2(P @ g.astype(np.float32), P @ e.astype(np.float32))
        rayo = np.clip(np.sin(ang * 9 + n) * .5 + np.sin(ang * 23 + 2 * n) * .5, 0, 1)
        tono = tono + rayo * np.exp(-x / 5) * (x > .9) * .12
alto = (alto - alto.min()) / np.ptp(alto); tono = np.clip(tono, .12, .98)
rgb = np.stack([tono * 1.0, tono * .985, tono * .97 + .02], -1)
Image.fromarray((np.clip(rgb, 0, 1) * 255).astype('uint8')).save(sys.argv[1] + '/luna.jpg', quality=88)
Image.fromarray((alto * 255).astype('uint8')).save(sys.argv[1] + '/luna_relieve.jpg', quality=90)
