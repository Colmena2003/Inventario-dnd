// Auditoría visual: la celda de nombre de la biblioteca enseña el nombre entero al pasar el ratón (Máster y jugadora).
import { abrirActor, captura, cerrarActor, entrar, lanzar, leer } from './arnes';
import { irSeccion } from './v1-recorrido';
(async () => {
  const browser = await lanzar();
  for (const quien of ['dm', 'Bella']) {
    const a = await abrirActor(browser, quien, { width: 1366, height: 768 });
    const p = a.page;
    await entrar(p, leer<string>('codigo')!); await p.locator('.topbar').waitFor(); await p.waitForTimeout(1500);
    const x = p.getByRole('button', { name: 'Ocultar el registro', exact: true });
    if (await x.isVisible().catch(() => false)) await x.click();
    await irSeccion(p, 'Biblioteca');
    await p.getByRole('button', { name: 'Tabla' }).click().catch(() => {});
    const b = p.locator('.bib-nombre-celda').filter({ hasText: /Amuleto número 7 |Espada larga de la Princesa/ }).first();
    console.log(quien, '→', JSON.stringify(await b.getAttribute('title').catch(() => 'no hay fila')));
    await b.hover().catch(() => {}); await p.waitForTimeout(1200);
    await captura(p, `v13-${quien}-titulo-biblioteca`);
    await cerrarActor(a);
  }
  await browser.close();
})();
