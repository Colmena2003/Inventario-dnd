// Lo que se elige al lanzar un conjuro y la conversión automática deja en el texto: el tipo de daño «a tu elección»
// (Dragon's Breath, Spirit Shroud…), una característica (Hex, Contagion) o la forma de lanzarlo, cuando cada forma
// hace una cosa distinta (Enlarge/Reduce, Blindness/Deafness, Bestow Curse, Eyebite, Alter Self…). Va por parches
// encima de la entrada ya convertida: el importador los aplica al final (scripts/importar-5etools.ts) y
// scripts/aplicar-elecciones.ts los aplica al hechizos.json que ya hay, sin bajar 5etools. Es repetible.
//
// La clave es el nombre del manual; con «@2014» o «@2024», solo esa edición. En un parche, `null` quita lo que había.

import type { EntradaConjuro } from '../../src/domain/compendio';
import type { DatosConjuro, EfectoConjuro, Modificador, ModoConjuro, SalvacionHab, TiradaHab } from '../../src/domain/tipos';
import { PIEZAS } from '../bg3/lanzamientos';

const { rondas, min, aliado, YO, enemigo, ZONA, nota, vent, res, ataque, dano, salva, MITAD, NADA, ELEMENTOS } = PIEZAS;

export interface ParcheConjuro {
  tipo?: DatosConjuro['tipo'];
  objetivos?: DatosConjuro['objetivos'];
  elige?: DatosConjuro['elige'];
  modos?: ModoConjuro[];
  condiciones?: DatosConjuro['condiciones'];
  efecto?: Omit<EfectoConjuro, 'nombre'> | null;
  pendiente?: string | null;
  tiradas?: TiradaHab[];
  salvacion?: SalvacionHab | null;
}

const CARACTERISTICAS = ['Fuerza', 'Destreza', 'Constitución', 'Inteligencia', 'Sabiduría', 'Carisma'];
const CARACTERISTICA = { titulo: 'Característica', opciones: CARACTERISTICAS };
const tipoDano = (opciones: string[]) => ({ titulo: 'Tipo de daño', opciones });
const forma = (titulo: string, ...opciones: string[]) => ({ elige: { titulo, opciones } });
const efectoDe = (nombre: string, duracion: EfectoConjuro['duracion'], ...modificadores: Modificador[]): EfectoConjuro => ({ nombre, duracion, modificadores });

// ── Las formas de cada conjuro ──

const agrandarReducir = (edicion: '2014' | '2024'): ModoConjuro[] => [
  {
    nombre: 'Agrandar', texto: 'Una categoría más grande: ventaja en Fuerza y +1d4 al daño de sus armas',
    conjuro: { tipo: 'mejora', objetivos: aliado(), efecto: efectoDe('Agrandar', min(1), vent('pruebas y salvaciones de Fuerza', ['salv:fue', 'prueba:fue']), { objetivo: 'danoExtra', texto: '1d4' }) },
    salvacion: null,
  },
  {
    nombre: 'Reducir', texto: 'Una categoría más pequeño: desventaja en Fuerza y −1d4 al daño de sus armas; si no quiere, salva CON',
    conjuro: {
      tipo: 'control', objetivos: enemigo(),
      efecto: efectoDe('Reducir', min(1), { objetivo: 'desventaja', texto: 'pruebas y salvaciones de Fuerza', aplicaA: ['salv:fue', 'prueba:fue'] },
        nota(`Sus armas${edicion === '2024' ? ' y golpes desarmados' : ''} hacen 1d4 menos de daño (mínimo 1)`)),
    },
    salvacion: salva('con', NADA),
  },
];

const cegueraSordera: ModoConjuro[] = [
  { nombre: 'Cegado', texto: 'Si falla, queda cegado; repite la salvación al final de cada uno de sus turnos', conjuro: { pendiente: 'Cegado; repite la salvación de CON al final de cada uno de sus turnos' } },
  { nombre: 'Ensordecido', texto: 'Si falla, queda ensordecido; repite la salvación al final de cada uno de sus turnos', conjuro: { pendiente: 'Ensordecido; repite la salvación de CON al final de cada uno de sus turnos' } },
];

