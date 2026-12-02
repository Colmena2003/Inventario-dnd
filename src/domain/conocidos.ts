// El registro de PNJ (C-5, C1 del Listado C). Dos registros, como los dos bestiarios:
//   · el del Máster (pnj.ts, store/pnj.ts): cada PNJ con todo lo que sabe de él (región, facción, relaciones, notas,
//     lo secreto y, si quiere, su ficha de juego). Vive en su tabla `pnj` y no llega nunca a un jugador;
//   · el de la party («Personajes conocidos», en el cofre): lo que los jugadores saben. Lo apuntan ellos mismos o se lo
//     pasa el Máster con las partes que elija (`conocidoDesdePnj`), igual que `datosParaParty` del bestiario.
// Quién ve cada persona conocida (A1.3, como el diario): toda la party, o solo algunos personajes (`loVen`, lo pone el
// Máster). Con tablas lo decide el servidor (nivel_fila 'conocidos' en supabase/20-pnj-registro.sql); sin servidor, la
// pantalla con `conocidosPara`.
// Relaciones: cada una apunta a otra persona por su id en el registro del Máster (si viene de él) o en el de la party.
// En el de la party solo se enseñan las que llevan a alguien que la party también conoce (`relacionesVisibles`): las
// demás aparecen solas el día que el Máster pasa a esa otra persona.

import { norm } from './texto';
import type { Estado } from './tipos';

export type EstadoPnj = 'vivo' | 'muerto' | 'desaparecido' | 'desconocido';
export type ActitudPnj = 'amistosa' | 'neutral' | 'hostil';

export const ESTADOS_PNJ: { id: EstadoPnj; texto: string }[] = [
  { id: 'vivo', texto: 'Vivo' }, { id: 'muerto', texto: 'Muerto' }, { id: 'desaparecido', texto: 'Desaparecido' }, { id: 'desconocido', texto: 'Se desconoce' },
];
export const ACTITUDES_PNJ: { id: ActitudPnj; texto: string }[] = [
  { id: 'amistosa', texto: 'Amistoso' }, { id: 'neutral', texto: 'Neutral' }, { id: 'hostil', texto: 'Hostil' },
];

/** Sugerencias para el tipo de relación (se puede escribir cualquier otra). Se leen «Osric es … Liesl». */
export const TIPOS_RELACION = [
  'Padre de', 'Madre de', 'Hijo de', 'Hija de', 'Hermano de', 'Hermana de', 'Pareja de', 'Pariente de',
  'Amigo de', 'Aliado de', 'Rival de', 'Enemigo de', 'Trabaja para', 'Jefe de', 'Mentor de', 'Le debe dinero a',
];

/** «Osric es Padre de Liesl»: `con`, el id de Liesl en el registro del que viene la relación. */
export interface RelacionPnj { tipo: string; con: string }

/** Lo que se sabe de un PNJ además de su nombre y retrato: lo mismo en los dos registros. */
export interface DatosPnj {
  /** Cargo u oficio: «Alcalde de Puertoniebla». */
  cargo?: string;
  region?: string;
  faccion?: string;
  estado?: EstadoPnj;
  actitud?: ActitudPnj;
  relaciones?: RelacionPnj[];
  notas?: string;
}

/** Una nota de la party sobre una persona conocida, firmada con el personaje que la escribe. */
export interface NotaConocido { id: string; autor: string; texto: string; fecha: number }

/** Una persona del registro de la party. */
export interface Conocido extends DatosPnj {
  id: string;
  nombre: string;
  imagenUrl?: string;
  /** Raza, clase y lo básico de combate, si el Máster lo ha pasado. */
  juego?: string;
  /** El PNJ del Máster del que viene (si lo pasó él). */
  origen?: string;
  /** Solo lo ven estos personajes (además del Máster); sin él, toda la party. Lo decide el Máster. */
  loVen?: string[];
  notasParty?: NotaConocido[];
  /** El personaje que lo apuntó (o «dm»): solo él o el Máster lo borra. */
  creadoPor?: string;
  creada: number;
  actualizada: number;
}

export const AUTOR_DM = 'dm';
export const CONOCIDOS_MAX = 500;
export const NOTAS_MAX = 100;
export const LARGO_NOMBRE = 80;
export const LARGO_CAMPO = 80;
export const LARGO_NOTAS = 4000;
export const RELACIONES_MAX = 30;

