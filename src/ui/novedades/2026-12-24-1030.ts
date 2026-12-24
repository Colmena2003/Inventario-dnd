import type { Novedad } from '../novedades';

export default {
  id: '2026-12-24-1030',
  titulo: 'Tus hechizos, al subir de nivel',
  cambios: [
    { tipo: 'nuevo', texto: 'Al subir de nivel eliges los hechizos en el mismo menú del creador: niveles, buscador, filtros, tarjetas y la ficha entera de cada uno. A la derecha ves los que te faltan por elegir, tus espacios y los que ya tienes.' },
    { tipo: 'nuevo', texto: 'Olvidar un hechizo para aprender otro está ahí mismo: pulsa «Olvidar» en uno de los tuyos y elige cuál entra. Sale en las clases que lo permiten (brujo, hechicero, bardo, explorador de 2014, Caballero sobrenatural, Embaucador arcano…) y puedes echarte atrás.' },
    { tipo: 'arreglo', texto: 'El mago de 2024 apunta en su libro los hechizos que dice el manual: seis al empezar y dos por nivel. Con la escuela elegida suma otro de ella cada vez que alcanza un nivel nuevo de espacios.' },
    { tipo: 'arreglo', texto: 'Dominio de conjuros y Conjuros insignia del mago enseñan primero los de tu libro. Los Secretos mágicos del bardo ya no te ofrecen los que tienes.' },
    { tipo: 'arreglo', texto: 'Brujo de 2024: Agonizing Blast, Repelling Blast y Eldritch Spear te dejan elegir a qué truco se aplican, y puedes cogerlas otra vez para otro.' },
    { tipo: 'arreglo', texto: 'Si una dote, un don épico o una invocación pide algo más (repartir un punto, elegir un truco), sale encima de la lista. Antes había que bajar hasta el final para verlo.' },
    { tipo: 'arreglo', texto: 'Las razas y dotes que dan una habilidad a elegir solo te enseñan las que dice el manual (Observant, Squat Nimbleness, Orc, Tortle, Shifter…). Las que dan pericia, solo las que ya sabes. Y Keen Mind y Observant de 2024 dan Experto si ya tenías esa habilidad.' },
    { tipo: 'arreglo', texto: 'Llegar al nivel 20 ya enseña la pantalla final. Antes el nivel se guardaba, pero la web se caía.' },
    { tipo: 'arreglo', texto: 'La tierra del druida y las demás elecciones que cambian tus hechizos van antes de elegirlos. Y el bardo del Saber ya no puede coger dos veces la misma habilidad.' },
    { tipo: 'arreglo', texto: 'En 5.5e, si tu clase o subclase te da un hechizo que ya habías elegido, ahora eliges otro en su lugar. Antes perdías ese hueco.' },
    { tipo: 'arreglo', texto: 'Multiclase: al subir, cada clase cambia solo sus hechizos y opciones. Antes, al entrar de hechicero podías olvidar los del brujo.' },
    { tipo: 'arreglo', texto: 'Al bajar de nivel a un personaje antiguo, solo se pregunta por lo que ese nivel daba a elegir, y se avisa de lo que falta por marcar.' },
    { tipo: 'cambio', texto: 'Al bajar de nivel también ves lo que vuelve a la ficha.' },
  ],
} satisfies Novedad;
