// Auditoría visual: recorrido con el teclado (Tab desde el principio, atajos 1–9, Escape devuelve el foco) y si el foco
// se ve. Captura de cada parada.
import { abrirActor, captura, cerrarActor, entrar, lanzar, leer } from './arnes';
(async () => {
  const ancho = Number(process.argv[2] ?? 1920);
  const browser = await lanzar();
  const a = await abrirActor(browser, 'Aurora', ancho === 1366 ? { width: 1366, height: 768 } : { width: 1920, height: 1080 });
  const p = a.page;
  await entrar(p, leer<string>('codigo')!); await p.locator('.topbar').waitFor(); await p.waitForTimeout(2000);
  const x = p.getByRole('button', { name: 'Ocultar el registro', exact: true });
  if (await x.isVisible().catch(() => false)) await x.click();
  await p.locator('body').click({ position: { x: 5, y: 5 } });
  const paradas: string[] = [];
  for (let i = 0; i < 25; i++) {
    await p.keyboard.press('Tab');
    const d = await p.evaluate(() => {
      const e = document.activeElement as HTMLElement | null;
      if (!e || e === document.body) return 'body';
      const s = getComputedStyle(e);
      const ve = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 || s.boxShadow !== 'none';
      return `${e.tagName.toLowerCase()} «${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 30)}» ${ve ? 'con marca' : 'SIN MARCA VISIBLE'}`;
    });
    paradas.push(d);
    if (i === 3 || i === 12) await captura(p, `v9-${ancho}-tab-${i}`);
  }
  console.log(paradas.map((x, i) => `${i + 1}. ${x}`).join('\n'));
  for (const n of ['2', '5', '9', '1']) { await p.locator('body').click({ position: { x: 5, y: 5 } }); await p.keyboard.press(n); await p.waitForTimeout(500); console.log('tecla', n, '→', await p.locator('.top-seccion').innerText()); }
  await p.getByRole('button', { name: /^Ajustes/ }).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  console.log('Ajustes: tras Escape el foco está en', await p.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName));
  await p.getByRole('button', { name: 'Secciones del cofre' }).focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  console.log('Cajón abierto, foco en', await p.evaluate(() => document.activeElement?.textContent?.trim().slice(0, 30)));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  console.log('Cajón tras Escape: abierto=', await p.locator('#cajon').isVisible().catch(() => false), 'foco en', await p.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName));
  console.log(a.errores);
  await cerrarActor(a); await browser.close();
})();
