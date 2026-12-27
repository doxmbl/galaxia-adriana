#!/usr/bin/env python3
"""Descarga el motor de voz y las voces que van dentro de la APK. Necesita: pip install onnx numpy

Los pesos se guardan a media precisión y se amplían al cargar: la mitad de tamaño, misma velocidad.
"""
import hashlib, pathlib, urllib.request
import numpy as np, onnx
from onnx import TensorProto, helper, numpy_helper

APP = pathlib.Path(__file__).resolve().parent.parent / 'app'
VOCES = APP / 'src/main/assets/voces'
HF = 'https://huggingface.co/csukuangfj'


def bajar(url, destino, suma=None):
    if destino.exists() and suma and hashlib.sha256(destino.read_bytes()).hexdigest() == suma:
        return
    destino.parent.mkdir(parents=True, exist_ok=True)
    datos = urllib.request.urlopen(url, timeout=120).read()
    real = hashlib.sha256(datos).hexdigest()
    if suma and real != suma:
        raise SystemExit(f'{url}: el archivo no es el esperado ({real})')
    destino.write_bytes(datos)


def aligerar(origen, destino):
    modelo = onnx.load(origen)
    ampliar = []
    for t in modelo.graph.initializer:
        if t.data_type == TensorProto.FLOAT and np.prod(t.dims) > 256:
            nombre, a = t.name, numpy_helper.to_array(t)
            assert abs(a).max() < 65000
            t.CopyFrom(numpy_helper.from_array(a.astype(np.float16), nombre + '_16'))
            ampliar.append(helper.make_node('Cast', [nombre + '_16'], [nombre], to=TensorProto.FLOAT, name=nombre + '_c'))
    for i, n in enumerate(ampliar):
        modelo.graph.node.insert(i, n)
    onnx.save(modelo, destino)


# No subir de versión sin probar en Android: la 1.13.8 no trae espeak-ng y deja mudas estas voces.
bajar(f'{HF}2/sherpa-onnx-libs/resolve/main/android/aar/sherpa-onnx-1.13.2.aar', APP / 'libs/sherpa-onnx-1.13.2.aar', 'dccea492dc32e10dc93770d4b1ac5c3196ad710a534baf479cac583f1ecf3512')
for carpeta, voz, suma in (('mexico', 'es_MX-claude-high', 'f5eceb904655a60141037d957f21e6257efa93b8c8b7b818c0c57396217bcb1c'), ('espana', 'es_ES-davefx-medium', '329fc723ef304f8688df9ef819eea169a4181f60a77f53e087b19dbca07b09f8')):
    base = f'{HF}/vits-piper-{voz}/resolve/main'
    original = APP / f'build/voces/{voz}.onnx'
    bajar(f'{base}/{voz}.onnx', original, suma)
    bajar(f'{base}/tokens.txt', VOCES / carpeta / 'tokens.txt')
    aligerar(original, VOCES / carpeta / 'voz.onnx')
for f in ('phondata', 'phonindex', 'phontab', 'intonations', 'es_dict', 'lang/roa/es', 'lang/roa/es-419'):
    bajar(f'{HF}/vits-piper-es_MX-claude-high/resolve/main/espeak-ng-data/{f}', VOCES / 'espeak-ng-data' / f)
