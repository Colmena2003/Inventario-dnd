// Registro de partida: el chat de la party. Guarda mensajes, tiradas (con su ataque, para tirar el daño
// desde el mismo mensaje), tarjetas de habilidades y acciones (daño, curación, usar, comer, descansar).
// Va dentro del estado de la party como los movimientos: cada anotación es un cambio más (sincro.ts), así
// que quien entra tarde lo ve todo y dos jugadores escribiendo a la vez no se pisan. Las tiradas ocultas
// no se guardan aquí: solo las ve quien las hace (registro local de cofre.tsx).

import { nombreDe, primerNombre } from './reglas';
import { parsearFormula } from './dados';
import type { EntradaRegistro, Estado, Movimiento } from './tipos';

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

/** Una línea del chat: una entrada del registro o algo que ya estaba en otro historial (movimientos, monedas). */
export type LineaChat = EntradaRegistro & { local?: boolean };

const movimiento = (e: Estado, m: Movimiento): LineaChat => ({
  id: `mov:${m.id}`, fecha: m.fecha, autor: m.actor, tipo: 'accion', icono: 'uso',
  quien: e.personajes.find((p) => primerNombre(p.nombre) === m.actor)?.id,
  texto: `${m.cantidad > 1 ? `${m.cantidad} × ` : ''}${m.objetoNombre}: ${primerNombre(nombreDe(e, m.origen))} → ${primerNombre(nombreDe(e, m.destino))}`,
});

/**
 * Todo lo que enseña el chat en orden de llegada (el más viejo arriba): el registro, los movimientos de
 * objetos, el historial de monedas y las tiradas ocultas de este navegador.
 */
export function lineasChat(e: Estado, locales: LineaChat[] = [], max = REGISTRO_MAX): LineaChat[] {
  const monedas: LineaChat[] = (e.registroMonedas ?? []).map((m) => ({
    id: `mon:${m.id}`, fecha: m.fecha, autor: m.actor, tipo: 'accion', icono: 'uso', texto: m.texto,
    quien: e.personajes.find((p) => primerNombre(p.nombre) === m.actor)?.id,
  }));
  const todas = [...(e.registro ?? []), ...e.movimientos.map((m) => movimiento(e, m)), ...monedas, ...locales];
  return todas.sort((a, b) => a.fecha - b.fecha).slice(-max);
}

// ── Lo que se escribe en el chat ───────────────────────────────────

export type Comando =
  | { tipo: 'mensaje'; texto: string; emote?: boolean }
  | { tipo: 'tirada'; formula: string; motivo?: string; oculta: boolean }
  | { tipo: 'error'; motivo: string }
  | { tipo: 'nada' };

/**
 * Lo escrito en el chat: un mensaje, «/me saluda» (en tercera persona), «/r 2d6+3 Fuego» (tirada con su
 * motivo) o «/ro 1d20» (tirada oculta, solo para quien la hace).
 */
export function parsearComando(texto: string): Comando {
  const t = texto.trim();
  if (!t) return { tipo: 'nada' };
  const m = /^\/(\w+)\s*(.*)$/s.exec(t);
  if (!m) return { tipo: 'mensaje', texto: t.slice(0, MENSAJE_MAX) };
  const [, orden, resto] = m;
  const o = orden.toLowerCase();
  if (o === 'me' || o === 'yo') return resto.trim() ? { tipo: 'mensaje', texto: resto.trim().slice(0, MENSAJE_MAX), emote: true } : { tipo: 'nada' };
  if (o === 'r' || o === 'tirar' || o === 'ro' || o === 'roll') {
    // La fórmula es lo primero que se entiende como dados; lo que sigue es el motivo
    const palabras = resto.trim().split(/\s+/);
    for (let n = palabras.length; n >= 1; n--) {
      const f = palabras.slice(0, n).join('');
      if (parsearFormula(f)) {
        const motivo = palabras.slice(n).join(' ').slice(0, 80) || undefined;
        return { tipo: 'tirada', formula: f, motivo, oculta: o === 'ro' };
      }
    }
    return { tipo: 'error', motivo: 'Escribe los dados así: /r 1d20+5 Percepción' };
  }
  return { tipo: 'error', motivo: `No conozco /${orden}. Prueba /r 2d6+3, /ro 1d20 (oculta) o /me…` };
}
