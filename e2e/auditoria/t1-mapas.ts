// T1 · Mapas y escenas: el Máster suelta dos mapas sobre el tablero, crea una escena a la vista y otra preparada, lleva
// al grupo, pone a las cinco en el mapa; las jugadoras ven el mapa y no reciben la escena preparada.
import { lanzar, cerrarActor, captura } from './arnes';
import { abrirEnMesa, mapaPng, soltarMapa, fichasVisibles, errores } from './t-comun';

const b = await lanzar();
const a = await abrirEnMesa(b, ['dm', 'Blancanieves', 'Cenicienta']);
const dm = a.dm.page;
const log = (...x: unknown[]) => console.log('·', ...x);

async function crearEscenaConMapa(titulo: string, color: string, visible: boolean) {
  await soltarMapa(dm, `${titulo}.png`, await mapaPng(dm, titulo, color));
  const d = dm.getByRole('dialog', { name: 'Escena nueva' });
  await d.waitFor({ timeout: 20_000 });
  await d.getByRole('textbox').first().fill(titulo);
  await d.getByRole('radio', { name: visible ? 'A la vista de todos' : 'Preparada · solo yo' }).click();
  await d.getByRole('button', { name: 'Crear escena' }).click();
  await d.waitFor({ state: 'hidden' });
}

const yaHay = await dm.getByRole('button', { name: 'Escenas', exact: true }).click().then(() => dm.getByRole('button', { name: 'Opciones de Cueva de Ursula' }).isVisible());
await dm.keyboard.press('Escape');
if (!yaHay) {
await crearEscenaConMapa('Cueva de Ursula', '#203040', true);
log('escena DM tras crear', await dm.locator('.mesa-tv-lienzo').getAttribute('data-escena'), 'cinta:', await dm.locator('.mesa-tv').innerText().then((t) => t.match(/Estás viendo[^\n]*/)?.[0]).catch(() => '-'));
await crearEscenaConMapa('Castillo de Bestia', '#402820', false);
await captura(dm, 't1-dm-dos-escenas');
}

// Llevar al grupo a la Cueva
await dm.getByRole('button', { name: 'Escenas', exact: true }).click();
await dm.getByRole('button', { name: 'Opciones de Cueva de Ursula' }).click();
const llevar = dm.getByRole('menuitem', { name: 'Llevar al grupo aquí' });
if (await llevar.isVisible()) await llevar.click();
await dm.waitForTimeout(2500);
for (const n of ['dm', 'Blancanieves', 'Cenicienta']) {
  const p = a[n].page;
  log(n, 'escena', await p.locator('.mesa-tv-lienzo').getAttribute('data-escena'), 'texto aviso:', (await p.locator('body').innerText()).match(/El Máster os lleva[^\n]*/)?.[0] ?? '-');
}
await dm.keyboard.press('Escape');
await dm.keyboard.press('Escape');
const volver = dm.getByRole('button', { name: 'Volver con el grupo' });
if (await volver.isVisible()) await volver.click();
await dm.waitForTimeout(1500);
log('DM tras volver', await dm.locator('.mesa-tv-lienzo').getAttribute('data-escena'));
// ¿Los jugadores reciben algo de «Castillo de Bestia»?
for (const n of ['Blancanieves', 'Cenicienta']) {
  const t = await a[n].page.evaluate(() => JSON.stringify(localStorage).includes('Castillo de Bestia'));
  log(n, 'Castillo en su navegador (localStorage):', t);
}

// Poner a las cinco desde «El grupo»
await dm.locator('[title^="Grupo: vida"]').click();
const lienzo = (await dm.locator('.mesa-tv-lienzo').boundingBox())!;
const nombres = ['Blancanieves', 'Cenicienta', 'Aurora', 'Ariel', 'Bella'];
for (const [i, n] of nombres.entries()) {
  const t = dm.locator('.gm-token', { has: dm.locator(`xpath=..`) }).filter({ hasText: '' });
  const tok = dm.locator(`.gm-token[title^="${n} "]`);
  if (!(await tok.isVisible())) { await captura(dm, `t1-sin-token-${n}`); log('sin token en el panel', n, await dm.locator('#mesa-grupo').count()); await dm.locator('[title^="Grupo: vida"]').click(); await dm.waitForTimeout(500); }
  await tok.dragTo(dm.locator('.mesa-tv-lienzo'), { targetPosition: { x: lienzo.width / 2 - 200 + i * 100, y: lienzo.height / 2 }, force: true });
  await dm.waitForTimeout(400);
  void t;
}
await dm.locator('[title="Cerrar el grupo"]').click();
await dm.waitForTimeout(2500);
for (const n of ['dm', 'Blancanieves', 'Cenicienta']) log(n, 'fichas', (await fichasVisibles(a[n].page)).length, await fichasVisibles(a[n].page));
for (const n of ['dm', 'Blancanieves', 'Cenicienta']) await captura(a[n].page, `t1-${n}-cueva`);
await errores(a);
for (const x of Object.values(a)) await cerrarActor(x);
await b.close();
