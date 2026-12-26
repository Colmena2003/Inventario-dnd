// Auditoría visual: los menús devuelven el foco al botón al cerrarlos con Escape, y el botón de un menú lo cierra al
// pulsarlo otra vez. Como jugadora; tamaño por argumento (1920 o 1366).
import { abrirActor, cerrarActor, entrar, lanzar, leer } from './arnes';
(async () => {
  const ancho = Number(process.argv[2] ?? 1920);
  const browser = await lanzar();
  const a = await abrirActor(browser, 'Ariel', ancho === 1366 ? { width: 1366, height: 768 } : { width: 1920, height: 1080 });
  const p = a.page;
  await entrar(p, leer<string>('codigo')!); await p.locator('.topbar').waitFor(); await p.waitForTimeout(2000);
  const x = p.getByRole('button', { name: 'Ocultar el registro', exact: true });
  if (await x.isVisible().catch(() => false)) await x.click();
  const foco = () => p.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName);
  const res: string[] = [];
  const cajon = p.getByRole('button', { name: 'Secciones del cofre' });
  await cajon.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  await p.keyboard.press('ArrowDown').catch(() => {}); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  res.push(`Cajón › Escape: cerrado=${!(await p.locator('#cajon').isVisible())} foco=${await foco()}`);
  await cajon.click(); await p.waitForTimeout(300); await cajon.click(); await p.waitForTimeout(300);
  res.push(`Cajón › dos clics en ☰: cerrado=${!(await p.locator('#cajon').isVisible())}`);
  const hoguera = p.getByRole('button', { name: 'Descansos y paso del tiempo' });
  await hoguera.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  res.push(`Hoguera › al abrir, foco=${await p.evaluate(() => document.activeElement?.textContent?.trim().slice(0, 25))}`);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  res.push(`Hoguera › Escape: menú cerrado=${!(await p.locator('[role="menu"], .menu').first().isVisible().catch(() => false))} foco=${await foco()}`);
  await hoguera.click(); await p.waitForTimeout(300);
  const abierto1 = await p.getByText('Descanso corto…').isVisible();
  await hoguera.click(); await p.waitForTimeout(300);
  res.push(`Hoguera › clic abre=${abierto1}, otro clic cierra=${!(await p.getByText('Descanso corto…').isVisible())}`);
  await hoguera.click(); await p.waitForTimeout(300);
  await p.mouse.click(900 * ancho / 1920, 500 * ancho / 1920); await p.waitForTimeout(300);
  res.push(`Hoguera › clic fuera cierra=${!(await p.getByText('Descanso corto…').isVisible())}`);
  await hoguera.click(); await p.waitForTimeout(300);
  await p.getByText('Descanso corto…').click(); await p.waitForTimeout(500);
  res.push(`Hoguera › elegir «Descanso corto…» abre la ventana=${(await p.locator('[aria-modal="true"]').count()) > 0}`);
  await p.keyboard.press('Escape');
  console.log(res.join('\n')); console.log(a.errores);
  await cerrarActor(a); await browser.close();
})();
