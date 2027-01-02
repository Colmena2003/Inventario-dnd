// Las reacciones que cambian un golpe, con el Máster y la jugadora en dos navegadores y el Supabase de mentira de este PC.
// Blancanieves le da a una capitana con Uncanny Dodge: aunque ella confirme «Impacta» enseguida, al Máster le sale la
// reacción encima de la barra y el daño que ella propone entra a la mitad. Después la capitana le ataca a ella, y su
// Steel Defender, a 5 pies, le da desventaja desde la pantalla de la jugadora (atajosTirada.ts).
//   npx playwright test e2e/mesa-reaccion-criatura.e2e.ts

import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';
interface Copia { estado: { personajes: { id: string; nombre: string; efectos?: unknown[] }[]; [k: string]: unknown } }
interface Entrada { edicion: string; ficha: { nombre: string } & Record<string, unknown> }
const ficha = (archivo: string, nombre: string, edicion: string) =>
  (JSON.parse(readFileSync(`src/data/criaturas/${archivo}.json`, 'utf8')) as Entrada[]).find((x) => x.ficha.nombre === nombre && x.edicion === edicion)!.ficha;

function copia(): string {
  const c = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as Copia;
  const e = c.estado, pj = e.personajes.find((p) => /Blancanieves/.test(p.nombre))!;
  const acero = ficha('companeros', 'Steel Defender', '2014');
  pj.efectos = [...(pj.efectos ?? []), { id: 'ef-acero', nombre: 'Steel Defender', modificadores: [], duracion: { tipo: 'indefinida' }, invoca: { clave: 'steel defender|tce', ficha: acero, cuantas: 1, companero: true, puesta: true } }];
  e.escenas = [{ id: 'esc-patio', nombre: 'Patio', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc-patio' };
  // Muchos PV y poca CA: el golpe da seguro
  e.bestiario = [...((e.bestiario as unknown[]) ?? []), { ...ficha('manual', 'Scout Captain', '2024'), id: 'c-capitana', ca: 5, creada: 1, actualizada: 1 }, { ...acero, id: 'c-acero', creada: 1, actualizada: 1 }];
  e.instancias = [
    { id: 'capitana-1', criaturaId: 'c-capitana', nombre: 'Capitana', numero: 1, pvActual: 100, pvMax: 100, condiciones: [], creada: 1 },
    { id: 'acero-1', criaturaId: 'c-acero', nombre: 'Defensor', numero: 1, pvActual: 30, pvMax: 30, condiciones: [], creada: 1, invocada: { personajeId: pj.id, efectoId: 'ef-acero' } },
  ];
  const f = (id: string, actorId: string, x: number, y: number) => ({ id, escenaId: 'esc-patio', actorId, x, y, creada: 1, actualizada: 1 });
  e.fichas = [f('ficha-blanca', pj.id, 20, 14), f('ficha-capitana', 'capitana-1', 21, 14), f('ficha-acero', 'acero-1', 21, 15)];
  return JSON.stringify(c);
}

/** Todos los dados sacan lo mismo mientras dura `hacer`: con `n`, sale n + 1. */
async function conDados(p: Page, n: number, hacer: () => Promise<void>) {
  await p.evaluate((v) => {
    const w = window as unknown as { __dados?: typeof crypto.getRandomValues };
    w.__dados ??= crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = (<T extends ArrayBufferView | null>(a: T) => { if (a instanceof Uint32Array) a.fill(v); return a; }) as typeof crypto.getRandomValues;
  }, n);
  await hacer();
  await p.evaluate(() => { const w = window as unknown as { __dados?: typeof crypto.getRandomValues }; if (w.__dados) crypto.getRandomValues = w.__dados; });
}

test('la reacción de una criatura y la del Steel Defender cambian el golpe', async ({ browser }) => {
  test.slow();
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();
  dm.on('dialog', (d) => { void d.accept(); });
  const pv = () => dm.locator('.mf:not(.fantasma)[data-ficha="ficha-capitana"]');

  await test.step('el Máster abre la campaña y la jugadora entra con el código', async () => {
    await dm.goto('/');
    const elegir = dm.waitForEvent('filechooser');
    await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-reaccion-criatura.json', mimeType: 'application/json', buffer: Buffer.from(copia()) });
    await expect(dm).toHaveURL(/party=/);
    const codigo = new URL(dm.url()).searchParams.get('party')!;
    await dm.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
    await dm.reload();
    const ud = new URL(dm.url());
    await dm.goto(`${ud.pathname}${ud.search}#mesa`);
    await jug.goto(`/?party=${codigo}`);
    await jug.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
    await jug.getByRole('dialog').getByRole('button', { name: /Blancanieves/ }).click();
    await expect(jug.getByRole('heading', { name: '¿Quién eres?' })).toBeHidden();
    const u = new URL(jug.url());
    await jug.goto(`${u.pathname}${u.search}#mesa`);
    for (const p of [dm, jug]) await expect(p.locator('.mesa-tv-lienzo')).toHaveAttribute('data-escena', 'esc-patio');
  });

  await test.step('ella ataca y confirma: al Máster le sigue saliendo Uncanny Dodge', async () => {
    await jug.locator('.mf:not(.fantasma)[data-ficha="ficha-capitana"]').hover();
    await jug.keyboard.press('t');
    await conDados(jug, 9, () => jug.getByRole('button', { name: 'Tirar ataque con Hoja del Alba Cenicienta' }).click());
    await jug.locator('.sigue').getByRole('button', { name: 'Impacta' }).click({ timeout: 30_000 });
    const aviso = dm.locator('.sigue', { hasText: 'Capitana puede reaccionar' });
    await expect(aviso).toBeVisible({ timeout: 15_000 });
    await aviso.getByRole('button', { name: /Uncanny Dodge \(mitad del daño\)/ }).click();
    await expect(aviso).toHaveCount(0);
  });

  await test.step('el daño que propone ya dice que entra la mitad, y entra la mitad', async () => {
    await jug.locator('.sigue').getByRole('button', { name: /^Tirar daño/ }).click();
    const aplicar = jug.locator('.sigue .apl-btn').first();
    await expect(aplicar).toBeVisible({ timeout: 30_000 });
    await expect(jug.locator('.sigue')).toContainText('su reacción: entra la mitad');
    const n = Number((await aplicar.textContent())!.match(/\d+/)![0]);
    await aplicar.click();
    const propuesta = dm.locator('.sigue', { hasText: `${n} de daño` });
    await expect(propuesta).toContainText('su reacción: entra la mitad');
    await propuesta.getByRole('button', { name: 'Aplicar' }).click();
    await expect(pv()).toContainText(`${100 - Math.floor(n / 2)}/100`);
  });

  await test.step('la capitana le ataca: ella usa la reacción de su defensor y el golpe tiene desventaja', async () => {
    await pv().click();
    await dm.keyboard.press('c');
    await dm.getByRole('button', { name: 'Tirar criaturas' }).click();
    await dm.getByRole('button', { name: 'Empezar', exact: true }).click();
    await pv().click();
    const ataques = dm.getByRole('region', { name: 'Barra de mano' }).getByRole('group', { name: 'Ataques' });
    await expect(ataques).toBeVisible();
    await dm.locator('.mf:not(.fantasma)[data-ficha="ficha-blanca"]').hover();
    await dm.keyboard.press('t');
    await conDados(dm, 18, () => ataques.getByRole('button', { name: /^Shortsword\b/ }).click());
    const aviso = jug.locator('.mesa-ventana');
    await expect(aviso).toBeVisible({ timeout: 30_000 });
    await conDados(jug, 0, () => aviso.getByRole('button', { name: /Defensor: desventaja/ }).click());
    await dm.keyboard.press('r');
    await expect(dm.getByText(/Deflect Attack .*desventaja \(1\)/).last()).toBeVisible({ timeout: 15_000 });
    await expect(jug.locator('.mesa-ventana')).toHaveCount(0);
  });
});
