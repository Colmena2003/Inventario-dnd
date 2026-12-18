// El ataque de oportunidad, con dos navegadores contra el Supabase de mentira de este PC (sin nube). Con las flechas, que
// ahora van por la misma ruta que arrastrar: el lobo se aparta y a la jugadora le sale su ataque listo (un clic); ella se
// aparta y le sale al Máster el del lobo. Luego, deshacer devuelve la ficha y los pies de una vez, el resumen de lo que ha
// pasado al volver su turno y, con el lobo en el suelo, terminar el combate.
//   npx playwright test e2e/mesa-oportunidad.e2e.ts
//   CAPTURA=carpeta npx playwright test e2e/mesa-oportunidad.e2e.ts

import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

interface Copia { estado: { personajes: { id: string; nombre: string }[]; [k: string]: unknown } }

function copiaConLobo(): string {
  const copia = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as Copia;
  const e = copia.estado;
  const blanca = e.personajes.find((p) => /Blancanieves/.test(p.nombre))!.id;
  e.escenas = [{ id: 'esc-prado', nombre: 'Prado del castillo', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc-prado' };
  e.bestiario = [...((e.bestiario as unknown[]) ?? []), { id: 'c-lobo-op', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', ca: 5, pv: 60, habilidades: [
    { id: 'h-mordisco', tipo: 'accion', nombre: 'Mordisco', descripcion: 'Melee Weapon Attack: +14 to hit, reach 5 ft., one target. Hit: 7 (2d4 + 2) piercing damage.' },
  ], botin: [], creada: 1, actualizada: 1 }];
  e.instancias = [{ id: 'lobo-1', criaturaId: 'c-lobo-op', nombre: 'Lobo 1', numero: 1, pvActual: 60, pvMax: 60, condiciones: [], creada: 1 }];
  const f = (id: string, actorId: string, x: number, y: number) => ({ id, escenaId: 'esc-prado', actorId, x, y, creada: 1, actualizada: 1 });
  e.fichas = [f('ficha-blanca', blanca, 14, 10), f('ficha-lobo', 'lobo-1', 15, 10)];
  return JSON.stringify(copia);
}

const ficha = (p: Page, id: string) => p.locator(`.mf:not(.fantasma)[data-ficha="${id}"]`);
const columna = (p: Page, id: string) => ficha(p, id).evaluate((el) => Math.round(parseFloat((el as HTMLElement).style.left) / 50));
/** Todos los dados, a lo mismo (un 10 en el d20): contra estas CA, siempre impacta. */
const dadosFijos = (p: Page) => p.evaluate(() => {
  crypto.getRandomValues = (<T extends ArrayBufferView | null>(a: T) => { if (a instanceof Uint32Array) a.fill(9); return a; }) as typeof crypto.getRandomValues;
});
const foto = async (p: Page, nombre: string) => { if (process.env.CAPTURA) await p.screenshot({ path: `${process.env.CAPTURA}/${nombre}.png` }); };

test('ataque de oportunidad de un clic, deshacer el movimiento, el resumen y terminar el combate', async ({ browser }) => {
  test.slow();
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();

  await test.step('entran los dos y empieza el combate', async () => {
    await dm.goto('/');
    const elegir = dm.waitForEvent('filechooser');
    await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-oportunidad.json', mimeType: 'application/json', buffer: Buffer.from(copiaConLobo()) });
    await expect(dm).toHaveURL(/party=/);
    const codigo = new URL(dm.url()).searchParams.get('party')!;
    await dm.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
    await dm.reload();
    await jug.goto(`/?party=${codigo}`);
    await jug.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
    await jug.getByRole('dialog').getByRole('button', { name: /Blancanieves/ }).click();
    await expect(jug.getByRole('heading', { name: '¿Quién eres?' })).toBeHidden();
    for (const p of [dm, jug]) {
      const u = new URL(p.url());
      await p.goto(`${u.pathname}${u.search}#mesa`);
      await expect(p.locator('.mesa-tv-lienzo')).toHaveAttribute('data-escena', 'esc-prado');
      await expect(ficha(p, 'ficha-lobo')).toBeVisible();
    }
    await dadosFijos(dm);
    await dadosFijos(jug);
    await dm.keyboard.press('Control+a');
    await dm.keyboard.press('c');
    await dm.getByRole('button', { name: 'Tirar criaturas' }).click();
    await dm.getByRole('button', { name: /^Tirar por / }).click();
    await dm.getByRole('button', { name: 'Empezar', exact: true }).click();
  });

  const turnoDe = async (nombre: RegExp) => {
    for (let i = 0; i < 4; i += 1) {
      if (nombre.test((await dm.locator('.ini-p.turno').getAttribute('aria-label')) ?? '')) return;
      const antes = await dm.locator('.ini-p.turno').getAttribute('aria-label');
      await dm.getByRole('button', { name: 'Avanzar el turno' }).click();
      await expect(dm.locator('.ini-p.turno')).not.toHaveAttribute('aria-label', antes!);
    }
  };

  await test.step('el lobo se aparta con una flecha: a la jugadora le sale su ataque y lo hace de un clic', async () => {
    await turnoDe(/Lobo/);
    await dm.keyboard.press('Escape');
    await ficha(dm, 'ficha-lobo').click();
    await dm.keyboard.press('ArrowRight');
    const tarjeta = jug.locator('.mesa-tv-pend.sigue', { hasText: 'Lobo 1 se te escapa' });
    await expect(tarjeta).toBeVisible();
    await foto(jug, 'oportunidad-jugadora');
    await tarjeta.locator('.btn-oro').click();
    await expect(tarjeta).toHaveCount(0);
    await expect(jug.locator('.mesa-tv-pend.sigue', { hasText: /Das a Lobo 1|¿Impacta/ })).toBeVisible({ timeout: 30_000 });
    // Ha gastado la reacción: si vuelve a pasar, ya no se le ofrece
    await expect(jug.getByLabel('Reacción: quedan 0 de 1')).toBeVisible();
  });

  await test.step('ella se aparta: al Máster le sale el mordisco; y Ctrl + Z devuelve la ficha y los pies', async () => {
    await dm.keyboard.press('ArrowLeft');
    await expect.poll(() => columna(jug, 'ficha-lobo')).toBe(15);
    await turnoDe(/Blancanieves/);
    await ficha(jug, 'ficha-blanca').click();
    await jug.keyboard.press('ArrowLeft');
    await expect.poll(() => columna(dm, 'ficha-blanca')).toBe(13);
    const tarjeta = dm.locator('.mesa-tv-pend.sigue', { hasText: 'se te escapa' });
    await expect(tarjeta).toContainText('Ataque de oportunidad de Lobo 1');
    await foto(dm, 'oportunidad-master');
    await expect(jug.locator('.bm-mov')).toContainText(/25\s*de 30 pies/);
    await jug.keyboard.press('Control+z');
    await expect.poll(() => columna(dm, 'ficha-blanca')).toBe(14);
    await expect(tarjeta).toHaveCount(0);
    await expect(jug.locator('.bm-mov')).toContainText(/30\s*de 30 pies/);
    // Sin acción ni movimiento, el reloj late para que termine el turno
    const reloj = jug.getByRole('button', { name: 'Terminar mi turno' });
    await expect(reloj).not.toHaveClass(/\blisto\b/);
    await jug.getByRole('button', { name: /^Esquivar/ }).click();
    for (const [i, t] of ['ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowDown'].entries()) {
      await jug.keyboard.press(t);
      await expect(jug.locator('.bm-mov')).toContainText(new RegExp(`Movimiento\\s*${25 - i * 5}\\s*de 30`));
    }
    await expect(reloj).toHaveClass(/\blisto\b/);
    await foto(jug, 'reloj');
    await expect.poll(() => columna(dm, 'ficha-blanca')).toBe(13);
    await dm.getByRole('button', { name: 'Avanzar el turno' }).click();
    await expect(dm.locator('.ini-p.turno')).toHaveAttribute('aria-label', /Lobo/);
  });

  await test.step('al volver su turno, lo que le ha pasado mientras', async () => {
    await ficha(dm, 'ficha-lobo').click();
    await dm.keyboard.press('ArrowLeft');
    const ataques = dm.getByRole('region', { name: 'Barra de mano' }).getByRole('group', { name: 'Ataques' });
    await ataques.getByRole('button', { name: /^Mordisco\b/ }).click();
    await expect(dm.locator('.gm, .ini-p').first()).toBeVisible();
    await dm.waitForTimeout(6000);
    await turnoDe(/Blancanieves/);
    await expect(jug.locator('.mesa-resumen')).toContainText(/−\d+ PV/);
    await jug.waitForTimeout(500);
    await foto(jug, 'resumen');
  });

  await test.step('con el lobo en el suelo, terminar el combate de un clic', async () => {
    await ficha(dm, 'ficha-lobo').click({ button: 'right' });
    await dm.locator('.mf-vida input').fill('999');
    await dm.keyboard.press('Enter');
    await expect(dm.getByText('No quedan enemigos en pie')).toBeVisible();
    await dm.waitForTimeout(400);
    await foto(dm, 'sin-enemigos');
    // La D no lo termina: sería fácil hacerlo sin querer
    await dm.keyboard.press('d');
    await expect(dm.getByText('No quedan enemigos en pie')).toBeVisible();
    await dm.getByRole('button', { name: 'Terminar el combate' }).last().click();
    await expect(dm.locator('.mesa-tv-ini')).toHaveCount(0);
  });

  await test.step('la lupa del menú: buscar «sigilo» y tirarlo con ventaja (Mayús + Intro)', async () => {
    await jug.getByRole('button', { name: 'Navegación' }).click();
    await jug.getByRole('button', { name: 'Buscar o tirar' }).click();
    await jug.getByRole('combobox').fill('sigilo');
    await foto(jug, 'lupa');
    await jug.keyboard.press('Shift+Enter');
    await expect(jug.getByText('1d20 · con ventaja')).toBeVisible();
  });
});
