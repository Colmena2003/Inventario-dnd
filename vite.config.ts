import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Trozos del código con el que arranca la web (C-9). Se publica unas 10 veces al día y cada publicación cambia alguno
// de sus archivos: si fuera un solo trozo, cada jugador lo volvería a bajar entero (unos 350 kB comprimidos). Partido
// según lo que cambia junto, el navegador conserva lo que no ha cambiado (los /assets se guardan un año, vercel.json).
// Medido en las publicaciones del 2026-11-23 al 2026-12-07: iconos, en el 9 %; store, en el 20 %; reglas y pantallas,
// en la mitad.
const TROZOS: [string, RegExp][] = [
  // Las librerías cambian poco: en trozos aparte, el navegador las guarda entre versiones de la app
  ['react', /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/],
  ['supabase', /[\\/]node_modules[\\/]@supabase[\\/]/],
  // Tablas de iconos (las de BG3 son más de mil direcciones) y sus imágenes pequeñas
  ['iconos', /[\\/]src[\\/](ui[\\/](iconos\w*|glifos|danoBg3)\.tsx?|data[\\/]iconosBg3\.json|assets[\\/])/],
  // El motor de reglas y el store
  ['reglas', /[\\/]src[\\/]domain[\\/]/],
  ['store', /[\\/]src[\\/]store[\\/]/],
];

export default defineConfig({
  plugins: [react()],
  build: {
    // Los iconos de BG3 son más de mil y el índice los pide todos: si los pequeños se metieran dentro del código, el
    // archivo principal crecería unos 380 kB y la web tardaría más en abrirse. Así cada uno se baja solo al pintarlo.
    assetsInlineLimit: (archivo) => (/[\\/]assets[\\/]bg3[\\/]/.test(archivo) ? false : undefined),
    rollupOptions: {
      output: {
        manualChunks(id, { getModuleInfo, getModuleIds }) {
          const libreria = TROZOS.slice(0, 2).find(([, re]) => re.test(id));
          if (libreria) return libreria[0];
          // Lo demás, solo si la web lo necesita al arrancar: lo que únicamente piden las pantallas que se cargan
          // aparte (la Mesa, el creador…) se queda con ellas y no se baja de entrada.
          arranque ??= alArrancar(getModuleIds, getModuleInfo);
          if (!arranque.has(id)) return undefined;
          return TROZOS.slice(2).find(([, re]) => re.test(id))?.[0];
        },
      },
    },
  },
});

type Info = { isEntry: boolean; importedIds: readonly string[] } | null;
let arranque: Set<string> | undefined;

/** Los módulos que la entrada importa sin esperar (los `import` normales, no los `import()`). */
function alArrancar(ids: () => IterableIterator<string>, info: (id: string) => Info): Set<string> {
  const vistos = new Set<string>();
  const pila = [...ids()].filter((id) => info(id)?.isEntry);
  while (pila.length) {
    const id = pila.pop()!;
    if (vistos.has(id)) continue;
    vistos.add(id);
    pila.push(...(info(id)?.importedIds ?? []));
  }
  return vistos;
}
