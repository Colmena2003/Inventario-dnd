// Auditoría visual: ¿se ve el foco del teclado en «Ir al tablero», la bolsa de monedas y el campo de búsqueda?
import { abrirActor, cerrarActor, DATOS, entrar, lanzar, leer } from './arnes';
import { join } from 'node:path';
(async () => {
  const browser = await lanzar();
  const a = await abrirActor(browser, 'Aurora');
  const p = a.page;
  await entrar(p, leer<string>('codigo')!); await p.locator('.topbar').waitFor(); await p.waitForTimeout(2000);
  const x = p.getByRole('button', { name: 'Ocultar el registro', exact: true });
  if (await x.isVisible().catch(() => false)) await x.click();
  for (const [nombre, antes] of [['viaje', 'Descansos y paso del tiempo'], ['bolsa', /^Opciones de Blancanieves/], ['buscar', /^Party compartida/]] as const) {
    await p.getByRole('button', { name: antes }).first().focus();
    await p.keyboard.press('Tab'); await p.waitForTimeout(250);
    const r = await p.evaluate(() => { const e = document.activeElement as HTMLElement; const b = e.getBoundingClientRect(); const s = getComputedStyle(e); return { cls: e.className, x: b.x, y: b.y, w: b.width, h: b.height, outline: s.outline, sombra: s.boxShadow, borde: s.borderColor }; });
    console.log(nombre, JSON.stringify(r));
    await p.screenshot({ path: join(DATOS, 'capturas', `v10-foco-${nombre}.png`), clip: { x: Math.max(0, r.x - 20), y: Math.max(0, r.y - 20), width: r.w + 40, height: r.h + 40 } });
    await p.locator('body').click({ position: { x: 900, y: 40 } });
    await p.screenshot({ path: join(DATOS, 'capturas', `v10-sinfoco-${nombre}.png`), clip: { x: Math.max(0, r.x - 20), y: Math.max(0, r.y - 20), width: r.w + 40, height: r.h + 40 } });
  }
  await cerrarActor(a); await browser.close();
})();
