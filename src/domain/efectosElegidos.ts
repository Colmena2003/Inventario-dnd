// Los rasgos en los que se elige qué hacer cada vez (Golpe astuto, la mano abierta del monje, los floreos, la magia salvaje del
// bárbaro…). Salían en cartas que solo dejaban su texto (opcionesUso.ts): aquí cada opción tira su salvación, hace su daño y
// deja su estado. También los que se pagan con ki, Inspiración bárdica o Canalizar divinidad y su botón solo gastaba.
// Mismas piezas que efectosSubclase.ts y cada regla leída del compendio de su edición. Lo que la app no puede hacer cumplir
// va como nota o como pendiente. Puro.

import { TODO_EL_DANO } from './actor';
import { conjurosPuestos } from './conjurosPuestos';
import type { ContextoRasgo, Parche, Regla } from './efectosRasgo';
import { IRA_DESTRUCTORA } from './pasivasDote';
import { tiraEnTabla } from './mejorasDeRasgo';
import { alMenos1, conSuma, efecto, ESTE_TURNO, estado, golpe, hastaTurno, invisible, marca, nota, temporales, tiempo } from './piezasRasgo';
import { FURIA } from './reglas';
import { norm } from './texto';
import type { Caracteristica, EfectoTemporal, Modificador } from './tipos';
import { MINUTO } from './uso';

const tiene = ({ p }: ContextoRasgo, nombre: RegExp) => !!p.habilidades?.some((h) => !h.conjuro && nombre.test(norm(h.nombre)));
const cdCon = ({ hj, pb }: ContextoRasgo, car: Caracteristica) => 8 + pb + hj().mod[car];
const cdConjuros = (x: ContextoRasgo, car: Caracteristica) => x.hj().conjuros?.cd.total ?? cdCon(x, car);
const salva = (car: Caracteristica, cd: number, exito = 'no le afecta') => ({ car, cd, exito });
/** Va con un golpe que ya se ha dado: no gasta acción ni usos. */
const SIN_USOS = () => null;
const enemigo = (id: string, texto: string, lema: string, mas: Partial<Parche>): Parche => ({ id, texto, lema, objetivos: 'enemigo', sinAccion: true, ...mas });

export const LUZ_DE_LUNA = 'Bendición de la luna';

// ── Pícaro (2024) ──

/** «The DC equals 8 plus your Dexterity modifier and Proficiency Bonus». Los dados que cuesta se quitan del Ataque furtivo (hoja.ts). */
const COSTE = (n: number) => `quita ${n}d6 a ese Ataque furtivo`;
function golpeAstuto(x: ContextoRasgo): Parche[] {
  const cd = cdCon(x, 'des'), toxico = tiene(x, /^envenom weapons$/), pies = Math.floor(x.hj().velocidad.caminar.total / 2);
  return [
    enemigo('poison', 'Poison (1d6)', `Salva CON o queda envenenado 1 minuto${toxico ? ' y recibe 2d6 de veneno' : ''}; ${COSTE(1)}`, {
      salvacion: salva('con', cd), condicion: 'Envenenado', duracionFallo: tiempo(MINUTO), repiteSalvacion: true,
      // [2024] Envenom Weapons: «the target also takes 2d6 Poison damage whenever it fails the saving throw. This damage ignores Resistance»
      ...(toxico ? { dados: '2d6', tipoDados: 'dano' as const, etiqueta: 'veneno', pendiente: 'cada vez que falle al repetirla, otros 2d6 de veneno; no cuenta su resistencia al veneno.' } : { pendiente: 'hace falta un kit de envenenador.' }),
    }),
    enemigo('trip', 'Trip (1d6)', `Si es Grande o menor, salva DES o cae derribado; ${COSTE(1)}`, { salvacion: salva('des', cd), condicion: 'Derribado' }),
    { id: 'withdraw', texto: 'Withdraw (1d6)', lema: `Te mueves ${pies} pies sin ataques de oportunidad; ${COSTE(1)}`, objetivos: 'yo', mueve: pies, sinAccion: true },
  ];
}
function golpesTaimados(x: ContextoRasgo): Parche[] {
  const cd = cdCon(x, 'des');
  return [
    enemigo('daze', 'Daze (2d6)', `Salva CON o en su siguiente turno solo se mueve, actúa o usa su acción adicional; ${COSTE(2)}`, {
      salvacion: salva('con', cd), efectoFallo: efecto('Atontado', hastaTurno('fin'), [nota('En su turno, solo una cosa: moverse, una acción o una acción adicional')]),
    }),
    enemigo('knock-out', 'Knock Out (6d6)', `Salva CON o queda inconsciente 1 minuto o hasta recibir daño; ${COSTE(6)}`, {
      salvacion: salva('con', cd), condicion: 'Inconsciente', duracionFallo: tiempo(MINUTO), repiteSalvacion: true, alDano: 'acaba',
    }),
    enemigo('obscure', 'Obscure (3d6)', `Salva DES o queda cegado hasta el final de su siguiente turno; ${COSTE(3)}`, { salvacion: salva('des', cd), condicion: 'Cegado', duracionFallo: hastaTurno('fin') }),
  ];
}

