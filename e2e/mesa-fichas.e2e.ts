// M-2 (docs/archivo/PC1-MESA.md): las fichas en el mapa con dos navegadores, el Máster y una jugadora, contra el
// Supabase de mentira de este PC (sin nube). La escena del grupo lleva cuatro fichas: la de la jugadora, la de otra
// princesa, un lobo a la vista y otro escondido, que a ella no le llega ni por la red. La jugadora mueve la suya (el
// Máster lo ve), no puede coger la de otra y, con el movimiento parado por el Máster, tampoco la suya.
//   npx playwright test e2e/mesa-fichas.e2e.ts

import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const SB = 'http://127.0.0.1:54329';
const LOBO_ESCONDIDO = 'ficha-lobo-escondido';

interface Copia { estado: { personajes: { id: string; nombre: string }[]; [k: string]: unknown } }

function copiaConFichas(muchasCriaturas = false): string {
  const copia = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as Copia;
  const pjs = copia.estado.personajes;
  const blanca = pjs.find((p) => /Blancanieves/.test(p.nombre))!.id;
  const otra = pjs.find((p) => p.id !== blanca)!.id;
  const e = copia.estado;
  e.escenas = [{ id: 'esc-prado', nombre: 'Prado del castillo', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 }];
  (e.escenas as unknown[]).push({ id: 'esc-cueva', nombre: 'Cueva vacía', visible: false, creada: 1, actualizada: 1 });
  e.mesa = { activa: 'esc-prado' };
  e.bestiario = [...((e.bestiario as unknown[]) ?? []), { id: 'c-lobo-mapa', acceso: 'ninguno', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', ca: 13, pv: 11,
    caracteristicas: { fue: 16, des: 14, sab: 12 }, pericias: 'Atletismo +6, Percepción +0', salvaciones: 'Des +0', habilidades: [
    { id: 'h-aullido', tipo: 'accion', nombre: 'Aullido', detalle: 'Su eco atraviesa el bosque.', usosMax: 1 },
    { id: 'h-mordisco', tipo: 'accion', nombre: 'Mordisco preciso', detalle: '+3, 3d6 fuerza', descripcion: 'Muerde a un objetivo.', mecanica: 'tirada', tiradas: [
      { tipo: 'ataque', formula: '1d20+5' }, { tipo: 'dano', formula: '3d6+5', etiqueta: 'veneno' },
    ] },
    { id: 'h-alarido', tipo: 'accion', nombre: 'Alarido', descripcion: 'Su voz resuena.', mecanica: 'salvacion', salvacion: { car: 'des', cd: 14 }, tiradas: [
      { tipo: 'dano', formula: '2d8', etiqueta: 'fuerza' }, { tipo: 'otra', formula: '1d20+7', etiqueta: 'Fuerza enfrentada' },
    ] },
    { id: 'h-olfato', tipo: 'rasgo', nombre: 'OLFATO-RESERVADO' },
  ], botin: [], creada: 1, actualizada: 1 }, ...(muchasCriaturas ? Array.from({ length: 24 }, (_, i) => ({
    id: `c-prueba-lista-${i}`, acceso: 'ninguno', nombre: `Criatura de prueba ${String(i + 1).padStart(2, '0')}`,
    actitud: 'desconocida', tamano: 'Mediano', ca: 10, pv: 1, caracteristicas: { fue: 10, des: 10, sab: 10 },
    habilidades: [], botin: [], creada: 1, actualizada: 1,
  })) : [])];
  e.instancias = [
    { id: 'lobo-1', criaturaId: 'c-lobo-mapa', nombre: 'Lobo 1', notasDm: 'NOTA-PRIVADA-DEL-LOBO', numero: 1, pvActual: 11, pvMax: 11, condiciones: [], creada: 1 },
    { id: 'lobo-2', criaturaId: 'c-lobo-mapa', nombre: 'Lobo 2', oculta: true, numero: 2, pvActual: 11, pvMax: 11, condiciones: [], creada: 1 },
  ];
  const f = (id: string, actorId: string, x: number, y: number, extra = {}) => ({ id, escenaId: 'esc-prado', actorId, x, y, creada: 1, actualizada: 1, ...extra });
  e.fichas = [f('ficha-blanca', blanca, 4, 4), f('ficha-otra', otra, 5, 4), f('ficha-lobo', 'lobo-1', 9, 6), f(LOBO_ESCONDIDO, 'lobo-2', 11, 6, { oculta: true })];
  return JSON.stringify(copia);
}

