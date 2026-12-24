// M-6 (docs/archivo/PC1-MESA.md, diseno/Combate.dc.html): apuntar con armas en el tablero, contra el Supabase de
// mentira de este PC (sin nube). Blancanieves (Hoja del Alba y jabalinas) y un lobo a 30 pies. La jugadora marca al
// lobo con T (salen las puntas de la diana); la espada no llega y no se tira; sin objetivo, el clic en el arma pide
// elegirlo en el mapa (Esc lo deja); la jabalina va contra el lobo y, como el lobo no puede reaccionar, «Impacta» o
// «Falla» se confirma solo y sale sobre su ficha. La cobertura y la probabilidad se prueban en domain/apuntar.test.ts.
//   npx playwright test e2e/mesa-objetivos.e2e.ts

import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

interface Copia { estado: { personajes: { id: string; nombre: string }[]; [k: string]: unknown } }

function copiaConLobo(): string {
  const copia = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as Copia;
  const e = copia.estado;
  const pj = e.personajes.find((p) => /Blancanieves/.test(p.nombre))! as unknown as { id: string; habilidades?: unknown[] };
  const blanca = pj.id;
  // Un conjuro de ataque a distancia, para ver que sigue los mismos pasos que un arma
  pj.habilidades = [...(pj.habilidades ?? []), {
    id: 'h-rayo', tipo: 'hechizo', nombre: 'Rayo de prueba', coste: 'Acción', descripcion: 'Ataque de conjuro a distancia.',
    tiradas: [{ tipo: 'ataque', formula: '1d20', bonoConjuros: true }, { tipo: 'dano', formula: '1d10', etiqueta: 'fuego' }], conjuro: { nivel: 0, alcance: '120 pies', objetivos: { tipo: 'enemigo', base: 1 } },
  }];
  e.escenas = [{ id: 'esc-prado', nombre: 'Prado', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc-prado' };
  e.bestiario = [...((e.bestiario as unknown[]) ?? []), { id: 'c-lobo', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', ca: 13, pv: 11, habilidades: [], botin: [], creada: 1, actualizada: 1 }];
  e.instancias = [{ id: 'lobo-1', criaturaId: 'c-lobo', nombre: 'Lobo 1', numero: 1, pvActual: 11, pvMax: 11, condiciones: [], creada: 1 },
    { id: 'lobo-2', criaturaId: 'c-lobo', nombre: 'Lobo 2', numero: 2, pvActual: 90, pvMax: 90, condiciones: ['Paralizado'], creada: 1 }];
  const f = (id: string, actorId: string, x: number, y: number) => ({ id, escenaId: 'esc-prado', actorId, x, y, creada: 1, actualizada: 1 });
  // Cinco casillas entre las dos: 30 pies (las jabalinas llegan a 30 sin desventaja)
  e.fichas = [f('ficha-blanca', blanca, 20, 14), f('ficha-lobo', 'lobo-1', 26, 14), f('ficha-lobo2', 'lobo-2', 19, 14)];
  return JSON.stringify(copia);
}

test('apuntar con armas: diana, alcance, elegir en el mapa e impacto solo', async ({ browser }) => {
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();
  dm.on('dialog', (d) => { void d.accept(); });

  await test.step('el Máster abre la campaña y la jugadora entra con el código', async () => {
    await dm.goto('/');
    const elegir = dm.waitForEvent('filechooser');
    await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-objetivos.json', mimeType: 'application/json', buffer: Buffer.from(copiaConLobo()) });
    await expect(dm).toHaveURL(/party=/);
    const codigo = new URL(dm.url()).searchParams.get('party')!;
    await dm.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
    await dm.reload();
    await jug.goto(`/?party=${codigo}`);
    await jug.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
    await jug.getByRole('dialog').getByRole('button', { name: /Blancanieves/ }).click();
    await expect(jug.getByRole('heading', { name: '¿Quién eres?' })).toBeHidden();
    const u = new URL(jug.url());
    await jug.goto(`${u.pathname}${u.search}#mesa`);
    await expect(jug.locator('.mesa-tv-lienzo')).toHaveAttribute('data-escena', 'esc-prado');
  });

  // «Impacta» sobre la ficha dura 1,4 s: se apuntan todos según salen, que con el PC cargado la espera puede no llegar a verlos
  await jug.evaluate(() => {
    const w = window as unknown as { golpes: string[] };
    w.golpes = [];
    new MutationObserver((ms) => {
      for (const m of ms) for (const n of m.addedNodes) if (n instanceof HTMLElement) {
        for (const g of [n, ...n.querySelectorAll('.mf-golpe')]) if (g.matches('.mf-golpe')) w.golpes.push(`${g.closest('[data-ficha]')?.getAttribute('data-ficha')}: ${g.textContent}`);
      }
    }).observe(document.body, { childList: true, subtree: true });
  });
  const golpes = (id: string) => jug.evaluate((f) => (window as unknown as { golpes: string[] }).golpes.filter((x) => x.startsWith(`${f}: `) && /Impacta|Falla|Crítico|Pifia/.test(x)), id);

  const lobo = jug.locator('.mf:not(.fantasma)[data-ficha="ficha-lobo"]');
  const espada = jug.getByRole('button', { name: 'Tirar ataque con Hoja del Alba Cenicienta' });
  const jabalinas = jug.getByRole('button', { name: 'Tirar ataque con Jabalinas' });

  await test.step('sin objetivo, la ficha del arma lo dice; T sobre el lobo lo marca con la diana', async () => {
    await jabalinas.hover();
    await expect(jug.getByRole('tooltip')).toContainText('Sin objetivo');
    await lobo.hover();
    await jug.keyboard.press('t');
    await expect(lobo).toHaveClass(/\bobjetivo\b/);
    await expect(lobo.locator('.mf-diana')).toBeVisible();
    // La ficha del arma dice ahora contra quién y a cuántos pies (la CA del lobo no la ve: sin probabilidad)
    await jabalinas.hover();
    await expect(jug.getByRole('tooltip')).toContainText('Contra Lobo 1, a 30 pies');
    // La foto del cambio (para #updates): CAPTURA=ruta.png npx playwright test e2e/mesa-objetivos.e2e.ts
    if (process.env.CAPTURA) {
      // Cerca de las dos fichas, para que se vean las puntas de la diana
      const a = (await jug.locator('.mf:not(.fantasma)[data-ficha="ficha-blanca"]').boundingBox())!, b = (await lobo.boundingBox())!;
      await jug.mouse.move((a.x + b.x + b.width) / 2, a.y + a.height / 2);
      for (let i = 0; i < 6; i++) { await jug.mouse.wheel(0, -300); await jug.waitForTimeout(120); }
      await jug.waitForTimeout(500);
      await jabalinas.hover();
      await expect(jug.getByRole('tooltip')).toContainText('Contra Lobo 1, a 30 pies');
      await jug.screenshot({ path: process.env.CAPTURA });
    }
  });

  await test.step('la espada no llega a 30 pies: avisa y no tira', async () => {
    await espada.hover();
    await expect(jug.getByRole('tooltip')).toContainText('llega a 5');
    await espada.click();
    await expect(jug.getByText('Está a 30 pies y Hoja del Alba Cenicienta llega a 5').first()).toBeVisible();
  });

  await test.step('sin objetivo, el clic pide elegirlo en el mapa; Esc lo deja', async () => {
    await jug.locator('.mesa-tv-mapa').hover({ position: { x: 140, y: 40 } }); // a la derecha de la tira de herramientas
    await jug.keyboard.press('t');
    await expect(lobo).not.toHaveClass(/\bobjetivo\b/);
    await jabalinas.click();
    await expect(jug.locator('body')).toHaveClass(/mf-apuntando/);
    await expect(lobo).toHaveClass(/\bapuntable\b/);
    await jug.keyboard.press('Escape');
    await expect(jug.locator('body')).not.toHaveClass(/mf-apuntando/);
  });

  await test.step('la jabalina contra el lobo: lleva su objetivo y el impacto se confirma solo', async () => {
    await jabalinas.click();
    await expect(jug.locator('body')).toHaveClass(/mf-apuntando/);
    await lobo.click();
    await expect(jug.locator('body')).not.toHaveClass(/mf-apuntando/);
    // Queda marcado para los siguientes ataques
    await expect(lobo).toHaveClass(/\bobjetivo\b/);
    // Sobre su ficha: si impacta, si falla, o el crítico o la pifia
    await expect.poll(() => golpes('ficha-lobo').then((x) => x.length), { timeout: 30_000 }).toBe(1);
    // En el registro del Máster, contra quién fue y ya resuelto (sin los botones de «¿Impacta?»)
    await dm.keyboard.press('r');
    const tarjeta = dm.locator('.tj-contra').filter({ hasText: 'Lobo 1' }).last();
    await expect(tarjeta).toContainText('CA 13');
    await expect(dm.getByRole('button', { name: 'Impacta', exact: true })).toHaveCount(0);
  });

  const foto = (n: string) => (process.env.FOTOS ? jug.screenshot({ path: `${process.env.FOTOS}/${n}.png` }) : null);
  const lobo2 = jug.locator('.mf:not(.fantasma)[data-ficha="ficha-lobo2"]');
  await test.step('contra un paralizado a 5 pies: la ficha del arma dice la ventaja y el crítico', async () => {
    await jug.waitForTimeout(2500);
    await lobo2.hover();
    await jug.keyboard.press('t');
    await expect(lobo2).toHaveClass(/\bobjetivo\b/);
    await espada.hover();
    await expect(jug.getByRole('tooltip')).toContainText('Ventaja (Lobo 2: paralizado) · Si impacta, es crítico');
    await foto('arma');
    await espada.click();
    await expect.poll(() => golpes('ficha-lobo2').then((x) => x.length), { timeout: 30_000 }).toBe(1);
    await jug.waitForTimeout(800);
    await foto('paso');
    await expect(dm.locator('.tj-nota').filter({ hasText: 'Lobo 2: paralizado' }).first()).toBeVisible();
    await foto('registro');
  });

  await test.step('un conjuro de ataque sale ya con el objetivo marcado, su distancia y sus pasos encima de la barra', async () => {
    await jug.waitForTimeout(3000);
    await jug.getByRole('button', { name: /Rayo de prueba/ }).first().click();
    const d = jug.getByRole('dialog', { name: 'Rayo de prueba' });
    // La tira encima de la barra, no una ventana: el elegido se ve en su ficha
    await expect(lobo2).toHaveClass(/\belegida\b/);
    await expect(d.locator('.lz-contra')).toContainText('Si impacta, es crítico');
    await foto('conjuro');
    await d.getByRole('button', { name: 'Lanzar', exact: true }).click();
    await expect(jug.locator('.tj-contra')).toHaveCount(0); // el registro no se abre solo
    await expect.poll(() => golpes('ficha-lobo2').then((x) => x.length), { timeout: 30_000 }).toBe(2);
    const acierta = /Impacta|Crítico/.test((await golpes('ficha-lobo2'))[1]);
    if (acierta) await expect(jug.getByRole('button', { name: /Tirar daño crítico/ }).last()).toBeVisible();
    await foto('conjuro-paso');
  });
});
