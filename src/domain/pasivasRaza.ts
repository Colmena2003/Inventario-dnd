// Lo que una raza hace siempre, sin pulsar nada, y el importador no trae como dato: la ventaja contra quedar hechizado,
// envenenado o asustado, las velocidades «equal to your walking speed», la intuición de las marcas (+1d4), la constitución
// poderosa, el ataque sorpresa… Los rasgos que se usan van aparte (usosRaza.ts y efectosOrigen.ts).
//
// El rasgo de raza de la ficha es uno solo con la descripción entera, así que aquí se lee de su texto, partido en rasgos: vale
// para los personajes ya hechos y para las dos ediciones. Lo que se repite en muchas razas con la misma frase lo lee
// `deFrase`; lo que es de un solo rasgo está en `TABLA`, por su nombre en inglés, como en pasivasNivel.ts.

import { nota, ventaja } from './piezasRasgo';
import { bonoCompetencia, nivelTotal } from './reglas';
import { norm } from './texto';
import type { Caracteristica, Habilidad, HabilidadPj, Modificador, ObjetivoMod, Personaje, TipoArmadura } from './tipos';
import { bloquesDeRaza, rasgosDeRaza, type BloqueRaza } from './usosRaza';

type RasgoRaza = Pick<HabilidadPj, 'id' | 'nombre' | 'tipo' | 'descripcion' | 'modificadores' | 'opcionElegida'>;

/** El rasgo de raza entero: ni los que se separaron de él ni los de otra cosa. */
export const esRaza = (h: Pick<HabilidadPj, 'id' | 'tipo'>) => h.tipo === 'raza' && !h.id.includes('~');

// La hoja se calcula muchas veces por segundo: cada texto se parte una sola vez
const LEIDOS = new Map<string, BloqueRaza[]>();
function bloques(texto: string | undefined): BloqueRaza[] {
  if (!texto) return [];
  let r = LEIDOS.get(texto);
  if (!r) {
    r = bloquesDeRaza(texto);
    if (LEIDOS.size > 400) LEIDOS.clear();
    LEIDOS.set(texto, r);
  }
  return r;
}

/** El rasgo con ese nombre que le da su raza, si lo tiene (dentro del texto de la raza o como rasgo suelto en la ficha). */
export function rasgoRacial(p: Pick<Personaje, 'habilidades'>, nombre: RegExp): string | null {
  for (const h of p.habilidades ?? []) {
    if (h.tipo !== 'raza') continue;
    if (nombre.test(norm(h.nombre))) return h.nombre;
    const b = esRaza(h) ? bloques(h.descripcion).find((x) => nombre.test(norm(x.nombre))) : undefined;
    if (b) return b.nombre;
  }
  return null;
}

// ── Las frases que se repiten ────────────────────────────────────────

