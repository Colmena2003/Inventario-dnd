// Los poderes de objetos mágicos que se usan contra otros: el rayo de una Wand of Paralysis, el cono de un Horn of Blasting, la
// explosión de una Sunforger. Se lanzan como un conjuro: se apuntan en el mapa, cada uno tira su salvación y la app hace el daño y
// deja la condición. Los dados, la CD y los usos son los del propio objeto (HabilidadObjeto); aquí solo va a quién llega y qué deja,
// leído del texto de las dos ediciones. Por el nombre en inglés del poder: vale para los objetos que ya están en las mochilas.
// Lo que no cabe (untar una daga, una mejora de un minuto, un portal) sigue dejando su tarjeta. Puro.

import type { Alcance, Area } from './alcances';
import type { Deja, ReglaConjuro } from './efectosConjuro';
import type { Edicion } from './ediciones';
import { norm } from './texto';
import type { DatosConjuro, HabilidadObjeto, HabilidadPj, SalvacionHab, TiradaHab } from './tipos';

interface Poder {
  a: Pick<DatosConjuro, 'objetivos'> & { alcancePies: Alcance };
  /** Lo que le pasa a quien falla (o a quien impacta, si tira ataque). */
  falla?: Deja;
  /** Lo mismo, si en 2014 es distinto. */
  falla2014?: Deja;
  regla?: ReglaConjuro;
  /** Los dados, si los del compendio no son los que tira (o los mezcla con otra cosa). */
  dados?: [formula: string, tipo: string][];
  /** El ataque de conjuro que hace, con su bono. */
  ataque?: string;
  salva?: SalvacionHab;
  cura?: true;
  /** Solo si su texto dice esto: hay un conjuro, u otro poder, que se llama igual. */
  si?: RegExp;
  /** Al usarlo se gasta el objeto, y su ficha no lo dice. */
  seGasta?: true;
  /** Lo que queda a mano. */
  mano?: string;
}

const HORA = 3600;
const a = (pies: number, base = 1): Poder['a'] => ({ objetivos: { tipo: 'enemigo', base }, alcancePies: { tipo: 'distancia', pies } });
const mio = (forma: Area['forma'], pies: number, mas: Partial<Area> = {}): Poder['a'] => ({ objetivos: { tipo: 'punto', base: 1 }, alcancePies: { tipo: 'personal', area: { forma, pies, ...mas } } });
const en = (pies: number, area: Area): Poder['a'] => ({ objetivos: { tipo: 'punto', base: 1 }, alcancePies: { tipo: 'distancia', pies, area } });
const cono = (pies: number) => mio('cono', pies), linea = (pies: number) => mio('linea', pies, { ancho: 5 }), alrededor = (pies: number) => mio('emanacion', pies);
/** Un minuto, y repite la salvación al final de cada turno suyo. */
const minuto = (c: string, mas: Partial<Deja> = {}): Deja => ({ condiciones: [c], dura: 60, repite: { cuando: 'fin' }, ...mas });
const DERRIBA: Deja = { condiciones: ['Derribado'], suelta: true };
const MUERE: Deja = { muere: true, nota: 'Cae en la fisura: no quedan restos' };
const rosa: Poder = { a: cono(20) };
const cinturon: Poder = { a: a(30) };
const contraMi = (pies: number, mas: Partial<Poder> = {}): Poder => ({ a: a(pies), ...mas });