function espiarRed(page: Page): string[] {
  const textos: string[] = [];
  page.on('response', async (r) => {
    if (!r.url().startsWith(SB)) return;
    try { textos.push(await r.text()); } catch { /* sin cuerpo */ }
  });
  page.on('websocket', (ws) => ws.on('framereceived', (f) => {
    textos.push(typeof f.payload === 'string' ? f.payload : f.payload.toString('utf8'));
  }));
  return textos;
}

/** Arrastra una ficha con el ratón `dx`, `dy` píxeles de pantalla. */
async function arrastrar(p: Page, ficha: Locator, dx: number, dy: number) {
  const c = (await ficha.boundingBox())!;
  const x = c.x + c.width / 2, y = c.y + c.height / 2;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 });
  await p.mouse.move(x + dx, y + dy, { steps: 4 });
  await p.mouse.up();
}

const izquierda = (l: Locator) => l.evaluate((el) => (el as HTMLElement).style.left);
const arriba = (l: Locator) => l.evaluate((el) => (el as HTMLElement).style.top);

async function mostrarHabilidad(dm: Page, jug: Page, token: Locator, criatura: string, habilidad: string, descripcion: string) {
  await token.click({ button: 'right' });
  await dm.getByRole('menuitem', { name: /Abrir su bloque/ }).click();
  const bloque = dm.getByRole('dialog', { name: 'Bloque de la criatura' });
  await expect(bloque.getByText(criatura, { exact: true })).toBeVisible();
  const guardado = dm.waitForRequest(r => r.url().endsWith('/rpc/aplicar_accion') && r.postDataJSON()?.p_accion?.tipo === 'anotar');
  await bloque.getByRole('button', { name: `Enviar ${habilidad} al registro` }).click();
  const { p_cambios } = (await guardado).postDataJSON();
  // Una fila de registro. No se toca la criatura, sus usos, sus récords ni la economía de la instancia.
  expect(p_cambios).toHaveLength(1);
  expect(p_cambios[0]).toMatchObject({ t: 'registro', set: { tipo: 'habilidad', quien: await token.getAttribute('data-actor') } });
  expect(p_cambios[0].set.habilidad).toEqual({ nombre: habilidad, descripcion, mecanica: 'texto' });
  for (const p of [dm, jug]) {
    const registro = p.getByRole('complementary', { name: 'Registro de partida' });
    if (p === jug && !await registro.isVisible()) await p.getByRole('button', { name: 'Abrir el registro de partida' }).click();
    const tarjeta = registro.getByRole('article').filter({ has: p.getByRole('heading', { name: habilidad, exact: true }) });
    await expect(tarjeta).toHaveCount(1);
    await expect(tarjeta.getByText(criatura, { exact: true })).toBeVisible();
    await expect(tarjeta.getByText(descripcion, { exact: true })).toBeVisible();
    await expect(registro.locator('article.tir')).toHaveCount(0);
    await registro.getByRole('button', { name: 'Ocultar el registro', exact: true }).click();
  }
  await bloque.getByRole('button', { name: 'Cerrar' }).click();
}

async function abrirDosSesiones(browser: Browser, muchasCriaturas = false) {
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();
  const red = espiarRed(jug);

  await test.step('el Máster abre la campaña y la jugadora entra con el código', async () => {
    await dm.goto('/');
    const elegir = dm.waitForEvent('filechooser');
    await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-fichas.json', mimeType: 'application/json', buffer: Buffer.from(copiaConFichas(muchasCriaturas)) });
    await expect(dm).toHaveURL(/party=/);
    const codigo = new URL(dm.url()).searchParams.get('party')!;
    await dm.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
    await dm.reload();
    await expect(dm.getByRole('heading', { name: '¿Quién eres?' })).toBeHidden();

    await jug.goto(`/?party=${codigo}`);
    await jug.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
    await jug.getByRole('dialog').getByRole('button', { name: /Blancanieves/ }).click();
    await expect(jug.getByRole('heading', { name: '¿Quién eres?' })).toBeHidden();
    for (const p of [dm, jug]) {
      const u = new URL(p.url());
      await p.goto(`${u.pathname}${u.search}#mesa`);
      await expect(p.locator('.mesa-tv-lienzo')).toHaveAttribute('data-escena', 'esc-prado');
    }
  });

  return { dm, jug, red };
}