// ── Monje ──

/** Con cada golpe de la Ráfaga que da: uno de los tres. */
function manoAbierta(x: ContextoRasgo): Parche[] {
  const cd = cdCon(x, 'sab'), nuevo = x.ed === '2024';
  return [
    enemigo('derribar', nuevo ? 'Topple' : 'Derribar', 'Salva DES o cae derribado', { salvacion: salva('des', cd), condicion: 'Derribado' }),
    enemigo('empujar', nuevo ? 'Push' : 'Empujar', 'Salva FUE o lo empujas 15 pies', { salvacion: salva('fue', cd), empuje: { pies: 15 } }),
    nuevo
      ? { ...marca('No puede hacer ataques de oportunidad hasta su próximo turno', efecto('Confundido', hastaTurno('inicio'), [{ objetivo: 'sinOportunidad' }], { lanzadorId: x.p.id })), unico: false, id: 'confundir', texto: 'Addle', sinAccion: true }
      : { ...marca('No puede usar reacciones hasta el final de tu próximo turno', efecto('Sin reacciones', hastaTurno('fin', x.p.id), [{ objetivo: 'sinOportunidad' }, nota('No puede usar reacciones')], { lanzadorId: x.p.id })), unico: false, id: 'confundir', texto: 'Sin reacciones', sinAccion: true },
  ];
}

// ── Bárbaro de magia salvaje (2014) ──

