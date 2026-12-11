import type { Novedad } from '../novedades';

export default {
  id: '2026-12-11-1600',
  titulo: 'Fichas de objeto nuevas y habilidades de objeto una a una',
  cambios: [
    { tipo: 'cambio', texto: 'Al pasar el ratón por un objeto (en tu inventario, en Grupo o en una bolsa) sale una ficha nueva: el daño con el icono y el color de cada tipo, como en el tablero; casillas con el ataque, el alcance, el crítico o la CA; lo que te da mientras lo llevas, agrupado; sus habilidades y conjuros; y la descripción. Nunca se sale de la pantalla ni se ensancha con un texto largo: si no cabe, pasa el ratón a la ficha y desplázala con la rueda.' },
    { tipo: 'cambio', texto: '«Ver ficha» tiene pestañas (Todo, Combate, Efectos, Habilidades, Conjuros, Descripción) y los botones de usar, sintonizar y editar quedan siempre abajo, aunque la descripción sea muy larga.' },
    { tipo: 'nuevo', texto: 'Los objetos tienen habilidades propias, cada una por separado como los rasgos del personaje: qué cuesta (acción, adicional, reacción), sus tiradas o salvación, alcance, área, duración, requisito, el conjuro que lanza y si gasta cargas del objeto o tiene sus propios usos (que vuelven con el descanso). Se añaden, editan, borran y ordenan en la pestaña Habilidades de «Ver ficha» o al editar el objeto.' },
    { tipo: 'nuevo', texto: 'El texto de «Efectos» de los objetos de antes sigue ahí; con «Pasarlo a una habilidad» se convierte en una habilidad que puedes completar.' },
    { tipo: 'nuevo', texto: 'En el tablero, las habilidades que se usan de los objetos que llevas salen en tu barra con tus acciones, y al usarlas gastan sus cargas o sus usos. Clic derecho en un arma o un objeto de la barra abre su ficha entera, con Atacar, Con ventaja, Con desventaja (o Usar), Ver ficha y Editar.' },
    { tipo: 'cambio', texto: 'En Grupo, el daño de cada arma lleva el icono y el color de su tipo y los daños extra que siempre suma.' },
  ],
} satisfies Novedad;
