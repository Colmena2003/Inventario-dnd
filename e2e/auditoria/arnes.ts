// Arnés de la auditoría jugable (2026-12-26): un Máster y varias jugadoras, cada una en su navegador (contexto) con su
// sesión, contra el Supabase de mentira de este PC. Nada de nube: campañas inventadas con nombres de princesas Disney.
// Puertos por variables (AUD_SB, AUD_WEB) para que varias sesiones de prueba no se pisen.

import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const SB = `http://127.0.0.1:${process.env.AUD_SB ?? '54341'}`;
export const WEB = `http://localhost:${process.env.AUD_WEB ?? '5241'}`;
export const DATOS = process.env.AUD_DATOS ?? join(process.cwd(), '.auditoria');
mkdirSync(DATOS, { recursive: true });

export interface Actor {
  nombre: string;
  ctx: BrowserContext;
  page: Page;
  errores: string[];
  bytes: { total: number; porTipo: Record<string, number>; peticiones: number; fallidas: string[] };
  /** Llamadas al servidor (rpc): cuándo salió (Date.now), cuánto tardó y cómo acabó. */
  rpc: { fn: string; t: number; ms: number; estado: number }[];
  /** Cuándo llegó cada mensaje del tiempo real (Date.now) y un trozo de su texto. */
  ws: { t: number; txt: string }[];
}

const estadoDe = (nombre: string) => join(DATOS, `sesion-${nombre}.json`);

/** Abre un navegador para una persona. Si ya había jugado, recupera su sesión (como volver a abrir su navegador). */
export async function abrirActor(browser: Browser, nombre: string, viewport = { width: 1920, height: 1080 }): Promise<Actor> {
  const f = estadoDe(nombre);
  const ctx = await browser.newContext({ viewport, locale: 'es-ES', ...(existsSync(f) ? { storageState: f } : {}) });
  const page = await ctx.newPage();
  const a: Actor = { nombre, ctx, page, errores: [], bytes: { total: 0, porTipo: {}, peticiones: 0, fallidas: [] }, rpc: [], ws: [] };
  page.on('websocket', (w) => w.on('framereceived', (f) => { const txt = typeof f.payload === 'string' ? f.payload : ''; if (!/phx_reply|heartbeat|presence/.test(txt)) a.ws.push({ t: Date.now(), txt: txt.slice(0, 120) }); }));
  const salida = new Map<unknown, number>();
  page.on('request', (r) => { if (r.url().includes('/rpc/')) salida.set(r, Date.now()); });
  page.on('requestfinished', async (r) => {
    const t = salida.get(r); if (t === undefined) return;
    const res = await r.response().catch(() => null);
    a.rpc.push({ fn: r.url().split('/rpc/')[1], t, ms: Date.now() - t, estado: res?.status() ?? 0 });
  });
  page.on('console', (m) => { if (m.type() === 'error') a.errores.push(m.text().slice(0, 300)); });
  page.on('pageerror', (e) => a.errores.push(`pageerror: ${e.message.slice(0, 300)}`));
  page.on('requestfailed', (r) => { if (!/youtube|ytimg|google/.test(r.url())) a.bytes.fallidas.push(`${r.failure()?.errorText} ${r.url().slice(0, 120)}`); });
  page.on('response', async (r) => {
    a.bytes.peticiones++;
    const len = Number(r.headers()['content-length'] ?? 0);
    const tipo = r.request().resourceType();
    a.bytes.total += len; a.bytes.porTipo[tipo] = (a.bytes.porTipo[tipo] ?? 0) + len;
  });
  return a;
}

/** Cierra el navegador de esa persona guardando su sesión (localStorage y cookies), como al cerrar la pestaña. */
export async function cerrarActor(a: Actor) {
  await a.ctx.storageState({ path: estadoDe(a.nombre) });
  await a.ctx.close();
}

export const lanzar = () => chromium.launch({ headless: process.env.AUD_VER ? false : true, channel: process.env.AUD_CANAL as 'chrome' | undefined });

/** Guarda datos que se comparten entre sesiones de juego (código de campaña…). */
export function guardar(clave: string, valor: unknown) {
  const f = join(DATOS, 'campana.json');
  const d = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {};
  d[clave] = valor; writeFileSync(f, JSON.stringify(d, null, 2));
}
export function leer<T = unknown>(clave: string): T | undefined {
  const f = join(DATOS, 'campana.json');
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8'))[clave] : undefined;
}

/** Mide cuánto tarda algo (ms) y lo apunta. */
export const medidas: { que: string; ms: number; extra?: string }[] = [];
export async function medir<T>(que: string, f: () => Promise<T>, extra?: string): Promise<T> {
  const t = performance.now();
  const r = await f();
  medidas.push({ que, ms: Math.round(performance.now() - t), extra });
  return r;
}
export function guardarMedidas(nombre: string) {
  writeFileSync(join(DATOS, `medidas-${nombre}.json`), JSON.stringify(medidas, null, 2));
}

export async function captura(p: Page, nombre: string) {
  mkdirSync(join(DATOS, 'capturas'), { recursive: true });
  await p.screenshot({ path: join(DATOS, 'capturas', `${nombre}.png`) });
}

/** El Máster crea una campaña nueva desde la pantalla de inicio (asistente de tres pasos) y devuelve el código. */
export async function crearCampana(p: Page, nombre: string, opciones: { edicion?: '2014' | '2024' } = {}) {
  await p.goto(WEB + '/');
  await p.locator('.camp-carta.nueva').click();
  const d = p.getByRole('dialog');
  await d.getByRole('textbox').first().fill(nombre);
  await d.getByPlaceholder('Nombre del DM').fill('Hada Madrina');
  // La edición por defecto del asistente es 2014: la de 2024 también hay que pulsarla
  if (opciones.edicion) await d.getByRole('radio', { name: new RegExp(opciones.edicion) }).click();
  const hecho = d.getByRole('button', { name: 'Hecho' });
  for (let i = 0; i < 6 && !(await hecho.isVisible()); i++) { await d.getByRole('button').last().click(); await p.waitForTimeout(600); }
  await p.waitForURL(/party=/, { timeout: 30_000 });
  const codigo = new URL(p.url()).searchParams.get('party')!;
  await hecho.click();
  return codigo;
}

/** Una jugadora entra con el código. Si no tiene sesión, le sale «¿Quién eres?». */
export async function entrar(p: Page, codigo: string) {
  await p.goto(`${WEB}/?party=${codigo}`);
  const boton = p.getByRole('complementary').getByRole('button', { name: 'Entrar' });
  if (await boton.waitFor({ timeout: 8000 }).then(() => true, () => false)) await boton.click();
}

export const irAMesa = async (p: Page) => { await p.evaluate(() => { location.hash = 'mesa'; }); await p.locator('.bm').first().waitFor({ timeout: 30_000 }); };
export const irACofre = async (p: Page) => { await p.evaluate(() => { location.hash = ''; }); };

/** Espera a que una condición se cumpla en la página y devuelve cuánto tardó (ms), o -1 si no llegó. */
export async function esperarMs(p: Page, f: () => Promise<boolean>, max = 20_000) {
  const t = performance.now();
  while (performance.now() - t < max) { if (await f().catch(() => false)) return Math.round(performance.now() - t); await p.waitForTimeout(50); }
  return -1;
}

/** Memoria JS de la página (Chromium). */
export const memoria = (p: Page) => p.evaluate(() => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0);
