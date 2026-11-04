// Compendio: fichas ya hechas (de momento, las de bg3.wiki) que se añaden a un personaje con un clic. Una dote,
// una raza o un conjuro se convierten en un rasgo de su ficha con sus modificadores; un arma o una armadura
// base (los objetos mágicos del juego no entran), en un objeto normal. Todo son funciones puras sobre el Estado, como el resto del dominio, para que la
// sincronización (store/cofre.tsx y sincro.ts) pueda repetirlas sobre el último estado guardado.

import type { Automatizacion } from './compendioEfectos';
import { registrarEnBiblioteca } from './biblioteca';
import { ABREV_CAR, datosClase } from './catalogo';
import { cumpleEdicion, type Edicion, type FiltroEdicion } from './ediciones';
import { crearObjeto, validarObjeto } from './objetos';
import { DESCRIPCION_MAX } from './registro';
import type {
  Caracteristica, DatosConjuro, DatosFicha, Estado, Habilidad, HabilidadPj, MecanicaHabilidad, Modificador, Objeto, Personaje, Propietario, SalvacionHab, Tamano,
  TiradaHab, TipoHabilidadPj,
} from './tipos';

export type CategoriaCompendio = 'arma' | 'armadura' | 'clase' | 'conjuro' | 'dote' | 'raza';

export const CATEGORIAS_COMPENDIO: { id: CategoriaCompendio; texto: string }[] = [
  { id: 'conjuro', texto: 'Conjuros' }, { id: 'dote', texto: 'Dotes' }, { id: 'raza', texto: 'Razas' }, { id: 'clase', texto: 'Clases' },
  { id: 'arma', texto: 'Armas' }, { id: 'armadura', texto: 'Armaduras' },
];

interface BaseEntrada {
  id: string;
  /** Edición de las reglas: todo lo de bg3.wiki es «2014», y lo de 2024 convivirá con ello. */
  version: Edicion;
  nombre: string;
  descripcion: string;
  /** Página de origen, para la atribución. */
  wiki: string;
  iconoUrl?: string;
  /** Su ruta bajo compendio/ en el bucket; la pone el scraper y la usa scripts/subir-assets.ts. */
  iconoArchivo?: string;
  /** Hasta dónde lo hace la app sola: con «parcial» o «texto» parte del efecto solo se puede leer. */
  automatizacion: Automatizacion;
}

export interface EntradaObjeto extends BaseEntrada {
  categoria: 'arma' | 'armadura';
  /** Familia de la wiki («Longswords», «Escudo»), para agrupar. */
  familia?: string;
  objeto: Partial<DatosFicha> & Pick<DatosFicha, 'nombre' | 'icono' | 'categoria' | 'rareza' | 'pesoKg' | 'valorPo'>;
}

export interface EntradaConjuro extends BaseEntrada {
  categoria: 'conjuro';
  conjuro: DatosConjuro;
  coste: string;
  alcance?: string;
  /** En español: «Mago», «Hechicero». */
  clases: string[];
  mecanica: MecanicaHabilidad;
  tiradas?: TiradaHab[];
  salvacion?: SalvacionHab;
}

/** Reparto que pide una dote: «+1 a FUE o DES», o los 2 puntos de Mejora de característica. */
export interface EleccionCaracteristica {
  opciones: Caracteristica[];
  puntos: number;
  /** Además da competencia en la salvación de lo elegido (Resilient). */
  competenciaSalv?: boolean;
}

export interface EntradaDote extends BaseEntrada {
  categoria: 'dote';
  /** Lo que hay que cumplir para cogerla: «DES 13». */
  prerrequisito?: string;
  modificadores: Modificador[];
  eleccion?: EleccionCaracteristica;
  /** Cuántas habilidades a elegir da en competencia (Skilled). */
  eligeHabilidades?: number;
  usosMax?: number;
  recarga?: string;
}

export interface EntradaRaza extends BaseEntrada {
  categoria: 'raza';
  /** Raza de la que es subraza: «Elf». */
  padre?: string;
  /** Pies. */
  velocidad: number;
  tamano: Tamano;
  modificadores: Modificador[];
  /** Rasgos que se usan (Arma de aliento…): van como tiradas. */
  mecanica?: MecanicaHabilidad;
  tiradas?: TiradaHab[];
  salvacion?: SalvacionHab;
  usosMax?: number;
  recarga?: string;
  /** Cuántas habilidades a elegir da en competencia (humano). */
  eligeHabilidades?: number;
}

export interface EntradaClase extends BaseEntrada {
  categoria: 'clase';
  /** Nombre en la wiki: «Wizard». `nombre` va en español, el mismo que usa la ficha. */
  ingles: string;
  /** Caras del dado de golpe. */
  dadoGolpe: number;
  principal: Caracteristica;
  salvaciones: Caracteristica[];
}

export type EntradaCompendio = EntradaObjeto | EntradaConjuro | EntradaDote | EntradaRaza | EntradaClase;

