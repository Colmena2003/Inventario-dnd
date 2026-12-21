import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// El punto de novedades de Ajustes solo necesita saber cuál es la última: este módulo le da los ids (el nombre de cada
// archivo de src/ui/novedades/, que novedades.test.ts obliga a que sea su id) sin meter el registro entero, de más de
// 200 kB, en lo que se baja al entrar en una campaña.
const DIR_NOVEDADES = fileURLToPath(new URL('./src/ui/novedades/', import.meta.url));
const ID_IDS_NOVEDADES = 'virtual:ids-novedades';
function idsNovedades(): Plugin {
  return {
    name: 'ids-novedades',
    resolveId: (id) => (id === ID_IDS_NOVEDADES ? '\0' + ID_IDS_NOVEDADES : undefined),
    // En desarrollo, una novedad nueva o quitada rehace la lista. Con addWatchFile(carpeta) Vite tomaba la carpeta por
    // un import más y la web no abría en local.
    configureServer(server) {
      const rehacer = (archivo: string) => {
        if (!/[\\/]ui[\\/]novedades[\\/][^\\/]+\.ts$/.test(archivo)) return;
        const m = server.moduleGraph.getModuleById('\0' + ID_IDS_NOVEDADES);
        if (m) server.moduleGraph.invalidateModule(m);
      };
      server.watcher.on('add', rehacer).on('unlink', rehacer);
    },
    load(id) {
      if (id !== '\0' + ID_IDS_NOVEDADES) return;
      const ids = readdirSync(DIR_NOVEDADES).filter((f) => f.endsWith('.ts')).map((f) => f.slice(0, -3)).sort().reverse();
      return `export default ${JSON.stringify(ids)};`;
    },
  };
}

// Trozos del código con el que arranca la web (C-9). Se publica unas 10 veces al día y cada publicación cambia alguno
// de sus archivos: si fuera un solo trozo, cada jugador lo volvería a bajar entero (unos 460 kB comprimidos, medido el 2026-12-21). Partido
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
  plugins: [react(), idsNovedades()],
  // Cambia con cada compilación: lo que se apunta en el navegador «con esta versión» se vuelve a mirar en la siguiente
  define: { __COMPILACION__: JSON.stringify(String(Date.now())) },
  build: {
    // Los iconos de BG3 son más de mil y el índice los pide todos: si los pequeños se metieran dentro del código, el
    // archivo principal crecería unos 380 kB y la web tardaría más en abrirse. Así cada uno se baja solo al pintarlo.
    assetsInlineLimit: (archivo) => (/[\\/]assets[\\/]bg3[\\/]/.test(archivo) ? false : undefined),
    rollupOptions: {
      output: {
        manualChunks(id, { getModuleInfo, getModuleIds }) {
          // El ayudante de Vite para los import() lo usan casi todos los trozos: con React, que no importa nada de la app.
          // Si cae en otro (iconos), los trozos se importan en círculo (reglas → iconos → reglas) y puede romper al abrir.
          if (id.includes('vite/preload-helper') || id.includes('commonjsHelpers')) return 'react';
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
