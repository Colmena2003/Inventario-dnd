// Auditoría visual (2026-12-26), cuarta pasada: una espectadora («Rapunzel») recorre el Cofre y prueba a tocar; el
// Máster descarga una copia de la campaña y la abre como campaña nueva desde Inicio; el creador se cierra con Escape.
//   AUD_SB=54371 AUD_WEB=5271 AUD_DATOS=<carpeta> npx tsx e2e/auditoria/v5-espectador-copia.ts [1920|1366]

import type { Page } from 'playwright';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { abrirActor, captura, cerrarActor, DATOS, entrar, lanzar, leer, WEB } from './arnes';
void WEB;
import { irSeccion, revisar } from './v1-recorrido';

const hallazgos: string[] = [];
const nota = (s: string) => { hallazgos.push(s); console.log('·', s); };
async function paso(nombre: string, f: () => Promise<void>, p: Page, tag: string) {
  try { await f(); } catch (e) { nota(`FALLO en «${nombre}»: ${(e as Error).message.split('\n')[0]}`); await captura(p, `v5-${tag}-fallo-${nombre.replace(/\W+/g, '_')}`).catch(() => {}); await p.keyboard.press('Escape').catch(() => {}); }
}
async function cerrarRegistro(p: Page) {
  const x = p.getByRole('button', { name: 'Ocultar el registro', exact: true });
  if (await x.isVisible().catch(() => false)) await x.click();
}

