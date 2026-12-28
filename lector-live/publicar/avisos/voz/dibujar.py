"""Convierte las letras y los dibujos de la página en puntos listos para copiar. Hace falta: pip install pillow fonttools brotli"""
import io, json, os
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont
A = os.path.dirname(os.path.abspath(__file__)); W = os.path.join(A, '../../../web')
LADO, letras, puntos = 96, {}, bytearray()
for clave, archivo, alto in [('t', 'nunito-negrita', 30), ('g', 'lilita', 50), ('n', 'nunito-negrita', 38)]:
    f = TTFont(f'{W}/letra/{archivo}.woff2'); hay = [c for c in sorted(f.getBestCmap()) if 32 <= c < 0x2100]; f.flavor = None; b = io.BytesIO(); f.save(b)
    fuente = ImageFont.truetype(io.BytesIO(b.getvalue()), alto); sube, baja = fuente.getmetrics(); mapa = {}
    for c in hay:
        x0, y0, x1, y1 = fuente.getbbox(chr(c)); w, h = max(0, x1 - x0), max(0, y1 - y0); i = Image.new('L', (max(w, 1), max(h, 1)))
        ImageDraw.Draw(i).text((-x0, -y0), chr(c), font=fuente, fill=255); mapa[chr(c)] = [len(puntos), w, h, x0, y0, round(fuente.getlength(chr(c)), 2)]
        if w and h: puntos += i.tobytes()
    letras[clave] = {'alto': sube + baja, 'mapa': mapa}
dibujos, crudo = {}, bytearray()
for n in 'regalo rosa corazon dona helado pastel gorra perfume osito beso confeti microfono monedas diamante corona trofeo rayo auto nave leon dragon unicornio galaxia fuegos planeta'.split():
    dibujos[n] = len(crudo); crudo += Image.open(f'{W}/img/{n}.webp').convert('RGBA').resize((LADO, LADO), Image.LANCZOS).tobytes()
json.dump({'lado': LADO, 'letras': letras, 'dibujos': dibujos}, open(f'{A}/letras.json', 'w'), ensure_ascii=False, separators=(',', ':'))
open(f'{A}/letras.bin', 'wb').write(puntos); open(f'{A}/dibujos.bin', 'wb').write(crudo)
