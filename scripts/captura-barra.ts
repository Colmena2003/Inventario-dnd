// Captura de la barra de mano de la Mesa con la party de ejemplo (nombres de princesas Disney), para revisar a ojo un
// cambio de la barra sin servidor. Necesita la web en marcha sin Supabase (la configuración «cofre-local», puerto 5174).
//
//   npx tsx scripts/captura-barra.ts --pj 0 --salida /tmp/barra.png
//   npx tsx scripts/captura-barra.ts --pj 0 --vacio --ancho 1280       (un guerrero de nivel 1 sin nada, como uno recién hecho)
//
// Opciones: --pj N (personaje, como jugador), --vacio (le quita armas, rasgos y conjuros y lo deja Guerrero 1),
// --combate (empieza un encuentro y le toca), --ancho/--alto (ventana), --escala N, --salida RUTA.

import { chromium } from 'playwright';

const args = process.argv.slice(2);
const opcion = (k: string) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : undefined; };
const hay = (k: string) => args.includes(`--${k}`);
const pj = Number(opcion('pj') ?? 0);
const salida = opcion('salida') ?? '/tmp/barra.png';
const URL_APP = `http://localhost:${opcion('puerto') ?? 5174}/`;

const navegador = await chromium.launch();
try {
  const ctx = await navegador.newContext({ viewport: { width: Number(opcion('ancho') ?? 1600), height: Number(opcion('alto') ?? 900) }, deviceScaleFactor: Number(opcion('escala') ?? 1) });
  const pagina = await ctx.newPage();
  pagina.on('pageerror', (e) => console.error('Error en la página:', e.message));
  await pagina.goto(URL_APP, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await pagina.evaluate(async ({ pj, vacio, combate }) => {
    localStorage.clear();
    const { estadoInicial } = await import('/src/data/semilla.ts');
    const { crearLocal, guardarRol } = await import('/src/store/campanas.ts');
    const e = estadoInicial();
    const princesas = ['Rapunzel', 'Mulán', 'Tiana', 'Mérida'];
    e.party = { ...e.party, nombre: 'Prueba Rapunzel' };
    e.personajes = e.personajes.map((p, i) => ({ ...p, nombre: princesas[i] ?? p.nombre }));
    const p = e.personajes[pj];
    if (vacio) {
      Object.assign(p, { clases: [{ clase: 'Guerrero', nivel: 1 }], habilidades: [], pvActual: 10, pvMax: 10 });
      e.objetos = e.objetos.filter((o) => !(o.propietario.tipo === 'personaje' && o.propietario.id === p.id));
    }
    if (combate) {
      e.encuentro = { activo: true, ronda: 1, turno: p.id, orden: e.personajes.map((x, i) => ({ id: x.id, tipo: 'personaje', iniciativa: 20 - i })) } as never;
    }
    guardarRol(crearLocal(e), { tipo: 'jugador', personajeId: p.id });
  }, { pj, vacio: hay('vacio'), combate: hay('combate') });
  await pagina.goto(`${URL_APP}#mesa`, { waitUntil: 'domcontentloaded' });
  await pagina.locator('button', { hasText: 'Prueba Rapunzel' }).first().click({ timeout: 20000 }).catch(() => {});
  await pagina.getByRole('button', { name: /^Entrar$/ }).first().click({ timeout: 4000 }).catch(() => {});
  await pagina.waitForTimeout(1500);
  if (!pagina.url().includes('#mesa')) { await pagina.goto(`${URL_APP}#mesa`); await pagina.waitForTimeout(1500); }
  await pagina.locator('.bm').first().waitFor({ timeout: 15000 });
  await pagina.waitForTimeout(1200);
  const caja = await pagina.locator('.bm').first().boundingBox();
  const alto = Number(opcion('alto') ?? 900);
  const y = Math.max(0, (caja?.y ?? alto - 260) - 120);
  await pagina.screenshot({ path: salida, clip: { x: 0, y, width: Number(opcion('ancho') ?? 1600), height: alto - y } });
  if (hay('dom')) {
    console.log(await pagina.evaluate(() => [...document.querySelectorAll('.bm .bm-ic, .bm .bm-clase')].map((el) => {
      const img = el.querySelector('img:not(.bm-costes img)') as HTMLImageElement | null;
      return `${el.getAttribute('aria-label') ?? el.querySelector('button')?.getAttribute('aria-label')} → ${img ? `${img.src.split('/').pop()} (${img.naturalWidth}px)` : el.querySelector('svg') ? 'dibujo' : '?'}`;
    }).join('\n')));
  }
  console.log(`Captura: ${salida}`);
} finally {
  await navegador.close();
}
