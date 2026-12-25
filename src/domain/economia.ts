// Economía de acción (docs/vtt/ANALISIS.md, A2.6). En su turno, cada actor (personaje o criatura) tiene una acción, una
// acción adicional, una interacción con un objeto y su movimiento; y una reacción que puede gastar cuando sea. Se
// recupera todo al empezar su turno (turnos.ts). Lo que gasta un rasgo o un conjuro sale de su coste («1 acción»,
// «1 acción adicional», «1 reacción»): al usarlo en combate se gasta solo; lo demás (atacar, moverse, coger algo) se
// marca a mano. Es un recordatorio, no una barrera: gastar dos veces la acción avisa, pero no impide jugar.
//
// No todos tienen una de cada: Acelerar da una acción más, un rasgo o un objeto pueden dar otra adicional o reacción
// (modificadores `acciones`, `adicionales` y `reacciones` de sus rasgos, objetos y efectos) y la Oleada de acción da
// una acción más solo ese turno (`economia.extra`). Cuántas tiene, `maximoRecurso`; cuántas lleva, la economía.

import { sinRasgosPropios } from './transformaciones';
import { ataquesMultiplesForma } from './formaSalvaje';
import { actorDe, instancia, modsCriatura, plantillaDe } from './actor';
import { efectosCondiciones, esquivaCon } from './condiciones';
import { edicionDe, edicionDeActor, edicionPj, type Edicion } from './ediciones';
import { secuenciaRonda } from './iniciativa';
import { esPocionOficial } from './pociones';
import { modsPersonaje, type ModActivo } from './efectos';
import { recursosDe } from './fichaCriatura';
import { tipoAccion } from './habilidades';
import { modoAutomatismo } from './automatismos';
import { costeDeRasgo, sustituyeAtaque } from './circulosDruida';
import { rasgoDe } from './conjurosObjeto';
import { atacaTras, ataquesPorConjuro } from './magiaDeGuerra';
import { ATAQUE_COMUN, ataquesDeFicha, cabeEnMultiataque, quedaPorHacer, recetaMultiataque, type RecetaMultiataque } from './multiataque';
import type { ConjuroTurno, Economia, Estado, HabilidadPj, Objeto, ObjetivoMod, OtroAtaque, TarjetaLanzamiento } from './tipos';
import { norm } from './texto';

export type Recurso = 'accion' | 'adicional' | 'reaccion' | 'objeto';

export const RECURSOS: { id: Recurso; nombre: string }[] = [
  { id: 'accion', nombre: 'Acción' }, { id: 'adicional', nombre: 'Acción adicional' },
  { id: 'reaccion', nombre: 'Reacción' }, { id: 'objeto', nombre: 'Interacción con un objeto' },
];

/** Lo que lleva gastado (vacío si nada). */
export function economiaDe(e: Estado, id: string): Economia {
  return e.personajes.find((p) => p.id === id)?.economia ?? instancia(e, id)?.economia ?? {};
}

function fijar(e: Estado, id: string, f: (x: Economia) => Economia): Estado {
  const poner = <T extends { id: string; economia?: Economia }>(x: T): T => {
    if (x.id !== id) return x;
    const { economia: _v, ...resto } = x;
    const n = f(x.economia ?? {});
    return (Object.keys(n).length ? { ...resto, economia: n } : resto) as T;
  };
  if (e.personajes.some((p) => p.id === id)) return { ...e, personajes: e.personajes.map(poner) };
  if (instancia(e, id)) return { ...e, instancias: (e.instancias ?? []).map(poner) };
  throw new Error('Ya no está en la campaña');
}

/** Lo que se cuenta por turno (la interacción con un objeto es solo sí o no). */
export type RecursoTurno = Exclude<Recurso, 'objeto'>;
export const RECURSOS_TURNO: readonly RecursoTurno[] = ['accion', 'adicional', 'reaccion'];
/** Más de esto no cabe en su casilla del HUD (ni sale en ninguna regla). */
export const RECURSO_MAX = 10;

const OBJETIVO: Record<RecursoTurno, ObjetivoMod> = { accion: 'acciones', adicional: 'adicionales', reaccion: 'reacciones' };
/** Los efectos de antes, con su «nota» de texto (Acelerar: «Una acción más por turno»), también cuentan. */
const NOTA: Record<RecursoTurno, RegExp> = {
  accion: /\buna acci[oó]n m[aá]s\b/i, adicional: /\buna acci[oó]n adicional m[aá]s\b/i, reaccion: /\buna reacci[oó]n m[aá]s\b/i,
};

