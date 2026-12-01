import type { Novedad } from '../novedades';

export default {
  id: '2026-11-30-1905',
  titulo: 'Golpes de gigante, la piedra del transmutador y más rasgos con dados',
  cambios: [
    { tipo: 'nuevo', texto: 'Al coger la dote Strike of the Giants eliges tu golpe de gigante (nube, fuego, escarcha, colina, piedra o tormenta). En su tarjeta, «Al usarlo, elige» te da ese golpe con sus dados y la CD de su salvación ya calculada.' },
    { tipo: 'nuevo', texto: 'Los magos transmutadores eligen en la ficha el beneficio de su piedra: una resistencia, visión en la oscuridad, más velocidad o, en 2014, las salvaciones de Constitución (en 2024 esas van siempre). Ojo: es para quien lleve la piedra; si se la das a otro, apúntaselo en su ficha.' },
    { tipo: 'cambio', texto: 'Golpe astuto y Golpes taimados del pícaro de 2024: la tarjeta que llega al registro lleva la salvación con su CD ya calculada (8 + Destreza + competencia) y qué pasa si la falla.' },
    { tipo: 'nuevo', texto: '«Al usarlo, elige» llega a más rasgos: la tabla de magia salvaje del bárbaro (tira el d8 y pulsa el efecto), la expulsión del clérigo arcano con su salvación, el dado que se repite del bombardeo de conjuros y lo que el tentáculo del brujo del abismo te quita de daño.' },
  ],
} satisfies Novedad;
