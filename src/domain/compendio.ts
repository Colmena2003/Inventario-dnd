// Compendio: fichas ya hechas (de momento, las de bg3.wiki) que se añaden a un personaje con un clic. Una dote,
// una raza o un conjuro se convierten en un rasgo de su ficha con sus modificadores; un arma o una armadura
// base (los objetos mágicos del juego no entran), en un objeto normal. Todo son funciones puras sobre el Estado, como el resto del dominio, para que la
// sincronización (store/cofre.tsx y sincro.ts) pueda repetirlas sobre el último estado guardado.

import type { Automatizacion } from './compendioEfectos';
import { registrarEnBiblioteca } from './biblioteca';
import { ABREV_CAR, datosClase, HABILIDADES, PROPIEDADES } from './catalogo';
import { EDICIONES, type Edicion } from './ediciones';
import { tipoAccion } from './habilidades';
import { crearObjeto, validarObjeto } from './objetos';
import { DESCRIPCION_MAX } from './registro';
import type {
  Caracteristica, DatosConjuro, DatosFicha, Estado, Habilidad, HabilidadPj, MecanicaHabilidad, Modificador, Objeto, Personaje, Propietario, SalvacionHab, Tamano,
  TiradaHab, TipoHabilidadPj,
} from './tipos';

export type CategoriaCompendio = 'arma' | 'armadura' | 'clase' | 'conjuro' | 'dote' | 'opcion' | 'raza' | 'trasfondo';

export const CATEGORIAS_COMPENDIO: { id: CategoriaCompendio; texto: string }[] = [
  { id: 'conjuro', texto: 'Conjuros' }, { id: 'dote', texto: 'Dotes' }, { id: 'raza', texto: 'Razas' }, { id: 'trasfondo', texto: 'Trasfondos' },
  { id: 'clase', texto: 'Clases' }, { id: 'opcion', texto: 'Opciones de clase' }, { id: 'arma', texto: 'Armas' }, { id: 'armadura', texto: 'Armaduras' },
];

interface BaseEntrada {
  id: string;
  /** Edición de las reglas: todo lo de bg3.wiki es «2014», y lo de 2024 convivirá con ello. */
  version: Edicion;
  nombre: string;
  descripcion: string;
  /** Página de origen, para la atribución. */
  wiki: string;
  /** Libro del que sale, abreviado como en 5etools («XPHB», «TCE») y con su nombre completo. */
  fuente?: string;
  libro?: string;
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
  /** Tope de la característica; sin él, 20. Los dones épicos de 2024 llegan a 30. */
  hasta?: number;
  /** Lo más que puede ir a una sola característica: los trasfondos de 2024 dan +2/+1 o +1/+1/+1 (3 puntos, 2 como mucho en una). */
  maxPorCar?: number;
}

export interface EntradaDote extends BaseEntrada {
  categoria: 'dote';
  /** Lo que hay que cumplir para cogerla: «DES 13». */
  prerrequisito?: string;
  /** Categoría de 2024: «Origen», «General», «Estilo de combate», «Don épico» (o «Dracomarca»). */
  tipoDote?: string;
  /** Se puede coger más de una vez. */
  repetible?: boolean;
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
  /** Mejora de característica a repartir (las de 2014 que la dejan elegir, como el semielfo o las de Mordenkainen). */
  eleccion?: EleccionCaracteristica;
}

/** Un rasgo de clase o de subclase, con el nivel al que se gana y su texto. */
export interface RasgoClase {
  nombre: string;
  nivel: number;
  descripcion: string;
  /** Aquí la clase da un rasgo de su subclase (el texto de la clase solo lo anuncia). */
  deSubclase?: boolean;
  /** Mejora de característica (o dote) y, en 2024, el don épico. */
  mejora?: boolean;
}

/** Una subclase, dentro de su clase: sus rasgos por nivel. */
export interface SubclaseCompendio {
  id: string;
  /** «Path of the Berserker»; `corto` es como la llama 5etools en las listas: «Berserker». */
  nombre: string;
  corto: string;
  version: Edicion;
  fuente: string;
  libro: string;
  rasgos: RasgoClase[];
  /** Conjuros que da siempre preparados o a elegir, en una línea. */
  conjuros?: string;
}

