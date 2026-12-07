// La novedad más nueva, sin bajar el registro entero (A5.2, peso de la web): basta para el punto de «hay novedades» de
// Ajustes. Cada archivo de `novedades/` se llama como su id, así que vale con los nombres; el texto de cada una
// (y el registro de antes, `novedades.ts`) solo se trae al abrir el registro.

/** La más nueva de las de antes del 2026-11-30 (`ANTERIORES` en novedades.ts, congeladas). */
const ULTIMA_ANTERIOR = '2026-11-30zr';

const SUELTAS = Object.keys(import.meta.glob('./novedades/*.ts')).map((ruta) => ruta.replace(/^.*\/|\.ts$/g, ''));

/** El id de la novedad más nueva: el mismo que `NOVEDADES[0].id` (novedades.test.ts lo comprueba). */
export const ULTIMA_NOVEDAD = [ULTIMA_ANTERIOR, ...SUELTAS].reduce((a, b) => (b > a ? b : a));
