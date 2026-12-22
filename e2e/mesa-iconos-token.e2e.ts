// Los iconos pegados al token (CapaFichas.tsx, .mf-encima) guardan su proporción con él a cualquier zoom: el mapa se
// acerca y se aleja con la rueda y cada uno se mide contra su token. Es un fallo que la dueña ha visto varias veces
// (condiciones, escudo de la CA, antorcha): un icono nuevo del token se añade a ICONOS.
//   npx playwright test e2e/mesa-iconos-token.e2e.ts

import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const ICONOS = ['.mf-luzbtn', '.mf-ins .ins', '.mf-candado', '.mf-alto', '.token-ca'];

function copia(): string {
  const c = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as { estado: Record<string, unknown> & { personajes: Record<string, unknown>[]; objetos: Record<string, unknown>[] } };
  const e = c.estado, pj = e.personajes[0];
  pj.condiciones = ['Envenenado', 'Asustado'];
  e.objetos = [...e.objetos.filter((o) => !o.equipadoEn), { id: 'o-antorcha', nombre: 'Antorcha', icono: 'torch', categoria: 'Varios', rareza: 'común', cantidad: 1, pesoKg: 0.5, valorPo: 0,
    propietario: { tipo: 'personaje', id: pj.id }, equipadoEn: { ranura: 'cuerpoACuerpo', indice: 1 } }];
  e.escenas = [{ id: 'esc-prado', nombre: 'Prado del castillo', visible: true, cuadricula: { px: 70 }, creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc-prado' };
  e.fichas = [{ id: 'ficha-1', escenaId: 'esc-prado', actorId: pj.id, x: 6, y: 4, altura: 10, bloqueada: true, creada: 1, actualizada: 1 }];
  return JSON.stringify(c);
}

test('los iconos del token miden siempre lo mismo respecto a él, de lejos y de cerca', async ({ page }) => {
  await page.goto('/');
  const elegir = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
  await (await elegir).setFiles({ name: 'iconos.json', mimeType: 'application/json', buffer: Buffer.from(copia()) });
  await expect(page).toHaveURL(/party=/);
  await page.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
  const u = new URL(page.url());
  await page.goto(`${u.pathname}${u.search}#mesa`);
  await page.reload();
  const ficha = page.locator('[data-ficha="ficha-1"]');
  await expect(ficha.locator('.mf-luzbtn')).toBeVisible();

  const medir = () => ficha.evaluate((el, iconos) => {
    const token = el.querySelector('.mf-token')!.getBoundingClientRect().width;
    return { token, partes: iconos.map((s) => { const x = el.querySelector(s); return x ? x.getBoundingClientRect().width / token : -1; }) };
  }, ICONOS);

  const medidas: Awaited<ReturnType<typeof medir>>[] = [await medir()];
  for (const delta of [-300, -500, 500, 500, 500, 500]) {
    const antes = medidas.at(-1)!.token;
    const b = (await ficha.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.wheel(0, delta);
    await expect.poll(async () => (await medir()).token).not.toBeCloseTo(antes, 0);
    await page.waitForTimeout(500);
    medidas.push(await medir());
  }
  const tokens = medidas.map((m) => m.token);
  expect(Math.max(...tokens) / Math.min(...tokens), 'el zoom ha cambiado de verdad').toBeGreaterThan(4);
  ICONOS.forEach((icono, i) => {
    for (const m of medidas) {
      expect(m.partes[i], `${icono} con el token a ${Math.round(m.token)} px`).toBeCloseTo(medidas[0].partes[i], 2);
      expect(m.partes[i], `${icono} se ve`).toBeGreaterThan(0.1);
    }
  });
});
