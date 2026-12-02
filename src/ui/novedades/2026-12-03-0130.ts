import type { Novedad } from '../novedades';

export default {
  id: '2026-12-03-0130',
  titulo: 'Áreas que se quedan en el mapa y salvaciones más claras',
  cambios: [
    { tipo: 'nuevo', texto: 'Los conjuros de área que duran (Rayo de luna, Plaga de insectos, Nube apestosa, Guardianes espirituales…) se quedan dibujados en el mapa hasta que acaba su duración o quien los lanzó pierde la concentración. Quien lo lanzó y el Máster pueden arrastrar el área por su icono o, con un clic, moverla a otro sitio, tirar otra vez la salvación de quien esté dentro o acabar el conjuro. Guardianes espirituales va pegado a quien lo lanza.' },
    { tipo: 'nuevo', texto: 'En el registro, cada salvación sale en su propia fila: el token de la criatura, su d20 contra la CD y un sello de «Supera» o «Falla». El daño que le llega a cada uno también va en filas, con su vida antes y después; la de las criaturas solo la ve el Máster.' },
    { tipo: 'nuevo', texto: 'Golpe aturdidor, Expulsar muertos vivientes, Chispa divina y los demás rasgos con salvación dejan marcar a las criaturas: tiran ellas solas su salvación y, si fallan, les llega el daño, quedan aturdidas o expulsadas.' },
    { tipo: 'arreglo', texto: 'Un conjuro que solo afecta a un tipo de criatura (Inmovilizar persona, solo a humanoides) ya no le hace nada a las demás, y la tarjeta dice por qué.' },
    { tipo: 'arreglo', texto: 'Cuando el daño ya se ha aplicado solo, la tarjeta no enseña los botones de «Aplicar» (lo aplicaban dos veces). El recuadro del daño tiene su borde entero.' },
  ],
} satisfies Novedad;
