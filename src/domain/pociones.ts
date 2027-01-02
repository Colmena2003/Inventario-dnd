// Lo que hace cada poción, elixir y aceite oficial al usarlo, además de las de curación (que ya traen sus dados). Va por
// su nombre en inglés y su edición, así que vale también para las que ya están en las mochilas; si alguien le ha puesto a mano
// un efecto o una tirada (`alUsar`, `tiradaUso`), manda lo suyo. Quien la aplica es uso.ts (efecto) y poderesObjeto.ts
// (temporales, condiciones, agotamiento y daño). Puro.

import type { Edicion } from './ediciones';
import type { Duracion, HabilidadPj, Modificador, Objeto, PlantillaEfecto } from './tipos';

export interface ReglaPocion {
  efecto?: PlantillaEfecto;
  /** Las horas que dura, si se tiran (Potion of Growth 2014: 1d4). */
  horas?: string;
  /** La condición que le pone mientras dura. */
  condicion?: string;
  temporales?: number;
  /** Las condiciones de las que le libra. */
  quita?: string[];
  sinAgotamiento?: true;
  /** Dados que tira al usarla: daño que recibe quien la bebe, u otra cosa. */
  dados?: { formula: string; tipo?: string };
  /** El doble de PV máximos (y de actuales) mientras dura. */
  doblaPv?: true;
  /** Un botón mientras dura (accionesActivas.ts). */
  accion?: Omit<HabilidadPj, 'id'>;
  /** Solo vale para quien la usa: no se le da a otro. */
  soloTuya?: true;
  /** Lo que se dice al usarla y la app no hace sola. */
  nota?: string;
}

const MIN = 60, HORA = 3600, DIA = 86400;
const nota = (texto: string): Modificador => ({ objetivo: 'nota', texto });
const dura = (segundos: number): Duracion => ({ tipo: 'tiempo', segundos });
const efecto = (nombre: string, segundos: number, ...modificadores: Modificador[]): ReglaPocion => ({ efecto: { nombre, duracion: dura(segundos), modificadores } });
const comoCaminar = (m: 'volar' | 'trepar'): Modificador => ({ objetivo: `vel:${m}`, texto: 'caminar' });
const FISICAS: Modificador['aplicaA'] = ['salv:fue', 'salv:des', 'salv:con'];

const GIGANTES: Record<string, [string, number]> = {
  hill: ['las colinas', 21], stone: ['piedra', 23], frost: ['escarcha', 23], fire: ['fuego', 25], cloud: ['las nubes', 27], storm: ['las tormentas', 29],
};
const DANOS: Record<string, string> = {
  acid: 'ácido', cold: 'frío', fire: 'fuego', force: 'fuerza', lightning: 'relámpago', necrotic: 'necrótico', poison: 'veneno', psychic: 'psíquico', radiant: 'radiante', thunder: 'trueno',
};

/** Un aliento de poción: salvación de Destreza CD 13, mitad si la supera. */
const aliento = (nombre: string, coste: string, formula: string, tipo: string | undefined, conjuro: Partial<NonNullable<HabilidadPj['conjuro']>>, descripcion: string, usos?: number): ReglaPocion['accion'] => ({
  nombre, tipo: 'conjuro', coste, descripcion, mecanica: 'salvacion', tiradas: [{ tipo: 'dano', formula, ...(tipo ? { etiqueta: tipo } : {}) }], salvacion: { car: 'des', cd: 13, exito: 'mitad de daño' },
  ...(usos ? { usos, usosMax: usos } : {}),
  conjuro: { nivel: 0, escuela: '', tipo: 'dano', innato: true, ...conjuro } as HabilidadPj['conjuro'],
});

type Entrada = ReglaPocion | Partial<Record<Edicion, ReglaPocion>>;

