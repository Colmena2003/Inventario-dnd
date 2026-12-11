// P1, ventana de respuesta (docs/hoja-de-ruta/ANALISIS-AUTOMATIZACIONES.md, domain/ventanaRespuesta.ts), contra el
// Supabase de mentira de este PC (sin nube). Un oso ataca a Blancanieves, que tiene Esquiva asombrosa: el golpe no se
// aplica en el acto; a la jugadora le sale el aviso encima de la barra, pulsa la reacción (un clic) y el navegador del
// Máster aplica el golpe a la mitad en cuanto ella ha respondido, sin que el Máster toque nada.
//   npx playwright test e2e/mesa-reacciones.e2e.ts
//   CAPTURA=ruta.png npx playwright test e2e/mesa-reacciones.e2e.ts  (la foto del aviso, para #updates)

import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

interface Copia { estado: { personajes: { id: string; nombre: string; habilidades?: unknown[] }[]; [k: string]: unknown } }

function copiaConOso(): string {
  const copia = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as Copia;
  const e = copia.estado;
  const pj = e.personajes.find((p) => /Blancanieves/.test(p.nombre))!;
  // P3: y la dote Suerte, que en la ventana sale como atajo de un clic
  pj.habilidades = [...(pj.habilidades ?? []), { id: 'h-esquiva', nombre: 'Esquiva asombrosa', tipo: 'clase', coste: 'Reacción' }, { id: 'h-suerte', nombre: 'Lucky', tipo: 'dote' }];
  e.escenas = [{ id: 'esc-cueva', nombre: 'Cueva', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc-cueva' };
  const garra = {
    id: 'garra', tipo: 'accion', nombre: 'Garra', gasto: 'accion',
    ataque: { tirada: { alcance: 'cac', clase: 'arma', car: 'fue', competente: true }, alcancePies: 5, objetivos: 1, danos: [{ cantidad: 2, caras: 6, car: 'fue', tipo: 'cortante' }] },
  };
  e.bestiario = [...((e.bestiario as unknown[]) ?? []), {
    id: 'c-oso', nombre: 'Oso', actitud: 'agresiva', tamano: 'Grande', ca: 11, pv: 40, desafio: '2',
    caracteristicas: { fue: 30, des: 10, con: 16, int: 2, sab: 13, car: 7 }, habilidades: [garra], botin: [], creada: 1, actualizada: 1,
  }];
  e.instancias = [{ id: 'oso-1', criaturaId: 'c-oso', nombre: 'Oso 1', numero: 1, pvActual: 40, pvMax: 40, condiciones: [], creada: 1 }];
  const f = (id: string, actorId: string, x: number, y: number) => ({ id, escenaId: 'esc-cueva', actorId, x, y, creada: 1, actualizada: 1 });
  e.fichas = [f('ficha-blanca', pj.id, 20, 14), f('ficha-oso', 'oso-1', 21, 14)];
  return JSON.stringify(copia);
}

test('ventana de respuesta: Esquiva asombrosa antes de que el golpe se aplique', async ({ browser }) => {
  test.slow();
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();
  dm.on('dialog', (d) => { void d.accept(); });

  await test.step('el Máster abre la campaña y la jugadora entra con el código', async () => {
    await dm.goto('/');
    const elegir = dm.waitForEvent('filechooser');
    await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-reacciones.json', mimeType: 'application/json', buffer: Buffer.from(copiaConOso()) });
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
    for (const p of [dm, jug]) await expect(p.locator('.mesa-tv-lienzo')).toHaveAttribute('data-escena', 'esc-cueva');
  });

  await test.step('el oso ataca a Blancanieves: el golpe espera y a ella le sale el aviso', async () => {
    // Las copias no traen el combate (copia.ts): el oso entra solo (C), tira y empieza; le toca a él
    await dm.locator('.mf:not(.fantasma)[data-ficha="ficha-oso"]').click();
    await dm.keyboard.press('c');
    await dm.getByRole('button', { name: 'Tirar criaturas' }).click();
    await dm.getByRole('button', { name: 'Empezar', exact: true }).click();
    // La barra del oso es la misma que la de un personaje: su Garra, en las casillas de las armas
    const ataques = dm.getByRole('region', { name: 'Barra de mano' }).getByRole('group', { name: 'Ataques' });
    await expect(ataques).toBeVisible();
    await dm.locator('.mf:not(.fantasma)[data-ficha="ficha-blanca"]').hover();
    await dm.keyboard.press('t');
    // Dados fijos para este golpe (un 10 en el d20 y 4 en los d6: con +12 impacta seguro, 2d6+10 = 18)
    await dm.evaluate(() => {
      const w = window as unknown as { __dados?: typeof crypto.getRandomValues };
      w.__dados = crypto.getRandomValues.bind(crypto);
      crypto.getRandomValues = (<T extends ArrayBufferView | null>(a: T) => { if (a instanceof Uint32Array) a.fill(9); return a; }) as typeof crypto.getRandomValues;
    });
    await ataques.getByRole('button', { name: /^Garra\b/ }).click();
    await dm.evaluate(() => { const w = window as unknown as { __dados?: typeof crypto.getRandomValues }; if (w.__dados) crypto.getRandomValues = w.__dados; });

    const aviso = jug.locator('.mesa-ventana');
    await expect(aviso).toBeVisible({ timeout: 30_000 });
    await expect(aviso).toContainText('Oso 1 · Garra');
    await expect(aviso).toContainText('22 contra CA');
    await expect(aviso.getByRole('button', { name: /Esquiva asombrosa/ })).toContainText('9 en vez de 18');
    await expect(aviso.getByRole('button', { name: /Suerte \(3\)/ })).toBeVisible();
    // En el registro del Máster, aún sin aplicar
    await dm.keyboard.press('r');
    await expect(dm.locator('.tj-espera').last()).toContainText('Esperando la reacción de Blancanieves');
    if (process.env.CAPTURA) await jug.screenshot({ path: process.env.CAPTURA });
  });

  await test.step('P2: el Máster ajusta el ataque que espera desde el registro (±, número): la nota lo cuenta', async () => {
    const tarjeta = dm.locator('article.lanz').filter({ has: dm.locator('.tj-espera') }).last();
    await tarjeta.getByRole('button', { name: 'Modificar la tirada' }).click();
    const panel = tarjeta.getByRole('dialog', { name: 'Modificar la tirada' });
    await panel.getByRole('textbox', { name: 'De qué' }).fill('Prueba');
    await panel.getByRole('spinbutton', { name: 'Número a sumar' }).fill('-1');
    if (process.env.CAPTURA_AJUSTE) await dm.screenshot({ path: process.env.CAPTURA_AJUSTE });
    await panel.getByRole('button', { name: 'Sumar', exact: true }).click();
    await expect(tarjeta).toContainText('Prueba (DM): −1 · 22 → 21');
    // Con 21 contra CA 19 sigue impactando: el aviso de la jugadora sigue ahí
    await expect(jug.locator('.mesa-ventana')).toBeVisible();
  });

  await test.step('un clic en la reacción: el golpe llega a la mitad, sin que el Máster pulse nada', async () => {
    await jug.locator('.mesa-ventana').getByRole('button', { name: /Esquiva asombrosa/ }).click();
    await expect(jug.locator('.mesa-ventana')).toHaveCount(0);
    await expect(dm.locator('.tj-espera')).toHaveCount(0, { timeout: 10_000 });
    await expect(dm.getByText('Esquiva asombrosa: 9 de daño en vez de 18').last()).toBeVisible();
  });
});
