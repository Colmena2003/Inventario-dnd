// Lo que pasa solo al empezar o acabar el turno de alguien (docs/vtt/ANALISIS.md, lo que quedaba de A3.4), sin bestiario
// estructurado: se lee del texto.
//   · daño continuo: el de un efecto (lo deja un conjuro: «takes 2d6 fire damage at the start of each of its turns») o
//     el que marca el DM a mano en una criatura;
//   · regeneración: el rasgo de la criatura («regains 10 hit points at the start of its turn»; el DM decide si ese turno
//     no regenera, porque recibió ácido o fuego);
//   · recarga: la acción que se recarga con un d6 («Recharge 5–6», «Recarga 5-6») después de usarla.
// Salen como pendientes del turno (turnos.ts, pendientesTurno) y se resuelven con la acción `resolver-turno`: la tirada
// sale en el navegador y la acción lleva el resultado. Cada uno, una vez por turno (`Actor.turnoHecho`).

import { actorDe, curarActor, danarActor, fijarPvTemporalesActor, instancia, normalizar, tipoDano } from './actor';
import { azar, crearTirada, ESTILO_DM, estiloDe, parsearFormula, QUIEN_DM, total, type Tirada } from './dados';
import { regeneraciones } from './pasivasNivel';
import { plantillaDe } from './plantilla';
import { SIN_REGENERAR } from './rasgosCriatura';
import { anotar } from './registro';
import { temporalesGanados } from './pasivasDote';
import { primerNombre } from './reglas';
import { estaAlSol, quemaElSol } from './sol';
import type { EntradaRegistro, Estado, HabilidadCriatura, Instancia, Personaje } from './tipos';

export type MomentoTurno = 'inicio' | 'fin';

/** Algo que pasa en cada turno de su portador. */
export interface PorTurno {
  momento: MomentoTurno;
  /** Dados o número: «2d6», «10». */
  formula: string;
  /** El tipo de daño (en la clave de actor.ts: «fuego»); sin él, sin tipo. */
  tipoDano?: string;
  /** Es curación (regeneración), no daño. */
  cura?: boolean;
  /** Son PV temporales, no daño (Heroísmo). */
  temporales?: true;
  /** Pide antes una salvación (la dice el texto): la tarjeta lo recuerda; el DM decide. */
  conSalvacion?: boolean;
  /** Lo que dice el texto, corto, para el registro. */
  texto?: string;
}

const NUM = String.raw`(\d+d\d+(?:\s*[+-]\s*\d+)?|\d+)`;
const MOMENTO_EN = String.raw`(?:at the (start|beginning|end) of (?:each of )?(?:its|his|her|your|their|the target's) turns?)`;
const MOMENTO_ES = String.raw`(?:al (comienzo|inicio|principio|final|acabar|terminar) de (?:cada uno de )?(?:sus?|tus?) turnos?)`;

const momentoDe = (s: string): MomentoTurno => (/end|final|acabar|terminar/.test(s) ? 'fin' : 'inicio');

/** El daño o la curación de cada turno que dice un texto (en el inglés de 5etools o en español), o null. */
export function porTurnoDeTexto(texto?: string): PorTurno | null {
  if (!texto) return null;
  const t = texto.replace(/[‑‐–]/g, '-').replace(/\s+/g, ' ');
  const n = normalizar(t);
  // Regeneración: «regains 10 hit points at the start of its turn» / «recupera 10 puntos de golpe al comienzo de su turno»
  const reg = t.match(new RegExp(String.raw`regains? ${NUM} hit points ${MOMENTO_EN}`, 'i'))
    ?? n.match(new RegExp(String.raw`recupera ${NUM} (?:puntos de golpe|pg|pv) ${MOMENTO_ES}`));
  if (reg) return { momento: momentoDe(reg[2]), formula: reg[1].replace(/\s+/g, ''), cura: true, texto: 'Regeneración' };
  // Daño: en las dos órdenes, dentro de la misma frase
  for (const frase of t.split(/(?<=\.)\s/)) {
    const f = normalizar(frase);
    const a = frase.match(new RegExp(String.raw`${MOMENTO_EN}[^.]*?${NUM} (\w+) damage`, 'i'));
    const b = frase.match(new RegExp(String.raw`${NUM} (\w+) damage ${MOMENTO_EN}`, 'i'));
    const c = f.match(new RegExp(String.raw`${MOMENTO_ES}[^.]*?${NUM} (?:puntos )?de dano (?:de )?(\w+)`));
    const d = f.match(new RegExp(String.raw`${NUM} (?:puntos )?de dano (?:de )?(\w+) ${MOMENTO_ES}`));
    const conSalvacion = /saving throw|salvaci[oó]n/i.test(frase);
    if (a) return { momento: momentoDe(a[1]), formula: a[2].replace(/\s+/g, ''), ...tipo(a[3]), ...(conSalvacion ? { conSalvacion } : {}), texto: frase.trim().slice(0, 200) };
    if (b) return { momento: momentoDe(b[3]), formula: b[1].replace(/\s+/g, ''), ...tipo(b[2]), ...(conSalvacion ? { conSalvacion } : {}), texto: frase.trim().slice(0, 200) };
    if (c) return { momento: momentoDe(c[1]), formula: c[2].replace(/\s+/g, ''), ...tipo(c[3]), ...(conSalvacion ? { conSalvacion } : {}), texto: frase.trim().slice(0, 200) };
    if (d) return { momento: momentoDe(d[3]), formula: d[1].replace(/\s+/g, ''), ...tipo(d[2]), ...(conSalvacion ? { conSalvacion } : {}), texto: frase.trim().slice(0, 200) };
  }
  return null;
}

