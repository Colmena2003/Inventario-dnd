// Los conjuros y rasgos que teletransportan («you teleport up to 30 feet to an unoccupied space»): hasta dónde y a quién. Al
// usarlos en la mesa se elige la casilla en el mapa (mesa/AreaMesa.tsx). No gasta movimiento, no lo para un muro y no da
// ataques de oportunidad. Lo mismo para el rasgo que mueve la ficha sin gastar movimiento (Rabbit Hop, la zancada del
// cambiante): `mueve` en su tarjeta.

import { casillasDe, fichaDeActor, fichasVivas } from './fichas';
import { piesEntreCasillas, reglasMesaDe } from './reglasMesa';
import type { Estado, HabilidadCriatura, Movimiento5e } from './tipos';

export interface Teletransporte {
  pies: number;
  /** Se mueve el objetivo, no quien lo usa (Torcer el espacio). */
  objetivo?: true;
  /** No se teletransporta, se mueve: a un jugador lo para un muro. */
  andando?: true;
}

/** Los que lo dicen de otra manera, o que hablan de teletransporte sin que lo haga quien los usa (null). */
const PROPIOS: Record<string, Teletransporte | null> = {
  'Dimension Door': { pies: 500 },
  'Thunder Step': { pies: 90 },
  // A 5 pies de uno de los objetivos (o del enemigo herido), que están a 30 como mucho
  'Steel Wind Strike': { pies: 35 },
  Bloodthirst: { pies: 35 },
  'Improved Shadow Step': { pies: 60 },
  'Vortex Warp': { pies: 90, objetivo: true },
  Scatter: { pies: 120, objetivo: true },
  // Hasta quien lleva el talismán, en el mismo plano: sin tope de distancia en la mesa
  'Bond of the Talisman': { pies: 5000 },
  // Cambia de sitio con su mascota, a 60 pies
  'Strixhaven Mascot': { pies: 60 },
  // La tirada de la tabla dice si pasa
  'Wild Surge': null, 'Wild Magic Surge': null, 'Reality Break': null,
};

const SUYO = /\b(?:you|vanish)\b(?:(?!\b(?:creature|target|echo|weapon|it)\b)[^.\n]){0,70}?\bteleport (?:up to (\d+) feet|to an unoccupied space (?:that )?you can see within (\d+) feet)/i;

export function teletransporteDe(nombre: string, descripcion?: string, mueve?: number): Teletransporte | null {
  if (mueve) return { pies: mueve, andando: true };
  // «Steel Wind Strike: Atacar», «Misty Step (2)»: por el nombre de delante
  const n = nombre.split(/: | \(/)[0];
  if (n in PROPIOS) return PROPIOS[n];
  const m = descripcion?.match(SUYO);
  return m ? { pies: Number(m[1] ?? m[2]) } : null;
}

/** «The arcanaloth magically teleports, along with any equipment…, up to 60 feet», «teleports to an unoccupied space it can see within 30 feet»; no «uses Teleport», «can teleport the target» ni «can't teleport». */
const DE_CRIATURA = /(?<!\b(?:uses|can't) )\bteleports?\b(?! (?:the target|into|inside)\b)([^.]*)/i;

/** Los pies que salta una criatura al usar esa acción suya; null si no se teletransporta. La de un ataque («after the attack hits or misses, the fiend can magically teleport») la mueve el Máster, si quiere. */
export function saltoDeCriatura(h: Pick<HabilidadCriatura, 'tipo' | 'descripcion' | 'ataque'>): number | null {
  if (h.tipo === 'rasgo' || h.ataque?.tirada) return null;
  const resto = DE_CRIATURA.exec(h.descripcion ?? '')?.[1];
  // «Along with a willing creature within 5 feet of it, up to 30 feet»: la distancia es la mayor
  const pies = [...(resto ?? '').matchAll(/\b(?:up to|within) (\d+) feet/gi)].map((m) => Number(m[1]));
  return pies.length ? Math.max(...pies) : null;
}

export interface MovimientoCriatura {
  pies: number;
  /** Antes de lo que haga con la acción («moves up to half its Speed, and it makes one Bite attack») o después («can then fly»). */
  cuando: 'antes' | 'despues';
  /** Lo que conviene saber al moverla: si provoca, si va en línea recta, lo que gasta. */
  aviso: string;
}

const SE_MUEVE = /\b(?:moves?|fl(?:y|ies)|jumps?|swims?|springs?)(?: a distance)? up to (?:(\d+) feet|(half )?its (?:(fly|swim|burrow|climb|walking)(?:ing|ming)? )?speed)/i;
const MODO: Record<string, Movimiento5e> = { fly: 'volar', swim: 'nadar', burrow: 'excavar', climb: 'trepar' };

/**
 * Los pies que se mueve una criatura con esa acción, aparte de su movimiento del turno: la legendaria de un vampiro («moves up to its
 * speed without provoking opportunity attacks»), Charge, Rampage, el Wing Attack de un dragón. null si no lo dice o si se mueve otro.
 */
export function movimientoDeCriatura(h: Pick<HabilidadCriatura, 'tipo' | 'descripcion' | 'ataque'>, velocidad: Partial<Record<Movimiento5e, number>>): MovimientoCriatura | null {
  const t = h.descripcion ?? '', m = SE_MUEVE.exec(t);
  // En un ataque, solo si empieza moviéndose (el Pounce de un dragón): lo de después del golpe lo mueve el Máster
  if (h.tipo === 'rasgo' || !m || (h.ataque?.tirada && !/^the [\w' -]+?(?: can)? $/i.test(t.slice(0, m.index)))) return null;
  const antes = t.slice(0, m.index), frase = antes.slice(antes.lastIndexOf('.') + 1);
  // Lo que mueve a otro (una cuerda, una espada que vuela) o solo pasa si no hay nadie a quien pegar
  if (/\bcommands?\b|\bif no creature is within reach\b|\bor the spirit\b/i.test(frase)) return null;
  const con = m[3] && MODO[m[3].toLowerCase()], base = (con && velocidad[con]) || velocidad.caminar || Math.max(0, ...Object.values(velocidad));
  const pies = m[1] ? Number(m[1]) : m[2] ? Math.floor(base / 2) : base;
  if (!pies) return null;
  const gasta = /\bby spending (\d+) feet of movement/i.exec(t)?.[1];
  return {
    pies, cuando: /\b(?:then|and it can)\s*$/i.test(antes) ? 'despues' : 'antes',
    aviso: [gasta ? `gasta ${gasta} pies de su movimiento` : /provok(?:e|ing) opportunity attacks/i.test(t) || h.tipo === 'reaccion' ? '' : 'provoca ataques de oportunidad', /\bstraight (?:toward|line)|\bin a straight line/i.test(t) ? 'en línea recta' : ''].filter(Boolean).join(' · '),
  };
}

/** Cuánto hay de su ficha a esa casilla y quién la ocupa. */
export function destinoDe(e: Estado, escenaId: string, actorId: string, x: number, y: number): { pies: number; ocupada: boolean } | null {
  const f = fichaDeActor(e, escenaId, actorId);
  if (!f) return null;
  const t = casillasDe(e, f);
  const ocupada = fichasVivas(e, escenaId).some((o) => {
    if (o.id === f.id) return false;
    const u = casillasDe(e, o);
    return x < o.x + u.ancho && o.x < x + t.ancho && y < o.y + u.alto && o.y < y + t.alto;
  });
  return { pies: piesEntreCasillas(Math.ceil(Math.abs(x - f.x) - 1e-9), Math.ceil(Math.abs(y - f.y) - 1e-9), reglasMesaDe(e).diagonales), ocupada };
}
