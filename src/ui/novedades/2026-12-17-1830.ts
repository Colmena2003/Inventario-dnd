import type { Novedad } from '../novedades';

export default {
  id: '2026-12-17-1830',
  titulo: 'Atacar cuenta cómo está el objetivo, y los conjuros van más rápido',
  cambios: [
    { tipo: 'arreglo', texto: 'Tus ataques con arma y con conjuro ya cuentan cómo está el objetivo: ventaja contra alguien paralizado, aturdido, apresado, cegado o derribado a 5 pies; desventaja si está invisible o derribado más lejos. Antes solo lo hacían las criaturas.' },
    { tipo: 'nuevo', texto: 'A 5 pies de alguien paralizado o inconsciente, si impactas es crítico: el daño sale ya doblado.' },
    { tipo: 'arreglo', texto: 'Esquivar ya funciona: hasta tu próximo turno te atacan con desventaja y tienes ventaja en las salvaciones de Destreza.' },
    { tipo: 'arreglo', texto: 'Las criaturas disparan con desventaja a lo lejos o con un enemigo pegado, y los muros te dan cobertura contra ellas.' },
    { tipo: 'nuevo', texto: 'La ficha del arma, el diálogo del conjuro y el registro dicen por qué hay ventaja o desventaja.' },
    { tipo: 'nuevo', texto: 'Al lanzar un conjuro en la Mesa sale ya elegido el objetivo que marcaste con T (o el único enemigo que haya), y ves a cuántos pies está cada uno y si llegas.' },
    { tipo: 'nuevo', texto: 'Tras un conjuro de ataque, si impacta, tirar el daño y aplicarlo salen encima de la barra, como con las armas, sin abrir el registro.' },
  ],
} satisfies Novedad;