/** Cuántas lleva gastadas (`true`, de antes, es una). */
export function gastadosDe(eco: Economia, r: RecursoTurno): number {
  const v = eco[r];
  return v === true ? 1 : typeof v === 'number' && v > 0 ? Math.floor(v) : 0;
}

/** Los modificadores de un actor que pueden darle acciones de más: los de un personaje o los efectos de una criatura. */
function modsDe(e: Estado, id: string): ModActivo[] {
  const p = e.personajes.find((x) => x.id === id);
  if (p) return modsPersonaje(e, p);
  const i = instancia(e, id);
  return i ? modsCriatura(plantillaDe(e, i), i) : [];
}

/** Cuántas tiene de base: un personaje, una de cada; una criatura, las de su ficha (fichaCriatura.ts, `recursos`). */
function baseRecurso(e: Estado, id: string, r: RecursoTurno): number {
  const i = e.personajes.some((p) => p.id === id) ? undefined : instancia(e, id);
  if (!i) return 1;
  const x = recursosDe(plantillaDe(e, i));
  return r === 'accion' ? x.acciones : r === 'adicional' ? x.adicionales : x.reacciones;
}

/** De dónde le salen las de más (para la ventana informativa): «Acelerar», «Oleada de acción»… */
export function origenesRecurso(e: Estado, id: string, r: RecursoTurno): string[] {
  const mods = modsDe(e, id).filter((m) => (m.objetivo === OBJETIVO[r] && (m.valor ?? 0) !== 0) || (m.objetivo === 'nota' && NOTA[r].test(m.texto ?? '') && !(r === 'accion' && NOTA.adicional.test(m.texto ?? ''))));
  const extra = economiaDe(e, id).extra?.[r] ?? 0;
  return [...new Set([...mods.map((m) => m.origen), ...(extra ? ['Solo este turno'] : [])])];
}

/**
 * Cuántas tiene en cada turno: una, más lo que sumen sus rasgos, objetos y efectos (o lo que fijen, si fijan más) y lo
 * que le hayan dado solo este turno. Entre 0 y RECURSO_MAX.
 */
export function maximoRecurso(e: Estado, id: string, r: RecursoTurno): number {
  const mods = modsDe(e, id);
  let suma = 0;
  let fija = 0;
  for (const m of mods) {
    if (m.objetivo === OBJETIVO[r] && typeof m.valor === 'number') {
      if (m.fijar) fija = Math.max(fija, m.valor); else suma += m.valor;
    } else if (m.objetivo === 'nota' && NOTA[r].test(m.texto ?? '') && !(r === 'accion' && NOTA.adicional.test(m.texto ?? ''))) {
      suma += 1;
    }
  }
  const extra = economiaDe(e, id).extra?.[r] ?? 0;
  if (r === 'reaccion' && sorprendidoSinReaccion(e, id)) return 0;
  return Math.max(0, Math.min(RECURSO_MAX, Math.max(baseRecurso(e, id, r) + suma, fija) + extra));
}

/**
 * [2014, PHB «Surprise»] «If you're surprised, you can't move or take an action on your first turn of the combat, and you
 * can't take a reaction until that turn ends». En 2014 el sorprendido no actúa en la primera ronda (iniciativa.ts):
 * hasta que su puesto pase, no reacciona. En 2024 la sorpresa solo da desventaja en la iniciativa. Va con la edición
 * de la campaña (es de la mesa).
 */
export function sorprendidoSinReaccion(e: Estado, id: string): boolean {
  const enc = e.encuentro;
  if (!enc?.activo || enc.ronda !== 1 || edicionDe(e) !== '2014') return false;
  const lista = secuenciaRonda(enc);
  const suyo = lista.findIndex((p) => p.id === id);
  if (suyo < 0 || !lista[suyo].sorprendido) return false;
  const ahora = lista.findIndex((p) => p.id === enc.turno);
  return ahora <= suyo;
}

export interface EstadoRecurso { max: number; gastadas: number; quedan: number }

/** Cuántas tiene, cuántas lleva y cuántas le quedan de un recurso. */
export function recursoDe(e: Estado, id: string, r: RecursoTurno): EstadoRecurso {
  const max = maximoRecurso(e, id, r);
  const gastadas = gastadosDe(economiaDe(e, id), r);
  return { max, gastadas, quedan: Math.max(0, max - gastadas) };
}

/** ¿Ya no le queda ninguna? (La reacción gastada, la acción hecha…) */
export const agotadoRecurso = (e: Estado, id: string, r: RecursoTurno) => recursoDe(e, id, r).quedan <= 0;

/** Una gastada se guarda como `true` (como siempre); dos o más, con su número. */
const cuenta = (n: number): true | number | undefined => (n <= 0 ? undefined : n === 1 ? true : n);

