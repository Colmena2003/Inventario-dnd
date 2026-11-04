// Registro de partida: el chat de la party. Solo guarda tiradas de dados (con su ataque, para tirar el daño
// desde el mismo mensaje) y las tarjetas de rasgos y habilidades que se enseñan con el ojo.
// Va dentro del estado de la party como los movimientos: cada anotación es un cambio más (sincro.ts), así
// que quien entra tarde lo ve todo y dos jugadores escribiendo a la vez no se pisan. Las tiradas ocultas
// no se guardan aquí: solo las ve quien las hace (registro local de cofre.tsx).

import { CASEROS, parsearFormula } from './dados';
import type { EntradaRegistro, Estado } from './tipos';

/** Se guardan las últimas; el resto se olvida (el estado viaja entero en cada guardado). */
export const REGISTRO_MAX = 150;
export const MENSAJE_MAX = 1000;
export const DESCRIPCION_MAX = 4000;

export type NuevaEntrada = EntradaRegistro extends infer T ? (T extends EntradaRegistro ? Omit<T, 'id' | 'fecha'> : never) : never;

/** Lo que se escribe sin decir quién: firma el jugador que maneja la app. */
export type EntradaSinFirma = NuevaEntrada extends infer T ? (T extends NuevaEntrada ? Omit<T, 'autor' | 'quien'> & { autor?: string; quien?: string } : never) : never;

export function crearEntrada(datos: NuevaEntrada, fecha = Date.now()): EntradaRegistro {
  return { ...datos, id: crypto.randomUUID(), fecha } as EntradaRegistro;
}

/** Añade una entrada (ya creada, con su id) al principio y olvida las más viejas. Si ya está, no la repite. */
export function anotar(e: Estado, entrada: EntradaRegistro): Estado {
  const lista = e.registro ?? [];
  if (lista.some((x) => x.id === entrada.id)) return e;
  return { ...e, registro: [entrada, ...lista].slice(0, REGISTRO_MAX) };
}

export const vaciarRegistro = (e: Estado): Estado => ({ ...e, registro: [] });

/** El daño ya tirado desde el mensaje de un ataque. */
export const respuestas = (lista: EntradaRegistro[], id: string) => lista.filter((x) => x.tipo === 'tirada' && x.respondeA === id);

// ── Lo que enseña el chat ──────────────────────────────────────────

/** Una línea del chat: una entrada del registro (las ocultas de este navegador llevan `local`). */
export type LineaChat = EntradaRegistro & { local?: boolean };

/** El chat enseña tiradas, tarjetas de habilidades y lanzamientos; los mensajes y acciones de antes se ignoran. */
export const seEnsena = (l: EntradaRegistro) => l.tipo === 'tirada' || l.tipo === 'habilidad' || l.tipo === 'lanzamiento';

/** Lo que enseña el chat en orden de llegada (el más viejo arriba): el registro y las tiradas ocultas de aquí. */
export function lineasChat(e: Estado, locales: LineaChat[] = [], max = REGISTRO_MAX): LineaChat[] {
  return [...(e.registro ?? []).filter(seEnsena), ...locales].sort((a, b) => a.fecha - b.fecha).slice(-max);
}

// ── Lo que se escribe en el chat ───────────────────────────────────

export type Comando =
  | { tipo: 'tirada'; formula: string; motivo?: string; oculta: boolean }
  | { tipo: 'error'; motivo: string }
  | { tipo: 'nada' };

/**
 * Lo escrito en la barra del registro, que solo tira dados: «1d20+5 Percepción» (la fórmula y luego el
 * motivo). Admite dados caseros (1d7, 3d30), como las tiradas de objetos. También vale con «/r» delante, y «/ro …» la hace oculta (solo para quien la tira).
 */
export function parsearComando(texto: string, oculta = false): Comando {
  let t = texto.trim();
  if (!t) return { tipo: 'nada' };
  const m = /^\/(\w+)\s*(.*)$/s.exec(t);
  if (m) {
    const o = m[1].toLowerCase();
    if (!['r', 'tirar', 'roll', 'ro'].includes(o)) return { tipo: 'error', motivo: 'El registro solo guarda tiradas: escribe dados como 1d20+5 Percepción o caseros (1d7, 3d30)' };
    if (o === 'ro') oculta = true;
    t = m[2].trim();
  }
  // La fórmula es lo primero que se entiende como dados; lo que sigue es el motivo
  const palabras = t.split(/\s+/);
  for (let n = palabras.length; n >= 1; n--) {
    const f = palabras.slice(0, n).join('');
    if (parsearFormula(f, CASEROS)) return { tipo: 'tirada', formula: f, motivo: palabras.slice(n).join(' ').slice(0, 80) || undefined, oculta };
  }
  return { tipo: 'error', motivo: 'El registro solo guarda tiradas: escribe dados como 1d20+5 Percepción o caseros (1d7, 3d30)' };
}
