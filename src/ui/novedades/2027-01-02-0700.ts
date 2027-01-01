import type { Novedad } from '../novedades';

export default {
  id: '2027-01-02-0700',
  titulo: 'Subir fotos sin sorpresas',
  cambios: [
    { tipo: 'arreglo', texto: 'Si una foto no se puede abrir (algunas del iPhone, o un archivo estropeado), la página te lo dice. Antes no pasaba nada en la ficha, el diario, el bestiario, los objetos y los conjuros.' },
    { tipo: 'arreglo', texto: 'Lo que cambia mientras sube una imagen ya no se pierde: el nombre de la campaña, un objeto, una criatura o lo que se compre en la tienda.' },
    { tipo: 'arreglo', texto: 'Soltar un archivo donde no toca ya no abre ese archivo en lugar de la página.' },
  ],
} satisfies Novedad;
