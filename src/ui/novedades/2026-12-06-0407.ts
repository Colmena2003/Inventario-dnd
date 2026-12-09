import type { Novedad } from '../novedades';

export default {
  id: '2026-12-06-0407',
  titulo: 'Caer, perder la concentración y volar sobre las áreas',
  cambios: [
    { tipo: 'nuevo', texto: 'Cuando alguien cae a 0 PV, sale «¡Cae!» en rojo sobre su ficha. Cuando alguien deja de concentrarse (por daño, por lanzar otro conjuro o porque se acaba), sale «Pierde …» con el nombre del conjuro.' },
    { tipo: 'arreglo', texto: 'Las áreas tienen en cuenta la altura de quien vuela: una Bola de fuego (esfera de 20 pies) ya no pilla a quien vuela a 60 pies; un cilindro llega hasta su altura (Rayo de luna, 40 pies); un cubo, hasta su lado; un cono, según se abre.' },
  ],
} satisfies Novedad;
