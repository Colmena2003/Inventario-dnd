// Auditoría jugable, 3ª vuelta (2027-01): «Prueba Moana», la mazmorra. Mantiene abiertos los navegadores del Máster y
// las cinco jugadoras y recibe los pasos por HTTP (código JS con `a`, `dm`, `h`, `log`), como c-mando.ts. Además espía
// la red de cada jugadora: toda respuesta del Supabase y todo mensaje del tiempo real se miran buscando lo que no le
// toca (secretos de esta campaña y cualquier cosa de las otras dos que juegan a la vez en el mismo servidor).
//   AUD_SB=54451 AUD_WEB=5351 AUD_DATOS=… npx tsx e2e/auditoria/m-mando.ts 5371 dm,Moana,Raya,Elena,Tiana,Vaiana
import { createServer } from 'node:http';
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { abrirActor, captura, cerrarActor, crearCampana, DATOS, guardar, lanzar, leer, SB, WEB, type Actor } from './arnes';
import type { Page } from 'playwright';

const PUERTO = Number(process.argv[2] ?? 5371);
const QUIEN = (process.argv[3] ?? 'dm,Moana,Raya,Elena,Tiana,Vaiana').split(',');
const b = await lanzar();
const a: Record<string, Actor> = {};

/** Lo que nunca debe llegar a una jugadora de «Prueba Moana». */
const AJENO = [/SECRETO-RAPUNZEL/, /SECRETO-MULAN/, /SECRETO-MUL[AÁ]N/i, /Rapunzel/, /Pocahontas/, /Jasmine/, /Mul[aá]n/, /M[eé]rida/, /\bAriel\b/, /\bBella\b/];
const PROPIO = /SECRETO-MOANA[-\w]*/g;
export const fugas: { quien: string; via: string; que: string; t: number; trozo: string }[] = [];
const vistos: Record<string, { respuestas: number; ws: number; bytes: number }> = {};
const revisar = (quien: string, via: string, txt: string) => {
  const v = (vistos[quien] ??= { respuestas: 0, ws: 0, bytes: 0 });
  if (via === 'ws') v.ws++; else v.respuestas++;
  v.bytes += txt.length;
  const marcas: string[] = [];
  for (const r of AJENO) { const m = txt.match(r); if (m) marcas.push(m[0]); }
  if (quien !== 'dm') for (const m of txt.match(PROPIO) ?? []) marcas.push(m);
  for (const m of new Set(marcas)) {
    const i = txt.indexOf(m);
    const f = { quien, via, que: m, t: Date.now(), trozo: txt.slice(Math.max(0, i - 80), i + 80) };
    fugas.push(f);
    appendFileSync(join(DATOS, 'fugas.jsonl'), JSON.stringify(f) + '\n');
  }
};

async function entrarComo(nombre: string) {
  const x = await abrirActor(b, nombre);
  x.page.on('dialog', (d) => { void d.accept(); });
  x.page.on('response', async (r) => { if (!r.url().startsWith(SB)) return; const t = await r.text().catch(() => ''); revisar(nombre, r.url().replace(SB, '').slice(0, 60), t); });
  x.page.on('websocket', (w) => w.on('framereceived', (f) => { if (typeof f.payload === 'string') revisar(nombre, 'ws', f.payload); }));
  a[nombre] = x;
  const p = x.page;
  let codigo = leer<string>('codigo');
  if (nombre === 'dm' && !codigo) {
    codigo = await crearCampana(p, 'Prueba Moana', { edicion: '2024' });
    guardar('codigo', codigo);
    return;
  }
  await p.goto(`${WEB}/?party=${codigo}`);
  const boton = p.getByRole('complementary').getByRole('button', { name: 'Entrar' });
  if (await boton.waitFor({ timeout: 8000 }).then(() => true, () => false)) await boton.click();
  const quien = p.getByRole('heading', { name: '¿Quién eres?' });
  if (nombre !== 'dm' && await quien.waitFor({ timeout: 6000 }).then(() => true, () => false)) {
    const suyo = p.getByRole('dialog').getByRole('button', { name: new RegExp(nombre) }).first();
    if (await suyo.isVisible().catch(() => false)) { await suyo.click(); await quien.waitFor({ state: 'hidden' }); }
  }
  await p.waitForTimeout(1200);
}
for (const n of QUIEN) await entrarComo(n);

const h = {
  ficha: (p: Page, nombre: string) => p.locator(`.mf:not(.fantasma)[aria-label^="${nombre}"]`).first(),
  barra: (p: Page) => p.getByRole('region', { name: 'Barra de mano' }),
  pend: async (p: Page) => (await p.locator('.mesa-tv-pend').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').slice(0, 200)),
  turno: async (p: Page) => (await p.locator('.ini-p.turno').getAttribute('aria-label').catch(() => '-')) ?? '-',
  foto: (p: Page, n: string) => captura(p, n),
  dados: (p: Page, v: number | null) => p.evaluate((v) => {
    const w = window as unknown as { __rnd?: typeof crypto.getRandomValues };
    w.__rnd ??= crypto.getRandomValues.bind(crypto);
    if (v === null) { crypto.getRandomValues = w.__rnd; return; }
    crypto.getRandomValues = (<T extends ArrayBufferView | null>(x: T) => { if (x instanceof Uint32Array) x.fill(v); return x; }) as typeof crypto.getRandomValues;
  }, v),
  registro: async (p: Page, n = 6) => (await p.locator('.reg-entrada, .registro li').allInnerTexts().catch(() => [])).slice(-n).map((t) => t.replace(/\s+/g, ' ').slice(0, 220)),
  fugas: () => fugas,
  vistos: () => vistos,
  mesa: async (p: Page) => { await p.evaluate(() => { location.hash = 'mesa'; }); await p.locator('.mesa-riel, .bm').first().waitFor({ timeout: 30_000 }); },
  cofre: (p: Page) => p.evaluate(() => { location.hash = ''; }),
  texto: async (p: Page, sel = 'body', n = 3000) => (await p.locator(sel).first().innerText()).replace(/\n+/g, ' · ').slice(0, n),
  botones: async (p: Page, sel = 'body') => (await p.locator(sel).first().locator('button:visible').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim()).filter(Boolean),
};

createServer(async (req, res) => {
  let cuerpo = '';
  for await (const c of req) cuerpo += c;
  try {
    if (req.url === '/salir') { for (const x of Object.values(a)) await cerrarActor(x); await b.close(); res.end('adiós'); process.exit(0); }
    if (req.url?.startsWith('/cerrar/')) { const n = decodeURIComponent(req.url.slice(8)); await cerrarActor(a[n]); delete a[n]; res.end('cerrado ' + n); return; }
    if (req.url?.startsWith('/entrar/')) { await entrarComo(decodeURIComponent(req.url.slice(8))); res.end('ok'); return; }
    const salida: string[] = [];
    const log = (...x: unknown[]) => salida.push(x.map((y) => typeof y === 'string' ? y : JSON.stringify(y)).join(' '));
    const f = new (Object.getPrototypeOf(async () => {}).constructor)('a', 'dm', 'h', 'log', cuerpo);
    const r = await f(a, a.dm?.page, h, log);
    if (r !== undefined) log(r);
    res.end(salida.join('\n') + '\n');
  } catch (e) { res.statusCode = 500; res.end(String((e as Error).stack ?? e).slice(0, 1500) + '\n'); }
}).listen(PUERTO, '127.0.0.1', () => console.log('mando listo en', PUERTO));