const maldicion = (edicion: '2014' | '2024'): ModoConjuro[] => {
  const m = (nombre: string, texto: string, mods: Modificador[], extra: Partial<DatosConjuro> = {}): ModoConjuro =>
    ({ nombre, texto, conjuro: { efecto: efectoDe(`Maldición: ${nombre.toLowerCase()}`, min(1), ...mods), ...extra } });
  return [
    m('Una característica', 'Desventaja en las pruebas y salvaciones de la característica que elijas',
      [{ objetivo: 'desventaja', texto: 'pruebas y salvaciones de {elegido}' }], { elige: CARACTERISTICA }),
    m('Contra ti', 'Desventaja en sus tiradas de ataque contra ti', [{ objetivo: 'desventaja', texto: 'tiradas de ataque contra quien le maldijo' }]),
    edicion === '2014'
      ? m('Pierde el turno', 'Al empezar cada turno salva SAB o pierde su acción', [nota('Al empezar cada uno de sus turnos salva SAB o pierde la acción')])
      : m('Esquivar', 'En combate, al empezar cada turno salva SAB o tiene que esquivar', [nota('En combate, al empezar cada turno salva SAB o usa la acción de esquivar')]),
    m('Daño necrótico', '+1d8 necrótico cada vez que le dañas con un ataque o un conjuro', [nota('Recibe 1d8 necrótico más de los ataques y conjuros de quien le maldijo')]),
  ];
};

const mordiscoOjo = (edicion: '2014' | '2024'): ModoConjuro[] => [
  { nombre: 'Dormido', texto: 'Inconsciente; despierta si recibe daño o le zarandean', conjuro: { condiciones: { condiciones: ['Inconsciente'] }, pendiente: 'Despierta si recibe daño o alguien usa su acción para despertarle' } },
  { nombre: 'Aterrado', texto: 'Asustado: huye de ti con la acción de correr', conjuro: { condiciones: { condiciones: ['Asustado'] }, pendiente: 'En cada turno corre para alejarse de ti; acaba si llega a 60 pies sin verte' } },
  edicion === '2014'
    ? { nombre: 'Enfermo', texto: 'Desventaja en ataques y pruebas; repite la salvación al final de sus turnos',
      conjuro: { efecto: efectoDe('Enfermo', min(1), { objetivo: 'desventaja', texto: 'tiradas de ataque y pruebas de característica' }), pendiente: 'Repite la salvación de SAB al final de cada uno de sus turnos' } }
    : { nombre: 'Enfermo', texto: 'Envenenado mientras dure', conjuro: { condiciones: { condiciones: ['Envenenado'] }, pendiente: undefined } },
];

const alterarse = (edicion: '2014' | '2024'): ModoConjuro[] => [
  { nombre: 'Adaptación acuática', texto: 'Respiras bajo el agua y nadas a tu velocidad', conjuro: { efecto: efectoDe('Adaptación acuática', min(60), nota('Respiras bajo el agua y tienes velocidad de nado igual a tu velocidad')) }, tiradas: [] },
  { nombre: 'Cambiar de aspecto', texto: 'Otro aspecto de tu mismo tamaño y forma básica', conjuro: { efecto: efectoDe('Otro aspecto', min(60), nota('Aspecto cambiado (mismo tamaño y forma básica); puedes volver a cambiarlo con una acción')) }, tiradas: [] },
  {
    nombre: 'Armas naturales',
    texto: edicion === '2014' ? 'Garras, colmillos o cuernos mágicos: golpe desarmado de 1d6 con +1' : 'Garras, colmillos, cuernos o pezuñas: golpe desarmado de 1d6 con tu característica de lanzamiento',
    conjuro: {
      elige: tipoDano(['cortante', 'perforante', 'contundente']),
      efecto: efectoDe('Armas naturales', min(60), nota(edicion === '2014'
        ? 'Golpe desarmado mágico de 1d6 de {elegido}, con competencia y +1 al ataque y al daño'
        : 'Golpe desarmado de 1d6 de {elegido} con tu característica de lanzamiento')),
    },
    tiradas: [dano(edicion === '2014' ? '1d6+1' : '1d6', '{elegido}')],
  },
];

const guardianNaturaleza: ModoConjuro[] = [
  {
    nombre: 'Bestia primigenia', texto: '+10 pies de velocidad, visión en la oscuridad, ventaja en ataques de Fuerza y +1d6 de fuerza cuerpo a cuerpo',
    conjuro: { efecto: efectoDe('Bestia primigenia', min(1), { objetivo: 'vel:caminar', valor: 10 }, { objetivo: 'sentido:oscuridad', valor: 120, fijar: true },
      vent('tiradas de ataque con Fuerza', ['ataque:cac:fue']), { objetivo: 'danoExtra', texto: '1d6 fuerza' }) },
  },
  {
    nombre: 'Gran árbol', texto: '10 PV temporales, ventaja en salvaciones de CON y en ataques de DES y SAB; terreno difícil alrededor',
    conjuro: { efecto: { ...efectoDe('Gran árbol', min(1), vent('salvaciones de Constitución', ['salv:con']), vent('tiradas de ataque con Destreza o Sabiduría'), nota('El suelo a 15 pies es terreno difícil para tus enemigos')), pvTemporales: { fijo: 10 } } },
  },
];

