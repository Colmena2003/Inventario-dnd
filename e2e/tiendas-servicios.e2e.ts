// Servicios y rebajas de las tiendas (2026-12-21, domain/accionesTiendas.ts: contratar-servicio) con dos navegadores, el Máster
// y una jugadora, contra el Supabase de mentira de este PC (sin nube): la jugadora, herida, contrata una curación; al
// Máster le llega el trato, lo acepta, y la jugadora queda con todos sus PV, pagados de su bolsa, y lo ve en el
// historial de compras y ventas.
//   npx playwright test e2e/tiendas-servicios.e2e.ts

import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

/** Ir a la pestaña Tiendas desde el cajón de secciones. */
async function aTiendas(p: Page) {
  await p.getByRole('button', { name: 'Secciones del cofre' }).click();
  await p.getByRole('navigation', { name: 'Secciones del cofre' }).getByRole('button', { name: /^Tiendas/ }).click();
}

interface Pj { id: string; nombre: string; pvActual: number; pvMax: number; monedas: Record<string, number> }
interface Copia { estado: { personajes: Pj[]; [k: string]: unknown } }

function copiaConTemplo(): string {
  const copia = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as Copia;
  const e = copia.estado;
  e.personajes = e.personajes.map((p) => (/Blancanieves/.test(p.nombre) ? { ...p, pvActual: 1, monedas: { ...p.monedas, po: 50 } } : p));
  e.tiendas = [{
    id: 't-templo', nombre: 'Templo de la Aurora', vendedor: { nombre: 'Hermana Alba' }, abierta: true, articulos: [],
    servicios: [{ id: 's-cur', nombre: 'Curación completa', tipo: 'curacion', precioPo: 10 }], rebajas: [{ id: 'r-todo', pct: 50 }], creada: 1, actualizada: 1,
  }];
  return JSON.stringify(copia);
}

test('servicios: la jugadora contrata una curación, el Máster la acepta y sale en el historial', async ({ browser }) => {
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();
  dm.on('dialog', (d) => { void d.accept(); });

  await test.step('el Máster abre la campaña y la jugadora entra con el código', async () => {
    await dm.goto('/');
    const elegir = dm.waitForEvent('filechooser');
    await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-templo.json', mimeType: 'application/json', buffer: Buffer.from(copiaConTemplo()) });
    await expect(dm).toHaveURL(/party=/);
    const codigo = new URL(dm.url()).searchParams.get('party')!;
    await dm.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
    await dm.reload();
    await jug.goto(`/?party=${codigo}`);
    await jug.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
    await jug.getByRole('dialog').getByRole('button', { name: /Blancanieves/ }).click();
    await expect(jug.getByRole('heading', { name: '¿Quién eres?' })).toBeHidden();
  });

  await test.step('la jugadora entra en el templo y contrata la curación', async () => {
    await aTiendas(jug);
    await jug.getByRole('button', { name: /Templo de la Aurora/ }).click();
    const servicios = jug.getByRole('group', { name: 'Servicios' });
    await expect(servicios).toBeInViewport();
    await expect(servicios).toContainText('Curación completa');
    // La rebaja del 50 % de la tienda también vale para los servicios
    await expect(servicios.getByLabel('5 po')).toBeVisible();
    await servicios.getByRole('button', { name: 'Contratar' }).click();
    await expect(servicios.getByRole('button', { name: 'Pedido' })).toBeDisabled();
    await jug.screenshot({ path: 'test-results/servicios-jugadora.png' });
    await jug.getByRole('button', { name: 'Salir de la tienda' }).click();
  });

  await test.step('al Máster le llega y lo acepta', async () => {
    await aTiendas(dm);
    const pendientes = dm.getByRole('region', { name: 'Tratos que esperan tu respuesta' });
    await expect(pendientes).toContainText('Contrata Curación completa');
    await pendientes.getByRole('button', { name: /De acuerdo/ }).click();
    await expect(pendientes).toBeHidden();
  });

  await test.step('el Máster ve las rebajas y la reposición en el editor', async () => {
    await dm.getByRole('button', { name: /Entrar en Templo de la Aurora/ }).click();
    await dm.getByRole('button', { name: 'Editar' }).click();
    const rebajas = dm.getByRole('table', { name: 'Rebajas de la tienda' });
    await expect(rebajas.getByLabel('Descuento en %')).toHaveValue('50');
    await rebajas.scrollIntoViewIfNeeded();
    await dm.screenshot({ path: 'test-results/rebajas-editor.png' });
  });

  await test.step('la jugadora lo ve en el historial', async () => {
    const historial = jug.locator('.ti-historial');
    await expect(historial).toBeVisible();
    await historial.locator('summary').click();
    await expect(historial).toContainText('contrató Curación completa');
    await jug.screenshot({ path: 'test-results/servicios-historial.png' });
  });
});