/**
 * Gasta una (o devuelve una, con `gastado` en falso). La interacción con un objeto es solo sí o no. Se puede pasar de
 * las que tiene (es un recordatorio, no una barrera), hasta RECURSO_MAX.
 */
export function gastar(e: Estado, id: string, recurso: Recurso, gastado = true): Estado {
  if (recurso === 'accion' && gastado && vaPreparada(e, id)) return fijar(gastar(e, id, 'reaccion'), id, ({ preparada: _p, ...eco }) => eco);
  return fijar(e, id, (x) => {
    const { [recurso]: _r, ...resto } = x;
    if (recurso === 'objeto') return gastado ? { ...resto, objeto: true } : resto;
    const n = Math.max(0, Math.min(RECURSO_MAX, gastadosDe(x, recurso) + (gastado ? 1 : -1)));
    const v = cuenta(n);
    return v === undefined ? resto : { ...resto, [recurso]: v };
  });
}

/**
 * [5e] Preparar, en las dos ediciones: lo que haga con su acción fuera de su turno es lo que tenía preparado y se paga con
 * la reacción. Sin reacción que gastar ya no puede hacerlo.
 */
export const vaPreparada = (e: Estado, id: string): boolean =>
  !!e.encuentro?.activo && e.encuentro.turno !== id && !!economiaDe(e, id).preparada && !agotadoRecurso(e, id, 'reaccion');

/** Le da `n` de más solo este turno (Oleada de acción); con `n` negativo se las quita. Se van al empezar su turno. */
export function concederRecurso(e: Estado, id: string, r: RecursoTurno, n: number): Estado {
  return fijar(e, id, (x) => {
    const v = Math.max(0, Math.min(RECURSO_MAX, (x.extra?.[r] ?? 0) + n));
    const { [r]: _q, ...otros } = x.extra ?? {};
    const extra = v ? { ...otros, [r]: v } : otros;
    const { extra: _e, ...resto } = x;
    return Object.keys(extra).length ? { ...resto, extra } : resto;
  });
}

// ── Conjuros en el mismo turno ──────────────────────────────────────

const suTurno = (e: Estado, id: string) => enTurnoDeCombate(e, id) && e.encuentro?.turno === id && e.personajes.some((p) => p.id === id);

/** Cómo cuenta un conjuro para el turno: con su tiempo de lanzamiento, o con la adicional si va acelerado. */
export function conjuroTurnoDe(h: Pick<HabilidadPj, 'coste'> & Partial<Pick<HabilidadPj, 'nombre' | 'conjuro' | 'descripcion'>>, nivel: number, acelerado: boolean): ConjuroTurno {
  const t = acelerado ? 'adicional' : tipoAccion(costeDeRasgo(h));
  return { nivel, ...(t === 'accion' ? { accion: true as const } : {}), ...(t === 'adicional' ? { adicional: true as const } : {}), ...(acelerado ? { acelerado: true as const } : {}) };
}

/** Los que lleva lanzados en este turno suyo (fuera de su turno no se lleva la cuenta). */
export const conjurosDelTurno = (e: Estado, id: string): ConjuroTurno[] => (suTurno(e, id) ? economiaDe(e, id).conjuros ?? [] : []);

/** Apunta un conjuro lanzado en su turno. */
export const apuntarConjuroTurno = (e: Estado, id: string, c: ConjuroTurno): Estado =>
  (suTurno(e, id) ? fijar(e, id, (x) => ({ ...x, conjuros: [...(x.conjuros ?? []), c] })) : e);

/**
 * Por qué no puede lanzar ese conjuro tras los que ya lleva este turno, o null.
 * [2014] PHB, Casting Time, Bonus Action: «You can't cast another spell during the same turn, except for a cantrip with a casting
 * time of 1 action» (en cualquier orden). [2024] Quickened Spell: «You can't modify a spell in this way if you've already cast a
 * level 1+ spell on this turn, nor can you cast a level 1+ spell on this turn after modifying a spell in this way.»
 */
export function motivoConjuroEnTurno(previos: readonly ConjuroTurno[], nuevo: ConjuroTurno, ed: '2014' | '2024'): string | null {
  if (!previos.length) return null;
  if (ed === '2024') {
    if (nuevo.acelerado && previos.some((x) => x.nivel > 0)) return 'Hechizo acelerado: ya has lanzado un conjuro de nivel 1 o más este turno';
    if (nuevo.nivel > 0 && previos.some((x) => x.acelerado)) return 'Tras un Hechizo acelerado, este turno solo puedes lanzar trucos';
    return null;
  }
  const trucoDeAccion = (x: ConjuroTurno) => x.nivel === 0 && !!x.accion;
  if (previos.some((x) => x.adicional) && !trucoDeAccion(nuevo)) return 'Ya has lanzado un conjuro con la acción adicional: este turno solo te queda un truco de 1 acción';
  if (nuevo.adicional && !previos.every(trucoDeAccion)) return 'Con la acción adicional solo puedes lanzar un conjuro si lo demás de este turno son trucos de 1 acción';
  return null;
}

