# Recorta la hoja de iconos de la portada del compendio (7 emblemas sobre negro, 4 arriba y 3 abajo, en el orden
# clase, raza, dote, conjuro, objeto, trasfondo, condicion) y deja cada uno cuadrado, con el negro hecho transparente.
#   python3 scripts/iconos/cortar-portada.py hoja.webp carpeta-salida
# Después: redimensionar a 384 px y copiarlos a src/assets/compendio/.
import sys
from PIL import Image
import numpy as np
src, out = sys.argv[1], sys.argv[2]
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
lum = im.max(axis=2)
mask = lum > 40
# Filas: dos bandas
filas = mask.any(axis=1)
def tramos(v, minimo=20):
    r=[];ini=None
    for i,x in enumerate(v):
        if x and ini is None: ini=i
        if not x and ini is not None:
            if i-ini>minimo: r.append((ini,i))
            ini=None
    if ini is not None: r.append((ini,len(v)))
    return r
bandas = tramos(filas)
# fusiona huecos pequeños dentro de una banda
def fusiona(t, hueco=25):
    r=[list(t[0])]
    for a,b in t[1:]:
        if a-r[-1][1]<hueco: r[-1][1]=b
        else: r.append([a,b])
    return r
bandas = fusiona(bandas)
print('bandas', bandas)
nombres = ['clase','raza','dote','conjuro','objeto','trasfondo','condicion']
k=0
for (y0,y1) in bandas:
    cols = fusiona(tramos((lum[y0:y1] > 110).any(axis=0),5), 20)
    print('cols', cols)
    for i,(x0,x1) in enumerate(cols):
        pad=24
        # Hasta la mitad del hueco con el vecino: así no entra el brillo del de al lado
        izq = (cols[i-1][1]+x0)//2 if i else max(0,x0-pad)
        der = (x1+cols[i+1][0])//2 if i+1<len(cols) else min(im.shape[1],x1+pad)
        a,b,c,d = max(izq,x0-pad), max(0,y0-pad), min(der,x1+pad), min(im.shape[0],y1+pad)
        trozo = im[b:d, a:c]
        h,w = trozo.shape[:2]; lado = max(h,w)
        lienzo = np.zeros((lado,lado,3),np.float32)
        lienzo[(lado-h)//2:(lado-h)//2+h,(lado-w)//2:(lado-w)//2+w] = trozo
        # El negro pasa a transparente: alfa = brillo, color sin premultiplicar
        alfa = lienzo.max(axis=2)
        alfa = np.clip((alfa-6)/(255-6),0,1)
        color = np.where(alfa[...,None]>0, lienzo/np.maximum(alfa[...,None],1e-3), 0)
        rgba = np.dstack([np.clip(color,0,255), alfa*255]).astype(np.uint8)
        img = Image.fromarray(rgba,'RGBA').resize((512,512), Image.LANCZOS)
        img.save(f'{out}/{nombres[k]}.webp', quality=92)
        print(nombres[k], (a,b,c,d)); k+=1
