// Medición comparable: Máster + 1, 3 o 5 jugadoras con la misma campaña, mapa y guion; y dos partidas a la vez.
//   AUD_DATOS=<carpeta> npx tsx e2e/auditoria/medir.ts 1|3|5|dos [etiqueta]
// Cada persona en su propio contexto de navegador (caché fría al entrar). Todo contra el servidor local.

import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
import type { Browser, Page } from 'playwright';
import { abrirActor, DATOS, lanzar, memoria, WEB, type Actor } from './arnes';
import { MAPA, NOMBRES } from './copia';

const copia = (nombre: string) => execFileSync('npx', ['tsx', 'e2e/auditoria/copia.ts', '--medir', nombre], { encoding: 'utf8', maxBuffer: 64 << 20 });

let mapaPng: Buffer;
async function mapa() {
  if (!mapaPng) {
    const { ancho, alto } = MAPA;
    const crudo = Buffer.alloc(ancho * alto * 3);
    for (let i = 0; i < crudo.length; i++) crudo[i] = (Math.sin(i * 0.0007) * 60 + 90 + ((i * 2654435761) >>> 27)) & 255;
    mapaPng = await sharp(crudo, { raw: { width: ancho, height: alto, channels: 3 } }).jpeg({ quality: 80 }).toBuffer();
  }
  return mapaPng;
}

const mediana = (xs: number[]) => { const v = xs.filter((x) => x >= 0).sort((a, b) => a - b); return v.length ? v[Math.floor((v.length - 1) / 2)] : -1; };
const rango = (xs: number[]) => { const v = xs.filter((x) => x >= 0); return v.length ? `${Math.min(...v)}–${Math.max(...v)}` : 'n/d'; };

const ficha = (p: Page, id: string) => p.locator(`.mf:not(.fantasma)[data-ficha="${id}"]`).first();
const izq = (p: Page, id: string) => ficha(p, id).evaluate((el) => (el as HTMLElement).style.left).catch(() => '');

/** Espera en la página a que la ficha cambie de sitio y devuelve los ms desde t0 (reloj de Node). */
async function verCambio(p: Page, id: string, antes: string, t0: number, max = 15_000) {
  try {
    await p.waitForFunction(([id, antes]) => {
      const el = document.querySelector(`.mf:not(.fantasma)[data-ficha="${id}"]`) as HTMLElement | null;
      return !!el && el.style.left !== antes;
    }, [id, antes] as const, { timeout: max, polling: 16 });
    return Math.round(performance.now() - t0);
  } catch { return -1; }
}

async function arrastrar(p: Page, id: string, dx: number) {
  const f = ficha(p, id);
  const c = (await f.boundingBox())!;
  const x = c.x + c.width / 2, y = c.y + c.height / 2;
  await p.mouse.move(x, y); await p.mouse.down();
  await p.mouse.move(x + dx * c.width * 0.5, y, { steps: 4 });
  await p.mouse.move(x + dx * c.width, y, { steps: 4 });
  await p.mouse.up();
}

async function llevarGrupo(dm: Page, nombre: string) {
  const cajon = dm.getByRole('dialog', { name: 'Escenas' });
  if (!await cajon.isVisible()) await dm.getByRole('button', { name: 'Escenas', exact: true }).click();
  await cajon.getByRole('button', { name: `Opciones de ${nombre}` }).click();
  const item = dm.getByRole('menu', { name: `Opciones de ${nombre}` }).getByRole('menuitem', { name: 'Llevar al grupo aquí' });
  await item.waitFor();
  const t = performance.now();
  await item.click();
  return t;
}

const enEscena = (p: Page, esc: string, t0: number) => p.locator(`.mesa-tv-lienzo[data-escena="${esc}"]`).waitFor({ timeout: 30_000 }).then(() => Math.round(performance.now() - t0), () => -1);

interface Resultado { [k: string]: unknown }

