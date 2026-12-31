// Las fichas del tablero (B2, docs/vtt/ANALISIS.md; docs/archivo/PC1-MESA.md, M-2). Una ficha es un actor puesto
// en una escena: un personaje o una criatura en combate (una instancia, encuentro.ts). La ficha solo guarda DÓNDE está y
// cómo se pone en el mapa; lo demás (nombre, vida, condiciones, tamaño, token) sale del actor (actor.ts), así que herir a
// «Lobo 2» en la pantalla de combate cambia su ficha del mapa sin tocar nada aquí.
//
// Reglas:
//   · un actor está como mucho una vez en cada escena;
//   · las pone, quita, esconde y bloquea el Máster; un jugador solo mueve las de sus personajes, si no están bloqueadas
//     y el Máster no ha parado el movimiento (`pausa` en la fila `mesa`);
//   · la posición va en casillas (la esquina de arriba a la izquierda de lo que ocupa), así la ficha sigue en su sitio
//     aunque el Máster cambie la cuadrícula; puede ir en media casilla (una criatura diminuta);
//   · lo que los jugadores no deben ver no se les manda (supabase/17-fichas.sql): una ficha escondida, la de una escena
//     preparada o la de una criatura oculta.
//
// Se guardan en su tabla, e_fichas (tablas.ts); las acciones, en accionesMesa.ts. Puro.

import { actorDe } from './actor';
import { escena, escenasDe } from './escenas';
import type { Estado } from './tipos';

export interface Ficha {
  id: string;
  escenaId: string;
  /** El personaje o la instancia (criatura en combate) que es. */
  actorId: string;
  /** Casillas desde la esquina de arriba a la izquierda del mapa (múltiplos de media casilla). */
  x: number;
  y: number;
  /** Pies por encima del suelo (volando, levitando, en lo alto de una escalera). Sin ella, en el suelo. */
  altura?: number;
  /** En la capa del Máster: solo la ve él (una emboscada, un PNJ que aún no ha salido). */
  oculta?: true;
  /** Nadie la mueve sin quitarle el bloqueo (ni el Máster por descuido). */
  bloqueada?: true;
  /**
   * Lo que ocupa, en casillas, si el Máster lo ha cambiado (un ogro de 10 × 10 pies a 15 × 15, una carreta de 5 × 10…).
   * Sin él, lo que dice el espacio de su criatura o personaje. Ancho y alto pueden ser distintos: la imagen se estira.
   */
  tam?: { ancho: number; alto: number };
  /** Grados que el Máster la ha girado (asa de arriba a la derecha, como en Roll20). Gira la imagen, no la vida ni la CA. */
  giro?: number;
  /**
   * Es un objeto del mapa (piezas.ts), no un personaje ni una criatura: una imagen que solo mueve el Máster. `encima`:
   * tapa a las fichas. `tam` es siempre suyo y va, como su sitio, en centésimas de casilla.
   */
  pieza?: { url: string; nombre: string; encima?: true; /** Solo sale en estos momentos de la escena (momentos.ts); sin lista, en todos. */ momentos?: string[]; /** Cuál tapa a cuál: el más alto, encima; sin él, 0 y manda el orden en que se pusieron. */ orden?: number };
  creada: number;
  actualizada: number;
}

/** Lo que se pone al soltar fichas. */
export interface NuevaFicha {
  fichaId: string;
  actorId: string;
  x: number;
  y: number;
  oculta?: boolean;
  /** Como estaba al guardar su encuentro (encuentrosPreparados.ts). */
  altura?: number;
  tam?: { ancho: number; alto: number };
  giro?: number;
}

/** Un movimiento. `altura` null la deja en el suelo; sin ella, como estaba. */
export interface MovimientoFicha {
  fichaId: string;
  x: number;
  y: number;
  altura?: number | null;
  /**
   * Por dónde ha ido (M-7): las casillas de su ruta, sin la de salida, en el orden en que las pisa. Con ella se mira que
   * no cruce ningún muro; sin ella, el camino recto. No se guarda.
   */
  ruta?: { x: number; y: number }[];
}

/** Lo que el Máster cambia de varias fichas a la vez. */
export interface CambiosFichas {
  oculta?: boolean;
  bloqueada?: boolean;
  /** null: al suelo. */
  altura?: number | null;
  /** En casillas; null: vuelve a su tamaño (el del espacio de su criatura o personaje). */
  tam?: { ancho: number; alto: number } | null;
  /** Grados; null o 0: derecha. */
  giro?: number | null;
  /** Al estirarla desde un asa de la izquierda o de arriba, la esquina se mueve: su sitio nuevo (casillas). */
  x?: number;
  y?: number;
}

