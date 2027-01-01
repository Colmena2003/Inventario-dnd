// T6 · Turnos del combate: ataques desde la barra apuntando en el mapa, daño, pasar turno, recargar en el turno propio,
// refuerzos y retirada a mitad, corrección del Máster y derrota. Paso a paso con capturas.
import { lanzar, cerrarActor, captura } from './arnes';
import { abrirEnMesa, errores, fichasVisibles } from './t-comun';
import type { Page } from 'playwright';

// El Máster ve el nombre real en la etiqueta de la ficha: las criaturas escondidas se buscan por el nombre del token,
// que es «Criatura desconocida N» para todos.
const QUIEN = (process.env.QUIEN ?? 'dm,Ariel,Bella').split(',');
const b = await lanzar();
const a = await abrirEnMesa(b, QUIEN);
const dm = a.dm.page;
const log = (...x: unknown[]) => console.log('·', ...x);
const turno = async (p: Page) => (await p.locator('.ini-p.turno').getAttribute('aria-label').catch(() => '-')) ?? '-';
const registro = async (p: Page, n = 4) => (await p.locator('.reg-entrada, .registro li, [class*="reg-"] li').allInnerTexts().catch(() => [])).slice(-n).map((t) => t.replace(/\s+/g, ' ').slice(0, 140));
const pend = async (p: Page) => (await p.locator('.mesa-tv-pend').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').slice(0, 160));
const goblin = (p: Page, i = 0) => p.locator('.mf:not(.fantasma)').filter({ hasText: /Gobl|Criatura 1|Criatura desconocida 1/ }).nth(i);
const paso = process.argv[2] ?? 'a';
async function estado(etq: string) {
  await dm.waitForTimeout(2000);
  for (const n of QUIEN) {
    const p = a[n].page;
    log(etq, n, 'turno:', await turno(p), '| pendiente:', (await pend(p)).join(' // '));
    await captura(p, `t6-${etq}-${n}`);
  }
}

if (paso === 'a') {
  // Ariel (su turno) dispara la ballesta a la criatura 1
  const ar = a.Ariel.page;
  log('turno ahora', await turno(ar));
  await ar.getByRole('button', { name: 'Tirar ataque con Light Crossbow' }).click();
  await ar.waitForTimeout(600);
  await captura(ar, 't6-a-apuntando');
  log('tira/ayuda:', (await ar.locator('.mesa-tv-apunta, .apuntar, [class*="apunt"]').allInnerTexts()).join(' | ').slice(0, 300));
  const obj = ar.locator('.mf:not(.fantasma):has([aria-label^="Criatura desconocida 1 "])');
  await obj.click();
  await ar.waitForTimeout(3500);
  await estado('a-disparo');
}
if (paso === 'b') {
  // Lo pendiente: pulsar los botones que salgan (tirar daño, aplicar) con D, como haría ella
  const ar = a.Ariel.page;
  for (let i = 0; i < 4; i++) { const t = await pend(ar); if (!t.length) break; log('pend', t.join(' // ')); await ar.keyboard.press('d'); await ar.waitForTimeout(2500); }
  await estado('b-dano');
  for (const n of QUIEN) log(n, 'criaturas', (await fichasVisibles(a[n].page)).filter((f) => /Criatura/.test(f)).join(' '));
}
if (paso === 'c') {
  // El Máster aplica el daño; Ariel termina su turno; el Máster pasa el de Aurora (no está conectada)
  await dm.keyboard.press('d');
  await dm.waitForTimeout(1500);
  log('vida criatura 1 (DM):', await dm.locator('.mf:not(.fantasma):has([aria-label^="Criatura desconocida 1 "])').innerText().then((t) => t.replace(/\s+/g, ' ')));
  log('criatura 1 (Ariel):', await a.Ariel.page.locator('.mf:not(.fantasma):has([aria-label^="Criatura desconocida 1 "])').innerText().then((t) => t.replace(/\s+/g, ' ')));
  await a.Ariel.page.getByRole('button', { name: 'Terminar mi turno' }).click();
  await dm.waitForTimeout(1500);
  log('turno tras Ariel', await turno(dm));
  await dm.getByRole('button', { name: 'Avanzar el turno' }).click();
  await estado('c-turno-lobo');
}
if (paso === 'd') {
  // Turno de la criatura 4 (el lobo): el Máster la elige y muerde a Aurora desde su barra
  const lobo = dm.locator('.mf:not(.fantasma):has([aria-label^="Criatura desconocida 4 "])');
  await lobo.click();
  await dm.waitForTimeout(800);
  const barra = dm.getByRole('region', { name: 'Barra de mano' });
  log('botones barra lobo:', (await barra.getByRole('button').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') || '').filter(Boolean))).slice(0, 12).join(' · '));
  await barra.getByRole('button', { name: /^Bite|^Mordisco/ }).first().click();
  await dm.waitForTimeout(500);
  await dm.locator('.mf:not(.fantasma)[aria-label^="Aurora"]').click();
  await dm.waitForTimeout(3500);
  for (let i = 0; i < 4; i++) { const t = await pend(dm); if (!t.length) break; log('pend DM', t.join(' // ')); await dm.keyboard.press('d'); await dm.waitForTimeout(2500); }
  await estado('d-mordisco');
  for (const n of QUIEN) log(n, 'Aurora', await a[n].page.locator('.mf:not(.fantasma)[aria-label^="Aurora"]').innerText().then((t) => t.replace(/\s+/g, ' ')).catch(() => 'no la ve'));
}
if (paso === 'e') {
  // El Máster pasa turnos hasta Bella; Bella recarga la página en su turno
  for (let i = 0; i < 6 && !/Bella/.test(await turno(dm)); i++) { await dm.getByRole('button', { name: 'Avanzar el turno' }).click(); await dm.waitForTimeout(1200); }
  const be = a.Bella.page;
  await be.waitForTimeout(1500);
  log('antes de recargar', await turno(be), '| terminar visible:', await be.getByRole('button', { name: 'Terminar mi turno' }).isVisible(), '| mov:', await be.locator('.bm-mov').innerText().catch(() => '-'));
  // Se mueve 2 casillas y recarga
  await be.locator('.mf:not(.fantasma)[aria-label^="Bella"]').click();
  await be.keyboard.press('ArrowUp'); await be.waitForTimeout(300); await be.keyboard.press('ArrowUp');
  await be.waitForTimeout(1500);
  log('tras mover', (await be.locator('.bm-mov').innerText().catch(() => '-')).replace(/\s+/g, ' '));
  await be.reload();
  await be.locator('.mesa-riel, .bm').first().waitFor({ timeout: 30_000 });
  await be.waitForTimeout(3000);
  log('tras recargar', await turno(be), '| terminar visible:', await be.getByRole('button', { name: 'Terminar mi turno' }).isVisible(), '| mov:', (await be.locator('.bm-mov').innerText().catch(() => '-')).replace(/\s+/g, ' '));
  await estado('e-recarga-bella');
}
if (paso === 'f') {
  // A mitad: el Máster mete un goblin más (entran en el combate) y quita la criatura 2
  await dm.getByRole('button', { name: 'Criaturas', exact: true }).click();
  await dm.getByPlaceholder('Buscar (bestiario y compendio)…').fill('Goblin');
  await dm.getByRole('button', { name: 'Poner Goblin en el centro del mapa' }).click();
  const pop = dm.getByRole('dialog', { name: 'Goblin al mapa' });
  log('casilla combate:', await pop.getByRole('checkbox', { name: /Entran en el combate/ }).isChecked().catch(() => 'no sale'));
  await pop.getByRole('button', { name: /^Poner/ }).click();
  await dm.waitForTimeout(800);
  if (await dm.getByRole('dialog', { name: 'Criaturas' }).isVisible()) await dm.keyboard.press('Escape');
  await dm.waitForTimeout(2000);
  log('cinta DM tras refuerzo', (await dm.locator('.ini-p').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))).join(' | '));
  log('pendiente DM', (await pend(dm)).join(' // '), '| botones:', (await dm.getByRole('button', { name: /Tirar/ }).allInnerTexts()).join(' · '));
  const tirar = dm.getByRole('button', { name: 'Tirar criaturas' });
  if (await tirar.isVisible()) { await tirar.click(); await dm.getByRole('button', { name: /^Tirar por / }).first().click().catch(() => {}); await dm.waitForTimeout(4000); }
  const c2 = dm.locator('.mf:not(.fantasma):has([aria-label^="Criatura desconocida 2 "])');
  await c2.click();
  await dm.keyboard.press('Delete');
  await estado('f-refuerzo-retirada');
  for (const n of QUIEN) log(n, 'cinta', (await a[n].page.locator('.ini-p').evaluateAll((els) => els.map((e) => `${e.classList.contains('turno') ? '▶' : ''}${e.getAttribute('aria-label')}`))).join(' | '));
}
if (paso === 'g') {
  // El Máster deja a la criatura 1 a 0 PV desde su menú; luego se equivoca con la 4 y lo corrige con Ctrl+Z
  const vida = async (n: number) => dm.locator(`.mf:not(.fantasma):has([aria-label^="Criatura desconocida ${n} "])`).innerText().then((t) => t.replace(/\s+/g, ' ')).catch(() => 'no está');
  const ponerPv = async (n: number, v: string) => {
    await dm.locator(`.mf:not(.fantasma):has([aria-label^="Criatura desconocida ${n} "])`).click({ button: 'right' });
    await dm.locator('.mf-vida input').fill(v);
    await dm.locator('.mf-vida input').press('Enter');
    await dm.waitForTimeout(1500);
    await dm.keyboard.press('Escape');
  };
  await ponerPv(1, '0');
  log('criatura 1 tras 0 PV (DM):', await vida(1));
  for (const n of QUIEN.slice(1)) log(n, 've criatura 1:', await a[n].page.locator('.mf:not(.fantasma):has([aria-label^="Criatura desconocida 1 "])').evaluate((e) => `${e.className} · ${(e as HTMLElement).innerText.replace(/\s+/g, ' ')}`).catch(() => 'no está'));
  await ponerPv(4, '1');
  log('criatura 4 tras el error:', await vida(4));
  await dm.keyboard.press('Control+z');
  await dm.waitForTimeout(2000);
  log('criatura 4 tras Ctrl+Z:', await vida(4), '| criatura 1:', await vida(1));
  for (const n of QUIEN) log(n, 'cinta', (await a[n].page.locator('.ini-p').evaluateAll((els) => els.map((e) => `${e.classList.contains('turno') ? '▶' : ''}${e.getAttribute('aria-label')}`))).join(' | '));
  await estado('g-derrota-correccion');
}
if (paso === 'h') {
  for (const n of [1, 4, 5]) {
    await dm.locator(`.mf:not(.fantasma):has([aria-label^="Criatura desconocida ${n} "])`).click({ button: 'right' });
    await dm.locator('.mf-vida input').fill('999');
    await dm.keyboard.press('Enter');
    await dm.waitForTimeout(1200);
    await dm.keyboard.press('Escape');
  }
  await dm.waitForTimeout(1500);
  log('«No quedan enemigos» sale:', await dm.getByText('No quedan enemigos en pie').isVisible());
  for (const n of QUIEN.slice(1)) log(n, 'criaturas', await a[n].page.locator('.mf:not(.fantasma)').filter({ hasText: 'Criatura' }).evaluateAll((els) => els.map((e) => `${e.getAttribute('aria-label')}[${e.className}]`).join(' ')));
  for (const n of QUIEN) log(n, 'cinta', (await a[n].page.locator('.ini-p').evaluateAll((els) => els.map((e) => `${e.getAttribute('aria-label')}${e.className.includes('caid') || e.className.includes('derrot') ? '†' : ''}`))).join(' | '));
  await estado('h-derrotadas');
}
if (paso === 'i') {
  // Terminar el combate; otro combate nuevo y Ariel y Bella tiran la iniciativa en el mismo instante (arreglo de1e7460)
  await dm.getByRole('button', { name: 'Terminar el combate' }).last().click();
  await dm.waitForTimeout(1000);
  const conf = dm.getByRole('alertdialog');
  if (await conf.isVisible().catch(() => false)) await conf.getByRole('button').last().click();
  await dm.waitForTimeout(1500);
  log('cinta tras terminar:', await dm.locator('.ini-p').count());
  await dm.mouse.click(1700, 500);
  await dm.keyboard.press('Control+a');
  await dm.keyboard.press('c');
  await dm.waitForTimeout(2500);
  await Promise.all(QUIEN.slice(1).map((n) => a[n].page.getByRole('button', { name: /Tirar iniciativa/ }).click()));
  await dm.waitForTimeout(10000);
  for (const n of QUIEN) log(n, 'cinta', (await a[n].page.locator('.ini-p').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')))).join(' | '));
  for (const n of QUIEN) log(n, 'errores 403:', a[n].errores.filter((x) => /403/.test(x)).length);
}
if (paso === 'j') {
  // Fuera de turno: empieza el combate; quien no actúa intenta moverse y atacar
  const tirar = dm.getByRole('button', { name: 'Tirar criaturas' });
  if (await tirar.isVisible()) { await tirar.click(); await dm.getByRole('button', { name: /^Tirar por / }).first().click().catch(() => {}); await dm.waitForTimeout(4000); }
  const emp = dm.getByRole('button', { name: 'Empezar', exact: true });
  if (await emp.isVisible()) await emp.click();
  await dm.waitForTimeout(2000);
  const t = await turno(dm);
  log('turno:', t);
  const fuera = QUIEN.slice(1).find((n) => !t.startsWith(n))!;
  const p = a[fuera].page;
  const yo = p.locator(`.mf:not(.fantasma)[aria-label^="${fuera}"]`);
  const antes = (await yo.boundingBox())!;
  await yo.click();
  await p.keyboard.press('ArrowLeft');
  await p.waitForTimeout(1500);
  const desp = (await yo.boundingBox())!;
  log(fuera, 'fuera de turno se mueve:', Math.round(desp.x - antes.x), 'px | avisos:', (await p.locator('[role=status], [role=alert]').allInnerTexts()).join(' | ').slice(0, 200), '| mov:', (await p.locator('.bm-mov').innerText().catch(() => '-')).replace(/\s+/g, ' '));
  const atq = p.getByRole('button', { name: /^Tirar ataque con / }).first();
  log(fuera, 'ataque fuera de turno habilitado:', await atq.isEnabled().catch(() => 'no'), await atq.getAttribute('aria-label').catch(() => ''));
  await captura(p, `t6-j-fuera-${fuera}`);
  if (desp.x !== antes.x) { await p.keyboard.press('Control+z'); }
}
if (paso === 'fichas') { for (const n of QUIEN) log(n, (await fichasVisibles(a[n].page)).join(' ')); }
if (paso === 'fin-turno') {
  const n = process.argv[3] ?? 'Ariel';
  if (n === 'dm') await dm.getByRole('button', { name: 'Avanzar el turno' }).click();
  else await a[n].page.getByRole('button', { name: 'Terminar mi turno' }).click();
  await estado(`fin-${n}`);
}
await errores(a);
for (const x of Object.values(a)) await cerrarActor(x);
await b.close();