/** Lo que se elige de la clase a ciertos niveles: estilo de combate, invocaciones, maniobras… */
export interface EleccionClase {
  nombre: string;
  /** Tipo de opción en 5etools («FS:F», «EI»): con él el creador de personaje buscará las opciones. */
  tipo: string[];
  /** Cuántas tiene en total en cada nivel en que cambia: { 1: 1 } o { 2: 2, 5: 3, … }. */
  porNivel: Record<number, number>;
}

export interface FilaClase {
  nivel: number;
  competencia: number;
  rasgos: string[];
  /** Los valores de `columnas` de la clase a este nivel: furias, dados de ataque furtivo, espacios… */
  valores: string[];
}

export interface EntradaClase extends BaseEntrada {
  categoria: 'clase';
  /** Nombre en la wiki: «Wizard». `nombre` va en español, el mismo que usa la ficha. */
  ingles: string;
  /** Caras del dado de golpe. */
  dadoGolpe: number;
  principal: Caracteristica;
  salvaciones: Caracteristica[];
  competencias?: {
    armaduras: string[];
    armas: string[];
    herramientas: string[];
    /** Cuántas habilidades elige y de cuáles (de todas si la lista está vacía). */
    habilidades: { elige: number; de: Habilidad[] };
  };
  /** Nivel al que se elige la subclase y cómo la llama el manual («Primal Path»). */
  nivelSubclase?: number;
  tituloSubclase?: string;
  columnas?: string[];
  tabla?: FilaClase[];
  rasgos?: RasgoClase[];
  subclases?: SubclaseCompendio[];
  elecciones?: EleccionClase[];
  /** Lanzamiento de conjuros: característica y ritmo de espacios. */
  conjuros?: { caracteristica: Caracteristica; progresion: 'completo' | 'medio' | 'tercio' | 'pacto' | 'artifice'; trucos?: number[]; preparados?: number[]; conocidos?: number[] };
  /** Lo que pide la multiclase: «FUE 13 o DES 13». */
  multiclase?: string;
  /** Equipo inicial, una opción por línea (en inglés, como el manual). */
  equipo?: string[];
}

/**
 * Una opción que se elige dentro de una clase: invocación sobrenatural, estilo de combate (los de 2024 son dotes),
 * maniobra, metamagia, infusión, runa, disparo arcano, disciplina elemental, don del pacto…
 */
export interface EntradaOpcion extends BaseEntrada {
  categoria: 'opcion';
  /** En español: «Invocación sobrenatural», «Maniobra». */
  tipoOpcion: string;
  /** Códigos de 5etools («EI», «FS:F»): los que buscan las `elecciones` de la clase. */
  tipos: string[];
  /** Clases que la eligen, en español. */
  clases: string[];
  prerrequisito?: string;
  repetible?: boolean;
  modificadores: Modificador[];
  usosMax?: number;
  recarga?: string;
}

export interface EntradaTrasfondo extends BaseEntrada {
  categoria: 'trasfondo';
  /** Competencias fijas en habilidades (también van como modificadores `compHab`; aquí, para la lista). */
  habilidades: Habilidad[];
  modificadores: Modificador[];
  eligeHabilidades?: number;
  /** 2024: +2 a una y +1 a otra, o +1 a las tres, de las que marca el trasfondo. */
  eleccion?: EleccionCaracteristica;
  /** Dote de origen que da (los de 2024 y algunos de 2014): su nombre y, si está en el compendio, su id. */
  dote?: string;
  doteId?: string;
  /** El rasgo propio de los de 2014: «Shelter of the Faithful». */
  rasgo?: string;
}

export type EntradaCompendio = EntradaObjeto | EntradaConjuro | EntradaDote | EntradaRaza | EntradaClase | EntradaOpcion | EntradaTrasfondo;

