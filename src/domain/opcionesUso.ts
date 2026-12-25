// Rasgos en los que se elige una opción CADA VEZ que se usan (A2.12): el efecto de Golpe astuto, el animal de la Furia
// salvaje, el tipo de daño del aliento… En la tarjeta del rasgo sale «Al usarlo, elige» con un botón por opción; al
// pulsarlo, al registro va el rasgo con la opción elegida, su texto y, si los tiene, sus dados. La regla se busca por el
// id del rasgo en la ficha (`compendioId`: «subclase:…:slug» o «clase:…:slug»). Opciones sacadas del texto oficial de
// cada edición; las que van en párrafos «Nombre. texto» toman de ahí su texto.

import type { Edicion } from './ediciones';
import type { Caracteristica, HabilidadPj, SalvacionHab, TiradaHab } from './tipos';

// Copias pequeñas de `slug` (subclases.ts) y `textoDeOpcion` (decisiones.ts): importarlas arrastraría al paquete
// principal el creador entero (A5.2, peso de la web). El test comprueba que dan lo mismo.
export const slugUso = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const textoDeOpcion = (descripcion: string, nombre: string): string | null => {
  const p = descripcion.split(/\n\n+/).find((x) => x.startsWith(`${nombre}. `));
  return p ? p.slice(nombre.length + 2).trim() : null;
};

export interface OpcionUso {
  nombre: string;
  /** Su texto; sin él, su párrafo «Nombre. …» en el rasgo. */
  texto?: string;
  /** Dados que tira esa opción (los del daño extra, la curación…). */
  tiradas?: TiradaHab[];
  /** La salvación que pide al objetivo. Sin `cd`, la calcula `cdDe` (8 + competencia + la mejor de `cdDe`). */
  salvacion?: SalvacionHab;
  /** De qué características sale la CD (la mejor): Strike of the Giants, FUE o CON. */
  cdDe?: Caracteristica[];
}

export interface ReglaUso {
  version: Edicion;
  /** Id de la clase, la subclase o la dote del compendio. */
  id: string;
  /** Nombre del rasgo en inglés, como el compendio. En una dote, vacío: el rasgo es la dote. */
  rasgo: string;
  nivel: number;
  opciones: OpcionUso[];
}

const dano = (formula: string, etiqueta?: string): TiradaHab => ({ tipo: 'dano', formula, ...(etiqueta ? { etiqueta } : {}) });
const cura = (formula: string): TiradaHab => ({ tipo: 'curacion', formula });
const parrafos = (...nombres: string[]): OpcionUso[] => nombres.map((nombre) => ({ nombre }));
/** Un tipo de daño a elegir cada vez: cada opción es un tipo. */
const tipos = (lista: string[], texto: (t: string) => string): OpcionUso[] => lista.map((t) => ({ nombre: t.charAt(0).toUpperCase() + t.slice(1), texto: texto(t) }));
const ELEMENTOS = ['ácido', 'frío', 'fuego', 'relámpago', 'trueno'];
const SALV_PICARO = 'CD 8 + DES + competencia';