const ELEMENTOS_Y_VENENO = ['ácido', 'frío', 'fuego', 'relámpago', 'veneno'];
const DRAGON_ILUSORIO = ['ácido', 'frío', 'fuego', 'relámpago', 'necrótico', 'veneno'];

export const ELECCIONES_CONJURO: Record<string, ParcheConjuro> = {
  // ── Tipo de daño a elegir ──
  "Dragon's Breath": { elige: tipoDano(ELEMENTOS_Y_VENENO), tiradas: [dano('3d6', '{elegido}')] },
  'Elemental Bane': {
    elige: tipoDano(ELEMENTOS), tiradas: [dano('2d6', '{elegido}')],
    pendiente: 'La primera vez en cada turno que recibe daño del tipo elegido, 2d6 más; y pierde su resistencia a ese tipo',
  },
  'Spirit Shroud': {
    tipo: 'mejora', objetivos: YO, elige: tipoDano(['radiante', 'necrótico', 'frío']), tiradas: [], salvacion: null,
    efecto: { duracion: min(1), modificadores: [{ objetivo: 'danoExtra', texto: '1d8 {elegido}' }] },
    pendiente: 'Solo contra criaturas a 10 pies; quien recibe ese daño no recupera PV hasta tu siguiente turno. Los enemigos que empiezan a 10 pies, −10 pies de velocidad. +1d8 cada 2 niveles de espacio',
  },
  'Absorb Elements': {
    tipo: 'mejora', objetivos: YO, elige: tipoDano(ELEMENTOS), tiradas: [], salvacion: null,
    efecto: { duracion: rondas(1), modificadores: [res('{elegido}'), { objetivo: 'danoExtra', texto: '1d6 {elegido}' }] },
    pendiente: 'El daño extra va solo en tu primer impacto cuerpo a cuerpo del siguiente turno; +1d6 por nivel de espacio por encima del 1',
  },
  'Holy Star of Mystra': {
    tipo: 'dano', objetivos: enemigo(), elige: tipoDano(['fuerza', 'radiante']), tiradas: [ataque, dano('4d10', '{elegido}', { modConjuros: true })],
    pendiente: 'Mientras dure, cobertura de tres cuartos; otro rayo con una acción adicional, y puede devolver un conjuro de nivel 7 o menos',
  },
  'Illusory Dragon@2014': {
    elige: tipoDano(DRAGON_ILUSORIO), tiradas: [dano('7d6', '{elegido}')], salvacion: salva('int', MITAD),
    pendiente: 'Al aparecer, los enemigos que lo ven salvan SAB o quedan asustados; lo mueves 60 pies y exhala con una acción adicional',
  },
  'Illusory Dragon@2024': {
    elige: tipoDano(DRAGON_ILUSORIO), tiradas: [dano('6d6', '{elegido}')], salvacion: salva('int', MITAD),
    pendiente: 'Al aparecer, los enemigos que lo ven salvan SAB o sueltan lo que llevan y quedan asustados; lo mueves 60 pies y exhala con una acción adicional',
  },
  Forbiddance: { elige: tipoDano(['radiante', 'necrótico']), tiradas: [dano('5d10', '{elegido}')] },
  "Songal's Elemental Suffusion": {
    objetivos: ZONA, elige: { titulo: 'Elemento', opciones: ELEMENTOS }, tiradas: [dano('2d6', '{elegido}')], salvacion: salva('des', MITAD),
    efecto: { duracion: min(1), modificadores: [res('{elegido}'), nota('Velocidad de vuelo de 30 pies; puedes flotar')] },
    pendiente: 'El pulso sale al lanzarlo y al empezar cada uno de tus turnos (15 pies, a quien elijas); quien falla cae derribado',
  },

  // ── Una característica a elegir ──
  Hex: {
    elige: CARACTERISTICA, pendiente: null,
    efecto: { duracion: { tipo: 'tiempo', segundos: 3600 }, modificadores: [
      nota('Cada impacto al objetivo maldito: +1d6 necrótico (se suma solo al tirar el daño contra él)'),
      { objetivo: 'desventaja', texto: 'pruebas de {elegido} del objetivo maldito' }] },
  },
  'Contagion@2024': { elige: CARACTERISTICA },

  // ── La forma de lanzarlo ──
  'Enlarge/Reduce@2014': { modos: agrandarReducir('2014'), tiradas: [], salvacion: null, efecto: null, pendiente: null },
  'Enlarge/Reduce@2024': { modos: agrandarReducir('2024'), tiradas: [], salvacion: null, efecto: null, pendiente: null },
  'Blindness/Deafness': { modos: cegueraSordera },
  'Bestow Curse@2014': { modos: maldicion('2014'), tiradas: [], pendiente: 'Con espacio de nivel 4, concentración hasta 10 minutos; de nivel 5 o más, sin concentración y más tiempo' },
  'Bestow Curse@2024': { modos: maldicion('2024'), tiradas: [], pendiente: 'Con espacio de nivel 4, concentración hasta 10 minutos; de nivel 5 o más, sin concentración y más tiempo' },
  'Eyebite@2014': { modos: mordiscoOjo('2014'), pendiente: 'Con tu acción, en cada turno, puedes elegir otro objetivo' },
  'Eyebite@2024': { modos: mordiscoOjo('2024'), pendiente: 'Con una acción mágica, en cada turno, puedes elegir otro objetivo' },
  'Alter Self@2014': { modos: alterarse('2014'), efecto: null },
  'Alter Self@2024': { modos: alterarse('2024'), efecto: null },
  'Guardian of Nature': { tipo: 'mejora', objetivos: YO, modos: guardianNaturaleza, tiradas: [], salvacion: null, pendiente: null },

  // ── Qué criatura aparece ──
  'Summon Aberration@2014': forma('Espíritu', 'Contemplador menor', 'Slaad', 'Engendro estelar'),
  'Summon Aberration@2024': forma('Espíritu', 'Contemplador menor', 'Azotamentes', 'Slaad'),
  'Summon Beast': forma('Entorno', 'Aire', 'Tierra', 'Agua'),
  'Summon Celestial': forma('Espíritu', 'Vengador', 'Defensor'),
  'Summon Construct': forma('Material', 'Arcilla', 'Metal', 'Piedra'),
  'Summon Dinosaur': forma('Dinosaurio', 'Anquilosaurio', 'Tricerátops', 'Tiranosaurio'),
  'Summon Draconic Spirit': forma('Familia', 'Cromático', 'Gema', 'Metálico'),
  'Summon Elemental': forma('Elemento', 'Aire', 'Tierra', 'Fuego', 'Agua'),
  'Summon Fey': forma('Humor', 'Furioso', 'Alegre', 'Travieso'),
  'Summon Fiend': forma('Espíritu', 'Demonio', 'Diablo', 'Yugoloth'),
  'Summon Plant': forma('Planta', 'Hongo', 'Árbol', 'Enredadera'),
  'Summon Shadowspawn': forma('Emoción', 'Furia', 'Desesperación', 'Miedo'),
  'Summon Undead': forma('Forma', 'Fantasmal', 'Pútrido', 'Esquelético'),
};

