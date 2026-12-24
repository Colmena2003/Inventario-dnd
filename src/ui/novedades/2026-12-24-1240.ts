import type { Novedad } from '../novedades';

export default {
  id: '2026-12-24-1240',
  titulo: 'Las dotes, revisadas una por una',
  cambios: [
    { tipo: 'nuevo', texto: 'Las 303 dotes de 2014 y 2024 están repasadas. Las que se usan salen en la barra con sus usos y su recarga; las que cambian una tirada o un daño salen como botón sobre esa tirada; las que están siempre activas ya cuentan en tu ficha.' },
    { tipo: 'nuevo', texto: 'Los conjuros que da una dote (Magic Initiate, Fey-Touched, Ritual Caster…) se eligen en una tabla con icono, nombre, escuela, alcance y qué hace cada uno. Te avisa si ya lo tienes por otro lado.' },
    { tipo: 'cambio', texto: 'El mismo menú para elegir dote al crear el personaje, al subir de nivel y desde la ficha: pide todo lo que la dote deja elegir y no te deja seguir si falta algo.' },
    { tipo: 'cambio', texto: 'Lo que una dote deja cambiar en cada descanso (un arma, una resistencia, una habilidad) se cambia desde tu ficha.' },
    { tipo: 'nuevo', texto: 'Potent Dragonmark prepara los conjuros de tu marca y su espacio sale al lanzarlos. El ritual rápido de Ritual Caster (2024) sale en el mismo sitio. Superior Technique te pide la maniobra.' },
    { tipo: 'nuevo', texto: 'Empujar, atraer y cambiar de sitio con una dote ya mueve las fichas: el botón sale en la tarjeta y el Máster lo aplica con un clic (Telekinetic, Crusher, Charger, Bait and Switch…). Shield Master y Grappler abren Empujar o Agarrar al usarlas.' },
    { tipo: 'arreglo', texto: 'Los personajes que ya tenían dotes las ganan sin hacer nada. Los usos se ponen al día con el próximo descanso largo.' },
  ],
} satisfies Novedad;