export const REGLAS_USO: ReglaUso[] = [
  // ── Bárbaro ──
  // Furia (2024): si sigue activa al empezar tu turno, la alargas una ronda haciendo una de estas tres cosas (hasta 10 minutos)
  { version: '2024', id: 'clase:barbarian-2024', rasgo: 'Rage', nivel: 1, opciones: [
    { nombre: 'Alargar: ataque', texto: 'Alargas la Furia hasta el final de tu próximo turno: haces una tirada de ataque contra un enemigo.' },
    { nombre: 'Alargar: salvación', texto: 'Alargas la Furia hasta el final de tu próximo turno: obligas a un enemigo a hacer una tirada de salvación.' },
    { nombre: 'Alargar: acción adicional', texto: 'Alargas la Furia hasta el final de tu próximo turno gastando una acción adicional.' }] },
  { version: '2024', id: 'clase:barbarian-2024', rasgo: 'Brutal Strike', nivel: 9, opciones: [
    { nombre: 'Forceful Blow', tiradas: [dano('1d10')] }, { nombre: 'Hamstring Blow', tiradas: [dano('1d10')] }] },
  { version: '2024', id: 'subclase:barbarian-wild-heart-2024', rasgo: 'Rage of the Wilds', nivel: 3, opciones: parrafos('Bear', 'Eagle', 'Wolf') },
  { version: '2014', id: 'subclase:barbarian-giant-bgg', rasgo: 'Elemental Cleaver', nivel: 6, opciones: tipos(['ácido', 'frío', 'fuego', 'trueno', 'relámpago'],
    (t) => `El arma imbuida hace daño de ${t} y 1d6 de ${t} extra al impactar, y se puede lanzar (20/60 pies) y vuelve a la mano.`).map((o) => ({ ...o, tiradas: [dano('1d6', o.nombre.toLowerCase())] })) },
  { version: '2014', id: 'subclase:barbarian-beast-tce', rasgo: 'Infectious Fury', nivel: 10, opciones: [
    { nombre: 'Ataque forzado', texto: 'Si falla la salvación de SAB (CD 8 + CON + competencia), usa su reacción para atacar cuerpo a cuerpo a otra criatura que elijas.' },
    { nombre: 'Daño psíquico', texto: 'Si falla la salvación de SAB (CD 8 + CON + competencia), recibe 2d12 de daño psíquico.', tiradas: [dano('2d12', 'psíquico')] }] },
  // Tabla de magia salvaje (d8) al entrar en furia; las salvaciones, CD 8 + competencia + CON
  { version: '2014', id: 'subclase:barbarian-wild-magic-tce', rasgo: 'Wild Surge', nivel: 3, opciones: [
    { nombre: 'Tirar en la tabla (d8)', texto: 'Al entrar en furia, tira 1d8 y elige abajo el efecto que salga.', tiradas: [{ tipo: 'otra', formula: '1d8', etiqueta: 'magia salvaje' }] },
    { nombre: '1 · Zarcillos de sombra', texto: 'Cada criatura que elijas a 30 pies salva CON o recibe 1d12 de daño necrótico. Tú ganas 1d12 PV temporales.',
      tiradas: [dano('1d12', 'necrótico'), { tipo: 'otra', formula: '1d12', etiqueta: 'PV temporales' }], salvacion: { car: 'con', alFallar: 'recibe el daño necrótico' }, cdDe: ['con'] },
    { nombre: '2 · Teletransporte', texto: 'Te teletransportas hasta 30 pies a un espacio libre que veas. Hasta que acabe la furia, puedes repetirlo en cada turno como acción adicional.' },
    { nombre: '3 · Espíritu que estalla', texto: 'Un espíritu aparece a 5 pies de una criatura que elijas a 30 pies; al final del turno estalla y cada criatura a 5 pies de él salva DES o recibe 1d6 de fuerza. Puedes repetirlo en cada turno como acción adicional.',
      tiradas: [dano('1d6', 'fuerza')], salvacion: { car: 'des', alFallar: 'recibe el daño de fuerza' }, cdDe: ['con'] },
    { nombre: '4 · Arma de fuerza', texto: 'Un arma que empuñes hace daño de fuerza y gana ligera y arrojadiza (20/60 pies) hasta que acabe la furia; si sale de tu mano, vuelve al final del turno.' },
    { nombre: '5 · Represalia', texto: 'Hasta que acabe la furia, quien te impacte con un ataque recibe 1d6 de daño de fuerza.', tiradas: [dano('1d6', 'fuerza')] },
    { nombre: '6 · Luces protectoras', texto: 'Hasta que acabe la furia, +1 a la CA para ti y para tus aliados a 10 pies de ti.' },
    { nombre: '7 · Flores y enredaderas', texto: 'Hasta que acabe la furia, el suelo a 15 pies de ti es terreno difícil para tus enemigos.' },
    { nombre: '8 · Rayo de luz', texto: 'Otra criatura que elijas a 30 pies salva CON o recibe 1d6 de daño radiante y queda cegada hasta el principio de tu siguiente turno. Puedes repetirlo en cada turno como acción adicional.',
      tiradas: [dano('1d6', 'radiante')], salvacion: { car: 'con', alFallar: 'recibe el daño radiante y queda cegada hasta el principio de tu siguiente turno' }, cdDe: ['con'] }] },
  { version: '2014', id: 'subclase:barbarian-wild-magic-tce', rasgo: 'Bolstering Magic', nivel: 6, opciones: [
    { nombre: 'd3 a las tiradas', texto: 'Durante 10 minutos, la criatura suma 1d3 a sus tiradas de ataque y pruebas de característica.', tiradas: [{ tipo: 'otra', formula: '1d3' }] },
    { nombre: 'Recuperar un espacio', texto: 'Tira 1d3: la criatura recupera un espacio de conjuro gastado de ese nivel o menos (una vez por descanso largo).', tiradas: [{ tipo: 'otra', formula: '1d3' }] }] },
  // ── Bardo ──
  { version: '2014', id: 'subclase:bard-swords-xge', rasgo: 'Blade Flourish', nivel: 3, opciones: parrafos('Defensive Flourish', 'Slashing Flourish', 'Mobile Flourish') },
  { version: '2024', id: 'subclase:bard-valor-2024', rasgo: 'Combat Inspiration', nivel: 3, opciones: parrafos('Defense', 'Offense') },
  // ── Artífice ──
  { version: '2014', id: 'subclase:artificer-battle-smith-tce', rasgo: 'Arcane Jolt', nivel: 9, opciones: [
    { nombre: 'Daño de fuerza', texto: 'El objetivo recibe 2d6 de daño de fuerza extra.', tiradas: [dano('2d6', 'fuerza')] },
    { nombre: 'Curación', texto: 'Una criatura u objeto a 30 pies del objetivo recupera 2d6 PV.', tiradas: [cura('2d6')] }] },
  { version: '2024', id: 'subclase:artificer-battle-smith-2024-efa', rasgo: 'Arcane Jolt', nivel: 9, opciones: [
    { nombre: 'Destructive Energy', texto: 'El objetivo recibe 2d6 de daño de fuerza extra.', tiradas: [dano('2d6', 'fuerza')] },
    { nombre: 'Restorative Energy', texto: 'Una criatura u objeto a 30 pies del objetivo recupera 2d6 PV.', tiradas: [cura('2d6')] }] },
  { version: '2014', id: 'subclase:artificer-artillerist-tce', rasgo: 'Eldritch Cannon', nivel: 3, opciones: [
    { nombre: 'Flamethrower', texto: 'Cono de 15 pies: salvación de DES con tu CD de conjuros; 2d8 de fuego, la mitad si la supera (3d8 desde el nivel 9).', tiradas: [dano('2d8', 'fuego')] },
    { nombre: 'Force Ballista', texto: 'Ataque de conjuro a distancia a 120 pies: 2d8 de fuerza y lo empuja 5 pies (3d8 desde el nivel 9).', tiradas: [{ tipo: 'ataque', formula: '1d20', bonoConjuros: true }, dano('2d8', 'fuerza')] },
    { nombre: 'Protector', texto: 'El cañón y las criaturas que elijas a 10 pies de él ganan 1d8 + tu INT (mínimo +1) PV temporales (2d8 desde el nivel 9).', tiradas: [{ tipo: 'otra', formula: '1d8', etiqueta: 'PV temporales + INT' }] }] },
  // ── Clérigo ──
  // Rompehechizos (Arcana, 2014): al curar a un aliado con un conjuro de nivel 1 o más
  { version: '2014', id: 'subclase:cleric-arcana-scag', rasgo: 'Spell Breaker', nivel: 6, opciones: [
    { nombre: 'Terminar un conjuro', texto: 'Al devolver PV a un aliado con un conjuro de nivel 1 o más, terminas un conjuro que elijas sobre esa criatura, de nivel igual o menor que el espacio que has gastado. Quítalo de su ficha a mano.' }] },
  { version: '2014', id: 'subclase:cleric-arcana-scag', rasgo: 'Channel Divinity: Arcane Abjuration', nivel: 2, opciones: [
    { nombre: 'Expulsar', texto: 'Un celestial, elemental, feérico o infernal a 30 pies que te vea u oiga salva SAB o queda expulsado 1 minuto o hasta recibir daño. Desde el nivel 5, si no está en su plano de origen y su VD es como mucho el de la tabla (nivel 5: 1/2; 8: 1; 11: 2; 14: 3; 17: 4), queda desterrado 1 minuto (como el conjuro, sin concentración).',
      salvacion: { car: 'sab', cdConjuros: true, alFallar: 'queda expulsado 1 minuto o hasta recibir daño (o desterrado, según su VD)' } }] },
  // ── Guerrero ──
  // Conoce a tu enemigo (Maestro de batalla, 2014): tras 1 minuto observando fuera de combate, el Máster dice si es
  // igual, superior o inferior a ti en dos de estas (pulsa dos)
  { version: '2014', id: 'subclase:fighter-battle-master', rasgo: 'Know Your Enemy', nivel: 7, opciones: [
    'Fuerza', 'Destreza', 'Constitución', 'Clase de armadura', 'Puntos de golpe actuales', 'Niveles de clase totales', 'Niveles de guerrero',
  ].map((nombre) => ({ nombre, texto: `Tras 1 minuto observándola fuera de combate, el Máster te dice si la criatura es igual, superior o inferior a ti en: ${nombre.toLowerCase()}. Elige dos.` })) },
  { version: '2024', id: 'subclase:fighter-arcane-archer-2024-au', rasgo: 'Magical Ammunition', nivel: 7, opciones: parrafos('Darkening Ammunition', 'Unlocking Ammunition', 'Vine Ammunition') },
  { version: '2024', id: 'subclase:fighter-banneret-2024-frhof', rasgo: 'Rallying Surge', nivel: 10, opciones: parrafos('Attack', 'Move') },
  // ── Monje ──
  { version: '2024', id: 'subclase:monk-open-hand-2024', rasgo: 'Open Hand Technique', nivel: 3, opciones: parrafos('Addle', 'Push', 'Topple') },
  { version: '2014', id: 'subclase:monk-open-hand', rasgo: 'Open Hand Technique', nivel: 3, opciones: [
    { nombre: 'Derribar', texto: 'Salvación de DES o queda derribado.' },
    { nombre: 'Empujar', texto: 'Salvación de FUE; si la falla, lo empujas hasta 15 pies.' },
    { nombre: 'Sin reacciones', texto: 'No puede usar reacciones hasta el final de tu siguiente turno.' }] },
  { version: '2014', id: 'subclase:monk-ascendant-dragon-ftd', rasgo: 'Breath of the Dragon', nivel: 3, opciones: tipos(['ácido', 'frío', 'fuego', 'relámpago', 'veneno'],
    (t) => `El aliento hace daño de ${t}: salvación de DES (cono de 20 pies o línea de 30 × 5); dos tiradas del dado de artes marciales, la mitad si la supera.`) },
  { version: '2024', id: 'subclase:monk-elements-2024', rasgo: 'Elemental Burst', nivel: 6, opciones: tipos(ELEMENTOS,
    (t) => `Esfera de 20 pies: salvación de DES; tres tiradas del dado de artes marciales de ${t}, la mitad si la supera.`) },
  // ── Paladín ──
  { version: '2024', id: 'subclase:paladin-noble-genies-2024-frhof', rasgo: 'Elemental Rebuke', nivel: 15, opciones: tipos(ELEMENTOS,
    (t) => `Salvación de DES del atacante: 2d10 + CAR de ${t}, la mitad si la supera.`).map((o) => ({ ...o, tiradas: [dano('2d10', o.nombre.toLowerCase())] })) },
  // ── Explorador ──
  { version: '2024', id: 'subclase:ranger-gloom-stalker-2024', rasgo: "Stalker's Flurry", nivel: 11, opciones: parrafos('Sudden Strike', 'Mass Fear') },
  // ── Pícaro (2024): Golpe astuto y los de Golpes taimados; cada uno cuesta dados del Ataque furtivo. La CD, 8 + DES + competencia ──
  { version: '2024', id: 'clase:rogue-2024', rasgo: 'Cunning Strike', nivel: 5, opciones: [
    { nombre: 'Poison (1d6)', texto: `Salvación de CON (${SALV_PICARO}) o queda envenenado 1 minuto; repite al final de cada turno suyo. Hace falta un kit de envenenador.`, salvacion: { car: 'con', alFallar: 'queda envenenado 1 minuto (repite al final de cada turno suyo)' }, cdDe: ['des'] },
    { nombre: 'Trip (1d6)', texto: `Si es Grande o menor, salvación de DES (${SALV_PICARO}) o queda derribado.`, salvacion: { car: 'des', alFallar: 'queda derribado' }, cdDe: ['des'] },
    { nombre: 'Withdraw (1d6)', texto: 'Justo después del ataque, te mueves hasta la mitad de tu velocidad sin provocar ataques de oportunidad.' }] },
  { version: '2024', id: 'clase:rogue-2024', rasgo: 'Devious Strikes', nivel: 14, opciones: [
    { nombre: 'Daze (2d6)', texto: `Salvación de CON (${SALV_PICARO}) o en su siguiente turno solo puede moverse, o una acción, o una acción adicional.`, salvacion: { car: 'con', alFallar: 'en su siguiente turno solo puede moverse, o una acción, o una acción adicional' }, cdDe: ['des'] },
    { nombre: 'Knock Out (6d6)', texto: `Salvación de CON (${SALV_PICARO}) o queda inconsciente 1 minuto o hasta recibir daño; repite al final de cada turno suyo.`, salvacion: { car: 'con', alFallar: 'queda inconsciente 1 minuto o hasta recibir daño' }, cdDe: ['des'] },
    { nombre: 'Obscure (3d6)', texto: `Salvación de DES (${SALV_PICARO}) o queda cegado hasta el final de su siguiente turno.`, salvacion: { car: 'des', alFallar: 'queda cegado hasta el final de su siguiente turno' }, cdDe: ['des'] }] },
  { version: '2014', id: 'subclase:ranger-swarmkeeper-tce', rasgo: 'Gathered Swarm', nivel: 3, opciones: [
    { nombre: 'Picaduras', texto: 'El objetivo del ataque recibe 1d6 de daño perforante del enjambre.', tiradas: [dano('1d6', 'perforante')] },
    { nombre: 'Arrastrarlo', texto: 'Salvación de FUE con tu CD de conjuros o el enjambre lo mueve hasta 15 pies en horizontal, hacia donde elijas.' },
    { nombre: 'Moverte', texto: 'El enjambre te mueve 5 pies en horizontal, hacia donde elijas.' }] },
  // ── Hechicero ──
  // ── Mago ── Invocaciones astilladas (Conjurador, 2024) y Pozo de gravedad (Graviturgia, 2014)
  { version: '2024', id: 'subclase:wizard-conjurer-2024-au', rasgo: 'Splintered Summons', nivel: 14, opciones: [
    { nombre: 'Invocar dos', texto: 'Al lanzar con un espacio un conjuro de Conjuración que invoca un espíritu con su bloque de estadísticas (Summon Aberration…), invocas dos criaturas iguales en lugar de una, cada una con la mitad de PV máximos y actuales. Si pierdes la concentración, desaparecen las dos. Una vez por descanso largo, o gastando un espacio de nivel 5 o más.' }] },
  { version: '2014', id: 'subclase:wizard-graviturgy-egw', rasgo: 'Gravity Well', nivel: 6, opciones: [
    { nombre: 'Mover 5 pies', texto: 'Al lanzar un conjuro sobre una criatura, la mueves 5 pies a un espacio libre que elijas si se deja, si el conjuro la impacta con un ataque o si falla su salvación. Muévela tú en el mapa (falta: tablero).' }] },
  { version: '2014', id: 'subclase:sorcerer-lunar-dsotdq', rasgo: 'Lunar Phenomenon', nivel: 18, opciones: [
    { nombre: 'Luna llena', texto: 'Las criaturas que elijas a 30 pies salvan CON con tu CD o quedan cegadas hasta el final de su siguiente turno; una criatura que elijas recupera 3d8 PV.', tiradas: [cura('3d8')] },
    { nombre: 'Luna nueva', texto: 'Las criaturas que elijas a 30 pies salvan DES con tu CD o reciben 3d10 necrótico y su velocidad baja a 0 hasta el final de su siguiente turno; tú te vuelves invisible hasta el final de tu siguiente turno o hasta atacar o lanzar un conjuro.', tiradas: [dano('3d10', 'necrótico')] },
    { nombre: 'Luna creciente', texto: 'Te teletransportas a un espacio que veas a 60 pies, con una criatura voluntaria a 5 pies de ti, y ganáis resistencia a todo el daño hasta el principio de tu siguiente turno.' }] },
  // ── Dotes ── Strike of the Giants: el golpe se elige al cogerla (`opcionElegida`); aquí, su efecto
  { version: '2014', id: 'dote:strike-of-the-giants-bgg', rasgo: '', nivel: 1, opciones: [
    { nombre: 'Cloud Strike', texto: 'El objetivo recibe 1d4 de daño de trueno extra. Si es una criatura, salvación de SAB o te vuelves invisible para ella hasta el principio de tu siguiente turno o hasta que ataques o lances un conjuro.',
      tiradas: [dano('1d4', 'trueno')], salvacion: { car: 'sab', alFallar: 'eres invisible para ella hasta el principio de tu siguiente turno' }, cdDe: ['fue', 'con'] },
    { nombre: 'Fire Strike', texto: 'El objetivo recibe 1d10 de daño de fuego extra.', tiradas: [dano('1d10', 'fuego')] },
    { nombre: 'Frost Strike', texto: 'El objetivo recibe 1d6 de daño de frío extra. Si es una criatura, salvación de CON o su velocidad baja a 0 hasta el principio de tu siguiente turno.',
      tiradas: [dano('1d6', 'frío')], salvacion: { car: 'con', alFallar: 'su velocidad baja a 0 hasta el principio de tu siguiente turno' }, cdDe: ['fue', 'con'] },
    { nombre: 'Hill Strike', texto: 'El objetivo recibe 1d6 de daño extra del tipo del arma. Si es una criatura, salvación de FUE o queda derribado.',
      tiradas: [dano('1d6', 'del arma')], salvacion: { car: 'fue', alFallar: 'queda derribado' }, cdDe: ['fue', 'con'] },
    { nombre: 'Stone Strike', texto: 'El objetivo recibe 1d6 de daño de fuerza extra. Si es una criatura, salvación de FUE o lo empujas 10 pies en línea recta.',
      tiradas: [dano('1d6', 'fuerza')], salvacion: { car: 'fue', alFallar: 'lo empujas 10 pies en línea recta' }, cdDe: ['fue', 'con'] },
    { nombre: 'Storm Strike', texto: 'El objetivo recibe 1d6 de daño de relámpago extra. Si es una criatura, salvación de CON o tiene desventaja en sus ataques hasta el principio de tu siguiente turno.',
      tiradas: [dano('1d6', 'relámpago')], salvacion: { car: 'con', alFallar: 'tiene desventaja en sus ataques hasta el principio de tu siguiente turno' }, cdDe: ['fue', 'con'] }] },
  // Una vez por turno, al sacar el máximo en un dado de daño de un conjuro: se vuelve a tirar uno de esos dados y se suma
  { version: '2014', id: 'subclase:sorcerer-wild', rasgo: 'Spell Bombardment', nivel: 18, opciones: ['d4', 'd6', 'd8', 'd10', 'd12'].map((d) => ({
    nombre: `Repetir un ${d}`, texto: `Sacaste el máximo en un ${d} de daño del conjuro: lo vuelves a tirar y sumas el resultado al daño. Una vez por turno.`, tiradas: [dano(`1${d}`, 'del conjuro')] })) },
  // ── Brujo ── La reacción del tentáculo: 1d8 menos de daño (2d8 desde el nivel 10 de brujo)
  { version: '2014', id: 'subclase:warlock-fathomless-tce', rasgo: 'Guardian Coil', nivel: 6, opciones: [
    { nombre: 'Reducir 1d8', texto: 'Una criatura a 10 pies del tentáculo que recibe daño: se lo reduces en 1d8 (niveles 6 a 9 de brujo).', tiradas: [{ tipo: 'otra', formula: '1d8', etiqueta: 'daño evitado' }] },
    { nombre: 'Reducir 2d8 (nivel 10+)', texto: 'Una criatura a 10 pies del tentáculo que recibe daño: se lo reduces en 2d8 (desde el nivel 10 de brujo).', tiradas: [{ tipo: 'otra', formula: '2d8', etiqueta: 'daño evitado' }] }] },
  { version: '2014', id: 'subclase:sorcerer-storm-xge', rasgo: 'Heart of the Storm', nivel: 6, opciones: tipos(['relámpago', 'trueno'],
    (t) => `Las criaturas que elijas a 10 pies reciben la mitad de tu nivel de hechicero en daño de ${t}.`) },
];