/** Ya ha usado este turno la metamagia sin puntos (Arcane Apotheosis). */
export const gastarMetaGratis = (e: Estado, id: string): Estado => fijar(e, id, (x) => ({ ...x, metaGratis: true }));

/** Un turno de más, en mitad del de otro (Strength before Death): acción, adicional y movimiento enteros; la reacción sigue como estaba. */
export const turnoDeMas = (e: Estado, id: string): Estado => (enTurnoDeCombate(e, id) ? fijar(e, id, (x) => ({ ...(x.reaccion ? { reaccion: x.reaccion } : {}), ...(x.escondido ? { escondido: x.escondido } : {}) })) : e);

/** ¿Está en el orden de un combate en marcha? Fuera no se lleva la cuenta del turno. */
export const enTurnoDeCombate = (e: Estado, id: string) => !!e.encuentro?.activo && e.encuentro.orden.some((x) => x.id === id);

/** Lo que un rasgo deja hacer con su propia acción (Paso del viento, Adrenaline Rush): correr, retirarse o esquivar. Solo en combate. */
export type ComunDeRasgo = 'correr' | 'retirarse' | 'esquivar';
export function hacerComunes(e: Estado, id: string, comunes: readonly ComunDeRasgo[]): Estado {
  if (!comunes.length || !enTurnoDeCombate(e, id)) return e;
  return fijar(e, id, (x) => ({
    ...x,
    ...(comunes.includes('correr') ? { carreras: Math.min(9, (x.carreras ?? 0) + 1) } : {}),
    ...(comunes.includes('retirarse') ? { retirado: true as const } : {}),
    ...(comunes.includes('esquivar') ? { esquivando: true as const } : {}),
  }));
}

/**
 * [5e] ¿Le vale ahora haber Esquivado? Hasta su próximo turno, quien le ataca lo hace con desventaja y él tiene ventaja en
 * las salvaciones de DES; se pierde si queda incapacitado o con velocidad 0.
 */
export function esquiva(e: Estado, id: string): boolean {
  if (!economiaDe(e, id).esquivando || !e.encuentro?.activo || !e.encuentro.orden.some((x) => x.id === id)) return false;
  const a = actorDe(e, id);
  if (!a || a.pvActual <= 0) return false;
  const ed = edicionDeActor(e, id);
  return esquivaCon(efectosCondiciones(a, ed, a.inmuneCondiciones), ed);
}

/**
 * ¿Ese lanzamiento le delata? Si tira ataque, siempre. Un conjuro, solo si se oye: [2024] Hide: «The condition ends
 * immediately after … you make an attack roll, … or you cast a spell with a Verbal component»; [2014] se delata quien hace
 * ruido, y el componente verbal se pronuncia. Sin saber sus componentes, por si acaso, sí. Un rasgo sin ataque, no.
 */
function delata(t: Pick<TarjetaLanzamiento, 'rasgo' | 'tiradas' | 'detalles' | 'pasivas'>): boolean {
  if (t.tiradas.some((x) => x.tipo === 'ataque')) return true;
  if (t.rasgo) return false;
  if (t.pasivas?.some((p) => /^sutil\b/i.test(p))) return false;
  // Los componentes van en `detalles` como «V, S, M (polvo de rubí)» (lanzamiento.ts, textoComponentes)
  const comp = t.detalles?.find((d) => /^[VSM](,\s*[VSM])*(\s*\(.*\))?$/.test(d.trim()));
  return comp === undefined || /^V\b/.test(comp.trim());
}

/** ¿Sigue escondido? Hasta que ataca o lanza un conjuro que se oye (lo que haya en el registro desde entonces), cae o se deja ver. */
export function escondido(e: Estado, id: string): boolean {
  const x = economiaDe(e, id).escondido;
  if (!x || !e.encuentro?.activo || !e.encuentro.orden.some((o) => o.id === id) || (actorDe(e, id)?.pvActual ?? 0) <= 0) return false;
  return !(e.registro ?? []).some((r) => r.fecha > x.desde && (r.tipo === 'tirada' ? r.quien === id && !!r.ataque
    : r.tipo === 'lanzamiento' && (r.lanzamiento.criatura ?? r.quien) === id && delata(r.lanzamiento)));
}

