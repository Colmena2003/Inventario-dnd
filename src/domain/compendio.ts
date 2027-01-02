// Compendio: fichas ya hechas (de 5etools) que se añaden a un personaje con un clic. Una dote, una raza o un
// conjuro se convierten en un rasgo de su ficha con sus modificadores; un objeto no mágico (arma, armadura o
// equipo), en un objeto normal de su inventario. Todo son funciones puras sobre el Estado, como el resto del dominio, para que la
// sincronización (store/cofre.tsx y sincro.ts) pueda repetirlas sobre el último estado guardado.

import type { Ambientacion, ClaseCasera, RasgoCasero } from './tiposCasero';
import type { Alcance } from './alcances';
import { CAR_INGLES, type Automatizacion } from './compendioEfectos';
import type { MecanicaRasgo, ResistenciaVariable } from './tipos';
import { principalesDe } from './multiclase';
import type { ConjurosOtorgados, EleccionConjuros } from './conjurosOtorgados';
import { registrarEnBiblioteca } from './biblioteca';
import { ABREV_CAR, CONDICIONES, datosClase, HABILIDAD_INGLES, HABILIDADES, NOMBRE_HAB, PROPIEDADES } from './catalogo';
import { conExpertoSiYa } from './decisiones';
import { EDICIONES, type Edicion } from './ediciones';
import { tipoAccion } from './habilidades';
import { crearObjeto, validarObjeto } from './objetos';
import { DESCRIPCION_MAX } from './registro';
import type {
  Caracteristica, DatosConjuro, DatosFicha, Estado, Habilidad, HabilidadPj, MecanicaHabilidad, Modificador, Objeto, Personaje, Propietario, SalvacionHab, Tamano,
  TiradaHab, TipoHabilidadPj,
} from './tipos';
import { RAREZAS } from './reglas';
import { DE_ARTESANO, HERRAMIENTAS_CONOCIDAS, INSTRUMENTOS } from './herramientasManual';
import { sinAcentos as normal } from './texto';

export type CategoriaCompendio = 'objeto' | 'magico' | 'clase' | 'opcion' | 'conjuro' | 'dote' | 'raza' | 'trasfondo' | 'condicion';

export const CATEGORIAS_COMPENDIO: { id: CategoriaCompendio; texto: string }[] = [
  { id: 'clase', texto: 'Clases' }, { id: 'raza', texto: 'Razas' }, { id: 'dote', texto: 'Dotes' }, { id: 'conjuro', texto: 'Conjuros' },
  { id: 'objeto', texto: 'Objetos' }, { id: 'magico', texto: 'Objetos mágicos' }, { id: 'trasfondo', texto: 'Trasfondos' }, { id: 'opcion', texto: 'Opciones de clase' }, { id: 'condicion', texto: 'Condiciones' },
];

/**
 * Los apartados con carta propia en la portada. Las opciones de clase (invocaciones, metamagia, maniobras…) no van
 * sueltas: se ven dentro de su clase, en el nivel en que se eligen (CompendioClases.tsx). Siguen en los datos porque
 * el creador y la subida de nivel las usan.
 */
export const CATEGORIAS_PORTADA = CATEGORIAS_COMPENDIO.filter((c) => c.id !== 'opcion');
export const enPortada = (x: { categoria: CategoriaCompendio }) => x.categoria !== 'opcion';

/** Lo que es un objeto del compendio, para filtrarlo: lo que se empuña, lo que se viste y todo lo demás. */
export type ClaseObjeto = 'arma' | 'armadura' | 'equipo' | 'oficio' | 'pocion';
export const NOMBRE_CLASE_OBJETO: Record<ClaseObjeto, string> = { arma: 'Armas', armadura: 'Armaduras', equipo: 'Equipo', oficio: 'Kits de oficio', pocion: 'Pociones' };

/** Lo que lleva dentro un paquete de equipo: se crea dentro de la bolsa al añadirlo. */
export interface ContenidoObjeto { objeto: EntradaObjeto['objeto']; cantidad: number }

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

/** El conjuro que guarda un objeto mágico: su nivel, de qué escuelas puede ser y si se gasta con él o con sus cargas. */
export interface EligeConjuroMagico { nivel: number; escuelas?: string[]; cd: number; ataque: number; gasta: 'objeto' | 'carga' }

export interface EntradaObjeto extends BaseEntrada {
  /** Los mágicos van en su propio apartado (magicos.json); por lo demás son objetos como los otros. */
  categoria: 'objeto' | 'magico';
  clase: ClaseObjeto;
  /** «Arma cuerpo a cuerpo», «Armadura media», «Herramientas de artesano», «Equipo de aventurero»… */
  grupo: string;
  /** Solo los paquetes (Explorer's Pack…): lo que va dentro de la bolsa. */
  contenido?: ContenidoObjeto[];
  /** Maestría del arma (2024) con su regla. */
  maestria?: { nombre: string; descripcion: string };
  /** Solo los mágicos que se hacen sobre un arma o armadura cualquiera: las fichas entre las que se elige (objetosMagicos.ts). */
  bases?: string[];
  /** Cómo se llama ya con su base: «+1 » + «Longsword», «Plate Armor» + « of Fire Resistance». */
  forma?: { antes?: string; despues?: string; quita?: string };
  /** Lleva dentro un conjuro que se elige al añadirlo (Spell Scroll, Enspelled Weapon): de qué nivel y con qué CD. */
  eligeConjuro?: EligeConjuroMagico;
  objeto: Partial<DatosFicha> & Pick<DatosFicha, 'nombre' | 'icono' | 'categoria' | 'rareza' | 'pesoKg' | 'valorPo'>;
}

export interface EntradaConjuro extends BaseEntrada {
  categoria: 'conjuro';
  conjuro: DatosConjuro;
  coste: string;
  alcance?: string;
  /** El alcance y el área con número (alcances.ts, A2.7), calculados al importar: no se leen del texto cada vez. */
  alcancePies?: Alcance;
  /** Como en el manual: «Instantánea», «Hasta 1 minuto» (la concentración va aparte, en `conjuro.concentracion`). */
  duracionTexto?: string;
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
  /** Lo más que se puede poner en una sola: el trasfondo de 2024 reparte 3 puntos, con +2 como mucho en una. */
  maxCada?: number;
  /** Todos los puntos van a una sola característica: «One ability score of your choice increases by 2» (Custom Lineage). */
  enUna?: boolean;
}

/**
 * Resistencias que se eligen al coger la raza o la dote (A2.12): `cuantas` de los tipos de `de` (en español, como
 * TIPOS_DANO). Con `segunLista`, no hay menú: la da la lista de conjuros elegida (Scion of the Outer Planes: el plano
 * fija a la vez el truco y la resistencia), por el índice de la lista.
 */
export interface EleccionResistencia {
  de: string[];
  cuantas: number;
  segunLista?: string[];
}

