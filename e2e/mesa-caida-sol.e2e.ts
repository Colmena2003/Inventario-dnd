// La caída desde la altura de la ficha (domain/caida.ts) y el sol de lleno en la escena (domain/sol.ts), con dos navegadores,
// el Máster y una jugadora, contra el Supabase de mentira: una jugadora solo mueve su ficha, así que el daño, el derribo y la
// reacción de su caída tienen que pasar por el servidor con su permiso.
//   npx playwright test e2e/mesa-caida-sol.e2e.ts

import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const NPX = process.platform === 'win32' ? 'npx.cmd' : 'npx';
interface Pj { id: string; nombre: string; raza?: string; pvActual: number; habilidades?: object[] }
interface Copia { estado: { personajes: Pj[]; [k: string]: unknown } }

function copia(): string {
  const c = JSON.parse(execFileSync(NPX, ['tsx', 'e2e/princesas.ts', '--copia'], { encoding: 'utf8', maxBuffer: 64 << 20, shell: process.platform === 'win32' })) as Copia;
  const razas = JSON.parse(readFileSync('src/data/compendio/razas.json', 'utf8')) as { id: string; nombre: string; descripcion: string; modificadores?: object[] }[];
  const e = c.estado;
  const de = (id: string) => { const r = razas.find((x) => x.id === id)!; return { id: 'raza', nombre: r.nombre, tipo: 'raza', descripcion: r.descripcion, modificadores: r.modificadores }; };
  // Una hadozee que además es sensible al sol: no existe, pero así se prueban las dos cosas con la misma ficha
  const sol = de('raza:lolth-sworn-drow').descripcion.split('\n').find((x) => x.startsWith('Sunlight Sensitivity.'))!;
  const hadozee = de('raza:hadozee-aag');
  e.personajes = e.personajes.map((p) => (/Blancanieves/.test(p.nombre) ? { ...p, raza: 'Hadozee', pvActual: 200, habilidades: [...(p.habilidades ?? []), { ...hadozee, descripcion: `${hadozee.descripcion}\n\n${sol}` }] } : p));
  const blanca = e.personajes.find((p) => /Blancanieves/.test(p.nombre))!.id;
  e.escenas = [{ id: 'esc-prado', nombre: 'Prado del castillo', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 }];
  e.mesa = { activa: 'esc-prado' };
  e.fichas = [{ id: 'ficha-blanca', escenaId: 'esc-prado', actorId: blanca, x: 8, y: 6, altura: 60, creada: 1, actualizada: 1 }, { id: 'ficha-lobo', escenaId: 'esc-prado', actorId: 'i-lobo-1', x: 10, y: 6, creada: 1, actualizada: 1 }];
  return JSON.stringify(c);
}

test('caerse planeando o de golpe, y el sol de lleno', async ({ browser }) => {
  const dm = await (await browser.newContext()).newPage();
  const jug = await (await browser.newContext()).newPage();
  const errores: string[] = [];
  for (const p of [dm, jug]) p.on('pageerror', (x) => errores.push(x.message));

  await test.step('el Máster abre la campaña y la jugadora entra con el código', async () => {
    await dm.goto('/');
    const elegir = dm.waitForEvent('filechooser');
    await dm.getByRole('button', { name: 'o abrir una copia (.json)' }).click();
    await (await elegir).setFiles({ name: 'prueba-caida.json', mimeType: 'application/json', buffer: Buffer.from(copia()) });
    await expect(dm).toHaveURL(/party=/);
    const codigo = new URL(dm.url()).searchParams.get('party')!;
    await dm.getByRole('dialog').getByRole('button', { name: 'Hecho' }).click();
    await dm.reload();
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

  const suya = jug.locator('.mf:not(.fantasma)[data-ficha="ficha-blanca"]');
  const enDm = dm.locator('.mf:not(.fantasma)[data-ficha="ficha-blanca"]');
  const altura = async () => {
    if (!(await jug.getByRole('button', { name: 'Altura', exact: true }).isVisible())) await suya.click({ modifiers: ['Shift'] });
    await jug.getByRole('button', { name: 'Altura', exact: true }).click();
    return jug.getByRole('dialog', { name: 'Altura' });
  };

  await test.step('la jugadora planea: al suelo, sin daño y de pie, y el Máster lo ve', async () => {
    await expect(enDm).toHaveAttribute('aria-label', /a 60 pies de altura/);
    const d = await altura();
    await expect(d.getByRole('button', { name: /Se cae/ })).toContainText('6d6');
    if (process.env.CAPTURA) await jug.screenshot({ path: process.env.CAPTURA });
    await d.getByRole('button', { name: /Glide/ }).click();
    await expect(enDm).not.toHaveAttribute('aria-label', /altura/);
    await expect(jug.getByText(/Blancanieves: sin daño/i).first()).toBeVisible();
  });

  await test.step('vuelve a subir y se cae de golpe: daño y derribada, también para el Máster', async () => {
    const d = await altura();
    await d.getByLabel('Pies de altura').fill('30');
    await d.getByRole('button', { name: 'Hecho' }).click();
    await expect(enDm).toHaveAttribute('aria-label', /a 30 pies de altura/);
    await (await altura()).getByRole('button', { name: /Se cae/ }).click();
    await expect(enDm).not.toHaveAttribute('aria-label', /altura/, { timeout: 20_000 });
    await expect(jug.getByText(/de daño contundente · derribado/i).first()).toBeVisible();
    await expect(enDm.locator('[title*="Derribad"], [aria-label*="erribad"], [alt*="erribad"]').first()).toBeAttached();
  });

  const jabalinas = jug.getByRole('button', { name: 'Tirar ataque con Jabalinas' });
  await test.step('el Máster dice que da el sol de lleno: la jugadora, sensible, apunta con desventaja', async () => {
    await jug.keyboard.press('Escape');
    await jug.locator('.mf:not(.fantasma)[data-ficha="ficha-lobo"]').hover();
    await jug.keyboard.press('t');
    await jabalinas.hover();
    await expect(jug.getByRole('tooltip')).toContainText('Contra Lobo');
    await expect(jug.getByRole('tooltip')).not.toContainText('a pleno sol');
    await dm.getByRole('button', { name: 'Ajustes del mapa', exact: true }).click();
    const sol = dm.getByRole('switch', { name: 'Da el sol de lleno' });
    await sol.click();
    await expect(sol).toHaveAttribute('aria-checked', 'true');
    await jug.locator('.mesa-tv-mapa').hover({ position: { x: 120, y: 40 } });
    await jabalinas.hover();
    await expect(jug.getByRole('tooltip')).toContainText('Sunlight Sensitivity: a pleno sol');
    if (process.env.CAPTURA) { await jug.screenshot({ path: process.env.CAPTURA.replace('.png', '-sol.png') }); await dm.screenshot({ path: process.env.CAPTURA.replace('.png', '-dm.png') }); }
    await dm.reload();
    await dm.getByRole('button', { name: 'Ajustes del mapa', exact: true }).click();
    await expect(sol).toHaveAttribute('aria-checked', 'true');
  });
  expect(errores).toEqual([]);
});