const TABLA: Record<string, Poder> = {
  // A una criatura
  'gravitational thrust': { a: a(60), regla: { empuje: { pies: 20 } } },
  'balance card': { a: a(30), mano: 'Recuperas tantos puntos de golpe como daño reciba' },
  'first command word': { a: a(60), falla: minuto('Incapacitado') },
  'ruler of avernus': { a: a(60), falla: { condiciones: ['Hechizado'], dura: HORA }, mano: 'Solo a un diablo' },
  'blasted goggles': { a: a(120) },
  wyrmslayer: { a: a(30), falla: { dura: 'fin-tuyo', nota: 'Vulnerable a todo el daño' }, mano: 'Solo a un dragón' },
  // El de la Tramontane Armor (2024) se llama igual, pero va con la armadura ya activada
  'grasping tendrils': { a: a(15), si: /3d6 force damage/, falla: { condiciones: ['Agarrado'], dura: 'siempre', escape: true, zafarCd: 14, nota: 'Se acaba si se aleja más de 15 pies' } },
  'starlight strike': { a: a(120), mano: 'Cada carga es un rayo: úsalo otra vez por cada una más, sin gastar otra acción' },
  'decanter of endless water · accion adicional': { a: a(30), falla: DERRIBA },
  'donjon card': { a: a(30), falla: { condiciones: ['Incapacitado'], dura: 60, fuera: true, nota: 'En una prisión de otro plano: vuelve al minuto' } },
  'euryale card': { a: a(30), falla: { condiciones: ['Apresado'], dura: 'siempre', repite: { cuando: 'fin', hacen: { exitos: 1, fallos: 1, alFallar: ['Petrificado'] } } } },
  'petrifying heraldry': { a: a(30), falla: { condiciones: ['Apresado'], dura: 24 * HORA, repite: { cuando: 'inicio', hacen: { exitos: 1, fallos: 1, alFallar: ['Petrificado'] } } } },
  'fool card': { a: a(30), falla: { dura: 60, mods: [{ objetivo: 'desventaja', texto: 'Salvaciones', aplicaA: ['salv:todas'] }], nota: 'No puede lanzar conjuros ni activar objetos mágicos, y los demás resisten el daño que hace' } },
  'second command word': { a: a(60), falla: minuto('Cegado') },
  'arrow of elemental havoc': { a: a(90), dados: [['4d6', '']], mano: 'Ácido, frío, fuego, relámpago o trueno: el tipo lo eliges tú' },
  'iron flask · accion 1': { a: a(60), falla: { condiciones: ['Incapacitado'], dura: 'siempre', fuera: true, nota: 'Dentro de la redoma hasta que lo saquen' }, mano: 'Solo si es de otro plano. Con ventaja si ya estuvo dentro' },
  pulverizing: { a: { objetivos: { tipo: 'enemigo', base: 1 }, alcancePies: { tipo: 'vista' } }, falla: DERRIBA, mano: 'Solo a un humanoide' },
  'elemental compulsion': { a: a(60), falla: { condiciones: ['Hechizado'], dura: 'inicio-tuyo', nota: 'Decides su movimiento y su acción' }, mano: 'Solo a un elemental' },
  'ring of the ram · accion 1': { a: a(60), ataque: '1d20+7', mano: 'Lo empujas 5 pies. Cada carga de más: otros 2d10 y otros 5 pies' },
  'rope of entanglement · accion': { a: a(20), falla: { condiciones: ['Apresado'], dura: 'siempre', zafar: ['atletismo', 'acrobacias'], zafarCd: 15 }, falla2014: { condiciones: ['Apresado'], dura: 'siempre', zafar: ['fue', 'des'], zafarCd: 15 } },
  'invoke curse': { a: a(60), salva: { car: 'con', cdConjuros: true, exito: 'no le afecta' }, falla: { dura: 'siempre', nota: 'Maldito: no recupera puntos de golpe y es vulnerable al daño necrótico' } },
  'talisman of pure good': { a: a(120), falla: MUERE, mano: 'Solo si es de alineamiento malvado y está en el suelo' },
  'talisman of ultimate evil': { a: a(120), falla: MUERE, mano: 'Solo si es de alineamiento bueno y está en el suelo' },
  'void card': { a: a(120, 3), falla: { condiciones: ['Incapacitado'], dura: 'siempre', fuera: true, nota: 'De vuelta en su plano' }, mano: 'Solo a quien sea de otro plano' },
  'wand of paralysis': { a: a(60), falla: minuto('Paralizado') },
  'wand of scowls': { a: a(30), falla: { dura: 60, nota: 'No puede dejar de fruncir el ceño' } },
  'wand of smiles': { a: a(30), falla: { dura: 60, nota: 'No puede dejar de sonreír' } },
  'dust of dryness · accion 2': { a: a(5), mano: 'Solo a un elemental hecho de agua' },
  "mage's manacle": { a: a(5), falla: { condiciones: ['Apresado'], dura: 8 * HORA, nota: 'Encadenado a ti: se mueve contigo' }, mano: 'Solo si está agarrado o incapacitado y es Grande o más pequeño' },
  'stormgirdle (dormant) · accion adicional': cinturon,
  'stormgirdle (awakened) · accion adicional': cinturon,
  'stormgirdle (exalted) · accion adicional': cinturon,
  // Un cono o una línea desde uno
  "ascendant dragon's wrath weapon": { a: cono(60), mano: 'El tipo de daño es el del aliento de su dragón' },
  "wakened dragon's wrath weapon": { a: cono(30), mano: 'El tipo de daño es el del aliento de su dragón' },
  'black chromatic rose': rosa, 'blue chromatic rose': rosa, 'green chromatic rose': rosa, 'red chromatic rose': rosa, 'white chromatic rose': rosa,
  'cone of undeath': { a: cono(60), dados: [['4d8', 'necrótico']] },
  'flail of tiamat': { a: cono(90), mano: 'Ácido, frío, fuego, relámpago o veneno: el tipo lo eliges tú' },
  'horn of blasting': { a: cono(30), dados: [], falla: { condiciones: ['Ensordecido'], dura: 60 }, mano: 'Un 20 % de que el cuerno explote: 10d6 a quien lo toca' },
  'acid breath': { a: linea(30), dados: [['8d8', 'ácido']] },
  'mindblasting cap': { a: cono(60), falla: minuto('Aturdido') },
  'molten spray': { a: cono(30) },
  "dragon's breath": { a: cono(15), si: /15-foot Cone/, mano: 'Ácido, frío, fuego, relámpago o veneno: el tipo lo eliges tú' },
  pyroconverger: { a: cono(10), mano: 'Tira 1d10 y suma las veces que lo has usado hoy: con 11 o más, te quema (4d6)' },
  'spike salvo': { a: cono(30) },
  'clap of thunder': { a: cono(30), dados: [], falla: DERRIBA },
  'cone of fear': { a: cono(60), falla: minuto('Asustado', { nota: 'En su turno solo se aleja de ti, y no puede reaccionar' }) },
  'wand of teeth': { a: cono(30), dados: [['1d8', 'perforante']], falla: { condiciones: ['Envenenado'], dura: 'inicio-tuyo' }, mano: 'Cada carga de más, hasta 3: otro 1d8' },
  'lightning strike': { a: linea(120) },
  'lightning bolt': { a: linea(120), si: /throw this weapon/, mano: 'Es en lugar de uno de tus ataques' },
  'dust of corrosion': { a: mio('cubo', 10), seGasta: true, mano: 'Solo a criaturas de metal' },
  // Un punto del mapa
  'bead of force': { a: en(60, { forma: 'esfera', pies: 10 }), seGasta: true, falla: { dura: 60, nota: 'Dentro de la esfera de fuerza: ni sale ni le alcanza nada' }, mano: 'Quien supera sale empujado fuera de la esfera' },
  'comet card': { a: en(120, { forma: 'esfera', pies: 20 }) },
  'mizzium bombard': { a: en(60, { forma: 'cilindro', pies: 20, alto: 40 }) },
  'shooting stars': { a: en(60, { forma: 'cubo', pies: 15 }), mano: 'Hasta 3 cargas: úsalo otra vez por cada una más, sin gastar otra acción' },
  'sunforger · accion 1': { a: en(120, { forma: 'esfera', pies: 20 }) },
  'invoking the rune [thunderbuss]': { a: en(30, { forma: 'esfera', pies: 10 }), falla: { dura: 'fin-tuyo', nota: 'No puede reaccionar' } },
  // A su alrededor
  "invoking the rune [reaper's scream]": { a: alrededor(60), salva: { car: 'sab', cd: 15, exito: 'no le afecta' }, falla: { condiciones: ['Aturdido'], dura: 'inicio-tuyo' }, mano: 'Solo a quienes elijas' },
  'armor of fungal spores': { a: alrededor(10), falla: { condiciones: ['Envenenado'], dura: 'fin-tuyo' } },
  'dust of sneezing and choking': { a: alrededor(30), seGasta: true, salva: { car: 'con', cd: 15, exito: 'no le afecta' }, falla: { condiciones: ['Incapacitado'], dura: 'siempre', repite: { cuando: 'fin' }, nota: 'No para de estornudar y se ahoga' }, mano: 'Tú también salvas. Autómatas, elementales, cienos, plantas y muertos vivientes superan' },
  'hold vampires': { a: alrededor(30), falla: minuto('Paralizado'), mano: 'Solo a vampiros y engendros' },
  'pipes of haunting': { a: alrededor(30), salva: { car: 'sab', cd: 15, exito: 'no le afecta' }, falla: minuto('Asustado'), mano: 'Los que no te sean hostiles superan, si quieres. Quien supera es inmune 24 horas' },
  terrify: { a: alrededor(30), falla: minuto('Asustado') },
  'rod of rulership': { a: alrededor(120), falla: { condiciones: ['Hechizado'], dura: 8 * HORA, alDano: 'acaba' }, mano: 'Solo a quienes elijas' },
  'robe of scintillating colors': { a: alrededor(30), falla: { condiciones: ['Aturdido'], dura: 'fin-tuyo' }, mano: 'Hasta el final de tu próximo turno, quien te ve te ataca con desventaja' },
  somniferous: { a: alrededor(30), falla: { condiciones: ['Inconsciente'], dura: HORA, alDano: 'acaba', nota: 'Despierta si recibe daño o alguien gasta su acción' }, mano: 'Solo a quienes elijas. Quien no duerme, supera' },
  thunderclap: { a: alrededor(60), si: /staff/i, falla: { condiciones: ['Ensordecido'], dura: 60 } },
  'shock wave': { a: alrededor(60), falla: minuto('Aturdido'), mano: 'Solo a quienes elijas' },
  earthquake: { a: alrededor(50), si: /50-foot-radius circle/, falla: DERRIBA, mano: 'Quien se concentra salva también CON CD 20 o pierde la concentración' },
  // Curas
  'cure wounds': { a: { objetivos: { tipo: 'aliado', base: 1 }, alcancePies: { tipo: 'distancia', pies: 30 } }, si: /holding the icon/i, cura: true },
  'periapt of health': { a: { objetivos: { tipo: 'yo', base: 1 }, alcancePies: { tipo: 'personal' } }, cura: true },
  // Reacciones: las ofrece contraataque.ts tras el golpe
  'rod of retribution': contraMi(60),
  'sapphire buckler · reaccion': contraMi(5),
  'deadly rebuke': contraMi(5),
  'the bloody end (awakened)': contraMi(5),
  // [EGW, Exalted] «the amount of psychic damage increases to 2d6»
  'the bloody end (exalted) · reaccion 1': contraMi(5, { dados: [['2d6', 'psíquico']] }),
  'dazzling weapon · reaccion': contraMi(120, { falla: { condiciones: ['Cegado'], dura: 'fin-suyo' } }),
  // La infusión del artífice (infusiones.ts)
  'radiant weapon': contraMi(120, { falla: { condiciones: ['Cegado'], dura: 'fin-suyo' } }),
  'repulsion shield': contraMi(5, { regla: { empuje: { pies: 15 } }, mano: 'Solo si es Grande o más pequeño' }),
};

