// La maestría Topple (2024) y los demás golpes que hacen salvar si quieres (domain/trasGolpe.ts, `salvarEfecto`), con dos
// navegadores contra el Supabase de mentira de este PC (sin nube): la jugadora acierta, pulsa «Topple: que salve» encima de la
// barra, el Máster tira la salvación del lobo con su botón dorado y, al fallarla, queda derribado sin que nadie lo apunte.
//   npx playwright test e2e/mesa-topple.e2e.ts
//   CAPTURA=ruta.png npx playwright test e2e/mesa-topple.e2e.ts

import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';
interface Copia { estado: { personajes: { id: string; nombre: string }[]; [k: string]: unknown } }

function copia(): string {
  const c = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as Copia;
  const e = c.estado;
  const blanca = e.personajes.find((p) => /Blancanieves/.test(p.nombre))!.id, otra = e.personajes.find((p) => p.id !== blanca)!.id;
  e.escenas = [{ id: 'esc-prado', nombre: 'Prado del castillo', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc-prado' };
  const pj = (e.personajes as { id: string; habilidades?: unknown[] }[]).find((p) => p.id === blanca)!;
  pj.habilidades = [...(pj.habilidades ?? []), { id: 'h-topple', compendioId: 'maestria:battleaxe', nombre: 'Battleaxe (Topple)', tipo: 'clase' }];
  for (const o of e.objetos as { nombre: string; armaBase?: string; efectosAtaque?: unknown[] }[]) if (/Hoja del Alba/.test(o.nombre)) {
    o.armaBase = 'battleaxe';
    o.efectosAtaque = [{ id: 'ef-veneno', nombre: 'Veneno', disparo: 'impacto', tipo: 'salvacion', formula: '2d10', etiqueta: 'veneno', salvacion: { car: 'con', cd: 30, mitad: true } }];
  }
  // Con todos los dados a 10 y CA 5 siempre le da, y con Constitución 10 nunca supera la CD
  e.bestiario = [...((e.bestiario as unknown[]) ?? []), { id: 'c-lobo-f', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', ca: 5, pv: 60, caracteristicas: { fue: 1, des: 1, con: 10, int: 3, sab: 1, car: 6 }, habilidades: [], botin: [], creada: 1, actualizada: 1 }];
  e.instancias = [{ id: 'lobo-1', criaturaId: 'c-lobo-f', nombre: 'Lobo 1', numero: 1, pvActual: 60, pvMax: 60, condiciones: [], creada: 1 }];
  const f = (id: string, actorId: string, x: number, y: number) => ({ id, escenaId: 'esc-prado', actorId, x, y, creada: 1, actualizada: 1 });
  e.fichas = [f('ficha-blanca', blanca, 14, 10), f('ficha-lobo', 'lobo-1', 15, 10), f('ficha-otra', otra, 16, 11)];
  return JSON.stringify(c);
}

const ficha = (p: Page, id: string) => p.locator(`.mf:not(.fantasma)[data-ficha="${id}"]`);

test('Topple: quien ataca pide la salvación, el Máster la tira y el lobo cae solo', async ({ browser }) => {
  test.slow();
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();

  await test.step('entran los dos y empieza el combate', async () => {
    await dm.goto('/');
    const elegir = dm.waitForEvent('filechooser');
    await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-topple.json', mimeType: 'application/json', buffer: Buffer.from(copia()) });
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
      await expect(ficha(p, 'ficha-lobo')).toBeVisible();
      await p.evaluate(() => { crypto.getRandomValues = (<T extends ArrayBufferView | null>(a: T) => { if (a instanceof Uint32Array) a.fill(9); return a; }) as typeof crypto.getRandomValues; });
    }
    await dm.keyboard.press('Control+a');
    await dm.keyboard.press('c');
    await dm.getByRole('button', { name: 'Tirar criaturas' }).click();
    await dm.getByRole('button', { name: /^Tirar por / }).click();
    await dm.getByRole('button', { name: 'Empezar', exact: true }).click();
    await expect(dm.locator('.ini-p', { hasText: 'Cenicienta' }).or(dm.locator('.ini-p[aria-label^="Cenicienta"]')).first()).toHaveAttribute('aria-label', /iniciativa \d/, { timeout: 30_000 });
    for (let i = 0; i < 4 && !/Blancanieves/.test((await dm.locator('.ini-p.turno').getAttribute('aria-label')) ?? ''); i++) {
      const antes = await dm.locator('.ini-p.turno').getAttribute('aria-label');
      await dm.getByRole('button', { name: 'Avanzar el turno' }).click();
      await expect(dm.locator('.ini-p.turno')).not.toHaveAttribute('aria-label', antes!);
    }
    await dm.keyboard.press('Escape');
  });

  await ficha(jug, 'ficha-lobo').hover();
  await jug.keyboard.press('t');
  await jug.getByRole('button', { name: 'Tirar ataque con Hoja del Alba Cenicienta' }).click();
  const pedir = jug.locator('.mesa-tv-pend').getByRole('button', { name: 'Topple: que salve' });
  await expect(pedir).toBeVisible({ timeout: 30_000 });
  if (process.env.CAPTURA) await jug.screenshot({ path: process.env.CAPTURA });
  await pedir.click();
  await expect(pedir).toHaveCount(0);
  await dm.locator('.mesa-tv-pend.salv').getByRole('button', { name: /^Tirar/ }).click({ timeout: 30_000 });
  await expect(ficha(jug, 'ficha-lobo').locator('[aria-label*="erribado"], [title*="erribado"]').first()).toBeAttached({ timeout: 30_000 });
  // El veneno: sus 2d10 (10 y 10) se tiran al pedirla y le llegan enteros al fallar
  await jug.locator('.mesa-tv-pend').getByRole('button', { name: 'Veneno: que salve' }).click();
  await dm.locator('.mesa-tv-pend.salv').getByRole('button', { name: /^Tirar/ }).click({ timeout: 30_000 });
  await expect(ficha(dm, 'ficha-lobo')).toContainText('40', { timeout: 30_000 });
  if (process.env.CAPTURA) { await dm.keyboard.press('r'); await dm.waitForTimeout(800); await dm.screenshot({ path: process.env.CAPTURA.replace('.png', '-dm.png') }); }
  // El daño del golpe sigue ahí, sin haberse perdido
  await expect(jug.locator('.mesa-tv-pend').getByRole('button', { name: /^Tirar daño/ })).toBeVisible();
});
