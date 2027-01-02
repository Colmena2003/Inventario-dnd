// Lo que un conjuro ya lanzado deja hacer en los turnos siguientes (Llamar al relámpago: otro rayo; Mano de Bigby: el
// puño, agarrar, empujar; las Investiduras: su cono o su línea). Mientras dura, cada cosa es un botón de la barra con su
// coste, sin gastar espacio y con los dados del nivel al que se lanzó. Leído de src/data/compendio/hechizos.json.
//
// Cada acción es un conjuro innato ya montado que viaja en el efecto de quien la usa (EfectoTemporal.acciones): se lanza
// por el camino de siempre (lanzamiento.ts) y se va con el efecto.

import { formulaLanzada } from './conjuros';
import type { Edicion } from './ediciones';
import type { Alcance } from './alcances';
import type { DatosConjuro, HabilidadPj, ObjetivosConjuro, Personaje, SalvacionHab, TiradaHab } from './tipos';

const dano = (formula: string, etiqueta?: string, mas: Partial<TiradaHab> = {}): TiradaHab => ({ tipo: 'dano', formula, ...(etiqueta ? { etiqueta } : {}), ...mas });
const ATAQUE: TiradaHab = { tipo: 'ataque', formula: '1d20', bonoConjuros: true };
const salva = (car: SalvacionHab['car'], exito = 'mitad de daño'): SalvacionHab => ({ car, cdConjuros: true, exito });
const A = 'Acción', BA = 'Acción adicional';
const ENEMIGO: ObjetivosConjuro = { tipo: 'enemigo', base: 1 };
const ZONA: ObjetivosConjuro = { tipo: 'punto', base: 1 };
const a = (pies: number): Alcance => ({ tipo: 'distancia', pies });
const TOQUE: Alcance = { tipo: 'toque' };
const desde = (forma: 'cono' | 'cubo' | 'radio', pies: number): Alcance => ({ tipo: 'personal', area: { forma, pies } });
const ENERGIAS = ['ácido', 'frío', 'fuego', 'relámpago', 'trueno'];
const linea = (pies: number, ancho: number): Alcance => ({ tipo: 'personal', area: { forma: 'linea', pies, ancho } });

interface Accion {
  /** Lo que dice el botón, tras el nombre del conjuro. */
  nombre: string;
  coste: string;
  texto: string;
  /** Con qué se tira; sin nada, lo del conjuro. */
  tiradas?: TiradaHab[];
  /** Lo que sube por nivel, si no es lo del conjuro (`null`: no sube). */
  porNivel?: string | null;
  salvacion?: SalvacionHab | null;
  objetivos?: ObjetivosConjuro;
  alcance?: Alcance;
  /** Solo si se lanzó con esa forma (modosConjuro.ts): el efecto del glifo de Symbol. */
  modo?: string;
  /** Cuántas veces en total. */
  usos?: (nivel: number) => number;
  /** Qué deja al fallar o al impactar: el nombre de su regla (efectosConjuro.ts), si no es la del conjuro. */
  regla?: string;
  conjuro?: Partial<DatosConjuro>;
  /** El conjuro sigue aunque se gasten sus usos. */
  sigue?: true;
  /** Con él se acaba el conjuro, aunque le queden otros botones. */
  acaba?: true;
  /** Pasa la marca del conjuro de quien la lleva a otro (Hunter's Mark, Hex): lanzamiento.ts. */
  mueve?: true;
}
interface Acciones {
  /** Las lleva el objetivo, no quien lo lanza (Aliento de dragón). */
  enObjetivo?: true;
  acciones: Accion[];
}

const igual = (nombre: string, coste: string, texto: string, mas: Partial<Accion> = {}): Acciones => ({ acciones: [{ nombre, coste, texto, ...mas }] });
type Entrada = Acciones | { 2014?: Acciones; 2024?: Acciones };