/** La tabla de magia salvaje: se tira al entrar en Furia y se elige lo que ha salido. Unstable Backlash la repite con la reacción. */
function magiaSalvaje(x: ContextoRasgo): Parche[] {
  const cd = cdCon(x, 'con'), otra = /^unstable backlash/i.test(x.texto);
  const mia = otra ? {} : { sinAccion: true };
  const furia = x.p.efectos?.some((ef) => ef.nombre === FURIA) ? {} : { bloqueo: 'Solo en Furia' };
  // Los que duran acaban con la Furia
  const dura = (id: string, texto: string, nombre: string, lema: string, ...mods: Modificador[]): Parche => ({
    id, texto, lema, cambio: lema, objetivos: 'yo', sinAccion: true, efecto: efecto(nombre, tiempo(MINUTO), mods, { mientras: FURIA }), ...furia,
  });
  const repite = 'mientras dure tu Furia puedes repetirlo en cada turno con la acción adicional.';
  return [
    { id: 'tirar', texto: 'Tirar en la tabla (d8)', lema: otra ? 'Con tu reacción: tira 1d8 y elige abajo lo que salga, en lugar de lo que tenías' : 'Al entrar en Furia: tira 1d8 y elige abajo lo que salga', objetivos: 'yo', ...tiraEnTabla(x.p, 'd8'), etiqueta: 'magia salvaje', ...mia, ...furia },
    enemigo('zarcillos', '1 · Zarcillos de sombra', 'Los que elijas a 30 pies salvan CON o reciben 1d12 necrótico', { salvacion: salva('con', cd), varias: true, radio: 30, soloContrarios: true, dados: '1d12', tipoDados: 'dano', etiqueta: 'necrótico', pendiente: 'usa también «1 · PV temporales».', ...furia }),
    { ...temporales('1d12'), id: 'zarcillos-pv', texto: '1 · PV temporales', lema: 'Los zarcillos te dan 1d12 PV temporales', objetivos: 'yo', sinAccion: true, ...furia },
    { id: 'teletransporte', texto: '2 · Teletransporte', lema: 'Te teletransportas 30 pies', objetivos: 'yo', mueve: 30, sinAccion: true, pendiente: repite, ...furia },
    enemigo('espiritu', '3 · Espíritu que estalla', 'Al acabar el turno, los que estén a 5 pies del espíritu salvan DES o reciben 1d6 de fuerza', { salvacion: salva('des', cd), varias: true, dados: '1d6', tipoDados: 'dano', etiqueta: 'fuerza', pendiente: repite, ...furia }),
    dura('arma', '4 · Arma de fuerza', 'Arma de fuerza', 'Un arma que empuñas hace daño de fuerza y se puede lanzar', nota('El arma que elijas: daño de fuerza, ligera y arrojadiza (20/60 pies); vuelve a tu mano al acabar el turno')),
    (() => { const x5 = dura('represalia', '5 · Represalia', 'Represalia salvaje', 'Quien te golpee recibe 1d6 de fuerza hasta que acabe la Furia'); return { ...x5, efecto: { ...x5.efecto!, devuelve: { dados: '1d6', tipo: 'fuerza' } } }; })(),
    dura('luces', '6 · Luces protectoras', 'Luces protectoras', '+1 a tu CA y a la de tus aliados a 10 pies', { objetivo: 'ca', valor: 1 }, nota('Tus aliados a 10 pies también tienen +1 a la CA')),
    dura('enredaderas', '7 · Flores y enredaderas', 'Flores y enredaderas', 'El suelo a 15 pies de ti es terreno difícil para tus enemigos', nota('A 15 pies de ti, terreno difícil para tus enemigos')),
    enemigo('rayo', '8 · Rayo de luz', 'Otro a 30 pies salva CON o recibe 1d6 radiante y queda cegado hasta tu próximo turno', { salvacion: salva('con', cd), dados: '1d6', tipoDados: 'dano', etiqueta: 'radiante', condicion: 'Cegado', duracionFallo: hastaTurno('inicio', x.p.id), pendiente: repite, ...furia }),
  ];
}

// ── Bardo ──

/** [XGE] Un floreo por turno, con una Inspiración bárdica: el dado es daño de más y algo más. */
function floreos({ p, inspiracion }: ContextoRasgo): Parche[] {
  const d = `1${inspiracion}`, una = { unaVez: 'turno' as const, sinAccion: true };
  return [
    {
      // «You also add the number rolled to your AC until the start of your next turn»
      ...golpe(`+${d} a quien acabas de golpear, y lo mismo a tu CA hasta tu próximo turno`, d), id: 'defensive', texto: 'Defensive Flourish', ...una,
      efectoMio: { plantilla: efecto('Floreo defensivo', hastaTurno('inicio', p.id), []), suma: 'ca' },
    },
    { ...golpe(`+${d} a quien acabas de golpear y a otro a 5 pies de ti`, d, undefined, undefined, { varias: true, maxCriaturas: 2 }), id: 'slashing', texto: 'Slashing Flourish', ...una },
    { ...golpe(`+${d} a quien acabas de golpear, y lo empujas 5 pies más lo que salga`, d, undefined, undefined, { empuje: { pies: 5 } }), id: 'mobile', texto: 'Mobile Flourish', pendiente: 'suma al empujón lo que ha salido en el dado; puedes seguirle con tu reacción.', ...una },
  ];
}

