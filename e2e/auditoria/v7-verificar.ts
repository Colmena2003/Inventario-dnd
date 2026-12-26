// Auditoría visual: comprueba en la web los arreglos (editor de criatura que pregunta antes de perder lo escrito,
// espectador sin botones que se le niegan, mensaje del buscador sin personaje), a 1920×1080 o 1366×768.
//   AUD_SB=54371 AUD_WEB=5271 AUD_DATOS=<carpeta> npx tsx e2e/auditoria/v7-verificar.ts [1920|1366]
import type { Page } from 'playwright';
import { abrirActor, captura, cerrarActor, entrar, lanzar, leer } from './arnes';
import { irSeccion } from './v1-recorrido';

const ok: string[] = [];
const comprobar = (que: string, bien: boolean) => { ok.push(`${bien ? 'BIEN' : 'MAL '} ${que}`); };
async function cerrarRegistro(p: Page) {
  const x = p.getByRole('button', { name: 'Ocultar el registro', exact: true });
  if (await x.isVisible().catch(() => false)) await x.click();
}

(async () => {
  const ancho = Number(process.argv[2] ?? 1920);
  const viewport = ancho === 1366 ? { width: 1366, height: 768 } : { width: 1920, height: 1080 };
  const browser = await lanzar();
  const codigo = leer<string>('codigo')!;
  const dm = await abrirActor(browser, 'dm', viewport);
  let p = dm.page;
  await entrar(p, codigo); await p.locator('.topbar').waitFor(); await p.waitForTimeout(1500); await cerrarRegistro(p);
  await irSeccion(p, 'Bestiario');
  const modos: [string, () => Promise<void>][] = [
    ['Escape', () => p.keyboard.press('Escape')],
    ['cruz', () => p.locator('[aria-modal="true"] .ed-cab button[aria-label="Cerrar"]').last().click()],
    ['velo', () => p.locator('.velo').last().click({ position: { x: 5, y: 5 }, force: true })],
  ];
  for (const [modo, cerrar] of modos) {
    await p.getByRole('button', { name: /Apuntar criatura|Apuntar la primera/ }).first().click(); await p.waitForTimeout(300);
    await p.locator('[aria-modal="true"]').last().locator('input').first().fill('Meeko el mapache');
    await cerrar(); await p.waitForTimeout(300);
    const pregunta = await p.getByText('¿Cerrar sin guardar?').isVisible().catch(() => false);
    comprobar(`Editor de criatura › ${modo} con nombre escrito pregunta`, pregunta);
    if (modo === 'Escape' && pregunta) {
      await captura(p, `v7-${ancho}-criatura-pregunta`);
      await p.getByRole('button', { name: 'Seguir editando' }).click(); await p.waitForTimeout(200);
      comprobar('«Seguir editando» conserva lo escrito', await p.locator('input').evaluateAll((l) => l.some((i) => (i as HTMLInputElement).value === 'Meeko el mapache')));
      await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    }
    if (await p.getByText('¿Cerrar sin guardar?').isVisible().catch(() => false)) await p.getByRole('button', { name: 'Cerrar sin guardar' }).click();
    await p.waitForTimeout(200);
    comprobar(`Editor de criatura › tras ${modo} y «Cerrar sin guardar» queda cerrado`, !(await p.locator('[aria-modal="true"]').count()));
  }
  // Sin tocar nada, Escape cierra a la primera
  await p.getByRole('button', { name: /Apuntar criatura|Apuntar la primera/ }).first().click(); await p.waitForTimeout(300);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  comprobar('Editor de criatura › Escape sin tocar nada cierra sin preguntar', !(await p.locator('[aria-modal="true"]').count()));
  // Guardar sigue funcionando
  await p.getByRole('button', { name: /Apuntar criatura|Apuntar la primera/ }).first().click(); await p.waitForTimeout(300);
  await p.locator('[aria-modal="true"]').last().locator('input').first().fill('Percy el perro');
  await p.locator('[aria-modal="true"]').last().getByRole('button', { name: /Añadir al bestiario/ }).click(); await p.waitForTimeout(800);
  comprobar('Editor de criatura › guardar añade la criatura', (await p.getByText('Percy el perro').count()) > 0);
  while (await p.locator('[aria-modal="true"]').count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(200); }
  await p.locator('.top-seccion').click();
  await p.keyboard.press('Control+k'); await p.keyboard.type('sigilo'); await p.waitForTimeout(400);
  const msg = await p.locator('.br-nada').innerText().catch(() => '');
  comprobar(`Buscador del DM con «sigilo» explica por qué no hay tirada («${msg}»)`, /juegas con un personaje/.test(msg));
  await captura(p, `v7-${ancho}-buscador-dm`);
  await p.keyboard.press('Escape');
  await cerrarActor(dm);

  const e = await abrirActor(browser, `Rapunzel-${ancho}`, viewport);
  p = e.page;
  await entrar(p, codigo); await p.locator('.topbar').waitFor({ timeout: 30_000 }).catch(() => {});
  if (await p.getByRole('button', { name: 'Mirar' }).isVisible().catch(() => false)) await p.getByRole('button', { name: 'Mirar' }).click();
  await p.locator('.topbar').waitFor(); await p.waitForTimeout(1500); await cerrarRegistro(p);
  await irSeccion(p, 'Bestiario');
  comprobar('Espectadora › Bestiario sin «Apuntar criatura»', !(await p.getByRole('button', { name: /Apuntar criatura|Apuntar la primera/ }).count()));
  await p.getByText('Percy el perro').first().click(); await p.waitForTimeout(500);
  comprobar('Espectadora › ficha de criatura sin Editar/Encuentro/Abatida', !(await p.locator('[aria-modal="true"]').getByRole('button', { name: /Editar|Encuentro|Abatida|Subir imagen/ }).count()));
  await captura(p, `v7-${ancho}-espectadora-criatura`);
  await p.keyboard.press('Escape');
  await irSeccion(p, 'Despensa');
  comprobar('Espectadora › Despensa sin «Pasa el tiempo» ni «Añadir comida»', !(await p.getByRole('button', { name: /Pasa el tiempo|Añadir comida/ }).count()));
  await captura(p, `v7-${ancho}-espectadora-despensa`);
  await cerrarActor(e);

  const b = await abrirActor(browser, 'Blancanieves', viewport);
  p = b.page;
  await entrar(p, codigo); await p.locator('.topbar').waitFor(); await p.waitForTimeout(1500); await cerrarRegistro(p);
  await irSeccion(p, 'Despensa');
  comprobar('Jugadora › Despensa conserva «Pasa el tiempo» y «Añadir comida»', (await p.getByRole('button', { name: /Pasa el tiempo|Añadir comida/ }).count()) === 2);
  await irSeccion(p, 'Bestiario');
  comprobar('Jugadora › Bestiario conserva «Apuntar criatura»', (await p.getByRole('button', { name: /Apuntar criatura/ }).count()) > 0);
  await p.locator('.top-seccion').click();
  await p.keyboard.press('Control+k'); await p.keyboard.type('sigilo'); await p.waitForTimeout(400);
  comprobar('Jugadora › buscador con «sigilo» ofrece la tirada', (await p.locator('.br-fila', { hasText: 'Sigilo' }).count()) > 0);
  await p.keyboard.press('Escape');
  await cerrarActor(b);
  console.log(ok.join('\n'));
  console.log('errores consola', dm.errores, e.errores, b.errores);
  await browser.close();
})();
