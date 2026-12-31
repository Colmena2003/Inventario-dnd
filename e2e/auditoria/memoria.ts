// Sesión larga: el Máster y una jugadora; el Máster cambia 30 veces entre el mapa ligero y el cargado. Memoria JS
// (tras recoger basura) cada 5 cambios, y de dónde sale cada respuesta 4xx.
//   AUD_DATOS=<carpeta> npx tsx e2e/auditoria/memoria.ts
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import { abrirActor, WEB } from './arnes';
import { MAPA } from './copia';

const b = await chromium.launch({ args: ['--js-flags=--expose-gc', '--enable-precise-memory-info'] });
const { ancho, alto } = MAPA;
const png = await sharp(Buffer.alloc(ancho * alto * 3, 90), { raw: { width: ancho, height: alto, channels: 3 } }).jpeg().toBuffer();
const dm = await abrirActor(b, 'mem-dm-' + Date.now()); const jug = await abrirActor(b, 'mem-jug-' + Date.now());
for (const a of [dm, jug]) {
  await a.ctx.route('http://mapas.test/**', (r) => r.fulfill({ contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: png }));
  await a.ctx.addInitScript(() => { try { sessionStorage.setItem('cofre:intro-vista', '1'); localStorage.setItem('cofre:dados-ritmo', 'sin'); } catch { /* */ } });
  a.page.on('response', (r) => { if (r.status() >= 400 && r.status() !== 401) console.log(a.nombre, r.status(), r.request().method(), r.url().replace(/^.*\/\/[^/]+/, '').slice(0, 100), r.request().postData()?.slice(0, 120)); });
}
await dm.page.goto(WEB + '/');
const elegir = dm.page.waitForEvent('filechooser');
await dm.page.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
await (await elegir).setFiles({ name: 'm.json', mimeType: 'application/json', buffer: Buffer.from(execFileSync('npx', ['tsx', 'e2e/auditoria/copia.ts', '--medir', 'Prueba Tiana'], { encoding: 'utf8', maxBuffer: 64 << 20 })) });
await dm.page.waitForURL(/party=/); const codigo = new URL(dm.page.url()).searchParams.get('party');
await dm.page.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
await jug.page.goto(`${WEB}/?party=${codigo}`);
await jug.page.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
await jug.page.getByRole('dialog').getByRole('button', { name: /Blancanieves/ }).click();
for (const a of [dm, jug]) { const u = new URL(a.page.url()); await a.page.goto(`${WEB}${u.pathname}${u.search}#mesa`); await a.page.locator('.mesa-tv-lienzo[data-escena="esc-claro"]').waitFor(); }
const mem = async () => Promise.all([dm, jug].map((a) => a.page.evaluate(() => { (window as unknown as { gc?: () => void }).gc?.(); return Math.round(((performance as unknown as { memory: { usedJSHeapSize: number } }).memory.usedJSHeapSize) / 1e5) / 10; })));
const nodos = async () => Promise.all([dm, jug].map((a) => a.page.evaluate(() => document.getElementsByTagName('*').length)));
console.log('cambios 0: memoria MB (Máster, jugadora)', await mem(), 'nodos', await nodos());
// Instantánea del montón de la jugadora: cuántos objetos hay de cada tipo
const cdp = await jug.ctx.newCDPSession(jug.page);
async function contar() {
  await jug.page.evaluate(() => (window as unknown as { gc?: () => void }).gc?.());
  let trozos = '';
  const f = (e: { chunk: string }) => { trozos += e.chunk; };
  cdp.on('HeapProfiler.addHeapSnapshotChunk', f);
  await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
  cdp.off('HeapProfiler.addHeapSnapshotChunk', f);
  const h = JSON.parse(trozos); const m = h.snapshot.meta; const nf = m.node_fields.length;
  const iTipo = m.node_fields.indexOf('type'), iNombre = m.node_fields.indexOf('name'), iTam = m.node_fields.indexOf('self_size');
  const tipos = m.node_types[0]; const cuenta = new Map<string, [number, number]>();
  for (let k = 0; k < h.nodes.length; k += nf) {
    const t = tipos[h.nodes[k + iTipo]]; const n = `${t}:${h.strings[h.nodes[k + iNombre]]}`.slice(0, 80);
    const c = cuenta.get(n) ?? [0, 0]; c[0]++; c[1] += h.nodes[k + iTam]; cuenta.set(n, c);
  }
  return cuenta;
}
const instantaneas: Map<string, [number, number]>[] = [];
const cajon = dm.page.getByRole('dialog', { name: 'Escenas' });
for (let i = 1; i <= 30; i++) {
  const dest = i % 2 ? 'Mazmorra' : 'Claro';
  if (!await cajon.isVisible()) await dm.page.getByRole('button', { name: 'Escenas', exact: true }).click();
  await cajon.getByRole('button', { name: `Opciones de ${dest}` }).click();
  await dm.page.getByRole('menu', { name: `Opciones de ${dest}` }).getByRole('menuitem', { name: 'Llevar al grupo aquí' }).click();
  await jug.page.locator(`.mesa-tv-lienzo[data-escena="esc-${dest === 'Claro' ? 'claro' : 'mazmorra'}"]`).waitFor({ timeout: 30_000 });
  await dm.page.waitForTimeout(700);
  if (i % 5 === 0) console.log(`cambios ${i}: memoria MB`, await mem(), 'nodos', await nodos());
  if (process.env.AUD_HEAP && (i === 6 || i === 16)) instantaneas.push(await contar());
}
if (instantaneas.length === 2) {
  const [a, z] = instantaneas; const filas = [...z].map(([n, [c, t]]) => [n, c - (a.get(n)?.[0] ?? 0), t - (a.get(n)?.[1] ?? 0)] as const).sort((x, y) => y[2] - x[2]).slice(0, 25);
  console.log('Lo que más crece entre el cambio 6 y el 16 (tipo:nombre, +objetos, +bytes):'); for (const f of filas) console.log('  ', f[0], f[1], f[2]);
}
console.log('errores consola', dm.errores.length, jug.errores.length, [...new Set([...dm.errores, ...jug.errores])].slice(0, 4));
await b.close();