const TABLA: Record<string, Entrada> = {
  'elixir of health': { quita: ['Cegado', 'Ensordecido', 'Paralizado', 'Envenenado'], nota: 'También cura cualquier enfermedad' },
  'potion of vitality': { ...efecto('Vitalidad', DIA, nota('Cada Dado de Golpe que gastes cura el máximo')), quita: ['Envenenado'], sinAgotamiento: true },
  'potion of invulnerability': efecto('Invulnerabilidad', MIN, { objetivo: 'resistencia', texto: 'todo el daño' }),
  'potion of heroism': { ...efecto('Heroísmo y bendición', HORA, { objetivo: 'ataque', dado: '1d4' }, { objetivo: 'salv:todas', dado: '1d4' }), temporales: 10 },
  'potion of speed': {
    2014: efecto('Haste', MIN, ...rapido('Al acabar, un turno sin moverse ni actuar')),
    // «without suffering the wave of lethargy»
    2024: efecto('Haste', MIN, ...rapido('Al acabar no te quedas sin turno')),
  },
  'potion of flying': efecto('Vuelo', HORA, comoCaminar('volar'), nota('Puedes quedarte quieto en el aire; si acaba mientras vuelas, caes')),
  'potion of climbing': efecto('Trepar', HORA, comoCaminar('trepar'), { objetivo: 'ventaja', texto: 'pruebas de Atletismo para trepar' }),
  'potion of water breathing': { 2014: efecto('Respirar bajo el agua', HORA, nota('Respira bajo el agua')), 2024: efecto('Respirar bajo el agua', DIA, nota('Respira bajo el agua')) },
  'potion of invisibility': { ...efecto('Invisible', HORA), condicion: 'Invisible' },
  'potion of greater invisibility': { ...efecto('Invisible (atacar no la rompe)', HORA), condicion: 'Invisible' },
  'potion of growth': { 2014: { ...agrandar(HORA), horas: '1d4' }, 2024: agrandar(10 * MIN) },
  'potion of diminution': { ...efecto('Reducir', HORA, { objetivo: 'desventaja', texto: 'pruebas y salvaciones de Fuerza', aplicaA: ['salv:fue', 'prueba:fue'] }, { objetivo: 'dano:cac', dado: '-1d4' }, { objetivo: 'dano:dist', dado: '-1d4' }, nota('Una categoría más pequeño')), horas: '1d4' },
  'potion of gaseous form': efecto('Gaseous Form', HORA, { objetivo: 'ventaja', texto: 'salvaciones de FUE, DES y CON', aplicaA: FISICAS }, nota('Vuela a 10 pies; no puede atacar, lanzar ni hablar. Se acaba antes con una acción adicional'), nota('Resistencia al daño contundente, perforante y cortante (en 2014, solo al no mágico)')),
  'potion of comprehension': efecto('Comprender idiomas', HORA, nota('Entiendes cualquier idioma hablado y lo escrito que tocas')),
  'potion of clairvoyance': efecto('Clairvoyance', 10 * MIN, nota('Un sensor invisible a hasta 1 milla: ves u oyes a través de él')),
  'potion of mind reading': {
    2014: efecto('Detect Thoughts', MIN, nota('Lees pensamientos superficiales; para ir más hondo, salvación de Sabiduría CD 13. Pide concentración')),
    2024: efecto('Detect Thoughts', 10 * MIN, nota('Lees pensamientos superficiales; para ir más hondo, salvación de Sabiduría CD 13. Sin concentración')),
  },
  'potion of animal friendship': {
    2014: efecto('Amistad con los animales', HORA, nota('Lanzas Animal Friendship cuando quieras: salvación de Sabiduría CD 13')),
    2024: { nota: 'Lanzas ya Animal Friendship a nivel 3 (hasta 3 bestias): salvación de Sabiduría CD 13' },
  },
  'potion of fire breath': {
    ...efecto('Aliento de fuego', HORA, nota('Tres alientos: están en la barra')),
    accion: aliento('Aliento de fuego', 'Acción adicional', '4d6', 'fuego', { objetivos: { tipo: 'enemigo', base: 1 }, alcancePies: { tipo: 'distancia', pies: 30 } }, 'A una criatura a 30 pies', 3),
  },
  "potion of dragon's breath": {
    ...efecto('Aliento de dragón', MIN, nota('Cono de 15 pies, en la barra; el tipo de daño lo dice el color de la poción')),
    accion: aliento('Aliento de dragón', 'Acción', '3d6', undefined, { objetivos: { tipo: 'punto', base: 1 }, alcancePies: { tipo: 'personal', area: { forma: 'cono', pies: 15 } } }, 'Cono de 15 pies; el tipo de daño lo dice el color de la poción: negra ácido, azul relámpago, verde veneno, roja fuego, blanca frío'),
  },
  'potion of poison': {
    2014: { dados: { formula: '3d6', tipo: 'veneno' }, nota: 'Salvación de Constitución CD 13 o envenenado: 3d6 de veneno al empezar cada turno y repite al acabarlo; cada éxito quita 1d6' },
    2024: { dados: { formula: '4d6', tipo: 'veneno' }, nota: 'Salvación de Constitución CD 13 o envenenado 1 hora' },
  },
  'potion of longevity': { dados: { formula: '1d6+6' }, nota: 'Años que rejuveneces, hasta los 13 como mínimo. Si ya bebiste otra, un 10 % por cada una de envejecerlos' },
  'potion of pugilism': efecto('Pugilismo', 10 * MIN, { objetivo: 'danoExtra', texto: '1d6 fuerza', condicion: 'solo con golpes desarmados' }),
  'philter of love': efecto('Filtro de amor', 10 * MIN, nota('La primera criatura que vea lo deja hechizado 1 hora')),
  'oil of etherealness': efecto('Etherealness', HORA, nota('En el Plano Etéreo: atraviesa las cosas y nadie del plano material le ve ni le toca')),
  'oil of slipperiness': efecto('Freedom of Movement', 8 * HORA, nota('Su velocidad no baja por terreno difícil; la magia no puede paralizarlo ni apresarlo')),
  'oil of sharpness': {
    2014: efecto('Aceite de afilado', HORA, nota('El arma untada (o 5 municiones) es mágica: +3 al ataque y al daño')),
    2024: { nota: 'El arma cuerpo a cuerpo untada pasa a ser +3 para siempre (o 20 municiones): cámbiale el bono en su ficha' },
  },
  // Lo que no es una poción pero se usa igual
  antitoxin: {
    2014: efecto('Antitoxina', HORA, { objetivo: 'ventaja', texto: 'salvaciones contra veneno' }),
    2024: efecto('Antitoxina', HORA, { objetivo: 'ventaja', texto: 'salvaciones contra envenenado' }),
  },
  'basic poison': {
    2014: { ...efecto('Arma envenenada', MIN, { objetivo: 'danoExtra', texto: '1d4 veneno', condicion: 'con el arma untada, si falla la salvación' }, nota('A quien golpee: salvación de Constitución CD 10 o 1d4 de veneno. Vale para un arma cortante o perforante, o tres municiones')), soloTuya: true },
    2024: { ...efecto('Arma envenenada', MIN, { objetivo: 'danoExtra', texto: '1d4 veneno', condicion: 'con el arma untada, una vez' }, nota('Se gasta al hacer su daño: quítalo entonces. Vale para un arma cortante o perforante, o tres municiones')), soloTuya: true },
  },
  "keoghtom's ointment": { 2014: { dados: { formula: '2d8+2', tipo: 'curacion' }, quita: ['Envenenado'], nota: 'También cura cualquier enfermedad' } },
  // Otros libros
  'potion of advantage': efecto('Ventaja guardada', HORA, nota('Ventaja en un ataque, prueba o salvación: quítalo al usarlo')),
  'potion of aqueous form': efecto('Forma acuosa', 10 * MIN, { objetivo: 'vel:nadar', valor: 30, fijar: true }, { objetivo: 'ventaja', texto: 'salvaciones de FUE, DES y CON', aplicaA: FISICAS }, nota('Resistencia al daño no mágico; no puede atacar ni lanzar')),
  'potion of giant size': { ...efecto('Tamaño de gigante', DIA, { objetivo: 'car:fue', valor: 25, fijar: true }, nota('Eres Enorme: +5 pies de alcance cuerpo a cuerpo y tus armas tiran el triple de dados')), doblaPv: true },
  'potion of maximum power': efecto('Poder máximo', MIN, nota('Tu primer conjuro de daño de nivel 4 o menos hace el máximo en vez de tirar')),
  'potion of mind control (beast)': dominar('Beast'),
  'potion of mind control (humanoid)': dominar('Person'),
  'potion of mind control (monster)': dominar('Monster'),
  'potion of polychromy': efecto('Policromía', HORA, nota('Si copias los colores de alrededor (acción adicional), ventaja en Sigilo')),
  'potion of possibility': efecto('Fragmentos de posibilidad', 8 * HORA, nota('Dos fragmentos: gasta uno para tirar otro d20 y elegir, en una tirada tuya o en un ataque contra ti')),
  'potion of psionic fortitude': efecto('Fortaleza psiónica', HORA, { objetivo: 'ventaja', texto: 'salvaciones contra hechizado y aturdido' }),
  'potion of watchful rest': efecto('Descanso en vela', 8 * HORA, nota('La magia no puede dormirte y haces el descanso largo despierto')),
  'potion of tirelessness': efecto('Sin cansancio', DIA, nota('No necesitas dormir y la magia no puede dormirte')),
  "potion of dragon's majesty": efecto('Majestad de dragón', HORA, nota('Te transformas en el dragón adulto de esa escama: usa su bloque')),
};

