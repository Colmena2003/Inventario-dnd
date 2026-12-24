// Para las pruebas de las dotes: un personaje con esa dote, en su turno, con un trasgo al lado y un aliado a 5 pies.
import dotes from '../data/compendio/dotes.json';
import { accion, aplicarAccion } from './acciones';
import { cambiarAutomatismo } from './automatismos';
import type { EntradaDote } from './compendio';
import { heroe } from './heroePrueba';
import { ajustarUsosPorNivel, prepararRasgo, recetaDe } from './rasgosAuto';
import type { EntradaRegistro, Estado, HabilidadPj, Personaje } from './tipos';

export const DOTES = dotes as unknown as EntradaDote[];
export const DM = { rol: { tipo: 'dm' as const }, actor: 'DM' };
const ENTRADA = { id: 'r1', creada: 5, tipo: 'accion', texto: 'Usa un rasgo' } as unknown as EntradaRegistro;

export const entradaDote = (nombre: string, version: '2014' | '2024') => {
  const x = DOTES.find((y) => y.nombre === nombre && y.version === version);
  if (!x) throw new Error(`No está ${nombre} (${version})`);
  return x;
};
/** La dote como queda en la ficha. */
export const enFicha = (nombre: string, version: '2014' | '2024', mas: Partial<HabilidadPj> = {}): HabilidadPj => {
  const x = entradaDote(nombre, version);
  return { id: 'dote', nombre: x.nombre, tipo: 'dote', compendioId: x.id, descripcion: x.descripcion, modificadores: x.modificadores, ...(x.usosMax ? { usosMax: x.usosMax, usos: x.usosMax, recarga: x.recarga } : {}), ...mas };
};

/** `nombre`: la dote; `mas`: lo que lleve su rasgo (lo elegido); `pj`: cambios del personaje; `otras`: más rasgos. */
export function con(nombre: string, version: '2014' | '2024', o: { nivel?: number; clase?: string; mas?: Partial<HabilidadPj>; pj?: Partial<Personaje>; otras?: HabilidadPj[] } = {}): Estado {
  const h = heroe(`clase:${o.clase ?? 'fighter'}${version === '2024' ? '-2024' : ''}`, o.nivel ?? 5, undefined, { edicion: version });
  const p = h.personajes[0], aliado = h.personajes[1];
  const e = {
    ...h, objetos: h.objetos.filter((x) => x.propietario.tipo !== 'personaje' || x.propietario.id !== p.id),
    personajes: [{ ...p, ...o.pj, habilidades: [...p.habilidades!, ...(o.otras ?? []), enFicha(nombre, version, o.mas)] }, ...h.personajes.slice(1)],
    escenas: [{ id: 's', nombre: 'S', ancho: 20, alto: 20 }], mesa: { activa: 's' }, registro: [],
    fichas: [[p.id, 5, 5], ['i1', 6, 5], [aliado.id, 5, 6]].map(([a, x, y]) => ({ id: `f${a}`, escenaId: 's', actorId: a, x, y })),
    bestiario: [{ id: 'c', nombre: 'Trasgo', ca: 12, pv: 60, actitud: 'agresiva', caracteristicas: { fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 }, habilidades: [] }],
    instancias: [{ id: 'i1', criaturaId: 'c', nombre: 'Trasgo', ca: 12, pvActual: 60, pvMax: 60, condiciones: [] }],
    encuentro: { activo: true, ronda: 1, turno: p.id, turnoDesde: 1, orden: [{ id: p.id, tipo: 'personaje', iniciativa: 20 }, { id: 'i1', tipo: 'criatura', iniciativa: 5 }] },
  } as unknown as Estado;
  return ajustarUsosPorNivel(cambiarAutomatismo(e, 'cadaUnoSuSalvacion', false), p.id);
}
export const yo = (e: Estado) => e.personajes[0];
export const dote = (e: Estado) => yo(e).habilidades!.find((h) => h.id === 'dote')!;
export const receta = (e: Estado) => recetaDe(e, yo(e), dote(e));
export const opcion = (e: Estado, id?: string) => {
  const l = receta(e)?.opciones ?? [], o = id ? l.find((x) => x.id === id) : l[0];
  if (!o) throw new Error(`${dote(e).nombre}: no hay «${id}» entre ${l.map((x) => x.id).join(', ')}`);
  return o;
};
/** Usa la dote (o una de sus opciones) contra el trasgo, un aliado o uno mismo; todos los dados sacan `dado`. */
export function usar(e: Estado, id?: string, extra: object = {}, dado = 1): Estado {
  const o = opcion(e, id);
  const r = prepararRasgo(e, {
    personajeId: yo(e).id, habilidadId: 'dote', opcion: o.id,
    ...(o.objetivos === 'enemigo' ? { criaturas: ['i1'] } : { objetivoId: o.objetivos === 'otro' ? e.personajes[1].id : yo(e).id }), ...extra,
  }, {}, () => dado);
  if (!r.ok) throw new Error(r.motivo);
  return aplicarAccion(e, accion({ tipo: 'usar-rasgo', plan: r.plan, entrada: ENTRADA }, DM, 5));
}
export const trasgo = (e: Estado) => e.instancias!.find((x) => x.id === 'i1')!;
export const pasaTurno = (e: Estado, t = 9) => aplicarAccion(e, accion({ tipo: 'cambiar-turno', dir: 1, desde: e.encuentro!.turno }, DM, t));