const bigby = (puno: string, aplasta: string, ed: Edicion): Acciones => ({
  acciones: [
    { nombre: 'Puño', coste: BA, texto: 'La mano se mueve hasta 60 pies y golpea', tiradas: [ATAQUE, dano(puno, 'fuerza')] },
    {
      nombre: 'Agarrar', coste: BA, texto: ed === '2014' ? 'La mano agarra a una criatura Enorme o menor (en el manual, Fuerza 26 contra Atletismo o Acrobacias: aquí, salvación)' : 'La mano agarra a una criatura Enorme o menor',
      tiradas: [], salvacion: salva(ed === '2014' ? 'fue' : 'des', 'no le agarra'), regla: 'agarre de bigby',
    },
    { nombre: 'Aplastar', coste: BA, texto: 'A quien tiene agarrado la mano', tiradas: [dano(aplasta, 'contundente', { modConjuros: true })], porNivel: '2d6', salvacion: null },
    { nombre: 'Empujar', coste: BA, texto: 'La mano empuja 5 pies más 5 por tu modificador', tiradas: [], salvacion: salva('fue', 'no le empuja'), regla: 'empujon de bigby' },
  ],
});
const investidura = (x: Omit<Accion, 'coste'>): Acciones => ({ acciones: [{ ...x, coste: A }] });

const contraElMal = (ed: Edicion): Acciones => ({
  acciones: [
    { nombre: 'Romper hechizo', coste: A, texto: 'Tocas a alguien hechizado o asustado por uno de ellos: se libra, y el conjuro acaba', tiradas: [], salvacion: null, objetivos: { tipo: 'aliado', base: 1 }, alcance: TOQUE, usos: () => 1, acaba: true, regla: '', conjuro: { tipo: 'utilidad', quita: { condiciones: ['hechizado', 'asustado'] } } },
    {
      nombre: 'Desterrar', coste: A, texto: 'A un celestial, elemental, feérico, infernal o muerto viviente a tu alcance: salva o vuelve a su plano, y el conjuro acaba',
      tiradas: ed === '2014' ? [ATAQUE] : [], salvacion: ed === '2014' ? null : salva('car', 'se queda'), objetivos: ENEMIGO, alcance: TOQUE, usos: () => 1, acaba: true, regla: ed === '2014' ? 'expulsión tras el golpe' : 'expulsión',
    },
  ],
});
/** El glifo ya puesto: al activarse afecta a la esfera de 60 pies, y a quien entre o acabe allí su turno (Symbol). */
const glifo = (modo: string, car: SalvacionHab['car'], tiradas: TiradaHab[] = []): Accion => ({
  nombre: modo, modo, coste: '', texto: 'El glifo se activa: a todos los de la esfera de 60 pies, y luego a quien entre o acabe allí su turno (brilla 10 minutos)',
  tiradas, salvacion: salva(car, tiradas.length ? 'mitad de daño' : 'no le afecta'), objetivos: ZONA, alcance: { tipo: 'distancia', pies: 1000, area: { forma: 'esfera', pies: 60 } }, regla: `glifo: ${modo}`,
});
const aura = (modo: string, pies: number): Accion => ({ nombre: modo, modo, coste: '', texto: `A una criatura del tipo elegido que se acerque a ${pies} pies del objetivo`, tiradas: [], salvacion: salva('sab', 'inmune 1 minuto'), objetivos: ENEMIGO, alcance: a(1000), regla: `aura: ${modo}` });
const MARCA: Partial<Accion> = { tiradas: [], porNivel: null, salvacion: null, objetivos: ENEMIGO, alcance: a(90), regla: '', mueve: true };
const BAYA: Partial<Accion> = { tiradas: [], porNivel: null, salvacion: null, objetivos: { tipo: 'aliado', base: 1 }, alcance: TOQUE, usos: () => 10, regla: '', conjuro: { tipo: 'curacion', curaFija: { base: 1 } } };

