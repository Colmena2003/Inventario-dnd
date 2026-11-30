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
  { version: '2024', id: 'clase:barbarian-2024', rasgo: 'Brutal Strike', nivel: 9, opciones: [
    { nombre: 'Forceful Blow', tiradas: [dano('1d10')] }, { nombre: 'Hamstring Blow', tiradas: [dano('1d10')] }] },
  { version: '2024', id: 'subclase:barbarian-wild-heart-2024', rasgo: 'Rage of the Wilds', nivel: 3, opciones: parrafos('Bear', 'Eagle', 'Wolf') },
  { version: '2014', id: 'subclase:barbarian-giant-bgg', rasgo: 'Elemental Cleaver', nivel: 6, opciones: tipos(['ácido', 'frío', 'fuego', 'trueno', 'relámpago'],
    (t) => `El arma imbuida hace daño de ${t} y 1d6 de ${t} extra al impactar, y se puede lanzar (20/60 pies) y vuelve a la mano.`).map((o) => ({ ...o, tiradas: [dano('1d6', o.nombre.toLowerCase())] })) },
  { version: '2014', id: 'subclase:barbarian-beast-tce', rasgo: 'Infectious Fury', nivel: 10, opciones: [
    { nombre: 'Ataque forzado', texto: 'Si falla la salvación de SAB (CD 8 + CON + competencia), usa su reacción para atacar cuerpo a cuerpo a otra criatura que elijas.' },
    { nombre: 'Daño psíquico', texto: 'Si falla la salvación de SAB (CD 8 + CON + competencia), recibe 2d12 de daño psíquico.', tiradas: [dano('2d12', 'psíquico')] }] },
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
  // ── Guerrero ──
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
  // ── Pícaro (2024): Golpe astuto y los de Golpes taimados; cada uno cuesta dados del Ataque furtivo ──
  { version: '2024', id: 'clase:rogue-2024', rasgo: 'Cunning Strike', nivel: 5, opciones: [
    { nombre: 'Poison (1d6)', texto: `Salvación de CON (${SALV_PICARO}) o queda envenenado 1 minuto; repite al final de cada turno suyo. Hace falta un kit de envenenador.` },
    { nombre: 'Trip (1d6)', texto: `Si es Grande o menor, salvación de DES (${SALV_PICARO}) o queda derribado.` },
    { nombre: 'Withdraw (1d6)', texto: 'Justo después del ataque, te mueves hasta la mitad de tu velocidad sin provocar ataques de oportunidad.' }] },
  { version: '2024', id: 'clase:rogue-2024', rasgo: 'Devious Strikes', nivel: 14, opciones: [
    { nombre: 'Daze (2d6)', texto: `Salvación de CON (${SALV_PICARO}) o en su siguiente turno solo puede moverse, o una acción, o una acción adicional.` },
    { nombre: 'Knock Out (6d6)', texto: `Salvación de CON (${SALV_PICARO}) o queda inconsciente 1 minuto o hasta recibir daño; repite al final de cada turno suyo.` },
    { nombre: 'Obscure (3d6)', texto: `Salvación de DES (${SALV_PICARO}) o queda cegado hasta el final de su siguiente turno.` }] },
  { version: '2014', id: 'subclase:ranger-swarmkeeper-tce', rasgo: 'Gathered Swarm', nivel: 3, opciones: [
    { nombre: 'Picaduras', texto: 'El objetivo del ataque recibe 1d6 de daño perforante del enjambre.', tiradas: [dano('1d6', 'perforante')] },
    { nombre: 'Arrastrarlo', texto: 'Salvación de FUE con tu CD de conjuros o el enjambre lo mueve hasta 15 pies en horizontal, hacia donde elijas.' },
    { nombre: 'Moverte', texto: 'El enjambre te mueve 5 pies en horizontal, hacia donde elijas.' }] },
  // ── Hechicero ──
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
  { version: '2014', id: 'subclase:sorcerer-storm-xge', rasgo: 'Heart of the Storm', nivel: 6, opciones: tipos(['relámpago', 'trueno'],
    (t) => `Las criaturas que elijas a 10 pies reciben la mitad de tu nivel de hechicero en daño de ${t}.`) },
];

/**
 * La regla del rasgo de esa ficha, por su id del compendio (en una dote, el de la dote). Si al coger la dote se eligió
 * una opción (`opcionElegida`), solo esa.
 */
export function reglaUsoDe(h: Pick<HabilidadPj, 'compendioId' | 'opcionElegida'>): ReglaUso | undefined {
  const r = REGLAS_USO.find((x) => h.compendioId === (x.rasgo ? `${x.id}:${slugUso(x.rasgo)}` : x.id));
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

/** El rasgo con la opción elegida, para la tarjeta del registro: su nombre, su texto, sus dados y su salvación. */
export function conOpcion(h: HabilidadPj, op: OpcionUso, cd?: number): HabilidadPj {
  const texto = op.texto ?? (h.descripcion ? textoDeOpcion(h.descripcion, op.nombre) : null) ?? '';
  const tiradas = [...(op.tiradas ?? [])];
  const salvacion: SalvacionHab | undefined = op.salvacion ? { ...op.salvacion, ...(cd !== undefined && !op.salvacion.cdConjuros ? { cd } : {}) } : undefined;
  // Con salvación, la tarjeta enseña su CD y además los dados del daño
  const mecanica = salvacion ? 'salvacion' : tiradas.length ? 'tirada' : 'texto';
  return { ...h, nombre: `${h.nombre}: ${op.nombre}`.slice(0, 80), descripcion: texto, mecanica, ...(tiradas.length ? { tiradas } : { tiradas: undefined }), salvacion };
}