function rapido(final: string): Modificador[] {
  return [
    { objetivo: 'ca', valor: 2 }, { objetivo: 'ventaja', texto: 'salvaciones de Destreza', aplicaA: ['salv:des'] }, { objetivo: 'velocidadDoble', valor: 1 }, { objetivo: 'acciones', valor: 1 },
    nota(`La acción de más solo sirve para un ataque, correr, retirarse, esconderse o usar un objeto. ${final}`),
  ];
}
function dominar(que: string): ReglaPocion {
  return { nota: `Antes de acabar tu próximo turno puedes lanzar Dominate ${que}: salvación de Sabiduría CD 15; si falla, 1 hora sin concentración y con desventaja al repetirla` };
}
function agrandar(segundos: number): ReglaPocion {
  return efecto('Agrandar', segundos, { objetivo: 'ventaja', texto: 'pruebas y salvaciones de Fuerza', aplicaA: ['salv:fue', 'prueba:fue'] }, { objetivo: 'danoExtra', texto: '1d4' }, nota('Una categoría más grande'));
}

const PROTEGE: Record<string, string> = {
  aberrations: 'las aberraciones', beasts: 'las bestias', celestials: 'los celestiales', constructs: 'los constructos', dragons: 'los dragones', elementals: 'los elementales', fey: 'los feéricos', fiends: 'los infernales',
  giants: 'los gigantes', humanoids: 'los humanoides', monstrosities: 'las monstruosidades', oozes: 'los cienos', plants: 'las plantas', undead: 'los muertos vivientes',
};

