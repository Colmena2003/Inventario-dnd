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
        // Las librerías cambian poco: en trozos aparte, el navegador las guarda entre versiones de la app
        manualChunks: {
          react: ['react', 'react-dom'],
          supabase: ['@supabase/supabase-js'],
        },
      },
    },
  },
});