/** Las partes que el Máster puede pasar, además de lo básico (nombre, retrato y cargo), que va siempre. */
export type PartePnj = 'lugar' | 'relaciones' | 'notas' | 'estado' | 'juego';
export const PARTES_PNJ: { id: PartePnj; texto: string; detalle: string }[] = [
  { id: 'lugar', texto: 'Región y facción', detalle: 'De dónde es y para quién trabaja' },
  { id: 'relaciones', texto: 'Relaciones', detalle: 'Solo con personas que la party también conoce' },
  { id: 'notas', texto: 'Notas', detalle: 'Las notas del PNJ (nunca las secretas del Máster)' },
  { id: 'estado', texto: 'Estado y actitud', detalle: 'Si vive y cómo trata a la party' },
  { id: 'juego', texto: 'Raza y clase', detalle: 'Lo que se ve de él: raza, clase y nivel' },
];
export const PARTES_POR_DEFECTO: PartePnj[] = ['lugar', 'relaciones', 'notas'];

export const autorDe = (rol: { tipo: string; personajeId?: string } | null | undefined): string | null =>
  !rol ? null : rol.tipo === 'dm' ? AUTOR_DM : rol.tipo === 'jugador' && rol.personajeId ? rol.personajeId : null;

/** Las columnas de lectura de su fila (como un documento del diario): a la vista de todos o solo de algunos. */
export function columnasConocido(c: Pick<Conocido, 'loVen'>): { acceso: string; para: string | null } {
  return c.loVen?.length ? { acceso: 'ninguno', para: c.loVen.join(',') } : { acceso: 'observador', para: null };
}

/** Lo ve este lector: el Máster todo; un jugador, lo de todos y lo que el Máster le enseña a uno de sus personajes. */
export const veConocido = (c: Pick<Conocido, 'loVen'>, esDm: boolean, personajes: string[]) =>
  esDm || !c.loVen?.length || c.loVen.some((id) => personajes.includes(id));

/** El registro de la party tal como lo ve el lector (también sin servidor). */
export const conocidosPara = (e: Pick<Estado, 'conocidos'>, esDm: boolean, personajes: string[]) =>
  (e.conocidos ?? []).filter((c) => veConocido(c, esDm, personajes));

/** La persona a la que lleva una relación: por su id en el registro de la party o por el PNJ del Máster del que viene. */
export const destinoRelacion = (r: RelacionPnj, lista: Conocido[]) => lista.find((c) => c.id === r.con) ?? lista.find((c) => c.origen === r.con);

/** Las relaciones que se enseñan: solo las que llevan a alguien de la lista (la que ve el lector). */
export function relacionesVisibles(c: Conocido, lista: Conocido[]): { tipo: string; quien: Conocido }[] {
  return (c.relaciones ?? []).flatMap((r) => {
    const quien = destinoRelacion(r, lista);
    return quien && quien.id !== c.id ? [{ tipo: r.tipo, quien }] : [];
  });
}

/** Quién tiene una relación con esta persona (las que llevan a ella desde otras de la lista). */
export function relacionesHacia(c: Conocido, lista: Conocido[]): { tipo: string; quien: Conocido }[] {
  return lista.flatMap((o) => (o.id === c.id ? [] : (o.relaciones ?? [])
    .filter((r) => r.con === c.id || (!!c.origen && r.con === c.origen))
    .map((r) => ({ tipo: r.tipo, quien: o }))));
}

/** Las regiones o facciones ya escritas, sin repetir (por si una lleva otra mayúscula o acento): para sugerirlas. */
export function sugerencias(listas: (string | undefined)[]): string[] {
  const vistas = new Map<string, string>();
  for (const x of listas) {
    const t = x?.trim();
    if (t && !vistas.has(norm(t))) vistas.set(norm(t), t);
  }
  return [...vistas.values()].sort((a, b) => a.localeCompare(b, 'es'));
}

const recorta = (t: string | undefined, max: number) => {
  const x = t?.trim();
  return x ? x.slice(0, max) : undefined;
};

