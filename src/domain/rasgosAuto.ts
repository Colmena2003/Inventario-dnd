// Rasgos de clase que la app sabe resolver sola. Los rasgos se escriben a mano (nombre, texto y usos), así que se
// reconocen por su nombre: quien ya tiene «Imposición de manos» en la ficha no tiene que rehacerla. Una receta dice
// a quién afecta, cuánto gasta y qué hace; el resto de rasgos sigue funcionando como siempre. Además, cualquier
// rasgo con una sola tirada de curación se resuelve igual (cura al elegido y gasta su uso).
// Igual que los conjuros (lanzamiento.ts), se prepara un plan con los números ya sacados y `aplicarRasgo` lo repite
// sobre el estado que haya al guardar.

import { condicionDe } from './condiciones';
import { crearTirada, estiloDe, parsearFormula, CASEROS, total, type Tirada } from './dados';
import { edicionDe, type Edicion } from './ediciones';
import { mecanicaDe, tiradasDe, prepararTiradaHab, type BonosConjuro } from './habilidades';
import { hoja } from './hoja';
import { usa } from './herramientas';
import { cambiarPv } from './personajes';
import { nivelTotal, nuevoId, primerNombre } from './reglas';
import type { EfectoTemporal, Estado, HabilidadPj, Personaje, PlantillaEfecto, TarjetaLanzamiento } from './tipos';
import { aplicarEfecto, terminarConcentracion } from './uso';

export type IdReceta = 'imposicion' | 'segundo-aliento' | 'furia' | 'curacion';

export interface RecetaRasgo {
  id: IdReceta;
  /** Se elige a quién, o siempre sobre quien lo usa. */
  objetivos: 'aliado' | 'yo';
  /** Lo que hace, en una línea, con los números de este personaje. */
  lema: string;
  /** Sus usos o su reserva según el nivel; null si no depende del nivel o no se sabe. */
  usos: { max: number; recarga: string } | null;
  /** Se gastan los puntos que se elijan, y cada uno cura 1 PV. */
  reserva?: boolean;
  /** Los dados de curación. */
  dados?: string;
  /** Puntos que cuesta quitar Envenenado; sin él, no puede. */
  costeVeneno?: number;
  efecto?: PlantillaEfecto;
}

const norm = (s: string) => s.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '').trim();
const nivelDe = (p: Personaje, clase: RegExp) => p.clases.reduce((n, c) => (clase.test(norm(c.clase)) ? n + c.nivel : n), 0);

const PALADIN = /paladin/;
const GUERRERO = /guerrero|fighter/;
const BARBARO = /barbaro|barbarian/;

/** [5e] Usos de Furia por nivel de bárbaro; el nivel 20 de 2014 es ilimitado y se deja en 99. */
function usosFuria(n: number, ed: Edicion) {
  if (n >= 20 && ed === '2014') return 99;
  return n >= 17 ? 6 : n >= 12 ? 5 : n >= 6 ? 4 : n >= 3 ? 3 : 2;
}
/** [5e] Daño de Furia por nivel de bárbaro. */
const danoFuria = (n: number) => (n >= 16 ? 4 : n >= 9 ? 3 : 2);

function furia(n: number): PlantillaEfecto {
  return {
    nombre: 'Furia',
    duracion: { tipo: 'tiempo', segundos: 60 },
    modificadores: [
      { objetivo: 'dano:cac', valor: danoFuria(n) },
      { objetivo: 'resistencia', texto: 'contundente' }, { objetivo: 'resistencia', texto: 'perforante' }, { objetivo: 'resistencia', texto: 'cortante' },
      { objetivo: 'ventaja', texto: 'pruebas y salvaciones de Fuerza' },
    ],
  };
}