/** [2024] Inspired Eclipse, con la Inspiración que acabas de dar, y Lunar Vitality, con una más (con Eventide's Splendor, 1d6 gratis). */
function inspiracionLunar(x: ContextoRasgo): Parche[] {
  const mejor = tiene(x, /^eventide's splendor$/), d = `1${x.inspiracion}`, prox = (de?: string) => hastaTurno('inicio', de);
  // «The creature's Speed also increases by 10 feet until the end of its next turn»
  const cura = (dados: string): Partial<Parche> => ({
    objetivos: 'aliado', dados, tipoDados: 'curacion', sinAccion: true, unaVez: 'turno', cambio: '+10 pies de velocidad',
    efecto: efecto('Vitalidad lunar', hastaTurno('fin'), [{ objetivo: 'velocidad', valor: 10 }]),
  });
  return [
    { ...invisible('Eclipse inspirado', 'Al dar tu Inspiración: te teletransportas 30 pies y eres invisible hasta tu próximo turno', prox(x.p.id)), id: 'eclipse', texto: 'Eclipse', mueve: 30, coste: 0, sinAccion: true },
    ...(mejor ? [
      { id: 'eclipse-otro', texto: 'Eclipse a quien inspiras', lema: 'Con su reacción: se teletransporta 30 pies y es invisible hasta su próximo turno', objetivos: 'otro' as const, teleporta: 30, coste: 0, sinAccion: true, cambio: 'Invisible hasta su próximo turno', pendiente: 'gasta su reacción; ponle Invisible hasta su próximo turno.' },
      { ...cura('1d6'), id: 'vitalidad-gratis', texto: 'Vitalidad: 1d6 gratis', lema: 'Al curar con un conjuro: 1d6 PV más y +10 pies de velocidad', coste: 0 },
    ] : []),
    { ...cura(d), id: 'vitalidad', texto: `Vitalidad: ${d}`, lema: `Al curar con un conjuro: ${d} PV más y +10 pies de velocidad` },
  ];
}

// ── Hechicero ──

/** [DSotDQ] Cada fase, una vez por descanso largo. */
function fenomenoLunar(x: ContextoRasgo): Parche[] {
  const cd = cdConjuros(x, 'car'), una = { unaVez: 'largo' as const, coste: 0, recurso: 'adicional' as const }, ya = { coste: 0, sinAccion: true }, paga = 'para repetirla antes del descanso largo: 5 puntos de hechicería.';
  const area = { varias: true, radio: 30, soloContrarios: true as const };
  const creciente = efecto('Luna creciente', hastaTurno('inicio', x.p.id), [{ objetivo: 'resistencia', texto: TODO_EL_DANO }]);
  return [
    { ...enemigo('llena', 'Luna llena', 'Los que elijas a 30 pies salvan CON o quedan cegados hasta el final de su próximo turno', { salvacion: salva('con', cd), condicion: 'Cegado', duracionFallo: hastaTurno('fin'), pendiente: paga, ...area }), sinAccion: undefined, ...una },
    { id: 'llena-cura', texto: 'Luna llena: curar', lema: 'Uno a 30 pies recupera 3d8 PV', objetivos: 'aliado', dados: '3d8', tipoDados: 'curacion', ...ya },
    { ...enemigo('nueva', 'Luna nueva', 'Los que elijas a 30 pies salvan DES o reciben 3d10 necrótico y su velocidad es 0', { salvacion: salva('des', cd), dados: '3d10', tipoDados: 'dano', etiqueta: 'necrótico', efectoFallo: efecto('Luna nueva', hastaTurno('fin'), [{ objetivo: 'velocidadCero' }]), pendiente: paga, ...area }), sinAccion: undefined, ...una },
    { ...invisible('Penumbra', 'Eres invisible hasta el final de tu próximo turno, o hasta atacar o lanzar', hastaTurno('fin', x.p.id)), id: 'nueva-invisible', texto: 'Luna nueva: invisible', ...ya },
    { id: 'creciente', texto: 'Luna creciente', lema: 'Te teletransportas 60 pies y resistes todo el daño hasta tu próximo turno', objetivos: 'yo', mueve: 60, efecto: creciente, cambio: 'Resiste todo el daño', pendiente: paga, ...una },
    { id: 'creciente-otro', texto: 'Luna creciente: llevar a otro', lema: 'Uno a 5 pies se teletransporta contigo y también resiste todo el daño', objetivos: 'otro', teleporta: 60, efecto: creciente, cambio: 'Resiste todo el daño', ...ya },
  ];
}

export const REGLAS_ELEGIDAS: Regla[] = [
  { nombre: /^cunning strike$/, ed: '2024', usos: SIN_USOS, pon: golpeAstuto },
  { nombre: /^devious strikes$/, ed: '2024', usos: SIN_USOS, pon: golpesTaimados },
  { nombre: /^open hand technique$/, usos: SIN_USOS, pon: manoAbierta },
  { nombre: /^(?:wild surge|unstable backlash)$/, ed: '2014', usos: SIN_USOS, pon: magiaSalvaje },
  { nombre: /^blade flourish$/, ed: '2014', pon: floreos },
  { nombre: /^moon's inspiration$/, ed: '2024', pon: inspiracionLunar },
  { nombre: /^lunar phenomenon$/, ed: '2014', usos: SIN_USOS, pon: fenomenoLunar },
  {
    // «When you hit a creature with your natural weapons while you are raging… succeed on a Wisdom saving throw or suffer one of the following»
    nombre: /^infectious fury$/, ed: '2014',
    pon: (x) => {
      const salvacion = salva('sab', cdCon(x, 'con')), furia = x.p.efectos?.some((ef) => ef.nombre === FURIA) ? {} : { bloqueo: 'Solo en Furia, con tus armas naturales' };
      return [
        enemigo('psiquico', 'Daño psíquico', 'Salva SAB o recibe 2d12 psíquico', { salvacion, dados: '2d12', tipoDados: 'dano', etiqueta: 'psíquico', ...furia }),
        enemigo('forzado', 'Ataque forzado', 'Salva SAB o usa su reacción para atacar a quien tú digas', { salvacion, dados: undefined, efectoFallo: efecto('Furia contagiosa', ESTE_TURNO, [nota('Usa ya su reacción: un ataque cuerpo a cuerpo contra quien elija el bárbaro')]), ...furia }),
      ];
    },
  },
  {
    // «For 10 minutes, the creature can roll a d3 whenever making an attack roll or an ability check»
    nombre: /^bolstering magic$/, ed: '2014',
    pon: () => [
      { id: 'd3', texto: '1d3 a sus tiradas', lema: '1d3 a sus ataques y pruebas durante 10 minutos', objetivos: 'aliado', cambio: '+1d3 a sus ataques y pruebas', dados: undefined, efecto: efecto('Magia que fortalece', tiempo(10 * MINUTO), [{ objetivo: 'ataque', dado: '1d3' }, { objetivo: 'pruebas:todas', dado: '1d3' }]) },
      { id: 'espacio', texto: 'Recuperar un espacio', lema: 'Tira 1d3: recupera un espacio gastado de ese nivel o menos', objetivos: 'aliado', dados: '1d3', tipoDados: 'otra', etiqueta: 'nivel del espacio', pendiente: 'devuélvele el espacio en su ficha; a cada uno, una vez por descanso largo.' },
    ],
  },
  {
    // «Up to a number of allies equal to your Charisma modifier… take a Reaction»
    nombre: /^rallying surge$/, ed: '2024', usos: SIN_USOS,
    pon: ({ hj }) => ({
      ...estado('Oleada de ánimo', `Con Oleada de acción: hasta ${alMenos1(hj().mod.car)} a 30 pies atacan o se mueven con su reacción`, ESTE_TURNO, [nota('Con su reacción: un ataque, o moverse la mitad de su velocidad'), { objetivo: 'noProvoca' }]),
      objetivos: 'otro', varios: alMenos1(hj().mod.car), sinAccion: true, cambio: 'Puede atacar o moverse con su reacción',
    }),
  },
  {
    // «Force the attacker to make a Dexterity saving throw… 2d10 plus your Charisma modifier… half as much»
    nombre: /^elemental rebuke$/, ed: '2024',
    pon: (x) => ['ácido', 'frío', 'fuego', 'relámpago', 'trueno'].map((t) => {
      const dados = conSuma('2d10', x.hj().mod.car);
      return enemigo(norm(t), t[0].toUpperCase() + t.slice(1), `Al partir su golpe a la mitad: salva DES o recibe ${dados} de ${t}, o la mitad`, {
        salvacion: salva('des', cdConjuros(x, 'car'), 'mitad de daño'), dados, tipoDados: 'dano', etiqueta: t, coste: 0,
      });
    }),
  },
  {
    // «When you use the Dreadful Strike effect… you can cause one of the following additional effects»
    nombre: /^stalker's flurry$/, ed: '2024', usos: SIN_USOS,
    pon: (x) => [
      { id: 'otro-golpe', texto: 'Sudden Strike', lema: 'Otro ataque con la misma arma contra otra criatura a 5 pies de la primera', objetivos: 'yo', ataques: 1, dados: undefined, sinAccion: true },
      enemigo('miedo', 'Mass Fear', 'El objetivo y los que tenga a 10 pies salvan SAB o quedan asustados hasta tu próximo turno', { salvacion: salva('sab', cdConjuros(x, 'sab')), varias: true, dados: undefined, condicion: 'Asustado', duracionFallo: hastaTurno('inicio', x.p.id) }),
    ],
  },
  {
    nombre: /^gravity well$/, ed: '2014', usos: SIN_USOS,
    pon: () => enemigo('usar', 'Gravity Well', 'Tras darle con un conjuro o si falla su salvación: lo mueves 5 pies adonde quieras', { marca: true, empuje: { pies: 5, libre: true } }),
  },
  {
    // «Creatures of your choice that you can see within 10 feet of you take lightning or thunder damage… equal to half your sorcerer level»
    nombre: /^heart of the storm$/, ed: '2014', usos: SIN_USOS,
    pon: ({ nivel }) => ['relámpago', 'trueno'].map((t) => ({
      ...golpe(`Al lanzar un conjuro de relámpago o trueno: ${Math.floor(nivel / 2)} de ${t} a los que elijas a 10 pies`, String(Math.floor(nivel / 2)), t, undefined, { varias: true, radio: 10, soloContrarios: true }), id: norm(t), texto: t[0].toUpperCase() + t.slice(1), sinAccion: true,
    })),
  },
  {
    // «You can also end one spell of your choice on that creature», de nivel igual o menor que el espacio de la cura
    nombre: /^spell breaker$/, ed: '2014', usos: SIN_USOS,
    pon: (x) => { const l = conjurosPuestos(x.e); return l.length ? l.map((o) => ({ ...o, sinAccion: true })) : { lema: 'Al curar con un conjuro: acaba con otro que lleve esa criatura', objetivos: 'yo', sinAccion: true, bloqueo: 'No hay ningún conjuro sobre la party' }; },
  },
  {
    // «You can use your Channel Divinity to deal maximum damage, instead of rolling». Sobre un golpe ya tirado sale en su daño (atajosDano.ts)
    nombre: /^destructive wrath$/, ed: '2014',
    pon: () => ({ ...estado(IRA_DESTRUCTORA, 'Antes de lanzar: los dados de relámpago y trueno de tu conjuro cuentan su máximo', ESTE_TURNO, [nota('Solo en una tirada')]), sinAccion: true }),
  },
  {
    // «Deft Strike. When you hit a target with a kensei weapon, you can spend 1 ki point… extra damage equal to your Martial Arts die»
    nombre: /^one with the blade$/, ed: '2014',
    pon: ({ marcial }) => ({ ...golpe(`+1${marcial} a quien acabas de golpear con tu arma de kensei`, `1${marcial}`), sinAccion: true, unaVez: 'turno' }),
  },
  {
    // «You can spend 1 ki point to make the special attack twice as a bonus action»; el rayo es un ataque de su hoja (mecanicasRasgo.ts)
    nombre: /^radiant sun bolt$/, ed: '2014',
    pon: () => ({ lema: 'Tras atacar con el rayo solar: dos rayos más', objetivos: 'yo', ataques: 2, recurso: 'adicional' }),
  },
  {
    // «Whenever a creature fails its saving throw against the effects of this Moonbeam, another creature… regains 2d4 Hit Points»
    nombre: /^blessing of moonlight$/, ed: '2024',
    pon: ({ p }) => {
      const ya = p.efectos?.some((ef: EfectoTemporal) => ef.nombre === LUZ_DE_LUNA);
      const brilla: Parche = { ...estado(LUZ_DE_LUNA, 'Al lanzar Moonbeam: brillas mientras dure', tiempo(MINUTO), [nota('Luz tenue a 5 pies. Cuando alguien falla contra tu Moonbeam, otro a 60 pies recupera 2d4 PV')]), id: 'brillar', texto: 'Brillar', sinAccion: true };
      const cura: Parche = { id: 'curar', texto: 'Curar 2d4', lema: 'Alguien ha fallado contra tu Moonbeam: otro a 60 pies recupera 2d4 PV', objetivos: 'aliado', dados: '2d4', tipoDados: 'curacion', coste: 0, sinAccion: true, ...(ya ? {} : { bloqueo: 'Lanza antes Moonbeam con esta bendición' }) };
      return ya ? [cura, brilla] : [brilla, cura];
    },
  },
];
