// Los rasgos de nivel alto que mejoran a otro o van con él (Telekinetic Thrust con el golpe psiónico, Master of Hexes con la
// maldición del filo, Improved Warding Flare con el destello…). Como su texto no nombra acción ni usos, no salían en la barra y
// no hacían nada. También los que tiran en una tabla (magia salvaje, los cuentos de los espíritus): la tarjeta dice la fila que
// ha salido. Mismas piezas que efectosElegidos.ts y cada regla leída del compendio de su edición. Puro.

import { ABREV_CAR } from './catalogo';
import type { Edicion } from './ediciones';
import type { ContextoRasgo, Parche, Regla } from './efectosRasgo';
import { alMenos1, conSuma, desventaja, efecto, ESTE_TURNO, estado, golpe, hastaTurno, marca, nota, primero, temporales, tiempo, ventaja } from './piezasRasgo';
import { FURIA } from './reglas';
import { norm } from './texto';
import type { Caracteristica, HabilidadPj, Personaje } from './tipos';
import { MINUTO } from './uso';

/** El efecto que deja Hexblade's Curse en el maldito (efectosRasgo.ts). */
export const MALDICION_FILO = 'Maldición del filo';

/** Va con otra cosa que ya se ha pagado: ni acción ni usos. */
const SIN_USOS = () => null;
const tieneRasgo = (p: Pick<Personaje, 'habilidades'>, nombre: RegExp) => !!p.habilidades?.some((h) => !h.conjuro && nombre.test(norm(h.nombre)));
const cdCon = ({ hj, pb }: ContextoRasgo, car: Caracteristica) => 8 + pb + hj().mod[car];
const cdConjuros = (x: ContextoRasgo, car: Caracteristica) => x.hj().conjuros?.cd.total ?? cdCon(x, car);
const salva = (car: Caracteristica, cd: number, exito = 'no le afecta') => ({ car, cd, exito });
const TODAS: Caracteristica[] = ['fue', 'des', 'con', 'int', 'sab', 'car'];

// ── Tablas ──