/** La receta de ese rasgo para ese personaje, o null si se usa a mano (o la campaña no quiere automatización). */
export function recetaDe(e: Estado, p: Personaje, h: HabilidadPj): RecetaRasgo | null {
  if (h.conjuro || !usa(e, 'automatizacion')) return null;
  const ed = edicionDe(e);
  const nombre = norm(h.nombre);
  if (nombre.startsWith('imposicion de manos') || nombre.startsWith('lay on hands')) {
    const n = nivelDe(p, PALADIN);
    return {
      id: 'imposicion', objetivos: 'aliado', reserva: true,
      lema: 'Cada punto de la reserva cura 1 PV a quien elijas',
      usos: n ? { max: 5 * n, recarga: 'Descanso largo' } : null,
      // [5e] En 2014 quitar un veneno es parte del rasgo; en 2024 llega con Toque restaurador (nivel 14)
      ...(ed === '2014' || n >= 14 ? { costeVeneno: 5 } : {}),
    };
  }
  if (nombre.startsWith('segundo aliento') || nombre.startsWith('second wind')) {
    const n = nivelDe(p, GUERRERO) || nivelTotal(p);
    return {
      id: 'segundo-aliento', objetivos: 'yo', dados: `1d10+${n}`,
      lema: `Recupera 1d10 + ${n} PV`,
      usos: ed === '2014' ? { max: 1, recarga: 'Descanso corto' } : { max: n >= 10 ? 4 : n >= 4 ? 3 : 2, recarga: 'Descanso corto' },
    };
  }
  if (nombre === 'furia' || nombre === 'rage' || nombre.startsWith('furia ') || nombre.startsWith('rage ')) {
    const n = nivelDe(p, BARBARO) || nivelTotal(p);
    return {
      id: 'furia', objetivos: 'yo', efecto: furia(n),
      lema: `+${danoFuria(n)} al daño cuerpo a cuerpo, resistencia a golpes físicos y ventaja en Fuerza durante 1 minuto. No se puede mantener concentración.`,
      usos: { max: usosFuria(n, ed), recarga: 'Descanso largo' },
    };
  }
  const tiradas = tiradasDe(h);
  if (mecanicaDe(h) === 'tirada' && tiradas.length === 1 && tiradas[0].tipo === 'curacion' && parsearFormula(tiradas[0].formula, CASEROS)) {
    return { id: 'curacion', objetivos: 'aliado', dados: tiradas[0].formula, lema: `Cura ${tiradas[0].formula} a quien elijas`, usos: null };
  }
  return null;
}

/** Lo que le queda: lo apuntado en la ficha o, en un rasgo sin contador, lo que le da su nivel. */
export function quedanDe(h: HabilidadPj, r: RecetaRasgo): number | null {
  return h.usos ?? h.usosMax ?? r.usos?.max ?? null;
}

export interface EleccionRasgo {
  personajeId: string;
  habilidadId: string;
  /** A quién; sin él, a quien lo usa. */
  objetivoId?: string;
  /** Puntos de la reserva que se gastan en curar. */
  puntos?: number;
  /** Gasta además lo que cuesta quitar Envenenado. */
  quitarVeneno?: boolean;
}

export interface PlanRasgo {
  personajeId: string;
  habilidadId: string;
  nombre: string;
  gasta: number;
  usosMax?: number;
  recarga?: string;
  objetivoId: string;
  cura: number;
  quitaVeneno: boolean;
  efecto?: EfectoTemporal;
  terminaConcentracion: boolean;
  tirada?: Tirada;
  tarjeta: TarjetaLanzamiento;
  texto: string;
}

export type ResultadoRasgo = { ok: true; plan: PlanRasgo } | { ok: false; motivo: string };

const veneno = (p: Personaje) => p.condiciones.find((c) => condicionDe(c) === 'envenenado');

/** Comprueba la elección y saca los números. `bonos`: para las curaciones que suman el modificador de conjuros. */
export function prepararRasgo(e: Estado, el: EleccionRasgo, bonos: BonosConjuro = {}, generar?: (caras: number) => number): ResultadoRasgo {
  const p = e.personajes.find((x) => x.id === el.personajeId);
  const h = p?.habilidades?.find((x) => x.id === el.habilidadId);
  if (!p || !h) return { ok: false, motivo: 'Ese rasgo ya no está en la ficha' };
  const r = recetaDe(e, p, h);
  if (!r) return { ok: false, motivo: `${h.nombre} se usa a mano` };
  const objetivo = r.objetivos === 'yo' ? p : e.personajes.find((x) => x.id === (el.objetivoId ?? p.id));
  if (!objetivo) return { ok: false, motivo: 'Elige a quién' };

  const quedan = quedanDe(h, r);
  const quiereVeneno = !!el.quitarVeneno && r.costeVeneno != null;
  if (quiereVeneno && !veneno(objetivo)) return { ok: false, motivo: `${primerNombre(objetivo.nombre)} no está envenenado` };
  const puntos = r.reserva ? Math.max(0, Math.floor(el.puntos ?? 0)) : 0;
  const gasta = r.reserva ? puntos + (quiereVeneno ? r.costeVeneno! : 0) : quedan == null ? 0 : 1;
  if (r.reserva && !gasta) return { ok: false, motivo: 'Elige cuántos puntos gastar' };
  if (quedan != null && gasta > quedan) return { ok: false, motivo: quedan ? `Solo quedan ${quedan}` : `${h.nombre}: no quedan usos${h.recarga ? ` (vuelve con un ${h.recarga.toLowerCase()})` : ''}` };

  const hj = hoja(e, objetivo);
  const falta = Math.max(0, hj.pvMax.total - objetivo.pvActual);
  const cura = puntos > 0 || r.dados;
  if (cura && !falta && !quiereVeneno) return { ok: false, motivo: `${primerNombre(objetivo.nombre)} ya tiene todos sus PV` };
  if (r.efecto && p.efectos?.some((x) => x.nombre === r.efecto!.nombre)) return { ok: false, motivo: `${primerNombre(p.nombre)} ya está en ${r.efecto.nombre}` };

  let tirada: Tirada | undefined;
  if (r.dados) {
    const prep = prepararTiradaHab(h, { tipo: 'curacion', formula: r.dados, ...(r.id === 'curacion' && tiradasDe(h)[0]?.modConjuros ? { modConjuros: true } : {}) }, bonos);
    if (!prep) return { ok: false, motivo: `${h.nombre}: la tirada «${r.dados}» no se entiende` };
    tirada = crearTirada({ quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p), ...prep }, generar);
  }
  const curados = tirada ? Math.max(0, total(tirada)) : puntos;
  const despues = curados ? cambiarPv(e, objetivo.id, curados) : null;
  const quien = primerNombre(objetivo.nombre);
  const cambios = [
    ...(despues ? [`Recupera ${despues.despues - despues.antes} PV (${despues.antes} → ${despues.despues})`] : []),
    ...(quiereVeneno ? ['Deja de estar envenenado'] : []),
    ...(r.efecto ? [r.lema] : []),
  ];
  const efecto: EfectoTemporal | undefined = r.efecto ? { ...r.efecto, id: nuevoId('ef'), origen: primerNombre(p.nombre) } : undefined;
  const gasto = r.reserva && quedan != null ? `Gasta ${gasta} de ${quedan} puntos` : undefined;
  return {
    ok: true,
    plan: {
      personajeId: p.id, habilidadId: h.id, nombre: h.nombre, gasta,
      ...(h.usosMax == null && r.usos ? { usosMax: r.usos.max, recarga: r.usos.recarga } : {}),
      objetivoId: objetivo.id, cura: curados, quitaVeneno: quiereVeneno, efecto, terminaConcentracion: r.id === 'furia', tirada,
      tarjeta: {
        rasgo: true, habilidadId: h.id, nombre: h.nombre, ...(h.iconoUrl ? { iconoUrl: h.iconoUrl } : {}), tipo: efecto ? 'mejora' : 'curacion', nivel: 0, nivelEspacio: 0,
        ...(h.coste ? { coste: h.coste } : {}), ...(gasto ? { gasto } : {}),
        tiradas: tirada ? [{ tipo: 'curacion', tirada }] : [],
        objetivos: [{ personajeId: objetivo.id, nombre: quien, cambios }],
      },
      texto: `${h.nombre}: ${quien}${despues ? ` recupera ${despues.despues - despues.antes} PV` : quiereVeneno ? ' deja de estar envenenado' : ' entra en furia'}`,
    },
  };
}

