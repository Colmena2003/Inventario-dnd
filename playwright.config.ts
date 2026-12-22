// Pruebas de punta a punta con navegadores de verdad (A5.6), sin nube: un Supabase de mentira en este PC
// (scripts/supabase-local, PGlite con los SQL de supabase/) y la web apuntando a él.
//   npx playwright test
import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';
import { CLAVE_LOCAL } from './scripts/supabase-local/servidor';

const PUERTO_SB = 54329;
const PUERTO_WEB = 5179;
/** El navegador que trae la nube, si está: la versión de Playwright del proyecto no encontraría el suyo. */
const CHROMIUM_NUBE = '/opt/pw-browsers/chromium';

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PUERTO_WEB}`, viewport: { width: 1600, height: 1000 }, locale: 'es-ES',
    ...(existsSync(CHROMIUM_NUBE) ? { launchOptions: { executablePath: CHROMIUM_NUBE } } : {}) },
  webServer: [
    {
      command: `npx tsx scripts/supabase-local/servidor.ts ${PUERTO_SB}`,
      stdout: process.env.SUPABASE_LOCAL_LOG ? 'pipe' : 'ignore',
      url: `http://127.0.0.1:${PUERTO_SB}/`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // La web construida como en Vercel (sin el doble montaje de React en modo desarrollo), en una carpeta aparte
      command: `npx vite build --outDir .e2e-dist --emptyOutDir --logLevel warn && npx vite preview --outDir .e2e-dist --port ${PUERTO_WEB} --strictPort`,
      url: `http://localhost:${PUERTO_WEB}/`,
      reuseExistingServer: false,
      timeout: 240_000,
      env: { VITE_SUPABASE_URL: `http://127.0.0.1:${PUERTO_SB}`, VITE_SUPABASE_ANON_KEY: CLAVE_LOCAL },
    },
  ],
});