export interface EntradaDote extends BaseEntrada {
  categoria: 'dote';
  /** Lo que hay que cumplir para cogerla: «DES 13». */
  prerrequisito?: string;
  /** Categoría de 2024: «Origen», «General», «Estilo de combate», «Don épico» (o «Dracomarca», o «Don oscuro», los Dark Gifts de Ravenloft). */
  tipoDote?: string;
  /** Se puede coger más de una vez. */
  repetible?: boolean;
  modificadores: Modificador[];
  eleccion?: EleccionCaracteristica;
  /** Cuántas habilidades a elegir da en competencia (Skilled). */
  eligeHabilidades?: number;
  /** Cada una puede ser una herramienta en vez de una habilidad («any combination of three skills or tools»). */
  oHerramientas?: boolean;
  eligeResistencia?: EleccionResistencia;
  /** Resistencia que se elige en la ficha y se cambia al descansar (Planar Wanderer). */
  resistenciaVariable?: ResistenciaVariable;
  usosMax?: number;
  recarga?: string;
  /** Conjuros que da (Iniciado en la magia, Tocado por los feéricos…): conjurosOtorgados.ts. */
  conjuros?: ConjurosOtorgados[];
  /** Una opción que se elige al cogerla y ya no cambia (Strike of the Giants: el golpe de qué gigante). */
  eligeOpcion?: EleccionOpcionDote;
}

/** La opción que se elige al coger una dote: un botón por opción, con el nombre del manual. */
export interface EleccionOpcionDote {
  /** Lo que se elige, para el jugador: «Tu golpe de gigante». */
  titulo: string;
  opciones: string[];
  /** Cuántas (1 si falta): Metamagic Adept elige dos. */
  cuantas?: number;
  /**
   * Las opciones son opciones de clase del compendio (estilos de combate, metamagia, invocaciones: Fighting Initiate,
   * Metamagic Adept, Eldritch Adept): cada elegida llega a la ficha como su propio rasgo (`rasgosDeOpcionesDote`).
   */
  deClase?: boolean;
  /** Lo que piden a su vez algunas de esas opciones (Superior Technique, su maniobra): va en `Eleccion.doteOpcion`. */
  piden?: Record<string, EleccionOpcionDote>;
  /** La característica con la que lanza los conjuros de la opción, a elegir entre estas (Eldritch Adept: INT, SAB o CAR). */
  car?: Caracteristica[];
  /**
   * Las opciones son dotes del compendio (Lessons of the First Ones: una dote de origen): la elegida llega a la ficha
   * como su propio rasgo, con lo que pida a su vez en `Eleccion.doteOpcion` (`doteDeOpcion`).
   */
  deDote?: boolean;
}

/** La dote elegida de una opción que da una (Lessons of the First Ones), de su edición. */
export function doteDeOpcion(dotes: readonly EntradaDote[], x: EntradaCompendio, el: Pick<Eleccion, 'opcion'> | undefined): EntradaDote | undefined {
  if (!('eligeOpcion' in x) || !x.eligeOpcion?.deDote || !el?.opcion) return undefined;
  return dotes.find((d) => d.nombre === el.opcion && d.version === x.version);
}

/** Las opciones elegidas de una dote: una (`opcion`) o varias (`opcionesDote`). */
type ElegidoDote = Pick<Eleccion, 'opcion' | 'opcionesDote' | 'carOpcion' | 'doteOpcion'>;
export const elegidasDote = (o: EleccionOpcionDote, el: ElegidoDote): string[] =>
  ((o.cuantas ?? 1) > 1 ? el.opcionesDote ?? [] : el.opcion ? [el.opcion] : []);

/** Por qué no vale lo elegido de la dote, o null. */
export function motivoOpcionDote(o: EleccionOpcionDote, el: ElegidoDote): string | null {
  const l = elegidasDote(o, el);
  const n = o.cuantas ?? 1;
  const ok = l.length === n && new Set(l).size === n && l.every((x) => o.opciones.includes(x));
  if (!ok) return `Elige ${n > 1 ? `${n}: ` : ''}${o.titulo.charAt(0).toLowerCase()}${o.titulo.slice(1)}`;
  if (o.car && !(el.carOpcion && o.car.includes(el.carOpcion))) return 'Elige con qué característica lanza sus conjuros';
  for (const x of l) { const pide = o.piden?.[x], falta = pide && motivoOpcionDote(pide, el.doteOpcion ?? {}); if (falta) return `${x}: ${falta.charAt(0).toLowerCase()}${falta.slice(1)}`; }
  return null;
}

/** Qué hace esa opción de la dote: el texto de la opción de clase o, si no lo es, su párrafo en el de la dote («Cloud Strike. The target…»). */
export function textoOpcionDote(x: EntradaCompendio, opciones: readonly EntradaOpcion[], nombre: string): string | undefined {
  if (!('eligeOpcion' in x) || !x.eligeOpcion) return undefined;
  if (x.eligeOpcion.deClase) return opciones.find((o) => o.nombre === nombre && o.version === x.version)?.descripcion;
  const parrafo = x.descripcion.split('\n').map((l) => l.replace(/^•\s*/, '')).find((l) => l.startsWith(`${nombre}.`));
  if (parrafo) return parrafo.slice(nombre.length + 1).trim();
  return x.nombre === 'Elemental Adept' ? `Tus conjuros ignoran la resistencia al daño de ${nombre.toLocaleLowerCase('es')}, y cada 1 en sus dados de ese daño cuenta como un 2.` : undefined;
}

