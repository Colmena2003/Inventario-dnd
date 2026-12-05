import type { Novedad } from '../novedades';

export default {
  id: '2026-12-05-1849',
  titulo: 'Más arreglos: secretos, magia y subir de nivel',
  cambios: [
    { tipo: 'arreglo', texto: 'Pedirle a otro jugador un objeto sin identificar ya no destapa lo que es: la petición enseña su aspecto («Frasco turbio»), no su nombre ni su rareza.' },
    { tipo: 'arreglo', texto: 'En el tablero de investigación, «Traer» de la Biblioteca ya no enseña los objetos que otro jugador ha ocultado o guarda en su bolsa privada.' },
    { tipo: 'arreglo', texto: 'Un jugador ya no puede borrar ni contar encuentros de las criaturas del bestiario del Máster.' },
    { tipo: 'arreglo', texto: 'Caballero sobrenatural y Embaucador arcano lanzan sus conjuros con Inteligencia: ya tienen CD y ataque de conjuro.' },
    { tipo: 'arreglo', texto: 'Subir de nivel usa la edición del personaje: un mago de 2014 en una campaña de 2024 sigue subiendo como mago de 2014.' },
  ],
} satisfies Novedad;
