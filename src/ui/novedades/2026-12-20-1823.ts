import type { Novedad } from '../novedades';

export default {
  id: '2026-12-20-1823',
  titulo: 'La antorcha, en el token: ponla en la mano, enciéndela y apágala',
  cambios: [
    { tipo: 'nuevo', texto: 'Al pulsar tu token en el tablero sale un circulito en su esquina: ahí te pones en la mano libre una antorcha, una lámpara o una linterna de tu inventario, y su luz va con tu token a donde lo muevas. Con la luz puesta el circulito se queda a la vista de todos (con brillo si está encendida, gris si está apagada).' },
    { tipo: 'nuevo', texto: 'Una vez puesta, se enciende y se apaga desde el mismo circulito sin quitarla, o se guarda en la mochila. Encenderla en combate gasta una acción (2014) o una acción adicional (2024), como con el yesquero; apagarla no gasta nada.' },
    { tipo: 'cambio', texto: 'Como dice el libro, la antorcha va en una mano: si llevas escudo o una segunda arma, vuelve a la mochila para dejarle sitio, y con un arma a dos manos no se puede. La antorcha, la lámpara y las linternas también se pueden equipar desde el inventario (con doble clic o arrastrándolas a la otra mano).' },
  ],
} satisfies Novedad;
