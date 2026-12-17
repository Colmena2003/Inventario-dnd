// Con el traductor del navegador puesto, la web enseña lo mismo que sin él (ui/traductor.ts). Un traductor de mentira hace lo
// que hace el de Google (un <font> delante de cada texto y el original fuera), pero sin cambiar las palabras: dos
// navegadores dan los mismos pasos, uno con él y otro sin él, y tienen que acabar leyendo lo mismo.
//   npx playwright test e2e/traductor.e2e.ts

import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const copia = () => execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' });

async function traducir(p: Page) {
  await p.evaluate(() => {
    const hechos = new WeakSet<Node>(); // como Google: por un texto solo pasa una vez
    const una = (raiz: Node) => {
      const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT), textos: Text[] = [];
      if (raiz.nodeType === 3) textos.push(raiz as Text);
      while (w.nextNode()) textos.push(w.currentNode as Text);
      for (const t of textos) {
        if (hechos.has(t) || !t.data.trim() || !t.parentNode || t.parentElement!.closest('font, script, style, textarea, svg')) continue;
        hechos.add(t);
        const f = document.createElement('font'), g = document.createElement('font');
        g.textContent = t.data;
        f.append(g);
        t.parentNode.insertBefore(f, t);
        t.parentNode.removeChild(t);
      }
    };
    una(document.body);
    new MutationObserver((cs) => cs.forEach((c) => c.addedNodes.forEach((n) => { if (n.isConnected) una(n); }))).observe(document.body, { childList: true, subtree: true });
  });
}

const leer = (p: Page) => p.evaluate(() => (document.getElementById('root') as HTMLElement).innerText.replace(/\s+/g, ' ').trim());

test('con el traductor puesto se lee lo mismo que sin él', async ({ browser }) => {
  test.slow();
  const contexto = await browser.newContext();
  const sin = await contexto.newPage();
  await sin.goto('/');
  const elegir = sin.waitForEvent('filechooser');
  await sin.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
  await (await elegir).setFiles({ name: 'prueba-traductor.json', mimeType: 'application/json', buffer: Buffer.from(copia()) });
  await expect(sin).toHaveURL(/party=/);
  await sin.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
  await sin.reload();
  await expect(sin.locator('#root')).toContainText('Blancanieves');
  // La otra ventana entra con lo mismo guardado: es el mismo Máster en la misma pantalla
  const con = await (await browser.newContext({ storageState: await contexto.storageState() })).newPage();
  const fallos: string[] = [];
  con.on('pageerror', (e) => fallos.push(e.message));
  await con.goto(sin.url());
  await con.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
  const igual = (que: string) => expect(async () => expect(await leer(con), que).toBe(await leer(sin))).toPass({ timeout: 15_000 });
  await igual('antes de traducir');
  await traducir(con);
  await igual('recién traducida');

  // Cambiar de pantalla, ida y vuelta
  for (const t of ['2', '3', '4', '5', '6', '7', '8', '1', '3', '1']) {
    for (const p of [sin, con]) await p.keyboard.press(t);
    await igual(`pantalla ${t}`);
  }

  // Un número que cambia sin cambiar de pantalla: los PV, que los toca la otra ventana
  for (const p of [sin, con]) await p.locator('.retratos button').first().click();
  for (const p of [sin, con]) await p.keyboard.press('2');
  await igual('la ficha');
  const antes = await leer(sin);
  await sin.getByRole('button', { name: 'Quitar 1 PV' }).first().click();
  await expect.poll(() => leer(sin)).not.toBe(antes);
  await igual('los PV de ahora');
  await sin.getByRole('button', { name: 'Quitar 1 PV' }).first().click();
  await igual('los PV, otra vez');
  // Y siguen traducidos: ningún texto a la vista se ha quedado fuera de las etiquetas del traductor
  expect(await con.evaluate(() => {
    const w = document.createTreeWalker(document.getElementById('root')!, NodeFilter.SHOW_TEXT), sueltos: string[] = [];
    while (w.nextNode()) if (w.currentNode.nodeValue!.trim() && !w.currentNode.parentElement!.closest('font, script, style, textarea, svg')) sueltos.push(w.currentNode.nodeValue!);
    return sueltos;
  })).toEqual([]);
  expect(fallos).toEqual([]);
});
