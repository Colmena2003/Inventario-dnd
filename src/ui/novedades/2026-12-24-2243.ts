import type { Novedad } from '../novedades';

export default {
  id: '2026-12-24-2243',
  titulo: 'Atajos de la Mesa que ya no se pisan',
  cambios: [
    { tipo: 'arreglo', texto: 'Mover el mapa con Espacio ya no vuelve a pulsar el último botón de la tira: la pausa, «Seguid mi cámara» o «Ver como jugador» se quedan como estaban.' },
    { tipo: 'arreglo', texto: 'Intro pasa el turno aunque acabes de pulsar un botón de la tira, de la cinta o de un cajón (antes lo volvía a pulsar). Y mantenida ya no pasa varios turnos.' },
    { tipo: 'arreglo', texto: 'Con un cajón o una ventana abiertos (Criaturas, Escenas, la cuadrícula…), Supr, las flechas, C, H, T, F, Intro y Ctrl + A ya no tocan las fichas del mapa. Al quitar varias fichas con Supr, un aviso recuerda que Ctrl + Z las devuelve.' },
    { tipo: 'arreglo', texto: 'Una tecla mantenida ya no repite el atajo: H no esconde y enseña sin parar, T no marca y desmarca, y M, V, N, W y G no encienden y apagan la herramienta.' },
    { tipo: 'arreglo', texto: 'N, W y G funcionan nada más crear la primera escena, sin tener que recargar.' },
    { tipo: 'cambio', texto: 'La lista de atajos (tecla ?) trae los que faltaban: Mayús + Z, los de la niebla, los de alinear la cuadrícula y los de poner criaturas.' },
  ],
} satisfies Novedad;
