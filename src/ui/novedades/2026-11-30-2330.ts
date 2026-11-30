import type { Novedad } from '../novedades';

export default {
  id: '2026-11-30-2330',
  titulo: 'Competencias con armas, armaduras y herramientas',
  cambios: [
    { tipo: 'nuevo', texto: 'La ficha sabe con qué armas, armaduras y herramientas es competente cada personaje: lo que dan su clase (la primera entera y las de multiclase, reducidas), su raza, su subclase, sus dotes y sus rasgos. Lo ves en Fichas y estadísticas › Desglose, en «Competencias de equipo».' },
    { tipo: 'cambio', texto: 'Si atacas con un arma con la que no eres competente, la tarjeta no suma tu bonificador por competencia (ni su maestría de 2024) y lo dice. Con una armadura sin competencia tienes desventaja en las pruebas, salvaciones y ataques de Fuerza y Destreza, y un aviso te recuerda que no puedes lanzar conjuros. En 2024, un escudo sin entrenamiento no suma a la CA (en 2014 cuenta como una armadura más).' },
    { tipo: 'nuevo', texto: 'En el editor del personaje, en Competencias, salen marcadas «fija» las que ya le dan su clase, raza y rasgos, y puedes añadir a mano otras armaduras, armas y herramientas (una dote, lo que diga el Máster).' },
    { tipo: 'nuevo', texto: 'Nuevos menús de cartas al crear y al subir de nivel: las armas kensei del monje (una cuerpo a cuerpo y otra a distancia a nivel 3, otra más a 6, 11 y 17) y su útil de calígrafo o de pintor; el arma del Hojacantante (2014) o su habilidad (2024); y las herramientas de artesano extra de los artífices y el Reanimador, si ya tenían las de su subclase.' },
    { tipo: 'cambio', texto: 'Las armas de monje usan Destreza y el dado de Artes marciales si es mejor (sin armadura ni escudo). Las armas kensei cuentan como armas de monje y su tarjeta trae la Parada ágil, el Disparo kensei (+1d4 con una acción adicional) y, desde el nivel 6, el Golpe certero (1 de ki).' },
  ],
} satisfies Novedad;
