// Capturas del compendio de criaturas (herramienta del Máster en la Mesa) para el informe de la actualización, con
// una campaña local de prueba con nombres de princesas Disney. Necesita la web en marcha sin Supabase:
//
//   npx tsx scripts/captura-compendio.ts --puerto 5189 --salida /tmp/capturas

import { chromium, type Page } from 'playwright';

const args = process.argv.slice(2);
const opcion = (k: string) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : undefined; };
const salida = opcion('salida') ?? '/tmp';
const URL_APP = `http://localhost:${opcion('puerto') ?? 5174}/`;

const navegador = await chromium.launch();
try {
  const ctx = await navegador.newContext({ viewport: { width: 1920, height: 1080 } });
  await ctx.addInitScript('globalThis.__name = (f) => f');
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.error('Error en la página:', e.message));
  await p.goto(URL_APP, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await p.evaluate(async () => {
    localStorage.clear();
    const { estadoInicial } = await import('/src/data/semilla.ts');
    const { crearLocal, guardarRol } = await import('/src/store/campanas.ts');
    const e = estadoInicial();
    const princesas = ['Blancanieves', 'Mulán', 'Tiana', 'Mérida'];
    e.party = { ...e.party, nombre: 'Prueba Blancanieves' };
    e.personajes = e.personajes.map((q, i) => ({ ...q, nombre: princesas[i] ?? q.nombre }));
    e.escenas = [{ id: 'esc', nombre: 'Prado', visible: true, cuadricula: { px: 70 }, creada: 1, actualizada: 1 }] as never;
    e.mesa = { activa: 'esc' } as never;
    e.fichas = e.personajes.map((q, i) => ({ id: `f-${q.id}`, escenaId: 'esc', actorId: q.id, x: 6 + i, y: 6, creada: 1, actualizada: 1 })) as never;
    guardarRol(crearLocal(e), { tipo: 'dm' });
  });
  await p.goto(`${URL_APP}#mesa`, { waitUntil: 'domcontentloaded' });
  await p.locator('button', { hasText: 'Prueba Blancanieves' }).first().click({ timeout: 20000 }).catch(() => {});
  await p.getByRole('button', { name: 'Navegación' }).click({ timeout: 30000 });
  await p.getByRole('button', { name: 'Compendio de criaturas' }).click();
  await p.waitForSelector('.comp-cr-fila', { timeout: 30000 });
  const edicion = async (t: string) => { await p.locator('.comp-cr .selector-edicion button', { hasText: t }).first().click(); await p.waitForTimeout(300); };
  const buscar = async (t: string) => { await p.getByPlaceholder('Buscar…').fill(t); await p.waitForTimeout(500); };
  const foto = async (n: string) => { await p.waitForTimeout(1500); await p.screenshot({ path: `${salida}/${n}.png` }); };
  const abrir = async (nombre: string, ed?: string) => {
    const fila = p.locator('.comp-cr-fila').filter({ has: p.locator('.comp-cr-nombre b', { hasText: new RegExp(`^${nombre.replace(/[()]/g, '\\$&')}$`) }) }).filter(ed ? { hasText: ed } : {});
    await fila.first().locator('.comp-cr-ver').click();
  };
  // 1. El dragón rojo de 2014
  await edicion('Las dos');
  await buscar('dragon');
  await abrir('Adult Red Dragon', '2014');
  await foto('1-compendio-dragon');
  // 2. Formas del druida (2014, nivel 4)
  await buscar('');
  await edicion('2014');
  await p.getByRole('button', { name: 'Formas del druida' }).click();
  await p.locator('.comp-cr-forma input[type=number]').fill('4');
  await buscar('wolf');
  await abrir('Wolf');
  await foto('2-formas-druida');
  await p.getByRole('button', { name: 'Formas del druida' }).click();
  // 3. Una invocación: espíritu bestial de tierra (2024) a nivel 4
  await edicion('2024');
  await buscar('bestial spirit');
  await abrir('Bestial Spirit (Land)');
  await p.locator('.comp-cr-invoca select').first().selectOption('4');
  await foto('3-invocacion-nivel');
  await p.locator('.comp-cr-acc .btn').click();
  // 4. El dragón al bestiario y al tablero, con su barra
  await edicion('2014');
  await buscar('adult red dragon');
  await abrir('Adult Red Dragon');
  await p.locator('.comp-cr-acc .btn').click();
  await p.locator('button[title="Tablero virtual"], button[aria-label="Tablero virtual"]').first().click();
  await p.getByRole('button', { name: 'Criaturas' }).click();
  await p.getByRole('button', { name: 'Poner Adult Red Dragon en el centro del mapa' }).click();
  await p.getByRole('button', { name: 'Ponerla' }).click();
  await p.getByRole('button', { name: 'Criaturas' }).click();
  await p.locator('[aria-label^="Adult Red Dragon 1 ·"]').first().click();
  await foto('4-dragon-barra');
} finally {
  await navegador.close();
}