export const esObjeto = (x: EntradaCompendio): x is EntradaObjeto => x.categoria === 'arma' || x.categoria === 'armadura';

/** Lo marcado en el filtro de cada columna de la lista, por el id de la columna. */
export type FiltrosColumna = Record<string, string[]>;

export interface FiltroCompendio {
  texto?: string;
  categoria?: CategoriaCompendio | null;
  columnas?: FiltrosColumna;
}

/** Por qué columna va ordenada la lista; `nombre` es una columna más. */
export interface OrdenCompendio {
  columna: string;
  sentido: 'asc' | 'desc';
}

const normal = (s: string) => s.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');

/** Se busca por nombre; una clase, también por el suyo en inglés («Wizard»). */
const buscableDe = (x: EntradaCompendio) => normal(x.categoria === 'clase' ? `${x.nombre} ${x.ingles}` : x.nombre);

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** La opción de filtro de las filas que no tienen ese dato. */
export const SIN_DATO = 'Sin dato';

const NOMBRE_HABILIDAD = Object.fromEntries(HABILIDADES) as Record<Habilidad, string>;

const TIEMPOS = { accion: 'Acción', adicional: 'Acción adicional', reaccion: 'Reacción' };

/** Por qué se puede filtrar cada columna de una entrada. Un arma con dos propiedades sale al marcar cualquiera de ellas. */
function valoresDeColumnas(x: EntradaCompendio): Record<string, (string | undefined)[]> {
  switch (x.categoria) {
    case 'conjuro': {
      const tipo = tipoAccion(x.coste);
      return {
        nivel: [x.conjuro.nivel ? String(x.conjuro.nivel) : 'Truco'], clases: x.clases, tiempo: [tipo ? TIEMPOS[tipo] : 'Otro'], escuela: [x.conjuro.escuela],
        conc: [x.conjuro.concentracion ? 'Sí' : 'No'], alcance: [x.alcance],
      };
    }
    case 'dote': {
      const fijas = x.modificadores.filter((m) => m.objetivo.startsWith('car:') && m.valor).map((m) => m.objetivo.slice(4) as Caracteristica);
      return { tipo: [x.tipoDote], prerrequisito: [x.prerrequisito], mejora: (x.eleccion?.opciones ?? fijas).map((c) => ABREV_CAR[c]) };
    }
    case 'raza': {
      const vision = x.modificadores.find((m) => m.objetivo === 'sentido:oscuridad')?.valor;
      return { base: [x.padre], tamano: [cap(x.tamano)], velocidad: [`${x.velocidad} pies`], vision: [vision ? `${vision} pies` : undefined] };
    }
    case 'clase': return { dado: [`d${x.dadoGolpe}`], principal: [ABREV_CAR[x.principal]], salvaciones: x.salvaciones.map((c) => ABREV_CAR[c]) };
    case 'opcion': return { tipo: [x.tipoOpcion], clases: x.clases, prerrequisito: [x.prerrequisito] };
    case 'trasfondo': return {
      habilidades: x.habilidades.map((h) => NOMBRE_HABILIDAD[h]), dote: [x.dote], mejora: (x.eleccion?.opciones ?? []).map((c) => ABREV_CAR[c]),
    };
    case 'arma': return {
      dano: [x.objeto.dado, x.objeto.tipoDano], tipo: [x.objeto.tipoArma && cap(x.objeto.tipoArma)],
      propiedades: (x.objeto.propiedades ?? []).map((p) => PROPIEDADES[p].nombre),
    };
    case 'armadura': return {
      ca: [x.objeto.armadura ? String(x.objeto.armadura.caBase) : `+${x.objeto.bonoCa ?? 0}`], tipo: [cap(x.objeto.armadura?.tipo ?? 'escudo')],
      peso: [`${x.objeto.pesoKg} kg`], valor: [`${x.objeto.valorPo} PO`],
    };
  }
}