/**
 * Los pies que lleva movidos en este turno (no baja de 0), enteros: lo normal va de 5 en 5, pero levantarse con 25 de
 * velocidad cuesta 12 (movimiento.ts, levantarse).
 */
export function moverse(e: Estado, id: string, pies: number): Estado {
  const n = Math.max(0, Math.min(9999, Math.round(pies)));
  return fijar(e, id, (x) => { const { pies: _p, ...resto } = x; return n ? { ...resto, pies: n } : resto; });
}

/** [5e] Al empezar su turno lo recupera todo (también la reacción). Escondido, sigue escondido. */
export function recuperar(e: Estado, id: string): Estado {
  if (!Object.keys(economiaDe(e, id)).length) return e;
  return fijar(e, id, (x) => (x.escondido && escondido(e, id) ? { escondido: x.escondido } : {}));
}

/** Al acabar el combate, nadie lleva nada gastado. */
export function limpiarEconomia(e: Estado): Estado {
  const sin = <T extends { economia?: Economia }>(x: T): T => { if (!x.economia) return x; const { economia: _v, ...r } = x; return r as T; };
  return { ...e, personajes: e.personajes.map(sin), ...(e.instancias ? { instancias: e.instancias.map(sin) } : {}) };
}

// ── Mandar a un compañero (companeros.ts) ────────────────────────────

/** Deja pagada una orden a esos compañeros (por el id de su efecto), para este turno. */
export const pagarOrdenes = (e: Estado, id: string, efectos: readonly string[]): Estado =>
  (efectos.length ? fijar(e, id, (x) => ({ ...x, ordenes: [...new Set([...(x.ordenes ?? []), ...efectos])] })) : e);

/**
 * Lo que gasta ahora esa orden: nada si ya estaba pagada, uno de sus ataques, o su acción o adicional. Al que también
 * obedece en vez de un ataque (Primal Companion, Vestige Companion), si ya no le queda la adicional. undefined: no es una orden.
 */
export function pagoOrden(e: Estado, id: string, h: Partial<Pick<HabilidadPj, 'conjuro'>> | undefined): 'nada' | 'accion' | 'adicional' | 'ataque' | undefined {
  const r = h?.conjuro?.repite;
  if (!r?.orden) return undefined;
  if (economiaDe(e, id).ordenes?.includes(r.efectoId)) return 'nada';
  return r.orden.oAtaque && r.orden.que === 'adicional' && agotadoRecurso(e, id, 'adicional') && (atacando(e, id) || !agotadoRecurso(e, id, 'accion')) ? 'ataque' : r.orden.que;
}

function gastarOrden(e: Estado, id: string, h: HabilidadPj): Estado {
  const { orden, efectoId } = h.conjuro!.repite!;
  const pago = pagoOrden(e, id, h);
  if (pago === 'nada') return fijar(e, id, ({ ordenes = [], ...x }) => { const quedan = ordenes.filter((o) => o !== efectoId); return quedan.length ? { ...x, ordenes: quedan } : x; });
  if (pago === 'ataque') return gastarAtaque(e, id);
  const x = gastar(e, id, pago!);
  // Con la misma acción él también ataca una vez, o manda a los demás de ese rasgo (los dos cañones)
  if (orden!.masAtaque) return darAtaques(x, id, 1);
  const juntos = orden!.juntos ? e.personajes.find((p) => p.id === id)?.efectos?.filter((ef) => ef.id !== efectoId && ef.invoca?.orden?.juntos === orden!.juntos).map((ef) => ef.id) ?? [] : [];
  return pagarOrdenes(x, id, juntos);
}

/** Lo que gasta una habilidad del personaje, según su coste (también los conjuros que le da un objeto). */
export function costeHabilidad(e: Estado, personajeId: string, habilidadId: string): Recurso | null {
  const p = e.personajes.find((x) => x.id === personajeId);
  const pago = p && pagoOrden(e, p.id, rasgoDe(e, p, habilidadId));
  if (pago) return pago === 'nada' ? null : pago === 'ataque' ? (atacando(e, personajeId) ? null : 'accion') : pago;
  const h = p && rasgoDe(e, p, habilidadId);
  if (pagoConjuro(e, personajeId, h) === 'dentro') return null;
  return tipoAccion(costeDeRasgo(h)) ?? (sustituyeAtaque(h) && !atacando(e, personajeId) ? 'accion' : null);
}