/** El parche de un conjuro, si tiene: primero el de su edición. */
export const parcheDe = (x: { nombre: string; version: string }): ParcheConjuro | undefined =>
  ELECCIONES_CONJURO[`${x.nombre}@${x.version}`] ?? ELECCIONES_CONJURO[x.nombre];

/** La entrada con su parche puesto (si tiene). Repetible: aplicarlo dos veces da lo mismo. */
export function conEleccion<T extends EntradaConjuro>(x: T): T {
  const p = parcheDe(x);
  if (!p) return x;
  const { efecto, pendiente, tiradas, salvacion, ...datos } = p;
  const conjuro: DatosConjuro = { ...x.conjuro, ...datos };
  if (efecto === null) delete conjuro.efecto; else if (efecto) conjuro.efecto = { nombre: x.nombre, ...efecto };
  if (pendiente === null) delete conjuro.pendiente; else if (pendiente) conjuro.pendiente = pendiente;
  const r: T = { ...x, conjuro };
  if (tiradas) { if (tiradas.length) r.tiradas = tiradas; else delete r.tiradas; }
  if (salvacion === null) delete r.salvacion; else if (salvacion) r.salvacion = salvacion;
  // Una salvación no lleva tirada de ataque (validarHabilidad)
  if (r.salvacion && r.tiradas?.some((t) => t.tipo === 'ataque')) r.tiradas = r.tiradas.filter((t) => t.tipo !== 'ataque');
  if (r.tiradas && !r.tiradas.length) delete r.tiradas;
  r.mecanica = r.salvacion ? 'salvacion' : r.tiradas?.length ? 'tirada' : 'texto';
  // Con formas, lo que hace es lo de cada forma: completa si ninguna deja nada para la mesa
  const conPendiente = !!conjuro.pendiente || !!conjuro.modos?.some((m) => m.conjuro?.pendiente);
  if (x.automatizacion !== 'texto' || conjuro.efecto || conjuro.modos || r.tiradas || r.salvacion) r.automatizacion = conPendiente ? 'parcial' : 'completa';
  return r;
}
