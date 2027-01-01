// Bestiario: las criaturas con las que se ha cruzado la party. Solo el nombre es obligatorio; lo que no
// se sabe queda vacío y la interfaz lo enseña como «sin descubrir».

import { espacioDeTexto } from './distancias';
import { limpiarHabilidad, validarHabilidad } from './habilidades';
import { nuevoId } from './reglas';
import type { BotinCriatura, Caracteristica, Criatura, Estado, FichaObjeto, HabilidadCriatura, HabilidadPj, TipoHabilidad } from './tipos';

export const ACTITUDES: { id: Criatura['actitud']; texto: string }[] = [
  { id: 'agresiva', texto: 'Agresiva' }, { id: 'no agresiva', texto: 'No agresiva' }, { id: 'desconocida', texto: 'Desconocida' },
];

export const TIPOS_HABILIDAD: { id: TipoHabilidad; texto: string; uno: string }[] = [
  { id: 'rasgo', texto: 'Rasgos', uno: 'Rasgo' }, { id: 'accion', texto: 'Acciones', uno: 'Acción' },
  { id: 'reaccion', texto: 'Reacciones', uno: 'Reacción' }, { id: 'legendaria', texto: 'Acciones legendarias', uno: 'Legendaria' },
];

const CARS: Caracteristica[] = ['fue', 'des', 'con', 'int', 'sab', 'car'];

/** [5e] PX por valor de desafío. */
const PX_POR_VD: Record<string, number> = {
  0: 10, '1/8': 25, '1/4': 50, '1/2': 100, 1: 200, 2: 450, 3: 700, 4: 1100, 5: 1800, 6: 2300, 7: 2900, 8: 3900, 9: 5000,
  10: 5900, 11: 7200, 12: 8400, 13: 10000, 14: 11500, 15: 13000, 16: 15000, 17: 18000, 18: 20000, 19: 22000, 20: 25000,
  21: 33000, 22: 41000, 23: 50000, 24: 62000, 25: 75000, 26: 90000, 27: 105000, 28: 120000, 29: 135000, 30: 155000,
};
export const pxPorDesafio = (vd?: string) => (vd ? PX_POR_VD[vd.trim()] : undefined);

/** Para ordenar por desafío: «1/2» → 0,5. */
export const valorDesafio = (vd?: string) => {
  if (!vd?.trim()) return -1;
  const [a, b] = vd.trim().split('/').map(Number);
  return b ? a / b : a || 0;
};

export const criaturaVacia = (): Omit<Criatura, 'id' | 'creada' | 'actualizada'> => ({ nombre: '', actitud: 'desconocida', habilidades: [], botin: [] });
export const habilidadVacia = (tipo: TipoHabilidad = 'accion'): HabilidadCriatura => ({ id: nuevoId('h'), tipo });
export const habilidadOculta = (h: HabilidadCriatura) => !h.nombre?.trim() && !h.descripcion?.trim();

/** Una habilidad de criatura como rasgo de la ficha, para validarla, limpiarla y tirarla con lo mismo (habilidades.ts). */
export const comoRasgo = (h: HabilidadCriatura): HabilidadPj => {
  const { tipo: _t, detalle: _d, ...resto } = h;
  return { ...resto, nombre: h.nombre ?? '' };
};

/** Si hace algo más que leerse: tiradas, una salvación, efectos o usos. */
export const tieneMecanica = (h: HabilidadCriatura) => (h.mecanica ?? 'texto') !== 'texto' || !!h.efectosAtaque?.length || h.usosMax != null;

/** Por qué no se puede guardar una habilidad (las de solo texto, incluso sin nombre, siempre se pueden). */
export function validarHabCriatura(h: HabilidadCriatura): string | null {
  if (!tieneMecanica(h)) return null;
  const motivo = validarHabilidad({ ...comoRasgo(h), nombre: h.nombre?.trim() || 'Sin nombre' });
  return motivo && `${h.nombre?.trim() || 'Una habilidad sin nombre'}: ${motivo.charAt(0).toLowerCase()}${motivo.slice(1)}`;
}

