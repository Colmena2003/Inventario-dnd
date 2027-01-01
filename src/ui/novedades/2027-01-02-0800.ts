import type { Novedad } from '../novedades';

export default {
  id: '2027-01-02-0800',
  titulo: 'Editar sin pisar a los demás',
  cambios: [
    { tipo: 'arreglo', texto: 'Guardar una tienda ya no repone lo que la party ha comprado, ni quita lo que ha vendido, mientras el DM la tenía abierta para editarla.' },
    { tipo: 'arreglo', texto: 'Si dos personas apuntan a la vez datos de la misma criatura en el bestiario de la party, se guarda lo de las dos.' },
  ],
} satisfies Novedad;
