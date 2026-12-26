// Auditoría visual (2026-12-26): recorre todas las secciones del Cofre como Máster y como jugadora, a 1920×1080 y
// 1366×768, saca captura de cada una y apunta lo que se sale de la pantalla, se corta sin explicación o sale en inglés.
//   AUD_SB=54371 AUD_WEB=5271 AUD_DATOS=<carpeta> npx tsx e2e/auditoria/v1-recorrido.ts [dm|Blancanieves] [1920|1366]

import type { Page } from 'playwright';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { abrirActor, captura, cerrarActor, DATOS, entrar, lanzar, leer } from './arnes';

/** Palabras de interfaz en inglés que no deberían salir en botones, rótulos o avisos propios. */
const INGLES = /\b(Save|Cancel|Close|Delete|Remove|Edit|Loading|Search|Settings|Back|Next|Done|Submit|Confirm|Untitled|Unknown|Error|Undo|Redo|Open|Add|New|Upload|Download|Share|Copy|None|Empty|Yes|No items|Clear)\b/;

export async function revisar(p: Page, donde: string) {
  // Como texto: tsx añade __name a las funciones y en la página no existe
  return p.evaluate(`(${CHEQUEO})(${JSON.stringify({ donde, ingles: INGLES.source })})`) as Promise<{ donde: string; fuera: string[]; cortados: string[]; enIngles: string[] }>;
}

const CHEQUEO = String.raw`({ donde, ingles }) => {
    const re = new RegExp(ingles);
    const W = innerWidth, H = innerHeight;
    const fuera = [], cortados = [], enIngles = [];
    const visible = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05; };
    const desc = (e) => e.tagName.toLowerCase() + '.' + (e.className && typeof e.className === 'string' ? e.className : '').split(' ').slice(0, 2).join('.') + ' «' + (e.textContent ?? '').trim().slice(0, 50) + '»';
    for (const e of document.querySelectorAll('button, a, input, select, [role="dialog"], [role="menu"], .panel')) {
      if (!visible(e)) continue;
      const r = e.getBoundingClientRect();
      // Lo que queda dentro de algo con desplazamiento o recorte se ve desplazando: no está fuera
      let tapado = false;
      for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) {
        const sx = getComputedStyle(x);
        if (/(auto|scroll|hidden|clip)/.test(sx.overflow + sx.overflowX + sx.overflowY)) { tapado = true; break; }
      }
      if (tapado) continue;
      if (r.right > W + 1 || r.bottom > H + 1 || r.left < -1 || r.top < -1) fuera.push(desc(e) + ' [' + [r.left, r.top, r.right, r.bottom].map(Math.round).join(',') + ']');
    }
    for (const e of document.querySelectorAll('button, h1, h2, h3, b, span, label, small, td, th, p')) {
      if (!visible(e) || e.children.length > 3) continue;
      const s = getComputedStyle(e);
      const corta = (s.overflow === 'hidden' || s.overflowX === 'hidden' || s.textOverflow === 'ellipsis');
      if (corta && e.scrollWidth > e.clientWidth + 2 && !e.title && !e.closest('[title]')) cortados.push(desc(e));
    }
    for (const e of document.querySelectorAll('button, label, h1, h2, h3, [role="tab"], [role="menuitem"], input[placeholder], .aviso, [title], [aria-label]')) {
      if (e.closest('.comp-texto, .texto-rasgo, .tr-texto, .bloque-conjuro, .leer-conjuro, [lang="en"]')) continue;
      const t = [e.innerText ?? '', e.getAttribute('placeholder') ?? '', e.getAttribute('title') ?? '', e.getAttribute('aria-label') ?? ''].join(' | ');
      const m = t.match(re);
      if (m && visible(e)) enIngles.push(m[0] + ': ' + desc(e));
    }
    return { donde, fuera: [...new Set(fuera)].slice(0, 15), cortados: [...new Set(cortados)].slice(0, 15), enIngles: [...new Set(enIngles)].slice(0, 15) };
  }`;