/** «07-08 | You cast fireball…», «1 | Beloved…», «99-00 | …»: la fila de ese número en la tabla que lleva dentro el texto. */
export function filaDeTabla(texto: string | undefined, valor: number): string | undefined {
  for (const l of (texto ?? '').split('\n')) {
    const m = /^(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?\s*\|\s*(\S.*)$/.exec(l.trim());
    if (!m || m[3].includes(' | ')) continue;
    const n = (s: string) => (s === '00' ? 100 : Number(s));
    if (valor >= n(m[1]) && valor <= n(m[2] ?? m[1])) return m[3];
  }
  return undefined;
}

/** Con esos rasgos, «you can roll the die twice and choose which of the two effects». */
const DOS_VECES = /^(?:controlled chaos|controlled surge|mystical connection)$/;
/** Tira en la tabla: una vez o, si su rasgo lo deja, las dos a la vez. */
export const tiraEnTabla = (p: Pick<Personaje, 'habilidades'>, dado: string): Pick<Parche, 'dados' | 'tipoDados' | 'etiqueta' | 'tabla'> =>
  ({ dados: `${tieneRasgo(p, DOS_VECES) ? 2 : 1}${dado}`, tipoDados: 'otra', etiqueta: 'en la tabla', tabla: true });
const eligeDos = (p: Pick<Personaje, 'habilidades'>) => (tieneRasgo(p, DOS_VECES) ? ': dos veces, y eliges una' : '');

// ── Reglas ──

/** [TCE y 2024] «On a failed save, you can give the target the Prone condition or transport it up to 10 feet horizontally». */
function empujonTelequinetico(x: ContextoRasgo): Parche[] {
  const cd = cdCon(x, 'int'), con = { objetivos: 'enemigo' as const, sinAccion: true, salvacion: salva('fue', cd) };
  return [
    { id: 'derribar', texto: 'Telekinetic Thrust: derribar', lema: 'A quien acabas de dar con el golpe psiónico: salva FUE o cae derribado', ...con, condicion: 'Derribado' },
    { id: 'mover', texto: 'Telekinetic Thrust: mover', lema: 'A quien acabas de dar con el golpe psiónico: salva FUE o lo mueves 10 pies', ...con, empuje: { pies: 10 } },
  ];
}

export const REGLAS_MEJORA: Regla[] = [
  // ── Guerrero ──
  { nombre: /^telekinetic thrust$/, ed: '2024', usos: SIN_USOS, pon: empujonTelequinetico },
  {
    // [TCE] El salto y el empujón van en el mismo rasgo: «a flying speed equal to twice your walking speed until the end of the current turn»
    nombre: /^telekinetic adept$/, ed: '2014',
    pon: (x) => {
      const vuelo = 2 * x.hj().velocidad.caminar.total;
      return [
        ...empujonTelequinetico(x),
        { ...estado('Salto psiónico', `Vuelas a ${vuelo} pies este turno`, ESTE_TURNO, [{ objetivo: 'vel:volar', valor: vuelo, fijar: true }]), id: 'salto', texto: 'Psi-Powered Leap', recurso: 'adicional', pendiente: 'una vez por descanso corto o largo; las demás, gasta un dado psiónico.' },
      ];
    },
  },
  {
    // «Once on each of your turns, immediately after you hit a target within 30 feet of yourself with an attack and deal damage to it with a weapon»
    nombre: /^psionic strike$/, ed: '2024',
    pon: ({ psi, hj }) => ({ ...golpe(`${conSuma(`1${psi}`, hj().mod.int)} de fuerza a quien acabas de herir con un arma`, conSuma(`1${psi}`, hj().mod.int), 'fuerza'), sinAccion: true, unaVez: 'turno' }),
  },
  // «When you use your Indomitable feature and succeed on the saving throw, you can teleport up to 60 feet»
  { nombre: /^indomitable teleport$/, ed: '2024', usos: SIN_USOS, pon: () => ({ lema: 'Al superar la salvación con Indomable: te teletransportas 60 pies', objetivos: 'yo', sinAccion: true }) },
  {
    // «When you use Group Recovery, each chosen ally has Advantage on D20 Tests until the start of your next turn»
    nombre: /^team tactics$/, ed: '2024', usos: SIN_USOS,
    pon: ({ p, hj }) => ({
      lema: 'A los que elijas con Group Recovery: ventaja en todas sus tiradas de d20 hasta tu próximo turno', objetivos: 'aliado', varios: alMenos1(hj().mod.car), sinAccion: true, cambio: 'Ventaja en todas sus tiradas de d20',
      efecto: efecto('Táctica de equipo', hastaTurno('inicio', p.id), [ventaja('ataques', 'ataque'), ventaja('salvaciones', 'salv:todas'), ventaja('pruebas', 'pruebas:todas')], { lanzadorId: p.id }),
    }),
  },
  {
    // «If you move at least 10 feet in a straight line right before attacking a creature and you hit it… You can use this feature only once on each of your turns»
    nombre: /^ferocious charger$/, ed: '2014', usos: SIN_USOS,
    pon: (x) => ({ lema: 'Si te has movido 10 pies en línea recta antes de darle: salva FUE o cae derribado', objetivos: 'enemigo', sinAccion: true, unaVez: 'turno', salvacion: salva('fue', cdCon(x, 'fue')), condicion: 'Derribado' }),
  },
  {
    // «you can forgo the advantage for that roll to make an additional weapon attack against that target, as part of the same action… no more than once per turn»
    nombre: /^rapid strike$/, ed: '2014', usos: SIN_USOS,
    pon: () => ({ lema: 'Renuncias a la ventaja en un ataque: otro ataque contra el mismo, en la misma acción', objetivos: 'yo', ataques: 1, sinAccion: true, unaVez: 'turno', pendiente: 'el ataque al que renuncias, tíralo sin ventaja.' }),
  },
  {
    // «choose one creature within 60 feet of you that is allied with you. That creature can make one… attack with its reaction»; dos desde el 18
    nombre: /^inspiring surge$/, ed: '2014', usos: SIN_USOS,
    pon: ({ nivel }) => ({
      lema: `Al usar Oleada de acción: ${nivel >= 18 ? 'dos aliados' : 'un aliado'} a 60 pies ataca${nivel >= 18 ? 'n' : ''} con su reacción`, objetivos: 'aliado', varios: nivel >= 18 ? 2 : 1, sinAccion: true,
      cambio: 'Puede hacer un ataque con un arma con su reacción', efecto: efecto('Oleada inspiradora', ESTE_TURNO, [nota('Un ataque con un arma, con su reacción')]),
    }),
  },

  // ── Pícaro ──
  {
    // [2014] «When you attack and hit a creature that is surprised»; [2024] «When you hit with your Sneak Attack on the first round of a combat». El doble, en la tirada de daño (atajosDano.ts)
    nombre: /^death strike$/, usos: SIN_USOS,
    pon: (x) => ({
      lema: `${x.ed === '2014' ? 'A quien golpeas sorprendido' : 'Con el Ataque furtivo, en la primera ronda'}: salva CON o el daño del ataque se dobla`, objetivos: 'enemigo', sinAccion: true,
      salvacion: salva('con', cdCon(x, 'des')), pendiente: 'si falla, pulsa «Death Strike ×2» en la tirada de daño, antes de aplicarla.',
    }),
  },

  // ── Monje ──
  {
    // «When you take a Bonus Action other than Step of the Wind, you can also use Step of the Wind immediately after that Bonus Action»
    nombre: /^fleet step$/, ed: '2024', usos: SIN_USOS,
    pon: () => ({ lema: 'Tras otra acción adicional: Correr, como con Paso del viento', objetivos: 'yo', comunes: ['correr'], sinAccion: true, unaVez: 'turno', pendiente: 'con 1 punto de concentración, además te retiras y saltas el doble: gástalo en Monk\'s Focus.' }),
  },
  {
    // «whether the target succeeds or fails on the saving throw, the target has Disadvantage on saving throws against your spells until the start of your next turn»
    nombre: /^focused strike$/, ed: '2024', usos: SIN_USOS,
    pon: ({ p }) => marca('Tras el Golpe aturdidor, falle o no: desventaja en sus salvaciones contra tus conjuros', efecto('Golpe concentrado', hastaTurno('inicio', p.id), [desventaja(`salvaciones contra los conjuros de ${primero(p)}`)], { lanzadorId: p.id }), { sinAccion: true }),
  },
  {
    // «At the end of a long rest, you gain the effect of a sanctuary spell that lasts until the start of your next long rest… 8 + your Wisdom modifier + your proficiency bonus»
    nombre: /^tranquility$/, ed: '2014', usos: SIN_USOS,
    pon: (x) => estado('Tranquility', 'Al acabar un descanso largo: como con Sanctuary, hasta el siguiente', { tipo: 'descanso', descanso: 'largo' }, [
      nota(`Quien quiera atacarte salva SAB CD ${cdCon(x, 'sab')} o cambia de objetivo; acaba si atacas o lanzas un conjuro contra un enemigo`)], { sinAccion: true }),
  },

  // ── Bárbaro ──
  {
    // «the first creature you hit with an attack on your turn… disadvantage on any attack roll that isn't against you, and… that creature has resistance to the damage dealt»
    nombre: /^ancestral protectors$/, ed: '2014', usos: SIN_USOS,
    pon: ({ p }) => marca(`A la primera criatura que golpeas en tu turno: desventaja si ataca a otro, y ese otro resiste el daño`, efecto('Protectores ancestrales', hastaTurno('inicio', p.id), [
      desventaja(`ataques que no vayan contra ${primero(p)}`), nota(`Si golpea a alguien que no sea ${primero(p)}, ese resiste el daño`)], { lanzadorId: p.id }), {
      sinAccion: true, unaVez: 'turno', ...(p.efectos?.some((x) => x.nombre === FURIA) ? {} : { bloqueo: 'Solo en Furia' }),
    }),
  },

  // ── Brujo ──
  {
    // «When the creature cursed by your Hexblade's Curse dies, you can apply the curse to a different creature you can see within 30 feet of you»
    nombre: /^master of hexes$/, ed: '2014', usos: SIN_USOS,
    pon: ({ p, pb }) => marca(`Si muere tu maldito: la maldición pasa a otro a 30 pies (+${pb} de daño y crítico con 19–20)`, efecto(MALDICION_FILO, tiempo(MINUTO), [nota('Pasada con Master of Hexes: dura lo que le quedaba a la primera')], {
      lanzadorId: p.id, contra: { critico: 19, dano: String(pb) },
    }), { sinAccion: true, pendiente: 'al pasarla no recuperas PV por el que ha muerto: réstate los que te haya dado.' }),
  },
  {
    // «When you cast Hex and choose an ability, the target also has Disadvantage on saving throws of the chosen ability for the duration of the spell»
    nombre: /^eldritch hex$/, ed: '2024', usos: SIN_USOS,
    pon: ({ p }) => TODAS.map((car): Parche => ({
      ...marca(`Tu maldito por Hex tiene desventaja en sus salvaciones de ${ABREV_CAR[car]}`, efecto('Maleficio sobrenatural', tiempo(60 * MINUTO), [desventaja(`salvaciones de ${ABREV_CAR[car]}`, `salv:${car}`), nota('Acaba con Hex')], { lanzadorId: p.id })),
      id: car, texto: ABREV_CAR[car], sinAccion: true, ...(p.efectos?.some((x) => norm(x.nombre) === 'hex') ? {} : { bloqueo: 'Lanza antes Hex' }),
    })),
  },

  // ── Clérigo ──
  {
    // «whenever you use Warding Flare, you can give the target of the triggering attack a number of Temporary Hit Points equal to 2d6 plus your Wisdom modifier»
    nombre: /^improved warding flare$/, ed: '2024', usos: SIN_USOS,
    pon: ({ hj }) => { const f = conSuma('2d6', hj().mod.sab); return { ...temporales(f), lema: `Al usar el Destello protector: ${f} PV temporales a quien atacaban`, objetivos: 'otro', tambienYo: false, sinAccion: true }; },
  },
  {
    // «you can curse that creature until the start of your next turn. The next time one of your allies hits the cursed creature with an attack, the target also takes 2d8 psychic damage»
    nombre: /^order's wrath$/, ed: '2014', usos: SIN_USOS,
    pon: ({ p }) => [
      marca('A quien has dado con tu Golpe divino: el próximo golpe de un aliado le hace 2d8 psíquico más', efecto('Ira del orden', hastaTurno('inicio', p.id), [nota('El próximo ataque de un aliado que le dé: 2d8 psíquico más, y la maldición acaba')], { lanzadorId: p.id }), { id: 'maldecir', texto: 'Maldecir', sinAccion: true, unaVez: 'turno' }),
      { ...golpe('Un aliado acaba de dar a tu maldito: 2d8 psíquico', '2d8', 'psíquico'), id: 'danar', texto: 'Dañar', sinAccion: true, pendiente: 'la maldición acaba: quítasela.' },
    ],
  },
  {
    // «when you deal lightning damage to a Large or smaller creature, you can also push it up to 10 feet away from you»
    nombre: /^thunderbolt strike$/, ed: '2014', usos: SIN_USOS,
    pon: () => ({ lema: 'A quien acabas de dañar con relámpago, si es Grande o menor: lo empujas 10 pies', objetivos: 'enemigo', marca: true, sinAccion: true, empuje: { pies: 10 } }),
  },
  {
    // «that ally can use their reaction immediately after the spell to make one weapon attack against a creature of your choice»
    nombre: /^voice of authority$/, ed: '2014', usos: SIN_USOS,
    pon: () => ({ lema: 'Tras lanzarle un conjuro con espacio a un aliado: ataca con su reacción a quien elijas', objetivos: 'aliado', sinAccion: true, cambio: 'Puede hacer un ataque con un arma con su reacción', efecto: efecto('Voz de autoridad', ESTE_TURNO, [nota('Un ataque con un arma, con su reacción, contra quien diga el clérigo')]) }),
  },

  // ── Quien quiere atacarle salva antes ──
  {
    // «When a beast or plant creature attacks you, that creature must make a Wisdom saving throw against your druid spell save DC»
    nombre: /^nature's sanctuary$/, ed: '2014', usos: SIN_USOS,
    pon: (x) => ({
      lema: 'La bestia o planta que te ataca salva SAB o tiene que ir a por otro', objetivos: 'enemigo', sinAccion: true, salvacion: salva('sab', cdConjuros(x, 'sab'), 'no vuelve a afectarle en 24 horas'),
      pendiente: 'si falla, cambia de objetivo o el ataque falla.',
    }),
  },
  {
    // «If an undead targets you directly with an attack or a harmful spell, that creature must make a Wisdom saving throw against your spell save DC»
    nombre: /^among the dead$/, ed: '2014', usos: SIN_USOS,
    pon: (x) => ({
      lema: 'El muerto viviente que va a por ti salva SAB o tiene que ir a por otro', objetivos: 'enemigo', sinAccion: true, salvacion: salva('sab', cdConjuros(x, 'car'), 'no vuelve a afectarle en 24 horas'), soloTipos: ['muerto viviente'],
      pendiente: 'si falla, cambia de objetivo o pierde el ataque o el conjuro.',
    }),
  },

  // ── Bardo ──
  {
    // «When you expend a use of your Bardic Inspiration as part of an action, a Bonus Action, or a Reaction, you can make one Unarmed Strike»
    nombre: /^agile strikes$/, ed: '2024', usos: SIN_USOS,
    pon: () => ({ lema: 'Al gastar una Inspiración bárdica: un golpe sin armas gratis', objetivos: 'yo', ataques: 1, sinAccion: true, pendiente: 'el ataque de más es sin armas.' }),
  },
  {
    // «expend one use of your Bardic Inspiration and roll on the Spirit Tales table using your Bardic Inspiration die»
    nombre: /^tales from beyond$/, ed: '2014',
    pon: ({ p, inspiracion }) => ({ ...tiraEnTabla(p, inspiracion), lema: `Tira 1${inspiracion} en la tabla de cuentos${eligeDos(p)}`, objetivos: 'yo', pendiente: 'guárdalo hasta que lo cuentes: con tu acción, a alguien a 30 pies.' }),
  },
  {
    // «When you take a Bonus Action to give a creature a Bardic Inspiration die… roll the Bardic Inspiration die»; «Controlled Channeling. As a Bonus Action, you can expend a use»
    nombre: /^spirits from beyond$/, ed: '2024',
    pon: ({ p, inspiracion }) => [
      { ...tiraEnTabla(p, inspiracion), id: 'azar', texto: 'Al azar', lema: `Al dar Inspiración bárdica: tira 1${inspiracion} en la tabla de espíritus${eligeDos(p)}`, objetivos: 'yo', coste: 0, sinAccion: true, pendiente: 'guárdalo hasta que lo desates: con tu acción, a alguien a 30 pies.' },
      { id: 'elegido', texto: 'Elegir el espíritu', lema: `Eliges uno de la tabla, hasta el ${inspiracion.slice(1)}`, objetivos: 'yo', dados: undefined, coste: 1, pendiente: 'guárdalo hasta que lo desates: con tu acción, a alguien a 30 pies.' },
    ],
  },

  // ── Hechicero ──
  {
    // [2014] «the DM can have you roll a d20. If you roll a 1»; [2024] «Once per turn, you can roll 1d20 immediately after you cast a Sorcerer spell with a spell slot. If you roll a 20»
    nombre: /^wild magic surge$/, usos: SIN_USOS,
    pon: ({ p, ed }) => [
      { id: 'd20', texto: 'Tirar el d20', lema: `Tras lanzar con un espacio: con un ${ed === '2014' ? 1 : 20}, hay oleada`, objetivos: 'yo', dados: '1d20', tipoDados: 'otra', etiqueta: `oleada con un ${ed === '2014' ? 1 : 20}`, descripcion: undefined, sinAccion: true, ...(ed === '2024' ? { unaVez: 'turno' as const } : {}) },
      { ...tiraEnTabla(p, 'd100'), id: 'tabla', texto: 'Tirar en la tabla', lema: `Hay oleada: 1d100 en la tabla${eligeDos(p)}`, objetivos: 'yo', sinAccion: true },
    ],
  },

  // ── Mago ──
  {
    // «teleport up to 30 feet… Alternatively, you can choose a space within range that is occupied by a Small or Medium creature… swapping places»; 60 pies con Distant Transposition
    nombre: /^benign transposition$/,
    pon: ({ p, texto }) => {
      const pies = tieneRasgo(p, /^distant transposition$/) ? 60 : 30;
      return [
        { id: 'saltar', texto: 'Teletransportarte', lema: `Te teletransportas hasta ${pies} pies`, objetivos: 'yo', descripcion: texto.split('\n').slice(1).join('\n').replace(/up to 30 feet/, `up to ${pies} feet`) },
        { id: 'cambiar', texto: 'Cambiarte por otro', lema: `Cambias de sitio con alguien Mediano o menor a ${pies} pies que quiera`, objetivos: 'aliado', descripcion: undefined, cambiaSitio: { hasta: pies } },
      ];
    },
  },
];

// ── Un objetivo más ──

/**
 * Los conjuros de un solo objetivo que un rasgo deja lanzar contra dos: Reaper, Improved Reaper, Split Enchantment (2014) y
 * Moon Fire. Los pies que tiene que haber entre los dos no se comprueban.
 */
export function objetivosDeRasgo(p: Pick<Personaje, 'habilidades'>, ed: Edicion, h: Pick<HabilidadPj, 'nombre' | 'conjuro'>, maximo: number): number {
  const c = h.conjuro;
  if (!c || c.equipo || maximo !== 1 || ed !== '2014' || c.objetivos?.tipo === 'yo') return 0;
  const escuela = norm(c.escuela ?? ''), con = (re: RegExp) => tieneRasgo(p, re);
  const dos = (escuela === 'nigromancia' && ((c.nivel === 0 && con(/^reaper$/)) || (c.nivel >= 1 && c.nivel <= 5 && con(/^improved reaper$/))))
    || (escuela === 'encantamiento' && c.nivel >= 1 && con(/^split enchantment$/))
    || (norm(h.nombre) === 'sacred flame' && con(/^moon fire$/));
  return dos ? 1 : 0;
}