const tipo = (s: string) => { const k = tipoDano(s); return k ? { tipoDano: k } : {}; };

/** «Recharge 5–6», «(Recarga 6)», «Recarga 5-6»: el mínimo del d6 para recargar; null si no se recarga así. */
export function recargaDe(h: Pick<HabilidadCriatura, 'nombre' | 'coste' | 'recarga' | 'detalle' | 'descripcion'>): number | null {
  // La ficha estructurada la guarda sola: «5-6» o «6»
  const solo = h.recarga?.match(/^\s*([2-6])(?:\s*[-–]\s*6)?\s*$/);
  if (solo) return Number(solo[1]);
  const m = `${h.recarga ?? ''} ${h.coste ?? ''} ${h.nombre ?? ''} ${h.detalle ?? ''}`.match(/(?:recharge|recarga)\s*(\d)(?:\s*[-–]\s*6)?/i);
  const n = m ? Number(m[1]) : NaN;
  return n >= 2 && n <= 6 ? n : null;
}

/** Un pendiente de su turno, con su clave (para no repetirlo en el mismo turno). */
export type PendientePorTurno =
  | { tipo: 'por-turno'; actorId: string; clave: string; nombre: string; efecto: PorTurno }
  | { tipo: 'recarga'; actorId: string; clave: string; nombre: string; habilidadId: string; minimo: number };

/**
 * Lo que le toca a ese actor en su turno: el daño o la curación de sus efectos, lo que el DM le ha marcado, su
 * regeneración y las recargas de lo que ha usado. Sin lo ya resuelto en este turno (`turnoDesde`).
 */
