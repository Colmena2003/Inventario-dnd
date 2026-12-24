// Empujar o atraer a alguien en línea recta unos pies (Explosión repulsiva, la maestría Push, Garra de Hadar…), casilla
// a casilla, como lo enseña BG3 antes de soltar el golpe: adónde llegaría y dónde se para si choca con una pared, con
// otra ficha o con quien empuja. Lo usan la vista previa del tablero (ui/mesa/VistaEmpuje.tsx) y el botón del Máster en
// la tarjeta del ataque, que lo aplica moviendo la ficha. Puro.

import { actorDe } from './actor';
import { TAMANOS } from './agarres';
import { escena as escenaPorId } from './escenas';
import { casillasDe, fichaDeActor, fichasVivas, PIES_CASILLA } from './fichas';
import { corte, pasoDe } from './muros';
import type { EfectoAtaque, Empuje, Estado, Tamano } from './tipos';

export interface Punto { x: number; y: number }

export interface PlanEmpuje {
  fichaId: string;
  /** Dónde está y dónde acaba (la esquina de arriba a la izquierda, en casillas). */
  de: Punto;
  a: Punto;
  /** Las casillas por las que pasa, la última es `a` (vacío si no se mueve). */
  camino: Punto[];
  /** Cuánto se mueve de verdad, en pies. */
  pies: number;
  /** Por qué se para antes (o no se mueve). */
  motivo?: string;
  /** Si la línea pasa justo entre dos casillas, cuál de las dos es este: hay otro plan igual de bueno. */
  lado?: LadoEmpuje;
}

/** Con empate entre dos casillas: la que va más recta o la que va más en diagonal. */
export type LadoEmpuje = 'recto' | 'diagonal';

/** Por qué no se le puede empujar (o null): no hay fichas de los dos en la escena, o es demasiado grande. */
export function motivoEmpuje(e: Estado, escenaId: string | undefined, actorId: string, objetivoId: string, emp: Empuje): string | null {
  if (!escenaId) return 'No hay mapa';
  const b = actorDe(e, objetivoId);
  if (!b) return 'Ya no está en la mesa';
  if (actorId === objetivoId) return 'No te puedes empujar a ti mismo';
  if (!fichaDeActor(e, escenaId, actorId) || !fichaDeActor(e, escenaId, objetivoId)) return 'Los dos tienen que estar en el mapa';
  if (emp.tamanoMax && b.tamano && TAMANOS.indexOf(b.tamano) > TAMANOS.indexOf(emp.tamanoMax)) return `${b.nombre} es demasiado grande`;
  return null;
}

/**
 * Adónde llega `objetivoId` si `actorId` lo empuja (o lo atrae) tantos pies en línea recta. La dirección va del centro
 * de quien empuja al centro del otro; cada paso es una casilla (5 pies, también en diagonal) y se para antes de una
 * pared que no se cruza, de otra ficha o, al atraerlo, al llegar a quien atrae.
 *
 * [5e, las dos ediciones] El manual pide una línea recta alejándose, pero no dice qué casilla toca si la línea pasa justo
 * entre dos (el otro está a dos casillas al frente y una al lado). `lado` dice cuál; `planesEmpuje` da las dos. La regla
 * de diagonales de la mesa (5-10-5) no cambia lo que se empuja: decidido por la dueña el 2026-12-24.
 */
export function planEmpuje(e: Estado, escenaId: string, actorId: string, objetivoId: string, emp: Empuje, lado: LadoEmpuje = 'recto'): PlanEmpuje | { motivo: string } {
  const motivo = motivoEmpuje(e, escenaId, actorId, objetivoId, emp);
  if (motivo) return { motivo };
  const fa = fichaDeActor(e, escenaId, actorId)!, fb = fichaDeActor(e, escenaId, objetivoId)!;
  const ta = casillasDe(e, fa), tb = casillasDe(e, fb);
  const ca = { x: fa.x + ta.ancho / 2, y: fa.y + ta.alto / 2 }, cb = { x: fb.x + tb.ancho / 2, y: fb.y + tb.alto / 2 };
  let dx = cb.x - ca.x, dy = cb.y - ca.y;
  if (!dx && !dy) return { motivo: 'Están en el mismo sitio' };
  if (emp.atraer) { dx = -dx; dy = -dy; }
  // Un paso por casilla: el eje largo avanza 1 y el otro lo que toque, redondeado (una línea recta en la rejilla)
  const largo = Math.max(Math.abs(dx), Math.abs(dy));
  const ux = dx / largo, uy = dy / largo;
  const pasos = Math.floor(emp.pies / PIES_CASILLA);
  const esc = escenaPorId(e, escenaId);
  const otras = fichasVivas(e, escenaId).filter((f) => f.id !== fb.id);
  const choca = (p: Punto) => otras.find((f) => {
    const t = casillasDe(e, f);
    return f.x < p.x + tb.ancho && f.x + t.ancho > p.x && f.y < p.y + tb.alto && f.y + t.alto > p.y;
  });
  const camino: Punto[] = [];
  let actual: Punto = { x: fb.x, y: fb.y };
  let para: string | undefined;
  for (let k = 1; k <= pasos; k++) {
    const sig = { x: fb.x + casillas(ux * k, lado), y: fb.y + casillas(uy * k, lado) };
    if (sig.x === actual.x && sig.y === actual.y) continue;
    const c0 = { x: actual.x + tb.ancho / 2, y: actual.y + tb.alto / 2 }, c1 = { x: sig.x + tb.ancho / 2, y: sig.y + tb.alto / 2 };
    if ((esc?.muros ?? []).some((m) => pasoDe(m, 'mueve', esc?.abiertas) === 'para' && corte(c0.x, c0.y, c1.x, c1.y, m.p) !== null)) { para = 'Choca con una pared'; break; }
    const otra = choca(sig);
    if (otra) { para = otra.id === fa.id ? 'Llega hasta ti' : 'Choca con otra criatura'; break; }
    camino.push(sig);
    actual = sig;
  }
  const movido = camino.length * PIES_CASILLA;
  return {
    fichaId: fb.id, de: { x: fb.x, y: fb.y }, a: actual, camino, pies: movido,
    ...(para ? { motivo: movido ? `${para}: se mueve ${movido} pies` : `${para}: no se mueve` } : {}),
  };
}

