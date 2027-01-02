// El artífice (domain/infusiones.ts) con dos navegadores contra el Supabase de mentira de este PC (sin nube): la jugadora infunde
// un arma del alijo, la cambia a la suya y crea una bolsa con su plano; el servidor se lo deja hacer y el Máster lo ve.
//   npx playwright test e2e/artifice.e2e.ts

import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';
interface Copia { estado: { personajes: { id: string; nombre: string; [k: string]: unknown }[]; objetos: { propietario: { id?: string } }[]; [k: string]: unknown } }

function copia(): string {
  const c = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as Copia;
  const e = c.estado, p = e.personajes.find((x) => /Blancanieves/.test(x.nombre))!;
  Object.assign(p, {
    edicion: '2014', clases: [{ clase: 'Artífice', nivel: 6 }],
    habilidades: [
      { id: 'inf-arma', nombre: 'Enhanced Weapon', tipo: 'clase', mecanica: 'texto', compendioId: 'opcion:enhanced-weapon-tce', descripcion: 'This magic weapon grants a +1 bonus to attack and damage rolls made with it.' },
      { id: 'plano', nombre: 'Bag of Holding', tipo: 'clase', mecanica: 'texto', descripcion: 'Infusión (Replicate Magic Item). Sabes replicar Bag of Holding: al terminar un descanso largo tocas un objeto no mágico.' },
    ],
  });
  const arma = { icono: 'sword', categoria: 'Armas', rareza: 'común', cantidad: 1, pesoKg: 1, valorPo: 1, equipadoEn: null, tipo: 'arma', dado: '1d8', tipoDano: 'cortante', ranuraEquipo: 'cuerpoACuerpo', edicion: '2014' };
  e.objetos = [...e.objetos.filter((o) => o.propietario.id !== p.id),
    { ...arma, id: 'del-alijo', nombre: 'Longsword', propietario: { tipo: 'alijo' } } as never, { ...arma, id: 'suya', nombre: 'Rapier', propietario: { tipo: 'personaje', id: p.id } } as never];
  return JSON.stringify(c);
}

async function infunde(p: Page, rasgo: string, objeto: string | null, boton: string) {
  await p.getByRole('button', { name: `Usar ${rasgo}` }).first().click();
  const v = p.getByRole('dialog', { name: rasgo });
  if (objeto) await v.getByRole('radio', { name: new RegExp(objeto) }).click();
  await v.getByRole('button', { name: boton, exact: true }).click();
  await expect(v).toBeHidden();
}

test('la artífice infunde y crea objetos, y el Máster los ve', async ({ browser }) => {
  test.slow();
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();
  await dm.goto('/');
  const elegir = dm.waitForEvent('filechooser');
  await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
  await (await elegir).setFiles({ name: 'prueba-artifice.json', mimeType: 'application/json', buffer: Buffer.from(copia()) });
  await expect(dm).toHaveURL(/party=/);
  const codigo = new URL(dm.url()).searchParams.get('party')!;
  await dm.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
  await jug.goto(`/?party=${codigo}`);
  await jug.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
  await jug.getByRole('dialog').getByRole('button', { name: /Blancanieves/ }).click();
  await expect(jug.getByRole('heading', { name: '¿Quién eres?' })).toBeHidden();

  await jug.locator('.cajon-btn').click();
  await jug.locator('.cajon-item', { has: jug.locator('b', { hasText: /^Individual$/ }) }).click();
  await jug.getByRole('tab', { name: /rasgos/i }).first().click();
  const en = (p: Page, nombre: string) => p.locator(`[aria-label*="${nombre}"]`);

  await infunde(jug, 'Enhanced Weapon', 'Longsword', 'Infundir');
  await expect(en(dm, 'Longsword (Enhanced Weapon)').first()).toBeVisible({ timeout: 30_000 });
  // La misma infusión en otra arma: la primera vuelve a ser corriente
  await infunde(jug, 'Enhanced Weapon', 'Rapier', 'Infundir');
  await expect(en(dm, 'Rapier (Enhanced Weapon)').first()).toBeVisible({ timeout: 30_000 });
  await expect(en(dm, 'Longsword (Enhanced Weapon)')).toHaveCount(0);
  await infunde(jug, 'Bag of Holding', null, 'Crear');
  await expect(en(dm, 'Bag of Holding').first()).toBeVisible({ timeout: 30_000 });
  // Sigue ahí al recargar: lo guardó el servidor, no solo su pantalla
  await jug.reload();
  await expect(en(jug, 'Bag of Holding').first()).toBeVisible();
  await expect(en(jug, 'Rapier (Enhanced Weapon)').first()).toBeVisible();
});
