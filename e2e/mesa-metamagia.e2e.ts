// P3, tercera tanda (domain/metamagia.ts): una hechicera abre su conjuro en la mesa y, en el diálogo de lanzar, le
// sale una fila discreta con su metamagia (solo la que vale para ese conjuro) y sus puntos. Contra el Supabase de
// mentira de este PC (sin nube).
//   npx playwright test e2e/mesa-metamagia.e2e.ts
//   CAPTURA=ruta.png npx playwright test e2e/mesa-metamagia.e2e.ts  (la foto del diálogo, para #updates)

import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

interface Copia { estado: { personajes: { id: string; nombre: string; clases: unknown[]; habilidades?: unknown[] }[]; [k: string]: unknown } }

function copiaHechicera(): string {
  const copia = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as Copia;
  const e = copia.estado;
  const pj = e.personajes.find((p) => /Blancanieves/.test(p.nombre))!;
  pj.clases = [...pj.clases, { clase: 'Sorcerer', nivel: 5 }];
  pj.habilidades = [...(pj.habilidades ?? []),
    { id: 'h-pts', nombre: 'Sorcery Points', tipo: 'clase', usosMax: 5 },
    { id: 'h-int', nombre: 'Heightened Spell', tipo: 'clase' },
    { id: 'h-tra', nombre: 'Transmuted Spell', tipo: 'clase' },
    { id: 'h-pot', nombre: 'Empowered Spell', tipo: 'clase' },
    {
      id: 'h-ola', nombre: 'Ola de escarcha', tipo: 'conjuro', coste: '1 acción', mecanica: 'salvacion', preparado: true,
      conjuro: { nivel: 1, objetivos: { tipo: 'enemigo', base: 1 } },
      salvacion: { car: 'con', cdConjuros: true, exito: 'mitad de daño' }, tiradas: [{ tipo: 'dano', formula: '3d8', etiqueta: 'frío' }],
    },
  ];
  e.escenas = [{ id: 'esc-cueva', nombre: 'Cueva', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc-cueva' };
  e.fichas = [{ id: 'ficha-blanca', escenaId: 'esc-cueva', actorId: pj.id, x: 20, y: 14, creada: 1, actualizada: 1 }];
  return JSON.stringify(copia);
}

test('metamagia: chips discretos en el diálogo de lanzar', async ({ browser }) => {
  test.slow();
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();
  dm.on('dialog', (d) => { void d.accept(); });

  await test.step('la campaña y la jugadora en la mesa', async () => {
    await dm.goto('/');
    const elegir = dm.waitForEvent('filechooser');
    await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-metamagia.json', mimeType: 'application/json', buffer: Buffer.from(copiaHechicera()) });
    await expect(dm).toHaveURL(/party=/);
    const codigo = new URL(dm.url()).searchParams.get('party')!;
    await dm.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
    await jug.goto(`/?party=${codigo}`);
    await jug.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
    await jug.getByRole('dialog').getByRole('button', { name: /Blancanieves/ }).click();
    await expect(jug.getByRole('heading', { name: '¿Quién eres?' })).toBeHidden();
    const u = new URL(jug.url());
    await jug.goto(`${u.pathname}${u.search}#mesa`);
    await expect(jug.locator('.mesa-tv-lienzo')).toHaveAttribute('data-escena', 'esc-cueva');
  });

  await test.step('abre su conjuro: la metamagia que vale, con sus puntos', async () => {
    await jug.getByRole('button', { name: /^Ola de escarcha/ }).first().click();
    const dialogo = jug.getByRole('dialog', { name: 'Ola de escarcha' });
    await expect(dialogo).toBeVisible();
    const fila = dialogo.getByRole('group', { name: 'Metamagia' });
    await expect(fila).toBeVisible();
    await expect(fila.getByRole('button')).toHaveText(['Intensificado3', 'Transmutado1', 'Potenciado1']);
    await fila.getByRole('button', { name: /Transmutado/ }).click();
    await expect(fila.getByRole('combobox', { name: 'Tipo de daño nuevo' })).toBeVisible();
    await fila.getByRole('combobox', { name: 'Tipo de daño nuevo' }).selectOption('fuego');
    await fila.getByRole('button', { name: /Potenciado/ }).click();
    await expect(fila.locator('.lz-meta-pts')).toHaveText('3/5');
    // Intensificado sustituye a Transmutado (una por conjuro, Potenciado se suma)
    await fila.getByRole('button', { name: /Intensificado/ }).click();
    await expect(fila.getByRole('button', { name: /Transmutado/ })).toHaveAttribute('aria-pressed', 'false');
    await expect(fila.locator('.lz-meta-pts')).toHaveText('1/5');
    if (process.env.CAPTURA) await dialogo.screenshot({ path: process.env.CAPTURA });
  });
});
