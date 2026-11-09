# Uso: python3 scripts/iconos/quitar-fondo.py entrada.webp salida.webp (emblema pintado sobre negro → 384 px con fondo transparente)
# Quita el fondo negro del emblema: solo el negro conectado con el borde (el de dentro del dibujo se queda) y suaviza el canto.
import sys
from collections import deque
from PIL import Image, ImageFilter
import numpy as np
im = Image.open(sys.argv[1]).convert('RGB')
a = np.asarray(im).astype(np.int32)
lum = a.max(axis=2)
h, w = lum.shape
fondo = np.zeros((h, w), bool)
cola = deque([(0, 0), (0, w-1), (h-1, 0), (h-1, w-1)])
while cola:
    y, x = cola.popleft()
    if y < 0 or x < 0 or y >= h or x >= w or fondo[y, x] or lum[y, x] > 22: continue
    fondo[y, x] = True
    cola.extend(((y+1, x), (y-1, x), (y, x+1), (y, x-1)))
alfa = Image.fromarray(np.where(fondo, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
rgba = im.copy(); rgba.putalpha(alfa)
# Recorte al dibujo con un poco de margen, en cuadrado
bb = rgba.getbbox(); m = 16
l, t, r, b = bb[0]-m, bb[1]-m, bb[2]+m, bb[3]+m
lado = max(r-l, b-t); cx, cy = (l+r)//2, (t+b)//2
rgba = rgba.crop((cx-lado//2, cy-lado//2, cx-lado//2+lado, cy-lado//2+lado)).resize((384, 384), Image.LANCZOS)
rgba.save(sys.argv[2], quality=88, method=6)