/** Los rasgos de las opciones de clase que da la dote (Fighting Initiate…): los de su edición, con su propio id. */
export function rasgosDeOpcionesDote(
  opciones: readonly EntradaOpcion[], x: EntradaCompendio, el: ElegidoDote | undefined, ids: () => string,
  /** Los conjuros fijos de la opción (Armor of Shadows da Mage Armor a voluntad), con la característica elegida: `rasgosDeConjuros`, que aquí no se importa. */
  conjurosDe?: (o: EntradaOpcion, ids: () => string, car?: Caracteristica) => HabilidadPj[],
): HabilidadPj[] {
  if ((x.categoria !== 'dote' && x.categoria !== 'opcion') || !x.eligeOpcion?.deClase || !el) return [];
  return elegidasDote(x.eligeOpcion, el).flatMap((n) => {
    const o = opciones.find((y) => y.nombre === n && y.version === x.version);
    // Lo que pida la opción (la maniobra de Superior Technique) cuelga de ella, así que se va con ella si se cambia
    return o ? [{ ...rasgoDeEntrada(o, ids(), el.doteOpcion), origen: x.id }, ...(conjurosDe?.(o, ids, el.carOpcion) ?? []), ...rasgosDeOpcionesDote(opciones, o, el.doteOpcion, ids, conjurosDe)] : [];
  });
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
  eligeResistencia?: EleccionResistencia;
  /** Conjuros de raza (el truco del yuan-ti, el legado del tiefling…): conjurosOtorgados.ts. */
  conjuros?: ConjurosOtorgados[];
  /** Da una dote a elegir (humano variante; en 2024, una de origen: `tipo` «Origen»). */
  dote?: { tipo?: string };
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
  /** Lo que hace solo (armas, pasivas al lanzar conjuros): pasa tal cual al rasgo de la ficha (mecanicasRasgo.ts). */
  mecanicas?: MecanicaRasgo[];
  /** Lo que cambia en la hoja mientras lo tiene (la CA sin armadura del Bardo de la Danza): pasa tal cual al rasgo. */
  modificadores?: Modificador[];
  /** Una resistencia que se elige en la ficha y se cambia al descansar o en el turno: pasa tal cual al rasgo. */
  resistenciaVariable?: ResistenciaVariable;
  /** Homebrew: el rasgo escrito por la mesa (clasesCaseras.ts). */
  casero?: RasgoCasero;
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
  /** Lo que se elige dentro de la subclase (las maniobras del Battle Master…). */
  elecciones?: EleccionClase[];
  /** Homebrew, con su propio icono y lo que se cuenta de ella. */
  casera?: true;
  icono?: string;
  ambiente?: Ambientacion;
  iconoUrl?: string;
}

/** Una de las opciones de una elección: una invocación, un estilo de combate, una maniobra… */
export interface OpcionClase {
  nombre: string;
  descripcion: string;
  /** «Nivel 5, Pact of the Blade». */
  prerrequisito?: string;
  /** Nivel de clase mínimo para cogerla, si lo pide. */
  nivel?: number;
  fuente: string;
  libro?: string;
  /** Color de su carta en el menú de elección (el dragón de un linaje). */
  color?: string;
  /** Maestría con armas (2024): el tipo de arma de la carta, en inglés como en el compendio («Longsword»). */
  arma?: string;
  /** Dibujo propio (los planos del artífice, el de su objeto). */
  iconoUrl?: string;
  /** Sin dibujo propio, el icono de su tipo de objeto («helm»). */
  objeto?: string;
  /** Lo que llega a la ficha en lugar de `descripcion`. */
  enFicha?: string;
  /** El filtro en el que sale en el selector («Replicate Magic Item»). */
  grupo?: string;
  /** Lo que da a la ficha una opción escrita en decisiones.ts: para no ofrecer lo que ya se tiene. */
  modificadores?: Modificador[];
  /** Homebrew: lo que hace la opción. */
  casero?: RasgoCasero;
}

/** Lo que se elige de la clase a ciertos niveles: estilo de combate, invocaciones, maniobras… */
export interface EleccionClase {
  nombre: string;
  /** Todas las opciones de su edición, por nombre. */
  opciones?: OpcionClase[];
  /** Tipo de opción en 5etools («FS:F», «EI»): con él el creador de personaje buscará las opciones. */
  tipo: string[];
  /** Cuántas tiene en total en cada nivel en que cambia: { 1: 1 } o { 2: 2, 5: 3, … }. */
  porNivel: Record<number, number>;
  /** Decide qué conjuros da la subclase (eleccionConjuros.ts): en el creador se elige en Conjuros. */
  enConjuros?: true;
  /** Una regla opcional del manual (Tasha): se ofrece, pero no falta si no se elige. */
  opcional?: true;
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
  conjuros?: { caracteristica: Caracteristica; progresion: 'completo' | 'medio' | 'tercio' | 'pacto' | 'artifice' | 'propia'; /** Solo en `propia`: por nivel de clase, los espacios de cada nivel. */ espacios?: number[][]; trucos?: number[]; preparados?: number[]; conocidos?: number[] };
  /** Lo que pide la multiclase: «FUE 13 o DES 13». */
  multiclase?: string;
  /** Equipo inicial, una opción por línea (en inglés, como el manual). */
  equipo?: string[];
  /** Homebrew: la definición de la que sale (clasesCaseras.ts). */
  casera?: ClaseCasera;
  /** Homebrew copiada del manual: el id de aquella, con el que se buscan las reglas de sus rasgos. */
  reglasDe?: string;
  /** Homebrew: el id de la clase del manual cuyo equipo inicial recibe. */
  equipoDe?: string;
}

/** Un trasfondo: competencias, idiomas y, en 2024, mejora de característica y dote de origen. */
export interface EntradaTrasfondo extends BaseEntrada {
  categoria: 'trasfondo';
  /** Competencias fijas en habilidades (también van como modificadores). */
  habilidades: Habilidad[];
  eligeHabilidades?: number;
  modificadores: Modificador[];
  herramientas?: string[];
  idiomas?: string[];
  /** 2024: las tres características entre las que se reparten 3 puntos (+2 y +1, o +1 a cada una). */
  eleccion?: EleccionCaracteristica;
  /** 2024: la dote de origen; `id` apunta a su ficha del compendio si está. */
  dote?: { nombre: string; id?: string };
}

/**
 * Una opción que se elige dentro de una clase: invocación sobrenatural, estilo de combate (los de 2024 son dotes),
 * maniobra, metamagia, infusión, runa, disparo arcano, disciplina elemental, don del pacto…
 */
export interface EntradaOpcion extends BaseEntrada {
  categoria: 'opcion';
  /** En español: «Invocación sobrenatural», «Maniobra». */
  tipoOpcion: string;
  /** Códigos de 5etools («EI», «FS:F»). */
  tipos: string[];
  /** Clases que la eligen, en español. */
  clases: string[];
  prerrequisito?: string;
  repetible?: boolean;
  modificadores: Modificador[];
  usosMax?: number;
  recarga?: string;
  /** Conjuros que da (Armor of Shadows, Blessed Warrior…): conjurosOtorgados.ts. */
  conjuros?: ConjurosOtorgados[];
  /** Lo que hace sola (Explosión agonizante: CAR al daño de Eldritch Blast): mecanicasRasgo.ts. */
  mecanicas?: MecanicaRasgo[];
  /** Lo que se elige al cogerla: Lessons of the First Ones da una dote de origen (`deDote`). */
  eligeOpcion?: EleccionOpcionDote;
}

/** Una condición (Cegado, Derribado…) o un estado (Concentración, Sorprendido…). */
export interface EntradaCondicion extends BaseEntrada {
  categoria: 'condicion';
  ingles: string;
  tipoCondicion: 'Condición' | 'Estado';
}

export type EntradaCompendio = EntradaObjeto | EntradaConjuro | EntradaDote | EntradaRaza | EntradaClase | EntradaOpcion | EntradaTrasfondo | EntradaCondicion;

export const esObjeto = (x: EntradaCompendio): x is EntradaObjeto => x.categoria === 'objeto' || x.categoria === 'magico';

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


