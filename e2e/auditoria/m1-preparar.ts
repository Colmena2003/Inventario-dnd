// Auditoría del viaje (3ª vuelta, 2027-01): el Máster crea «Prueba Mulán» (campaña 2014) y tres jugadoras entran y se
// crean personaje (mezcla de ediciones). Bella llega tarde, en la segunda sesión.
//   AUD_SB=54451 AUD_WEB=5351 AUD_DATOS=/tmp/claude-1000/aud3-mulan/datos npx tsx e2e/auditoria/m1-preparar.ts
import { abrirActor, captura, cerrarActor, crearCampana, entrar, guardar, lanzar } from './arnes';
import { crearPersonaje } from './s1-preparar';

async function main() {
  const b = await lanzar();
  const dm = await abrirActor(b, 'dm');
  const codigo = await crearCampana(dm.page, 'Prueba Mulán', { edicion: '2014' });
  guardar('codigo', codigo);
  console.log('código creado');
  const jugs = [];
  for (const [nombre, pj, ed] of [['Mulan', 'Mulán', '2024'], ['Merida', 'Mérida', '2014'], ['Ariel', 'Ariel', '2024']] as const) {
    const a = await abrirActor(b, nombre);
    jugs.push(a);
    await entrar(a.page, codigo);
    await a.page.getByRole('heading', { name: '¿Quién eres?' }).waitFor({ timeout: 20_000 });
    await a.page.getByRole('button', { name: /Crear mi personaje/ }).click();
    try { await crearPersonaje(a.page, pj, ed); } catch (e) { await captura(a.page, `m1-fallo-${nombre}`); throw e; }
    await captura(a.page, `m1-${nombre}`);
  }
  await dm.page.reload(); await dm.page.waitForTimeout(3000);
  const t = await dm.page.locator('body').innerText();
  console.log('DM ve:', ['Mulán', 'Mérida', 'Ariel'].map((n) => `${n}:${t.includes(n)}`).join(' '));
  for (const a of [dm, ...jugs]) console.log(a.nombre, 'errores', a.errores.slice(0, 3));
  for (const a of [dm, ...jugs]) await cerrarActor(a);
  await b.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