/** ¿Lleva la cuenta de lo que gasta? Solo en combate, si está en el orden, y según la regla automática (A5.7). */
export function cuentaGasto(e: Estado, id: string, quiere: boolean): boolean {
  const modo = modoAutomatismo(e, 'gastoAccion');
  if (modo === 'apagado' || (modo === 'confirmar' && !quiere)) return false;
  return !!e.encuentro?.activo && e.encuentro.orden.some((p) => p.id === id);
}

/**
 * En combate, usar una habilidad gasta lo que cuesta (fuera de combate no se lleva la cuenta). Con «pedir
 * confirmación» (A5.7), solo si quien la usa ha dicho que sí (`quiere`).
 */
export function gastarPorHabilidad(e: Estado, personajeId: string, habilidadId: string, quiere = true, antes = e): Estado {
  if (!cuentaGasto(e, personajeId, quiere)) return e;
  // `antes`: el estado de antes de usarla (un pergamino ya se ha deshecho, pero su acción se gasta igual)
  const p = antes.personajes.find((x) => x.id === personajeId), h = p && rasgoDe(antes, p, habilidadId);
  if (h?.conjuro?.repite?.orden) return gastarOrden(e, personajeId, h);
  if (sustituyeAtaque(h)) {
    const otro = tipoAccion(costeDeRasgo(h)), x = gastarAtaque(e, personajeId);
    return otro ? gastar(x, personajeId, otro) : x;
  }
  const enAtaque = pagoConjuro(antes, personajeId, h);
  const r = costeHabilidad(antes, personajeId, habilidadId);
  const x = enAtaque ? cambiarAtaques(e, personajeId, ataquesPorConjuro(p!, h!)) : r ? gastar(e, personajeId, r) : e;
  // War Magic (2014), Battle Magic, Song of Victory (2024): tras lanzarlo puede atacar con la adicional. Solo en su turno
  return p && h && e.encuentro?.turno === personajeId && atacaTras(p, h) ? fijar(x, personajeId, (eco) => ({ ...eco, trasConjuro: true })) : x;
}

/**
 * Lanzar un conjuro en lugar de uno o dos ataques de la acción de Atacar (magiaDeGuerra.ts), una vez en cada una: `empieza` si
 * con él empieza la acción de Atacar y `dentro` si ya la ha gastado. null si no puede: cuesta lo de siempre.
 */
export function pagoConjuro(e: Estado, id: string, h: Pick<HabilidadPj, 'coste' | 'conjuro'> | undefined): 'empieza' | 'dentro' | null {
  const p = h?.conjuro && e.encuentro?.activo && e.encuentro.turno === id ? e.personajes.find((x) => x.id === id) : undefined;
  const n = p ? ataquesPorConjuro(p, h!) : 0;
  if (!n || p!.forma) return null;
  const { ataques = 0, conjuroEnAtaque } = economiaDe(e, id), caben = ataquesPorAccion(e, id), van = ataques % caben;
  if (caben - van < n) return null;
  if (!van) return agotadoRecurso(e, id, 'accion') ? null : 'empieza';
  return conjuroEnAtaque === Math.ceil(ataques / caben) ? null : 'dentro';
}

const cambiarAtaques = (e: Estado, id: string, n: number): Estado => {
  const { ataques = 0 } = economiaDe(e, id), caben = ataquesPorAccion(e, id);
  return fijar(ataques % caben ? e : gastar(e, id, 'accion'), id, (eco) => ({ ...eco, ataques: Math.min(99, ataques + n), conjuroEnAtaque: Math.floor(ataques / caben) + 1 }));
};

/**
 * Lo que cuesta usar un objeto (beber una poción, usar una varita): lo que diga su texto («As a Bonus Action, you can
 * drink it», pociones de 2024) y, si no dice nada, una acción (2014: usar un objeto mágico es una acción).
 */
export function costeObjeto(o: Partial<Pick<Objeto, 'nombre' | 'edicion' | 'descripcion' | 'notas'>> | undefined, edicion?: Edicion): Recurso {
  // [2024] Beber o dar una poción es una acción adicional; [2014] una acción. Su texto habla de lo que hace, no de lo que cuesta beberla
  if (o?.nombre && esPocionOficial({ nombre: o.nombre }) && !/acci[oó]n/i.test(o.notas ?? '')) return (o.edicion ?? edicion) === '2024' ? 'adicional' : 'accion';
  const t = `${o?.descripcion ?? ''} ${o?.notas ?? ''}`.toLocaleLowerCase('es');
  if (/\bas a bonus action\b|\bcomo (una )?acci[oó]n adicional\b/.test(t)) return 'adicional';
  if (/\bas a reaction\b|\bcomo (una )?reacci[oó]n\b/.test(t)) return 'reaccion';
  return 'accion';
}

