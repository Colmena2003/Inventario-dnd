import type { Novedad } from '../novedades';

export default {
  id: '2027-01-02-0600',
  titulo: 'Recargar sin perder el sitio',
  cambios: [
    { tipo: 'cambio', texto: 'Al recargar el Cofre sigues en la sección en la que estabas. Antes volvías siempre al inventario grupal.' },
    { tipo: 'cambio', texto: 'El botón Atrás del navegador va a la sección anterior, en vez de sacarte de la página.' },
  ],
} satisfies Novedad;
