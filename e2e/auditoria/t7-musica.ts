// T7 · Música: el Máster crea una lista con dos enlaces de YouTube, pone una, pausa, sigue, pasa a la siguiente; las
// jugadoras ven qué suena y su estado; una entra tarde; cada una su volumen. YouTube se corta (sin red hacia fuera): se
// mira la sincronía del estado, no el sonido.
import { lanzar, cerrarActor, captura } from './arnes';
import { abrirEnMesa, errores } from './t-comun';
import type { Page } from 'playwright';

const b = await lanzar();
const a = await abrirEnMesa(b, ['dm', 'Ariel', 'Bella']);
for (const x of Object.values(a)) await x.ctx.route(/youtube|ytimg|googlevideo/, (r) => r.abort());
const dm = a.dm.page;
const log = (...x: unknown[]) => console.log('·', ...x);
const verJug = async (p: Page) => {
  const bt = p.getByRole('button', { name: 'Música de la mesa' });
  if (!(await bt.isVisible().catch(() => false))) return 'sin botón de música';
  const burbuja = await p.locator('.mus-burbuja').isVisible().catch(() => false);
  const abierto = await p.getByRole('dialog', { name: 'Música de la mesa' }).isVisible().catch(() => false);
  if (!abierto) await bt.click();
  const t = (await p.locator('.mus-ahora').innerText()).replace(/\s+/g, ' ');
  await p.keyboard.press('Escape');
  return `${burbuja ? '[pide clic] ' : ''}${t}`;
};
const mirar = async (etq: string) => {
  await dm.waitForTimeout(2000);
  for (const n of Object.keys(a)) { if (n !== 'dm') log(etq, n, await verJug(a[n].page)); }
};

await dm.getByRole('button', { name: 'Música de la mesa' }).click();
const pop = dm.getByRole('dialog', { name: 'Música de la mesa' });
if (!(await pop.locator('.mus-lista:not(.nueva)', { hasText: 'Taberna' }).first().isVisible().catch(() => false))) {
  await pop.getByRole('button', { name: /Nueva lista/ }).click();
  await pop.getByRole('textbox', { name: 'Nombre de la lista nueva' }).fill('Taberna');
  await pop.getByRole('textbox', { name: 'Nombre de la lista nueva' }).press('Enter');
  for (const v of ['https://www.youtube.com/watch?v=aaaaaaaaaaa', 'https://youtu.be/bbbbbbbbbbb']) {
    await pop.getByRole('textbox', { name: 'Enlace de YouTube' }).fill(v);
    await pop.getByRole('button', { name: /Añadir/ }).click();
    await pop.getByRole('button', { name: /Añadir/ }).waitFor();
    await dm.waitForTimeout(6000);
  }
}
await captura(dm, 't7-dm-lista');
log('canciones:', (await pop.locator('.mus-nombre').allInnerTexts()).join(' | '), '| aviso:', await pop.locator('.mus-error').allInnerTexts());
await mirar('0-nada');
await pop.locator('[aria-label^="Poner "]').first().click();
await mirar('1-pone');
await dm.getByRole('button', { name: 'Música de la mesa' }).isVisible();
if (!(await pop.isVisible())) await dm.getByRole('button', { name: 'Música de la mesa' }).click();
await pop.getByRole('button', { name: 'Pausar' }).click();
await mirar('2-pausa');
await pop.getByRole('button', { name: 'Reproducir' }).click();
await mirar('3-sigue');
await pop.getByRole('button', { name: 'Siguiente' }).click();
await mirar('4-siguiente');
// Volumen de Ariel
const ar = a.Ariel.page;
await ar.getByRole('button', { name: 'Música de la mesa' }).click();
await ar.getByRole('slider', { name: 'Mi volumen' }).fill('25');
await ar.keyboard.press('Escape');
log('volumen Ariel guardado:', await ar.evaluate(() => localStorage.getItem('cofre:musica:volumen')), '| DM:', await dm.evaluate(() => localStorage.getItem('cofre:musica:volumen')));
// Entra tarde Cenicienta
const tarde = await abrirEnMesa(b, ['Cenicienta']);
await tarde.Cenicienta.ctx.route(/youtube|ytimg|googlevideo/, (r) => r.abort());
await tarde.Cenicienta.page.waitForTimeout(2000);
log('tarde Cenicienta', await verJug(tarde.Cenicienta.page));
// Bella recarga
await a.Bella.page.reload(); await a.Bella.page.locator('.mesa-riel').waitFor();
await a.Bella.page.waitForTimeout(2000);
log('Bella tras recargar', await verJug(a.Bella.page));
// Parar
if (!(await pop.isVisible())) await dm.getByRole('button', { name: 'Música de la mesa' }).click();
await pop.getByRole('button', { name: 'Parar la música' }).click();
await mirar('5-parada');
for (const n of Object.keys(a)) await captura(a[n].page, `t7-fin-${n}`);
await errores(a);
for (const x of [...Object.values(a), tarde.Cenicienta]) await cerrarActor(x);
await b.close();