/** En combate, usar un objeto gasta su acción (o su adicional). Fuera de combate, nada. */
export function gastarPorObjeto(e: Estado, personajeId: string, o: Objeto | undefined, quiere = true): Estado {
  if (!cuentaGasto(e, personajeId, quiere)) return e;
  const p = e.personajes.find((x) => x.id === personajeId);
  return gastar(e, personajeId, costeObjeto(o, p && edicionPj(e, p)));
}

const normal = norm;

/**
 * Cuántos ataques hace con cada acción de Atacar: 1, o lo que den sus rasgos. «Extra Attack» / «Ataque extra» (o
 * «adicional»): 2; «Extra Attack (2)» o «Two Extra Attacks» (guerrero 11): 3; «Extra Attack (3)» o «Three Extra
 * Attacks» (guerrero 20): 4. La Hoja sedienta del brujo (2014) también da 2. Las criaturas usan su Ataque múltiple.
 */
export function ataquesPorAccion(e: Estado, id: string): number {
  const p = e.personajes.find((x) => x.id === id);
  if (!p) {
    // Una criatura: su Ataque múltiple (fichaCriatura, `ataquesPorAccion`)
    const i = instancia(e, id);
    return i ? Math.min(RECURSO_MAX, ataquesDeFicha(plantillaDe(e, i))) : 1;
  }
  let n = 1;
  // Polimorfado no tiene sus rasgos: solo el Ataque múltiple de la bestia
  for (const h of sinRasgosPropios(p) ? [] : p.habilidades ?? []) {
    const t = normal(h.nombre).replace(/^(rasgo|invocacion|eldritch invocation)\s*:\s*/, '');
    const m = t.match(/^(?:extra attack|ataque (?:extra|adicional))(?:\s*\((\d)\))?$/);
    if (m) n = Math.max(n, 1 + Number(m[1] ?? 1));
    else if (/^(two extra attacks|dos ataques (extra|adicionales))$/.test(t)) n = Math.max(n, 3);
    else if (/^(three extra attacks|tres ataques (extra|adicionales))$/.test(t)) n = Math.max(n, 4);
    else if (/^(thirsting blade|hoja sedienta)$/.test(t)) n = Math.max(n, 2);
  }
  // En forma salvaje, el Ataque múltiple de la bestia (no se suma a su Ataque extra: el mejor de los dos)
  if (p.forma) n = Math.max(n, ataquesMultiplesForma(p));
  return Math.min(RECURSO_MAX, n);
}

/** Le da ataques que no gastan la acción de Atacar (ya los ha pagado con la adicional o la reacción). Solo en combate. */
export const darAtaques = (e: Estado, id: string, n: number): Estado =>
  (n && enTurnoDeCombate(e, id) ? fijar(e, id, ({ sueltos = 0, ...x }) => { const q = Math.max(0, Math.min(9, sueltos + n)); return q ? { ...x, sueltos: q } : x; }) : e);

/** El Ataque múltiple de una criatura, leído de su ficha (multiataque.ts). null en un personaje o si no se entiende. */
export function recetaDeCriatura(e: Estado, id: string): RecetaMultiataque | null {
  const i = e.personajes.some((x) => x.id === id) ? undefined : instancia(e, id);
  return i ? recetaMultiataque(plantillaDe(e, i)) : null;
}

/** ¿Va esa acción dentro del Ataque múltiple que ya ha empezado (no gasta otra acción)? */
export function sigueMultiataque(e: Estado, id: string, que: string): boolean {
  const receta = recetaDeCriatura(e, id), multi = economiaDe(e, id).multi;
  return !!receta && !!multi?.length && cabeEnMultiataque(receta, multi, que);
}

/** ¿Está a mitad de una acción de Atacar, o con un ataque que ya ha pagado (le quedan ataques sin gastar otra acción)? */
export function atacando(e: Estado, id: string): boolean {
  if ((economiaDe(e, id).sueltos ?? 0) > 0) return true;
  const receta = recetaDeCriatura(e, id), multi = economiaDe(e, id).multi;
  if (receta) return !!multi?.length && quedaPorHacer(receta, multi).faltan > 0;
  const hechos = economiaDe(e, id).ataques ?? 0;
  return hechos > 0 && hechos % ataquesPorAccion(e, id) !== 0;
}

/** Con qué ataca, para saber si va con la acción adicional: con un arma, con la de la mano secundaria, y si esa tiene la maestría Nick. */
export interface ConArma { arma?: true; secundaria?: true; nick?: true; /** Es el segundo ataque de Cleave o de Horde Breaker: no gasta nada, pero solo hay uno por turno. */ otro?: OtroAtaque }