async function main() {
  const ancho = Number(process.argv[2] ?? 1920);
  const viewport = ancho === 1366 ? { width: 1366, height: 768 } : { width: 1920, height: 1080 };
  const tag = String(ancho);
  const browser = await lanzar();
  const codigo = leer<string>('codigo')!;

  const e = await abrirActor(browser, `Rapunzel-${tag}`, viewport);
  let p = e.page;
  if (!process.env.SIN_ESPECTADORA) await paso('espectadora', async () => {
    await p.goto(`${WEB}/?party=${codigo}`);
    const entrarBtn = p.getByRole('complementary').getByRole('button', { name: 'Entrar' });
    if (await entrarBtn.waitFor({ timeout: 8000 }).then(() => true, () => false)) await entrarBtn.click();
    // La segunda vez ya entra como espectadora (el navegador lo recuerda)
    if (await p.getByRole('heading', { name: '¿Quién eres?' }).waitFor({ timeout: 10_000 }).then(() => true, () => false)) {
      await captura(p, `v5-${tag}-quien-eres`);
      nota(`¿Quién eres?: ${JSON.stringify(await revisar(p, '¿Quién eres?'))}`);
      const campo = p.getByPlaceholder('Tu nombre (opcional)');
      if (await campo.isVisible().catch(() => false)) await campo.fill('Rapunzel');
      await p.getByRole('button', { name: 'Mirar' }).click();
    }
    await p.locator('.topbar').waitFor(); await p.waitForTimeout(1500);
    await cerrarRegistro(p);
    const botones = async () => (await p.locator('main button:visible, .pantalla button:visible').allInnerTexts()).map((t) => t.trim()).filter(Boolean);
    for (const s of ['Grupal', 'Individual', 'Diario', 'Personajes conocidos', 'Atlas', 'Investigación', 'Bestiario', 'Tiendas', 'Despensa']) {
      await irSeccion(p, s).catch(() => nota(`Espectadora: no tiene la sección ${s}`));
      await captura(p, `v5-${tag}-espectadora-${s.replace(/\s+/g, '_')}`);
      const b = await botones();
      const sospechosos = b.filter((t) => /Añadir|Nuevo|Nueva|Apuntar|Crear|Editar|Borrar|Eliminar|Comer|Descanso|Daño|Curar|Subir/i.test(t));
      if (sospechosos.length) nota(`Espectadora › ${s}: ve botones de cambiar: ${[...new Set(sospechosos)].slice(0, 8).join(' · ')}`);
    }
    // Clic derecho en un objeto
    await irSeccion(p, 'Grupal');
    const obj = p.locator('[data-drop^="pj:"] [draggable], .inv-celda button, .celda-obj').first();
    if (await obj.isVisible().catch(() => false)) {
      await obj.click({ button: 'right' }); await p.waitForTimeout(400);
      const menu = await p.locator('[role="menu"]').allInnerTexts().catch(() => []);
      nota(`Espectadora › clic derecho en un objeto: ${menu.join(' | ').replace(/\n/g, ' · ').slice(0, 200) || 'sin menú'}`);
      await captura(p, `v5-${tag}-espectadora-menu-objeto`);
      await p.keyboard.press('Escape');
    }
    await p.locator('.top-seccion').click();
    await p.keyboard.press('e'); await p.waitForTimeout(500);
    const campoChat = await p.evaluate(() => { const a = document.activeElement as HTMLInputElement | null; return a ? `${a.tagName} disabled=${a.disabled} readonly=${a.readOnly} placeholder=${a.placeholder}` : 'nada'; });
    nota(`Espectadora › tecla E: foco en ${campoChat}`);
    await captura(p, `v5-${tag}-espectadora-registro`);
    await p.keyboard.press('Escape');
  }, p, tag);
  await cerrarActor(e);

  const dm = await abrirActor(browser, 'dm', viewport);
  p = dm.page;
  await paso('copia', async () => {
    await entrar(p, codigo); await p.locator('.topbar').waitFor({ timeout: 30_000 }); await p.waitForTimeout(1500);
    await cerrarRegistro(p);
    await p.getByRole('button', { name: /^Ajustes/ }).click();
    await p.locator('.config-panel button', { hasText: 'Datos de la campaña' }).click();
    await p.waitForTimeout(400);
    await captura(p, `v5-${tag}-datos-campana`);
    nota(`Datos de la campaña: ${JSON.stringify(await revisar(p, 'Datos de la campaña'))}`);
    const [descarga] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /Descargar una copia/ }).click()]);
    const ruta = join(DATOS, `copia-${tag}.json`);
    await descarga.saveAs(ruta);
    const json = JSON.parse(readFileSync(ruta, 'utf8'));
    nota(`Copia descargada: ${descarga.suggestedFilename()} · ${Math.round(readFileSync(ruta).length / 1024)} kB · personajes ${(json.personajes ?? json.estado?.personajes ?? []).length}`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    const abierto = await p.locator('[aria-modal="true"]').count();
    nota(`Datos de la campaña › Escape sin cambios: ${abierto ? 'sigue abierta' : 'se cierra'}`);
    // Abrirla como campaña nueva desde Inicio
    await p.getByRole('button', { name: /^Ajustes/ }).click();
    await p.locator('.config-panel button', { hasText: 'Cambiar de campaña' }).click();
    await p.locator('.camp-carta.nueva').waitFor({ timeout: 20_000 });
    await captura(p, `v5-${tag}-inicio`);
    nota(`Inicio: ${JSON.stringify(await revisar(p, 'Inicio'))}`);
    await p.locator('input[type="file"][accept*="json"]').setInputFiles(ruta);
    await p.waitForTimeout(4000);
    await captura(p, `v5-${tag}-tras-importar`);
    nota(`Tras importar: url ${new URL(p.url()).search ? 'con código' : 'sin código'}; ${(await p.locator('.topbar').isVisible().catch(() => false)) ? 'dentro de la campaña' : 'en Inicio'}; textos: ${(await p.locator('.aviso, [role="alert"], [role="status"]').allInnerTexts()).join(' | ').slice(0, 200)}`);
  }, p, tag);

  await paso('creador-escape', async () => {
    await entrar(p, codigo); await p.locator('.topbar').waitFor({ timeout: 30_000 }); await p.waitForTimeout(1500);
    await cerrarRegistro(p);
    await p.getByRole('button', { name: 'Añadir personaje' }).click(); await p.waitForTimeout(800);
    await captura(p, `v5-${tag}-creador-inicio`);
    nota(`Creador al abrir: ${JSON.stringify(await revisar(p, 'Creador'))}`);
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    nota(`Creador › Escape sin tocar nada: ${(await p.locator('[aria-modal="true"]').count()) ? 'sigue abierto' : 'se cierra'}`);
    await irSeccion(p, 'Compendio');
    await p.getByRole('searchbox').or(p.getByPlaceholder(/Buscar/)).first().fill('Fireball');
    await p.waitForTimeout(1200);
    await captura(p, `v5-${tag}-compendio-fireball`);
    const fila = p.getByText('Fireball', { exact: true }).first();
    await fila.click(); await p.waitForTimeout(800);
    await captura(p, `v5-${tag}-compendio-detalle`);
    nota(`Compendio › Fireball: ${JSON.stringify(await revisar(p, 'Compendio detalle'))}`);
  }, p, tag);

  console.log('\nRESUMEN', ancho, '\n' + hallazgos.join('\n'));
  console.log('errores consola', e.errores.slice(0, 5), dm.errores.slice(0, 5));
  await cerrarActor(dm);
  await browser.close();
}

main().catch((x) => { console.error(x); process.exit(1); });
