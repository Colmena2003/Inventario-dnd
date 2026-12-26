// T10 · Herramientas del Máster sobre los jugadores: «Parar el movimiento», «Seguid mi cámara», «Ver como jugador»,
// señal con Alt+clic y zoom con la rueda.
import { lanzar, cerrarActor, captura } from './arnes';
import { abrirEnMesa, errores } from './t-comun';

const b = await lanzar();
const a = await abrirEnMesa(b, ['dm', 'Bella']);
const dm = a.dm.page, be = a.Bella.page;
const log = (...x: unknown[]) => console.log('·', ...x);
const cam = (p: typeof dm) => p.locator('.mesa-tv-lienzo canvas').first().evaluate(() => 0).catch(() => 0);
void cam;
// Parar el movimiento
await dm.getByRole('button', { name: 'Parar el movimiento' }).click();
await dm.waitForTimeout(1500);
log('Bella ve aviso de pausa:', (await be.locator('body').innerText()).match(/El Máster ha parado[^\n]*/)?.[0] ?? 'no');
const yo = be.locator('.mf:not(.fantasma)[aria-label^="Bella"]');
const antes = (await yo.boundingBox())!;
await yo.click(); await be.keyboard.press('ArrowRight'); await be.waitForTimeout(1500);
log('Bella con pausa se mueve:', Math.round((await yo.boundingBox())!.x - antes.x), 'px |', (await be.locator('[role=status], [role=alert]').allInnerTexts()).join(' | ').slice(0, 150));
await dm.getByRole('button', { name: /Parar el movimiento|Dejar mover|Reanudar/ }).first().click();
await dm.waitForTimeout(1200);
await be.waitForTimeout(4000);
const a2 = (await yo.boundingBox())!; await yo.click(); await be.keyboard.press('ArrowLeft'); await be.waitForTimeout(1500);
log('tras reanudar se mueve:', Math.round((await yo.boundingBox())!.x - a2.x), 'px | pulsado:', await dm.locator('.mesa-riel [aria-label="Parar el movimiento"]').getAttribute('aria-pressed'));
log('tras reanudar, aviso:', (await be.locator('body').innerText()).match(/El Máster ha parado[^\n]*/)?.[0] ?? 'no');
// Zoom de Bella con la rueda y «Seguid mi cámara»
const tamBella = async () => Math.round((await yo.boundingBox())!.width);
log('token Bella antes zoom', await tamBella());
await be.mouse.move(900, 500); await be.mouse.wheel(0, -600); await be.waitForTimeout(800);
log('token Bella tras rueda', await tamBella());
await dm.mouse.move(900, 500); await dm.mouse.wheel(0, 800); await dm.waitForTimeout(600);
await dm.getByRole('button', { name: 'Seguid mi cámara' }).click();
await dm.waitForTimeout(2000);
log('token Bella tras «Seguid mi cámara»', await tamBella(), '| tamaño en DM', Math.round((await dm.locator('.mf:not(.fantasma)[aria-label^="Bella"]').boundingBox())!.width));
await captura(be, 't10-sigue-camara-bella'); await captura(dm, 't10-sigue-camara-dm');
await dm.getByRole('button', { name: 'Seguid mi cámara' }).click().catch(() => {});
// Ping con Alt+clic del DM
await dm.keyboard.down('Alt'); await dm.mouse.click(1000, 450); await dm.keyboard.up('Alt');
await be.waitForTimeout(500);
log('ping en Bella:', await be.locator('[class*="ping"], [class*="senal"]').count());
// Ver como jugador
await dm.getByRole('button', { name: 'Ver como jugador' }).click();
await dm.waitForTimeout(800);
log('ver como jugador: menú/elección', (await dm.locator('[role=menu], [role=dialog]').allInnerTexts()).join(' | ').replace(/\s+/g, ' ').slice(0, 200));
await captura(dm, 't10-ver-como');
await errores(a);
for (const x of Object.values(a)) await cerrarActor(x);
await b.close();