const limpio = (n: string) => norm(n).replace(/[’`]/g, "'");
/** Sin el objeto que se le añade al nombre para no confundirlo con un conjuro. */
const clave = (n: string) => limpio(n).replace(/ \[.+\]$/, '');
/** Por su nombre y, si varios objetos tienen uno distinto con el mismo (la runa que se invoca), también por su objeto. */
const de = (h: Pick<HabilidadPj, 'nombre'> & { descripcion?: string }, objeto = ''): Poder | null => {
  const n = clave(h.nombre), con = `${n} [${limpio(objeto)}]`, x = Object.hasOwn(TABLA, con) ? TABLA[con] : Object.hasOwn(TABLA, n) ? TABLA[n] : null;
  return x && (!x.si || x.si.test(h.descripcion ?? '')) ? x : null;
};

/** Los poderes de la tabla, para la prueba que los compara con el compendio. */
export const poderesConRegla = () => Object.keys(TABLA);

/** Lo que deja, como un conjuro (efectosConjuro.ts). Los que comparten nombre con un conjuro (`si`) se reconocen por llevar su objeto detrás. */
export function reglaPoder(nombre: string, ed: Edicion): ReglaConjuro | null {
  const n = clave(nombre), con = limpio(nombre), k = Object.hasOwn(TABLA, con) ? con : Object.hasOwn(TABLA, n) ? n : Object.keys(TABLA).find((y) => y.startsWith(`${n} · `));
  const x = k && (!TABLA[k].si || / \[.+\]$/.test(nombre)) ? TABLA[k] : null;
  const falla = ed === '2014' ? x?.falla2014 ?? x?.falla : x?.falla;
  return x ? { ...(falla ? { falla } : {}), ...x.regla, queda: x.mano ?? null } : null;
}

/** ¿Se gasta el objeto al usarlo? (su ficha no siempre lo dice). */
export const gastaElObjeto = (h: HabilidadObjeto): boolean => !!h.consume || (!h.usosMax && !h.cargas && !!de(h)?.seGasta);

const conTipo = ([formula, tipo]: [string, string]): TiradaHab => ({ tipo: 'dano', formula, ...(tipo ? { etiqueta: tipo } : {}) });

/** El poder como algo que se lanza, o null si no es de estos (o si alguien le ha puesto su propio conjuro). */
export function comoLanzable(h: HabilidadPj, objeto: string): HabilidadPj | null {
  const x = h.conjuro ? null : de(h, objeto);
  if (!x) return null;
  const suyas = (h.tiradas ?? []).filter((t) => t.tipo !== 'otra');
  // El cuerno trae también los 10d8 contra el cristal y los de la explosión: solo cuenta lo primero
  const dados = x.dados ? (x.dados.length ? x.dados.map(conTipo) : clave(h.nombre) === 'horn of blasting' ? suyas.slice(0, 1) : []) : suyas;
  const tiradas: TiradaHab[] = [...(x.ataque ? [{ tipo: 'ataque' as const, formula: x.ataque }] : []), ...dados];
  const salvacion = x.salva ?? h.salvacion;
  const { tiradas: _t, salvacion: _s, compendioId: _c, ...base } = h;
  const nombre = h.nombre.replace(/ · (?:acci[oó]n|reacci[oó]n)(?: adicional)?(?: \d+)?$/i, '');
  return {
    ...base, nombre: limpio(nombre) === limpio(objeto) ? nombre : `${nombre} [${objeto}]`, tipo: 'conjuro',
    ...(tiradas.length ? { tiradas } : {}), ...(salvacion ? { salvacion: { car: salvacion.car, ...(salvacion.cd != null ? { cd: salvacion.cd } : { cdConjuros: true }), exito: salvacion.exito ?? 'no le afecta' } } : {}),
    conjuro: { nivel: 0, escuela: '', tipo: x.cura ? 'curacion' : dados.length ? 'dano' : 'control', innato: true, equipo: 'magico', ...x.a },
  };
}
