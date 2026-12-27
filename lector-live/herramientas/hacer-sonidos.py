"""Efectos de sonido propios, sintetizados. python3 hacer-sonidos.py <carpeta raw>  (necesita ffmpeg)"""
import subprocess
import sys
import numpy as np

F = 44100
az = np.random.default_rng(3)
t = lambda s: np.arange(int(F * s)) / F
baja = lambda x, k: np.convolve(x, np.ones(k) / k, 'same')


def tono(frec, x):
    return np.sin(2 * np.pi * np.cumsum(np.broadcast_to(frec, x.shape)) / F)


def guardar(nombre, x, pico):
    x = x / np.abs(x).max() * pico
    n = int(F * .004); x[:n] *= np.linspace(0, 1, n); x[-n * 3:] *= np.linspace(1, 0, n * 3)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(F), '-ac', '1', '-i', '-', '-c:a', 'libvorbis', '-q:a', '4',
                    f'{sys.argv[1]}/{nombre}.ogg'], input=x.astype('<f4').tobytes(), check=True)


x = t(.34); f = 220 + 1500 * np.exp(-x * 13)
guardar('laser', (tono(f, x) + .35 * np.sign(tono(f * 1.005, x)) * np.exp(-x * 18)) * np.exp(-x * 11), .5)
x = t(1.5); ruido = az.normal(size=x.size)
guardar('impacto', (baja(ruido, 40) * 5 * np.exp(-x * 5) + baja(ruido, 6) * np.exp(-x * 22) + 1.5 * tono(38 + 70 * np.exp(-x * 9), x) * np.exp(-x * 4)), .8)
x = t(.05); guardar('tic', (tono(2100, x) + .5 * tono(3350, x)) * np.exp(-x * 130), .45)
x = t(2.2); s = 0
for i, n in enumerate([523.25, 659.25, 783.99, 1046.5]):
    y = np.clip(x - i * .13, 0, None); s = s + (tono(n, x) + .3 * tono(2 * n, x) + .12 * tono(3 * n, x)) * np.exp(-y * 2.6) * (x >= i * .13)
guardar('gana', s, .6)
