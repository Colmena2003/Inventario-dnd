// La ficha visual del taller de criaturas (ui/criatura/TallerCriatura.tsx): la fila de las seis características tiene
// las seis casillas iguales y alineadas aunque varias tengan competencia en su salvación. Sin nube, como Máster, a
// 1920×1080. Si se da CAPTURA=<archivo.png>, deja además la captura de la ficha.
//   npx playwright test e2e/mesa-taller-criatura.e2e.ts

import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

interface Copia { estado: { bestiario?: unknown[]; [k: string]: unknown } }

function copiaConCriatura(): string {
  const copia = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as Copia;
  copia.estado.bestiario = [...(copia.estado.bestiario ?? []), {
    id: 'c-guardian', libro: 'dm', acceso: 'ninguno', nombre: 'Guardián de piedra', actitud: 'agresiva', tamano: 'Grande', tipo: 'constructo',
    ca: 17, pv: 85, pvDados: '10d10+30', velocidad: '30 pies', desafio: '6',
    caracteristicas: { fue: 19, des: 14, con: 17, int: 8, sab: 16, car: 10 },
    salvacionesFicha: { des: { comp: true }, con: { comp: true }, sab: { comp: true } },
    habilidades: [], botin: [], creada: 1, actualizada: 1,
  }];
  return JSON.stringify(copia);
}

test.use({ viewport: { width: 1920, height: 1080 } });

test('la ficha del taller: las seis características iguales aunque haya salvaciones competentes', async ({ page }) => {
  await page.goto('/');
  const elegir = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
  await (await elegir).setFiles({ name: 'prueba-taller.json', mimeType: 'application/json', buffer: Buffer.from(copiaConCriatura()) });
  await expect(page).toHaveURL(/party=/);
  await page.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
  const u = new URL(page.url());
  await page.goto(`${u.pathname}${u.search}#mesa`);
  await page.getByRole('button', { name: 'Navegación' }).click();
  await page.getByRole('dialog', { name: 'Navegación de la Mesa' }).getByRole('button', { name: 'Bestiario' }).click();
  await page.getByRole('button', { name: /Guardián de piedra/ }).click();
  await page.getByRole('button', { name: 'Editar' }).click();

  const casillas = page.locator('.tc-f-cars > div');
  await expect(casillas).toHaveCount(6);
  if (process.env.CAPTURA) await page.locator('.tc-ficha').screenshot({ path: process.env.CAPTURA, scale: 'device' });
  const cajas = await casillas.evaluateAll((els) => els.map((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, comp: el.getAttribute('data-comp') === 'si' };
  }));
  // Las competentes son las de DES, CON y SAB, y se marcan
  expect(cajas.map((c) => c.comp)).toEqual([false, true, true, false, true, false]);
  for (const c of cajas) {
    expect(Math.abs(c.w - cajas[0].w)).toBeLessThan(1);
    expect(Math.abs(c.h - cajas[0].h)).toBeLessThan(1);
    expect(Math.abs(c.y - cajas[0].y)).toBeLessThan(1);
  }
  // Una al lado de la otra, sin montarse
  for (let i = 1; i < cajas.length; i++) expect(cajas[i].x).toBeGreaterThanOrEqual(cajas[i - 1].x + cajas[i - 1].w - 0.5);
  // El valor, la «S» y el bono en una línea dentro de su casilla
  const lineas = await page.locator('.tc-f-cars small').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().height)));
  for (const h of lineas) expect(h).toBeLessThan(24);

});
