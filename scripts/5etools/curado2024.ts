// Fichas de lanzamiento de la versión de 2024 de los conjuros curados cuya mecánica cambió respecto al PHB de 2014
// (scripts/bg3/lanzamientos.ts). Se aplican igual que aquellas, encima de lo que saca la conversión automática;
// `null` dice que la automática ya basta. Un test exige que cada conjuro que cambia esté aquí.

import { PIEZAS, type FichaLanzamiento } from '../bg3/lanzamientos';

const { min, horas, sube1, aliado, YO, enemigo, ZONA, nota, vent, res, FISICO, ataque, dano, cura, salva, MITAD, NADA, ef, control, zona, util } = PIEZAS;

/** Golpe de 2024: el conjuro se lanza tras impactar, así que el daño ya no depende de la salvación. */
const castigo = (formula: string, etiqueta: string, pendiente: string): FichaLanzamiento => ({
  tipo: 'dano', objetivos: enemigo(), tiradas: [dano(formula, etiqueta)], salvacion: null, pendiente,
});

const CARACTERISTICAS = ['Fuerza', 'Destreza', 'Inteligencia', 'Sabiduría', 'Carisma'];

export const LANZAMIENTOS_2024: Record<string, FichaLanzamiento | null> = {
  // ── Trucos ──
  'Blade Ward': { tipo: 'mejora', objetivos: YO, efecto: ef(min(1), nota('Quien te ataque resta 1d4 a la tirada')) },
  'Chill Touch': { tipo: 'dano', objetivos: enemigo(), pendiente: 'Si impacta, no recupera PV hasta el final de tu siguiente turno' },
  Friends: control('sab', 1, undefined, min(1), 'Hechizado; acaba si le dañas o atacas. Al acabar sabe que fuiste tú'),
  Guidance: { tipo: 'mejora', objetivos: aliado(), efecto: ef(min(1), nota('+1d4 a las pruebas de la habilidad elegida al lanzarlo')) },
  Light: util('Un objeto da luz brillante de 20 pies y tenue 20 pies más durante 1 hora', ZONA),
  'Poison Spray': null,
  Resistance: {
    tipo: 'mejora', objetivos: aliado(), elige: { titulo: 'Tipo de daño', opciones: ['ácido', 'contundente', 'frío', 'fuego', 'relámpago', 'necrótico', 'perforante', 'veneno', 'radiante', 'cortante', 'trueno'] },
    efecto: ef(min(1), nota('Reduce 1d4 el daño de {elegido}, una vez por turno')),
  },
  Shillelagh: {
    tipo: 'mejora', objetivos: YO, tiradas: [], efecto: ef(min(1), nota('Bastón o clava: usa tu característica de lanzamiento; dado d8 (d10 a nivel 5, d12 a 11, 2d6 a 17) y puede ser de fuerza')),
    pendiente: 'El arma no cambia sola: tira el dado nuevo con tu característica de lanzamiento',
  },
  'True Strike': { tipo: 'dano', objetivos: enemigo(), tiradas: [], pendiente: 'Un ataque con el arma usando tu característica de lanzamiento; desde nivel 5 suma 1d6 radiante (2d6 a 11, 3d6 a 17)' },
  'Vicious Mockery': { tipo: 'dano', objetivos: enemigo(), salvacion: salva('sab', NADA), pendiente: 'Si falla, desventaja en su siguiente ataque' },

  // ── Nivel 1 ──
  Bane: control('car', 3, sube1, min(1), 'Los que fallan restan 1d4 a ataques y salvaciones'),
  Bless: { tipo: 'mejora', objetivos: aliado(3, sube1), efecto: ef(min(1), { objetivo: 'ataque', dado: '1d4' }, { objetivo: 'salv:todas', dado: '1d4' }) },
  'Color Spray': { tipo: 'control', objetivos: ZONA, salvacion: salva('con', NADA), pendiente: 'Cono de 15 pies: si falla, cegado hasta el final de tu siguiente turno' },
  'Cure Wounds': { tipo: 'curacion', objetivos: aliado(), porNivel: '2d8', tiradas: [cura('2d8')] },
  'Divine Favor': { tipo: 'mejora', objetivos: YO, tiradas: [], efecto: ef(min(1), { objetivo: 'danoExtra', texto: '1d4 radiante' }) },
  'False Life': { tipo: 'mejora', objetivos: YO, efecto: { ...ef(horas(1)), pvTemporales: { formula: '2d4+4', escala: { suma: 5 } } } },
  'Hail of Thorns': { tipo: 'dano', objetivos: ZONA, tiradas: [dano('1d10', 'perforante')], salvacion: salva('des', MITAD), pendiente: 'Tras impactar a distancia: el objetivo y los que estén a 5 pies' },
  'Healing Word': { tipo: 'curacion', objetivos: aliado(), porNivel: '2d4', tiradas: [cura('2d4')] },
  'Inflict Wounds': null,
  'Ray of Sickness': { tipo: 'dano', objetivos: enemigo(), tiradas: [ataque, dano('2d8', 'veneno')], salvacion: null, pendiente: 'Si impacta, envenenado hasta el final de tu siguiente turno' },
  'Searing Smite': castigo('1d6', 'fuego', 'Tras impactar; arde 1d6 al empezar cada turno hasta salvar CON (el daño sube con el espacio)'),
  Sleep: control('sab', 1, undefined, min(1), 'Esfera de 5 pies: incapacitado y, si vuelve a fallar, inconsciente; despierta si le dañan'),
  'Thunderous Smite': castigo('2d6', 'trueno', 'Tras impactar; salva FUE o sale despedido 10 pies y cae derribado'),
  'Witch Bolt': { tipo: 'dano', objetivos: enemigo(), tiradas: [ataque, dano('2d12', 'relámpago')], pendiente: 'En tus turnos siguientes, como acción adicional, 1d12 de relámpago sin tirar ataque' },
  'Wrathful Smite': castigo('1d6', 'necrótico', 'Tras impactar; salva SAB o asustado, repitiéndola al final de cada turno'),

  // ── Nivel 2 ──
  Barkskin: { tipo: 'mejora', objetivos: aliado(), efecto: ef(horas(1), { objetivo: 'ca', valor: 17, fijar: true }) },
  'Enhance Ability': { tipo: 'mejora', objetivos: aliado(1, sube1), elige: { titulo: 'Característica', opciones: CARACTERISTICAS }, efecto: ef(horas(1), vent('pruebas de {elegido}')) },
  Enthrall: control('sab', 1, undefined, min(1), '−10 a Sabiduría (Percepción) y a la Percepción pasiva; los que luchan contigo la superan solos'),
  'Flame Blade': { tipo: 'dano', objetivos: enemigo(), tiradas: [ataque, dano('3d6', 'fuego', { modConjuros: true })], porNivel: '1d6', efecto: ef(min(10), nota('Espada de fuego: ataque cuerpo a cuerpo de conjuro como acción; da luz')) },
  'Magic Weapon': {
    tipo: 'mejora', objetivos: aliado(),
    efecto: ef(horas(1), ...(['ataque:cac', 'ataque:dist', 'dano:cac', 'dano:dist'] as const).map((objetivo) => ({ objetivo, valor: 1 }))),
    pendiente: 'Con un espacio de nivel 3-5 el bono es +2, y +3 con uno de nivel 6 o más: cámbialo a mano',
  },
  'Mirror Image': { tipo: 'mejora', objetivos: YO, efecto: ef(min(1), nota('3 dobles: con cada impacto tira 1d6 por doble; con 3 o más, golpea a un doble')) },
  // «Up to five creatures … gain the benefits of a Short Rest and also regain 2d8 Hit Points»: sin el modificador (el de 2014, seis y con él)
  'Prayer of Healing': {
    tipo: 'curacion', objetivos: aliado(5), porNivel: '1d8', tiradas: [{ tipo: 'curacion', formula: '2d8' }],
    pendiente: 'Además ganan los beneficios de un descanso corto (gastar dados de golpe, rasgos que vuelven con él); no puede volver a recibirlo hasta un descanso largo',
  },
  'Phantasmal Force': { tipo: 'control', objetivos: enemigo(), duracion: min(1), tiradas: [dano('2d8', 'psíquico')], salvacion: salva('int', NADA), pendiente: 'Ilusión que cree real; el daño se repite en cada uno de tus turnos' },
  'Ray of Enfeeblement': control('con', 1, undefined, min(1), 'Desventaja en pruebas d20 de FUE y −1d8 a su daño; repite al final de cada turno. Si la supera, desventaja en su siguiente ataque'),
  'Spiritual Weapon': { tipo: 'dano', objetivos: enemigo(), tiradas: [ataque, dano('1d8', 'fuerza', { modConjuros: true })], porNivel: '1d8', efecto: ef(min(1), nota('Arma espiritual: se mueve 20 pies y ataca de nuevo como acción adicional')) },

  // ── Nivel 3 ──
  'Blinding Smite': castigo('3d8', 'radiante', 'Tras impactar, queda cegado; salva CON al final de cada turno para acabar'),
  Blink: { tipo: 'mejora', objetivos: YO, efecto: ef(min(1), nota('Al acabar cada turno tira 1d6: con 4-6 pasa al plano etéreo hasta tu siguiente turno')) },
  'Conjure Barrage': null,
  'Elemental Weapon': {
    tipo: 'mejora', objetivos: aliado(), elige: { titulo: 'Tipo de daño', opciones: ['ácido', 'frío', 'fuego', 'relámpago', 'trueno'] },
    efecto: ef(horas(1), { objetivo: 'ataque:cac', valor: 1 }, { objetivo: 'ataque:dist', valor: 1 }, { objetivo: 'danoExtra', texto: '1d4 {elegido}' }),
    pendiente: 'Con un espacio de nivel 5-6 es +2 y 2d4; con uno de nivel 7 o más, +3 y 3d4: cámbialo a mano',
  },
  Counterspell: control('con', 1, undefined, undefined, 'Si falla, el conjuro se pierde (el espacio no se gasta)'),
  Haste: {
    tipo: 'mejora', objetivos: aliado(), salvacion: null,
    efecto: ef(min(1), { objetivo: 'ca', valor: 2 }, vent('salvaciones de Destreza', ['salv:des']), { objetivo: 'velocidadDoble', valor: 1 }, { objetivo: 'acciones', valor: 1 }, nota('La acción de más solo sirve para un ataque (uno solo), correr, retirarse, esconderse o utilizar; al acabar, un turno incapacitado y sin moverse')),
  },
  'Hunger of Hadar': { tipo: 'dano', objetivos: ZONA, tiradas: [dano('2d6', 'frío')], salvacion: null, pendiente: 'Oscuridad que ciega; 2d6 de frío al empezar el turno dentro y, al acabarlo, salva DES o 2d6 de ácido' },
  'Lightning Arrow': {
    tipo: 'dano', objetivos: enemigo(), tiradas: [dano('4d8', 'relámpago')], salvacion: null,
    pendiente: 'Mitad si el ataque falla. Además, los que estén a 10 pies salvan DES o reciben 2d8 de relámpago (mitad si la superan)',
  },
  'Mass Healing Word': { tipo: 'curacion', objetivos: aliado(6), porNivel: '1d4', tiradas: [cura('2d4')] },
  'Sleet Storm': zona(min(1), 'Muy oscurecido y terreno difícil; al entrar o empezar el turno, salva DES o derribado y pierde la concentración', salva('des', NADA)),
  Slow: control('sab', 6, undefined, min(1), 'Velocidad a la mitad, −2 a CA y salvaciones de DES, sin reacciones; repite al final de cada turno'),
  'Stinking Cloud': zona(min(1), 'Muy oscurecido; al empezar el turno, salva CON o envenenado y sin acción ni acción adicional', salva('con', NADA)),

  // ── Nivel 4 ──
  Confusion: control('sab', 1, undefined, min(1), 'Esfera de 10 pies: sin reacciones ni acciones adicionales y tira 1d10 cada turno; repite al final de cada turno'),
  'Conjure Minor Elementals': {
    tipo: 'mejora', objetivos: YO, tiradas: [], efecto: ef(min(10), { objetivo: 'danoExtra', texto: '2d8 (ácido, frío, fuego o relámpago)' }),
    pendiente: 'Solo contra criaturas en la emanación de 15 pies, que además es terreno difícil para tus enemigos; +1d8 por nivel extra',
  },
  'Conjure Woodland Beings': null,
  "Evard's Black Tentacles": { tipo: 'dano', objetivos: ZONA, duracion: min(1), tiradas: [dano('3d6', 'contundente')], salvacion: salva('fue', NADA), pendiente: 'Terreno difícil; si falla, apresado. Se repite al entrar o acabar el turno dentro' },
  'Grasping Vine': { tipo: 'dano', objetivos: enemigo(), duracion: min(1), pendiente: 'Si impacta, lo acerca 30 pies y lo agarra; repite el ataque como acción adicional' },
  'Ice Storm': { tipo: 'dano', objetivos: ZONA, tiradas: [dano('2d10', 'contundente'), dano('4d6', 'frío', { sinEscala: true })], salvacion: salva('des', MITAD), pendiente: 'Terreno difícil hasta el final de tu siguiente turno' },
  'Staggering Smite': castigo('4d6', 'psíquico', 'Tras impactar; salva SAB o aturdido hasta el final de tu siguiente turno'),
  'Phantasmal Killer': control('sab', 1, undefined, min(1), 'Desventaja en pruebas y ataques; repite al final de cada turno y, si falla, vuelve a recibir el daño'),

  // ── Nivel 5 ──
  'Circle of Death': null,
  'Conjure Elemental': { tipo: 'dano', objetivos: ZONA, duracion: min(10), tiradas: [dano('8d8', '{elegido}')], salvacion: salva('des', NADA), elige: { titulo: 'Elemento', opciones: ['relámpago', 'trueno', 'fuego', 'frío'] }, pendiente: 'Si falla, apresado; cada turno repite la salvación o recibe 4d8' },
  Contagion: { tipo: 'dano', objetivos: enemigo(), salvacion: salva('con', NADA), pendiente: 'Envenenado y desventaja en salvaciones de la característica elegida; repite hasta 3 éxitos o 3 fallos' },
  'Dispel Evil and Good': { tipo: 'mejora', objetivos: YO, salvacion: null, efecto: ef(min(1), nota('Celestiales, elementales, feéricos, infernales y muertos vivientes te atacan con desventaja')), pendiente: 'Puedes acabarlo para romper un hechizo o desterrar a uno (salva CAR)' },
  'Flame Strike': null,
  'Mass Cure Wounds': { tipo: 'curacion', objetivos: aliado(6), porNivel: '1d8', tiradas: [cura('5d8')] },
  Telekinesis: control('fue', 1, undefined, min(10), 'Lo mueves 30 pies y queda apresado hasta el final de tu siguiente turno; repítelo como acción mágica'),

  // ── Nivel 6 ──
  Heal: { tipo: 'curacion', objetivos: aliado(), curaFija: { base: 70, escala: { suma: 10 } }, quita: { condiciones: ['cegado', 'ensordecido', 'envenenado'] } },
  "Otto's Irresistible Dance": control('sab', 1, undefined, min(1), 'Hechizado: baila, desventaja en DES y en sus ataques y le atacan con ventaja. Si la supera, baila hasta su siguiente turno'),
  'Wind Walk': {
    tipo: 'mejora', objetivos: aliado(11), salvacion: null,
    efecto: ef(horas(8), ...FISICO.map(res), { objetivo: 'inmuneCondicion', texto: 'derribado' }, nota('Forma de nube: vuela a 300 pies; solo puede Correr o volver a su forma (1 minuto aturdido)')),
  },

  // ── Nivel 9 ──
  'Power Word Kill': { tipo: 'dano', objetivos: enemigo(), tiradas: [dano('12d12', 'psíquico')], salvacion: null, pendiente: 'Si tiene 100 PV o menos, muere; si no, recibe el daño' },
};
