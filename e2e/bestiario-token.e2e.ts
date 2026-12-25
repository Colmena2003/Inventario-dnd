// Una criatura o un PNJ sin imagen enseña su token (Imagen.tsx, `ImagenRetrato` y `RetratoFicha`): muchas de los libros
// solo traen token y en el bestiario salía la calavera. También si su imagen no se puede bajar. Como Máster y como jugador.
//   npx playwright test e2e/bestiario-token.e2e.ts

import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { CLAVE_LOCAL } from '../scripts/supabase-local/servidor';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const URL_TOKEN = 'https://5e.tools/img/bestiary/tokens/MM/Ape.webp';
const URL_IMAGEN = 'https://5e.tools/img/bestiary/MM/Wolf.webp';
const URL_ROTA = 'https://5e.tools/img/bestiary/MM/No-esta.webp';
const svg = (dentro: string, w: number, h: number) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${dentro}</svg>`;
const TOKEN = svg('<circle cx="140" cy="140" r="136" fill="#5d7a4a" stroke="#c9a24b" stroke-width="8"/><circle cx="140" cy="120" r="50" fill="#2b241b"/>', 280, 280);
const IMAGEN = svg('<rect width="400" height="600" fill="#3a5a7a"/>', 400, 600);

type Suelto = { id: string; [k: string]: unknown };
let pnj: { personaje: Suelto; [k: string]: unknown } = { personaje: { id: '' } };
function copia(): string {
  const c = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as { estado: Record<string, unknown> & { personajes: { id: string }[] } };
  // Un PNJ con ficha, con token y sin retrato (los PNJ viven aparte del estado: store/pnj.ts)
  const { imagenUrl: _, ...personaje } = c.estado.personajes[0] as { id: string; imagenUrl?: string };
  pnj = { via: 'mano', nombre: 'Capitana', personaje: { ...personaje, id: crypto.randomUUID(), nombre: 'Capitana', tokenUrl: URL_TOKEN }, equipo: [] };
  const cr = (id: string, nombre: string, libro: 'dm' | 'party', mas: object) => ({ id, nombre, libro, ...(libro === 'dm' ? { acceso: 'ninguno' } : {}), actitud: 'agresiva', habilidades: [], botin: [], creada: 1, actualizada: 1, ...mas });
  c.estado.bestiario = [
    cr('c1', 'Solo token', 'dm', { tokenUrl: URL_TOKEN }),
    cr('c2', 'Con imagen', 'dm', { tokenUrl: URL_TOKEN, imagenUrl: URL_IMAGEN }),
    cr('c3', 'Imagen rota', 'dm', { tokenUrl: URL_TOKEN, imagenUrl: URL_ROTA }),
    cr('c4', 'Sin nada', 'dm', {}),
    cr('c5', 'De la party', 'party', { tokenUrl: URL_TOKEN }),
  ];
  return JSON.stringify(c);
}

const imagenes = (page: Page) =>
  page.route('https://5e.tools/**', (r) => {
    const u = r.request().url();
    return u === URL_ROTA ? r.fulfill({ status: 404 }) : r.fulfill({ contentType: 'image/svg+xml', body: u === URL_TOKEN ? TOKEN : IMAGEN });
  });

async function entrar(page: Page): Promise<string> {
  await imagenes(page);
  await page.goto('/');
  const elegir = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
  await (await elegir).setFiles({ name: 'token.json', mimeType: 'application/json', buffer: Buffer.from(copia()) });
  await expect(page).toHaveURL(/party=/);
  await page.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
  return new URL(page.url()).searchParams.get('party')!;
}

/** Guarda la captura si se pide (CAPTURAS=carpeta). */
async function captura(page: Page, nombre: string) {
  if (!process.env.CAPTURAS) return;
  mkdirSync(process.env.CAPTURAS, { recursive: true });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${process.env.CAPTURAS}/${nombre}.png` });
}

const carta = (page: Page, nombre: string) => page.locator('.cr-carta', { hasText: nombre });

