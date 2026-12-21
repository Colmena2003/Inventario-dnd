// Capturas de la Forma salvaje (ventana de transformarse, su editor y el rasgo en la ficha) con una campaña local de
// prueba con nombres de princesas Disney. Necesita la web en marcha sin Supabase:
//
//   npx tsx scripts/captura-formas.ts --puerto 5174 --salida /tmp/capturas --edicion 2014 --nivel 6 --luna

import { chromium } from 'playwright';

const args = process.argv.slice(2);
const opcion = (k: string) => { const i = args.indexOf(`--${k}`); return i >= 0 ? args[i + 1] : undefined; };
const salida = opcion('salida') ?? '/tmp';
const URL_APP = `http://localhost:${opcion('puerto') ?? 5174}/`;
const edicion = opcion('edicion') === '2024' ? '2024' : '2014';
const druida = { edicion, nivel: Number(opcion('nivel') ?? 6), subclase: opcion('circulo') ?? (args.includes('--luna') ? 'Circle of the Moon' : 'Circle of the Land') };

/** Un rasgo de círculo (Starry Form, Symbiotic Entity…): en vez de la Forma salvaje, captura su ventana antes y después de usarlo. */
const rasgo = opcion('rasgo');
const navegador = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
try {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: Number(opcion('escala') ?? 1) });
  await ctx.addInitScript('globalThis.__name = (f) => f');
  const p = await ctx.newPage();
  p.setDefaultTimeout(15000);
  p.on('pageerror', (e) => console.error('Error en la página:', e.message));
  await p.goto(URL_APP, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await p.evaluate(async (d) => {
    localStorage.clear();
    const { estadoInicial } = await import('/src/data/semilla.ts');
    const { crearLocal, guardarRol } = await import('/src/store/campanas.ts');
    const e = estadoInicial();
    const princesas = ['Mérida', 'Mulán', 'Tiana', 'Blancanieves'];
    e.party = { ...e.party, nombre: 'Prueba Mérida', edicion: d.edicion } as never;
    e.personajes = e.personajes.map((q, i) => ({ ...q, nombre: princesas[i] ?? q.nombre }));
    e.personajes[0] = {
      ...e.personajes[0], edicion: d.edicion, clases: [{ clase: 'Druida', nivel: d.nivel, subclase: d.subclase }], pvMax: 45, pvActual: 45,
      habilidades: [{ id: 'ws', nombre: 'Wild Shape', origen: 'Druid', detalle: 'Te transformas en una bestia.' }, ...(d.rasgo ? [{ id: 'rc', nombre: d.rasgo, tipo: 'subclase', descripcion: 'expend a use of your Wild Shape' }] : [])],
    } as never;
    guardarRol(crearLocal(e), { tipo: 'dm' });
  }, { ...druida, rasgo });
  await p.goto(URL_APP, { waitUntil: 'domcontentloaded' });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.locator('button', { hasText: 'Prueba Mérida' }).first().click().catch(() => {});
  await p.waitForTimeout(2500);
  const foto = async (n: string) => { await p.waitForTimeout(700); await p.screenshot({ path: `${salida}/${n}.png` }); };
  const pulsar = (nombre: string | RegExp) => p.getByRole('button', { name: nombre }).first().click();
  await p.locator('[aria-label^="Mérida, "]').first().click();
  await p.waitForTimeout(500);
  await p.getByRole('button', { name: /^Rasgos/ }).or(p.getByRole('tab', { name: /^Rasgos/ })).first().click();
  await foto('0-ficha');
  if (rasgo) {
    const usar = new RegExp(`^Usar ${rasgo}`);
    await pulsar(usar);
    await p.waitForSelector('.panel.lz');
    await foto('1-circulo');
    await p.locator('.panel.lz .btn.pri').click();
    await p.waitForTimeout(1500);
    await pulsar(usar);
    await foto('2-circulo-activo');
  } else {
  await pulsar(/Usar Wild Shape/);
  await p.waitForSelector('.fs-bestia');
  await p.locator('.fs-bestia').nth(2).click();
  await foto('1-transformarse');
  await p.locator('.fs-editar').click();
  await p.locator('.fs-bestia').nth(1).click();
  await foto('2-editar');
  // Con una de más nivel, guardada y a la vista en su lista
  await p.locator('.fs-edicion input[type=checkbox]').check();
  await p.locator('.fs-buscar').fill('brown bear');
  await p.locator('.fs-bestia').first().click();
  await foto('3-sin-limites');
  const guardar = p.locator('.fs .btn.pri');
  if (await guardar.isEnabled()) await guardar.click();
  await foto('4-guardada');
  console.log(edicion, 'en su lista:', await p.locator('.fs-bestia').count(), '·', await p.locator('.fs-datos b').allInnerTexts());
  }
} finally {
  await navegador.close();
}
