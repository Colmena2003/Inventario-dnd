import type { Novedad } from '../novedades';

export default {
  id: '2026-12-24-1215',
  titulo: 'Tu personaje en un texto, para dárselo a una IA',
  cambios: [
    { tipo: 'nuevo', texto: 'En tu ficha, junto al lápiz, un botón saca tu personaje entero en texto: clase, características, habilidades, rasgos, dotes, conjuros y objetos, con lo que hacen y los números ya calculados. Se copia o se descarga en un .txt.' },
    { tipo: 'nuevo', texto: 'Para el Máster: el mismo botón bajo los retratos del Cofre, y en «Grupo» y «Encuentros» de la Mesa, saca a todo el grupo con su poder delante (PV, CA, daño, salvaciones, espacios, quién cura y cuentas de dificultad de 2014 y 2024), para pedirle a una IA encuentros equilibrados. Si alguien falta ese día, pulsa en su retrato y no sale.' },
    { tipo: 'nuevo', texto: 'Los conjuros oficiales van sin su descripción, que la IA ya conoce, y solo se describen los objetos que llevas equipados. Los demás salen en la lista.' },
  ],
} satisfies Novedad;