test.use({ actionTimeout: 10_000 });

test('sin imagen, el bestiario, los PNJ y la party enseñan el token', async ({ page, browser }) => {
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  const id = await entrar(page);
  const mesa = async (boton: string) => {
    await page.goto(`/?party=${id}#mesa`);
    await page.reload();
    await page.locator('.mesa-riel').getByRole('button', { name: 'Criaturas', exact: true }).click();
    await page.getByRole('dialog', { name: 'Criaturas' }).getByRole('button', { name: boton }).click();
  };

  // El bestiario del Máster: las cartas…
  await mesa('Bestiario ›');
  await expect(carta(page, 'Solo token').locator('.cr-arte img')).toHaveAttribute('src', URL_TOKEN);
  await expect(carta(page, 'Con imagen').locator('.cr-arte img')).toHaveAttribute('src', URL_IMAGEN);
  await expect(carta(page, 'Imagen rota').locator('.cr-arte img')).toHaveAttribute('src', URL_TOKEN);
  await expect(carta(page, 'Sin nada').locator('.cr-arte img')).toHaveCount(0);
  await expect(carta(page, 'Sin nada').locator('.cr-arte > svg')).toBeVisible();
  // …con el token entero, sin recortar
  await expect(carta(page, 'Solo token').locator('.cr-arte img')).toHaveCSS('object-fit', 'contain');
  await expect(carta(page, 'Con imagen').locator('.cr-arte img')).toHaveCSS('object-fit', 'cover');
  await captura(page, '1-bestiario');
  // …y la ficha
  await carta(page, 'Solo token').click();
  await expect(page.locator('.cr-imagen').getByAltText('Solo token')).toHaveAttribute('src', URL_TOKEN);
  await captura(page, '2-ficha');
  await page.keyboard.press('Escape');

  // Los PNJ: la carta y la ficha
  await page.evaluate(async ({ sb, clave, party, ficha }) => {
    const { access_token } = JSON.parse(localStorage.getItem('cofre:sesion')!) as { access_token: string };
    const r = await fetch(`${sb}/rest/v1/pnj`, { method: 'POST', headers: { apikey: clave, authorization: `Bearer ${access_token}`, 'content-type': 'application/json' }, body: JSON.stringify({ party_id: party, id: ficha.personaje.id, ficha }) });
    if (!r.ok) throw new Error(await r.text());
  }, { sb: 'http://127.0.0.1:54329', clave: CLAVE_LOCAL, party: id, ficha: pnj });
  await page.goto(`/?party=${id}#mesa`);
  await page.reload();
  await page.getByRole('button', { name: 'Más del Máster', exact: true }).click();
  await page.getByRole('menuitem', { name: /^PNJ/ }).click();
  await expect(carta(page, 'Capitana').locator('.cr-arte img')).toHaveAttribute('src', URL_TOKEN);
  await carta(page, 'Capitana').click();
  await expect(page.locator('.cr-imagen').getByAltText('Capitana')).toHaveAttribute('src', URL_TOKEN);
  await captura(page, '3-pnj');

  // Como jugadora, desde otro navegador, el bestiario de la party
  const jug = await (await browser.newContext()).newPage();
  jug.on('pageerror', (e) => errores.push(e.message));
  await imagenes(jug);
  await jug.goto(`/?party=${id}`);
  await jug.getByRole('complementary').getByRole('button', { name: 'Entrar' }).click();
  await jug.getByRole('dialog').getByRole('button', { name: /Blancanieves/ }).click();
  await expect(jug.getByRole('heading', { name: '¿Quién eres?' })).toBeHidden();
  await jug.getByRole('button', { name: 'Secciones del cofre' }).click();
  await jug.locator('.cajon-item', { hasText: 'Bestiario de la party' }).click();
  await expect(carta(jug, 'De la party').locator('.cr-arte img')).toHaveAttribute('src', URL_TOKEN);
  await expect(jug.locator('.cr-carta')).toHaveCount(1);
  await captura(jug, '4-party');
  expect(errores).toEqual([]);
});