/** El giro guardado: de 0 a 359, en grados enteros; 0 no se guarda. */
export const giroNormal = (g: number | null | undefined): number | undefined => {
  if (g == null || !Number.isFinite(g)) return undefined;
  const n = ((Math.round(g) % 360) + 360) % 360;
  return n || undefined;
};

/** Lo más grande que el Máster puede hacer una ficha, en casillas por lado (100 pies). */
export const TAM_MAX = 20;

/** Por qué no vale ese tamaño (null si vale): de media casilla a TAM_MAX, en medias casillas. */
export function motivoTam(t: { ancho: number; alto: number } | null | undefined): string | null {
  if (t == null) return null;
  const bien = (n: number) => Number.isFinite(n) && n >= 0.5 && n <= TAM_MAX && Number.isInteger(n * 2);
  return bien(t.ancho) && bien(t.alto) ? null : `El tamaño va de 2,5 a ${TAM_MAX * PIES_CASILLA} pies por lado, de 2,5 en 2,5`;
}

/** Pies de una casilla. */
export const PIES_CASILLA = 5;
/**
 * Lo más lejos que se puede poner una ficha (en casillas): un mapa de 8000 px a 10 px por casilla. Es solo el tope de
 * seguridad; al soltarlas, la pantalla las deja dentro del lienzo de la escena (`dentroDelLienzo`).
 */
export const POSICION_MAX = 1000;
export const ALTURA_MAX = 10000;
/** Fichas de una vez (soltar un grupo, mover una selección). */
export const FICHAS_DE_GOLPE = 100;
/** Fichas en una escena: lo que el lienzo aguanta a 60 fps (M-1, punto 8). */
export const FICHAS_POR_ESCENA = 200;

export const fichasDe = (e: Estado): Ficha[] => e.fichas ?? [];
export const ficha = (e: Estado, id: string): Ficha | undefined => fichasDe(e).find((f) => f.id === id);
/** Las fichas de personajes y criaturas de una escena. Los objetos del mapa no son fichas para las reglas: `piezasDeEscena`. */
export const fichasDeEscena = (e: Estado, escenaId: string | undefined): Ficha[] => (escenaId ? fichasDe(e).filter((f) => f.escenaId === escenaId && !f.pieza) : []);

/** La ficha de ese actor en esa escena, si la tiene. */
export const fichaDeActor = (e: Estado, escenaId: string, actorId: string) => fichasDe(e).find((f) => f.escenaId === escenaId && f.actorId === actorId);

/** A media casilla. */
export const aMedia = (v: number) => Math.round(v * 2) / 2;

/** Por qué no vale esa posición (null si vale). */
export function motivoPosicion(x: number, y: number): string | null {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return 'Esa posición no es un número';
  if (Math.abs(x) > POSICION_MAX || Math.abs(y) > POSICION_MAX) return 'Esa posición se sale del tablero';
  return null;
}

/** Los bordes del lienzo en casillas, contadas desde el origen de la cuadrícula (donde está la casilla 0, 0). */
export interface LimitesLienzo { x0: number; y0: number; x1: number; y1: number }

/** Los bordes del lienzo de una escena (su tamaño en píxeles, lo que mide una casilla y el desplazamiento de la rejilla). */
export function limitesLienzo(v: { ancho: number; alto: number; pxCasilla: number; dx?: number; dy?: number }): LimitesLienzo {
  const dx = v.dx ?? 0, dy = v.dy ?? 0;
  // (+ 0: sin desplazamiento, 0 y no -0)
  return { x0: -dx / v.pxCasilla + 0, y0: -dy / v.pxCasilla + 0, x1: (v.ancho - dx) / v.pxCasilla, y1: (v.alto - dy) / v.pxCasilla };
}

/**
 * La posición más cercana con la ficha entera dentro del lienzo, en su paso (1 casilla, o 0,5 las diminutas). Si la
 * ficha no cabe, se queda pegada arriba a la izquierda.
 */
export function dentroDelLienzo(x: number, y: number, tam: { ancho: number; alto: number }, l: LimitesLienzo, paso = 1): { x: number; y: number } {
  const eje = (v: number, desde: number, hasta: number, lado: number) => {
    const min = Math.ceil(desde / paso - 1e-9) * paso;
    const max = Math.max(min, Math.floor((hasta - lado) / paso + 1e-9) * paso);
    return Math.min(max, Math.max(min, v)) + 0;
  };
  return { x: eje(x, l.x0, l.x1, tam.ancho), y: eje(y, l.y0, l.y1, tam.alto) };
}

export function motivoAltura(a: number | null | undefined): string | null {
  if (a == null) return null;
  if (!Number.isFinite(a) || a < 0 || a > ALTURA_MAX) return `La altura va de 0 a ${ALTURA_MAX} pies`;
  return null;
}

