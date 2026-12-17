// Auditoría, «curar a un muerto» (2026-12-17): con tres fallos de muerte una curación normal no hace nada. Antes, desde el
// panel de vida de la columna del grupo no se decía nada; ahora sale el aviso y los PV no cambian.
//   npx playwright test e2e/curar-muerto.e2e.ts

import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

test('curar a una muerta desde el panel de vida avisa y no le sube los PV', async ({ browser }) => {
  const copia = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' }));
  copia.estado.personajes[0] = { ...copia.estado.personajes[0], pvActual: 0, pvTemporales: undefined, muerte: { exitos: 0, fallos: 3 } };
  const dm = await (await browser.newContext()).newPage();
  try {
    await dm.goto('/');
    const elegir = dm.waitForEvent('filechooser');
    await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-muerta.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(copia)) });
    await expect(dm).toHaveURL(/party=/);
    await dm.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();

    const columna = dm.getByRole('article', { name: 'Blancanieves' });
    await columna.getByTitle('Cambiar los puntos de golpe').click();
    const panel = dm.getByRole('dialog', { name: 'Puntos de golpe de Blancanieves' });
    await panel.getByRole('button', { name: '+5' }).click();
    await expect(dm.getByText('Blancanieves ha muerto: una curación normal no le hace efecto')).toBeVisible();
    await expect(panel.getByRole('meter', { name: 'PV de Blancanieves' })).toHaveAttribute('aria-valuenow', '0');
  } finally {
    await dm.context().close();
  }
});
