import type { Novedad } from '../novedades';

export default {
  id: '2026-12-18-0100',
  titulo: 'Más cosas que la app hace sola, como en Baldur\'s Gate 3',
  cambios: [
    { tipo: 'nuevo', texto: 'Explosión repulsiva, la maestría Empujar, Garra de Hadar, Látigo de espinas y Onda atronadora (a quien falla la salvación): al impactar, pasa el ratón por «Empujar 10 pies» en la tarjeta del ataque y el mapa enseña por qué casillas iría y dónde acabaría (se para en paredes y en otras criaturas). El Máster lo aplica con un clic.' },
    { tipo: 'nuevo', texto: 'Marca del cazador y Maleficio: al tirar el daño contra la criatura que marcaste, el 1d6 extra se suma solo (con su tipo: necrótico el Maleficio; de fuerza la Marca de 2024). El botón de daño ya lo enseña.' },
    { tipo: 'nuevo', texto: 'Explosión agonizante suma tu Carisma a cada rayo de Eldritch Blast sin que tengas que acordarte.' },
    { tipo: 'nuevo', texto: 'Los estilos de combate se aplican solos: Defensa (+1 a la CA con armadura), Duelo (+2 al daño con un arma en una mano), Dos armas y Armas arrojadizas. Si habías sumado a mano el +1 de Defensa en «CA extra», quítalo.' },
    { tipo: 'nuevo', texto: 'Los rasgos pasivos de clase ya cuentan en la hoja: Crítico mejorado y superior, Sentido del peligro (ventaja en salvaciones de DES), Alma de diamante, Mente escurridiza, Campeón primigenio, Movimiento rápido, Movimiento sin armadura del monje, Aprendiz de mucho y Atleta excepcional (cada uno con su regla de 2014 o 2024).' },
    { tipo: 'nuevo', texto: 'Auras del paladín: quien esté a 10 pies de él en el mapa (30 a nivel 18) suma su Carisma a las salvaciones (Protección), no puede asustarse (Valor) ni quedar hechizado (Devoción). Si el paladín cae inconsciente, el aura se apaga.' },
    { tipo: 'nuevo', texto: 'Castigo divino mejorado (2014) y Golpes radiantes (2024): +1d8 radiante en cada golpe con arma cuerpo a cuerpo, ya en el daño. Pureza corporal del monje: inmune al veneno.' },
    { tipo: 'nuevo', texto: 'Estilo Armas a dos manos: con un arma a dos manos (o versátil a dos manos) los 1 y 2 del daño se repiten solos (2014) o cuentan como 3 (2024). Crítico brutal del bárbaro y Ataques salvajes del semiorco (2014) añaden sus dados de arma a cada crítico cuerpo a cuerpo.' },
    { tipo: 'nuevo', texto: 'Revelación celestial del aasimar: al usarla queda el efecto de 1 minuto y, al tirar el daño de un arma con clic derecho, puedes sumar tu competencia como daño radiante o necrótico (una vez por turno). Con Alma radiante, además vuelas.' },
    { tipo: 'nuevo', texto: 'Talento fiable del pícaro: en las pruebas de habilidad (y con herramientas de ladrón) en las que es competente, el d20 sale como mínimo un 10.' },
    { tipo: 'nuevo', texto: 'Suerte del mediano: un 1 natural en el d20 de un ataque, una prueba o una salvación se repite solo (el mensaje lo dice).' },
    { tipo: 'nuevo', texto: 'Ataque furtivo como en BG3: al atacar con un arma sutil o a distancia con ventaja, o con un aliado junto al objetivo en el mapa, la tarjeta del ataque enseña «+ Ataque furtivo» y tira el daño con sus d6 (doblados en un crítico).' },
    { tipo: 'nuevo', texto: 'Castigo divino desde el golpe: tras un ataque cuerpo a cuerpo, la tarjeta enseña «+ Castigo divino» y abre su ventana (con el crítico ya marcado si lo fue) para elegir el espacio.' },
    { tipo: 'nuevo', texto: 'Ataque temerario del bárbaro: al usarlo, tus ataques cuerpo a cuerpo con Fuerza van con ventaja este turno y los que te hagan a ti también, hasta tu próximo turno (el mapa lo tiene en cuenta al apuntar).' },
    { tipo: 'arreglo', texto: 'El aliento del dracónido sube con el nivel (de 2d6 a 5d6, o de 1d10 a 4d10) y las Manos sanadoras del aasimar tiran tantos d4 como tu competencia. Se pone al día al subir de nivel o al descansar.' },
    { tipo: 'arreglo', texto: 'Si un personaje se hizo con otra edición que la de la campaña, el mapa, sus salvaciones, su concentración y sus descansos usan ya la misma edición que su hoja: antes se mezclaban reglas de 2014 y 2024.' },
  ],
} satisfies Novedad;