/** Se busca por nombre; una clase, también por el suyo en inglés («Wizard»). */
const buscableDe = (x: EntradaCompendio) => normal(x.categoria === 'clase' ? `${x.nombre} ${x.ingles}` : x.nombre);

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** La opción de filtro de las filas que no tienen ese dato. */
export const SIN_DATO = 'Sin dato';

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
    case 'clase': return { dado: [`d${x.dadoGolpe}`], principal: principalesDe(x).cars.map((c) => ABREV_CAR[c]), salvaciones: x.salvaciones.map((c) => ABREV_CAR[c]) };
    case 'trasfondo': return {
      habilidades: x.habilidades.map((h) => NOMBRE_HAB[h]), dote: [x.dote?.nombre.replace(/ \(.*\)$/, '')], caracteristicas: (x.eleccion?.opciones ?? []).map((c) => ABREV_CAR[c]),
      herramientas: [x.herramientas?.length ? 'Sí' : 'No'],
    };
    case 'condicion': return { tipo: [x.tipoCondicion] };
    case 'opcion': return { tipo: [x.tipoOpcion], clases: x.clases, prerrequisito: [x.prerrequisito] };
    case 'magico': return {
      rareza: [cap(x.objeto.rareza)], grupo: [x.grupo], sintonia: [x.objeto.requiereSintonizacion ? 'Sí' : 'No'], maldito: [x.objeto.maldito ? 'Sí' : 'No'], libro: [x.libro],
      valor: [x.objeto.valorPo ? `${x.objeto.valorPo} PO` : undefined],
    };
    case 'objeto': {
      const o = x.objeto;
      return {
        clase: [NOMBRE_CLASE_OBJETO[x.clase]], grupo: [x.grupo], arma: [o.tipoArma && cap(o.tipoArma)], rareza: [x.clase === 'pocion' ? cap(o.rareza) : undefined],
        dano: [o.dado ?? (o.armadura ? `CA ${o.armadura.caBase}` : o.bonoCa ? `CA +${o.bonoCa}` : undefined), o.tipoDano],
        propiedades: (o.propiedades ?? []).map((p) => PROPIEDADES[p].nombre), maestria: [x.maestria?.nombre],
        peso: [o.pesoKg ? `${o.pesoKg} kg` : undefined], valor: [o.valorPo ? `${o.valorPo} PO` : undefined],
      };
    }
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
  // Las rarezas, de común a artefacto
  const [ra, rb] = [a, b].map((s) => RAREZAS.indexOf(s.toLowerCase() as (typeof RAREZAS)[number]));
  if (ra >= 0 && rb >= 0) return ra - rb;
  const [na, nb] = [a, b].map((s) => Number.parseFloat(s.replace(',', '.')));
  if (Number.isNaN(na) !== Number.isNaN(nb)) return Number.isNaN(na) ? -1 : 1;
  return (na - nb) || a.localeCompare(b, 'es', { numeric: true });
}

/** «Sin dato» va siempre al final, se ordene hacia donde se ordene. */
const sinDatoAlFinal = (a: string, b: string) => Number(a === SIN_DATO) - Number(b === SIN_DATO);

/** «1d8»: en la columna de daño solo se filtra por el tipo, aunque también se ordene por el dado. */
const esDado = (s: string) => /^\d*d\d+|^CA /.test(s);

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

/** Cuántas entradas tienen cada valor de una columna: lo que sale junto a cada opción del filtro. */
export function contarOpciones(lista: EntradaCompendio[], columna: string): Map<string, number> {
  const m = new Map<string, number>();
  for (const x of lista) for (const v of new Set(valoresDe(x, columna))) m.set(v, (m.get(v) ?? 0) + 1);
  return m;
}

/** Busca por nombre en todo el compendio: primero lo que empieza por lo buscado. */
export function buscarEnTodo(lista: EntradaCompendio[], texto: string, max = 40): EntradaCompendio[] {
  const q = normal(texto.trim());
  if (!q) return [];
  const empieza: EntradaCompendio[] = [];
  const contiene: EntradaCompendio[] = [];
  for (const x of lista) {
    const b = buscableDe(x);
    if (b.startsWith(q)) empieza.push(x);
    else if (b.includes(q)) contiene.push(x);
  }
  return [...empieza, ...contiene].slice(0, max);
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
  if (el.maxCada && pares.some(([, n]) => n > el.maxCada!)) throw new Error(`Como mucho +${el.maxCada} en una característica`);
  if (el.enUna && pares.length > 1) throw new Error(`El +${el.puntos} va entero a una característica`);
  if (pares.reduce((s, [, n]) => s + n, 0) !== el.puntos) throw new Error(`Reparte ${el.puntos} ${el.puntos === 1 ? 'punto' : 'puntos'}`);
  // [5e] Las mejoras de característica de una dote no pasan de 20 (30 con un don épico de 2024)
  return pares.flatMap(([c, n]): Modificador[] => [
    { objetivo: `car:${c}`, valor: n, hasta: el.hasta ?? 20 },
    ...(el.competenciaSalv ? [{ objetivo: 'compSalv' as const, texto: c }] : []),
  ]);
}

/**
 * Las habilidades elegidas, como competencias. Falla si no son las que pide o se repiten. Con `herramientas` (las elegidas en
 * lugar de una habilidad: Skilled), entre las dos tienen que sumar las que pide.
 */
export function modsDeHabilidades(cuantas: number, elegidas: Habilidad[] = [], herramientas?: string[]): Modificador[] {
  const todas = [...elegidas, ...(herramientas ?? [])];
  if (new Set(todas).size !== cuantas || todas.length !== cuantas) throw new Error(`Elige ${cuantas} ${herramientas ? 'habilidades o herramientas' : cuantas === 1 ? 'habilidad' : 'habilidades'}`);
  return [...elegidas.map((texto) => ({ objetivo: 'compHab' as const, texto })), ...(herramientas ?? []).map((h) => ({ objetivo: 'nota' as const, texto: `Competencia con ${h}` }))];
}

/**
 * Las resistencias elegidas, como modificadores. Con `segunLista`, la de la lista de conjuros elegida. Falla si falta,
 * sobra, se repite o no es de las que da.
 */
export function modsDeResistencia(r: EleccionResistencia, el: Eleccion = {}): Modificador[] {
  if (r.segunLista) {
    const tipo = el.conjuros?.lista === undefined ? undefined : r.segunLista[el.conjuros.lista];
    if (!tipo) throw new Error('Elige de dónde viene (la lista de conjuros) para saber tu resistencia');
    return [{ objetivo: 'resistencia', texto: tipo }];
  }
  const elegidas = el.resistencias ?? [];
  const n = r.cuantas;
  if (elegidas.length !== n || new Set(elegidas).size !== n || elegidas.some((t) => !r.de.includes(t))) {
    throw new Error(`Elige ${n === 1 ? 'una resistencia' : `${n} resistencias`} a un tipo de daño`);
  }
  return elegidas.map((texto) => ({ objetivo: 'resistencia', texto }));
}

