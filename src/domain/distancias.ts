// Las distancias de la app van siempre en pies, como en el manual: «60 pies», «Personal (cono de 15 pies)».
// Lo guardado antes en metros (alcances «18 m», distancias de armas «6/18 m», visión en la oscuridad 18) se pasa a
// pies al migrar (objetos.ts) y, por si llega texto antiguo de otro cliente, también al enseñarlo.

/** 1,5 m son 5 pies: se redondea al pie, que es como vienen en los manuales (18 m → 60). */
export const piesDe = (metros: number) => Math.round(metros / 0.3);

// Un número suelto (no el 8 de «2d8») seguido de la unidad sin más letras detrás (no la «m» de «2d8 más»).
const NUM = String.raw`(?<![\p{L}\d.,])(\d+(?:[.,]\d+)?)`;
const FIN = String.raw`(?![\p{L}\d])`;
const numero = (s: string) => Number(s.replace(',', '.'));

/**
 * Cambia a pies las distancias en metros de un texto: «18 m» → «60 pies», «6/18 m» → «20/60 pies»,
 * «1,5 km» → «1 milla». Lo que ya está en pies, o no es una distancia, se queda igual.
 */
export function textoEnPies(s: string): string {
  return s
    .replace(new RegExp(`${NUM}\\s?km${FIN}`, 'gu'), (_m, n: string) => {
      const millas = Math.round((numero(n) / 1.5) * 10) / 10;
      return `${String(millas).replace('.', ',')} ${millas === 1 ? 'milla' : 'millas'}`;
    })
    .replace(new RegExp(`${NUM}\\s?/\\s?(\\d+(?:[.,]\\d+)?)\\s?m${FIN}`, 'gu'), (_m, a: string, b: string) => `${piesDe(numero(a))}/${piesDe(numero(b))} pies`)
    .replace(new RegExp(`${NUM}\\s?m${FIN}`, 'gu'), (_m, n: string) => `${piesDe(numero(n))} pies`);
}
