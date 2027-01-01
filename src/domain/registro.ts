// Registro de partida: el chat de la party. Guarda mensajes (para todos o privados), tiradas de dados (con su
// ataque, para tirar el daño desde el mismo mensaje) y las tarjetas de rasgos y habilidades que se enseñan con el ojo.
// Va dentro del estado de la party como los movimientos: cada anotación es un cambio más (sincro.ts), así
// que quien entra tarde lo ve todo y dos jugadores escribiendo a la vez no se pisan. Las tiradas ocultas
// no se guardan aquí: solo las ve quien las hace (registro local de cofre.tsx).

import { CASEROS, parsearFormula, QUIEN_DM } from './dados';
import type { EntradaRegistro, Estado } from './tipos';

/** Se guardan las últimas; el resto se olvida (el estado viaja entero en cada guardado). */
export const REGISTRO_MAX = 150;
export const MENSAJE_MAX = 500;
/** Lo que cabe en el texto de un rasgo o un objeto: la tabla de Wild Magic Surge pasa de 5500 letras. */
export const DESCRIPCION_MAX = 6000;
/** El de antes: lo guardado entonces puede estar cortado justo ahí. */
export const DESCRIPCION_ANTES = 4000;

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
export type LineaChat = EntradaRegistro & { local?: boolean; destinatario?: string };

/** El chat enseña mensajes, tiradas, tarjetas de habilidades y lanzamientos; las acciones de antes se ignoran. */
export const seEnsena = (l: EntradaRegistro) => l.tipo === 'mensaje' || l.tipo === 'tirada' || l.tipo === 'habilidad' || l.tipo === 'lanzamiento' || l.tipo === 'aplicacion' || l.tipo === 'pedida';

/** A quién va una entrada privada: un mensaje o una tirada privados, o una tirada pedida solo para el DM. Null si es para todos. */
export const privadaPara = (l: EntradaRegistro): string | null =>
  (l.tipo === 'mensaje' ? l.para ?? null : l.tipo === 'tirada' ? l.tirada.para ?? null : l.tipo === 'pedida' && l.oculta ? QUIEN_DM : null);

/** Lo privado solo lo ven quien lo escribe y a quien va. `yo`: el id del personaje de este navegador o «dm». */
export const puedeVer = (l: EntradaRegistro, yo?: string) => { const para = privadaPara(l); return !para || para === yo || l.quien === yo; };

/** Lo que enseña el chat en orden de llegada (el más viejo arriba): el registro y las tiradas ocultas de aquí. */
export function lineasChat(e: Estado, locales: LineaChat[] = [], yo?: string, max = REGISTRO_MAX): LineaChat[] {
  const visibles = (e.registro ?? []).filter((l) => seEnsena(l) && puedeVer(l, yo)).map((l): LineaChat => {
    if (l.tipo !== 'mensaje' || !l.para || !l.rasgo) return l;
    // La privacidad se resuelve con el remitente real antes de mostrar el personaje dueño del rasgo.
    return { id: l.id, fecha: l.fecha, tipo: 'habilidad', quien: l.rasgo.personajeId, autor: l.rasgo.nombrePersonaje,
      habilidad: l.rasgo.habilidad, destinatario: l.para };
  });
  return [...visibles, ...locales].sort((a, b) => a.fecha - b.fecha).slice(-max);
}

// ── Lo que se escribe en el chat ───────────────────────────────────

export type Comando =
  | { tipo: 'tirada'; formula: string; motivo?: string; oculta: boolean }
  /** `a`: el nombre escrito tras «/w», aún sin buscar entre los personajes. */
  | { tipo: 'mensaje'; texto: string; emote?: boolean; a?: string }
  | { tipo: 'error'; motivo: string }
  | { tipo: 'nada' };

const AYUDA_COMANDOS = 'No conozco ese comando. Prueba /r 1d20+5 (tirar), /ro (tirada oculta), /w Nombre texto (privado) o /me (acción)';

/** La tirada que empieza el texto: la fórmula más larga que se entienda como dados; lo que sigue es el motivo. */
function tiradaAlPrincipio(t: string, oculta: boolean): Comando | null {
  const palabras = t.split(/\s+/);
  for (let n = Math.min(palabras.length, 8); n >= 1; n--) {
    const f = palabras.slice(0, n).join('');
    if (parsearFormula(f, CASEROS)) return { tipo: 'tirada', formula: f, motivo: palabras.slice(n).join(' ').slice(0, 80) || undefined, oculta };
  }
  return null;
}

/**
 * Lo escrito en la barra del registro. Si empieza por dados («1d20+5 Percepción», también caseros como 1d7), se
 * tiran; si no, es un mensaje a la mesa. «/r» fuerza una tirada y «/ro» la hace oculta; «/w Nombre texto» es un
 * mensaje privado y «/me» una acción. Con `soloChat` (la pestaña de chat), los dados solo se tiran con «/r».
 */
export function parsearComando(texto: string, oculta = false, soloChat = false): Comando {
  const t = texto.trim();
  if (!t) return { tipo: 'nada' };
  const m = /^\/(\w+)\s*(.*)$/s.exec(t);
  if (!m) return (soloChat ? null : tiradaAlPrincipio(t, oculta)) ?? { tipo: 'mensaje', texto: t.slice(0, MENSAJE_MAX) };
  const orden = m[1].toLowerCase();
  const resto = m[2].trim();
  if (['r', 'tirar', 'roll', 'ro'].includes(orden)) {
    return tiradaAlPrincipio(resto, oculta || orden === 'ro') ?? { tipo: 'error', motivo: 'Esa tirada no se entiende: escribe dados como 1d20+5 Percepción o caseros (1d7, 3d30)' };
  }
  if (orden === 'me') return resto ? { tipo: 'mensaje', texto: resto.slice(0, MENSAJE_MAX), emote: true } : { tipo: 'nada' };
  if (orden === 'w' || orden === 'susurro') {
    const p = /^(\S+)\s+(.+)$/s.exec(resto);
    return p ? { tipo: 'mensaje', texto: p[2].slice(0, MENSAJE_MAX), a: p[1] } : { tipo: 'error', motivo: 'Escribe a quién y qué: /w Nombre tu mensaje' };
  }
  return { tipo: 'error', motivo: AYUDA_COMANDOS };
}