/** Los valores de una entrada en una columna; `ed` es la columna de la edición, común a todas. */
function valoresDe(x: EntradaCompendio, columna: string): string[] {
  if (columna === 'ed') return [x.version];
  const v = (valoresDeColumnas(x)[columna] ?? []).filter((s): s is string => !!s);
  return v.length ? v : [SIN_DATO];
}

/** Dentro de una columna vale cualquiera de lo marcado; entre columnas, tienen que cumplirse todas. */
const cumpleColumnas = (x: EntradaCompendio, columnas: FiltrosColumna) => Object.entries(columnas).every(
  ([id, marcadas]) => !marcadas.length || valoresDe(x, id).some((v) => marcadas.includes(v)),
);

/** Primero lo que no es número («Truco», «Personal») y luego los números de menor a mayor, leyendo solo el que abre («1,5 m»). */
function compararValores(a: string, b: string): number {
  const [na, nb] = [a, b].map((s) => Number.parseFloat(s.replace(',', '.')));
  if (Number.isNaN(na) !== Number.isNaN(nb)) return Number.isNaN(na) ? -1 : 1;
  return (na - nb) || a.localeCompare(b, 'es', { numeric: true });
}

/** «Sin dato» va siempre al final, se ordene hacia donde se ordene. */
const sinDatoAlFinal = (a: string, b: string) => Number(a === SIN_DATO) - Number(b === SIN_DATO);

/** «1d8»: en la columna de daño solo se filtra por el tipo, aunque también se ordene por el dado. */
const esDado = (s: string) => /^\d*d\d+/.test(s);

/** Lo que se puede marcar en el filtro de una columna, de menor a mayor los números. «Sin dato» no se ofrece. */
export function opcionesColumna(lista: EntradaCompendio[], columna: string): string[] {
  const vistos = new Set(columna === 'ed' ? EDICIONES.map((e) => e.id as string) : []);
  for (const x of lista) {
    for (const v of valoresDe(x, columna)) {
      if (v !== SIN_DATO && !(columna === 'dano' && esDado(v))) vistos.add(v);
    }
  }
  return [...vistos].sort(compararValores);
}

/** Las entradas que cumplen la búsqueda por nombre y los filtros. */
export function filtrarCompendio(lista: EntradaCompendio[], f: FiltroCompendio): EntradaCompendio[] {
  const q = normal(f.texto?.trim() ?? '');
  return lista.filter((x) => {
    if (f.categoria && x.categoria !== f.categoria) return false;
    if (!cumpleColumnas(x, f.columnas ?? {})) return false;
    return !q || buscableDe(x).includes(q);
  });
}

/** La lista ordenada por una columna; con varios valores manda el primero, y los empates van por nombre. */
export function ordenarCompendio(lista: EntradaCompendio[], { columna, sentido }: OrdenCompendio): EntradaCompendio[] {
  const valor = (x: EntradaCompendio) => (columna === 'nombre' ? x.nombre : valoresDe(x, columna)[0]);
  const signo = sentido === 'asc' ? 1 : -1;
  return [...lista].sort((a, b) => {
    const [va, vb] = [valor(a), valor(b)];
    return sinDatoAlFinal(va, vb) || signo * compararValores(va, vb) || a.nombre.localeCompare(b.nombre, 'es');
  });
}