/** La ficha es de uno de los personajes de ese jugador. */
export const esSuya = (f: Pick<Ficha, 'actorId'>, personajes: readonly string[]) => personajes.includes(f.actorId);

/** El nombre de la ficha: el de su actor («Lobo 2»), o «Una ficha» si ya no está. */
export function nombreFicha(e: Estado, f: Pick<Ficha, 'actorId'>): string {
  return actorDe(e, f.actorId)?.nombre ?? 'Una ficha';
}

/**
 * Por qué no puede mover esa ficha quien la mueve (null si puede). El Máster mueve cualquiera que no esté bloqueada;
 * un jugador, la de sus personajes, si el Máster no ha parado el movimiento.
 */
export function motivoMover(e: Estado, f: Ficha, quien: { esDm: boolean; personajes: readonly string[] }): string | null {
  if (f.bloqueada) return `${nombreFicha(e, f)} está bloqueada`;
  if (quien.esDm) return null;
  if (!esSuya(f, quien.personajes)) return 'Solo mueves la ficha de tu personaje';
  if (e.mesa?.pausa) return 'El Máster ha parado el movimiento';
  return null;
}

/**
 * Lo que ocupa una ficha en casillas (ancho y alto): su espacio en pies entre 5, como mínimo media casilla (las
 * diminutas comparten casilla).
 */
export function casillasDe(e: Estado, f: Pick<Ficha, 'actorId'> & { tam?: Ficha['tam'] }): { ancho: number; alto: number } {
  // El que ha puesto el Máster manda sobre el de su espacio
  if (f.tam && !motivoTam(f.tam)) return { ancho: f.tam.ancho, alto: f.tam.alto };
  const esp = actorDe(e, f.actorId)?.espacio;
  const lado = (pies?: number) => Math.max(0.5, aMedia((pies ?? PIES_CASILLA) / PIES_CASILLA));
  return { ancho: lado(esp?.ancho), alto: lado(esp?.largo) };
}

/**
 * Si los jugadores ven la ficha: no si está escondida, si su escena está preparada o si es de una criatura oculta. La
 * misma regla escribe la columna `acceso` de su fila (tablas.ts), que es lo que mira el servidor.
 */
export function fichaALaVista(e: Estado, f: Ficha): boolean {
  if (f.oculta) return false;
  const x = escena(e, f.escenaId);
  if (!x?.visible || (f.pieza?.momentos && !f.pieza.momentos.includes(x.momento ?? ''))) return false;
  const i = (e.instancias ?? []).find((y) => y.id === f.actorId);
  return !i?.oculta;
}

/** Está en otro plano (Banishment, Maze): mientras dure el efecto, su ficha no está en el mapa. Al acabar reaparece donde estaba. */
export const enOtroPlano = (e: Estado, actorId: string): boolean =>
  !!(e.personajes.find((x) => x.id === actorId) ?? e.instancias?.find((x) => x.id === actorId))?.efectos?.some((ef) => ef.fuera);

/** Las fichas de la escena con su actor todavía en la campaña (una criatura retirada no se pinta), aunque esté en otro plano. */
export function fichasConActor(e: Estado, escenaId: string | undefined): Ficha[] {
  return fichasDeEscena(e, escenaId).filter((f) => !!actorDe(e, f.actorId));
}
/** Las que están de verdad en el mapa: ocupan sitio, las pillan las áreas y se les puede apuntar. */
export const fichasVivas = (e: Estado, escenaId: string | undefined): Ficha[] => fichasConActor(e, escenaId).filter((f) => !enOtroPlano(e, f.actorId));

/** Sin las fichas de escenas que ya no existen. */
export function sinFichasHuerfanas(e: Estado): Ficha[] {
  const quedan = new Set(escenasDe(e).map((x) => x.id));
  return fichasDe(e).filter((f) => quedan.has(f.escenaId));
}

/**
 * La primera posición libre cerca de (x, y) para soltar varias a la vez: en espiral, sin pisar lo que ya ocupa otra
 * ficha de la escena ni lo que acaba de soltarse. Todo en casillas.
 */
export function colocarCerca(
  ocupadas: { x: number; y: number; ancho: number; alto: number }[],
  x: number, y: number, tam: { ancho: number; alto: number },
): { x: number; y: number } {
  const choca = (px: number, py: number) => ocupadas.some((o) => px < o.x + o.ancho && o.x < px + tam.ancho && py < o.y + o.alto && o.y < py + tam.alto);
  const bx = aMedia(x), by = aMedia(y);
  if (!choca(bx, by)) return { x: bx, y: by };
  for (let r = 1; r <= 30; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (!choca(bx + dx, by + dy)) return { x: bx + dx, y: by + dy };
      }
    }
  }
  return { x: bx, y: by };
}
