import type { Novedad } from '../novedades';

export default {
  id: '2026-12-26-1232',
  titulo: 'Repaso jugando con el Máster y cinco jugadoras a la vez',
  cambios: [
    { tipo: 'arreglo', texto: 'Si vuelves a la campaña desde otro ordenador, tu personaje ya no sale «Libre» para luego decirte que lo lleva otro: se le pide al Máster (o a ti misma desde el otro ordenador) y, en cuanto lo acepta, sigues jugando con él.' },
    { tipo: 'arreglo', texto: 'Si varias pulsáis «Tirar iniciativa» a la vez, ya entran todas en la cinta. Antes a alguna se le perdía la tirada sin avisar.' },
    { tipo: 'arreglo', texto: 'Dar o arrastrar a una compañera algo que ya tiene (virotes, garrotes…) ya no falla: le llega como un montón aparte.' },
    { tipo: 'arreglo', texto: 'Al cambiar la cantidad de un objeto con el clic derecho, borrar el número ya no deja el montón en 1: vuelve a lo que había, y 0 o un negativo avisan.' },
    { tipo: 'arreglo', texto: 'Si una compañera da a otra el objeto que le habías pedido, la petición ya no se queda colgada: dice que ya no lo tiene y puedes pedírselo a quien lo lleva ahora.' },
    { tipo: 'arreglo', texto: 'En un trueque, lo que ofrecías y ya no llevas sale tachado, con un botón para quitarlo; antes el trato se quedaba atascado.' },
    { tipo: 'arreglo', texto: 'Si otra se te adelanta comprando lo último de una tienda o cogiendo algo del botín, el aviso dice qué ha pasado y de quién es ahora.' },
    { tipo: 'arreglo', texto: 'El editor de criaturas pregunta antes de cerrar sin guardar, como los demás.' },
    { tipo: 'arreglo', texto: 'Quien solo mira ya no ve botones del Bestiario ni de la Despensa que luego no le dejan usar.' },
    { tipo: 'arreglo', texto: 'Al cerrar un menú con Escape, el teclado vuelve al botón que lo abrió, y pulsar otra vez ese botón cierra el menú.' },
    { tipo: 'arreglo', texto: 'Los nombres largos cortados en la portada de las campañas y en la Biblioteca se leen enteros al pasar el ratón; el buscador rápido explica por qué no sale una tirada si no llevas personaje.' },
  ],
} satisfies Novedad;