/** Recorta su texto y deja sus tiradas, salvación y efectos como los de un rasgo de la ficha. */
function limpiarHabCriatura(h: HabilidadCriatura): HabilidadCriatura {
  // La ficha estructurada (fichaCriatura.ts) se guarda tal cual: es lo que la Mesa usa sola en combate
  const estructura: Partial<HabilidadCriatura> = {
    ...(h.gasto ? { gasto: h.gasto } : {}), ...(h.gastoLegendario ? { gastoLegendario: h.gastoLegendario } : {}),
    ...(h.ataque ? { ataque: h.ataque } : {}), ...(h.iconoUrl ? { iconoUrl: h.iconoUrl } : {}),
    ...(texto(h.condicionUso) ? { condicionUso: texto(h.condicionUso) } : {}), ...(h.automatizacion ? { automatizacion: h.automatizacion } : {}),
    ...(h.modificadores?.length ? { modificadores: h.modificadores } : {}), ...(h.disparos?.length ? { disparos: h.disparos } : {}),
    ...(texto(h.recarga) ? { recarga: texto(h.recarga) } : {}), ...(h.usosMax ? { usosMax: h.usosMax } : {}),
  };
  const base: HabilidadCriatura = { id: h.id, tipo: h.tipo, nombre: texto(h.nombre), detalle: texto(h.detalle), descripcion: texto(h.descripcion), coste: texto(h.coste), ...estructura };
  if (!tieneMecanica(h)) return base;
  const l = limpiarHabilidad(comoRasgo(h));
  return { ...base, mecanica: l.mecanica, tiradas: l.tiradas, salvacion: l.salvacion, efectosAtaque: l.efectosAtaque, usosMax: l.usosMax ?? estructura.usosMax, recarga: l.recarga ?? estructura.recarga };
}

/** Cuánto se sabe de una criatura, de 0 a 1: datos de combate, características y habilidades descubiertas. */
export function conocido(c: Criatura): number {
  const datos = [c.tipo, c.tamano, c.desafio, c.ca, c.pv, c.velocidad, c.sentidos, c.idiomas];
  const cars = CARS.map((k) => c.caracteristicas?.[k]);
  const habs = c.habilidades.length ? c.habilidades.filter((h) => !habilidadOculta(h)).length / c.habilidades.length : 0;
  return ([...datos, ...cars].filter((x) => x !== undefined && x !== '').length + habs * 4) / (datos.length + cars.length + 4);
}

export function validarCriatura(c: Omit<Criatura, 'id' | 'creada' | 'actualizada'>): string | null {
  if (!c.nombre.trim()) return 'Ponle un nombre a la criatura (aunque sea «Bicho del pantano»)';
  const enteros: [number | undefined, string][] = [[c.ca, 'La CA tiene'], [c.pv, 'Los PV tienen'], [c.px, 'Los PX tienen'], [c.encuentros, 'Los encuentros tienen'], [c.derrotadas, 'Las veces abatida tienen']];
  for (const [v, t] of enteros) if (v !== undefined && (!Number.isInteger(v) || v < 0)) return `${t} que ser un número entero sin signo`;
  if (c.espacio?.trim() && !espacioDeTexto(c.espacio)) return 'El espacio va en pies: «30» (6×6 casillas) o «20 × 40»';
  for (const k of CARS) {
    const v = c.caracteristicas?.[k];
    if (v !== undefined && (!Number.isInteger(v) || v < 1 || v > 30)) return `${k.toUpperCase()} va de 1 a 30`;
  }
  for (const h of c.habilidades) {
    const motivo = validarHabCriatura(h);
    if (motivo) return motivo;
  }
  return null;
}

const texto = (s?: string) => (s?.trim() ? s.trim() : undefined);

/** Recorta espacios y quita lo vacío: habilidades sin nada (salvo las «sin descubrir») y botín sin nombre. */
function limpiar<T extends Omit<Criatura, 'id' | 'creada' | 'actualizada'>>(c: T): T {
  const cars = Object.fromEntries(Object.entries(c.caracteristicas ?? {}).filter(([, v]) => v !== undefined && Number.isFinite(v)));
  const r: T = {
    ...c, nombre: c.nombre.trim(),
    caracteristicas: Object.keys(cars).length ? cars : undefined,
    habilidades: c.habilidades.map(limpiarHabCriatura),
    botin: c.botin.filter((b) => b.fichaId || b.nombre?.trim()).map((b): BotinCriatura => ({ ...b, nombre: texto(b.nombre), cantidad: texto(b.cantidad), nota: texto(b.nota) })),
  };
  for (const k of ['tipo', 'tamano', 'espacio', 'alineamiento', 'desafio', 'caNota', 'pvDados', 'velocidad', 'salvaciones', 'pericias', 'resistencias', 'inmunidades', 'vulnerabilidades', 'sentidos', 'idiomas', 'lugar', 'notas'] as const) {
    (r as Record<string, unknown>)[k] = texto(c[k]);
  }
  return r;
}

