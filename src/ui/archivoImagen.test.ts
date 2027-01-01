import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// Estas enseñan el fallo en su propio sitio (un formulario, la cuota del tablero…)
const LO_DICEN_ELLAS = ['ui/Campana.tsx', 'ui/SelectorImagen.tsx', 'ui/archivoImagen.ts', 'ui/investigacion/Investigacion.tsx', 'ui/registroPnj.tsx', 'ui/tiendas/Escaparate.tsx', 'ui/tiendas/subirImagen.ts'];

it('quien sube una imagen dice si no se puede abrir: con `prepararImagen` a secas no pasaba nada', () => {
  const quienes = readdirSync('src/ui', { recursive: true, encoding: 'utf8' })
    .map((f) => `ui/${f.replaceAll('\\', '/')}`)
    .filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.') && readFileSync(`src/${f}`, 'utf8').includes('prepararImagen('));
  expect(quienes.sort()).toEqual([...LO_DICEN_ELLAS].sort());
});
