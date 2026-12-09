// M-6 (docs/hoja-de-ruta/PC1-MESA.md, diseno/Combate.dc.html): apuntar con armas en el tablero, contra el Supabase de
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
  const blanca = e.personajes.find((p) => /Blancanieves/.test(p.nombre))!.id;
  e.escenas = [{ id: 'esc-prado', nombre: 'Prado', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc-prado' };
  e.bestiario = [...((e.bestiario as unknown[]) ?? []), { id: 'c-lobo', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', ca: 13, pv: 11, habilidades: [], botin: [], creada: 1, actualizada: 1 }];
  e.instancias = [{ id: 'lobo-1', criaturaId: 'c-lobo', nombre: 'Lobo 1', numero: 1, pvActual: 11, pvMax: 11, condiciones: [], creada: 1 }];
  const f = (id: string, actorId: string, x: number, y: number) => ({ id, escenaId: 'esc-prado', actorId, x, y, creada: 1, actualizada: 1 });
  // Cinco casillas entre las dos: 30 pies (las jabalinas llegan a 30 sin desventaja)
  e.fichas = [f('ficha-blanca', blanca, 20, 14), f('ficha-lobo', 'lobo-1', 26, 14)];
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
    await jug.locator('.mesa-tv-mapa').hover({ position: { x: 40, y: 40 } });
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
    await expect(lobo.locator('.mf-golpe').filter({ hasText: /Impacta|Falla|Crítico|Pifia/ })).toBeVisible({ timeout: 30_000 });
    // En el registro del Máster, contra quién fue y ya resuelto (sin los botones de «¿Impacta?»)
    await dm.keyboard.press('r');
    const tarjeta = dm.locator('.tj-contra').filter({ hasText: 'Lobo 1' }).last();
    await expect(tarjeta).toContainText('CA 13');
    await expect(dm.getByRole('button', { name: 'Impacta', exact: true })).toHaveCount(0);
  });
});
