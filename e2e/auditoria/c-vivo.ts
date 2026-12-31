// Auditoría del Cofre (2ª vuelta, 2026-12-31): deja abiertos los navegadores del Máster y de las jugadoras y ejecuta
// pasos a demanda, sin volver a abrir nada entre paso y paso (como una partida de verdad que sigue).
//   AUD_SB=… AUD_WEB=… AUD_DATOS=… QUIEN=dm,Blancanieves,… VIVO_PUERTO=5339 npx tsx e2e/auditoria/c-vivo.ts
//   curl -s localhost:5339/?paso=/ruta/al/paso.ts        → ejecuta `export default async (actores, util) => …`
//   curl -s localhost:5339/?abrir=Aurora | ?cerrar=Aurora | ?salir=1
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import type { Page } from 'playwright';
import { abrirActor, captura, cerrarActor, entrar, lanzar, leer, SB, type Actor } from './arnes';

/** Lo que el servidor guarda de la campaña, tal como se lo da a esa persona (leer_tablas con su sesión). */
export async function filas(p: Page, codigo: string) {
  return p.evaluate(async ([sb, cod]) => {
    const s = JSON.parse(localStorage.getItem('cofre:sesion') ?? '{}');
    const r = await fetch(`${sb}/rest/v1/rpc/leer_tablas`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: 'x', authorization: `Bearer ${s.access_token}` }, body: JSON.stringify({ p_id: cod }) });
    return r.json();
  }, [SB, codigo] as const);
}

async function main() {
  const b = await lanzar();
  const codigo = leer<string>('codigo')!;
  const actores: Record<string, Actor> = {};
  const http: string[] = [];
  async function abrir(n: string) {
    const a = await abrirActor(b, n);
    a.page.on('response', async (r) => { if (r.status() >= 400 && !r.url().includes('/auth/')) { let t = ''; try { t = (await r.text()).slice(0, 300); } catch { /* */ } http.push(`[${n}] HTTP ${r.status()} ${r.url().replace(/^https?:\/\/[^/]+/, '').slice(0, 80)} ${t}`); } });
    await entrar(a.page, codigo);
    actores[n] = a;
    await a.page.locator('.camp-carta, .rejilla').first().waitFor({ timeout: 30000 }).catch(() => {});
  }
  for (const n of (process.env.QUIEN ?? 'dm,Blancanieves').split(',')) await abrir(n);
  console.log('listo', Object.keys(actores).join(','));
  let n = 0;
  createServer(async (req, res) => {
    const u = new URL(req.url ?? '/', 'http://x');
    const salida: string[] = [];
    const log = (...a: unknown[]) => salida.push(a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' '));
    try {
      if (u.searchParams.get('abrir')) { for (const q of u.searchParams.get('abrir')!.split(',')) await abrir(q); log('abiertos', Object.keys(actores)); }
      else if (u.searchParams.get('cerrar')) { for (const q of u.searchParams.get('cerrar')!.split(',')) { await cerrarActor(actores[q]); delete actores[q]; } log('quedan', Object.keys(actores)); }
      else if (u.searchParams.get('salir')) { for (const a of Object.values(actores)) await cerrarActor(a).catch(() => {}); await b.close(); res.end('adiós\n'); process.exit(0); }
      else {
        const m = await import(pathToFileURL(u.searchParams.get('paso')!).href + `?v=${++n}`);
        for (const a of Object.values(actores)) a.errores.length = 0;
        http.length = 0;
        const r = await m.default(actores, { captura, codigo, log, filas: (p: Page) => filas(p, codigo) });
        if (r !== undefined) log('→', r);
      }
    } catch (e) { log('FALLO', String((e as Error)?.stack ?? e).slice(0, 1500)); }
    for (const a of Object.values(actores)) if (a.errores.length) log(a.nombre, 'errores', a.errores.slice(0, 6));
    if (http.length) log('http', http.slice(0, 12));
    res.end(salida.join('\n') + '\n');
  }).listen(Number(process.env.VIVO_PUERTO ?? 5339));
}
main().catch((e) => { console.error(e); process.exit(1); });
