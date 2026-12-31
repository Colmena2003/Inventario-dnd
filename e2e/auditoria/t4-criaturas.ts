// T4 · Criaturas: traer del compendio, poner varias, poner escondidas, enseñar, mover, quitar. Se mira qué ve cada
// jugadora y si lo escondido llega a su navegador (respuestas del servidor y tiempo real).
import { lanzar, cerrarActor, captura } from './arnes';
import { abrirEnMesa, fichasVisibles, errores } from './t-comun';

const QUIEN = ['dm', 'Blancanieves', 'Ariel'];
const b = await lanzar();
const a = await abrirEnMesa(b, QUIEN);
const dm = a.dm.page;
const log = (...x: unknown[]) => console.log('·', ...x);
// Todo lo que llega a cada jugadora: respuestas HTTP y mensajes del websocket
const llegado: Record<string, string[]> = {};
for (const n of QUIEN.slice(1)) {
  llegado[n] = [];
  const p = a[n].page;
  p.on('response', async (r) => { try { if (/127\.0\.0\.1/.test(r.url())) llegado[n].push(await r.text()); } catch { /* */ } });
  p.on('websocket', (ws) => ws.on('framereceived', (f) => llegado[n].push(String(f.payload))));
}
const mirar = async (paso: string) => {
  await dm.waitForTimeout(2500);
  for (const n of QUIEN) log(paso, n, (await fichasVisibles(a[n].page)).filter((f) => !/Blanca|Ceni|Aurora|Ariel@|Bella/.test(f)).join(' '));
  for (const n of QUIEN.slice(1)) log(paso, n, 'le ha llegado «Wolf»:', llegado[n].some((t) => /Wolf/.test(t)), '«Goblin»:', llegado[n].some((t) => /Goblin/.test(t)));
  for (const n of QUIEN) await captura(a[n].page, `t4-${paso}-${n}`);
};

// De día para que se vea todo
await dm.getByRole('button', { name: 'Vista del mapa' }).click();
await dm.getByRole('radio', { name: /^Luz del día/ }).click();
await dm.keyboard.press('Escape');

async function traer(nombre: string, cuantas: number, escondidas: boolean) {
  await dm.getByRole('button', { name: 'Criaturas', exact: true }).click();
  await dm.getByPlaceholder('Buscar (bestiario y compendio)…').fill(nombre);
  const enBest = dm.getByRole('button', { name: `Poner ${nombre} en el centro del mapa` });
  const delComp = dm.getByRole('button', { name: `Traer ${nombre} del compendio y ponerla en el mapa` }).first();
  await Promise.race([enBest.waitFor({ timeout: 15_000 }), delComp.waitFor({ timeout: 15_000 })]).catch(() => {});
  if (await enBest.isVisible()) await enBest.click(); else await delComp.click();
  const pop = dm.getByRole('dialog', { name: `${nombre} al mapa` });
  await pop.waitFor({ timeout: 10_000 });
  for (let i = 1; i < cuantas; i++) await pop.getByRole('button', { name: 'Una más' }).click();
  if (escondidas) await pop.getByRole('checkbox', { name: /Entran escondidas/ }).check();
  await pop.getByRole('button', { name: /^Poner/ }).click();
  await dm.waitForTimeout(800);
  if (await dm.getByRole('dialog', { name: 'Criaturas' }).isVisible()) await dm.keyboard.press('Escape');
}

if (process.argv[2] !== 'seguir') {
await traer('Goblin', 3, false);
await mirar('a-goblins');
await traer('Wolf', 1, true);
await mirar('b-lobo-escondido');
}

// Enseñar el lobo: clic y H
const lobo = dm.locator('.mf.escondida:not(.fantasma)').first();
await lobo.click();
await dm.keyboard.press('h');
await mirar('c-lobo-visto');

// Mover un goblin con flechas y quitar otro con Supr
const g1 = dm.locator('.mf:not(.fantasma)').filter({ hasText: 'Gobl' }).first();
await g1.click();
for (let i = 0; i < 3; i++) { await dm.keyboard.press('ArrowRight'); await dm.waitForTimeout(150); }
await dm.waitForTimeout(800);
const g3 = dm.locator('.mf:not(.fantasma)').filter({ hasText: 'Gobl' }).nth(2);
await g3.click();
await dm.keyboard.press('Delete');
await dm.waitForTimeout(500);
const conf = dm.getByRole('alertdialog');
if (await conf.isVisible().catch(() => false)) { log('Supr pide confirmación:', (await conf.innerText()).replace(/\n/g, ' | ')); await conf.getByRole('button').last().click(); }
await mirar('d-movido-quitado');
await errores(a);
for (const x of Object.values(a)) await cerrarActor(x);
await b.close();
