import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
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