export async function irSeccion(p: Page, etiqueta: string) {
  await p.getByRole('button', { name: 'Secciones del cofre' }).click();
  await p.locator('#cajon .cajon-item', { hasText: etiqueta }).first().click();
  await p.waitForTimeout(1200);
}

async function main() {
  const quien = process.argv[2] ?? 'dm';
  const ancho = Number(process.argv[3] ?? 1920);
  const viewport = ancho === 1366 ? { width: 1366, height: 768 } : { width: 1920, height: 1080 };
  const browser = await lanzar();
  const a = await abrirActor(browser, quien, viewport);
  const p = a.page;
  await entrar(p, leer<string>('codigo')!);
  await p.locator('.topbar').waitFor({ timeout: 30_000 });
  await p.waitForTimeout(2500);
  const tag = `${quien}-${ancho}`;
  const informe: unknown[] = [];
  await p.getByRole('button', { name: 'Secciones del cofre' }).click();
  const secciones = (await p.locator('#cajon .cajon-item b').allInnerTexts());
  await captura(p, `v1-${tag}-cajon`);
  await p.keyboard.press('Escape');
  console.log('secciones', secciones.join(', '));
  for (const s of secciones) {
    await irSeccion(p, s);
    await captura(p, `v1-${tag}-${s.replace(/\s+/g, '_')}`);
    informe.push(await revisar(p, s));
  }
  // Ventanas de la barra
  await irSeccion(p, secciones[0]);
  await p.getByRole('button', { name: /^Ajustes/ }).click(); await p.waitForTimeout(400);
  await captura(p, `v1-${tag}-ajustes`); informe.push(await revisar(p, 'Ajustes'));
  for (const sub of ['Configuración de la partida', 'Quién hay en la campaña', 'Cambiar tema']) {
    const b = p.locator('.config-panel button', { hasText: sub }).first();
    if (await b.isVisible().catch(() => false)) {
      await b.click(); await p.waitForTimeout(500);
      await captura(p, `v1-${tag}-ajustes-${sub.replace(/\s+/g, '_')}`); informe.push(await revisar(p, `Ajustes › ${sub}`));
      await p.getByRole('button', { name: 'Volver a Ajustes' }).click();
    }
  }
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  const ajustesAbierto = await p.locator('.config-panel').isVisible().catch(() => false);
  console.log('Ajustes sigue abierto tras Escape:', ajustesAbierto);
  if (ajustesAbierto) await p.getByRole('button', { name: /^Ajustes/ }).click();
  await p.locator('button.sync').click(); await p.waitForTimeout(500);
  await captura(p, `v1-${tag}-party`); informe.push(await revisar(p, 'Invitar (código)'));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.getByRole('button', { name: /Filtros de búsqueda/ }).click(); await p.waitForTimeout(300);
  await captura(p, `v1-${tag}-filtros`); informe.push(await revisar(p, 'Filtros'));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.mouse.click(960 * ancho / 1920, 500 * ancho / 1920);
  await p.keyboard.press('?'); await p.waitForTimeout(400);
  await captura(p, `v1-${tag}-atajos`); informe.push(await revisar(p, 'Atajos (?)'));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.keyboard.press('Control+k'); await p.waitForTimeout(400);
  await p.keyboard.type('sigilo'); await p.waitForTimeout(400);
  await captura(p, `v1-${tag}-buscador`); informe.push(await revisar(p, 'Buscador Ctrl+K'));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.keyboard.press('r'); await p.waitForTimeout(600);
  await captura(p, `v1-${tag}-registro`); informe.push(await revisar(p, 'Registro (R)'));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  console.log('Registro abierto tras Escape:', await p.locator('.panel-chat, aside.chat, .pchat').first().isVisible().catch(() => false));
  writeFileSync(join(DATOS, `v1-${tag}.json`), JSON.stringify(informe, null, 2));
  console.log(JSON.stringify(informe, null, 1).slice(0, 9000));
  console.log('errores consola', a.errores.slice(0, 10));
  await cerrarActor(a);
  await browser.close();
}

if (process.argv[1]?.endsWith('v1-recorrido.ts')) main().catch((e) => { console.error(e); process.exit(1); });