export const esObjeto = (x: EntradaCompendio): x is EntradaObjeto => x.categoria === 'arma' || x.categoria === 'armadura';

export interface FiltroCompendio {
  texto?: string;
  edicion?: FiltroEdicion;
  categoria?: CategoriaCompendio | null;
  clase?: string | null;
  nivel?: number | null;
}

const normal = (s: string) => s.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');

/** Se busca por nombre; una clase, también por el suyo en inglés («Wizard»). */
const buscableDe = (x: EntradaCompendio) => normal(x.categoria === 'clase' ? `${x.nombre} ${x.ingles}` : x.nombre);

/** Las entradas que cumplen la búsqueda por nombre y los filtros. */
export function filtrarCompendio(lista: EntradaCompendio[], f: FiltroCompendio): EntradaCompendio[] {
  const q = normal(f.texto?.trim() ?? '');
  return lista.filter((x) => {
    if (!cumpleEdicion(x.version, f.edicion ?? 'todas')) return false;
    if (f.categoria && x.categoria !== f.categoria) return false;
    if (f.clase && !(x.categoria === 'conjuro' && x.clases.includes(f.clase))) return false;
    if (f.nivel != null && !(x.categoria === 'conjuro' && x.conjuro.nivel === f.nivel)) return false;
    return !q || buscableDe(x).includes(q);
  });
}

/** La mejora de característica de una dote, a golpe de vista: «CON +1», «FUE/DES +1», «+2 a repartir». */
export function mejoraDeDote(x: EntradaDote): string | null {
  if (x.eleccion) {
    const { opciones, puntos } = x.eleccion;
    if (opciones.length === 6) return puntos > 1 ? `+${puntos} a repartir` : `+${puntos} a elegir`;
    return `${opciones.map((c) => ABREV_CAR[c]).join('/')} +${puntos}`;
  }
  const fijas = x.modificadores.filter((m) => m.objetivo.startsWith('car:') && m.valor);
  return fijas.length ? fijas.map((m) => `${ABREV_CAR[m.objetivo.slice(4) as Caracteristica]} +${m.valor}`).join(' · ') : null;
}

/** El reparto elegido, como modificadores. Falla si no suma lo que pide la dote. */
export function modsDeEleccion(el: EleccionCaracteristica, reparto: Partial<Record<Caracteristica, number>>): Modificador[] {
  const pares = Object.entries(reparto).filter(([, n]) => n) as [Caracteristica, number][];
  if (pares.some(([c, n]) => !el.opciones.includes(c) || n < 0 || !Number.isInteger(n))) throw new Error('Esa característica no se puede elegir');
  if (pares.reduce((s, [, n]) => s + n, 0) !== el.puntos) throw new Error(`Reparte ${el.puntos} ${el.puntos === 1 ? 'punto' : 'puntos'}`);
  // [5e] Las mejoras de característica de una dote no pasan de 20
  return pares.flatMap(([c, n]): Modificador[] => [
    { objetivo: `car:${c}`, valor: n, hasta: 20 },
    ...(el.competenciaSalv ? [{ objetivo: 'compSalv' as const, texto: c }] : []),
  ]);
}

/** Las habilidades elegidas, como competencias. Falla si no son las que pide o se repiten. */
export function modsDeHabilidades(cuantas: number, elegidas: Habilidad[] = []): Modificador[] {
  if (new Set(elegidas).size !== cuantas || elegidas.length !== cuantas) throw new Error(`Elige ${cuantas} ${cuantas === 1 ? 'habilidad' : 'habilidades'}`);
  return elegidas.map((texto) => ({ objetivo: 'compHab', texto }));
}

/** Lo que el jugador elige al añadir una ficha. */
export interface Eleccion {
  reparto?: Partial<Record<Caracteristica, number>>;
  habilidades?: Habilidad[];
}

const TIPO_RASGO: Record<'conjuro' | 'dote' | 'raza', TipoHabilidadPj> = { conjuro: 'conjuro', dote: 'dote', raza: 'raza' };