test('las fichas: lo escondido no llega, cada jugadora mueve la suya y el Máster para el movimiento', async ({ browser }) => {
  const { dm, jug, red } = await abrirDosSesiones(browser);
  await test.step('el Máster ve las cuatro; la jugadora, tres, y el lobo escondido ni le llega', async () => {
    await expect(dm.locator('[data-ficha]')).toHaveCount(4);
    await expect(jug.locator('[data-ficha]')).toHaveCount(3);
    expect(red.join('\n')).toContain('ficha-lobo');
    expect(red.join('\n')).not.toContain(LOBO_ESCONDIDO);
  });

  await test.step('la jugadora mueve la suya y el Máster lo ve', async () => {
    const antes = await izquierda(dm.locator('[data-ficha="ficha-blanca"]'));
    const suya = jug.locator('[data-ficha="ficha-blanca"]');
    // Al entrar, el mapa se centra en su ficha: se espera a que esté quieto
    let ultima = '';
    await expect.poll(async () => { const c = JSON.stringify(await suya.boundingBox()); const quieta = c === ultima; ultima = c; return quieta; }, { intervals: [400] }).toBe(true);
    const caja = (await suya.boundingBox())!;
    await arrastrar(jug, suya, caja.width * 2, 0);
    await expect.poll(() => izquierda(dm.locator('[data-ficha="ficha-blanca"]'))).not.toBe(antes);
  });

  await test.step('no puede coger la de otra princesa', async () => {
    const otra = jug.locator('[data-ficha="ficha-otra"]');
    const antes = await arriba(otra);
    const caja = (await otra.boundingBox())!;
    await arrastrar(jug, otra, 0, caja.height * 2);
    await jug.waitForTimeout(800);
    expect(await arriba(otra)).toBe(antes);
    expect(await arriba(dm.locator('[data-ficha="ficha-otra"]'))).toBe(antes);
  });

  await test.step('con el movimiento parado por el Máster, tampoco mueve la suya', async () => {
    await dm.getByRole('button', { name: 'Parar el movimiento' }).click();
    await dm.keyboard.press('Escape');
    await expect(jug.locator('.mesa-tv-pausa')).toBeVisible();
    const suya = jug.locator('[data-ficha="ficha-blanca"]');
    const antes = await arriba(suya);
    const caja = (await suya.boundingBox())!;
    await arrastrar(jug, suya, 0, caja.height * 2);
    await jug.waitForTimeout(800);
    expect(await arriba(suya)).toBe(antes);
    expect(await arriba(dm.locator('[data-ficha="ficha-blanca"]'))).toBe(antes);
  });
});

