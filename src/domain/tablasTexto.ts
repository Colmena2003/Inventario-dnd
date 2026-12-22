// Las tablas que vienen dentro del texto de un rasgo, una dote, una raza o un trasfondo, tal y como las deja el
// importador: una línea de cabecera y una por fila, con las columnas separadas por «|»
//   «Affinity | Spell / Good | cure wounds», «Moon | 1st-Level Spell / Nuitari | Choose two from hex, …»
// Aquí se separan del texto y se reconoce qué columnas nombran conjuros del compendio, para pintarlas como tabla (y los
// conjuros con su icono) en vez de como líneas con barras. Las de «Nivel | Conjuros» las lee conjurosSubclase.ts. Puro.

/** Una tabla del texto, con las líneas que ocupa. */
export interface TablaTexto {
  /** La línea que la encabeza («Alignment Spells»), si la hay. */
  titulo?: string;
  columnas: string[];
  filas: string[][];
  /** Lo que iba en la línea de la cabecera antes de la tabla (un párrafo pegado a ella). */
  antes?: string;
  /** Primera y última línea que ocupa, con el título. */
  desde: number;
  hasta: number;
}

const celdas = (l: string) => l.split('|').map((x) => x.trim());
const esFila = (l: string | undefined) => !!l && / \| /.test(l);

/** La línea de antes de una tabla, si es su título: corta y sin ser un párrafo. */
export function tituloDeTabla(previa: string | undefined): string | undefined {
  const t = previa?.trim();
  return t && t.length <= 60 && !t.includes('|') && !/[.:]$/.test(t) ? t : undefined;
}

/** Todas las tablas de un texto: dos líneas seguidas o más con columnas. */
export function tablasDeTexto(texto: string): TablaTexto[] {
  const lineas = texto.split('\n');
  const r: TablaTexto[] = [];
  for (let i = 0; i < lineas.length; i++) {
    if (!esFila(lineas[i]) || !esFila(lineas[i + 1])) continue;
    let j = i + 1;
    while (esFila(lineas[j + 1])) j++;
    const columnas = celdas(lineas[i]);
    // «… from the Rune Spells table. Rune | Spell»: el párrafo se quedó pegado a la cabecera
    const corte = columnas[0].length > 60 ? columnas[0].lastIndexOf('. ') : -1;
    const antes = corte >= 0 ? columnas[0].slice(0, corte + 1) : undefined;
    if (antes) columnas[0] = columnas[0].slice(corte + 2);
    const titulo = antes ? undefined : tituloDeTabla(lineas[i - 1]);
    r.push({ ...(titulo ? { titulo } : {}), ...(antes ? { antes } : {}), columnas, filas: lineas.slice(i + 1, j + 1).map(celdas), desde: titulo ? i - 1 : i, hasta: j });
    i = j;
  }
  return r;
}

/** Los conjuros que nombra una celda y lo que dice antes de ellos («Choose two from»). */
export interface CeldaConjuros { antes?: string; nombres: string[] }

/**
 * Los conjuros de una celda, o null si no es una lista de conjuros. `existe` dice si un nombre está en el compendio: tienen
 * que estar todos, para no tomar por conjuro una palabra suelta.
 */
export function conjurosDeCelda(celda: string, existe: (nombre: string) => boolean): CeldaConjuros | null {
  const partir = (s: string) => s.replace(/\.$/, '').split(/,\s*(?:(?:and|or)\s+)?|\s+(?:and|or)\s+/).map((x) => x.trim()).filter(Boolean);
  // El nombre entero primero: «protection from evil and good» lleva un «and» dentro
  const leer = (s: string): string[] | null => {
    const entero = s.trim().replace(/\.$/, '');
    if (!entero) return null;
    if (existe(entero)) return [entero];
    const porComas = entero.split(/,\s*(?:(?:and|or)\s+)?/).map((x) => x.trim()).filter(Boolean);
    const l = porComas.flatMap((x) => (existe(x) ? [x] : partir(x)));
    return l.length && l.every(existe) ? l : null;
  };
  const directo = leer(celda);
  if (directo) return { nombres: directo };
  const m = /^(choose \w+ from)\s+(.+)$/i.exec(celda.trim());
  const l = m && leer(m[2]);
  return l ? { antes: m[1], nombres: l } : null;
}

/** Las columnas de la tabla que nombran conjuros: lo dice su cabecera y alguna de sus celdas lo confirma. */
export const columnasDeConjuros = (t: Pick<TablaTexto, 'columnas' | 'filas'>, existe: (nombre: string) => boolean): number[] =>
  t.columnas.map((c, i) => (/spell|cantrip/i.test(c) && t.filas.some((f) => f[i] && conjurosDeCelda(f[i], existe)) ? i : -1)).filter((i) => i >= 0);
