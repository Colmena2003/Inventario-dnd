// Tablas aleatorias (docs/vtt/ANALISIS.md, A4.3): botín, encuentros, nombres, rumores… Son documentos del diario con
// filas (así se comparten como cualquier documento). Se escriben una fila por línea: «1-2 Goblins», «3 Un lobo», o sin
// números (se numeran solas: 1, 2, 3… y el dado es 1dN). Al tirar, la tirada va al registro con lo que ha salido.

import { CASEROS, crearTirada, total, azar, type EstiloDados, type Tirada } from './dados';
import { parsearFormula } from './dados';
import type { TablaAleatoria } from './tipos';

const FILAS_MAX = 200;

/** Lee las líneas de una tabla. Devuelve la tabla o el motivo si no se entiende. */
export function leerTabla(texto: string, dado?: string): { ok: true; tabla: TablaAleatoria } | { ok: false; motivo: string } {
  const lineas = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lineas.length) return { ok: false, motivo: 'Escribe al menos una fila' };
  if (lineas.length > FILAS_MAX) return { ok: false, motivo: `Como mucho ${FILAS_MAX} filas` };
  const conNumero = lineas.map((l) => l.match(/^(\d+)\s*(?:[-–—]\s*(\d+))?\s*[.:)\-–—]?\s+(.+)$/));
  const numeradas = conNumero.every(Boolean);
  let filas: TablaAleatoria['filas'];
  if (numeradas) {
    filas = conNumero.map((m) => {
      const desde = Number(m![1]), hasta = m![2] ? Number(m![2]) : desde;
      return { desde: Math.min(desde, hasta), hasta: Math.max(desde, hasta), texto: m![3].trim() };
    });
  } else {
    filas = lineas.map((texto, i) => ({ desde: i + 1, hasta: i + 1, texto }));
  }
  filas.sort((a, b) => a.desde - b.desde);
  for (let i = 1; i < filas.length; i++) if (filas[i].desde <= filas[i - 1].hasta) return { ok: false, motivo: `Las filas ${filas[i - 1].desde} y ${filas[i].desde} se pisan` };
  const max = filas[filas.length - 1].hasta;
  const d = (dado?.trim() || `1d${max}`).replace(/\s+/g, '');
  if (!parsearFormula(d, CASEROS)) return { ok: false, motivo: `El dado «${d}» no se entiende` };
  return { ok: true, tabla: { dado: d, filas } };
}

/** El texto con el que se editaría la tabla («1-2 Goblins»). */
export const textoDeTabla = (t: TablaAleatoria) =>
  t.filas.map((f) => `${f.desde === f.hasta ? f.desde : `${f.desde}-${f.hasta}`} ${f.texto}`).join('\n');

/** La fila que corresponde a un resultado (o null si cae en un hueco). */
export const filaDe = (t: TablaAleatoria, n: number) => t.filas.find((f) => n >= f.desde && n <= f.hasta) ?? null;

/** Tira en la tabla: la tirada (para la mesa y el registro) y lo que sale. */
export function tirarEnTabla(
  t: TablaAleatoria, titulo: string, quien: { quien: string; nombre: string; estilo: EstiloDados; privada?: boolean }, generar: (caras: number) => number = azar,
): { tirada: Tirada; texto: string } | null {
  const f = parsearFormula(t.dado, CASEROS);
  if (!f) return null;
  const tirada = crearTirada({ ...quien, seleccion: f.seleccion, modificador: f.modificador, motivo: `${titulo} · tabla`.slice(0, 120) }, generar);
  const fila = filaDe(t, total(tirada));
  return { tirada, texto: fila?.texto ?? `Nada en la tabla para un ${total(tirada)}` };
}