test('el máster muestra una habilidad del token en el registro de ambos navegadores', async ({ browser }) => {
  const { dm, jug, red } = await abrirDosSesiones(browser, true);
  await test.step('enseñar una habilidad guardada con el formato antiguo comparte solo esa tarjeta', async () => {
    await mostrarHabilidad(dm, jug, dm.locator('[data-ficha="ficha-lobo"]'), 'Lobo 1', 'Aullido', 'Su eco atraviesa el bosque.');
    expect(red.join('\n')).not.toContain('OLFATO-RESERVADO');
    expect(red.join('\n')).not.toContain('NOTA-PRIVADA-DEL-LOBO');
  });

  await test.step('crear una habilidad en el bestiario, poner dos fichas y publicar desde la segunda', async () => {
    // El bestiario se abre desde el pie del cajón de criaturas (ya no se repite en «Más del Máster»)
    await dm.getByRole('button', { name: 'Criaturas', exact: true }).click();
    await dm.getByRole('dialog', { name: 'Criaturas' }).getByRole('button', { name: 'Bestiario ›' }).click();
    await dm.getByRole('button', { name: 'Nueva criatura', exact: true }).click();
    // El bestiario del Máster abre el taller de criaturas (ui/criatura/TallerCriatura.tsx)
    const taller = dm.getByRole('dialog', { name: 'Nueva criatura' });
    const cajaTaller = await taller.boundingBox();
    const viewport = dm.viewportSize()!;
    expect(cajaTaller).not.toBeNull();
    expect(cajaTaller!.x).toBeGreaterThanOrEqual(0);
    expect(cajaTaller!.y).toBeGreaterThanOrEqual(0);
    expect(cajaTaller!.x + cajaTaller!.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(cajaTaller!.y + cajaTaller!.height).toBeLessThanOrEqual(viewport.height + 1);
    expect(await taller.locator('.tc-panel').evaluate((el) => getComputedStyle(el).overflowY)).toBe('auto');
    const comprobarPanel = async () => {
      const medidas = await taller.evaluate((el) => {
        const caja = (selector: string) => el.querySelector(selector)!.getBoundingClientRect();
        const [izq, der] = Array.from(el.querySelector('.tc-cuerpo')!.children).map((x) => x.getBoundingClientRect());
        return { cab: caja('.tc-cab'), cuerpo: caja('.tc-cuerpo'), pestanas: caja('.tc-pestanas'), panel: caja('.tc-panel'), izq, der };
      });
      expect(medidas.cab.bottom).toBeLessThanOrEqual(medidas.cuerpo.top + 1);
      expect(medidas.pestanas.bottom).toBeLessThanOrEqual(medidas.panel.top + 1);
      expect(medidas.izq.right).toBeLessThanOrEqual(medidas.der.left + 1);
    };
    await comprobarPanel();
    await dm.setViewportSize({ width: 1280, height: 720 });
    await dm.evaluate(() => new Promise<void>((ok) => requestAnimationFrame(() => ok())));
    const cajaReducida = await taller.boundingBox();
    expect(cajaReducida!.x).toBeGreaterThanOrEqual(0);
    expect(cajaReducida!.y).toBeGreaterThanOrEqual(0);
    expect(cajaReducida!.x + cajaReducida!.width).toBeLessThanOrEqual(1281);
    expect(cajaReducida!.y + cajaReducida!.height).toBeLessThanOrEqual(721);
    await comprobarPanel();
    await dm.setViewportSize(viewport);
    await dm.evaluate(() => new Promise<void>((ok) => requestAnimationFrame(() => ok())));
    await taller.getByPlaceholder('Dragón rojo joven, Capitán bandido…').fill('Mantícora');
    await taller.getByRole('tab', { name: 'Acciones', exact: true }).click();
    await taller.getByRole('tabpanel').getByRole('button', { name: 'Añadir acción', exact: true }).click();
    const accion = taller.getByRole('tabpanel');
    // El nombre sale dos veces (el de la acción y el de la tarjeta que se ve en la mesa): es el mismo
    await accion.getByLabel('Nombre', { exact: true }).first().fill('Rugido de piedra');
    await accion.getByLabel('Descripción', { exact: true }).first().fill('Los muros tiemblan.');
    await taller.getByRole('button', { name: 'Crear criatura' }).click();
    await expect(dm.getByRole('dialog', { name: 'Mantícora' })).toBeVisible();
    await dm.getByRole('dialog', { name: 'Mantícora' }).getByRole('button', { name: 'Cerrar', exact: true }).click();
    // Al cerrar el taller se abre su ficha en el bestiario
    await dm.getByRole('dialog').getByRole('button', { name: 'Cerrar', exact: true }).click();
    await dm.getByRole('button', { name: 'Tablero', exact: true }).click();
    // Las pantallas del Máster van encima del tablero: al volver, el cajón sigue abierto como estaba
    const cajon = dm.getByRole('dialog', { name: 'Criaturas' });
    await expect(cajon).toBeVisible();
    const pestana = dm.locator('.mesa-riel [aria-controls="mesa-cajon-cri"]');
    const viewportOriginal = dm.viewportSize()!;
    const comprobarCajon = async (width: number, height: number) => {
      await dm.setViewportSize({ width, height });
      await dm.evaluate(() => new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))));
      await cajon.evaluate((el) => el.getAnimations().forEach((animacion) => animacion.finish()));
      const { caja, pestana: bordePestana, lista } = await dm.evaluate(() => {
        const cajon = document.querySelector<HTMLElement>('#mesa-cajon-cri')!;
        const pestana = document.querySelector<HTMLElement>('.mesa-riel [aria-controls="mesa-cajon-cri"]')!;
        const lista = cajon.querySelector<HTMLElement>('.mesa-cri-lista')!;
        const rect = (el: HTMLElement) => {
          const { left, top, right, bottom } = el.getBoundingClientRect();
          return { left, top, right, bottom };
        };
        lista.scrollTop = lista.scrollHeight;
        return { caja: rect(cajon), pestana: rect(pestana), lista: {
          overflowY: getComputedStyle(lista).overflowY, scrollHeight: lista.scrollHeight,
          clientHeight: lista.clientHeight, scrollTop: lista.scrollTop,
        } };
      });
      expect(caja.left).toBeGreaterThanOrEqual(-1);
      expect(caja.top).toBeGreaterThanOrEqual(-1);
      expect(caja.right).toBeLessThanOrEqual(width + 1);
      expect(caja.bottom).toBeLessThanOrEqual(height + 1);
      expect(caja.left).toBeGreaterThanOrEqual(bordePestana.right - 1);
      expect(lista.overflowY).toBe('auto');
      expect(lista.scrollHeight).toBeGreaterThan(lista.clientHeight);
      expect(lista.scrollTop).toBeGreaterThan(0);
    };
    await comprobarCajon(1279, 720);
    await comprobarCajon(480, 720);
    await comprobarCajon(360, 640);
    await dm.setViewportSize(viewportOriginal);
    await dm.evaluate(() => new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))));
    await dm.getByRole('button', { name: 'Poner Mantícora en el centro del mapa' }).click();
    const colocar = dm.getByRole('dialog', { name: 'Mantícora al mapa' });
    await colocar.getByRole('button', { name: 'Una más' }).click();
    await colocar.getByRole('button', { name: 'Ponerlas' }).click();
    await expect(cajon.locator('li').filter({ hasText: 'Mantícora' }).getByText('2 en el mapa', { exact: true })).toBeVisible();
    // Llegan con el nombre escondido (encuentro.ts): el Máster ve su nombre real en la ficha y lo revela con el clic derecho
    await expect(jug.locator('[data-ficha][aria-label^="Criatura desconocida 2"]')).toBeVisible();
    await dm.locator('[data-ficha][aria-label^="Mantícora 2"]').click({ button: 'right' });
    await dm.getByRole('menuitem', { name: /Revelar su nombre/ }).click();
    await mostrarHabilidad(dm, jug, dm.locator('[data-ficha][aria-label^="Mantícora 2"]'), 'Mantícora 2', 'Rugido de piedra', 'Los muros tiemblan.');
  });
});