/**
 * La regla del rasgo de esa ficha, por su id del compendio (en una dote, el de la dote). Si al coger la dote se eligió
 * una opción (`opcionElegida`), solo esa.
 */
export function reglaUsoDe(h: Pick<HabilidadPj, 'compendioId' | 'opcionElegida'>): ReglaUso | undefined {
  // [2014] Unstable Backlash: «roll on the Wild Magic table and immediately produce the effect rolled»
  const id = h.compendioId?.replace(/^(subclase:barbarian-wild-magic-tce:)unstable-backlash$/, '$1wild-surge');
  const r = REGLAS_USO.find((x) => id === (x.rasgo ? `${x.id}:${slugUso(x.rasgo)}` : x.id));
  if (!r || !h.opcionElegida) return r;
  const solo = r.opciones.filter((o) => o.nombre === h.opcionElegida);
  return solo.length ? { ...r, opciones: solo } : r;
}

/** La CD de la salvación de una opción: la suya, o 8 + competencia + la mejor de sus características. */
export function cdOpcion(op: OpcionUso, competencia: number, mod: Partial<Record<Caracteristica, number>>): number | undefined {
  if (op.salvacion?.cd !== undefined) return op.salvacion.cd;
  if (!op.cdDe?.length) return undefined;
  return 8 + competencia + Math.max(...op.cdDe.map((k) => mod[k] ?? 0));
}

