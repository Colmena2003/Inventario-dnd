// Las acciones de la barra que hacen lo que dicen (domain/forcejeo.ts), con dos navegadores contra el Supabase de mentira de
// este PC (sin nube): Derribar y Agarrar al lobo pegado con un clic y el Máster se resiste con su botón dorado, soltarlo, Empujarlo una casilla, y Ayudar contra él para que la compañera ataque con ventaja.
//   npx playwright test e2e/mesa-forcejeo.e2e.ts
//   CAPTURA=carpeta npx playwright test e2e/mesa-forcejeo.e2e.ts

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
  // Con Fuerza 1 y todos los dados a 10, siempre pierde
  e.bestiario = [...((e.bestiario as unknown[]) ?? []), { id: 'c-lobo-f', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', ca: 5, pv: 60, caracteristicas: { fue: 1, des: 1, con: 10, int: 3, sab: 1, car: 6 }, habilidades: [], botin: [], creada: 1, actualizada: 1 }];
  e.instancias = [{ id: 'lobo-1', criaturaId: 'c-lobo-f', nombre: 'Lobo 1', numero: 1, pvActual: 60, pvMax: 60, condiciones: [], creada: 1 }];
  const f = (id: string, actorId: string, x: number, y: number) => ({ id, escenaId: 'esc-prado', actorId, x, y, creada: 1, actualizada: 1 });
  e.fichas = [f('ficha-blanca', blanca, 14, 10), f('ficha-lobo', 'lobo-1', 15, 10), f('ficha-otra', otra, 16, 11)];
  return JSON.stringify(c);
}

const ficha = (p: Page, id: string) => p.locator(`.mf:not(.fantasma)[data-ficha="${id}"]`);
const columna = (p: Page, id: string) => ficha(p, id).evaluate((el) => Math.round(parseFloat((el as HTMLElement).style.left) / 50));
const foto = async (p: Page, n: string) => { if (process.env.CAPTURA) await p.screenshot({ path: `${process.env.CAPTURA}/${n}.png` }); };

test('derribar, agarrar, soltar, empujar y ayudar desde la barra', async ({ browser }) => {
  test.slow();
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();

  await test.step('entran los dos y empieza el combate', async () => {
    await dm.goto('/');
    const elegir = dm.waitForEvent('filechooser');
    await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-forcejeo.json', mimeType: 'application/json', buffer: Buffer.from(copia()) });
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

  const barra = jug.getByRole('region', { name: 'Barra de mano' });
  /** El clic, y la salvación del lobo si se le pide. */
  const intentar = async (nombre: string) => {
    await barra.getByRole('button', { name: new RegExp(`^${nombre}\\b`) }).first().click();
    const salva = dm.locator('.mesa-tv-pend.salv').getByRole('button', { name: /^Tirar/ });
    const hecho = jug.getByText(new RegExp(`${nombre} a Lobo 1:`)).first();
    await expect(hecho).toBeVisible({ timeout: 30_000 });
    await expect(salva).toBeVisible();
    await foto(dm, `master-${nombre}`);
    await salva.click();
    await expect(salva).toHaveCount(0, { timeout: 30_000 });
  };

  await test.step('Derribar: el único enemigo pegado cae al suelo, sin elegir nada', async () => {
    await barra.getByRole('button', { name: /^Derribar/ }).first().hover();
    await expect(jug.getByRole('tooltip')).toContainText('el único enemigo a 5 pies');
    await foto(jug, 'ficha-derribar');
    await intentar('Derribar');
    await expect(ficha(jug, 'ficha-lobo').locator('[aria-label*="erribado"], [title*="erribado"]').first()).toBeAttached();
    await foto(jug, 'derribado');
  });

  await test.step('Agarrar: se lo lleva al moverse, cuesta el doble y lo suelta ella', async () => {
    await intentar('Agarrar');
    const soltar = jug.locator('.bm-mov').getByRole('button', { name: 'Soltar a Lobo 1' });
    await expect(soltar).toBeVisible();
    const queda = () => jug.locator('.bm-mov-num b').innerText().then(Number);
    const antes = await queda();
    await ficha(jug, 'ficha-blanca').click();
    await jug.keyboard.press('ArrowLeft');
    await expect.poll(() => columna(jug, 'ficha-lobo')).toBe(14);
    await expect.poll(queda).toBe(antes - 10);
    await foto(jug, 'arrastrado');
    // Si la mueve el Máster, Ctrl+Z devuelve a las dos a la vez y siguen agarradas
    await ficha(dm, 'ficha-blanca').click();
    await dm.keyboard.press('ArrowLeft');
    await expect.poll(() => columna(dm, 'ficha-lobo')).toBe(13);
    await dm.keyboard.press('Control+z');
    await expect.poll(() => columna(dm, 'ficha-lobo')).toBe(14);
    expect(await columna(dm, 'ficha-blanca')).toBe(13);
    await expect(soltar).toBeVisible();
    await soltar.click();
    await expect(soltar).toHaveCount(0);
    await expect(ficha(dm, 'ficha-lobo').locator('[aria-label*="garrado"], [title*="garrado"]')).toHaveCount(0);
  });

  await test.step('Empujar: su ficha retrocede una casilla', async () => {
    await intentar('Empujar');
    await expect.poll(() => columna(dm, 'ficha-lobo')).toBe(15);
    await expect.poll(() => columna(jug, 'ficha-lobo')).toBe(15);
    // Ya no hay nadie pegado: lo dice y no tira
    await barra.getByRole('button', { name: /^Empujar/ }).first().click();
    await expect(jug.getByText('No hay ningún enemigo a 5 pies').first()).toBeVisible();
  });

  await test.step('Ayudar contra el lobo: la compañera ve su ventaja en el arma', async () => {
    await ficha(jug, 'ficha-blanca').click();
    await jug.keyboard.press('ArrowRight');
    await expect.poll(() => columna(dm, 'ficha-blanca')).toBe(14);
    await barra.getByRole('button', { name: /^Ayudar/ }).first().click();
    await expect(jug.locator('.bm-mov')).toContainText('Ayuda contra Lobo 1');
    await foto(jug, 'ayuda');
    await ficha(dm, 'ficha-lobo').hover();
    await dm.keyboard.press('t');
    await ficha(dm, 'ficha-otra').click();
    await dm.getByRole('button', { name: /^Tirar ataque con/ }).first().hover();
    await expect(dm.getByRole('tooltip')).toContainText('ayuda de Blancanieves');
    await foto(dm, 'ayuda-companera');
  });

  await test.step("Preparar: queda a la espera y, al hacerla, gasta la reacción", async () => {
    await barra.getByRole("button", { name: /^Preparar/ }).first().click();
    const hacer = jug.locator(".bm-mov").getByRole("button", { name: "Hacer lo preparado · reacción" });
    await hacer.click();
    await expect(hacer).toHaveCount(0);
  });

  await test.step('Esconderse: tira Sigilo, se ve en su ficha, y deja de estarlo cuando quiere', async () => {
    await barra.getByRole('button', { name: /^Esconderse/ }).first().click();
    const ver = jug.getByRole('button', { name: 'Escondido · dejarse ver' });
    await expect(ver).toBeVisible({ timeout: 30_000 });
    await expect(ficha(dm, 'ficha-blanca').getByLabel('Escondido')).toBeVisible();
    await foto(jug, 'escondida');
    await ver.click();
    await expect(ver).toHaveCount(0);
    await expect(ficha(dm, 'ficha-blanca').getByLabel('Escondido')).toHaveCount(0);
  });
});
