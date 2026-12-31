// Auditoría de la ficha (2026-12-31): una jugadora nueva se crea la clériga de 2024 con el kit A («Chain Shirt, Shield,
// Mace…») y la ficha tiene que salir con la maza en la mano del arma y su ataque.
//   AUD_SB=… AUD_WEB=… AUD_DATOS=… npx tsx e2e/auditoria/f-clerigo.ts <nombre>
import { abrirActor, captura, cerrarActor, entrar, lanzar, leer } from './arnes';
import { crearPersonaje } from './s1-preparar';

const nombre = process.argv[2] ?? 'Rapunzel';
const browser = await lanzar();
const a = await abrirActor(browser, nombre);
await entrar(a.page, leer<string>('codigo')!);
await a.page.getByRole('heading', { name: '¿Quién eres?' }).waitFor({ timeout: 20_000 });
await a.page.getByRole('button', { name: /Crear mi personaje/ }).click();
await crearPersonaje(a.page, nombre, '2024');
await a.page.keyboard.press('2');
await a.page.waitForTimeout(1500);
const t = await a.page.locator('body').innerText();
const i = t.indexOf('Cuerpo a cuerpo');
console.log(t.slice(i, i + 120).replace(/\n/g, ' · '));
await captura(a.page, `f-clerigo-${nombre}`);
console.log('errores', a.errores.filter((x) => !x.includes('401')));
await cerrarActor(a);
await browser.close();
