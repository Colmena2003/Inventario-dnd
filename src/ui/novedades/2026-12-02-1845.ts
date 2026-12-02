import type { Novedad } from '../novedades';

export default {
  id: '2026-12-02-1845',
  titulo: 'El tablero se lee con iconos: efectos, concentración, fichas de cada acción y acciones de más',
  cambios: [
    { tipo: 'nuevo', texto: 'Los conjuros dejan su icono sobre el token de quien los recibe (en el mapa, en la pestaña Grupo, en la barra de mano y en la iniciativa), y desaparece de todos a la vez cuando se acaba. Nunca más dos letras en lugar de un icono.' },
    { tipo: 'nuevo', texto: 'Quien mantiene un conjuro lleva la insignia de Concentración (aparte del icono del conjuro), también si lo lanzó sobre sí mismo. Al pasar el ratón dice qué mantiene y sobre quién; con clic derecho se deja de concentrar.' },
    { tipo: 'nuevo', texto: 'Al lanzar un conjuro eliges el objetivo entre los tokens de la party, de los aliados y de los enemigos que hay en la escena o en el combate. Los conjuros contra enemigos (Perdición, Inmovilizar persona…) dejan su marca en el token del enemigo; si supera la salvación, clic derecho en la marca para quitársela.' },
    { tipo: 'cambio', texto: 'Al elegir objetivos (conjuros y rasgos como Imposición de manos) ya no sale el recuadro blanco: el elegido se ilumina con el color de su bando y lleva un sello, sin tapar su token.' },
    { tipo: 'nuevo', texto: 'Al pasar el ratón por un conjuro, un arma, un rasgo, una acción o un efecto sale su ficha a lo Baldur\'s Gate 3: el daño en grande con sus dados y su tipo, el alcance, la salvación, la duración, lo que cuesta (acción, adicional, espacio de conjuro) y lo que gana a más nivel. Los demás botones del tablero también tienen ya su rótulo con el mismo estilo.' },
    { tipo: 'nuevo', texto: 'Iconos propios para las acciones comunes (correr, retirarse, esquivar, ayudar, esconderse, empujar, agarrar), los rasgos de clase y de raza (Imposición de manos, Canalizar divinidad, Oleada de acción, Furia, Ataque furtivo, Forma salvaje, Arma de aliento…) y los tipos de daño, iguales en la barra, en las fichas y en el registro.' },
    { tipo: 'nuevo', texto: 'Acción, acción adicional y reacción cuentan cuántas tienes: con Acelerar o la Oleada de acción tienes dos acciones (dos círculos en su casilla), y un rasgo, un objeto o un efecto pueden darte adicionales o reacciones de más. Las gastadas se apagan una a una y todo vuelve al empezar tu turno.' },
    { tipo: 'nuevo', texto: 'La Oleada de acción del guerrero se usa desde la barra: gasta su uso y te da una acción más ese turno.' },
  ],
} satisfies Novedad;