/** Lo que el jugador elige al añadir una ficha. */
export interface Eleccion {
  reparto?: Partial<Record<Caracteristica, number>>;
  habilidades?: Habilidad[];
  /** Tipos de daño elegidos para la resistencia que da (EleccionResistencia). */
  resistencias?: string[];
  /** Lista, característica y conjuros elegidos de los que da (conjurosOtorgados.ts). */
  conjuros?: EleccionConjuros;
  /** La opción elegida de las que da la dote (EleccionOpcionDote). */
  opcion?: string;
  /** Las elegidas, cuando la dote da varias (Metamagic Adept). */
  opcionesDote?: string[];
  /** La característica de los conjuros de esas opciones, si la dote deja elegirla (`EleccionOpcionDote.car`). */
  carOpcion?: Caracteristica;
  /** Lo que pide la dote que da la opción (Lessons of the First Ones con Skilled: sus habilidades) o la opción misma (Superior Technique). */
  doteOpcion?: Eleccion;
  /** El tamaño elegido, en las razas que dejan elegirlo («Tamaño a elegir: pequeño o mediano»: `tamanosAElegir`). */
  tamano?: Tamano;
  /** Lo que piden elegir las notas de razas y dotes (`eleccionesDeNotas`): herramientas y armas (en español), pericias y una habilidad de una lista. */
  herramientas?: string[];
  armas?: string[];
  pericias?: Habilidad[];
  habilidadesNota?: Habilidad[];
  /** De una raza: lo que su texto deja elegir y se guarda en su rasgo (elegirRaza.ts, `eleccionDeOrigen`). */
  deRaza?: string[];
}

/** Lo que piden elegir las notas de una raza o una dote, que el asistente convierte en menús (C-6, parte 3). */
export interface EleccionesNota {
  herramientas?: number;
  /** Entre cuáles, si no son todas: los instrumentos (Musician), las de artesano (Artificer Initiate) o una lista cerrada (Crafter). */
  deHerramientas?: string[];
  armas?: number;
  pericias?: number;
  /** «Competencia en Perspicacia, Percepción o Supervivencia, a elegir». */
  habilidad?: { cuantas: number; de: Habilidad[] };
}

/** Las herramientas entre las que elige esa nota (todas, si no dice cuáles). */
export const herramientasAElegir = (n: EleccionesNota): string[] => n.deHerramientas ?? HERRAMIENTAS_CONOCIDAS;

const HAB_POR_NOMBRE = new Map(Object.entries(NOMBRE_HAB).map(([k, v]) => [v.toLocaleLowerCase('es'), k as Habilidad]));

/** Las notas «… N herramientas a elegir», «… N armas a elegir», «Pericia en una habilidad…, a elegir» y «Competencia en A, B o C, a elegir». */
export function eleccionesDeNotas(x: { modificadores?: Modificador[] }): EleccionesNota {
  const r: EleccionesNota = {};
  for (const m of x.modificadores ?? []) {
    if (m.objetivo !== 'nota' || !m.texto) continue;
    const t = m.texto.trim();
    const herr = t.match(/(\d+) (herramientas?( de artesano)?|instrumentos? musical(?:es)?) a elegir(?:: (.+))?/i);
    if (herr) {
      r.herramientas = (r.herramientas ?? 0) + Number(herr[1]);
      const de = herr[4] ? herr[4].split(', ') : herr[3] ? DE_ARTESANO : /^instrumento/i.test(herr[2]) ? INSTRUMENTOS : undefined;
      if (de) r.deHerramientas = de;
    }
    const armas = t.match(/(\d+) armas? a elegir/i);
    if (armas) r.armas = (r.armas ?? 0) + Number(armas[1]);
    if (/^pericia en una habilidad\b.*a elegir$/i.test(t)) r.pericias = (r.pericias ?? 0) + 1;
    const hab = t.match(/^competencia en (.+), a elegir$/i);
    if (hab) {
      const de = hab[1].split(/,|\bo\b|\by\b/).map((y) => HAB_POR_NOMBRE.get(y.trim().toLocaleLowerCase('es'))).filter((y): y is Habilidad => !!y);
      if (de.length) r.habilidad = { cuantas: 1, de };
    }
  }
  return r;
}

const LISTA_HAB = Object.keys(HABILIDAD_INGLES).join('|');
const DE_ESTAS = new RegExp(`following skills(?: of your choice)?: ([^.]+)\\.|proficien(?:cy|t) (?:in|with) the ((?:${LISTA_HAB}|,|\\s|or)+) skill`, 'i');

/**
 * Entre qué habilidades deja elegir una raza, dote o trasfondo, según su texto («one of the following skills: Insight,
 * Investigation, or Perception», «the Acrobatics or Athletics skill»). Sin lista, entre todas.
 */
export function habilidadesAElegir(x: Pick<EntradaCompendio, 'descripcion'> & { modificadores?: Modificador[] }): Habilidad[] {
  const nota = eleccionesDeNotas(x).habilidad?.de;
  if (nota) return nota;
  const m = DE_ESTAS.exec(x.descripcion), lista = m?.[1] ?? m?.[2] ?? '';
  // Un trasfondo las trae en su primera línea: «History, plus your choice of one from among Arcana, Nature, and Religion»,
  // «one Intelligence, Wisdom, or Charisma skill of your choice»; «… or one skill of your choice» son todas
  const linea = /^• Skill Proficiencies: (.*)$/m.exec(x.descripcion)?.[1];
  if (linea) {
    const deCar = /one ([\w, ]+) skill of your choice/.exec(linea)?.[1];
    if (deCar) { const cars = deCar.split(/, (?:or )?/).map((c) => CAR_INGLES[c.slice(0, 3).toLowerCase()]); return HABILIDADES.filter(([, , c]) => cars.includes(c)).map(([h]) => h); }
    const entre = /from among (.*)$/.exec(linea)?.[1].toLowerCase();
    if (entre) return [...entre.matchAll(new RegExp(LISTA_HAB, 'g'))].map((y) => HABILIDAD_INGLES[y[0]]);
  }
  const de = [...lista.toLowerCase().matchAll(new RegExp(LISTA_HAB, 'g'))].map((y) => HABILIDAD_INGLES[y[0]]);
  return de.length > 1 ? de : (Object.keys(NOMBRE_HAB) as Habilidad[]);
}

/** Si alguna nota pide elegir algo que el asistente sabe preguntar. */
export const pideEleccionNota = (x: { modificadores?: Modificador[] }) => Object.keys(eleccionesDeNotas(x)).length > 0;

