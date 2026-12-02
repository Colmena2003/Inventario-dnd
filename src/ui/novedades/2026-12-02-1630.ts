import type { Novedad } from '../novedades';

export default {
  id: '2026-12-02-1630',
  titulo: 'El tablero, rediseñado como un juego de rol táctico',
  cambios: [
    { tipo: 'cambio', texto: 'La iniciativa flota sobre el mapa: cada participante con su token, su tirada en una placa y un filo de color (azul la party, verde aliados, rojo enemigos, amarillo neutrales). Quien actúa va primero, más grande e iluminado, y al pasar el turno todos se deslizan un puesto.' },
    { tipo: 'nuevo', texto: 'El Máster tiene junto a la iniciativa sus mandos: cambiar el orden arrastrando los retratos, volver, avanzar el turno y terminar el combate.' },
    { tipo: 'nuevo', texto: 'Cuando te toca, te sale «Tu turno» en grande un momento (solo a ti).' },
    { tipo: 'nuevo', texto: 'Pestaña «Grupo» en el borde izquierdo, como la del Registro: cada miembro con su token, su vida, su CA y sus estados y efectos en cuadritos (rojo lo que perjudica, verde lo que ayuda). Pulsa un cuadrito para ver qué hace.' },
    { tipo: 'cambio', texto: 'Barra de mano: con el candado abierto, cada zona (Acciones, Conjuros, Objetos) se ve con su nombre y los separadores tienen asa para darle más o menos sitio a cada una. Acción, adicional, reacción y espacios de conjuro, centrados encima.' },
    { tipo: 'cambio', texto: 'El botón del cofre está siempre abajo a la izquierda: en el tablero es un cofre y lleva al cofre; en el cofre es una moneda y vuelve al tablero.' },
  ],
} satisfies Novedad;
