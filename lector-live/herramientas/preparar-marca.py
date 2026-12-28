"""Saca del arte original (PNG grandes, fuera del repo) todo lo que usan la app y la web.
Uso: python preparar-marca.py <carpeta con drv.png drh.png emb.png nom.png>"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ARTE = Path(sys.argv[1])
RAIZ = Path(__file__).resolve().parent.parent
RES = RAIZ / "app/src/main/res"
WEB = RAIZ / "web/img"
ESPACIO = (8, 11, 29)
ORO, SANGRE = (255, 176, 32), (255, 38, 44)


def guardar(i, ruta, q=86):
    ruta.parent.mkdir(parents=True, exist_ok=True)
    i.save(ruta, quality=q, method=6)
    print(ruta.relative_to(RAIZ), i.size, ruta.stat().st_size // 1024, "KB")


def hundir(i, desde):
    """El borde de abajo acaba justo en el color de fondo, sin costura."""
    a = np.asarray(i.convert("RGB")).astype(float)
    y = np.linspace(0, 1, a.shape[0])[:, None, None]
    m = np.clip((y - desde) / (1 - desde), 0, 1) ** 1.2
    return Image.fromarray((a * (1 - m) + np.array(ESPACIO) * m).astype("uint8"))


def silueta(e, lado):
    """La cabeza en un solo color, con los ojos y la boca vacíos y la voz dentro."""
    m = e.getchannel("A").point(lambda v: 255 if v > 120 else 0).filter(ImageFilter.MaxFilter(5))
    d = ImageDraw.Draw(m)
    ojo = [(292, 372), (430, 452), (400, 484), (330, 470)]
    boca = [(322, 540), (372, 552), (404, 668), (440, 600), (512, 622), (584, 600), (620, 668), (652, 552), (702, 540),
            (664, 700), (640, 838), (600, 780), (574, 850), (512, 836), (450, 850), (424, 780), (384, 838), (360, 700)]
    for p in (ojo, [(1024 - x, y) for x, y in ojo], boca):
        d.polygon(p, fill=0)
    d.line([(512, 105), (512, 590)], fill=0, width=16)
    for x, h in ((442, 60), (512, 130), (582, 60)):
        d.rounded_rectangle((x - 17, 735 - h // 2, x + 17, 735 + h // 2), 17, fill=255)
    m = m.resize((lado, lado), Image.LANCZOS)
    s = Image.new("RGBA", (lado, lado), (255, 255, 255, 0))
    s.putalpha(m)
    return s


def centrar(i, lienzo):
    o = Image.new("RGBA", (lienzo, lienzo), (0, 0, 0, 0))
    o.alpha_composite(i, ((lienzo - i.width) // 2, (lienzo - i.height) // 2 + 4))
    return o


def resplandor(n):
    """Fondo del icono: brasa dorada a un lado y roja al otro."""
    y, x = np.mgrid[0:n, 0:n] / n
    oro = np.exp(-(((x - .22) / .3) ** 2 + ((y - .5) / .42) ** 2))[..., None]
    rojo = np.exp(-(((x - .78) / .3) ** 2 + ((y - .5) / .42) ** 2))[..., None]
    a = np.array(ESPACIO) + oro * np.array(ORO) * .2 + rojo * np.array(SANGRE) * .3
    return Image.fromarray(np.clip(a, 0, 255).astype("uint8"))


emblema = Image.open(ARTE / "emb.png").convert("RGBA")
nombre = Image.open(ARTE / "nom.png").convert("RGBA")
nombre = nombre.crop(nombre.getchannel("A").point(lambda v: 255 if v > 24 else 0).getbbox())
nombre = nombre.resize((1080, round(1080 * nombre.height / nombre.width)), Image.LANCZOS)
alto = hundir(Image.open(ARTE / "drv.png"), .62)
ancho = hundir(Image.open(ARTE / "drh.png"), .82)

N = RES / "drawable-nodpi"
guardar(alto, N / "dragon.webp", 84)
guardar(emblema.resize((320, 320), Image.LANCZOS), N / "emblema.webp", 90)
guardar(nombre, N / "nombre.webp", 90)
guardar(centrar(emblema.resize((240, 240), Image.LANCZOS), 432), N / "icono_frente.webp", 95)
guardar(resplandor(432), N / "icono_fondo.webp", 92)
guardar(centrar(silueta(emblema, 240), 432), N / "icono_mono.webp", 95)
guardar(silueta(emblema, 96), RES / "drawable-xxxhdpi/aviso.webp", 95)

guardar(alto.resize((864, 1536), Image.LANCZOS), WEB / "dragon-alto.webp", 80)
guardar(ancho, WEB / "dragon-ancho.webp", 82)
guardar(emblema.resize((512, 512), Image.LANCZOS), WEB / "emblema.webp", 88)
guardar(nombre, WEB / "nombre.webp", 88)
icono = resplandor(512).convert("RGBA")
icono.alpha_composite(emblema.resize((420, 420), Image.LANCZOS), (46, 50))
icono = icono.convert("RGB")
for lado, n in ((180, "icono-180.png"), (512, "icono-512.png")):
    icono.resize((lado, lado), Image.LANCZOS).save(WEB / n, optimize=True)
og = ancho.resize((1200, 675), Image.LANCZOS).crop((0, 20, 1200, 650)).convert("RGBA")
og.alpha_composite(nombre.resize((560, round(560 * nombre.height / nombre.width)), Image.LANCZOS), (48, 220))
og.convert("RGB").save(WEB / "tarjeta.jpg", quality=84, optimize=True)