export type ResultadoCriatura = { ok: true; estado: Estado; id: string } | { ok: false; motivo: string };

export function crearCriatura(e: Estado, datos: Omit<Criatura, 'id' | 'creada' | 'actualizada'>, actor: string, ahora = Date.now()): ResultadoCriatura {
  const motivo = validarCriatura(datos);
  if (motivo) return { ok: false, motivo };
  const c: Criatura = { ...limpiar(datos), id: nuevoId('c'), creada: ahora, actualizada: ahora, creadaPor: actor || undefined };
  return { ok: true, estado: { ...e, bestiario: [...(e.bestiario ?? []), c] }, id: c.id };
}

export function editarCriatura(e: Estado, id: string, datos: Omit<Criatura, 'id' | 'creada' | 'actualizada'>, ahora = Date.now()): ResultadoCriatura {
  const antes = (e.bestiario ?? []).find((c) => c.id === id);
  if (!antes) return { ok: false, motivo: 'Esa criatura ya no está en el bestiario' };
  const motivo = validarCriatura(datos);
  if (motivo) return { ok: false, motivo };
  const c: Criatura = { ...limpiar(datos), id, creada: antes.creada, creadaPor: antes.creadaPor, actualizada: ahora };
  return { ok: true, estado: { ...e, bestiario: e.bestiario!.map((x) => (x.id === id ? c : x)) }, id };
}

/** Lo editado sobre la criatura como está ahora: lo que otro haya apuntado con el editor abierto, y no se ha tocado aquí, se queda. */
export function criaturaAlDia<T extends object>(alAbrir: T, ahora: T, editada: T): T {
  const r = { ...ahora };
  for (const k of new Set([...Object.keys(alAbrir), ...Object.keys(editada)]) as Set<keyof T>) {
    if (JSON.stringify(alAbrir[k]) === JSON.stringify(editada[k])) continue;
    if (editada[k] === undefined) delete r[k]; else r[k] = editada[k];
  }
  return r;
}

export const eliminarCriatura = (e: Estado, id: string): Estado => ({ ...e, bestiario: (e.bestiario ?? []).filter((c) => c.id !== id) });

/** Suma un encuentro (y una vez abatida si `abatida`). */
export function registrarEncuentro(e: Estado, id: string, abatida: boolean, ahora = Date.now()): Estado {
  return {
    ...e,
    bestiario: (e.bestiario ?? []).map((c) => (c.id === id
      ? { ...c, encuentros: (c.encuentros ?? 0) + 1, derrotadas: (c.derrotadas ?? 0) + (abatida ? 1 : 0), actualizada: ahora }
      : c)),
  };
}

/** Ficha de la biblioteca de una línea de botín: la enlazada o una con ese nombre. */
export function fichaDeBotin(e: Estado, b: BotinCriatura): FichaObjeto | undefined {
  const lista = e.biblioteca ?? [];
  if (b.fichaId) return lista.find((f) => f.id === b.fichaId);
  const n = b.nombre?.trim().toLocaleLowerCase('es');
  return n ? lista.find((f) => f.nombre.toLocaleLowerCase('es') === n) : undefined;
}

// ── Los dos bestiarios: el del Máster y el de la party ──────────────
// El del Máster vive en la Mesa: sus criaturas con todos los datos, ocultas a la party (acceso «ninguno», así que con
// tablas el servidor ni se las manda). El de la party vive en el cofre: lo que los jugadores han visto y saben, que
// apuntan ellos mismos. El Máster pasa una criatura suya al de la party con las partes que ya se conocen
// (`datosParaParty`); si ya estaba, se actualiza esa copia y lo que había apuntado la party se queda.

export type Libro = 'dm' | 'party';

/** En qué bestiario está. Las de antes (sin libro): las que la party veía enteras, en el suyo; las demás, en el del Máster. */
export const libroDe = (c: Pick<Criatura, 'libro' | 'acceso'>): Libro => c.libro ?? ((c.acceso ?? 'observador') === 'observador' ? 'party' : 'dm');

