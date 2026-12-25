import type { Novedad } from '../novedades';

export default {
  id: '2026-12-27-0200',
  titulo: 'Trols quemados y golpes por sorpresa',
  cambios: [
    { tipo: 'arreglo', texto: 'El pícaro asesino ataca con ventaja a quien aún no ha tenido turno (en 2024, solo la primera ronda). En 2014, si le ha sorprendido, el golpe es crítico. También los asesinos, kenkus, doppelgangers y osgos del Máster.' },
    { tipo: 'arreglo', texto: 'El trol que recibe fuego o ácido no regenera en su próximo turno; el vampiro, con daño radiante. El yeti y el gólem de carne que se queman atacan con desventaja.' },
    { tipo: 'arreglo', texto: 'Los enjambres no recuperan PV. Las criaturas con armas mágicas atraviesan las resistencias a lo no mágico, y a las cabras cuesta más tirarlas.' },
    { tipo: 'nuevo', texto: 'Al tirar la Percepción de una criatura con buen olfato, oído o vista, el Máster puede marcar su ventaja.' },
  ],
} satisfies Novedad;
