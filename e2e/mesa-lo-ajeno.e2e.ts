import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// Lo que hace una jugadora y alcanza a otro (src/domain/ajenas.ts): el servidor rechazaba la acción entera, y su ataque
// contra alguien marcado con Vex, su Protección a un aliado o cambiarse con su eco desaparecían. Sin servidor no se nota.
/* eslint-disable @typescript-eslint/no-explicit-any */
function copia(): string {
  const c = JSON.parse(execFileSync('npx', ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20 }));
  const e = c.estado, pj = e.personajes.find((p: any) => /Cenicienta/.test(p.nombre)), aliada = e.personajes.find((p: any) => /Blanca/.test(p.nombre));
  pj.edicion = '2024';
  pj.habilidades = [...(pj.habilidades ?? []), { id: 'h-prot', nombre: 'Protection', tipo: 'clase' }];
  e.escenas = [{ id: 'esc', nombre: 'Patio', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc' };
  const ficha = JSON.parse(readFileSync('src/data/criaturas/manual.json', 'utf8')).find((x: any) => x.ficha.nombre === 'Bandit Captain' && x.edicion === '2024').ficha;
  e.bestiario = [{ ...ficha, id: 'c-b', creada: 1, actualizada: 1 }];
  e.instancias = [{
    id: 'b1', criaturaId: 'c-b', nombre: 'Capitán', pvActual: 52, pvMax: 52, condiciones: [], creada: 1,
    efectos: [{ id: 'ef-vex', nombre: 'Vex', lanzadorId: pj.id, modificadores: [], duracion: { tipo: 'indefinida' }, contra: { ventaja: true, unaVez: true }, creado: 1 }],
  }];
  const f = (id: string, actorId: string, x: number, y: number) => ({ id, escenaId: 'esc', actorId, x, y, creada: 1, actualizada: 1 });
  // Su eco, lejos del capitán
  const eco = { nombre: 'Echo', tipo: 'Objeto', tamano: 'Mediano', ca: 17, pv: 1, fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10, habilidades: [] };
  pj.efectos = [{ id: 'ef-eco', nombre: 'Manifest Echo', modificadores: [], duracion: { tipo: 'indefinida' }, invoca: { clave: 'echo|egw', ficha: eco, cuantas: 1, companero: true, puesta: true },
    acciones: [{ id: 'activa:ef-eco:mas0', nombre: 'Echo: Cambiar de sitio', tipo: 'conjuro', coste: 'Acción adicional', descripcion: '', mecanica: 'texto', cambia: { pies: 15 },
      conjuro: { nivel: 0, escuela: '', innato: true, tipo: 'utilidad', objetivos: { tipo: 'yo', base: 1 }, repite: { efectoId: 'ef-eco', conjuro: '', base: 0, desde: true, fijo: true } } }] }];
  e.bestiario.push({ ...eco, id: 'c-eco', creada: 1, actualizada: 1 });
  e.instancias.push({ id: 'eco', criaturaId: 'c-eco', nombre: 'Eco', pvActual: 1, pvMax: 1, condiciones: [], creada: 1, invocada: { personajeId: pj.id, efectoId: 'ef-eco' } });
  e.fichas = [f('fc', pj.id, 20, 14), f('fa', aliada.id, 21, 14), f('fb', 'b1', 21, 15), f('fe', 'eco', 18, 14)];
  return JSON.stringify(c);
}

test('el ataque y la reacción de una jugadora que tocan a otro llegan a todos', async ({ browser }) => {
  test.setTimeout(90_000);
  const dm = await (await browser.newContext()).newPage(), jug = await (await browser.newContext()).newPage();
  dm.on('dialog', (d) => { void d.accept(); });
  await dm.goto('/');
  const elegir = dm.waitForEvent('filechooser');
  await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
  await (await elegir).setFiles({ name: 'copia.json', mimeType: 'application/json', buffer: Buffer.from(copia()) });
  await dm.waitForURL(/party=/);
  const codigo = new URL(dm.url()).searchParams.get('party')!;
  await dm.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
  await dm.reload();
  await dm.goto(`/?party=${codigo}#mesa`);
  await jug.goto(`/?party=${codigo}`);
  await jug.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
  await jug.getByRole('dialog').getByRole('button', { name: /Cenicienta/ }).click();
  await jug.waitForTimeout(500);
  await jug.goto(`/?party=${codigo}#mesa`);
  const ficha = (p: typeof dm, id: string) => p.locator(`.mf:not(.fantasma)[data-ficha="${id}"]`);
  const nota = (p: typeof dm, id: string, que: string) => ficha(p, id).locator(`[aria-label*="${que}"], [title*="${que}"]`);

  // Ataca a quien lleva su Vex: la marca se gasta para todos y su ataque sigue ahí, con el botón del daño
  await expect(nota(dm, 'fb', 'Vex')).not.toHaveCount(0);
  await jug.locator('.bm button[aria-label^="Tirar ataque con Bastón"]').click();
  await ficha(jug, 'fb').click();
  await expect(nota(dm, 'fb', 'Vex')).toHaveCount(0, { timeout: 20_000 });
  await expect(jug.getByText('Solo el DM mete, saca y cambia las criaturas')).toHaveCount(0);

  // Se cambia con su eco y vuelve: su ficha y la de él, cada una al sitio de la otra, para todos
  const x = async (p: typeof dm, id: string) => Math.round((await ficha(p, id).boundingBox())!.x);
  const mio = await x(dm, 'fc'), suyo = await x(dm, 'fe');
  for (const [a, b] of [[suyo, mio], [mio, suyo]]) {
    await jug.locator('.bm button[aria-label*="Cambiar"]').first().click();
    await expect.poll(async () => [await x(dm, 'fc'), await x(dm, 'fe')], { timeout: 15_000 }).toEqual([a, b]);
  }
  await expect(jug.getByText('Las fichas del mapa las pone el Máster')).toHaveCount(0);

  // El capitán ataca a su aliada: Protección gasta su reacción y deja lo suyo en ella
  await ficha(dm, 'fb').click();
  await dm.keyboard.press('c');
  await dm.getByRole('button', { name: 'Tirar criaturas' }).click();
  await dm.getByRole('button', { name: 'Empezar', exact: true }).click();
  await ficha(dm, 'fb').click();
  await ficha(dm, 'fa').hover();
  await dm.keyboard.press('t');
  await dm.evaluate(() => { crypto.getRandomValues = ((a: Uint32Array) => a.fill(18)) as typeof crypto.getRandomValues; });
  await dm.getByRole('region', { name: 'Barra de mano' }).getByRole('group', { name: 'Ataques' }).getByRole('button', { name: /^Scimitar/ }).click();
  await jug.locator('.mesa-ventana').getByRole('button', { name: /Protecci/ }).first().click({ timeout: 20_000 });
  await expect(nota(dm, 'fa', 'Protección')).not.toHaveCount(0, { timeout: 20_000 });
  await expect(jug.getByText('Ese personaje no es tuyo')).toHaveCount(0);
});
