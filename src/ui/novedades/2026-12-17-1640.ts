import type { Novedad } from '../novedades';

export default {
  id: '2026-12-17-1640',
  titulo: 'Levantarse del suelo y un Grupo que no estorba',
  cambios: [
    { tipo: 'nuevo', texto: 'Si estás derribado en combate, junto a tu movimiento sale el botón «Levantarse»: gasta la mitad de tu velocidad (5 pies con la dote Atleta) y quita la condición.' },
    { tipo: 'cambio', texto: 'Moverse derribado cuesta el doble, como dicen las reglas: lo cuentan la ruta y la zona hasta la que llegas.' },
    { tipo: 'nuevo', texto: 'Máster: en el clic derecho de una ficha, el botón «Mitad» hace la mitad del daño que escribas, para quien supera la salvación.' },
    { tipo: 'nuevo', texto: 'En el panel del Grupo, pulsa el nombre de un compañero para verlo en el mapa.' },
    { tipo: 'cambio', texto: 'El panel del Grupo ocupa solo lo que mide la party y se recoge al abrir otra pestaña: ya no tapa las del Máster ni la ficha de una criatura.' },
    { tipo: 'arreglo', texto: 'Con velocidad 0 (agarrado, apresado…) la Mesa te daba 30 pies de movimiento. Ahora son 0, también para las criaturas.' },
    { tipo: 'arreglo', texto: 'Al girar el móvil o cambiar el tamaño de la ventana, el mapa sigue mostrando lo mismo en el centro.' },
    { tipo: 'arreglo', texto: 'Con fichas pegadas, la que señalas sale por delante y se lee su nombre.' },
    { tipo: 'arreglo', texto: 'Máster: al meter varias fichas en el combate dejan de estar elegidas, para no mover ni dañar a todas sin querer.' },
  ],
} satisfies Novedad;
