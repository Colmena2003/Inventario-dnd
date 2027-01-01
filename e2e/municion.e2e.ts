// Una flecha mágica cargada (domain/municion.ts) con dos navegadores contra el Supabase de mentira de este PC (sin nube): la
// jugadora la carga, dispara, el daño suma lo suyo y el Máster ve que se ha gastado.
//   npx playwright test e2e/municion.e2e.ts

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
  const de = { propietario: { tipo: 'personaje', id: blanca }, edicion: '2014', rareza: 'raro', pesoKg: 0.1, valorPo: 1, categoria: 'Armas', icono: 'bow' };
  e.objetos = [...(e.objetos as { propietario: { id?: string }; equipadoEn?: unknown }[]).map((o) => (o.propietario.id === blanca ? { ...o, equipadoEn: null } : o)),
    { ...de, id: 'arco', nombre: 'Longbow', tipo: 'arma', tipoArma: 'marcial', dado: '1d8', tipoDano: 'perforante', propiedades: ['municion', 'dosManos'], rango: '150/600 pies', ranuraEquipo: 'distancia', cantidad: 1, equipadoEn: { ranura: 'distancia', indice: 0 } },
    { ...de, id: 'flechas', nombre: '+3 Arrow', tipo: 'municion', bonoMagico: 3, cantidad: 1, equipadoEn: null }];
  // Con todos los dados a 10 y CA 5 siempre le da, y con Constitución 10 nunca supera la CD
  e.bestiario = [...((e.bestiario as unknown[]) ?? []), { id: 'c-lobo-f', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', ca: 5, pv: 60, caracteristicas: { fue: 1, des: 1, con: 10, int: 3, sab: 1, car: 6 }, habilidades: [], botin: [], creada: 1, actualizada: 1 }];
  e.instancias = [{ id: 'lobo-1', criaturaId: 'c-lobo-f', nombre: 'Lobo 1', numero: 1, pvActual: 60, pvMax: 60, condiciones: [], creada: 1 }];
  const f = (id: string, actorId: string, x: number, y: number) => ({ id, escenaId: 'esc-prado', actorId, x, y, creada: 1, actualizada: 1 });
  e.fichas = [f('ficha-blanca', blanca, 14, 10), f('ficha-lobo', 'lobo-1', 15, 10), f('ficha-otra', otra, 16, 11)];
  return JSON.stringify(c);
}

const ficha = (p: Page, id: string) => p.locator(`.mf:not(.fantasma)[data-ficha="${id}"]`);

test('una flecha mágica cargada suma lo suyo y se gasta al disparar', async ({ browser }) => {
  test.slow();
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();

  await test.step('entran los dos y empieza el combate', async () => {
    await dm.goto('/');
    const elegir = dm.waitForEvent('filechooser');
    await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-municion.json', mimeType: 'application/json', buffer: Buffer.from(copia()) });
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

  await test.step('la jugadora carga su última flecha desde el Cofre', async () => {
    const u = new URL(jug.url());
    await jug.goto(`${u.pathname}${u.search}`);
    await jug.locator('[aria-label*="+3 Arrow"]').first().click({ button: 'right' });
    await jug.getByText('Cargar para disparar').click();
    await jug.waitForTimeout(1500);
    await jug.goto(`${u.pathname}${u.search}#mesa`);
    await expect(ficha(jug, 'ficha-lobo')).toBeVisible();
    await jug.evaluate(() => { crypto.getRandomValues = (<T extends ArrayBufferView | null>(a: T) => { if (a instanceof Uint32Array) a.fill(9); return a; }) as typeof crypto.getRandomValues; });
  });

  await ficha(jug, 'ficha-lobo').hover();
  await jug.keyboard.press('t');
  await jug.getByRole('button', { name: 'Tirar ataque con Longbow' }).click();
  // La flecha ya se ha gastado y el daño sigue sumando su +3
  const dano = jug.locator('.mesa-tv-pend').getByRole('button', { name: /^Tirar daño/ });
  await expect(dano).toContainText(/1d8\+\d/, { timeout: 30_000 });
  if (process.env.CAPTURA) await jug.screenshot({ path: process.env.CAPTURA });
  // El Máster la ve gastada: el servidor ha dejado a la jugadora quitarla
  const u = new URL(dm.url());
  await dm.goto(`${u.pathname}${u.search}`);
  await expect(dm.locator('[aria-label*="Longbow"]').first()).toBeVisible();
  await expect(dm.locator('[aria-label*="+3 Arrow"]')).toHaveCount(0);
});