/** El rasgo de ficha que sale de una dote, una raza o un conjuro. */
export function rasgoDeEntrada(x: EntradaConjuro | EntradaDote | EntradaRaza, id: string, el: Eleccion = {}): HabilidadPj {
  const h: HabilidadPj = {
    id, nombre: x.nombre.slice(0, 80), tipo: TIPO_RASGO[x.categoria], compendioId: x.id, mecanica: 'texto',
    descripcion: x.descripcion.slice(0, DESCRIPCION_MAX), ...(x.iconoUrl ? { iconoUrl: x.iconoUrl } : {}),
  };
  if (x.categoria === 'conjuro') {
    const concentracion = x.conjuro.concentracion ? ['concentración'] : [];
    return {
      ...h, coste: [x.coste, ...concentracion].filter(Boolean).join(' · '), mecanica: x.mecanica, conjuro: x.conjuro,
      ...(x.tiradas?.length ? { tiradas: x.tiradas } : {}), ...(x.salvacion ? { salvacion: x.salvacion } : {}),
    };
  }
  const conUsos = x.usosMax ? { usosMax: x.usosMax, usos: x.usosMax, ...(x.recarga ? { recarga: x.recarga } : {}) } : {};
  const habilidades = x.eligeHabilidades ? modsDeHabilidades(x.eligeHabilidades, el.habilidades) : [];
  if (x.categoria === 'dote') {
    if (x.eleccion && !el.reparto) throw new Error('Elige cómo repartir los puntos de la dote');
    return { ...h, ...conUsos, modificadores: [...x.modificadores, ...(x.eleccion ? modsDeEleccion(x.eleccion, el.reparto!) : []), ...habilidades] };
  }
  return {
    ...h, ...conUsos, modificadores: [...x.modificadores, ...habilidades], ...(x.mecanica ? { mecanica: x.mecanica } : {}), ...(x.tiradas ? { tiradas: x.tiradas } : {}),
    ...(x.salvacion ? { salvacion: x.salvacion } : {}),
  };
}

/** Si la ficha ya lleva esa clase, escrita como sea: «Maga» cuenta como Mago. */
const tieneClase = (p: Personaje, x: EntradaClase) => {
  const datos = datosClase(x.nombre);
  return p.clases.some((c) => normal(c.clase) === normal(x.nombre) || (!!datos && datosClase(c.clase) === datos));
};

/** Si ya lo tiene: un rasgo o una clase no se repiten (un objeto sí se puede tener dos veces). */
export function tieneEntrada(e: Estado, pjId: string, x: EntradaCompendio): boolean {
  const p = e.personajes.find((q) => q.id === pjId);
  if (!p || esObjeto(x)) return false;
  return x.categoria === 'clase' ? tieneClase(p, x) : !!p.habilidades?.some((h) => h.compendioId === x.id);
}

export interface OpcionesAnadir extends Eleccion {
  /** Id del rasgo nuevo: se decide fuera una vez para que repetir el cambio no lo duplique. */
  id: string;
  actor: string;
}

/**
 * Añade una entrada a un personaje. Pura y repetible. Una raza sustituye a la anterior del compendio y deja
 * en la ficha su nombre, velocidad y tamaño; lo demás de la hoja se calcula de sus modificadores. Una clase se
 * suma a las que tenga, a nivel 1.
 */
export function anadirEntrada(e: Estado, pjId: string, x: EntradaCompendio, op: OpcionesAnadir): Estado {
  const p = e.personajes.find((q) => q.id === pjId);
  if (!p) throw new Error('El personaje ya no existe');
  if (esObjeto(x)) {
    const propietario: Propietario = { tipo: 'personaje', id: pjId };
    const datos: Objeto = {
      ...(x.objeto as Objeto), edicion: x.version, imagenUrl: x.iconoUrl ?? x.objeto.imagenUrl, id: '', cantidad: 1, propietario, equipadoEn: null,
    };
    const motivo = validarObjeto(e, datos);
    if (motivo) throw new Error(motivo);
    const r = crearObjeto(e, datos, op.actor);
    return registrarEnBiblioteca(r, r.objetos[r.objetos.length - 1].id);
  }
  if (tieneEntrada(e, pjId, x)) throw new Error(`${p.nombre} ya tiene ${x.nombre}`);
  if (x.categoria === 'clase') {
    return { ...e, personajes: e.personajes.map((q) => (q.id === pjId ? { ...q, clases: [...q.clases, { clase: x.nombre, nivel: 1 }] } : q)) };
  }
  const rasgo = rasgoDeEntrada(x, op.id, op);
  return {
    ...e,
    personajes: e.personajes.map((q) => {
      if (q.id !== pjId) return q;
      if (x.categoria !== 'raza') return { ...q, habilidades: [...(q.habilidades ?? []), rasgo] };
      // Por su origen y no por su tipo: el tipo se puede cambiar en el editor del rasgo
      const sinOtra = (q.habilidades ?? []).filter((h) => !h.compendioId?.startsWith('raza:'));
      return { ...q, raza: x.nombre, velocidad: x.velocidad, tamano: x.tamano, habilidades: [rasgo, ...sinOtra] };
    }),
  };
}

/** Las claves de iconos principales de la app con los secundarios que tiene cada una (iconos.json). */
export interface IconoSecundario { nombre: string; url: string }
export type IconosSecundarios = Partial<Record<string, IconoSecundario[]>>;

/** Las variantes de un icono principal que coinciden con lo que se busca. */
export function variantesDe(iconos: IconosSecundarios, principal: string, texto = ''): IconoSecundario[] {
  const q = normal(texto.trim());
  const todas = iconos[principal] ?? [];
  return q ? todas.filter((v) => normal(v.nombre).includes(q)) : todas;
}