/** Redondea a la casilla más cercana, igual hacia los dos lados. En el empate justo decide `lado`. */
const casillas = (v: number, lado: LadoEmpuje) => {
  const n = Math.abs(v), abajo = Math.floor(n + 1e-9), resto = n - abajo;
  const r = Math.abs(resto - 0.5) < 1e-9 ? abajo + (lado === 'diagonal' ? 1 : 0) : Math.round(n);
  return v < 0 ? -r || 0 : r;
};

/**
 * Los sitios a los que se le puede empujar: uno, o dos si la línea pasa justo entre dos casillas y acaban en sitios
 * distintos. Entonces no decide la app: se enseñan los dos y se elige. Si por uno no se mueve y por el otro sí, solo queda el otro.
 */
export function planesEmpuje(e: Estado, escenaId: string, actorId: string, objetivoId: string, emp: Empuje): PlanEmpuje[] | { motivo: string } {
  const r = planEmpuje(e, escenaId, actorId, objetivoId, emp, 'recto'), d = planEmpuje(e, escenaId, actorId, objetivoId, emp, 'diagonal');
  if (!esPlanEmpuje(r)) return r;
  if (!esPlanEmpuje(d)) return d;
  if (r.a.x === d.a.x && r.a.y === d.a.y) return [r];
  if (!r.pies !== !d.pies) return [r.pies ? r : d];
  return [{ ...r, lado: 'recto' }, { ...d, lado: 'diagonal' }];
}

export const esPlanEmpuje = (x: PlanEmpuje | { motivo: string }): x is PlanEmpuje => 'fichaId' in x;

/** «Empuja 10 pies» / «Atrae 10 pies», para el botón. */
/** Hasta qué tamaño llega «no more than one size larger than you». */
export const tallaMayor = (mio: Tamano): Tamano => TAMANOS[Math.min(TAMANOS.length - 1, TAMANOS.indexOf(mio) + 1)];

const TALLA_EN: Record<string, Tamano> = { medium: 'mediano', large: 'grande', huge: 'enorme' };

/** Lo que empuja o atrae un rasgo a quien falla su salvación, leído de su texto: «pushed up to 15 feet away from you». */
export function empujeDeTexto(texto: string | undefined): Empuje | undefined {
  // Expulsar («it can't willingly move to a space within 30 feet») no empuja a nadie
  const m = texto?.match(/\b(push(?:ed)?|pull(?:ed)?|move[d]?)\b (?:the (?:target|creature|attacker) |it )?(?:in a straight line )?(?:up to )?(\d+) feet (?:in a straight line |straight |directly )?(toward you or away|toward or away|away|toward|to an unoccupied)/i);
  if (!m) return undefined;
  const [, verbo, pies, adonde] = m, tira = /^pull/i.test(verbo);
  if (/^move/i.test(verbo) && !/toward.* or away/i.test(adonde)) return undefined;
  const talla = texto!.match(/\b(medium|large|huge) or smaller\b/i)?.[1].toLowerCase();
  return { pies: Number(pies), ...(tira ? { atraer: true } : {}), ...(/ or away/i.test(adonde) ? { ambos: true as const } : {}), ...(talla ? { tamanoMax: TALLA_EN[talla] } : {}) };
}

export const textoEmpuje = (emp: Empuje) => `${emp.atraer ? 'Atraer' : 'Empujar'} ${emp.pies} pies`;


/** La escena en la que están los dos: la del grupo si están en ella; si no, cualquiera en la que coincidan. */
export function escenaDeAmbos(e: Estado, a: string, b: string): string | undefined {
  const juntos = (id: string | undefined) => !!id && !!fichaDeActor(e, id, a) && !!fichaDeActor(e, id, b);
  if (juntos(e.mesa?.activa)) return e.mesa!.activa!;
  return (e.fichas ?? []).filter((f) => f.actorId === a).map((f) => f.escenaId).find(juntos);
}

/**
 * Conjuros que empujan o atraen a quien falla su salvación (los mismos en 2014 y 2024), por su nombre en inglés. La
 * tarjeta del lanzamiento pone «Empujar 10 pies» junto a cada uno que falla.
 */
export const EMPUJE_AL_FALLAR: Record<string, Empuje> = {
  Thunderwave: { pies: 10 },
  'Lightning Lure': { pies: 10, atraer: true },
};

/** Conjuros con ataque que empujan o atraen al impactar: un efecto más en el mensaje de cada ataque. */
export const EFECTO_EMPUJE_CONJURO: Record<string, EfectoAtaque> = {
  'Thorn Whip': { id: 'thorn-whip', nombre: 'Látigo de espinas', disparo: 'impacto', tipo: 'otro', descripcion: 'Si es Grande o más pequeño, lo acercas hasta 10 pies hacia ti.', empuje: { pies: 10, atraer: true, tamanoMax: 'grande' } },
};
