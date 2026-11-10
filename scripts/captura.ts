// Captura de la app con la party de ejemplo, para comprobar un cambio de interfaz con un solo comando. Arranca Vite
// si no está en marcha (y lo para al acabar), crea una campaña local con la party de src/data/semilla.ts, entra como
// DM, abre la vista y saca la captura.
//
//   npx tsx scripts/captura.ts --vista Individual --elemento ".fx-seccion:has-text('Condiciones')"
//   npx tsx scripts/captura.ts --vista Individual --condiciones "Envenenado,Paralizado" --agotamiento 2 --clic ".fx-cond-abrir >> nth=0"
//   npx tsx scripts/captura.ts --vista Compendio --clic "text=Condiciones" --salida /tmp/compendio.png
//
// Opciones:
//   --vista X          botón de la barra de arriba: Grupal, Individual, Compendio, Biblioteca…
//   --pj N             personaje al que se ponen las condiciones (0 por defecto)
//   --condiciones a,b  sus condiciones; --agotamiento N su nivel
//   --clic SEL         selector de Playwright a pulsar tras abrir la vista (se puede repetir; se pulsan en orden)
//   --elemento SEL     captura solo ese elemento (si no, la pantalla entera)
//   --salida RUTA      dónde guardarla (por defecto fuentes/capturas/captura.png)
//   --escala N         densidad de píxeles (1 por defecto, para revisarla uno mismo; 2 para enseñarla)
//
// Usa el Playwright y el Chromium instalados en el sistema (no son dependencias del proyecto).

import { execSync, spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opcion = (k: string) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : undefined; };
const todas = (k: string) => args.flatMap((a, i) => (a === `--${k}` ? [args[i + 1]] : []));

const vista = opcion('vista');
const pj = Number(opcion('pj') ?? 0);
const condiciones = opcion('condiciones')?.split(',').map((s) => s.trim()).filter(Boolean);
const agotamiento = opcion('agotamiento') ? Number(opcion('agotamiento')) : undefined;
const salida = resolve(opcion('salida') ?? join(RAIZ, 'fuentes', 'capturas', 'captura.png'));
const escala = Number(opcion('escala') ?? 1);
const PUERTO = 5173;
const URL_APP = `http://localhost:${PUERTO}/`;

const requerir = createRequire(join(execSync('npm root -g').toString().trim(), 'noop.js'));
const { chromium } = requerir('playwright') as typeof import('playwright');

async function enMarcha() {
  try { return (await fetch(URL_APP)).ok; } catch { return false; }
}

let vite: ReturnType<typeof spawn> | null = null;
if (!(await enMarcha())) {
  vite = spawn('npx', ['vite', '--port', String(PUERTO), '--strictPort'], { cwd: RAIZ, stdio: 'ignore', detached: true });
  for (let i = 0; i < 60 && !(await enMarcha()); i++) await new Promise((r) => setTimeout(r, 500));
  if (!(await enMarcha())) throw new Error('Vite no ha arrancado');
}

const navegador = await chromium.launch();
try {
  const pagina = await (await navegador.newContext({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: escala })).newPage();
  pagina.on('pageerror', (e) => console.error('Error en la página:', e.message));
  await pagina.goto(URL_APP);
  await pagina.evaluate(async ({ pj, condiciones, agotamiento }) => {
    localStorage.clear();
    const { estadoInicial } = await import('/src/data/semilla.ts');
    const { crearLocal, guardarRol } = await import('/src/store/campanas.ts');
    const e = estadoInicial();
    if (condiciones) e.personajes[pj].condiciones = condiciones;
    if (agotamiento != null) e.personajes[pj].agotamiento = agotamiento;
    guardarRol(crearLocal(e), { tipo: 'dm' });
  }, { pj, condiciones, agotamiento });
  await pagina.reload();
  // La intro dura unos segundos: se espera a que salga la campaña
  await pagina.locator('button', { hasText: 'La Compañía' }).first().click({ timeout: 20000 });
  const entrar = pagina.getByRole('button', { name: /^Entrar$/ });
  await entrar.first().click({ timeout: 5000 }).catch(() => {});
  await pagina.waitForTimeout(1500);
  if (vista) { await pagina.getByRole('button', { name: vista, exact: true }).click(); await pagina.waitForTimeout(1200); }
  for (const sel of todas('clic')) { await pagina.locator(sel).first().click(); await pagina.waitForTimeout(500); }

  mkdirSync(dirname(salida), { recursive: true });
  const el = opcion('elemento');
  if (el) {
    const loc = pagina.locator(el).first();
    await loc.scrollIntoViewIfNeeded();
    await loc.screenshot({ path: salida });
  } else {
    await pagina.screenshot({ path: salida });
  }
  console.log(`Captura: ${salida}`);
} finally {
  await navegador.close();
  if (vite?.pid) process.kill(-vite.pid);
}
