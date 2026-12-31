// Auditoría de combate (2ª vuelta): mantiene abiertos los navegadores del Máster y las jugadoras de «Prueba Jasmine» y
// recibe pasos del recorrido por HTTP (código JS con `a`, `dm`, `h` a mano), para jugar como en una partida sin volver
// a abrir todo en cada paso. Solo escucha en 127.0.0.1.
//   AUD_SB=54411 AUD_WEB=5311 AUD_DATOS=… npx tsx e2e/auditoria/c-mando.ts 5399 dm,Mulán,Rapunzel,Tiana,Mérida
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { abrirActor, captura, cerrarActor, guardar, lanzar, leer, WEB, type Actor } from './arnes';
import type { Page } from 'playwright';

const PUERTO = Number(process.argv[2] ?? 5399);
const QUIEN = (process.argv[3] ?? 'dm,Mulán,Rapunzel,Tiana,Mérida').split(',');
const b = await lanzar();
const a: Record<string, Actor> = {};

async function entrarComo(nombre: string) {
  const x = await abrirActor(b, nombre);
  x.page.on('dialog', (d) => { void d.accept(); });
  a[nombre] = x;
  const p = x.page;
  let codigo = leer<string>('codigo');
  if (nombre === 'dm' && !codigo) {
    await p.goto(WEB + '/');
    const elegir = p.waitForEvent('filechooser');
    await p.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-jasmine.json', mimeType: 'application/json', buffer: readFileSync(process.env.AUD_COPIA!) });
    await p.waitForURL(/party=/, { timeout: 30_000 });
    codigo = new URL(p.url()).searchParams.get('party')!;
    guardar('codigo', codigo);
    await p.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
  } else {
    await p.goto(`${WEB}/?party=${codigo}`);
    const boton = p.getByRole('complementary').getByRole('button', { name: 'Entrar' });
    if (await boton.waitFor({ timeout: 8000 }).then(() => true, () => false)) await boton.click();
    const quien = p.getByRole('heading', { name: '¿Quién eres?' });
    if (nombre !== 'dm' && await quien.waitFor({ timeout: 6000 }).then(() => true, () => false)) {
      await p.getByRole('dialog').getByRole('button', { name: new RegExp(nombre) }).first().click();
      await quien.waitFor({ state: 'hidden' });
    }
  }
  await p.waitForTimeout(1200);
  await p.evaluate(() => { location.hash = 'mesa'; });
  await p.locator('.mesa-riel, .bm').first().waitFor({ timeout: 30_000 });
}
for (const n of QUIEN) await entrarComo(n);

// Ayudas para los pasos
const h = {
  ficha: (p: Page, nombre: string) => p.locator(`.mf:not(.fantasma)[aria-label^="${nombre}"]`).first(),
  barra: (p: Page) => p.getByRole('region', { name: 'Barra de mano' }),
  pend: async (p: Page) => (await p.locator('.mesa-tv-pend').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').slice(0, 200)),
  turno: async (p: Page) => (await p.locator('.ini-p.turno').getAttribute('aria-label').catch(() => '-')) ?? '-',
  foto: (p: Page, n: string) => captura(p, n),
  /** Fija los dados: cada d20 sale `v` (1..20) mientras dure; null los devuelve al azar. */
  dados: (p: Page, v: number | null) => p.evaluate((v) => {
    const w = window as unknown as { __rnd?: typeof crypto.getRandomValues };
    w.__rnd ??= crypto.getRandomValues.bind(crypto);
    if (v === null) { crypto.getRandomValues = w.__rnd; return; }
    crypto.getRandomValues = (<T extends ArrayBufferView | null>(x: T) => { if (x instanceof Uint32Array) x.fill(v); return x; }) as typeof crypto.getRandomValues;
  }, v),
  registro: async (p: Page, n = 6) => (await p.locator('.reg-entrada, .registro li').allInnerTexts().catch(() => [])).slice(-n).map((t) => t.replace(/\s+/g, ' ').slice(0, 220)),
  estado: (p: Page) => p.evaluate(() => (window as unknown as { __estado?: unknown }).__estado),
};

createServer(async (req, res) => {
  let cuerpo = '';
  for await (const c of req) cuerpo += c;
  try {
    if (req.url === '/salir') { for (const x of Object.values(a)) await cerrarActor(x); await b.close(); res.end('adiós'); process.exit(0); }
    if (req.url?.startsWith('/entrar/')) { await entrarComo(decodeURIComponent(req.url.slice(8))); res.end('ok'); return; }
    const salida: string[] = [];
    const log = (...x: unknown[]) => salida.push(x.map((y) => typeof y === 'string' ? y : JSON.stringify(y)).join(' '));
    const f = new (Object.getPrototypeOf(async () => {}).constructor)('a', 'dm', 'h', 'log', cuerpo);
    const r = await f(a, a.dm?.page, h, log);
    if (r !== undefined) log(r);
    res.end(salida.join('\n') + '\n');
  } catch (e) { res.statusCode = 500; res.end(String((e as Error).stack ?? e).slice(0, 1500) + '\n'); }
}).listen(PUERTO, '127.0.0.1', () => console.log('mando listo en', PUERTO, existsSync('x') ? '' : ''));
