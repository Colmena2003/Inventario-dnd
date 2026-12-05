import type { Novedad } from '../novedades';

export default {
  id: '2026-12-05-1734',
  titulo: 'La web abre más deprisa',
  cambios: [
    { tipo: 'cambio', texto: 'Al entrar, la web descarga casi la mitad de lo que bajaba antes: en el móvil se abre más de un segundo antes. Se ve exactamente igual.' },
    { tipo: 'cambio', texto: 'Cuando vuelves a entrar, el navegador ya tiene guardadas las piezas de la web y no las vuelve a pedir: abrir cada pantalla es más rápido. Al publicar una versión nueva, se baja solo lo que ha cambiado.' },
  ],
} satisfies Novedad;
