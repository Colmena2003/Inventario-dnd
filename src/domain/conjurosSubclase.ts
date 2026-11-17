// Las listas de conjuros que da una subclase, sacadas de las tablas que trae el texto de sus rasgos en el compendio:
//   «Fiend Expanded Spells / Spell Level | Spells / 1st | burning hands, command»  → lista ampliada: se suman a la
//     lista de la clase y se eligen como cualquier otro (la fila es el nivel de conjuro);
//   «Life Domain Spells / Cleric Level | Spells / 1st | bless, cure wounds»          → siempre preparados al llegar a
//     ese nivel de clase (dominios, juramentos, círculos, subclases de 2024…).
// Puro: el texto entra y salen las filas con los nombres, y aparte se buscan sus fichas en el catálogo.

import type { EntradaConjuro, SubclaseCompendio } from './compendio';

export interface TablaConjuros {
  /** «Fiend Expanded Spells», «Arctic»: la línea que la encabeza, si la hay. */
  titulo?: string;
  /** Lista ampliada (se eligen) o conjuros que se tienen siempre preparados. */
  ampliada: boolean;
  /** «Spell», «Cleric», «Warlock»…: de qué es el nivel de cada fila. */
  columna: string;
  /** Cada fila: su nivel (de conjuro en la ampliada, de clase en la otra) y los nombres en inglés. */
  filas: { nivel: number; nombres: string[] }[];
  /** Primera y última línea del texto que ocupa (con el título), para pintarla en su sitio. */
  desde: number;
  hasta: number;
}

const CABECERA = /^\s*(.+?) Level\s*\|\s*(.*Spells?.*)$/i;
const FILA = /^\s*(\d+)(?:st|nd|rd|th)?\s*\|\s*(.+)$/i;

/** Las tablas de conjuros de un texto, con las líneas que ocupan. */
export function tablasDeConjuros(texto: string): TablaConjuros[] {
  const lineas = texto.split('\n');
  const r: TablaConjuros[] = [];
  for (let i = 0; i < lineas.length; i++) {
    const cab = CABECERA.exec(lineas[i]);
    if (!cab) continue;
    const filas: TablaConjuros['filas'] = [];
    let j = i + 1;
    for (; j < lineas.length; j++) {
      const f = FILA.exec(lineas[j]);
      if (!f) break;
      filas.push({ nivel: Number(f[1]), nombres: f[2].split(',').map((s) => s.trim()).filter(Boolean) });
    }
    if (!filas.length) continue;
    // El título es la línea de antes si es corta y no es un párrafo («Fiend Expanded Spells», «Arctic»)
    const previa = lineas[i - 1]?.trim();
    const conTitulo = !!previa && previa.length <= 60 && !previa.includes('|') && !/[.:]$/.test(previa);
    const columna = cab[1].trim();
    r.push({
      ...(conTitulo ? { titulo: previa } : {}),
      ampliada: /^spell$/i.test(columna) || (conTitulo && /expanded/i.test(previa)),
      columna, filas, desde: conTitulo ? i - 1 : i, hasta: j - 1,
    });
    i = j - 1;
  }
  return r;
}

const clave = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '');

/** La ficha de un conjuro por su nombre en inglés («blindness/deafness»), o undefined si el catálogo no lo tiene. */
export function conjuroPorNombre(conjuros: EntradaConjuro[], nombre: string): EntradaConjuro | undefined {
  const k = clave(nombre);
  return conjuros.find((x) => clave(x.nombre) === k);
}

/** Las tablas de los rasgos de la subclase que ya tiene a ese nivel de clase. */
function tablasDeSubclase(sub: SubclaseCompendio | undefined, nivelClase: number): TablaConjuros[] {
  // Si un rasgo trae varias tablas sin título de «Spells» (las tierras del círculo del druida), son alternativas: no se suman
  return (sub?.rasgos ?? []).filter((r) => r.nivel <= nivelClase).flatMap((r) => {
    const t = tablasDeConjuros(r.descripcion);
    return t.length > 1 ? t.filter((x) => /spells/i.test(x.titulo ?? '')) : t;
  });
}

const fichas = (conjuros: EntradaConjuro[], nombres: string[]) =>
  [...new Set(nombres.map((n) => conjuroPorNombre(conjuros, n)).filter((x): x is EntradaConjuro => !!x))];

/** Los conjuros de la lista ampliada de la subclase hasta ese nivel de conjuro, para añadirlos a los elegibles. */
export function listaAmpliada(conjuros: EntradaConjuro[], sub: SubclaseCompendio | undefined, nivelClase: number, nivelMax: number): EntradaConjuro[] {
  return fichas(conjuros, tablasDeSubclase(sub, nivelClase).filter((t) => t.ampliada).flatMap((t) => t.filas.filter((f) => f.nivel <= nivelMax).flatMap((f) => f.nombres)));
}

/** Los que la subclase da siempre preparados hasta ese nivel de clase. */
export function siemprePreparados(conjuros: EntradaConjuro[], sub: SubclaseCompendio | undefined, nivelClase: number): EntradaConjuro[] {
  return fichas(conjuros, tablasDeSubclase(sub, nivelClase).filter((t) => !t.ampliada).flatMap((t) => t.filas.filter((f) => f.nivel <= nivelClase).flatMap((f) => f.nombres)));
}