const CONDICION: Record<string, string> = {
  charmed: 'hechizado', frightened: 'asustado', poisoned: 'envenenado', paralyzed: 'paralizado', stunned: 'aturdido',
};
const CAR: Record<string, Caracteristica> = { strength: 'fue', dexterity: 'des', constitution: 'con', intelligence: 'int', wisdom: 'sab', charisma: 'car' };
const ABREV: Record<Caracteristica, string> = { fue: 'FUE', des: 'DES', con: 'CON', int: 'INT', sab: 'SAB', car: 'CAR' };
const lista = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`);

/** Lo que solo vale un rato («While shifted…», «Until the transformation ends…») no es de siempre. */
const DE_UN_RATO = /^(?:while|when|until|for (?:that|the) duration|during|once|if|these wings)\b|\bfor the duration\b|\bwhile shifted\b/i;
const VEL: Record<string, 'vel:volar' | 'vel:nadar' | 'vel:trepar'> = { fly: 'vel:volar', flying: 'vel:volar', swim: 'vel:nadar', swimming: 'vel:nadar', climb: 'vel:trepar', climbing: 'vel:trepar' };

/** Lo que dice una frase suelta de la raza que vale siempre. */
export function deFrase(frase: string): Modificador[] {
  if (DE_UN_RATO.test(frase)) return [];
  const r: Modificador[] = [];
  // «advantage on saving throws against being charmed or frightened», «…to avoid or end the poisoned condition»
  const contra = /advantage on saving throws (?:you make )?(?:against|to avoid or end) ([^.]*?)(?=,? and (?:you|magic|immunity)\b|\.|$)/i.exec(frase);
  if (contra) {
    for (const [en, es] of Object.entries(CONDICION)) if (new RegExp(`\\b${en}\\b`, 'i').test(contra[1])) r.push({ objetivo: 'ventaja', texto: `salvaciones contra quedar ${es}` });
    if (/\bpoison\b/i.test(contra[1])) r.push({ objetivo: 'ventaja', texto: 'salvaciones contra veneno' });
    if (/\bdisease\b/i.test(contra[1])) r.push({ objetivo: 'ventaja', texto: 'salvaciones contra enfermedades' });
    if (/\bspells\b/i.test(contra[1])) r.push({ objetivo: 'ventaja', texto: 'salvaciones contra conjuros' });
  }
  // «advantage on all Wisdom and Charisma saving throws» (sin decir contra qué: todas) o «…against spells / against magic»
  const cars = /advantage on (?:all )?((?:(?:strength|dexterity|constitution|intelligence|wisdom|charisma)(?:,? and |, )?)+) saving throws(?: against (spells|magic))?/i.exec(frase);
  if (cars) {
    const ks = Object.entries(CAR).filter(([en]) => new RegExp(en, 'i').test(cars[1])).map(([, k]) => k);
    const de = cars[2] ? ` contra ${/spells/i.test(cars[2]) ? 'conjuros' : 'la magia'}` : '';
    r.push({ objetivo: 'ventaja', texto: `salvaciones de ${lista(ks.map((k) => ABREV[k]))}${de}`, ...(de ? {} : { aplicaA: ks.map((k): ObjetivoMod => `salv:${k}`) }) });
  }
  if (/advantage on death saving throws/i.test(frase)) r.push(ventaja('salvaciones de muerte', 'salv:muerte'));
  if (/advantage on strength-based ability checks and strength saving throws/i.test(frase)) r.push(ventaja('pruebas y salvaciones de FUE', 'prueba:fue', 'hab:atletismo', 'salv:fue'));
  if (/magic can't put you to sleep/i.test(frase)) r.push(nota(NO_DUERME));
  const vel = /\b(fly|flying|swim|swimming|climb|climbing) speed equal to your (?:walking )?speed/i.exec(frase);
  if (vel) r.push({ objetivo: VEL[vel[1].toLowerCase()], texto: 'caminar' });
  return r;
}

/** Lo que deja puesto Feline Agility hasta que pase un turno sin moverse, y la forma de un cambiante (Shifting). */
export const AGILIDAD_GASTADA = 'Agilidad felina gastada';
export const FORMA_BESTIAL = 'Forma bestial';

export const NO_DUERME = 'La magia no puede dormirle';

// ── Lo de un solo rasgo ──────────────────────────────────────────

interface Contexto { nivel: number; pb: number; h: RasgoRaza; texto: string }
interface Def { nombre: RegExp; mods: (x: Contexto) => Modificador[] }

const CAMBIA_AL_DESCANSAR = 'Tras cada descanso largo: competencia con 1 arma o herramienta a elegir';
const mas1d4 = (...habs: Habilidad[]): Modificador[] => habs.map((x) => ({ objetivo: `hab:${x}` as const, dado: '1d4' }));
const D4_CON = (que: string) => nota(`+1d4 también en las pruebas con ${que}`);
/** Las que Tireless Precision deja elegir. */
const PRECISION: Habilidad[] = ['arcanos', 'historia', 'investigacion', 'medicina', 'interpretacion', 'juegoDeManos'];

const TABLA: Def[] = [
  // «When you make a … check, you can roll a d4 and add the number rolled» (las marcas del dragón, 2014)
  { nombre: /^artisan's intuition$/, mods: () => [...mas1d4('arcanos'), D4_CON('herramientas de artesano')] },
  { nombre: /^cunning intuition$/, mods: () => mas1d4('interpretacion', 'sigilo') },
  { nombre: /^deductive intuition$/, mods: () => mas1d4('investigacion', 'perspicacia') },
  { nombre: /^ever hospitable$/, mods: () => [...mas1d4('persuasion'), D4_CON('útiles de cervecero o utensilios de cocinero')] },
  { nombre: /^gifted scribe$/, mods: () => [...mas1d4('historia'), D4_CON('útiles de calígrafo')] },
  { nombre: /^hunter's intuition$/, mods: () => mas1d4('percepcion', 'supervivencia') },
  { nombre: /^intuitive motion$/, mods: () => [...mas1d4('acrobacias'), D4_CON('vehículos terrestres')] },
  { nombre: /^medical intuition$/, mods: () => [...mas1d4('medicina'), D4_CON('útiles de herborista')] },
  { nombre: /^sentinel's intuition$/, mods: () => mas1d4('perspicacia', 'percepcion') },
  { nombre: /^warder's intuition$/, mods: () => [...mas1d4('investigacion'), D4_CON('herramientas de ladrón')] },
  { nombre: /^wild intuition$/, mods: () => mas1d4('tratoConAnimales', 'naturaleza') },
  { nombre: /^windwright's intuition$/, mods: () => [...mas1d4('acrobacias'), D4_CON('herramientas de navegante')] },
  // Vedalken: «with the chosen skill or tool, roll a d4». La elegida es la competencia que lleva el propio rasgo
  { nombre: /^tireless precision$/, mods: ({ h }) => [...mas1d4(...PRECISION.filter((x) => h.modificadores?.some((m) => m.objetivo === 'compHab' && m.texto === x))), D4_CON(h.modificadores?.map((m) => m.objetivo === 'nota' && m.texto?.match(/^Competencia con (?!\d)(.+)$/)?.[1]).find(Boolean) || 'la herramienta elegida')] },
  { nombre: /^incisive sense$/, mods: () => [ventaja('pruebas de Investigación y Perspicacia', 'hab:investigacion', 'hab:perspicacia')] },
  { nombre: /^surprise attack$/, mods: () => [{ objetivo: 'danoExtra', texto: '2d6', condicion: 'si aún no ha tenido un turno en este combate' }] },
  { nombre: /^long-limbed$/, mods: () => [nota('En su turno, sus ataques cuerpo a cuerpo llegan 5 pies más lejos')] },
  { nombre: /^spider climb$/, mods: ({ nivel }) => (nivel >= 3 ? [nota('Anda por paredes y techos con las manos libres')] : []) },
  { nombre: /^earth walk$/, mods: () => [nota('El terreno difícil no le frena andando por el suelo')] },
  { nombre: /^timberwalk$/, mods: () => [nota('Las plantas y la maleza no mágicas no le frenan; desventaja para quien siga su rastro')] },
  { nombre: /^powerful build$/, mods: ({ texto }) => (/grappled/i.test(texto) ? [{ objetivo: 'ventaja', texto: 'pruebas para soltarse de un agarre' }] : []) },
  { nombre: /^amorphous$/, mods: () => [{ objetivo: 'ventaja', texto: 'pruebas para agarrar o soltarse de un agarre' }, nota('Cabe por un hueco de 1 pulgada si no lleva nada encima')] },
  { nombre: /^sunlight sensitivity$/, mods: () => [{ objetivo: 'desventaja', texto: 'ataques y Percepción visual a pleno sol' }] },
  { nombre: /^mirthful leaps$/, mods: () => [nota('Al saltar suma 1d8 pies')] },
  { nombre: /^halfling nimbleness$/, mods: () => [nota('Puede moverse a través del espacio de criaturas más grandes')] },
  { nombre: /^naturally stealthy$/, mods: () => [nota('Sigilo natural: puede esconderse tras una criatura más grande')] },
  { nombre: /^mask of the wild$/, mods: () => [nota('Puede esconderse con solo ocultación ligera de la naturaleza (follaje, lluvia, niebla)')] },
  { nombre: /^keen smell$/, mods: () => [{ objetivo: 'ventaja', texto: 'Percepción, Supervivencia e Investigación con el olfato' }] },
  { nombre: /^labyrinthine recall$/, mods: () => [{ objetivo: 'ventaja', texto: 'Supervivencia para orientarse o seguir rastros' }] },
  { nombre: /^expert duplication$/, mods: () => [{ objetivo: 'ventaja', texto: 'pruebas para hacer una copia exacta de un escrito o una pieza' }] },
  { nombre: /^speech of beast and leaf$/, mods: () => [{ objetivo: 'ventaja', texto: 'pruebas de CAR con bestias y plantas' }] },
  { nombre: /^artificer's lore$/, mods: () => [nota('Historia sobre objetos mágicos, alquímicos o técnicos: suma el doble de su competencia')] },
  { nombre: /^stonecunning$/, mods: ({ texto }) => (/history/i.test(texto) ? [nota('Afinidad con la piedra: competencia doble en Historia sobre trabajos de piedra')] : []) },
  { nombre: /^firearms mastery$/, mods: () => [nota('Armas de fuego: ignora la recarga y no tiene desventaja a distancia larga')] },
  { nombre: /^black blood healing$/, mods: () => [nota('Al gastar dados de golpe, repite los 1 y los 2')] },
  { nombre: /^unpredictable movement$/, mods: () => [nota('Al tirar iniciativa sin desventaja, puede moverse ya hasta la mitad de su velocidad')] },
  { nombre: /^secondary arms$/, mods: () => [nota('Brazos secundarios: sujetan un objeto pequeño o un arma ligera')] },
  // [MPMM] «You can add your proficiency bonus to your initiative rolls»
  { nombre: /^hare-trigger$/, mods: ({ pb }) => [{ objetivo: 'iniciativa', valor: pb }] },
  { nombre: /^equine build$/, mods: () => [nota('Trepar con manos y pies le cuesta 4 pies de más por cada pie, en vez de 1')] },
  { nombre: /^(?:amphibious|child of the sea)$/, mods: () => [nota('Respira en el aire y bajo el agua')] },
  { nombre: /^hold breath$/, mods: ({ texto }) => [nota(`Aguanta la respiración ${/an? hour|1 hour/i.test(texto) ? '1 hora' : '15 minutos'}`)] },
  { nombre: /^unending breath$/, mods: () => [nota('Aguanta la respiración sin límite mientras no esté incapacitado')] },
  { nombre: /^deathless nature$/, mods: ({ texto }) => (/need to breathe/i.test(texto) ? [nota('No necesita respirar')] : []) },
  { nombre: /^sleepless$/, mods: () => [nota('No duerme: sigue consciente en los descansos largos')] },
  { nombre: /^tireless$/, mods: () => [nota('Ni la sed, ni el hambre ni la asfixia le agotan')] },
  { nombre: /^(?:limited telepathy|psionic mind)$/, mods: () => [nota('Telepatía a 30 pies con quien vea y entienda algún idioma')] },
  { nombre: /^silent speech$/, mods: () => [nota('Telepatía a 30 pies, con una criatura cada vez y un idioma en común')] },
  { nombre: /^thri-kreen telepathy$/, mods: () => [nota('Telepatía a 120 pies con quien quiera')] },
  { nombre: /^mimicry$/, mods: () => [nota('Imita sonidos y voces: se descubre con Perspicacia (CD 8 + competencia + CAR)')] },
  { nombre: /^trunk$/, mods: () => [nota('La trompa alcanza 5 pies: coge, empuja, abre y golpea sin armas, pero no lleva armas ni escudos')] },
  // Lo que cambia tras cada trance o descanso largo; la habilidad se elige en la ficha (elegirRaza.ts)
  { nombre: /^(?:trance|astral trance)$/, mods: ({ texto }) => (/two proficiencies/i.test(texto) ? [nota('Tras cada trance: competencia con 2 armas o herramientas a elegir hasta el siguiente')] : /one weapon or tool/i.test(texto) ? [nota(CAMBIA_AL_DESCANSAR)] : []) },
  { nombre: /^astral knowledge$/, mods: () => [nota(CAMBIA_AL_DESCANSAR)] },
  { nombre: /^feral pounce$/, mods: () => [nota('Una vez por turno, un golpe desarmado al Atacar hace su daño y además empuja')] },
];

// ── Todo junto ──────────────────────────────────────────────────────

const frases = (b: BloqueRaza): string[] => {
  // «Choose one of the following options: • Nimble Climber…»: lo que se elige no es de todos
  const elige = /\bchoose one\b/i.test(b.texto);
  return b.texto.split(/\n+/).flatMap((linea) => {
    if (elige && /^\s*•/.test(linea)) return [];
    // Sin el título («Brave. You have advantage…»)
    return linea.replace(/^\s*•\s*/, '').split(/(?<=\.)\s+/);
  });
};

/** «Variant Feature (Choose 1). Skill Versatility. … Swim. …»: los rasgos entre los que elige un semielfo con sangre de un linaje. */
export function opcionesVariante(texto: string | undefined): { nombre: string; texto: string }[] {
  const zona = /Variant Feature \(Choose 1\)\.\s+([\s\S]*?)(?=\n\nLanguages\.|$)/.exec(texto ?? '')?.[1];
  return (zona ?? '').split(/\n\n+/).flatMap((x) => { const m = /^([A-Z][\w' ]{2,40})\.\s+([\s\S]+)$/.exec(x.trim()); return m ? [{ nombre: m[1], texto: m[2] }] : []; });
}

/** Lo que da siempre el rasgo de raza y aún no lleva puesto, con el nombre del rasgo del que sale. */
export function modsPasivasRaza(p: Pick<Personaje, 'clases'>, h: RasgoRaza): (Modificador & { origen: string })[] {
  if (!esRaza(h) || !h.descripcion) return [];
  const clave = (m: Modificador) => `${m.objetivo}|${norm(m.texto ?? '')}|${m.dado ?? ''}`;
  // Lo que ya trae el compendio (o alguien escribió a mano en la ficha) no se repite
  const ya = new Set((h.modificadores ?? []).map(clave));
  const nivel = nivelTotal(p as Personaje);
  const usables = new Set(rasgosUsables(h.descripcion));
  const r: (Modificador & { origen: string })[] = [];
  const poner = (origen: string, mods: Modificador[]) => {
    for (const m of mods) {
      const k = clave(m);
      if (ya.has(k) || (m.texto && yaDicha(h, m))) continue;
      ya.add(k);
      r.push({ ...m, origen });
    }
  };
  // De lo que se elige, solo lo elegido (elegirRaza.ts)
  const variantes = opcionesVariante(h.descripcion).map((v) => v.nombre).filter((n) => n !== h.opcionElegida);
  for (const b of bloques(h.descripcion)) {
    if (variantes.includes(b.nombre)) continue;
    for (const f of frases(b)) {
      // En un rasgo que se usa, solo la ventaja de siempre (Fearless): su vuelo o su velocidad son de cuando se usa
      poner(b.nombre, deFrase(f).filter((m) => !usables.has(b.nombre) || m.objetivo === 'ventaja'));
    }
    const def = TABLA.find((x) => x.nombre.test(norm(b.nombre)));
    if (def) poner(b.nombre, def.mods({ nivel, pb: bonoCompetencia(nivel), h, texto: b.texto }));
  }
  return r;
}

const USABLES = new Map<string, string[]>();
function rasgosUsables(texto: string): string[] {
  let r = USABLES.get(texto);
  if (!r) {
    r = rasgosDeRaza(texto).map((u) => u.nombre);
    if (USABLES.size > 400) USABLES.clear();
    USABLES.set(texto, r);
  }
  return r;
}

/** Una nota que el compendio ya trae, con más palabras («La magia no puede dormirle; descansa…») o con el mismo rótulo («Sigilo natural: …»). */
function yaDicha(h: RasgoRaza, m: Modificador): boolean {
  if (m.objetivo !== 'nota') return false;
  const rotulo = norm(m.texto!).split(':')[0];
  return !!h.modificadores?.some((x) => x.objetivo === 'nota' && norm(x.texto ?? '').startsWith(rotulo));
}

// ── Lo que miran otras partes ───────────────────────────────────────

/** [5e] «Magic can't put you to sleep». */
export const noLeDuermeLaMagia = (p: Pick<Personaje, 'habilidades'>): string | null => {
  for (const h of p.habilidades ?? []) {
    if (h.tipo !== 'raza') continue;
    const b = bloques(h.descripcion).find((x) => /magic can't put you to sleep/i.test(x.texto));
    if (b) return b.nombre;
  }
  return null;
};

/** [5e] «You count as one size larger when determining your carrying capacity»: carga el doble. */
export const cuentaComoMayor = (p: Pick<Personaje, 'habilidades'>): string | null => {
  for (const h of p.habilidades ?? []) {
    if (h.tipo !== 'raza') continue;
    const b = bloques(h.descripcion).find((x) => /count as one size larger when determining your carrying/i.test(x.texto));
    if (b) return b.nombre;
  }
  return null;
};

/**
 * Las alas de la raza que no valen con la armadura puesta: «You can't use this flying speed if you're wearing medium or heavy
 * armor» (hadas, búhos, aarakocra) o «while you aren't wearing heavy armor» (el tiefling alado).
 */
export function alasPlegadas(p: Pick<Personaje, 'habilidades'>, armadura: TipoArmadura | undefined): string | null {
  if (armadura !== 'media' && armadura !== 'pesada') return null;
  for (const h of p.habilidades ?? []) {
    if (!esRaza(h)) continue;
    const b = bloques(h.descripcion).find((x) => /flying speed/i.test(x.texto)
      && (/can't use this flying speed if you're wearing medium or heavy armor/i.test(x.texto) || (armadura === 'pesada' && /while you aren't wearing heavy armor/i.test(x.texto))));
    if (b) return b.nombre;
  }
  return null;
}

/** [2014] El enano: «Your speed is not reduced by wearing heavy armor». Devuelve el nombre del rasgo, si lo tiene. */
export function sinFrenoPesada(p: Pick<Personaje, 'habilidades'>): string | null {
  for (const h of p.habilidades ?? []) {
    if (!esRaza(h)) continue;
    const b = bloques(h.descripcion).find((x) => /speed is not reduced by wearing heavy armor/i.test(x.texto));
    if (b) return b.nombre;
  }
  return null;
}

/** [2014] Aspect of the Beast, el oso: «Your carrying capacity… is doubled». Está aquí porque se mira junto a lo de arriba. */
export const osoFuerte = (p: Pick<Personaje, 'habilidades'>): boolean => !!p.habilidades?.some((h) => /^(?:aspecto de la bestia|aspect of the beast): (?:bear|oso)$/.test(norm(h.nombre)));
