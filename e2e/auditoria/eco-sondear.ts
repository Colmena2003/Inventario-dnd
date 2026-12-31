// Economía: ejecuta un trozo de código (archivo en ECO_PASO) con el Máster y las jugadoras abiertas. Para explorar.
import { abrirActor, captura, cerrarActor, entrar, lanzar, leer, type Actor } from './arnes';
import { pathToFileURL } from 'node:url';
import type { Page } from 'playwright';
import { SB } from './arnes';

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
  const quien = (process.env.QUIEN ?? 'dm,Blancanieves').split(',');
  const actores: Record<string, Actor> = {};
  for (const n of quien) {
    const a = await abrirActor(b, n);
    await entrar(a.page, codigo);
    actores[n] = a;
    a.page.on('response', async (r) => { if (r.status() >= 400) { let t = ''; try { t = (await r.text()).slice(0, 300); } catch {} console.log(`[${n}] HTTP ${r.status()} ${r.url().replace(/^https?:\/\/[^/]+/, '').slice(0, 80)} ${t}`); } });
  }
  await Promise.all(Object.values(actores).map((a) => a.page.locator('.camp-carta, .rejilla').first().waitFor({ timeout: 30000 }).catch(() => {})));
  await new Promise((r) => setTimeout(r, 2500));
  const paso = await import(pathToFileURL(process.env.ECO_PASO!).href);
  try { await paso.default(actores, { captura, codigo, filas: (p: Page) => filas(p, codigo) }); }
  catch (e) { console.error('FALLO', e); for (const a of Object.values(actores)) await captura(a.page, `fallo-${a.nombre}`); }
  for (const a of Object.values(actores)) { if (a.errores.length) console.log(a.nombre, "errores", a.errores.slice(0, 5)); await cerrarActor(a).catch(() => {}); }
  await b.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