/**
 * El ataque con arma que no va en la acción de Atacar:
 * - `secundaria` [2014: Two-Weapon Fighting; 2024: propiedad Ligera]: tras atacar en su turno, el de la otra mano gasta la
 *   acción adicional; `nick`, la primera vez en el turno, nada («you can make it as part of the Attack action»).
 * - `tras`: con la adicional tras un conjuro (magiaDeGuerra.ts), cuando ya no le queda acción.
 * Sin adicional, null: es otro ataque de los suyos.
 */
export function pagoAparte(e: Estado, id: string, con: ConArma): 'secundaria' | 'nick' | 'tras' | null {
  if (!con.arma || !e.encuentro?.activo || e.encuentro.turno !== id) return null;
  const eco = economiaDe(e, id);
  if ((eco.sueltos ?? 0) > 0) return null;
  const libre = !agotadoRecurso(e, id, 'adicional');
  if (con.secundaria && (eco.ataques ?? 0) > 0) {
    if (con.nick && !eco.nick) return 'nick';
    if (libre) return 'secundaria';
  }
  return eco.trasConjuro && libre && !atacando(e, id) && agotadoRecurso(e, id, 'accion') ? 'tras' : null;
}

/**
 * Un ataque dentro de la acción de Atacar (con un arma, o Empujar y Agarrar, que sustituyen a uno de sus ataques): el
 * primero gasta la acción y los siguientes van dentro de ella hasta los que dé su Ataque extra; al pasarse, otra acción
 * de Atacar. Se lleva la cuenta en `economia.ataques`. Sin mirar si está en combate (lo mira quien la llama). Una criatura
 * dice con `que` cuál de sus acciones es: solo sigue dentro si le queda en su Ataque múltiple.
 */
export function gastarAtaque(e: Estado, id: string, que: string = ATAQUE_COMUN, con: ConArma = {}): Estado {
  const otro = con.otro;
  if (otro) return fijar(e, id, (eco) => ({ ...eco, otros: [...new Set([...(eco.otros ?? []), otro])] }));
  const aparte = pagoAparte(e, id, con);
  if (aparte === 'nick') return fijar(e, id, (eco) => ({ ...eco, nick: true }));
  if (aparte) return fijar(gastar(e, id, 'adicional'), id, ({ trasConjuro, ...eco }) => (aparte === 'tras' || !trasConjuro ? eco : { ...eco, trasConjuro }));
  const sueltos = economiaDe(e, id).sueltos ?? 0;
  if (sueltos > 0) return fijar(e, id, ({ sueltos: _s, ...eco }) => (sueltos > 1 ? { ...eco, sueltos: sueltos - 1 } : eco));
  const previos = economiaDe(e, id).ataques ?? 0;
  const receta = recetaDeCriatura(e, id);
  if (receta) {
    const sigue = sigueMultiataque(e, id, que), multi = sigue ? [...economiaDe(e, id).multi!, que] : cabeEnMultiataque(receta, [], que) ? [que] : [];
    return fijar(sigue ? e : gastar(e, id, 'accion'), id, ({ multi: _m, ...eco }) => ({ ...eco, ...(multi.length ? { multi } : {}), ataques: Math.min(99, previos + 1) }));
  }
  // El Ataque extra es solo «en tu turno» (2014 y 2024): lo preparado es un solo ataque
  if (vaPreparada(e, id)) return gastar(e, id, 'accion');
  const x = previos % ataquesPorAccion(e, id) === 0 ? gastar(e, id, 'accion') : e;
  return fijar(x, id, (eco) => ({ ...eco, ataques: Math.min(99, previos + 1) }));
}

/** En combate, atacar con un arma (gastarAtaque). Fuera de combate, nada. */
export function gastarPorAtaque(e: Estado, id: string, quiere = true, con: ConArma = {}): Estado {
  return cuentaGasto(e, id, quiere) ? gastarAtaque(e, id, ATAQUE_COMUN, con) : e;
}

/** Con «pedir confirmación» (A5.7): lo que gastaría esa habilidad ahora, para preguntarlo al usarla (si no, null). */
export function gastoAPreguntar(e: Estado, personajeId: string, habilidadId: string): Recurso | null {
  if (modoAutomatismo(e, 'gastoAccion') !== 'confirmar' || !e.encuentro?.activo || !e.encuentro.orden.some((p) => p.id === personajeId)) return null;
  return costeHabilidad(e, personajeId, habilidadId);
}

/** Velocidad a pie, en pies (la que se puede gastar moviéndose). */
export const velocidadDe = (e: Estado, id: string) => actorDe(e, id)?.velocidad.caminar ?? 30;
