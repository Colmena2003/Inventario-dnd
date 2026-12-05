import type { Novedad } from '../novedades';

export default {
  id: '2026-12-05-1957',
  titulo: 'Nombres repetidos, tiradas ocultas y calendario',
  cambios: [
    { tipo: 'arreglo', texto: 'Dos personajes que empiezan igual («Ana López» y «Ana Ruiz») ya no se confunden: cada una ve su bolsa privada y tira sus dados. En el chat firman con el nombre entero.' },
    { tipo: 'arreglo', texto: 'Un espectador que se llame como un personaje ya no ve sus cosas privadas: sale como «Nombre (espectador)».' },
    { tipo: 'arreglo', texto: 'Si el Máster cambia a jugador o a espectador (para enseñar la pantalla), sus tiradas ocultas desaparecen del chat y de la bandeja de dados.' },
    { tipo: 'arreglo', texto: 'Al cambiar el año en el reloj, el mes elegido se mantiene aunque el año sea bisiesto (Encuentro de Escudos en Harptos).' },
  ],
} satisfies Novedad;