/** La mejora de característica de una dote, a golpe de vista: «CON +1», «FUE/DES +1», «+2 a repartir». */
export function mejoraDeDote(x: Pick<EntradaDote, 'eleccion' | 'modificadores'>): string | null {
  if (x.eleccion) {
    const { opciones, puntos, maxPorCar } = x.eleccion;
    if (maxPorCar === 2 && puntos === 3) return `${opciones.map((c) => ABREV_CAR[c]).join('/')} +2/+1`;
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
  if (el.maxPorCar && pares.some(([, n]) => n > el.maxPorCar!)) throw new Error(`Como mucho +${el.maxPorCar} a una misma característica`);
  // [5e] Las mejoras de característica de una dote no pasan de 20 (30 con un don épico de 2024)
  return pares.flatMap(([c, n]): Modificador[] => [
    { objetivo: `car:${c}`, valor: n, hasta: el.hasta ?? 20 },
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

type EntradaRasgo = EntradaConjuro | EntradaDote | EntradaRaza | EntradaOpcion | EntradaTrasfondo;

const TIPO_RASGO: Record<EntradaRasgo['categoria'], TipoHabilidadPj> = { conjuro: 'conjuro', dote: 'dote', raza: 'raza', opcion: 'clase', trasfondo: 'origen' };

/** El reparto de puntos que pide una ficha al añadirla, si pide alguno. */
export const eleccionDe = (x: EntradaCompendio): EleccionCaracteristica | undefined => ('eleccion' in x ? x.eleccion : undefined);
/** Cuántas habilidades hay que elegir al añadirla. */
export const habilidadesAElegir = (x: EntradaCompendio): number => ('eligeHabilidades' in x ? x.eligeHabilidades ?? 0 : 0);

/** El rasgo de ficha que sale de una dote, una raza, un trasfondo, una opción de clase o un conjuro. */
export function rasgoDeEntrada(x: EntradaRasgo, id: string, el: Eleccion = {}): HabilidadPj {
  const h: HabilidadPj = {
    id, nombre: x.nombre.slice(0, 80), tipo: TIPO_RASGO[x.categoria], compendioId: x.id, mecanica: 'texto',
    descripcion: x.descripcion.slice(0, DESCRIPCION_MAX), ...(x.iconoUrl ? { iconoUrl: x.iconoUrl } : {}),
  };
  if (x.categoria === 'conjuro') {
    const concentracion = x.conjuro.concentracion ? ['concentración'] : [];
    return {
      ...h, coste: [x.coste, ...concentracion].filter(Boolean).join(' · '), mecanica: x.mecanica, conjuro: { ...x.conjuro, ...(x.alcance ? { alcance: x.alcance } : {}) },
      ...(x.tiradas?.length ? { tiradas: x.tiradas } : {}), ...(x.salvacion ? { salvacion: x.salvacion } : {}),
    };
  }
  const conUsos = 'usosMax' in x && x.usosMax ? { usosMax: x.usosMax, usos: x.usosMax, ...(x.recarga ? { recarga: x.recarga } : {}) } : {};
  if (x.categoria === 'opcion') return { ...h, ...conUsos, modificadores: x.modificadores };
  const habilidades = x.eligeHabilidades ? modsDeHabilidades(x.eligeHabilidades, el.habilidades) : [];
  if (x.categoria === 'trasfondo') {
    if (x.eleccion && !el.reparto) throw new Error('Elige cómo repartir la mejora de característica');
    return { ...h, modificadores: [...x.modificadores, ...(x.eleccion ? modsDeEleccion(x.eleccion, el.reparto!) : []), ...habilidades] };
  }
  if (x.categoria === 'dote') {
    if (x.eleccion && !el.reparto) throw new Error('Elige cómo repartir los puntos de la dote');
    return { ...h, ...conUsos, modificadores: [...x.modificadores, ...(x.eleccion ? modsDeEleccion(x.eleccion, el.reparto!) : []), ...habilidades] };
  }
  if (x.eleccion && !el.reparto) throw new Error('Elige cómo repartir la mejora de característica');
  return {
    ...h, ...conUsos, modificadores: [...x.modificadores, ...(x.eleccion ? modsDeEleccion(x.eleccion, el.reparto!) : []), ...habilidades], ...(x.mecanica ? { mecanica: x.mecanica } : {}), ...(x.tiradas ? { tiradas: x.tiradas } : {}),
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
 * en la ficha su nombre, velocidad y tamaño (un trasfondo, igual, con su nombre); lo demás de la hoja se calcula de sus modificadores. Una clase se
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
      if (x.categoria === 'trasfondo') {
        // Como la raza: uno solo del compendio, y su nombre queda en la ficha
        const sinOtro = (q.habilidades ?? []).filter((h) => !h.compendioId?.startsWith('trasfondo:'));
        return { ...q, trasfondo: x.nombre, habilidades: [...sinOtro, rasgo] };
      }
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