const clave = (s: string) => s.replace(/\s*\(vial\)$/i, '').trim().toLowerCase().replace(/[’`]/g, "'");

/** Lo que hace esa poción al usarla; null si no es de estas o si ya tiene puesto a mano lo que hace. */
export function pocionDe(o: Pick<Objeto, 'nombre' | 'edicion' | 'alUsar' | 'tiradaUso'>, edicion?: Edicion): ReglaPocion | null {
  if (o.alUsar || o.tiradaUso) return null;
  const n = clave(o.nombre), ed = o.edicion ?? edicion ?? '2014';
  const gigante = GIGANTES[/^potion of (\w+) giant strength$/.exec(n)?.[1] ?? ''];
  if (gigante) return efecto(`Fuerza de gigante de ${gigante[0]}`, HORA, { objetivo: 'car:fue', valor: gigante[1], fijar: true });
  const dano = DANOS[/^potion of (\w+) resistance$/.exec(n)?.[1] ?? ''];
  if (dano) return efecto(`Resistencia a ${dano}`, HORA, { objetivo: 'resistencia', texto: dano });
  const contra = PROTEGE[/^scroll of protection (?:from |\()(\w+)\)?$/.exec(n)?.[1] ?? ''];
  if (contra) return { ...efecto(`Protección contra ${contra}`, 5 * MIN, nota(`A 5 pies de ti, ${contra} no pueden entrar ni afectar a nada. Se acaba si te mueves y dejas a uno dentro. Con su acción, ${ed === '2024' ? 'salvación' : 'prueba'} de Carisma CD 15 para librarse`)), soloTuya: true };
  const x = Object.hasOwn(TABLA, n) ? TABLA[n] : null;
  return !x ? null : '2014' in x || '2024' in x ? (x as Partial<Record<Edicion, ReglaPocion>>)[ed] ?? null : (x as ReglaPocion);
}

/** Su descripción. Hasta el 2026-12-25 las de resistencia se copiaban a la mochila sin su texto, con la marca del importador. */
export const textoDeObjeto = (o: Partial<Pick<Objeto, 'nombre' | 'descripcion'>>): string => {
  const t = o.descripcion ?? '', d = /^potion of (\w+) resistance$/.exec(clave(o.nombre ?? ''))?.[1];
  return t.startsWith('{#itemEntry') ? (d ? `When you drink this potion, you have resistance to ${d} damage for 1 hour.` : t.replace(/^\{#itemEntry[^}]*\}\s*/, '')) : t;
};

/** Lo que hace, en líneas cortas para su ficha: lo que deja, lo que quita y lo que hay que hacer a mano. */
export function lineasPocion(x: ReglaPocion): string[] {
  return [
    ...(x.temporales ? [`${x.temporales} PV temporales`] : []),
    ...(x.dados ? [`Tira ${x.dados.formula}${x.dados.tipo ? ` de ${x.dados.tipo}` : ''}`] : []),
    ...(x.doblaPv ? ['El doble de PV máximos'] : []),
    ...(x.quita ? [`Quita ${x.quita.join(', ').toLowerCase()}`] : []),
    ...(x.sinAgotamiento ? ['Quita todo el agotamiento'] : []),
    ...(x.nota ? [x.nota] : []),
  ];
}

/** Es una poción oficial de las que se beben: en 2024, beberla o darla es una acción adicional; en 2014, una acción. */
export const esPocionOficial = (o: Pick<Objeto, 'nombre'>) => /^(?:potion of|elixir of|philter of) /i.test(o.nombre.trim());