export async function partida(browser: Browser, n: number, nombre: string, tag: string): Promise<Resultado> {
  const r: Resultado = { jugadoras: n, campana: nombre };
  const actores: Actor[] = [];
  const nuevo = async (quien: string) => {
    const a = await abrirActor(browser, `${tag}-${quien}`);
    await a.ctx.route('http://mapas.test/**', async (rt) => rt.fulfill({ contentType: 'image/jpeg', headers: { 'access-control-allow-origin': '*' }, body: await mapa() }));
    a.page.on('dialog', (d) => { void d.accept(); });
    // La presentación (3,2 s, una vez por pestaña) es a propósito: se mide sin ella
    await a.ctx.addInitScript(() => { try { sessionStorage.setItem('cofre:intro-vista', '1'); } catch { /* nada */ } });
    await a.ctx.addInitScript(() => { const w = window as unknown as { largas: number[] }; w.largas = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) w.largas.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: true }); } catch { /* nada */ } });
    if (process.env.AUD_RITMO) await a.ctx.addInitScript((r) => { try { localStorage.setItem('cofre:dados-ritmo', r); } catch { /* nada */ } }, process.env.AUD_RITMO);
    actores.push(a); return a;
  };
  const dm = await nuevo('dm');
  // Primera carga (caché fría) y repetición con caché
  let t = performance.now();
  await dm.page.goto(WEB + '/'); await dm.page.locator('.camp-carta.nueva').waitFor();
  r.cargaFriaMs = Math.round(performance.now() - t);
  r.cargaFriaKB = Math.round(dm.bytes.total / 1024);
  const b0 = dm.bytes.total;
  t = performance.now();
  await dm.page.reload(); await dm.page.locator('.camp-carta.nueva').waitFor();
  r.cargaCacheMs = Math.round(performance.now() - t);
  r.cargaCacheKB = Math.round((dm.bytes.total - b0) / 1024);

  const elegir = dm.page.waitForEvent('filechooser');
  await dm.page.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
  t = performance.now();
  await (await elegir).setFiles({ name: 'medir.json', mimeType: 'application/json', buffer: Buffer.from(copia(nombre)) });
  try { await dm.page.waitForURL(/party=/, { timeout: 60_000 }); } catch (e) {
    await dm.page.screenshot({ path: join(DATOS, `fallo-copia-${tag}.png`) }); console.log(dm.errores, (await dm.page.locator('body').innerText()).slice(0, 600)); throw e; }
  r.abrirCopiaMs = Math.round(performance.now() - t);
  const codigo = new URL(dm.page.url()).searchParams.get('party')!;
  await dm.page.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();

  const jugs: Actor[] = [];
  const entrar: number[] = [];
  await Promise.all(NOMBRES.slice(0, n).map(async (nom) => {
    const a = await nuevo(nom); jugs.push(a);
    const t1 = performance.now();
    await a.page.goto(`${WEB}/?party=${codigo}`);
    await a.page.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
    await a.page.getByRole('dialog').getByRole('button', { name: new RegExp(nom) }).click();
    await a.page.getByRole('heading', { name: '¿Quién eres?' }).waitFor({ state: 'hidden' });
    entrar.push(Math.round(performance.now() - t1));
  }));
  jugs.sort((a, b) => a.nombre.localeCompare(b.nombre));
  r.entrarMs = `${mediana(entrar)} (${rango(entrar)})`;

  // Todos a la Mesa
  const mesa: number[] = [];
  await Promise.all(actores.map(async (a) => {
    const t1 = performance.now();
    const u = new URL(a.page.url());
    await a.page.goto(`${u.pathname}${u.search}#mesa`.replace(/^/, WEB));
    await ficha(a.page, 'f-claro-0').waitFor({ timeout: 60_000 });
    mesa.push(Math.round(performance.now() - t1));
  }));
  r.abrirMesaMs = `${mediana(mesa)} (${rango(mesa)})`;
  await dm.page.waitForTimeout(1500);

  // A) Conectados, solo mueve el Máster: 5 repeticiones
  const local: number[] = [], remoto: number[] = [];
  for (let i = 0; i < 5; i++) {
    const antes = await izq(dm.page, 'f-claro-0');
    const antesJ = await Promise.all(jugs.map((j) => izq(j.page, 'f-claro-0')));
    const t0 = performance.now();
    const esperas = [verCambio(dm.page, 'f-claro-0', antes, t0), ...jugs.map((j, k) => verCambio(j.page, 'f-claro-0', antesJ[k], t0))];
    await arrastrar(dm.page, 'f-claro-0', i % 2 ? -1 : 1);
    const [l, ...rs] = await Promise.all(esperas);
    local.push(l); remoto.push(...rs);
    await dm.page.waitForTimeout(400);
  }
  r.movDmLocalMs = `${mediana(local)} (${rango(local)})`;
  r.movDmRemotoMs = n ? `${mediana(remoto)} (${rango(remoto)}, n=${remoto.length})` : '—';

  // B) Jugando a la vez: cada jugadora mueve su ficha mientras el Máster cambia la niebla y el mapa
  const locB: number[] = [], remB: number[] = [], esc: number[] = [], escDm: number[] = [];
  for (let ronda = 0; ronda < 3; ronda++) {
    const ids = jugs.map((j) => `f-claro-${NOMBRES.indexOf(j.nombre.split("-").pop()!)}`);
    const antesDm = await Promise.all(ids.map((id) => izq(dm.page, id)));
    const antesYo = await Promise.all(jugs.map((j, k) => izq(j.page, ids[k])));
    const t0 = performance.now();
    const esperas = [
      ...jugs.map((j, k) => verCambio(j.page, ids[k], antesYo[k], t0).then((x) => locB.push(x))),
      ...ids.map((id, k) => verCambio(dm.page, id, antesDm[k], t0).then((x) => remB.push(x))),
    ];
    const pinceles = (async () => {
      await dm.page.getByRole('button', { name: 'Pinceles del Máster' }).click().catch(() => {});
      await dm.page.getByRole('button', { name: 'Niebla', exact: true }).click().catch(() => {});
      await dm.page.getByRole('button', { name: 'Tapar todo', exact: true }).click().catch(() => {});
      await dm.page.getByRole('alertdialog').getByRole('button', { name: 'Tapar todo', exact: true }).click({ timeout: 3000 }).catch(() => {});
      await dm.page.keyboard.press('Escape');
    })();
    await Promise.all([...jugs.map((j, k) => arrastrar(j.page, ids[k], ronda % 2 ? -1 : 1).catch(() => {})), pinceles]);
    await Promise.all(esperas);
    // El Máster cambia el mapa a la Mazmorra y vuelve
    await Promise.all(jugs.map((j) => j.page.evaluate(() => { (window as unknown as { largas: number[] }).largas = []; })));
    const t2 = await llevarGrupo(dm.page, 'Mazmorra');
    const [yo, ...ellas] = await Promise.all([enEscena(dm.page, 'esc-mazmorra', t2), ...jugs.map((j) => enEscena(j.page, 'esc-mazmorra', t2))]);
    escDm.push(yo); esc.push(...ellas);
    if (process.env.AUD_DEPURAR) {
      const d0 = Date.now() - Math.round(performance.now() - t2);
      console.log('cambio de mapa: Máster', yo, 'ms; jugadoras', ellas.join(','), '; primer aviso por tiempo real (ms):', jugs.map((j) => { const f = j.ws.find((x) => x.t >= d0); return f ? f.t - d0 : -1; }).join(','));
      await dm.page.waitForTimeout(1500);
      console.log('    tareas largas (ms) por jugadora:', (await Promise.all(jugs.map((j) => j.page.evaluate(() => (window as unknown as { largas: number[] }).largas.slice(0, 6).join('+'))))).join(' | '));
      for (const j of jugs.slice(0, 1)) console.log('   ', j.nombre, j.rpc.filter((x) => x.t >= d0 && x.t < d0 + 6000).map((x) => `${x.fn}@+${x.t - d0}(${x.ms}ms)`).join(' '));
    }
    await dm.page.waitForTimeout(800);
    await llevarGrupo(dm.page, 'Claro');
    await Promise.all(jugs.map((j) => enEscena(j.page, 'esc-claro', performance.now())));
    await dm.page.waitForTimeout(600);
  }
  r.movJugLocalMs = n ? `${mediana(locB)} (${rango(locB)}, n=${locB.length})` : '—';
  r.movJugEnDmMs = n ? `${mediana(remB)} (${rango(remB)}, n=${remB.length})` : '—';
  r.cambioMapaDmMs = `${mediana(escDm)} (${rango(escDm)})`;
  r.cambioMapaMs = n ? `${mediana(esc)} (${rango(esc)}, n=${esc.length})` : '—';

  // C) Tirada desde el registro: cuánto tarda en verla el Máster
  if (n) {
    const tir: number[] = [];
    for (const j of jugs) {
      const b = j.page.getByRole('button', { name: 'Abrir el registro de partida' });
      if (await b.isVisible().catch(() => false)) await b.click();
      const reg = j.page.getByRole('complementary', { name: 'Registro de partida' });
      const rDm = dm.page.getByRole('complementary', { name: 'Registro de partida' });
      const bd = dm.page.getByRole('button', { name: 'Abrir el registro de partida' });
      if (await bd.isVisible().catch(() => false)) await bd.click();
      const nombreJ = j.nombre.split('-').pop()!;
      const cuantas = await rDm.getByRole('article').filter({ hasText: nombreJ }).filter({ hasText: 'Percepción' }).count();
      try {
        await reg.getByRole('combobox', { name: 'Prueba de habilidad' }).selectOption({ index: 12 });
        const t0 = performance.now(); const d0 = Date.now(); const k = j.rpc.length;
        await reg.getByRole('button', { name: 'Tirar', exact: true }).click();
        const tClic = Math.round(performance.now() - t0);
        await rDm.getByRole('article').filter({ hasText: nombreJ }).nth(cuantas).waitFor({ timeout: 20_000 });
        tir.push(Math.round(performance.now() - t0));
        if (process.env.AUD_DEPURAR) console.log(nombreJ, tir.at(-1), 'ms; clic', tClic, '; rpc de ella:', j.rpc.slice(k).map((x) => `${x.fn}@+${x.t - d0}(${x.ms}ms,${x.estado})`).join(' '));
      } catch { tir.push(-1); }
    }
    r.tiradaEnDmMs = `${mediana(tir)} (${rango(tir)}, n=${tir.length})`;
  }

  // D) Recarga de una jugadora (reconexión) y memoria
  if (n) {
    const j = jugs[0];
    const t0 = performance.now();
    await j.page.reload();
    // Su propia ficha: las de las demás pueden estar bajo la niebla que tapó el Máster
    await ficha(j.page, `f-claro-${NOMBRES.indexOf(j.nombre.split('-').pop()!)}`).waitFor({ timeout: 60_000 });
    r.reconectarMs = Math.round(performance.now() - t0);
  }
  r.memoriaDmMB = Math.round((await memoria(dm.page)) / 1e6);
  r.erroresConsola = actores.reduce((s, a) => s + a.errores.length, 0);
  r.ejemplosErrores = [...new Set(actores.flatMap((a) => a.errores))].slice(0, 5);
  r.peticionesFallidas = actores.flatMap((a) => a.bytes.fallidas).slice(0, 5);
  r.kbDm = Math.round(dm.bytes.total / 1024);
  r.kbJugadoraMedia = n ? Math.round(jugs.reduce((s, j) => s + j.bytes.total, 0) / n / 1024) : 0;
  for (const a of actores) await a.ctx.close();
  return r;
}

async function main() {
  const modo = process.argv[2] ?? '1';
  const etiqueta = process.argv[3] ?? 'antes';
  const browser = await lanzar();
  let res: Resultado[];
  if (modo === 'dos') {
    res = await Promise.all([partida(browser, 5, 'Prueba Mulán', `${etiqueta}-dosA`), partida(browser, 3, 'Prueba Moana', `${etiqueta}-dosB`)]);
  } else {
    const n = Number(modo);
    res = [await partida(browser, n, `Prueba Rapunzel ${n}`, `${etiqueta}-n${n}`)];
  }
  await browser.close();
  console.log(JSON.stringify(res, null, 1));
  writeFileSync(join(DATOS, `rend-${etiqueta}-${modo}-${Date.now()}.json`), JSON.stringify(res, null, 1));
}

main().catch((e) => { console.error(e); process.exit(1); });