/**
 * Lo elegido en las notas, como modificadores: notas «Competencia con …» (las lee competenciasEquipo.ts), pericias y
 * competencias en habilidades. Lo que no se haya elegido no falla: la nota original sigue en el rasgo.
 */
export function modsDeNotas(x: { modificadores?: Modificador[]; eligeHabilidades?: number }, el: Eleccion): Modificador[] {
  const n = eleccionesDeNotas(x);
  const unicos = <T,>(l: T[] | undefined, max = 0) => [...new Set(l ?? [])].slice(0, max);
  return [
    ...unicos(el.herramientas?.filter((h) => !n.deHerramientas || n.deHerramientas.includes(h)), n.herramientas).map((h) => ({ objetivo: 'nota' as const, texto: `Competencia con ${h}` })),
    ...unicos(el.armas, n.armas).map((a) => ({ objetivo: 'nota' as const, texto: `Competencia con ${a}` })),
    ...unicos(el.pericias, n.pericias).map((h) => ({ objetivo: 'pericia' as const, texto: h })),
    // Si la entrada ya pide elegir habilidades (eligeHabilidades), esa es la elección: la nota solo dice de cuáles
    ...('eligeHabilidades' in x && x.eligeHabilidades ? [] : unicos(el.habilidadesNota?.filter((h) => n.habilidad?.de.includes(h)), n.habilidad?.cuantas).map((h) => ({ objetivo: 'compHab' as const, texto: h }))),
  ];
}

/** Lo que falta por elegir en las notas de una dote («elige 3 instrumentos»), o null. Las razas no lo exigen: sus notas siguen en la ficha. */
export function motivoNotas(x: EntradaCompendio, el: Eleccion | undefined): string | null {
  if (x.categoria !== 'dote') return null;
  const n = eleccionesDeNotas(x);
  const falta = (cuantas: number | undefined, l: string[] | undefined, de: readonly string[] | undefined, uno: string, varios: string) =>
    (cuantas && new Set((l ?? []).filter((y) => !de || de.includes(y))).size !== cuantas ? `Elige ${cuantas} ${cuantas === 1 ? uno : varios}` : null);
  return falta(n.herramientas, el?.herramientas, n.deHerramientas, 'herramienta', 'herramientas')
    ?? falta(n.armas, el?.armas, undefined, 'arma', 'armas')
    ?? falta(n.pericias, el?.pericias, undefined, 'habilidad en la que ganar pericia', 'habilidades en las que ganar pericia')
    ?? (x.eligeHabilidades ? null : falta(n.habilidad?.cuantas, el?.habilidadesNota, n.habilidad?.de, 'habilidad', 'habilidades'));
}

/** Lo primero que falta por elegir de una raza, un trasfondo, una dote o una opción (sin contar sus conjuros: `faltaConjuros`), o null. */
export function motivoEntrada(x: EntradaRasgo, el: Eleccion): string | null {
  try { rasgoDeEntrada(x, 'x', el); return motivoNotas(x, el); } catch (err) { return (err as Error).message; }
}

const TAMANOS_TEXTO: Tamano[] = ['diminuto', 'pequeño', 'mediano', 'grande', 'enorme', 'gargantuesco'];
/** La nota de las razas que dejan elegir el tamaño (scripts/5etools/razas.ts la escribe así). */
export const NOTA_TAMANO = /^tamaño a elegir:\s*(.+)$/i;

/** Los tamaños entre los que deja elegir una raza (vacío si tiene uno solo), en orden de menor a mayor. */
export function tamanosAElegir(x: { modificadores?: Modificador[] }): Tamano[] {
  const texto = (x.modificadores ?? []).find((m) => m.objetivo === 'nota' && m.texto && NOTA_TAMANO.test(m.texto.trim()))?.texto;
  const lista = texto?.trim().match(NOTA_TAMANO)?.[1].toLocaleLowerCase('es') ?? '';
  const r = TAMANOS_TEXTO.filter((t) => new RegExp(`(^|[\\s,])${t}($|[\\s,.])`).test(lista));
  return r.length > 1 ? r : [];
}

/** El tamaño con el que sale el personaje: el elegido, si la raza deja elegirlo y es uno de los suyos; si no, el de la raza. */
export function tamanoDeRaza(x: Pick<EntradaRaza, 'tamano' | 'modificadores'>, el?: Eleccion): Tamano {
  return el?.tamano && tamanosAElegir(x).includes(el.tamano) ? el.tamano : x.tamano;
}

/** Si deja elegir con qué característica se lanzan sus conjuros, cuáles y la elegida: la guarda su rasgo, para los que lleguen después. */
function carConjurosDe(x: { conjuros?: ConjurosOtorgados[] }, el: Eleccion): Pick<HabilidadPj, 'carConjuros'> {
  const l = x.conjuros?.[x.conjuros.length > 1 ? el.conjuros?.lista ?? -1 : 0];
  if (!Array.isArray(l?.car) || l.car.length < 2) return {};
  const elegida = el.conjuros?.car;
  return { carConjuros: { de: l.car, ...(elegida && l.car.includes(elegida) ? { elegida } : {}) } };
}

type EntradaRasgo = EntradaConjuro | EntradaDote | EntradaRaza | EntradaOpcion | EntradaTrasfondo;

const TIPO_RASGO: Record<EntradaRasgo['categoria'], TipoHabilidadPj> = { conjuro: 'conjuro', dote: 'dote', raza: 'raza', opcion: 'clase', trasfondo: 'origen' };