const tiradasDelLobo = [
  { habilidad: 'Mordisco preciso', boton: 'Ataque 1d20+5', dados: ['d20'], modificador: 5, motivo: 'ataque' },
  { habilidad: 'Mordisco preciso', boton: 'Daño 3d6+5 veneno', dados: ['d6', 'd6', 'd6'], modificador: 5, motivo: 'daño veneno' },
  { habilidad: 'Alarido', boton: 'Daño 2d8 fuerza', dados: ['d8', 'd8'], modificador: 0, motivo: 'daño fuerza' },
  { habilidad: 'Alarido', boton: '1d20+7 Fuerza enfrentada', dados: ['d20'], modificador: 7, motivo: 'Fuerza enfrentada' },
];

for (const desde of ['el bloque', 'la tarjeta'] as const) {
  test(`el máster tira por su lobo desde ${desde} y la jugadora ve cada resultado una vez`, async ({ browser }) => {
    test.slow(); // Dos sesiones y cuatro animaciones de dados completas.
    const { dm, jug, red } = await abrirDosSesiones(browser);
    const registro = (p: Page) => p.getByRole('complementary', { name: 'Registro de partida' });
    const tarjeta = (p: Page, nombre: string) => registro(p).getByRole('article').filter({ has: p.getByRole('heading', { name: nombre, exact: true }) });
    const bloque = dm.getByRole('dialog', { name: 'Bloque de la criatura' });
    const abrirBloque = async (id: string) => {
      await dm.locator(`[data-ficha="${id}"]`).click({ button: 'right' });
      await dm.getByRole('menuitem', { name: /Abrir su bloque/ }).click();
    };
    for (const p of [dm, jug]) await p.getByRole('button', { name: 'Abrir el registro de partida' }).click();
    await abrirBloque('ficha-lobo');
    if (desde === 'la tarjeta') {
      for (const habilidad of ['Mordisco preciso', 'Alarido']) {
        await bloque.getByRole('button', { name: `Enviar ${habilidad} al registro` }).click();
        for (const p of [dm, jug]) await expect(tarjeta(p, habilidad)).toHaveCount(1);
        await expect(tarjeta(jug, habilidad).getByRole('button')).toHaveCount(0);
      }
      expect(red.join(' ')).not.toContain('Fuerza enfrentada');
      await bloque.getByRole('button', { name: 'Cerrar' }).click();
      await abrirBloque(LOBO_ESCONDIDO);
      await expect(bloque.getByText('Lobo 2', { exact: true })).toBeVisible();
    }
    for (const p of [dm, jug]) await expect(registro(p).locator('article.tir')).toHaveCount(0);

    for (const [i, caso] of tiradasDelLobo.entries()) {
      await test.step(caso.boton, async () => {
        const origen = desde === 'el bloque' ? bloque : tarjeta(dm, caso.habilidad);
        const guardado = dm.waitForRequest(r => r.url().endsWith('/rpc/aplicar_accion') && r.postDataJSON()?.p_accion?.tipo === 'anotar-tirada');
        await origen.getByRole('button', { name: caso.boton, exact: true }).click();
        const filas = (await guardado).postDataJSON().p_cambios.filter((c: { t: string }) => c.t === 'registro');
        expect(filas).toHaveLength(1);
        const { tirada } = filas[0].set;
        expect(tirada).toMatchObject({ quien: 'lobo-1', nombre: 'Lobo 1', modificador: caso.modificador, motivo: `${caso.habilidad} · ${caso.motivo}` });
        expect(tirada.dados.map((d: { tipo: string }) => d.tipo)).toEqual(caso.dados);
        for (const p of [dm, jug]) {
          const resultados = registro(p).locator('article.tir');
          await expect(resultados).toHaveCount(i + 1);
          await expect(resultados.last().getByText('Lobo 1', { exact: true })).toBeVisible();
        }
      });
    }
    expect(red.join(' ')).not.toContain('NOTA-PRIVADA-DEL-LOBO');
    expect(red.join(' ')).not.toContain('OLFATO-RESERVADO');
  });
}