/** Los datos de un PNJ limpios: sin espacios sobrantes, sin campos vacíos y sin relaciones repetidas o vacías. */
export function limpiarDatosPnj(d: DatosPnj): DatosPnj {
  const visto = new Set<string>();
  const relaciones = (d.relaciones ?? []).flatMap((r) => {
    const tipo = recorta(r.tipo, LARGO_CAMPO);
    const clave = `${norm(tipo ?? '')}|${r.con}`;
    if (!tipo || !r.con || visto.has(clave)) return [];
    visto.add(clave);
    return [{ tipo, con: r.con }];
  }).slice(0, RELACIONES_MAX);
  const r: DatosPnj = {
    cargo: recorta(d.cargo, LARGO_CAMPO), region: recorta(d.region, LARGO_CAMPO), faccion: recorta(d.faccion, LARGO_CAMPO),
    estado: ESTADOS_PNJ.some((x) => x.id === d.estado) ? d.estado : undefined,
    actitud: ACTITUDES_PNJ.some((x) => x.id === d.actitud) ? d.actitud : undefined,
    relaciones: relaciones.length ? relaciones : undefined,
    notas: recorta(d.notas, LARGO_NOTAS),
  };
  return Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined)) as DatosPnj;
}

export function motivoNombre(nombre: string): string | null {
  if (!nombre.trim()) return 'Ponle un nombre';
  if (nombre.trim().length > LARGO_NOMBRE) return `El nombre es demasiado largo (máximo ${LARGO_NOMBRE} letras)`;
  return null;
}

/** Lo que el Máster sabe de su PNJ y se lleva al registro de la party. */
export interface PnjParaPasar extends DatosPnj {
  id: string;
  nombre: string;
  imagenUrl?: string;
  juego?: string;
}

/**
 * Los datos de un PNJ del Máster para el registro de la party, con lo básico y las partes elegidas. Si ya se había
 * pasado (`antes`), se ponen al día solo esas partes y se conserva lo que apuntó la party (sus notas, lo que escribió
 * de región o facción si el Máster no la pasa). Nunca pasan las notas secretas del Máster (no están en `PnjParaPasar`).
 */
export function conocidoDesdePnj(pnj: PnjParaPasar, partes: PartePnj[], antes?: Conocido): Omit<Conocido, 'id' | 'creada' | 'actualizada'> {
  const { id: _i, creada: _c, actualizada: _a, ...previo } = antes ?? { id: '', creada: 0, actualizada: 0, nombre: '' };
  const r: Omit<Conocido, 'id' | 'creada' | 'actualizada'> = { ...previo, nombre: pnj.nombre, origen: pnj.id };
  const poner = <K extends keyof typeof r>(k: K, v: (typeof r)[K] | undefined) => { if (v === undefined) delete r[k]; else r[k] = v; };
  poner('imagenUrl', pnj.imagenUrl);
  poner('cargo', pnj.cargo);
  if (partes.includes('lugar')) { poner('region', pnj.region); poner('faccion', pnj.faccion); }
  if (partes.includes('estado')) { poner('estado', pnj.estado); poner('actitud', pnj.actitud); }
  if (partes.includes('juego')) poner('juego', pnj.juego);
  if (partes.includes('relaciones')) {
    // Las del Máster sustituyen a las que venían de él; las que añadió la party (a personas suyas) se quedan
    const deLaParty = (antes?.relaciones ?? []).filter((x) => !(pnj.relaciones ?? []).some((y) => y.con === x.con && norm(y.tipo) === norm(x.tipo)));
    poner('relaciones', [...(pnj.relaciones ?? []), ...deLaParty].length ? [...(pnj.relaciones ?? []), ...deLaParty] : undefined);
  }
  if (partes.includes('notas') && pnj.notas?.trim() && !antes?.notas?.includes(pnj.notas.trim())) {
    poner('notas', [antes?.notas?.trim(), pnj.notas.trim()].filter(Boolean).join('\n\n'));
  }
  return { ...r, ...limpiarDatosPnj(r) };
}

/** La copia en el registro de la party de un PNJ del Máster, si ya se pasó. */
export const copiaDe = (lista: Conocido[] | undefined, pnjId: string) => (lista ?? []).find((c) => c.origen === pnjId);

/** Puede borrar la persona: el Máster cualquiera; un jugador, las que apuntó él y no vienen del Máster. */
export const puedeBorrarConocido = (c: Pick<Conocido, 'creadoPor' | 'origen'>, autor: string | null) =>
  autor === AUTOR_DM || (!!autor && !c.origen && c.creadoPor === autor);