/** El rasgo de ficha que sale de una dote, una raza, un trasfondo, una opción de clase o un conjuro. */
export function rasgoDeEntrada(x: EntradaRasgo, id: string, el: Eleccion = {}): HabilidadPj {
  const h: HabilidadPj = {
    id, nombre: x.nombre.slice(0, 80), tipo: TIPO_RASGO[x.categoria], compendioId: x.id, mecanica: 'texto',
    descripcion: x.descripcion.slice(0, DESCRIPCION_MAX), ...(x.iconoUrl ? { iconoUrl: x.iconoUrl } : {}),
  };
  if (x.categoria === 'conjuro') {
    const concentracion = x.conjuro.concentracion ? ['concentración'] : [];
    return {
      ...h, coste: [x.coste, ...concentracion].filter(Boolean).join(' · '), mecanica: x.mecanica, conjuro: { ...x.conjuro, ...(x.alcance ? { alcance: x.alcance } : {}), ...(x.alcancePies ? { alcancePies: x.alcancePies } : {}) },
      ...(x.tiradas?.length ? { tiradas: x.tiradas } : {}), ...(x.salvacion ? { salvacion: x.salvacion } : {}),
    };
  }
  if (x.categoria === 'trasfondo') {
    if (x.eleccion && !el.reparto) throw new Error('Elige cómo repartir la mejora de característica');
    const elegidas = x.eligeHabilidades ? modsDeHabilidades(x.eligeHabilidades, el.habilidades) : [];
    return { ...h, modificadores: [...x.modificadores, ...(x.eleccion ? modsDeEleccion(x.eleccion, el.reparto!) : []), ...elegidas] };
  }
  const conUsos = x.usosMax ? { usosMax: x.usosMax, usos: x.usosMax, ...(x.recarga ? { recarga: x.recarga } : {}) } : {};
  if (x.categoria === 'opcion') {
    const motivo = x.eligeOpcion && motivoOpcionDote(x.eligeOpcion, el);
    if (motivo) throw new Error(motivo);
    return { ...h, ...conUsos, ...carConjurosDe(x, el), modificadores: x.modificadores, ...(x.mecanicas?.length ? { mecanicas: x.mecanicas } : {}), ...(x.eligeOpcion ? { opcionElegida: elegidasDote(x.eligeOpcion, el).join(', ') } : {}) };
  }
  const habilidades = [
    ...(x.eligeHabilidades ? modsDeHabilidades(x.eligeHabilidades, el.habilidades, x.categoria === 'dote' && x.oHerramientas ? el.herramientas ?? [] : undefined) : []),
    ...(x.eligeResistencia ? modsDeResistencia(x.eligeResistencia, el) : []),
    ...modsDeNotas(x, el),
  ];
  if (x.categoria === 'dote') {
    if (x.eleccion && !el.reparto) throw new Error('Elige cómo repartir los puntos de la dote');
    const motivo = x.eligeOpcion && motivoOpcionDote(x.eligeOpcion, el);
    if (motivo) throw new Error(motivo);
    return { ...h, ...conUsos, ...carConjurosDe(x, el), ...(nombreElegido(x, el).length ? { opcionElegida: nombreElegido(x, el).join(', ') } : {}), modificadores: [...x.modificadores, ...(x.eleccion ? modsDeEleccion(x.eleccion, el.reparto!) : []), ...habilidades], ...(x.resistenciaVariable ? { resistenciaVariable: x.resistenciaVariable } : {}) };
  }
  if (x.eleccion && !el.reparto) throw new Error('Elige cómo repartir la mejora de característica');
  return {
    ...h, ...conUsos, ...carConjurosDe(x, el), modificadores: [...x.modificadores, ...(x.eleccion ? modsDeEleccion(x.eleccion, el.reparto!) : []), ...habilidades], ...(x.mecanica ? { mecanica: x.mecanica } : {}), ...(x.tiradas ? { tiradas: x.tiradas } : {}),
    ...(x.salvacion ? { salvacion: x.salvacion } : {}),
  };
}

/** Si la ficha ya lleva esa clase, escrita como sea: «Maga» cuenta como Mago. */
const tieneClase = (p: Personaje, x: EntradaClase) => {
  const datos = datosClase(x.nombre);
  if (x.casera) return p.clases.some((c) => c.casera === x.id);
  return p.clases.some((c) => !c.casera && (normal(c.clase) === normal(x.nombre) || (!!datos && datosClase(c.clase) === datos)));
};

/** Lo que solo se lee: las condiciones que la ficha no lleva (el agotamiento va por niveles; Concentración, Sorprendido…). */
export const soloConsulta = (x: EntradaCompendio) => x.categoria === 'condicion' && (x.nombre === 'Agotamiento' || !CONDICIONES.includes(x.nombre.toLowerCase()));

/**
 * [5e] «You can take this feat more than once, but you must choose a different…»: lo que ya eligió en las otras veces no vale.
 * La opción (Elemental Adept: el tipo de daño) se mira en su rasgo; la lista de conjuros (Magic Initiate de 2024, Boon of
 * Magic School Mastery), en los conjuros que ya tiene de esa dote.
 */
export function listasUsadas(x: EntradaCompendio, p: Pick<Personaje, 'habilidades'> | undefined): string[] {
  if (x.categoria !== 'dote' || !x.repetible) return [];
  return (p?.habilidades ?? []).filter((h) => h.compendioId === x.id && h.opcionElegida).flatMap((h) => h.opcionElegida!.split(', '));
}

/** Por qué no puede volver a coger esa dote con esa elección, o null. */
export function motivoRepetida(x: EntradaDote, p: Pick<Personaje, 'habilidades'> | undefined, el: Eleccion | undefined): string | null {
  const usadas = listasUsadas(x, p);
  if (!usadas.length) return null;
  const elegida = nombreElegido(x, el);
  return elegida.some((n) => usadas.includes(n)) ? `Ya la tiene con ${elegida.find((n) => usadas.includes(n))}: elige otra opción` : null;
}

/**
 * Lo que se eligió en una dote y otras miran después: la opción, o la lista de conjuros (el plano de Scion of the Outer Planes,
 * la luna de Initiate of High Sorcery). En una que se repite, lo que distingue una vez de otra.
 */
function nombreElegido(x: EntradaDote, el: Eleccion | undefined): string[] {
  if (!el) return [];
  if (x.eligeOpcion) return elegidasDote(x.eligeOpcion, el);
  const l = x.conjuros && x.conjuros.length > 1 && el.conjuros?.lista !== undefined ? x.conjuros[el.conjuros.lista]?.lista : undefined;
  return l ? [l] : [];
}

/** Si ya lo tiene: un rasgo o una clase no se repiten (un objeto sí se puede tener dos veces, y una dote que lo diga, también). */
export function tieneEntrada(e: Estado, pjId: string, x: EntradaCompendio): boolean {
  const p = e.personajes.find((q) => q.id === pjId);
  if (!p || esObjeto(x)) return false;
  if (x.categoria === 'condicion') return p.condiciones.includes(x.nombre.toLowerCase());
  if (x.categoria === 'dote' && x.repetible) return false;
  return x.categoria === 'clase' ? tieneClase(p, x) : !!p.habilidades?.some((h) => h.compendioId === x.id);
}

export interface OpcionesAnadir extends Eleccion {
  /** Id del rasgo nuevo: se decide fuera una vez para que repetir el cambio no lo duplique. */
  id: string;
  actor: string;
  /** De un objeto: dónde se deja, si no es en el propio personaje (lo que no puede cargar al crearse va al alijo). */
  propietario?: Propietario;
  /** Las opciones de clase del compendio, para la dote que las da (Fighting Initiate…: `rasgosDeOpcionesDote`). */
  opcionesClase?: readonly EntradaOpcion[];
  /** Los conjuros fijos de esas opciones (`rasgosDeConjuros` con el catálogo de conjuros). */
  conjurosDeOpcion?: (o: EntradaOpcion, ids: () => string, car?: Caracteristica) => HabilidadPj[];
  /** Los conjuros que da la propia raza, dote u opción, con lo elegido (`rasgosDeConjuros`). */
  conjurosPropios?: (ids: () => string) => HabilidadPj[];
  /** Las dotes del compendio, para la opción que da una (Lessons of the First Ones: `doteDeOpcion`). */
  dotes?: readonly EntradaDote[];
}

