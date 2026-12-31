// Auditoría de la ficha (2026-12-31): navegadores que siguen abiertos entre pasos, uno por persona, para ir mirando
// la ficha a ratos como haría una jugadora. Solo contra el Supabase de mentira de este PC.
//   npx tsx e2e/auditoria/f-run.ts abrir <nombre> <puerto-cdp>     (deja el navegador abierto)
//   npx tsx e2e/auditoria/f-run.ts paso <puerto-cdp> <archivo.ts>   (el archivo exporta default async (page) => …)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const DATOS = process.env.AUD_DATOS ?? '/tmp/claude-1000/aud2-ficha/datos';
const [orden, a, b] = process.argv.slice(2);

if (orden === 'abrir') {
  const exe = chromium.executablePath();
  const p = spawn(exe, ['--headless=new', `--remote-debugging-port=${b}`, `--user-data-dir=${join(DATOS, 'perfil-' + a)}`,
    '--window-size=1920,1080', '--lang=es-ES', '--no-first-run', 'about:blank'], { stdio: 'ignore', detached: true });
  p.unref();
  console.log('abierto', a, b, p.pid);
} else if (orden === 'paso') {
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${a}`);
  const ctx = browser.contexts()[0];
  const page = ctx.pages().find((p) => !p.url().startsWith('devtools')) ?? await ctx.newPage();
  await page.setViewportSize({ width: 1920, height: 1080 });
  const errores: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errores.push('pageerror: ' + e.message.slice(0, 200)));
  const mod = await import(pathToFileURL(resolve(b)).href);
  try { await mod.default(page); } catch (e) { console.error('FALLO', (e as Error).message.slice(0, 800)); await page.screenshot({ path: '/tmp/claude-1000/aud2-ficha/capturas/ultimo-fallo.png' }); }
  if (errores.length) console.log('consola:', errores.filter((x) => !x.includes('401')).slice(0, 5));
  await browser.close().catch(() => {});
}
