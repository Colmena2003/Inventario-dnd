// Auditoría visual: la espectadora pulsa los botones de cambiar que ve (bestiario, despensa, ficha) y se apunta qué pasa.
import { abrirActor, captura, cerrarActor, entrar, lanzar, leer } from './arnes';
import { irSeccion } from './v1-recorrido';
(async () => {
  const browser = await lanzar();
  const a = await abrirActor(browser, process.argv[2] ?? 'Rapunzel-1920');
  const p = a.page;
  await entrar(p, leer<string>('codigo')!); await p.locator('.topbar').waitFor(); await p.waitForTimeout(2000);
  const x = p.getByRole('button', { name: 'Ocultar el registro', exact: true });
  if (await x.isVisible().catch(() => false)) await x.click();
  const avisos = async () => (await p.locator('.avisos-flot, [role="alert"], [role="status"], .aviso').allInnerTexts()).join(' | ').replace(/\s+/g, ' ').slice(0, 200);
  await irSeccion(p, 'Bestiario');
  await p.getByRole('button', { name: 'Apuntar criatura' }).click(); await p.waitForTimeout(500);
  const ed = p.locator('[aria-modal="true"]').last();
  console.log('Bestiario: abre editor', await ed.isVisible());
  if (await ed.isVisible()) {
    await ed.locator('input').first().fill('Flit el colibrí');
    await ed.getByRole('button', { name: /Añadir al bestiario|Añadir a mi/ }).click(); await p.waitForTimeout(800);
    console.log('  tras guardar:', await ed.isVisible() ? 'sigue abierto' : 'cerrado', '·', (await ed.locator('.ed-error').allInnerTexts().catch(() => [])).join(' '), '·', await avisos());
    await captura(p, 'v6-espectadora-bestiario-guardar');
    while (await p.locator('[aria-modal="true"]').count()) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); const c = p.getByRole('button', { name: 'Cerrar sin guardar' }); if (await c.isVisible().catch(() => false)) await c.click(); }
  }
  await irSeccion(p, 'Despensa');
  await p.getByRole('button', { name: /Pasa el tiempo/ }).click(); await p.waitForTimeout(600);
  console.log('Despensa › Pasa el tiempo:', await avisos());
  await captura(p, 'v6-espectadora-despensa');
  await p.getByRole('button', { name: /Añadir comida/ }).click(); await p.waitForTimeout(600);
  console.log('Despensa › Añadir comida: ventana', await p.locator('[aria-modal="true"]').count(), await avisos());
  await p.keyboard.press('Escape');
  await irSeccion(p, 'Individual');
  await p.locator('.ficha-scroll input[type="number"], .pv-cant input').first().fill('3').catch(() => {});
  const dano = p.getByRole('button', { name: /^Daño$/i }).first();
  console.log('Ficha › Daño habilitado:', await dano.isEnabled().catch(() => 'no hay'));
  if (await dano.isEnabled().catch(() => false)) { await dano.click(); await p.waitForTimeout(600); console.log('  tras Daño:', await avisos()); }
  await p.getByRole('button', { name: /Descanso corto/i }).first().click().catch(() => {}); await p.waitForTimeout(600);
  console.log('Ficha › Descanso corto: ventana', await p.locator('[aria-modal="true"]').count(), await avisos());
  await captura(p, 'v6-espectadora-descanso');
  console.log(a.errores);
  await cerrarActor(a); await browser.close();
})();