export function pendientesPorTurno(e: Estado, actorId: string, turnoDesde?: number): PendientePorTurno[] {
  const a = actorDe(e, actorId);
  if (!a) return [];
  const hecho = (k: string) => turnoDesde !== undefined && (a.turnoHecho?.[k] === turnoDesde);
  const r: PendientePorTurno[] = [];
  for (const ef of a.efectos) {
    // El marcado a mano o, si no, lo que digan sus notas («1d4 de fuego al comienzo de tus turnos»)
    const x = ef.porTurno ?? porTurnoDeTexto(ef.modificadores.filter((m) => m.objetivo === 'nota' && m.texto).map((m) => m.texto).join('. '));
    if (x) r.push({ tipo: 'por-turno', actorId, clave: `ef:${ef.id}`, nombre: ef.nombre, efecto: x });
  }
  const p = e.personajes.find((x) => x.id === actorId);
  for (const x of p ? regeneraciones(e, p, a.pvMax) : []) r.push({ tipo: 'por-turno', actorId, clave: `rasgo:${x.id}`, nombre: x.nombre, efecto: { momento: x.momento, formula: x.formula, cura: true } });
  const i = instancia(e, actorId);
  if (i) {
    (i.porTurno ?? []).forEach((x, n) => r.push({ tipo: 'por-turno', actorId, clave: `dm:${n}`, nombre: x.texto ?? 'Marcado por el DM', efecto: x }));
    const c = plantillaDe(e, i), sol = quemaElSol(e, actorId);
    if (sol) r.push({ tipo: 'por-turno', actorId, clave: `sol:${sol.habilidadId}`, nombre: 'Empieza al sol', efecto: { momento: 'inicio', formula: sol.formula, tipoDano: 'radiante' } });
    for (const h of c?.habilidades ?? []) {
      if (h.tipo === 'rasgo') {
        // Una pasiva automática de la ficha (fichaCriatura.ts) dice ella misma qué hace al empezar o acabar su turno
        const disparos = (h.automatizacion ?? (h.modificadores?.length || h.disparos?.length ? 'auto' : 'texto')) === 'auto'
          ? (h.disparos ?? []).filter((d) => (d.cuando === 'inicio-turno' || d.cuando === 'fin-turno') && d.formula) : [];
        disparos.forEach((d, n) => r.push({
          tipo: 'por-turno', actorId, clave: `pasiva:${h.id}:${n}`, nombre: h.nombre ?? 'Pasiva',
          efecto: {
            momento: d.cuando === 'fin-turno' ? 'fin' : 'inicio', formula: d.formula!, ...(d.tipo ? { tipoDano: tipoDano(d.tipo) } : {}),
            ...(d.cura ? { cura: true } : {}), ...(d.salvacion ? { conSalvacion: true } : {}), ...(d.nota ? { texto: d.nota } : {}),
          },
        }));
        const x = disparos.length ? null : porTurnoDeTexto(`${h.nombre ?? ''}. ${h.descripcion ?? ''}`);
        // «If it has at least 1 hit point», y el trol quemado, que no regenera en su próximo turno (rasgosCriatura.ts)
        const frenada = (a.pvActual <= 0 && /at least 1 hit point/i.test(h.descripcion ?? '')) || (i.efectos ?? []).some((ef) => ef.id === SIN_REGENERAR)
          // «…and isn't in sunlight»: el vampiro de 2014
          || (/isn't in sunlight/i.test(h.descripcion ?? '') && estaAlSol(e, actorId));
        if (x?.cura && !frenada) r.push({ tipo: 'por-turno', actorId, clave: `rasgo:${h.id}`, nombre: h.nombre ?? 'Regeneración', efecto: x });
      }
      const min = recargaDe(h);
      if (min && (i.recargando ?? []).includes(h.id)) r.push({ tipo: 'recarga', actorId, clave: `recarga:${h.id}`, nombre: h.nombre ?? 'Acción', habilidadId: h.id, minimo: min });
    }
  }
  // Una criatura derrotada ya no regenera ni recarga (la regeneración del trol, si vuelve a 0 sin regenerar, la decide el DM)
  return r.filter((x) => !hecho(x.clave) && (a.pvActual > 0 || (x.tipo === 'por-turno' && !!x.efecto.cura)));
}

/**
 * El daño de cada turno de lo que tienen puesto, en el turno de `turno`: el suyo («at the start of each of the target's
 * turns») y el que toca en el de quien se lo puso (el ácido del estómago, «at the start of each of the behir's turns»).
 */
export function porTurnoDeCondiciones(e: Estado, turno: string, turnoDesde?: number): PendientePorTurno[] {
  return [...e.personajes, ...(e.instancias ?? [])].flatMap((x) => Object.entries(x.detalleCondiciones ?? {}).flatMap(([k, d]) => {
    const p = d.porTurno, clave = `cond:${k}`;
    if (!p || (p.deQuien === 'criatura' ? d.origen : x.id) !== turno || (turnoDesde !== undefined && x.turnoHecho?.[clave] === turnoDesde)) return [];
    // A 0 PV el daño le sigue llegando a un personaje (fallos de muerte); una criatura ya ha caído
    if (x.pvActual <= 0 && (instancia(e, x.id) || (x as Personaje).muerte?.fallos === 3)) return [];
    const { deQuien: _q, ...efecto } = p;
    return [{ tipo: 'por-turno' as const, actorId: x.id, clave, nombre: d.fuente ?? k, efecto }];
  }));
}

/** Tira lo de un pendiente (el daño o la curación, o el d6 de la recarga). La acción lleva la tirada. */
export function tirarPorTurno(e: Estado, x: PendientePorTurno, generar: (caras: number) => number = azar): Tirada {
  const p = e.personajes.find((y) => y.id === x.actorId);
  const a = actorDe(e, x.actorId)!;
  const formula = x.tipo === 'recarga' ? '1d6' : x.efecto.formula;
  const f = parsearFormula(formula);
  const motivo = x.tipo === 'recarga' ? `Recarga de ${x.nombre} (${x.minimo}-6)`
    : `${x.nombre} · ${x.efecto.temporales ? 'PV temporales' : x.efecto.cura ? 'curación' : `daño${x.efecto.tipoDano ? ` ${x.efecto.tipoDano}` : ''}`}`;
  return crearTirada({
    quien: p ? p.id : QUIEN_DM, nombre: p ? primerNombre(p.nombre) : a.nombre, estilo: p ? estiloDe(p) : ESTILO_DM,
    seleccion: f?.seleccion ?? {}, modificador: f?.modificador ?? (Number(formula) || 0), motivo, sinCritico: true,
    ...(instancia(e, x.actorId)?.oculta ? { privada: true } : {}),
  }, generar);
}

/**
 * Resuelve el pendiente con su tirada: aplica el daño (con sus defensas) o la curación, o recarga la acción si sale el
 * mínimo; `aplicar: false` lo da por resuelto sin aplicarlo (el trol que recibió fuego no regenera; superó la
 * salvación). Queda apuntado en el registro y en el actor, para no repetirlo en este turno.
 */
export function resolverPorTurno(e: Estado, actorId: string, clave: string, tirada: Tirada | null, aplicar: boolean, base: Pick<EntradaRegistro, 'id' | 'fecha' | 'autor'>): Estado {
  const enc = e.encuentro;
  const x = [...pendientesPorTurno(e, actorId, enc?.turnoDesde), ...porTurnoDeCondiciones(e, enc?.turno ?? actorId, enc?.turnoDesde).filter((y) => y.actorId === actorId)].find((y) => y.clave === clave);
  if (!x) throw new Error('Eso ya está resuelto en este turno');
  let r = e;
  let nota: string;
  if (x.tipo === 'recarga') {
    const recarga = !!tirada && total(tirada) >= x.minimo;
    if (recarga) r = fijarInstancia(r, actorId, (i) => ({ ...i, recargando: (i.recargando ?? []).filter((id) => id !== x.habilidadId) }));
    nota = recarga ? `${x.nombre}: recargada` : `${x.nombre}: aún no`;
  } else if (!aplicar || !tirada) {
    nota = `${x.nombre}: sin efecto este turno`;
  } else {
    const n = Math.max(0, total(tirada));
    r = x.efecto.temporales ? fijarPvTemporalesActor(r, actorId, Math.max(temporalesGanados(r.personajes.find((q) => q.id === actorId), n), actorDe(r, actorId)?.pvTemporales ?? 0)) : x.efecto.cura ? curarActor(r, actorId, n) : danarActor(r, actorId, n, { tipo: x.efecto.tipoDano, magico: true }).estado;
    nota = `${x.nombre}: ${x.efecto.temporales ? `${n} PV temporales` : x.efecto.cura ? `recupera ${n} PV` : `${n} de daño${x.efecto.tipoDano ? ` ${x.efecto.tipoDano}` : ''}`}`;
  }
  // Una vez por turno
  if (enc?.turnoDesde !== undefined) r = fijarActor(r, actorId, (y) => ({ ...y, turnoHecho: { ...(y.turnoHecho ?? {}), [clave]: enc.turnoDesde! } }));
  const oculta = !!instancia(e, actorId)?.oculta;
  return anotar(r, tirada
    ? { ...base, quien: e.personajes.some((p) => p.id === actorId) ? actorId : QUIEN_DM, tipo: 'tirada', tirada, nota } as EntradaRegistro
    : { ...base, quien: QUIEN_DM, tipo: 'mensaje', texto: nota, ...(oculta ? { para: QUIEN_DM } : {}) } as EntradaRegistro);
}

/** La criatura ha usado una acción que se recarga: hasta que salga en el d6, no la tiene. */
export function usarRecarga(e: Estado, instanciaId: string, habilidadId: string): Estado {
  const i = instancia(e, instanciaId);
  const h = i && plantillaDe(e, i)?.habilidades.find((x) => x.id === habilidadId);
  if (!i || !h || !recargaDe(h)) throw new Error('Esa acción no se recarga');
  if ((i.recargando ?? []).includes(habilidadId)) return e;
  // «At the start of each of the monster's turns»: el d6 se tira en su próximo turno, no en este en que la acaba de usar
  const desde = e.encuentro?.activo ? e.encuentro.turnoDesde : undefined;
  return fijarInstancia(e, instanciaId, (x) => ({
    ...x, recargando: [...(x.recargando ?? []), habilidadId],
    ...(desde !== undefined ? { turnoHecho: { ...(x.turnoHecho ?? {}), [`recarga:${habilidadId}`]: desde } } : {}),
  }));
}

/** El DM marca a mano en una criatura lo que le pasa en cada turno (sangra, arde…), o lo quita (null). */
export function marcarPorTurno(e: Estado, instanciaId: string, lista: PorTurno[]): Estado {
  if (!instancia(e, instanciaId)) throw new Error('Esa criatura ya no está en el combate');
  if (lista.some((x) => !['inicio', 'fin'].includes(x.momento) || !parsearFormula(x.formula) && !/^\d+$/.test(x.formula))) throw new Error('La fórmula no vale: «2d6» o «5»');
  return fijarInstancia(e, instanciaId, (i) => {
    const { porTurno: _p, ...resto } = i;
    return lista.length ? { ...resto, porTurno: lista.slice(0, 10) } : resto;
  });
}

const fijarInstancia = (e: Estado, id: string, f: (i: Instancia) => Instancia): Estado =>
  ({ ...e, instancias: (e.instancias ?? []).map((i) => (i.id === id ? f(i) : i)) });

const fijarActor = (e: Estado, id: string, f: <T extends Personaje | Instancia>(x: T) => T): Estado => ({
  ...e,
  personajes: e.personajes.map((p) => (p.id === id ? f(p) : p)),
  ...(e.instancias ? { instancias: e.instancias.map((i) => (i.id === id ? f(i) : i)) } : {}),
});