/** El texto de una opción: el suyo o su párrafo «Nombre. …» en el rasgo. */
export const textoDeUso = (h: Pick<HabilidadPj, 'descripcion'>, op: OpcionUso): string =>
  op.texto ?? (h.descripcion ? textoDeOpcion(h.descripcion, op.nombre) : null) ?? '';

/** Una línea para la carta de la opción: sus dados delante y la primera frase de su texto, sin pasar de `max`. */
export function resumenDeUso(h: Pick<HabilidadPj, 'descripcion'>, op: OpcionUso, max = 110): string {
  const dados = (op.tiradas ?? []).filter((t) => t.tipo !== 'otra' || t.etiqueta).map((t) => `${t.formula}${t.etiqueta ? ` ${t.etiqueta}` : ''}`).join(' + ');
  const frase = textoDeUso(h, op).split(/(?<=\.)\s/)[0] ?? '';
  const corta = frase.length > max ? `${frase.slice(0, max - 1).replace(/\s+\S*$/, '')}…` : frase;
  return [dados, corta].filter(Boolean).join(' · ');
}

/** El rasgo con la opción elegida, para la tarjeta del registro: su nombre, su texto, sus dados y su salvación. */
export function conOpcion(h: HabilidadPj, op: OpcionUso, cd?: number): HabilidadPj {
  const texto = textoDeUso(h, op);
  const tiradas = [...(op.tiradas ?? [])];
  const salvacion: SalvacionHab | undefined = op.salvacion ? { ...op.salvacion, ...(cd !== undefined && !op.salvacion.cdConjuros ? { cd } : {}) } : undefined;
  // Con salvación, la tarjeta enseña su CD y además los dados del daño
  const mecanica = salvacion ? 'salvacion' : tiradas.length ? 'tirada' : 'texto';
  return { ...h, nombre: `${h.nombre}: ${op.nombre}`.slice(0, 80), descripcion: texto, mecanica, ...(tiradas.length ? { tiradas } : { tiradas: undefined }), salvacion };
}
