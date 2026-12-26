// Auditoría visual: biblioteca con muchas fichas de nombre largo (alta rápida con Intro) y el alijo con muchos objetos.
import { abrirActor, captura, cerrarActor, entrar, lanzar, leer } from './arnes';
import { irSeccion, revisar } from './v1-recorrido';
(async () => {
  const ancho = Number(process.argv[2] ?? 1920);
  const browser = await lanzar();
  const a = await abrirActor(browser, 'dm', ancho === 1366 ? { width: 1366, height: 768 } : { width: 1920, height: 1080 });
  const p = a.page;
  await entrar(p, leer<string>('codigo')!); await p.locator('.topbar').waitFor(); await p.waitForTimeout(2000);
  const x = p.getByRole('button', { name: 'Ocultar el registro', exact: true });
  if (await x.isVisible().catch(() => false)) await x.click();
  await irSeccion(p, 'Biblioteca');
  await p.getByRole('button', { name: 'Tabla' }).click().catch(() => {});
  await p.getByRole('button', { name: 'Las dos' }).click().catch(() => {});
  const campo = p.getByPlaceholder(/Nuevo objeto/);
  const ya = await p.getByText(/Amuleto número 1 /).count();
  if (!ya) for (let i = 1; i <= 30; i++) { await campo.fill(`Amuleto número ${i} de la colección de la princesa Jasmine traído desde Agrabah por la alfombra`); await campo.press('Enter'); await p.waitForTimeout(120); }
  await p.waitForTimeout(800);
  await captura(p, `v12-${ancho}-biblioteca-muchas`);
  console.log(JSON.stringify(await revisar(p, 'Biblioteca con 30 fichas largas')));
  const scroll = await p.evaluate(() => { const t = document.querySelector('.bib-tabla, .bib-cuerpo, table')?.closest('[class]') as HTMLElement | null; let e: HTMLElement | null = document.querySelector('table'); while (e && e.scrollHeight <= e.clientHeight + 2) e = e.parentElement; return e ? `${e.className} ${e.scrollHeight}/${e.clientHeight}` : `sin desplazamiento ${t?.className}`; });
  console.log('desplazamiento de la tabla:', scroll);
  const fila = await p.getByText(/Amuleto número 20 /).first().boundingBox();
  if (fila) await p.mouse.move(fila.x + 50, fila.y);
  await p.mouse.wheel(0, 3000); await p.waitForTimeout(500);
  console.log('tras la rueda, se ve la fila 1:', await p.getByText(/Amuleto número 1 de/).first().isVisible(), 'y la de «Waterskin»:', await p.getByText('Waterskin').first().evaluate((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }).catch(() => 'no'));
  await captura(p, `v12-${ancho}-biblioteca-abajo`);
  await p.getByRole('button', { name: 'Estantería' }).click(); await p.waitForTimeout(600);
  await captura(p, `v12-${ancho}-biblioteca-estanteria`);
  console.log(JSON.stringify(await revisar(p, 'Estantería con fichas largas')));
  await p.getByRole('button', { name: 'Tabla' }).click();
  console.log(a.errores);
  await cerrarActor(a); await browser.close();
})();