/** Un objeto del compendio, ya con su base, como objeto de alguien (sin id). */
export const objetoDeEntrada = (x: EntradaObjeto, propietario: Propietario): Objeto => ({
  ...(x.objeto as Objeto), ...(x.categoria === 'magico' && x.descripcion ? { descripcion: x.descripcion.slice(0, DESCRIPCION_MAX) } : {}), ...(x.objeto.cargasMax ? { cargas: x.objeto.cargasMax } : {}),
  edicion: x.version, imagenUrl: x.iconoUrl ?? x.objeto.imagenUrl, id: '', cantidad: 1, propietario, equipadoEn: null,
  // El tipo de arma, para la maestría (2024): aunque luego le cambien el nombre
  ...(x.maestria && x.objeto.tipoArma ? { armaBase: x.objeto.armaBase ?? x.nombre } : {}),
});

/**
 * Añade una entrada a un personaje. Pura y repetible. Una raza sustituye a la anterior del compendio y deja
 * en la ficha su nombre, velocidad y tamaño; lo demás de la hoja se calcula de sus modificadores. Una clase se
 * suma a las que tenga, a nivel 1.
 */
export function anadirEntrada(e: Estado, pjId: string, x: EntradaCompendio, op: OpcionesAnadir): Estado {
  const p = e.personajes.find((q) => q.id === pjId);
  if (!p) throw new Error('El personaje ya no existe');
  if (esObjeto(x)) {
    if (x.bases?.length) throw new Error(`Elige sobre qué objeto va ${x.nombre}`);
    if (x.eligeConjuro) throw new Error(`Elige qué conjuro lleva ${x.nombre}`);
    const propietario: Propietario = op.propietario ?? { tipo: 'personaje', id: pjId };
    const datos = objetoDeEntrada(x, propietario);
    const motivo = validarObjeto(e, datos);
    if (motivo) throw new Error(motivo);
    let r = crearObjeto(e, datos, op.actor);
    const bolsa = r.objetos[r.objetos.length - 1].id;
    r = registrarEnBiblioteca(r, bolsa);
    // Un paquete llega lleno: cada cosa dentro de la bolsa, con su cantidad
    for (const c of x.contenido ?? []) {
      const dentro: Objeto = { ...(c.objeto as Objeto), edicion: x.version, id: '', cantidad: c.cantidad, propietario, equipadoEn: null, dentroDe: bolsa };
      const m = validarObjeto(r, dentro);
      if (m) throw new Error(`${c.objeto.nombre}: ${m}`);
      r = crearObjeto(r, dentro, op.actor);
      r = registrarEnBiblioteca(r, r.objetos[r.objetos.length - 1].id);
    }
    return r;
  }
  if (tieneEntrada(e, pjId, x)) throw new Error(`${p.nombre} ya tiene ${x.nombre}`);
  if (x.categoria === 'condicion') {
    const c = x.nombre.toLowerCase();
    if (soloConsulta(x)) throw new Error(`${x.nombre} no se pone en la ficha: es solo de consulta`);
    return { ...e, personajes: e.personajes.map((q) => (q.id === pjId ? { ...q, condiciones: [...q.condiciones, c] } : q)) };
  }
  if (x.categoria === 'clase') {
    return { ...e, personajes: e.personajes.map((q) => (q.id === pjId ? { ...q, clases: [...q.clases, { clase: x.nombre, nivel: 1 }] } : q)) };
  }
  const repetida = x.categoria === 'dote' && motivoRepetida(x, p, op);
  if (repetida) throw new Error(repetida);
  // Repetir el mismo cambio sobre el último estado no la duplica
  if ((p.habilidades ?? []).some((h) => h.id === op.id)) return e;
  const rasgo = conExpertoSiYa(rasgoDeEntrada(x, op.id, op), x, p);
  if ((x.categoria === 'dote' || x.categoria === 'opcion') && x.eligeOpcion?.deClase && !op.opcionesClase?.length) throw new Error('Aún se están cargando las opciones de clase: prueba otra vez');
  // La dote que da la opción: desde aquí solo las que no piden nada más (las demás, al subir de nivel, con su menú)
  const sub = 'eligeOpcion' in x && x.eligeOpcion?.deDote ? doteDeOpcion(op.dotes ?? [], x, op) : undefined;
  if ('eligeOpcion' in x && x.eligeOpcion?.deDote && !sub) throw new Error('Aún se están cargando las dotes: prueba otra vez');
  let deSub: HabilidadPj[] = [];
  if (sub) {
    const pide = `${sub.nombre} pide sus propias elecciones: coge ${x.nombre} al subir de nivel`;
    if (sub.conjuros?.length || (p.habilidades ?? []).some((h) => h.compendioId === sub.id && !sub.repetible)) throw new Error(sub.conjuros?.length ? pide : `${p.nombre} ya tiene ${sub.nombre}`);
    try { deSub = [{ ...rasgoDeEntrada(sub, `${op.id}-d`, op.doteOpcion ?? {}), origen: x.id }]; } catch { throw new Error(pide); }
  }
  let k = 0;
  const propios = op.conjurosPropios?.(() => `${op.id}-c${++k}`) ?? [];
  return {
    ...e,
    personajes: e.personajes.map((q) => {
      if (q.id !== pjId) return q;
      if (x.categoria === 'trasfondo') {
        // Un personaje tiene un trasfondo: el nuevo sustituye al que viniera del compendio
        const sinOtro = (q.habilidades ?? []).filter((h) => !h.compendioId?.startsWith('trasfondo:'));
        return { ...q, trasfondo: x.nombre, habilidades: [rasgo, ...sinOtro] };
      }
      if (x.categoria !== 'raza') {
        // La dote que da opciones de clase: cada elegida, con su propio id (derivado del de la dote: repetible)
        let n = 0;
        const deClase = rasgosDeOpcionesDote(op.opcionesClase ?? [], x, op, () => `${op.id}-o${++n}`, op.conjurosDeOpcion);
        return { ...q, habilidades: [...(q.habilidades ?? []), rasgo, ...propios, ...deClase, ...deSub] };
      }
      // Por su origen y no por su tipo: el tipo se puede cambiar en el editor del rasgo
      // y con la raza anterior se van sus conjuros y sus rasgos separados
      const otras = (q.habilidades ?? []).filter((h) => h.compendioId?.startsWith('raza:'));
      const sinOtra = (q.habilidades ?? []).filter((h) => !otras.some((o) => h === o || h.origen === o.compendioId || h.id.startsWith(`${o.id}~`)));
      return { ...q, raza: x.nombre, velocidad: x.velocidad, tamano: x.tamano, habilidades: [rasgo, ...propios, ...sinOtra] };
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
