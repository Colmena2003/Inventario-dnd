// Cinco jugadoras tiran la iniciativa a la vez: ¿cuánto tarda cada pantalla (sin recargar) en tener las cinco?
//   AUD_DATOS=<carpeta> npx tsx e2e/auditoria/ini5.ts
import { execFileSync } from 'node:child_process';
import { abrirActor, lanzar, WEB, type Actor } from './arnes';
import { NOMBRES } from './copia';

const b = await lanzar();
const nuevo = async (n: string) => { const a = await abrirActor(b, `ini5-${n}-${Date.now()}`); await a.ctx.addInitScript(() => { try { sessionStorage.setItem('cofre:intro-vista', '1'); localStorage.setItem('cofre:dados-ritmo', 'sin'); } catch { /* */ } }); a.page.on('dialog', (d) => { void d.accept(); }); return a; };
const dm = await nuevo('dm');
await dm.page.goto(WEB + '/');
const elegir = dm.page.waitForEvent('filechooser');
await dm.page.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
await (await elegir).setFiles({ name: 'i.json', mimeType: 'application/json', buffer: Buffer.from(execFileSync('npx', ['tsx', 'e2e/auditoria/copia.ts', '--medir', 'Prueba Elsa'], { encoding: 'utf8', maxBuffer: 64 << 20 })) });
await dm.page.waitForURL(/party=/); const codigo = new URL(dm.page.url()).searchParams.get('party');
await dm.page.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
const jugs: Actor[] = [];
for (const n of NOMBRES) {
  const a = await nuevo(n); jugs.push(a);
  await a.page.goto(`${WEB}/?party=${codigo}`);
  await a.page.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
  await a.page.getByRole('dialog').getByRole('button', { name: new RegExp(n) }).click();
  await a.page.getByRole('heading', { name: '¿Quién eres?' }).waitFor({ state: 'hidden' });
}
for (const a of [dm, ...jugs]) { const u = new URL(a.page.url()); await a.page.goto(`${WEB}${u.pathname}${u.search}#mesa`); await a.page.locator('.mf:not(.fantasma)').first().waitFor({ timeout: 30_000 }); }
await dm.page.waitForTimeout(1500);
await dm.page.mouse.click(1700, 500); await dm.page.keyboard.press('Control+a'); await dm.page.keyboard.press('c');
await Promise.all(jugs.map((j) => j.page.getByRole('button', { name: /Tirar iniciativa/ }).waitFor({ timeout: 20_000 })));
const con = (a: Actor) => a.page.locator('.ini-p').evaluateAll((els) => els.filter((e) => /iniciativa \d/.test(e.getAttribute('aria-label') ?? '')).length);
const t0 = Date.now();
await Promise.all(jugs.map((j) => j.page.getByRole('button', { name: /Tirar iniciativa/ }).click()));
const listo = new Map<string, number>();
while (Date.now() - t0 < 90_000 && listo.size < 6) {
  for (const a of [dm, ...jugs]) if (!listo.has(a.nombre) && (await con(a)) >= 5) listo.set(a.nombre, Date.now() - t0);
  await dm.page.waitForTimeout(250);
}
for (const a of [dm, ...jugs]) console.log(a.nombre.split('-')[1], listo.get(a.nombre) ?? `sin las cinco a los 90 s (tiene ${await con(a)})`, 'ms', '· rpc aplicar_accion:', a.rpc.filter((x) => x.t >= t0 && x.fn === 'aplicar_accion').map((x) => `+${x.t - t0}:${x.estado}`).join(' '));
await b.close();
