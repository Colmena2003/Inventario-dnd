---
name: integrar-iconos
description: Integra en la app una hoja de iconos hecha con ChatGPT (conjuros, condiciones, subclases u otro tipo). Úsala cuando la dueña pase una imagen con varios iconos y pida meterlos, integrarlos o cortarlos, por ejemplo «hoja 2 de conjuros» o «condiciones: ensangrentado, concentracion, sorprendido».
---

# Integrar una hoja de iconos

Todo lo que hace falta ya está escrito: no explores el código para entender el flujo. Sigue estos pasos en orden.

## 1. Guarda la imagen

Las imágenes del chat llegan a `<scratchpad>/../images/N.<ext>` (la más reciente es la de número más alto). Cópiala a
`fuentes/iconos/` (está fuera de git) con un nombre que diga qué es: `hoja-02.png`, `condiciones-2.webp`…
Si no está en el disco, pide a la dueña que la vuelva a mandar: no intentes recrearla.

## 2. Córtala

```bash
npx tsx scripts/iconos/cortar.ts fuentes/iconos/<imagen> <tipo> [opciones]
```

| Tipo | Nombres por defecto | Corte | Resultado | Después |
|---|---|---|---|---|
| `conjuros` | `--hoja N`: los 16 de `scripts/iconos/orden.json` que tocan | rejilla 4×4, aislando cada icono de sus vecinos | `fuentes/iconos/cortados/<slug>.webp`, 256 px transparente, encuadrado por su contorno | `npx tsx scripts/iconos/subir.ts` (sube y apunta en `propios.json`; necesita `.env`) y `npx tsx scripts/importar-5etools.ts --escribir conjuros` (sin `--escribir` no guarda nada) |
| `condiciones` | las 14 condiciones + agotamiento | busca los iconos | `src/assets/condiciones/<slug>.webp`, 96 px transparente | nada: `IconoCondicion.tsx` los carga solos por nombre |
| `subclases` | ninguno: `--nombres "Oath of Glory"` | un icono por imagen, sobre negro (hoja: `--rejilla 3x2`, si ninguno se sale de su casilla) | `src/assets/subclases/<slug>.webp`, 192 px, opaco por dentro | nada: `iconosSubclase.ts` los carga solos; si 2014 y 2024 la llaman distinto, el archivo lleva el nombre de 2014 y el otro va en `MISMA` |

- Los nombres de archivo salen de `slugIcono`: minúsculas, sin tildes y con guiones («Concentración» → `concentracion`).
- `--nombres a,b,c` manda sobre los nombres por defecto (orden: izquierda a derecha, arriba abajo). Úsalo siempre que
  la hoja no sea la completa o la dueña diga otro orden.
- Si la hoja no es 4×4 o los iconos no están en su casilla: `--auto`. Si al buscarlos se juntan dos: `--rejilla CxF`.
- Un solo icono suelto (para cambiar uno): `--rejilla 1x1 --nombres "Silvery Barbs"`. Las hojas originales están en
  `fuentes/iconos/hojas/` (la 24, como `hoja-24-rejilla.png`): para rehacer todas, córtalas de nuevo y sube.
- `--centro-blanco 7,10` (solo hojas de fondo blanco): esos iconos tienen el centro blanco a propósito.
- Un icono que falta en la hoja (la dueña lo dice): quita su nombre con `--nombres` y apúntalo para la siguiente.

## 3. Revisa la vista previa, una sola imagen

El script imprime la ruta de `fuentes/iconos/vista-<tipo>[-NN].png`: cada icono con su número y nombre debajo.
Léela con Read una vez y comprueba que el nombre corresponde al dibujo y que nada sale cortado. Si algo falla, corrige
las opciones y repite; no revises los archivos uno a uno.

## 4. Comprueba la app solo si cambia lo que se ve

Para un tipo que ya se pinta (conjuros, condiciones), basta con los tests. Si hay que verlo:

```bash
npx tsx scripts/captura.ts --vista Individual --condiciones "Paralizado" --elemento ".fx-seccion:has-text('Condiciones')" --salida <scratchpad>/c.png
```

Arranca y para Vite solo, crea la party de ejemplo y entra como DM. Opciones en la cabecera del script.

## 5. Entregar

Con la skill `entregar`: pruebas, novedad (archivo nuevo en `src/ui/novedades/`, solo si se ve algo nuevo), PR y, con el sí de
la dueña, publicar.

## Dónde se pinta cada tipo

- Conjuros: su `iconoUrl` en `src/data/compendio/hechizos.json` (lo pone el importador desde `scripts/iconos/propios.json`).
- Condiciones: `src/ui/IconoCondicion.tsx` (`IconoCondicion` por id, `imagenCondicion(nombre)` por nombre). Se usan en la
  ficha (`Individual.tsx`, `PopCondicion.tsx`), el editor (`EditorPersonaje.tsx`), los retratos (`Marco.tsx`) y el
  compendio (`Dibujo` en `compendioPiezas.tsx`). Un estado nuevo (Concentración…) solo necesita su archivo.

- Subclases: `src/ui/iconosSubclase.ts`. Se ven al elegirla (creador y subida de nivel), en el compendio, junto a la clase en la
  ficha y en el inventario grupal, y en el medallón de la barra de la Mesa.

## Un tipo nuevo

Añade una entrada a `TIPOS` en `scripts/iconos/cortar.ts` (destino, lado, corte, acabado, nombres, archivo, después) y
una fila a la tabla de arriba. Para pocos iconos fijos, al estilo de condiciones (dentro de `src/assets`, con
`import.meta.glob`); para cientos, al estilo de conjuros (bucket de Supabase). Aquí sí hay que decidir dónde se ven en
la interfaz: pregúntalo si no está claro.