const TABLA: Record<string, Entrada> = {
  'banishing smite': {
    2014: igual('Desterrar', '', 'Si el golpe le ha dejado con 50 PV o menos', { tiradas: [], salvacion: null, regla: 'destierro del castigo', objetivos: ENEMIGO }),
    2024: igual('Desterrar', '', 'Si el golpe le ha dejado con 50 PV o menos, salva o desaparece', { tiradas: [], salvacion: salva('car', 'no le afecta'), regla: 'destierro del castigo', objetivos: ENEMIGO }),
  },
  'hail of thorns': igual('Espinas', '', 'Al impactar a distancia: quien reciba el golpe y los que estén a 5 pies', { tiradas: [dano('1d10', 'perforante')], salvacion: salva('des'), objetivos: ZONA, alcance: { tipo: 'distancia', pies: 600, area: { forma: 'esfera', pies: 5 } }, usos: () => 1 }),
  'lightning arrow': {
    acciones: [
      { nombre: 'Relámpago', coste: '', texto: 'A quien apuntaste, en lugar del daño del arma; la mitad si el ataque falló', tiradas: [dano('4d8', 'relámpago')], salvacion: null, objetivos: ENEMIGO, alcance: a(600), usos: () => 1 },
      { nombre: 'Estallido', coste: '', texto: 'Los que estén a 10 pies de él', tiradas: [dano('2d8', 'relámpago')], salvacion: salva('des'), objetivos: ZONA, alcance: { tipo: 'distancia', pies: 600, area: { forma: 'esfera', pies: 10 } }, usos: () => 1 },
    ],
  },
  'zephyr strike': igual('Golpe del céfiro', '', 'Una vez: ventaja en un ataque con arma, 1d8 de fuerza si da y 30 pies más este turno', {
    tiradas: [], salvacion: null, objetivos: { tipo: 'yo', base: 1 }, regla: '', usos: () => 1, sigue: true,
    conjuro: { tipo: 'mejora', efecto: {
      nombre: 'Golpe del céfiro', duracion: { tipo: 'turno', momento: 'fin', enTurno: -1 }, golpe: { unAtaque: true },
      modificadores: [{ objetivo: 'ventaja', texto: 'su siguiente ataque con arma', aplicaA: ['ataque:cac', 'ataque:dist'] }, { objetivo: 'danoExtra', texto: '1d8 fuerza' }, { objetivo: 'velocidad', valor: 30 }],
    } },
  }),
  "alustriel's mooncloak": igual('Respiro', A, 'Tú o un aliado de la zona recupera 4d10 más tu modificador, y el conjuro acaba', { salvacion: null, objetivos: { tipo: 'aliado', base: 1 }, alcance: a(20), usos: () => 1 }),
  "ashardalon's stride": igual('Rastro de fuego', '', 'A quien pases a 5 pies: una vez por turno cada uno', { tiradas: [dano('1d6', 'fuego')], porNivel: '1d6', salvacion: null, objetivos: ENEMIGO, alcance: a(60) }),
  'conjure animals': { 2024: igual('Embestir', '', 'La manada se mueve a 10 pies de alguien: salva (una vez por turno cada uno)', { tiradas: [dano('3d10', 'cortante')], porNivel: '1d10', salvacion: salva('des', 'no le afecta'), objetivos: ENEMIGO, alcance: a(90) }) },
  "elminster's effulgent spheres": {
    acciones: [
      { nombre: 'Lanzar una esfera', coste: BA, texto: 'Ataque de conjuro a 120 pies; elige el tipo de daño', tiradas: [ATAQUE, dano('3d6', '{elegido}')], porNivel: null, salvacion: null, objetivos: ENEMIGO, alcance: a(120), usos: (n) => 6 + Math.max(0, n - 6), conjuro: { elige: { titulo: 'Tipo de daño', opciones: ENERGIAS } } },
      { nombre: 'Absorber', coste: 'Reacción', texto: 'Gasta una esfera: resistencia al tipo de daño que recibes hasta tu siguiente turno', tiradas: [], salvacion: null, objetivos: { tipo: 'yo', base: 1 }, regla: '', usos: (n) => 6 + Math.max(0, n - 6), conjuro: {
        tipo: 'mejora', elige: { titulo: 'Tipo de daño', opciones: ENERGIAS }, efecto: { nombre: 'Absorb Energy', duracion: { tipo: 'turno', momento: 'inicio' }, modificadores: [{ objetivo: 'resistencia', texto: '{elegido}' }] },
      } },
    ],
  },
  goodberry: {
    2014: igual('Comer una baya', A, 'Quien la come recupera 1 PV', BAYA), 2024: igual('Comer una baya', BA, 'Quien la come recupera 1 PV', BAYA),
  },
  'healing spirit': igual('Curar', '', 'A quien entre o empiece su turno en la casilla del espíritu', { tiradas: [{ tipo: 'curacion', formula: '1d6' }], porNivel: '1d6', salvacion: null, objetivos: { tipo: 'aliado', base: 1 }, alcance: a(120) }),
  'primordial ward': igual('Inmunidad', 'Reacción', 'Inmune a ese tipo de daño hasta el final de tu siguiente turno; las resistencias acaban', {
    tiradas: [], salvacion: null, objetivos: { tipo: 'yo', base: 1 }, regla: '', usos: () => 1,
    conjuro: { tipo: 'mejora', elige: { titulo: 'Tipo de daño', opciones: ENERGIAS }, efecto: { nombre: 'Primordial Ward', duracion: { tipo: 'turno', momento: 'fin' }, modificadores: [{ objetivo: 'inmunidad', texto: '{elegido}' }] } },
  }),
  'phantasmal force': {
    2014: igual('Dañar', '', 'Una vez en cada turno tuyo, si la ilusión puede hacer daño y está a 5 pies de ella', { tiradas: [dano('1d6', 'psíquico')], salvacion: null, objetivos: ENEMIGO, alcance: a(600), regla: '' }),
    2024: igual('Dañar', '', 'Una vez en cada turno tuyo, si la ilusión puede hacer daño y está a 5 pies de ella', { tiradas: [dano('2d8', 'psíquico')], salvacion: null, objetivos: ENEMIGO, alcance: a(600), regla: '' }),
  },
  'soul cage': igual('Robar vida', BA, 'Gasta el alma: recuperas 2d8 PV', { tiradas: [{ tipo: 'curacion', formula: '2d8' }], porNivel: null, salvacion: null, objetivos: { tipo: 'yo', base: 1 }, usos: () => 6 }),
  'spirit lantern': {
    acciones: [
      { nombre: 'Drenar vida', coste: BA, texto: 'Gasta un fragmento: a una criatura a 60 pies', tiradas: [dano('4d8', 'necrótico', { modConjuros: true })], salvacion: salva('con'), objetivos: ENEMIGO, alcance: a(60) },
      { nombre: 'Reparar muerto viviente', coste: BA, texto: 'Gasta un fragmento: un muerto viviente a 60 pies recupera 4d8 más tu modificador', tiradas: [{ tipo: 'curacion', formula: '4d8', modConjuros: true }], salvacion: null, objetivos: { tipo: 'aliado', base: 1 }, alcance: a(60) },
    ],
  },
  "syluné's viper": igual('Mordisco', A, 'Ataque de conjuro a 50 pies: envenenado e incapacitado hasta tu siguiente turno', { tiradas: [ATAQUE, dano('1d6', 'fuerza')], porNivel: '1d6', salvacion: null, objetivos: ENEMIGO, alcance: a(50), regla: 'mordisco de la víbora' }),
  // [5e] «At the start of each of your turns, the hound attempts to bite one creature within 5 feet of it»: ataque con tu bono de
  // conjuros y 4d8 perforante; en 2024, salvación de DES o 4d8 de fuerza
  "mordenkainen's faithful hound": {
    2014: igual('Morder', '', 'Al empezar cada turno tuyo: a un enemigo a 5 pies del perro', { tiradas: [ATAQUE, dano('4d8', 'perforante')], salvacion: null, objetivos: ENEMIGO, alcance: a(105), regla: '' }),
    2024: igual('Morder', '', 'Al empezar cada turno tuyo: un enemigo a 5 pies del perro salva o recibe el mordisco', { tiradas: [dano('4d8', 'fuerza')], salvacion: salva('des', 'no le muerde'), objetivos: ENEMIGO, alcance: a(305), regla: '' }),
  },
  // «You can end the spell early by using either of the following special functions»
  'dispel evil and good': { 2014: contraElMal('2014'), 2024: contraElMal('2024') },
  'fount of moonlight': igual('Cegar', 'Reacción', 'A quien te acaba de dañar, a 60 pies: salva o queda cegado hasta el final de tu siguiente turno', { tiradas: [], salvacion: salva('con', 'no le ciega'), objetivos: ENEMIGO, alcance: a(60), regla: 'ceguera de luna' }),
  'holy aura': {
    2014: igual('Deslumbrar', '', 'Al infernal o muerto viviente que golpee cuerpo a cuerpo a alguien del aura', { tiradas: [], salvacion: salva('con', 'no le ciega'), objetivos: ENEMIGO, alcance: a(40), regla: 'destello del aura' }),
    2024: igual('Deslumbrar', '', 'Al infernal o muerto viviente que golpee cuerpo a cuerpo a alguien del aura', { tiradas: [], salvacion: salva('con', 'no le ciega'), objetivos: ENEMIGO, alcance: a(40), regla: 'destello breve del aura' }),
  },
  'control water': igual('Remolino', '', 'Si has hecho un remolino: a quien entre en él o le toque el turno dentro', { tiradas: [dano('2d8', 'contundente')], salvacion: salva('fue'), objetivos: ZONA, alcance: { tipo: 'distancia', pies: 300, area: { forma: 'esfera', pies: 25 } }, regla: '' }),
  'far step': igual('Saltar', BA, 'You teleport up to 60 feet to an unoccupied space you can see.', { tiradas: [], salvacion: null, objetivos: { tipo: 'yo', base: 1 } }),
  'aura of vitality': igual('Curar', BA, 'Una criatura del aura recupera 2d6 PV'),
  "bigby's hand": { 2014: bigby('4d8', '2d6', '2014'), 2024: bigby('5d8', '4d6', '2024') },
  'blade of disaster': igual('Atacar', BA, 'Mueve la hoja y ataca dos veces', { conjuro: { ataques: { base: 2 } } }),
  'call lightning': igual('Otro rayo', A, 'Otro rayo en el mismo punto o en otro bajo la nube', { alcance: { tipo: 'distancia', pies: 120, area: { forma: 'esfera', pies: 5 } } }),
  'conjure constructs': {
    2024: {
      acciones: [
        { nombre: 'Fuerza', coste: A, texto: 'A una criatura a 5 pies de los espíritus' },
        { nombre: 'Protección', coste: A, texto: '1d6 más tu modificador en PV temporales', tiradas: [], salvacion: null, objetivos: { tipo: 'aliado', base: 1 }, conjuro: { tipo: 'mejora', efecto: { nombre: 'Orderly Ward', duracion: { tipo: 'indefinida' }, modificadores: [], pvTemporales: { formula: '1d6', modConjuros: true } } } },
      ],
    },
  },
  'conjure fey': { 2024: igual('Atacar', BA, 'El espíritu se teletransporta 30 pies y ataca') },
  'crown of stars': igual('Lanzar una estrella', BA, 'Una de las estrellas, a 120 pies', { tiradas: [ATAQUE, dano('4d12', 'radiante')], salvacion: null, objetivos: ENEMIGO, alcance: a(120), usos: (n) => 7 + 2 * Math.max(0, n - 7) }),
  'draconic transformation': igual('Aliento', BA, 'Cono de 60 pies', { tiradas: [dano('6d8', 'fuerza')], salvacion: salva('des'), objetivos: ZONA, alcance: desde('cono', 60) }),
  "dragon's breath": {
    enObjetivo: true, acciones: [{ nombre: 'Aliento', coste: A, texto: 'Cono de 15 pies', tiradas: [dano('3d6', '{elegido}')], salvacion: salva('des'), objetivos: ZONA, alcance: desde('cono', 15) }],
  },
  enervation: {
    2014: igual('Drenar', A, 'Daño al mismo objetivo, sin salvación; recuperas la mitad', { tiradas: [dano('4d8', 'necrótico')], salvacion: null }),
    2024: igual('Drenar', BA, 'Daño al mismo objetivo, sin salvación; recuperas la mitad', { tiradas: [dano('2d8', 'necrótico')], porNivel: null, salvacion: null }),
  },
  eyebite: igual('Otro objetivo', A, 'Elige otra criatura (no a quien ya la haya superado)'),
  'flame blade': {
    2014: igual('Atacar', A, 'Ataque cuerpo a cuerpo con la hoja', { tiradas: [ATAQUE, dano('3d6', 'fuego')], objetivos: ENEMIGO, alcance: TOQUE }),
    2024: igual('Atacar', A, 'Ataque cuerpo a cuerpo con la hoja', { tiradas: [ATAQUE, dano('3d6', 'fuego', { modConjuros: true })], objetivos: ENEMIGO, alcance: TOQUE }),
  },
  'flaming sphere': igual('Embestir', BA, 'Mueve la esfera 30 pies; si choca, salva quien reciba el golpe', { objetivos: ENEMIGO, alcance: a(60) }),
  'grasping vine': igual('Otra vez', BA, 'La enredadera vuelve a lanzarse'),
  // [5e] «If the target drops to 0 hit points before this spell ends, you can use a bonus action on a subsequent turn of yours
  // to mark a new creature» (2014); «you can take a Bonus Action to move the mark to a new creature you can see within range»
  // (2024). Hex: igual, «to curse a new creature»
  "hunter's mark": igual('Mover la marca', BA, 'Si el marcado ha caído a 0 PV: la marca pasa a otra criatura que veas a 90 pies', MARCA),
  hex: igual('Maldecir a otro', BA, 'Si el maldito ha caído a 0 PV: la maldición pasa a otra criatura que veas a 90 pies', MARCA),
  'heat metal': igual('Quemar otra vez', BA, 'El mismo daño al que toca el objeto'),
  'holy star of mystra': igual('Otro rayo', BA, 'A una criatura a 120 pies', { alcance: a(120) }),
  'holy weapon': igual('Estallar', BA, 'Acaba el conjuro: cada criatura que elijas a 30 pies salva', { tiradas: [dano('4d8', 'radiante')], salvacion: salva('con'), objetivos: ZONA, alcance: desde('radio', 30), usos: () => 1, regla: 'estallido de arma sagrada' }),
  'illusory dragon': igual('Aliento', BA, 'Mueve el dragón 60 pies y exhala en un cono de 60'),
  'investiture of flame': investidura({ nombre: 'Línea de fuego', texto: 'Línea de 15 pies por 5', tiradas: [dano('4d8', 'fuego')], salvacion: salva('des'), objetivos: ZONA, alcance: linea(15, 5) }),
  'investiture of ice': investidura({ nombre: 'Cono de frío', texto: 'Cono de 15 pies; quien falla, a media velocidad', tiradas: [dano('4d6', 'frío')], salvacion: salva('con'), objetivos: ZONA, alcance: desde('cono', 15), regla: 'cono de hielo' }),
  'investiture of stone': investidura({ nombre: 'Temblor', texto: 'A 15 pies de ti: quien falla cae derribado', tiradas: [], salvacion: salva('des', 'no le afecta'), objetivos: ZONA, alcance: desde('radio', 15), regla: 'temblor de piedra' }),
  'investiture of wind': investidura({ nombre: 'Remolino', texto: 'Cubo de 15 pies a 60; empuja 10 pies a los Grandes o menores que fallen', tiradas: [dano('2d10', 'contundente')], salvacion: salva('con'), objetivos: ZONA, alcance: { tipo: 'distancia', pies: 60, area: { forma: 'cubo', pies: 15 } }, regla: 'remolino de viento' }),
  'lightning ring': { 2024: igual('Línea de relámpagos', A, 'Línea de 60 pies por 5', { tiradas: [dano('6d6', 'relámpago')], salvacion: salva('des'), objetivos: ZONA, alcance: linea(60, 5), regla: '' }) },
  "maximilian's earthen grasp": {
    acciones: [
      { nombre: 'Aplastar', coste: A, texto: 'A quien tiene agarrado: 2d6 (la mitad si la supera)', regla: '' },
      { nombre: 'Otro objetivo', coste: A, texto: 'La mano va a por otra criatura' },
    ],
  },
  "melf's minute meteors": igual('Lanzar un meteoro', BA, 'Estalla a 5 pies de donde caiga; puedes lanzar dos por turno', { alcance: { tipo: 'distancia', pies: 120, area: { forma: 'esfera', pies: 5 } }, usos: (n) => 5 + 2 * Math.max(0, n - 3) }),
  "mordenkainen's sword": igual('Atacar', BA, 'Mueve la espada y vuelve a atacar'),
  'produce flame': { 2024: igual('Lanzar fuego', A, 'A 60 pies', { tiradas: [ATAQUE, dano('1d8', 'fuego')], objetivos: ENEMIGO, alcance: a(60) }) },
  'spiritual weapon': {
    2014: igual('Atacar', BA, 'Mueve el arma 20 pies y vuelve a atacar'),
    2024: igual('Atacar', BA, 'Mueve el arma 20 pies y vuelve a atacar'),
  },
  'storm sphere': igual('Rayo', BA, 'A 60 pies del centro; con ventaja si está dentro de la esfera', { tiradas: [ATAQUE, dano('4d6', 'relámpago')], salvacion: null, objetivos: ENEMIGO, alcance: a(150), regla: '' }),
  sunbeam: igual('Otro rayo', A, 'Otra línea de 60 pies'),
  telekinesis: igual('Mover', A, 'A la misma criatura o a otra'),
  transfix: igual('Otro objetivo', A, 'Elige otra criatura (no a quien ya la haya superado)'),
  'vampiric touch': igual('Otra vez', A, 'Ataque cuerpo a cuerpo; recuperas la mitad del daño', { alcance: TOQUE }),
  'wall of light': igual('Rayo del muro', A, 'A 60 pies del muro, que pierde 10 pies de largo', { tiradas: [ATAQUE, dano('4d8', 'radiante')], salvacion: null, objetivos: ENEMIGO, alcance: a(120), regla: '' }),
  'waves of exhaustion': igual('Otra ola', A, 'Cono de 60 pies'),
  'witch bolt': {
    2014: igual('Mantener el arco', A, '1d12 al mismo objetivo, sin tirar ataque; acaba si haces otra cosa con tu acción', { tiradas: [dano('1d12', 'relámpago')], porNivel: null }),
    2024: igual('Mantener el arco', BA, '1d12 al mismo objetivo, sin tirar ataque', { tiradas: [dano('1d12', 'relámpago')], porNivel: null }),
  },
  // «choose one of the options below for its effect»: se elige al inscribirlo y se usa cuando alguien lo activa
  symbol: {
    2014: { acciones: [glifo('Muerte', 'con', [dano('10d10', 'necrótico')]), glifo('Discordia', 'con'), glifo('Miedo', 'sab'), glifo('Desesperanza', 'car'), glifo('Locura', 'int'), glifo('Dolor', 'con'), glifo('Sueño', 'sab'), glifo('Aturdimiento', 'sab')] },
    2024: { acciones: [glifo('Muerte', 'con', [dano('10d10', 'necrótico')]), glifo('Discordia', 'sab'), glifo('Miedo', 'sab'), glifo('Dolor', 'con'), glifo('Sueño', 'sab'), glifo('Aturdimiento', 'sab')] },
  },
  'antipathy/sympathy': { 2014: { acciones: [aura('Antipatía', 60), aura('Simpatía', 60)] }, 2024: { acciones: [aura('Antipatía', 120), aura('Simpatía', 120)] } },
  // «use a bonus action to make two attacks with a weapon that uses ammunition from the quiver»
  'swift quiver': igual('Dos disparos', BA, 'Dos ataques con un arma que use la munición del carcaj, que no se gasta', { tiradas: [], salvacion: null, objetivos: { tipo: 'yo', base: 1 }, regla: '', conjuro: { tipo: 'utilidad', daAtaques: 2 } }),
  'wrath of nature': igual('Piedra', BA, 'A una criatura del cubo; si la piedra da, salva FUE o cae', { tiradas: [ATAQUE, dano('3d8', 'contundente')], salvacion: null, objetivos: ENEMIGO, alcance: a(120), regla: 'piedra de la naturaleza' }),
};

