// Doble clic para equipar (encargo de la dueña, parte 2 de «Comparar con lo equipado», 2026-12-17), con un navegador
// de verdad y el Supabase de mentira de este PC: Blancanieves, como jugadora, equipa con doble clic lo suyo y lo del
// alijo; lo que ocupaba el hueco vuelve a su inventario, un anillo que pide sintonía la pide al ponérselo y lo puesto
// se quita con otro doble clic.
//   npx playwright test e2e/equipar-doble-clic.e2e.ts

import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

/** La copia de princesas con un hacha y un anillo sin poner en la mochila de Blancanieves y una capa en el alijo. */
function copiaConEquipo() {
  const copia = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' }));
  const blanca = copia.estado.personajes[0].id as string;
  const objeto = (id: string, nombre: string, extra: Record<string, unknown>) => ({
    id, nombre, categoria: 'Varios', rareza: 'común', cantidad: 1, pesoKg: 0, valorPo: 1,
    propietario: { tipo: 'personaje', id: blanca }, equipadoEn: null, ...extra,
  });
  copia.estado.objetos.push(
    objeto('o-hacha', 'Hacha de guerra', { icono: 'axe', categoria: 'Armas', ranuraEquipo: 'cuerpoACuerpo', dado: '1d8', tipoDano: 'cortante' }),
    objeto('o-anillo-saltos', 'Anillo de saltos', { icono: 'ring', rareza: 'poco común', ranuraEquipo: 'anillo', requiereSintonizacion: true }),
    objeto('o-capa-elfica', 'Capa élfica', { icono: 'cloak', rareza: 'poco común', ranuraEquipo: 'capa', propietario: { tipo: 'alijo' } }),
  );
  return { texto: JSON.stringify(copia), blanca };
}

test('doble clic para equipar y quitar: lo suyo, lo del alijo y un anillo que pide sintonía', async ({ browser }) => {
  const { texto, blanca } = copiaConEquipo();
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();
  try {
    await dm.goto('/');
    const elegir = dm.waitForEvent('filechooser');
    await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-equipar.json', mimeType: 'application/json', buffer: Buffer.from(texto) });
    await expect(dm).toHaveURL(/party=/);
    const codigo = new URL(dm.url()).searchParams.get('party')!;
    await dm.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();

    await jug.goto(`/?party=${codigo}`);
    await jug.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
    await jug.getByRole('dialog').getByRole('button', { name: /Blancanieves/ }).click();
    await expect(jug.getByRole('heading', { name: '¿Quién eres?' })).toBeHidden();

    const hueco = (ranura: string, indice: number) => jug.locator(`[data-drop="pj:${blanca}:${ranura}:${indice}"]`);

    // Un arma suya: a la mano principal; la espada que había vuelve a la mochila
    await expect(hueco('cuerpoACuerpo', 0)).toHaveAttribute('aria-label', 'Hoja del Alba Cenicienta');
    await jug.getByLabel('Hacha de guerra', { exact: true }).first().dblclick();
    await expect(hueco('cuerpoACuerpo', 0)).toHaveAttribute('aria-label', 'Hacha de guerra');
    await expect(hueco('cuerpoACuerpo', 1)).toHaveAttribute('aria-label', 'Escudo de roble y hierro');
    await expect(jug.getByLabel('Hoja del Alba Cenicienta', { exact: true }).first()).toBeVisible();
    await expect(jug.getByText('Equipado: Hacha de guerra')).toBeVisible();

    // Del alijo: se la pone ella (es su personaje; avisa el movimiento, como al arrastrar) y su capa de antes vuelve a la mochila
    await jug.getByLabel('Capa élfica', { exact: true }).first().dblclick();
    await expect(hueco('capa', 0)).toHaveAttribute('aria-label', 'Capa élfica');
    await expect(jug.getByLabel('Capa de viaje reforzada', { exact: true }).first()).toBeVisible();

    // Un anillo que pide sintonía: al dedo libre, y como ya lleva tres sintonizados, pregunta cuál dejar
    await jug.getByLabel('Anillo de saltos', { exact: true }).first().dblclick();
    await expect(hueco('anillo', 1)).toHaveAttribute('aria-label', 'Anillo de saltos');
    await expect(hueco('anillo', 0)).toHaveAttribute('aria-label', 'Anillo de protección');
    await expect(jug.getByRole('dialog')).toContainText('Anillo de saltos');
    await jug.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
    await expect(jug.getByRole('dialog')).toBeHidden();

    // Doble clic en lo puesto: se quita y vuelve a la mochila (el hueco queda libre)
    await hueco('cuerpoACuerpo', 0).dblclick();
    await expect(hueco('cuerpoACuerpo', 0)).toHaveAttribute('aria-label', /vacío$/);
    await expect(jug.getByLabel('Hacha de guerra', { exact: true }).first()).toBeVisible();
    await expect(jug.getByText('Quitado: Hacha de guerra')).toBeVisible();
    await jug.getByLabel('Hacha de guerra', { exact: true }).first().dblclick();
    await expect(hueco('cuerpoACuerpo', 0)).toHaveAttribute('aria-label', 'Hacha de guerra');

    // Al Máster le llega todo
    await expect(dm.locator(`[data-drop="pj:${blanca}:cuerpoACuerpo:0"]`)).toHaveAttribute('aria-label', 'Hacha de guerra');
    await expect(dm.locator(`[data-drop="pj:${blanca}:capa:0"]`)).toHaveAttribute('aria-label', 'Capa élfica');
  } finally {
    await dm.context().close();
    await jug.context().close();
  }
});