test('el máster elige un token para sus pruebas y salvaciones desde el registro', async ({ browser }) => {
  test.slow();
  const { dm, jug, red } = await abrirDosSesiones(browser);
  try {
    await dm.locator('[data-ficha="ficha-lobo"]').click();
    for (const p of [dm, jug]) await p.getByRole('button', { name: 'Abrir el registro de partida' }).click();
    const registro = (p: Page) => p.getByRole('complementary', { name: 'Registro de partida' });
    const panel = registro(dm).getByRole('form', { name: 'Tirar por una criatura' });
    const token = panel.getByRole('combobox', { name: 'Tirar por una criatura', exact: true });
    const tipo = panel.getByRole('combobox', { name: 'Tipo de tirada', exact: true });
    const tirar = panel.getByRole('button', { name: 'Tirar', exact: true });
    const resultados = (p: Page) => registro(p).locator('article.tir');
    await expect(registro(jug).getByRole('form', { name: 'Tirar por una criatura' })).toHaveCount(0);
    await expect(token).toHaveValue('ficha-lobo');
    await expect(token.getByRole('option')).toHaveCount(3);
    await expect(tirar).toBeDisabled();

    await panel.getByRole('combobox', { name: 'Habilidad', exact: true }).selectOption({ label: 'Atletismo (+6)' });
    await registro(dm).getByRole('radio', { name: 'Ventaja', exact: true }).click();
    await tirar.click();
    await token.selectOption(LOBO_ESCONDIDO);
    for (const p of [dm, jug]) {
      await expect(resultados(p)).toHaveCount(1, { timeout: 35000 });
      await expect(resultados(p).first()).toContainText('Lobo 1');
      await expect(resultados(p).first()).toContainText('Prueba de Atletismo');
      await expect(resultados(p).first()).toContainText(/1d20\s*\+\s*6/);
      await expect(resultados(p).first()).toContainText('Ventaja');
    }
    await expect(tirar).toBeEnabled();
    await tipo.selectOption('salvacion');
    const salvacion = panel.getByRole('combobox', { name: 'Salvación', exact: true });
    await expect(salvacion.getByRole('option')).toHaveCount(7);
    await salvacion.selectOption({ label: 'Fuerza (+3)' });
    await registro(dm).getByRole('radio', { name: 'Desventaja', exact: true }).click();
    await tirar.click();
    await expect(resultados(dm)).toHaveCount(2, { timeout: 35000 });
    const secreta = resultados(dm).last();
    for (const texto of ['Lobo 2', 'Salvación de Fuerza', 'Desventaja', 'Oculta']) await expect(secreta).toContainText(texto);
    await expect(secreta).toContainText(/1d20\s*\+\s*3/);
    await expect(resultados(jug)).toHaveCount(1);

    await token.selectOption('ficha-lobo');
    await salvacion.selectOption({ label: 'Destreza (+0)' });
    await registro(dm).getByTitle('Tiradas visibles para toda la party').click();
    await registro(dm).getByRole('radio', { name: 'Normal', exact: true }).click();
    await tirar.click();
    await expect(resultados(dm)).toHaveCount(3, { timeout: 35000 });
    await expect(resultados(dm).last()).toContainText('Salvación de Destreza');
    await expect(resultados(dm).last()).toContainText('Oculta');
    await expect(resultados(jug)).toHaveCount(1);

    await registro(dm).getByTitle('Tiradas ocultas: solo las ves tú').click();
    await tipo.selectOption('habilidad');
    await panel.getByRole('combobox', { name: 'Habilidad', exact: true }).selectOption({ label: 'Percepción (+0)' });
    const guardado = dm.waitForRequest(r => r.url().endsWith('/rpc/aplicar_accion') && r.postDataJSON()?.p_accion?.tipo === 'anotar-tirada');
    await tirar.click();
    const cambios = (await guardado).postDataJSON().p_cambios.filter((c: { t: string }) => c.t === 'registro');
    expect(cambios).toHaveLength(1);
    expect(cambios[0].set.tirada).toMatchObject({ quien: 'lobo-1', nombre: 'Lobo 1', modificador: 0 });
    await expect(resultados(dm)).toHaveCount(4);
    await expect(resultados(jug)).toHaveCount(2);
    await expect(resultados(jug).last()).toContainText('Prueba de Percepción');
    const recibido = red.join(' ');
    for (const secreto of ['Lobo 2', 'Cueva vacía', 'Atletismo +6, Percepción +0', 'NOTA-PRIVADA-DEL-LOBO', 'Salvación de Destreza']) expect(recibido).not.toContain(secreto);

    await dm.getByRole('button', { name: 'Escenas', exact: true }).click();
    const escenas = dm.getByRole('dialog', { name: 'Escenas' });
    await escenas.getByRole('button', { name: /^Cueva vacía/ }).click();
    await expect(token).toBeDisabled();
    await expect(token.getByRole('option')).toHaveCount(1);
    await escenas.getByRole('button', { name: /^Prado del castillo/ }).click();
    await expect(token.getByRole('option')).toHaveCount(3);
    await dm.getByRole('button', { name: 'Escenas', exact: true }).click();
    // La barrita de la ficha (con «Quitar del mapa») solo sale con Mayús + clic (d5db042)
    await dm.locator('[data-ficha="ficha-lobo"]').click({ modifiers: ['Shift'] });
    await expect(token).toHaveValue('ficha-lobo');
    await dm.locator('[data-ficha="ficha-lobo"]').click({ button: 'right' });
    await dm.getByRole('menuitem', { name: 'Quitar del mapa' }).click();
    await expect(token.getByRole('option')).toHaveCount(2);
    await expect(token).toHaveValue('');

    await registro(dm).getByRole('button', { name: 'Opciones del registro' }).click();
    await dm.getByRole('menuitem', { name: 'Pedir una tirada a la party' }).click();
    const peticion = dm.getByRole('dialog').filter({ has: dm.getByPlaceholder(/Para qué/) });
    await peticion.getByPlaceholder(/Para qué/).fill('Cruzar el arroyo');
    await peticion.getByRole('button', { name: /^Pedir a / }).click();
    await expect(registro(jug).getByRole('article').filter({ hasText: 'Cruzar el arroyo' })).toHaveCount(1);
  } finally {
    // Si la prueba se pasó de tiempo, el navegador ya está cerrado: que eso no tape el error de verdad
    await Promise.all([dm.context().close(), jug.context().close()]).catch(() => {});
  }
});