/** Lo que guarda cada libro sin que nadie lo elija: las del Máster, ocultas; las de la party, a la vista. */
export const deLibro = <C extends Omit<Criatura, 'id' | 'creada' | 'actualizada'>>(c: C, libro: Libro): C =>
  libro === 'dm' ? { ...c, libro, acceso: 'ninguno' } : { ...c, libro, acceso: undefined, notasDm: undefined };

export type ParteCriatura = 'combate' | 'caracteristicas' | 'defensas' | 'vulnerabilidades' | 'habilidades' | 'botin' | 'notas';

/** Lo que el Máster puede pasar a la party, además de lo básico (nombre, imagen, token, tipo, tamaño y actitud), que va siempre. */
export const PARTES_CRIATURA: { id: ParteCriatura; texto: string; detalle: string }[] = [
  { id: 'combate', texto: 'Combate', detalle: 'CA, PV, velocidad y desafío' },
  { id: 'caracteristicas', texto: 'Características', detalle: 'FUE, DES, CON, INT, SAB y CAR' },
  { id: 'defensas', texto: 'Defensas y sentidos', detalle: 'Salvaciones, pericias, resistencias, inmunidades, sentidos e idiomas' },
  { id: 'vulnerabilidades', texto: 'Vulnerabilidades', detalle: 'Solo si el grupo ya las ha descubierto' },
  { id: 'habilidades', texto: 'Rasgos y acciones', detalle: 'Todos, con su descripción' },
  { id: 'botin', texto: 'Botín', detalle: 'Lo que deja al morir' },
  { id: 'notas', texto: 'Notas', detalle: 'Las notas de la criatura (nunca las del DM)' },
];

const CAMPOS_BASICOS = ['nombre', 'imagenUrl', 'tokenUrl', 'tipo', 'tamano', 'alineamiento', 'edicion', 'actitud'] as const;
const CAMPOS_PARTE: Record<Exclude<ParteCriatura, 'notas'>, readonly (keyof Criatura)[]> = {
  combate: ['ca', 'caNota', 'pv', 'pvDados', 'velocidad', 'desafio', 'px', 'competencia', 'recursos'],
  caracteristicas: ['caracteristicas'],
  defensas: ['salvaciones', 'pericias', 'salvacionesFicha', 'habilidadesFicha', 'resistencias', 'inmunidades', 'inmuneCondiciones', 'sentidos', 'idiomas'],
  // Aparte: por defecto, solo las sabe el Máster
  vulnerabilidades: ['vulnerabilidades'],
  habilidades: ['habilidades', 'lanzador'],
  botin: ['botin'],
};

/** La copia en el bestiario de la party de una criatura del Máster, si ya se pasó. */
export const copiaEnParty = (lista: Criatura[] | undefined, dmId: string) => (lista ?? []).find((c) => c.origen === dmId && libroDe(c) === 'party');

/**
 * Los datos de la criatura del Máster para el bestiario de la party, con lo básico y las partes elegidas. Si ya había
 * una copia (`antes`), se actualizan solo esas partes y se conserva lo que apuntó la party: dónde la vio, sus notas,
 * los encuentros y las abatidas. Nunca pasan las notas del DM.
 */
export function datosParaParty(dm: Criatura, partes: ParteCriatura[], antes?: Criatura): Omit<Criatura, 'id' | 'creada' | 'actualizada'> {
  const { id: _id, creada: _c, actualizada: _a, creadaPor: _p, ...previo } = antes ?? { ...criaturaVacia(), id: '', creada: 0, actualizada: 0 };
  const r: Record<string, unknown> = { ...previo };
  const copiar = (k: keyof Criatura) => { r[k] = dm[k] === undefined ? undefined : structuredClone(dm[k]); };
  CAMPOS_BASICOS.forEach(copiar);
  for (const p of partes) if (p !== 'notas') CAMPOS_PARTE[p].forEach(copiar);
  if (partes.includes('notas') && dm.notas?.trim() && !antes?.notas?.includes(dm.notas.trim())) {
    r.notas = [antes?.notas?.trim(), dm.notas.trim()].filter(Boolean).join('\n\n');
  }
  return deLibro({ ...(r as Omit<Criatura, 'id' | 'creada' | 'actualizada'>), origen: dm.id, notasDm: undefined }, 'party');
}
