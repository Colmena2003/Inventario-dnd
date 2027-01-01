// Auditoría 3ª vuelta (ciudad, «Prueba Rapunzel»): abre la web propia (AUD_WEB, otra dirección) con la sesión que cada
// persona ya tiene en la web común (AUD_ORIGEN), para comprobar los arreglos sin volver a entrar ni pedir personajes.
//   AUD_SB=… AUD_WEB=5374 AUD_ORIGEN=http://localhost:5351 AUD_DATOS=… QUIEN=dm,Pocahontas npx tsx e2e/auditoria/r-verificar.ts
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { DATOS, entrar, leer } from './arnes';

(async () => {
  const b = await chromium.launch();
  const codigo = leer<string>('codigo')!;
  for (const n of (process.env.QUIEN ?? 'dm,Pocahontas').split(',')) {
    const s = JSON.parse(readFileSync(join(DATOS, `sesion-${n}.json`), 'utf8'));
    const ls = (s.origins.find((o: { origin: string }) => o.origin === (process.env.AUD_ORIGEN ?? 'http://localhost:5351'))?.localStorage ?? []) as { name: string; value: string }[];
    const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, locale: 'es-ES' });
    await ctx.addInitScript((pares: { name: string; value: string }[]) => { if (!localStorage.getItem('cofre:sesion')) for (const p of pares) localStorage.setItem(p.name, p.value); }, ls);
    const p = await ctx.newPage();
    const errores: string[] = [];
    p.on('pageerror', (e) => errores.push(e.message));
    await entrar(p, codigo);
    await p.waitForTimeout(5000);
    await p.screenshot({ path: join(DATOS, 'capturas', `verif0-${n}.png`) });
    // Bolsas de la vista grupal: la cifra que se ve y el total del aria-label
    const bolsas = await p.locator('button.bmo-boton.oro').evaluateAll((els) => els.map((e) => `${e.getAttribute('aria-label')?.replace('. Abrir', '')} → se ve «${(e as HTMLElement).innerText.trim()}»`));
    console.log(n, bolsas.join(' | '));
    // Investigación: la ficha de un conocido que no le pasaron
    await p.getByRole('button', { name: 'Secciones del cofre' }).click();
    await p.locator('button, a').filter({ hasText: /^\s*Investigación/ }).first().click();
    await p.waitForTimeout(2500);
    const t = await p.locator('main').innerText();
    console.log(n, 'tablero:', /Ya no está en la campaña/.test(t) ? '«Ya no está en la campaña»' : /Algo que no tienes a la vista/.test(t) ? '«Algo que no tienes a la vista»' : /Madre Gothel/.test(t) ? 'Madre Gothel' : '¿?', 'errores', errores.length);
    await p.screenshot({ path: join(DATOS, 'capturas', `verif-${n}.png`) });
    await ctx.close();
  }
  await b.close();
})();
