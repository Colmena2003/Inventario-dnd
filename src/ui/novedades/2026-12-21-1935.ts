import type { Novedad } from '../novedades';

export default {
  id: '2026-12-21-1935',
  titulo: 'Tiendas: servicios e historial de compras y ventas',
  cambios: [
    { tipo: 'nuevo', texto: 'Las tiendas pueden ofrecer servicios (curación, identificar un objeto u otros). El jugador los contrata desde el escaparate y el Máster acepta, rechaza o pide otro precio. Al aceptarlo se paga y, si es curación o identificar, se hace solo: el personaje queda con todos sus PV o el objeto queda identificado.' },
    { tipo: 'nuevo', texto: 'Historial de compras y ventas en la pestaña Tiendas: el Máster ve los tratos cerrados de todos y cada jugador los suyos, con lo comprado, lo vendido, lo contratado y lo que costó.' },
  ],
} satisfies Novedad;
