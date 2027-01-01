// Auditoría 3ª vuelta (ciudad, «Prueba Rapunzel»): el Máster crea la campaña de 2014 desde la pantalla y guarda el código.
// Las jugadoras se crean luego a mano con el asistente, con c-vivo.ts abierto.
//   AUD_SB=… AUD_WEB=… AUD_DATOS=… npx tsx e2e/auditoria/r-crear.ts
import { abrirActor, captura, cerrarActor, crearCampana, guardar, lanzar } from './arnes';

(async () => {
  const b = await lanzar();
  const dm = await abrirActor(b, 'dm');
  const codigo = await crearCampana(dm.page, 'Prueba Rapunzel', { edicion: '2014' });
  guardar('codigo', codigo);
  await dm.page.reload();
  await dm.page.waitForTimeout(3000);
  await captura(dm.page, 'r-dm-nueva');
  console.log('campaña creada; errores', dm.errores);
  await cerrarActor(dm);
  await b.close();
})();