/** Aplica el plan sobre el estado que haya al guardar; si ya no quedan usos (otro navegador), no se hace. */
export function aplicarRasgo(e: Estado, plan: PlanRasgo): Estado {
  const p = e.personajes.find((x) => x.id === plan.personajeId);
  const h = p?.habilidades?.find((x) => x.id === plan.habilidadId);
  if (!p || !h) throw new Error('Ese rasgo ya no está en la ficha');
  const max = h.usosMax ?? plan.usosMax;
  const quedan = h.usos ?? max;
  if (plan.gasta && quedan != null && quedan < plan.gasta) throw new Error(`${h.nombre}: no quedan usos`);
  let r: Estado = {
    ...e,
    personajes: e.personajes.map((x) => (x.id !== p.id ? x : {
      ...x,
      habilidades: x.habilidades!.map((y) => (y.id !== h.id || max == null ? y : {
        ...y, usosMax: max, usos: (quedan ?? max) - plan.gasta, ...(y.recarga || !plan.recarga ? {} : { recarga: plan.recarga }),
      })),
    })),
  };
  if (plan.terminaConcentracion) r = terminarConcentracion(r, p.id);
  if (plan.efecto) r = aplicarEfecto(r, [p.id], plan.efecto);
  if (plan.quitaVeneno) r = { ...r, personajes: r.personajes.map((x) => (x.id === plan.objetivoId ? { ...x, condiciones: x.condiciones.filter((c) => condicionDe(c) !== 'envenenado') } : x)) };
  if (plan.cura && r.personajes.some((x) => x.id === plan.objetivoId)) r = cambiarPv(r, plan.objetivoId, plan.cura).estado;
  return r;
}

/** Al subir de nivel, las reservas y usos que dependen de él se ponen al día y se gana la diferencia. */
export function ajustarUsosPorNivel(e: Estado, personajeId: string): Estado {
  const p = e.personajes.find((x) => x.id === personajeId);
  if (!p?.habilidades?.length) return e;
  let cambia = false;
  const habilidades = p.habilidades.map((h) => {
    const u = recetaDe(e, p, h)?.usos;
    if (!u || h.usosMax === u.max) return h;
    cambia = true;
    const antes = h.usosMax ?? 0;
    return { ...h, usosMax: u.max, usos: Math.max(0, Math.min(u.max, (h.usos ?? antes) + u.max - antes)), recarga: h.recarga ?? u.recarga };
  });
  return cambia ? { ...e, personajes: e.personajes.map((x) => (x.id === p.id ? { ...x, habilidades } : x)) } : e;
}
