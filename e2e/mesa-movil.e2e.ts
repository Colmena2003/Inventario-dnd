// La Mesa en tableta y móvil: lo que se abre cabe en la pantalla y se ve. Cada caso es una ventana que se salía, se
// quedaba recortada o no llegaba a verse.
//   npx playwright test e2e/mesa-movil.e2e.ts

import { expect, test, type Locator, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

// Un botón tapado falla en segundos y diciendo cuál es, en vez de agotar el tiempo de la prueba
test.use({ actionTimeout: 10_000 });

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';

function copia(): string {
  const c = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as { estado: Record<string, unknown> & { personajes: Record<string, unknown>[] } };
  const e = c.estado, pj = e.personajes[0];
  e.escenas = [{ id: 'esc-prado', nombre: 'Prado del castillo', visible: true, cuadricula: { px: 70 }, creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc-prado' };
  e.fichas = [{ id: 'ficha-1', escenaId: 'esc-prado', actorId: pj.id, x: 6, y: 4, creada: 1, actualizada: 1 }];
  e.bestiario = [{ id: 'cr-troll', libro: 'dm', nombre: 'Trol del puente', actitud: 'agresiva', tamano: 'Grande', ca: 15, pv: 84, desafio: '5', habilidades: [], botin: [], creada: 1, actualizada: 1 }];
  return JSON.stringify(c);
}

async function entrar(page: Page) {
  await page.goto('/');
  const elegir = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
  await (await elegir).setFiles({ name: 'movil.json', mimeType: 'application/json', buffer: Buffer.from(copia()) });
  await expect(page).toHaveURL(/party=/);
  await page.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
  const u = new URL(page.url());
  await page.goto(`${u.pathname}${u.search}#mesa`);
  await page.reload();
  await expect(page.locator('[data-ficha="ficha-1"]')).toBeVisible();
}

/** Entera dentro de la pantalla y sin nada por encima (tampoco recortada por el cajón que la abre). */
async function seVeEntera(l: Locator) {
  await expect(l).toBeVisible();
  await expect.poll(() => l.evaluate((el) => {
    const r = el.getBoundingClientRect(), M = 1;
    if (r.left < -M || r.top < -M || r.right > innerWidth + M || r.bottom > innerHeight + M) return `se sale: ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`;
    const tapada = [.1, .5, .8].some((k) => !el.contains(document.elementFromPoint(r.left + r.width * k, r.top + Math.min(24, r.height / 2))));
    return tapada ? 'tapada o recortada' : 'entera';
  })).toBe('entera');
}

for (const [nombre, width, height] of [['tableta', 1180, 820], ['tableta en vertical', 820, 1180], ['móvil', 390, 820], ['móvil apaisado', 844, 390]] as const) {
  test(`en ${nombre}, lo que se abre en la Mesa cabe y se ve`, async ({ page }) => {
    await entrar(page);
    await page.setViewportSize({ width, height });

    // Lo que abre la tira de la izquierda, que se desplaza por dentro: nada queda recortado
    const riel = page.locator('.mesa-riel');
    // Fuera de la tira por encargo de la dueña (2026-12-25): siguen en el cofre, en Ajustes o con su tecla
    for (const fuera of [/^Diario$/, /^Atajos de teclado$/, /^(Deshacer|Rehacer)/, /^Party compartida/]) {
      await expect(riel.getByRole('button', { name: fuera })).toHaveCount(0);
    }
    await expect(riel.locator('.marca-reloj')).toHaveCount(0);
    // La música salía recortada dentro de la tira en tableta y móvil
    await riel.getByRole('button', { name: 'Música de la mesa' }).click();
    await seVeEntera(page.locator('.mus-pop'));
    await page.keyboard.press('Escape');
    await riel.locator('.ajustes button').first().click();
    await seVeEntera(page.locator('.config-panel'));
    await page.keyboard.press('Escape');
    await riel.getByRole('button', { name: 'Vista del mapa', exact: true }).click();
    await seVeEntera(page.getByRole('menu', { name: 'Vista del mapa' }));
    await page.keyboard.press('Escape');
    await riel.getByRole('button', { name: 'Más del Máster' }).click();
    await seVeEntera(page.locator('.mesa-riel-menu'));
    await page.keyboard.press('Escape');
    for (const h of ['Niebla', 'Muros y luces', 'Figuras']) {
      await riel.getByRole('button', { name: 'Pinceles del Máster' }).click();
      await seVeEntera(riel.locator('.mesa-pinceles'));
      await riel.getByRole('button', { name: h, exact: true }).click();
      await seVeEntera(riel.locator('.mn-paleta'));
    }
    await page.reload();
    await riel.getByRole('button', { name: 'Botín y tiendas', exact: true }).click();
    await seVeEntera(page.getByRole('dialog', { name: 'Botín y tiendas' }));
    await page.reload();

    // Una pantalla del Máster: su barra de arriba cabe, y las tablas llegan hasta el último personaje
    await riel.getByRole('button', { name: 'Más del Máster' }).click();
    await page.locator('.mesa-riel-menu').getByRole('menuitem', { name: /^Fichas/ }).or(page.locator('.mesa-riel-menu').getByRole('button', { name: /^Fichas/ })).first().click();
    await seVeEntera(page.locator('.mesa-top').getByRole('button', { name: 'Volver al tablero' }));
    await seVeEntera(page.locator('.mesa-top .rbtn').last());
    await page.getByRole('button', { name: /Quién tira/ }).click();
    await page.locator('.est-tabla').first().locator('tbody tr').first().locator('td').last().scrollIntoViewIfNeeded();
    await seVeEntera(page.locator('.est-tabla').first().locator('tbody tr').first().locator('td').last());
    await page.reload();

    // La ficha de una criatura: la imagen, de ancho fijo, no dejaba sitio a los datos
    await riel.getByRole('button', { name: 'Más del Máster' }).click();
    await page.locator('.mesa-riel-menu button').first().click();
    await page.locator('.mesa-herr').getByRole('button', { name: 'Bestiario' }).click();
    await page.getByRole('button', { name: /Trol del puente/ }).click();
    const criatura = page.locator('.dialogo.cr');
    for (const s of ['.cr-ficha-cab h2', '.cr-combate', '.cr-encuentros']) await seVeEntera(criatura.locator(s));
    // Los avisos llevaban el ancho de escritorio: en el móvil caían fuera de la pantalla y no se leía ninguno
    await criatura.getByRole('button', { name: 'Encuentro' }).click();
    await page.keyboard.press('Escape');
    const aviso = await page.locator('.avisos-flot .aviso').evaluate((el) => { const r = el.getBoundingClientRect(); return { izq: r.left, dcha: innerWidth - r.right, ancho: r.width }; });
    expect(aviso.ancho).toBeGreaterThan(0);
    expect(Math.min(aviso.izq, aviso.dcha), 'el aviso dentro de la pantalla').toBeGreaterThanOrEqual(0);
    await page.reload();

    // Las herramientas de la campaña: ninguna carta cortada por la derecha
    await riel.locator('.ajustes button').first().click();
    await page.getByRole('button', { name: /Herramientas de la campaña/ }).click();
    const cartas = page.locator('.herr');
    await expect(cartas).toBeVisible();
    expect(await cartas.evaluate((x) => x.scrollWidth - x.clientWidth)).toBeLessThanOrEqual(1);
    await page.reload();

    // El menú de una escena
    await page.getByRole('button', { name: 'Escenas', exact: true }).click();
    await page.getByRole('button', { name: 'Opciones de Prado del castillo' }).click();
    await seVeEntera(page.locator('.esc-menu'));
    await page.reload();

    // La bandeja de dados con el registro abierto
    await page.locator('.chat-pestana').click();
    await page.locator('.dados-fab').click();
    await seVeEntera(page.locator('.bandeja'));
    // …con sitio para usarla (se quedaba en una tira de 20 px) y con «Tirar» a la vista en cuanto hay un dado
    expect(await page.locator('.bandeja').evaluate((el) => el.getBoundingClientRect().height)).toBeGreaterThan(200);
    // Al elegir un dado nada se mueve: si no, el segundo clic en el mismo sitio caía en otro dado
    const fila = page.locator('.bandeja .dado-fila').first();
    await page.locator('.bandeja').evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    const antes = await fila.boundingBox();
    await page.mouse.click(antes!.x + 40, antes!.y + antes!.height / 2);
    await expect(page.locator('.bandeja .dado-n')).toHaveText('×1');
    expect(await fila.boundingBox()).toEqual(antes);
    await seVeEntera(page.locator('.dados-tirar .btn'));
    await page.reload();
    // Al recargar, el registro empieza cerrado (decidido por la dueña, 2026-12-26): ya no tapa la ficha
    await expect(page.getByRole('complementary', { name: 'Registro de partida' })).toBeHidden();

    // La hoja del personaje, casi a pantalla completa y con sus botones a mano
    await page.locator('[data-ficha="ficha-1"]').dblclick();
    const hoja = page.locator('.hm-ventana');
    await seVeEntera(hoja);
    for (const b of await hoja.locator('.hm-cab button, .hm-pestanas button').all()) await seVeEntera(b);

    // La ficha completa: se lee (una letra de 16 px no baja de 7) y su botón de volver está a mano
    await hoja.getByRole('button', { name: 'Ficha completa' }).click();
    await expect(page.locator('.mesa-ficha')).toBeVisible();
    const escala = await page.locator('.mesa-ficha-hoja').evaluate((el) => el.getBoundingClientRect().width / (el as HTMLElement).offsetWidth);
    expect(escala * 16, 'la letra de la ficha').toBeGreaterThan(7);
    await seVeEntera(page.locator('.mesa-ficha-cab button'));
  });
}
