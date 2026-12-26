// Auditoría del tablero (2026-12-26): piezas comunes de los recorridos de la Mesa con el Máster y las jugadoras de
// «Prueba Pocahontas» (creada por s1-preparar.ts) contra el Supabase de mentira local.

import type { Browser, Page } from 'playwright';
import { abrirActor, captura, entrar, leer, WEB, type Actor } from './arnes';

export const irAMesa = async (p: Page) => { await p.evaluate(() => { location.hash = 'mesa'; }); await p.locator('.mesa-riel, .bm').first().waitFor({ timeout: 30_000 }); await p.waitForTimeout(800); };

export const codigo = () => leer<string>('codigo')!;

/** Abre a cada persona en la Mesa (las jugadoras ya tienen su sesión de s1). */
export async function abrirEnMesa(browser: Browser, nombres: string[], viewport?: { width: number; height: number }) {
  const r: Record<string, Actor> = {};
  for (const n of nombres) {
    const a = await abrirActor(browser, n, viewport);
    a.page.on('dialog', (d) => { void d.accept(); });
    await entrar(a.page, codigo());
    await a.page.waitForTimeout(1500);
    await irAMesa(a.page);
    r[n] = a;
  }
  return r;
}

/** Imagen de mapa generada en el propio navegador (lienzo): salas de colores con números grandes. */
export async function mapaPng(p: Page, titulo: string, color: string, ancho = 2000, alto = 1500): Promise<number[]> {
  return p.evaluate(async ({ titulo, color, ancho, alto }) => {
    const c = new OffscreenCanvas(ancho, alto);
    const g = c.getContext('2d')!;
    g.fillStyle = color; g.fillRect(0, 0, ancho, alto);
    for (let i = 0; i < 12; i++) {
      g.fillStyle = `hsl(${(i * 47) % 360} 40% ${30 + (i % 3) * 10}%)`;
      const x = (i % 4) * (ancho / 4) + 40, y = Math.floor(i / 4) * (alto / 3) + 40;
      g.fillRect(x, y, ancho / 4 - 80, alto / 3 - 80);
      g.fillStyle = '#fff'; g.font = 'bold 90px sans-serif'; g.fillText(String(i + 1), x + 40, y + 120);
    }
    g.fillStyle = '#000'; g.font = 'bold 70px sans-serif'; g.fillText(titulo, 60, alto - 40);
    const b = await c.convertToBlob({ type: 'image/png' });
    return [...new Uint8Array(await b.arrayBuffer())];
  }, { titulo, color, ancho, alto });
}

/** El Máster suelta una imagen sobre el tablero (como arrastrarla desde el explorador). */
export async function soltarMapa(p: Page, nombre: string, bytes: number[]) {
  await p.evaluate(({ nombre, bytes }) => {
    const dt = new DataTransfer();
    dt.items.add(new File([new Uint8Array(bytes)], nombre, { type: 'image/png' }));
    const el = document.querySelector('.mesa-tv-mapa') ?? document.querySelector('.mesa-tv-lienzo')!;
    for (const tipo of ['dragenter', 'dragover', 'drop']) el.dispatchEvent(new DragEvent(tipo, { bubbles: true, cancelable: true, dataTransfer: dt }));
  }, { nombre, bytes });
}

export async function fotos(actores: Record<string, Actor>, prefijo: string) {
  for (const [n, a] of Object.entries(actores)) await captura(a.page, `${prefijo}-${n}`);
}

/** Fichas que esta persona tiene en el DOM: nombre (aria-label) y casilla (left/top en px de mundo ÷ casilla). */
export const fichasVisibles = (p: Page) => p.evaluate(() => {
  const casilla = Number(document.querySelector('.mesa-tv-lienzo')?.getAttribute('data-casilla') ?? 50);
  return [...document.querySelectorAll<HTMLElement>('.mf:not(.fantasma)')].map((e) => {
    const cs = getComputedStyle(e);
    return `${e.getAttribute('aria-label')}@${Math.round(parseFloat(e.style.left || cs.left) / casilla)},${Math.round(parseFloat(e.style.top || cs.top) / casilla)}`;
  });
});

export async function errores(actores: Record<string, Actor>) {
  for (const [n, a] of Object.entries(actores)) {
    const e = a.errores.filter((x) => !/401|youtube|ytimg/i.test(x));
    if (e.length) console.log('ERRORES', n, e.slice(0, 6));
  }
}