const clave = (nombre: string) => nombre.trim().toLowerCase().replace(/[’`]/g, "'");

/** Lo que deja hacer un conjuro mientras dura, en esa edición; null si nada. */
export function accionesDe(nombre: string, ed: Edicion): Acciones | null {
  const x = TABLA[clave(nombre)];
  if (!x) return null;
  return 'acciones' in x ? x : x[ed] ?? null;
}

/** Los nombres de la tabla, para la prueba que los comprueba contra el compendio. */
export const conjurosConAcciones = () => Object.entries(TABLA).map(([nombre, x]) => ({ nombre, ediciones: ('acciones' in x ? ['2014', '2024'] : Object.keys(x)) as Edicion[] }));

const PREFIJO = 'activa:';
export const esAccionActiva = (h: { id: string }) => h.id.startsWith(PREFIJO);

/**
 * Los botones de un conjuro recién lanzado: conjuros innatos con sus dados ya subidos al nivel del espacio. `fijos`: la CD y
 * el ataque de quien lo lanzó, si lo va a usar otro.
 */
export function montarAcciones(h: HabilidadPj, ed: Edicion, x: { efectoId: string; nivel: number; nivelPj: number; elegido?: string; modo?: string; cd?: number }): HabilidadPj[] {
  const lista = accionesDe(h.nombre, ed);
  const c = h.conjuro;
  if (!lista || !c) return [];
  return lista.acciones.filter((q) => !q.modo || q.modo === x.modo).map((q, i) => {
    const { concentracion: _c, duracion: _d, porNivel: _p, porNivelCada: _pc, escalaTruco: _t, pendiente: _q, efecto: _e, ritual: _r, elige: _el, curaFija: _cf, alcance: _a, componentes: _co, ...resto } = c;
    const escala = { conjuro: q.porNivel === null ? { ...c, porNivel: undefined } : q.porNivel ? { ...c, porNivel: q.porNivel, porNivelCada: undefined } : c };
    const tiradas = (q.tiradas ?? h.tiradas ?? []).map((t) => ({
      ...t, formula: formulaLanzada(escala, t, x.nivel, x.nivelPj), ...(t.etiqueta ? { etiqueta: t.etiqueta.replace(/\{elegido\}/g, x.elegido ?? '') } : {}),
    }));
    const s = q.salvacion === null ? undefined : q.salvacion ?? h.salvacion;
    const salvacion = s && (lista.enObjetivo && x.cd != null ? { ...s, cdConjuros: undefined, cd: x.cd } : s);
    const usos = q.usos?.(x.nivel);
    return {
      id: `${PREFIJO}${x.efectoId}:${i}`, nombre: `${h.nombre}: ${q.nombre}`, tipo: 'conjuro', coste: q.coste, descripcion: q.texto, mecanica: salvacion ? 'salvacion' : tiradas.length ? 'tirada' : 'texto',
      ...(h.iconoUrl ? { iconoUrl: h.iconoUrl } : {}), ...(tiradas.length ? { tiradas } : {}), ...(salvacion ? { salvacion } : {}), ...(usos !== undefined ? { usos, usosMax: usos } : {}),
      conjuro: {
        ...resto, nivel: c.nivel ? x.nivel : 0, innato: true, repite: { efectoId: x.efectoId, conjuro: q.regla ?? h.nombre, base: c.nivel, ...(q.sigue ? { sigue: true as const } : {}), ...(q.acaba ? { acaba: true as const } : {}), ...(q.mueve ? { mueveMarca: true as const } : {}) }, objetivos: q.objetivos ?? c.objetivos ?? ENEMIGO,
        ...(q.alcance ? { alcancePies: q.alcance } : {}), ...q.conjuro,
      },
    } satisfies HabilidadPj;
  });
}

/** Lo que puede hacer ahora con los conjuros que mantiene (o que le han puesto). */
export const accionesActivas = (p: Pick<Personaje, 'efectos'>): HabilidadPj[] => (p.efectos ?? []).flatMap((ef) => ef.acciones ?? []);
