// T8 · Herramientas del mapa y atajos: medir (línea y círculo), niebla (tapar todo, destapar), muro delante de Ariel,
// atajos ?, Ctrl+K, V, Esc. Máster y Ariel a la vez; tamaño de pantalla por AUD_ANCHO×AUD_ALTO.
import { lanzar, cerrarActor, captura } from './arnes';
import { abrirEnMesa, errores, fichasVisibles } from './t-comun';

const vp = { width: Number(process.env.AUD_ANCHO ?? 1920), height: Number(process.env.AUD_ALTO ?? 1080) };
const sufijo = `${vp.width}`;
const b = await lanzar();
const a = await abrirEnMesa(b, ['dm', 'Ariel'], vp);
const dm = a.dm.page, ar = a.Ariel.page;
const log = (...x: unknown[]) => console.log('·', ...x);
const etiquetas = async (p: typeof dm) => (await p.locator('.mt-etq').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ')).join(' | ');
const paso = process.argv[2] ?? 'todo';

if (paso === 'todo' || paso === 'medir') {
  const c = (await dm.locator('.mf:not(.fantasma)[aria-label^="Ariel"]').boundingBox())!;
  await dm.mouse.click(vp.width - 300, 300);
  await dm.keyboard.press('m');
  await dm.waitForTimeout(400);
  await dm.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
  await dm.mouse.down();
  await dm.mouse.move(c.x + c.width / 2 + c.width * 6, c.y + c.height / 2, { steps: 8 });
  await dm.waitForTimeout(800);
  log('medir DM:', await etiquetas(dm), '| Ariel ve:', await etiquetas(ar));
  await captura(dm, `t8-medir-dm-${sufijo}`); await captura(ar, `t8-medir-ariel-${sufijo}`);
  await dm.mouse.up();
  await dm.waitForTimeout(600);
  log('tras soltar DM:', await etiquetas(dm), '| Ariel:', await etiquetas(ar));
  // Círculo
  const radio = dm.getByRole('radio', { name: /Círculo/ });
  log('paleta medir visible:', await radio.isVisible().catch(() => false));
  if (await radio.isVisible().catch(() => false)) {
    await radio.click();
    await dm.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
    await dm.mouse.down();
    await dm.mouse.move(c.x + c.width / 2 + c.width * 4, c.y + c.height / 2, { steps: 8 });
    await dm.waitForTimeout(800);
    log('círculo DM:', await etiquetas(dm), '| Ariel ve:', await etiquetas(ar));
    await captura(dm, `t8-circulo-dm-${sufijo}`); await captura(ar, `t8-circulo-ariel-${sufijo}`);
    await dm.mouse.up();
  }
  await dm.keyboard.press('Escape');
  log('herramienta tras Esc:', await dm.locator('.mesa-riel [aria-pressed="true"]').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label'))));
}
if (paso === 'todo' || paso === 'niebla') {
  await dm.keyboard.press('n');
  await dm.waitForTimeout(400);
  await dm.getByRole('button', { name: 'Tapar todo', exact: true }).click();
  await dm.getByRole('alertdialog').getByRole('button', { name: 'Tapar todo', exact: true }).click();
  await dm.waitForTimeout(2000);
  log('niebla: Ariel ve', (await fichasVisibles(ar)).join(' '));
  await captura(ar, `t8-niebla-ariel-${sufijo}`); await captura(dm, `t8-niebla-dm-${sufijo}`);
  await dm.getByRole('radio', { name: 'Destapar', exact: true }).click();
  await dm.getByRole('radio', { name: 'Rectángulo' }).click();
  const c = (await dm.locator('.mf:not(.fantasma)[aria-label^="Ariel"]').boundingBox())!;
  await dm.mouse.move(c.x - c.width * 3, c.y - c.height * 3); await dm.mouse.down();
  await dm.mouse.move(c.x + c.width * 4, c.y + c.height * 4, { steps: 6 }); await dm.mouse.up();
  await dm.waitForTimeout(2000);
  log('destapado: Ariel ve', (await fichasVisibles(ar)).join(' '));
  await captura(ar, `t8-destapado-ariel-${sufijo}`);
  await ar.reload(); await ar.locator('.mesa-riel').waitFor(); await ar.waitForTimeout(2500);
  log('destapado tras recargar: Ariel ve', (await fichasVisibles(ar)).join(' '));
  await dm.getByRole('button', { name: 'Destapar todo', exact: true }).click();
  await dm.getByRole('alertdialog').getByRole('button', { name: 'Destapar todo', exact: true }).click();
  await dm.keyboard.press('Escape');
  await dm.waitForTimeout(1500);
  log('sin niebla: Ariel ve', (await fichasVisibles(ar)).length, 'fichas');
}
if (paso === 'todo' || paso === 'atajos') {
  await ar.mouse.click(vp.width - 300, 300);
  await ar.keyboard.press('?');
  await ar.waitForTimeout(600);
  log('? abre:', (await ar.getByRole('dialog').allInnerTexts()).map((t) => t.slice(0, 60).replace(/\s+/g, ' ')).join(' || '));
  await captura(ar, `t8-atajos-ariel-${sufijo}`);
  await ar.keyboard.press('Escape');
  await ar.keyboard.press('Control+k');
  await ar.waitForTimeout(500);
  log('Ctrl+K abre combobox:', await ar.getByRole('combobox').isVisible().catch(() => false));
  await ar.keyboard.press('Escape');
  await ar.keyboard.press('v');
  log('V: herramienta', await ar.locator('.mesa-riel [aria-pressed="true"]').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label'))));
  await ar.keyboard.press('Escape');
  // Ariel intenta usar las teclas del Máster
  await ar.keyboard.press('n'); await ar.keyboard.press('w');
  log('N/W de jugadora: paletas', await ar.locator('.mn-paleta, .mm-paleta').count());
}
if (paso === 'todo' || paso === 'muros') {
  // Un muro de arriba abajo justo a la derecha de Ariel; ella intenta cruzarlo; luego se quita
  await dm.mouse.click(vp.width - 300, 300);
  await dm.keyboard.press('w');
  await dm.waitForTimeout(400);
  await dm.getByRole('radio', { name: 'Muros', exact: true }).click();
  await dm.getByRole('radio', { name: /^Muro:/ }).click();
  const c = (await dm.locator('.mf:not(.fantasma)[aria-label^="Ariel"]').boundingBox())!;
  const x = c.x + c.width * 1.5;
  await dm.mouse.click(x, c.y - c.height * 3);
  await dm.mouse.click(x, c.y + c.height * 4);
  await dm.keyboard.press('Escape');
  await dm.keyboard.press('Escape');
  await dm.waitForTimeout(1500);
  log('muros en Ariel:', await ar.locator('.mm-muros line').count());
  const r = (await ar.locator('.mf:not(.fantasma)[aria-label^="Ariel"]').boundingBox())!;
  await ar.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await ar.mouse.down();
  await ar.mouse.move(r.x + r.width / 2 + r.width * 3, r.y + r.height / 2, { steps: 8 });
  log('etiqueta al arrastrar:', await etiquetas(ar));
  await ar.mouse.up(); await ar.waitForTimeout(1200);
  const r2 = (await ar.locator('.mf:not(.fantasma)[aria-label^="Ariel"]').boundingBox())!;
  log('Ariel se ha movido:', Math.round(r2.x - r.x), 'px');
  await captura(ar, `t8-muro-ariel-${sufijo}`);
  await dm.keyboard.press('w');
  await dm.getByRole('button', { name: /Quitar todos los muros/ }).click();
  const cf = dm.getByRole('alertdialog');
  if (await cf.isVisible().catch(() => false)) await cf.getByRole('button').last().click();
  await dm.keyboard.press('Escape');
  await dm.waitForTimeout(1500);
  log('muros tras quitar (Ariel):', await ar.locator('.mm-muros line').count());
}
for (const [n, x] of Object.entries(a)) console.log('errores', n, x.errores);
await errores(a);
for (const x of Object.values(a)) await cerrarActor(x);
await b.close();
