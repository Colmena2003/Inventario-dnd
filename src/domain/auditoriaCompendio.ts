// Auditoría de automatización del compendio: busca todo lo que el creador y la ficha aún dejan en texto cuando la
// regla pide elegir o añadir algo (una nota «Tamaño a elegir», un rasgo de subclase que dice «choose one of the
// following» sin menú, una nota que manda «añadirlo desde el compendio»). No arregla nada: hace la lista. El test
// auditoriaCompendio.test.ts la compara con la de pendientes conocidos (auditoriaCompendio.pendientes.json) para que
// ningún hueco nuevo pase sin verse y cada arreglo tache el suyo. El informe legible lo escribe scripts/auditoria.ts.

import { REPLICAR } from './planesArtifice';
import { IDIOMAS_SUBCLASE, idiomasDeNota } from './idiomas';
import { tieneConjurosRasgo } from './conjurosRasgo';
import { SECRETOS_MAGICOS } from './seleccionConjuros';
import { eleccionesDeNotas, NOTA_TAMANO, tamanosAElegir, type EleccionClase, type EntradaCompendio, type EntradaConjuro, type RasgoClase } from './compendio';
import { conjurosDeFrase, DOMINIO_VESTIGIO, tablasDeConjuros } from './conjurosSubclase';
import { REGLAS_TEXTO } from './decisiones';
import { REGLAS_USO } from './opcionesUso';
import { pasivasDelTexto } from './pasivasTexto';

/**
 * - `añadir-a-mano`: una nota que manda al jugador a añadir algo él mismo. Nunca debe haber ninguna.
 * - `nota-a-elegir`: una nota que dice que algo se elige (tamaño, idioma, resistencia…) y el creador no lo pide.
 * - `rasgo-con-eleccion`: el texto de un rasgo de clase o subclase pide elegir y no hay menú para ello.
 * - `solo-texto`: una raza, dote u opción que la app no aplica en nada (todo queda para la mesa).
 * - `siempre-preparado`: un rasgo dice que unos conjuros se tienen siempre preparados y la app no sabe cuáles (ni en
 *   una tabla ni nombrados en la frase: conjurosSubclase.ts, `conConjurosDeSubclase`), así que no llegan a la ficha.
 * - `sin-mecanica`: un rasgo de subclase da un arma propia o una pasiva sobre la curación o el daño de los conjuros
 *   y no lleva sus `mecanicas`, o fija tu CA sin armadura o sube tus PV máximos y no lleva sus `modificadores` (mecanicasRasgo.ts; se curan en scripts/5etools/mecanicasRasgos.ts).
 * - `objetivos-al-usar`: el rasgo solo pide elegir A QUIÉN afecta al usarlo («each creature of your choice»). No hay nada
 *   que elegir al crear el personaje: se marca en la mesa (el diálogo de aplicar de A2.8). No cuenta como hueco
 *   (decidido por la dueña el 2026-11-30), pero se apunta aparte para no perderlo de vista.
 */
export type TipoHueco = 'añadir-a-mano' | 'nota-a-elegir' | 'rasgo-con-eleccion' | 'solo-texto' | 'siempre-preparado' | 'sin-mecanica' | 'objetivos-al-usar';

/** Lo que cuenta como hueco: todo menos lo que se elige en la mesa al usarlo. */
export const esHueco = (h: Pick<Hueco, 'tipo'>) => h.tipo !== 'objetivos-al-usar';

export interface Hueco {
  /** Lo que lo identifica de una importación a otra: «raza:yuan-ti-mpmm|nota-a-elegir|tamaño a elegir: …». */
  clave: string;
  tipo: TipoHueco;
  version: string;
  /** «Yuan-Ti (raza)», «Draconic Bloodline 1 (subclase:sorcerer-draconic)». */
  donde: string;
  detalle: string;
  /** El texto entero de la entrada, para clasificarla (solo en `solo-texto`, cuyo detalle no dice nada). */
  texto?: string;
}

/**
 * ¿Afecta al combate? (A2.12) Salvaciones, daño, ataques, reacciones, CA, PV, resistencias, ventaja en ataques o
 * armas: eso va primero en PENDIENTE-AUTOMATIZAR.md, antes que idiomas, tamaño o herramientas.
 */
const COMBATE = /saving throw|salvaci[oó]n|\bdamage\b|\bda[nñ]o\b|attack roll|tirada de ataque|\battack\b|\bataque\b|\breaction\b|reacci[oó]n|hit points|puntos de golpe|armor class|\bAC\b|\bCA\b|resistance|resistencia|weapon|\barma\b|critical hit|cr[ií]tico/i;
export const esDeCombate = (h: Pick<Hueco, 'detalle' | 'texto'>) => COMBATE.test(`${h.detalle} ${h.texto ?? ''}`);

const A_MANO = /desde el compendio|añádel[oa]s?\b/i;
/** Rasgos de clase cuya elección ya tiene su propia etapa o bloque: los trucos y conjuros (etapa Conjuros) y el Experto. */
const CON_ETAPA = /^(spellcasting|pact magic|expertise)$/i;
const A_ELEGIR = /\ba elegir\b|\belige\b/i;
/** Frases de 5etools que piden al jugador escoger algo fijo al ganar el rasgo. */
const ELIGE_EN_TEXTO = /\bchoose (one|two|three|a damage type|an? (option|type))\b|\bone of the following\b|\bof your choice\b/i;

const normal = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

// A quién afecta: «each creature of your choice», «one ally of your choice», «choose one creature you can see»
const SER = String.raw`(?:creatures?|ally|allies|targets?|enemy|enemies|undead|humanoids?|beings?)`;
const OBJETIVO_ANTES = new RegExp(`\\b${SER}(?: (?:that|who) you can see)?\\s*$`, 'i');
const OBJETIVO_DESPUES = new RegExp(`^\\s+${SER}\\b`, 'i');

const OTRA_ELECCION = /choose each time|decide which/i;

const MENU_EN_CODIGO: ReadonlySet<string> = new Set([
  'clase:artificer-2024|replicate magic item', 'clase:bard|bardic versatility', 'clase:ranger|deft explorer', 'clase:fighter|martial versatility', 'clase:sorcerer|sorcerous versatility', 'clase:warlock|eldritch versatility',
]);

/**
 * Rasgos cuyo «elige» se decide en la mesa al usarlos o al descansar (qué opción de la Acción astuta, qué beneficio del
 * Tercer ojo, qué tierra del Círculo…), no al hacer la ficha. Decidido por la dueña el 2026-12-02 (C-6): cuentan
 * aparte, como los que solo eligen a quién afectan. Clave: «<clase o subclase>|<nivel>|<nombre en minúsculas>».
 */
export const ELIGE_AL_USAR: ReadonlySet<string> = new Set([
  'clase:monk-2024|10|self-restoration',
  'clase:paladin-2024|9|abjure foes',
  'clase:rogue-2024|2|cunning action',
  'clase:barbarian-2024|9|brutal strike',
  'subclase:artificer-battle-smith-tce|9|arcane jolt',
  'subclase:artificer-battle-smith-2024-efa|9|arcane jolt',
  'subclase:barbarian-giant-bgg|6|elemental cleaver',
  'subclase:ranger-swarmkeeper-tce|3|gathered swarm',
  'subclase:barbarian-beast-tce|6|bestial soul',
  'subclase:barbarian-giant-bgg|10|mighty impel',
  'subclase:barbarian-wild-heart-2024|3|rage of the wilds',
  'subclase:barbarian-wild-heart-2024|14|power of the wilds',
  'subclase:barbarian-world-tree-2024|14|travel along the tree',
  'subclase:bard-creation-tce|3|performance of creation',
  'subclase:bard-eloquence-tce|6|universal speech',
  'subclase:bard-spirits-2024-rhw|3|spirits from beyond',
  'subclase:bard-spirits-vrgr|6|spirit session',
  'subclase:cleric-arcana-2024-au|3|modify magic',
  "subclase:cleric-forge-xge|2|channel divinity: artisan's blessing",
  'subclase:cleric-knowledge-2024-frhof|3|mind magic',
  'subclase:cleric-knowledge|2|channel divinity: knowledge of the ages',
  'subclase:druid-dreams-xge|14|walker in dreams',
  'subclase:druid-land-2024|3|circle of the land spells',
  'subclase:druid-shepherd-xge|14|faithful summons',
  'subclase:druid-wildfire-tce|2|summon wildfire spirit',
  'subclase:monk-ascendant-dragon-ftd|11|aspect of the wyrm',
  "subclase:monk-mercy-2024|6|physician's touch",
  'subclase:bard-spirits-2024-rhw|3|channeler',
  "subclase:monk-mercy-tce|6|physician's touch",
  'subclase:paladin-noble-genies-2024-frhof|3|elemental smite',
  'subclase:ranger-fey-wanderer-2024|15|misty wanderer',
  'subclase:ranger-fey-wanderer-tce|15|misty wanderer',
  'subclase:rogue-mastermind-xge|9|insightful manipulator',
  'subclase:rogue-phantom-2024-rhw|3|whispers of the dead',
  'subclase:rogue-phantom-tce|3|whispers of the dead',
  'subclase:rogue-soulknife-2024|3|psychic whispers',
  'subclase:rogue-soulknife-tce|3|psionic power',
  'subclase:rogue-thief-2024|3|fast hands',
  'subclase:sorcerer-aberrant-2024|14|revelation in flesh',
  'subclase:sorcerer-aberrant-mind-tce|14|revelation in flesh',
  'subclase:sorcerer-clockwork-2024|18|clockwork cavalcade',
  'subclase:sorcerer-clockwork-soul-tce|18|clockwork cavalcade',
  'subclase:sorcerer-shadow-xge|6|hound of ill omen',
  'subclase:sorcerer-spellfire-2024-frhof|3|spellfire burst',
  'subclase:sorcerer-wild-magic-2024|18|tamed surge',
  'subclase:sorcerer-wild|1|wild magic surge',
  'subclase:warlock-archfey-2024|3|steps of the fey',
  'subclase:warlock-vestige-2024-au|14|semblance of life',
  'subclase:wizard-divination|10|the third eye',
  'subclase:wizard-diviner-2024|10|the third eye',
  'subclase:wizard-illusion|14|illusory reality',
  'subclase:wizard-illusionist-2024|14|illusory reality',
  'subclase:wizard-necromancer-2024-au|3|necromancy spellbook',
  'subclase:wizard-scribes-tce|14|one with the word',
  'subclase:wizard-scribes-tce|2|wizardly quill',
  'subclase:wizard-scribes-tce|6|manifest mind',
  'subclase:wizard-transmutation|14|master transmuter',
  'subclase:wizard-transmuter-2024-au|14|master transmuter',
  // Artesanía mágica (artífice 2014): la propiedad se elige cada vez que toca un objeto
  'clase:artificer|1|magical tinkering',
]);


/**
 * Si todo lo que el texto pide elegir es a quién afecta al usarlo: cada «of your choice» va tras una criatura, un
 * aliado o un objetivo, y cada «choose one» va delante de uno. Con «one of the following», un tipo de daño o algo más
 * que se decide cada vez, no.
 */
export function soloEligeObjetivos(texto: string): boolean {
  const t = texto.replace(/\s+/g, ' ');
  // Además de a quién, otra cosa cada vez: el tipo de daño (Heart of the Storm) o el de cañón (Eldritch Cannon)
  if (OTRA_ELECCION.test(t)) return false;
  const todas = [...t.matchAll(new RegExp(ELIGE_EN_TEXTO.source, 'gi'))];
  return todas.length > 0 && todas.every((m) => {
    const frase = m[0].toLowerCase();
    if (frase === 'of your choice') return OBJETIVO_ANTES.test(t.slice(Math.max(0, m.index! - 60), m.index));
    if (/^choose (one|two|three)$/.test(frase)) return OBJETIVO_DESPUES.test(t.slice(m.index! + m[0].length, m.index! + m[0].length + 30));
    return false;
  });
}

/**
 * Si la elección de un rasgo ya es un menú del creador: el de su mismo nombre («Metamagic») o uno que cambia en el
 * nivel del rasgo y del que habla su texto («Combat Superiority» y «Additional Maneuvers» son el menú «Maneuvers»;
 * «Arcane Shot», el de «Arcane Shots»).
 */
function conMenuDe(f: RasgoClase, elecciones: EleccionClase[] = []): boolean {
  return elecciones.some((e) => {
    if (normal(e.nombre) === normal(f.nombre)) return true;
    const singular = normal(e.nombre).replace(/s$/, '');
    return f.nivel in e.porNivel && normal(f.descripcion).includes(singular);
  });
}

const SIEMPRE = /always (?:have|has) [^.]*prepared/i;

/**
 * Frases de un rasgo que la app puede hacer sola con sus mecánicas: un arma propia («counts as a simple melee
 * weapon», «natural weapon») o una pasiva al curar o dañar con conjuros.
 */
/** Frases de un rasgo que cambian tu hoja mientras lo tienes: tu CA sin armadura o tus PV máximos. */
const MODIFICA = /your (?:base )?(?:Armor Class|AC) equals|your hit point maximum increases by/i;

const MECANICA = /counts as a simple (?:melee|ranged) weapon|manifest a natural weapon|unarmed strikes[^.]*damage type is \w+|psychic blade[^.]*traits|regains? additional hit points|regain hit points equal to 2 +|highest number possible for each die|add your (?:intelligence|wisdom|charisma) modifier to (?:the damage|one (?:\w+ or \w+ )?damage roll|that spell's damage)/i;
/**
 * Rasgos de subclase que cambian la hoja pero no con `modificadores`, porque los aplica su propio módulo (con test).
 * Clave: «<subclase>|<nivel>|<nombre en minúsculas>».
 */
export const APLICADO_EN_SU_MODULO: ReadonlyMap<string, string> = new Map([
  // Circle Forms (Luna 2024): VD máximo nivel/3 (compendioCriaturas.ts, limiteForma), CA 13 + SAB si es mayor que la de
  // la bestia (hoja.ts) y PV temporales del triple de su nivel de druida (formaSalvaje.ts, temporalesForma)
  ['subclase:druid-moon-2024|3|circle forms', 'formaSalvaje.ts'],
]);

/** La regla general («If another Cleric feature gives you spells that you always have prepared…»), no un conjuro concreto. */
const REGLA_GENERAL = /if another \w+ feature gives you spells|once you gain (?:a domain spell|access to)/i;

/** Si el rasgo da conjuros siempre preparados que la app no sabe poner en la ficha. */
function siempreSinAplicar(f: RasgoClase, conjuros: EntradaConjuro[], tablasEnSubclase: boolean): boolean {
  if (!SIEMPRE.test(f.descripcion) || REGLA_GENERAL.test(f.descripcion) || CON_ETAPA.test(f.nombre)) return false;
  if (tablasDeConjuros(f.descripcion).some((t) => !t.ampliada) || (/spells table/i.test(f.descripcion) && tablasEnSubclase)) return false;
  return !conjurosDeFrase(conjuros, f.descripcion).fichas.length;
}

/** Todos los huecos del compendio, ordenados por clave. */
export function huecosDeAutomatizacion(lista: EntradaCompendio[]): Hueco[] {
  const r: Hueco[] = [];
  const porVersion = new Map<string, EntradaConjuro[]>();
  const conjurosDe = (v: string) => {
    if (!porVersion.has(v)) porVersion.set(v, lista.filter((x): x is EntradaConjuro => x.categoria === 'conjuro' && x.version === v));
    return porVersion.get(v)!;
  };
  const siempre = (f: RasgoClase, version: string, id: string, donde: string, tablas = false) => {
    // Los que se eligen con su menú de conjuros (conjurosRasgo.ts: Conjuros insignia, Descubrimientos mágicos…)
    if (tieneConjurosRasgo(id, f.nombre, f.nivel)) return;
    // Los que dependen de lo que se elige en el creador (el dominio del vestigio del brujo de 2024)
    if (id === DOMINIO_VESTIGIO.sub && f.nombre === DOMINIO_VESTIGIO.rasgo && f.nivel === DOMINIO_VESTIGIO.nivel) return;
    if (siempreSinAplicar(f, conjurosDe(version), tablas)) r.push({ clave: `${id}|${f.nivel}|${normal(f.nombre)}|siempre`, tipo: 'siempre-preparado', version, donde, detalle: frase(f.descripcion, SIEMPRE) });
  };
  for (const x of lista) {
    if (x.categoria === 'raza' || x.categoria === 'dote' || x.categoria === 'trasfondo' || x.categoria === 'opcion') {
      const donde = `${x.nombre} (${x.categoria})`;
      for (const m of x.modificadores ?? []) {
        if (m.objetivo !== 'nota' || !m.texto) continue;
        // El tamaño a elegir ya lo pide el asistente (compendio.ts, tamanosAElegir)
        if (x.categoria === 'raza' && NOTA_TAMANO.test(m.texto.trim()) && tamanosAElegir(x).length) continue;
        // Los idiomas a elegir ya los piden el asistente y la ficha (idiomas.ts)
        if (idiomasDeNota(m.texto)) continue;
        // Herramientas, armas, pericias y la habilidad de una lista: el asistente las pide (compendio.ts, eleccionesDeNotas)
        if ((x.categoria === 'raza' || x.categoria === 'dote') && Object.keys(eleccionesDeNotas({ modificadores: [m] })).length) continue;
        const tipo: TipoHueco | null = A_MANO.test(m.texto) ? 'añadir-a-mano' : A_ELEGIR.test(m.texto) ? 'nota-a-elegir' : null;
        if (tipo) r.push({ clave: `${x.id}|${tipo}|${normal(m.texto)}`, tipo, version: x.version, donde, detalle: m.texto });
      }
      // Replicate Magic Item (2014) se abre en un menú con sus objetos, uno por infusión (planesArtifice.ts)
      if (x.categoria !== 'trasfondo' && x.automatizacion === 'texto' && x.id !== REPLICAR) r.push({ clave: `${x.id}|solo-texto`, tipo: 'solo-texto', version: x.version, donde, detalle: 'La app no aplica nada de esto', texto: x.descripcion });
    }
    if (x.categoria === 'clase') {
      // Los rasgos de clase cuya elección ya es un menú (Fighting Style, Pact Boon…) no cuentan
      for (const f of x.rasgos ?? []) if (!f.deSubclase) siempre(f, x.version, x.id, `${f.nombre} ${f.nivel} (${x.nombre})`);
      for (const f of x.rasgos ?? []) {
        if (f.deSubclase || f.mejora || CON_ETAPA.test(f.nombre) || conMenuDe(f, x.elecciones) || !ELIGE_EN_TEXTO.test(f.descripcion)) continue;
        // Las elecciones de clase escritas como reglas de texto (orden divina de 2024…: decisiones.ts, subDeClase)
        if (REGLAS_TEXTO.some((g) => g.sub === x.id && g.rasgo === f.nombre && g.nivel === f.nivel)) continue;
        if (REGLAS_USO.some((g) => g.id === x.id && g.rasgo === f.nombre && g.nivel === f.nivel)) continue;
        // La Jerga de ladrones de 2024 (y su otro idioma) la cuenta idiomas.ts
        if (x.id === 'clase:rogue-2024' && f.nombre === "Thieves' Cant") continue;
        // Lo que se elige con un menú que no está en el JSON: los planos del artífice (planesArtifice.ts), Deft Explorer (junto al terreno predilecto) y las «Versatility» de Tasha, que cambian algo al subir (cambiosNivel.ts)
        if (MENU_EN_CODIGO.has(`${x.id}|${normal(f.nombre)}`)) continue;
        // Conjuros a elegir de un rasgo (conjurosRasgo.ts) y los Secretos mágicos del bardo de 2014 (seleccionConjuros.ts)
        if (tieneConjurosRasgo(x.id, f.nombre, f.nivel) || (x.id === SECRETOS_MAGICOS.claseId && f.nombre === 'Magical Secrets')) continue;
        r.push({ clave: `${x.id}|${f.nivel}|${normal(f.nombre)}`, tipo: ELIGE_AL_USAR.has(`${x.id}|${f.nivel}|${normal(f.nombre)}`) || soloEligeObjetivos(f.descripcion) ? 'objetivos-al-usar' : 'rasgo-con-eleccion', version: x.version, donde: `${f.nombre} ${f.nivel} (${x.nombre})`, detalle: frase(f.descripcion) });
      }
      for (const s of x.subclases ?? []) {
        const tablas = s.rasgos.some((f) => tablasDeConjuros(f.descripcion).some((t) => !t.ampliada));
        for (const f of s.rasgos) siempre(f, s.version ?? x.version, s.id, `${f.nombre} ${f.nivel} (${s.id})`, tablas);
        for (const f of s.rasgos) {
          // También una pasiva fija del texto (competencias, resistencias, sentidos, velocidad: pasivasTexto.ts) sin sus modificadores
          const falta = (MECANICA.test(f.descripcion) && !f.mecanicas?.length) || ((MODIFICA.test(f.descripcion) || pasivasDelTexto(f.descripcion).length > 0) && !f.modificadores?.length);
          if (!falta) continue;
          // Las mecánicas que dependen de lo que se elige van en cada opción del menú (decisiones.ts)
          // (o en la ficha de su compañero, al añadirlo al bestiario: las modificaciones del Reanimador)
          if (REGLAS_TEXTO.some((g) => g.sub === s.id && g.rasgo === f.nombre && g.nivel === f.nivel && g.fijas?.every((o) => o.mecanicas?.length || o.enCompanero))) continue;
          // Lo que aplica su propio módulo, no los modificadores del rasgo
          if (APLICADO_EN_SU_MODULO.has(`${s.id}|${f.nivel}|${normal(f.nombre)}`)) continue;
          // Un rasgo que es una opción de un menú (Dreadnaught del Armorer de 2024): su mecánica va en esa opción
          if (REGLAS_TEXTO.some((g) => g.sub === s.id && g.nivel === f.nivel && g.fijas?.some((o) => o.nombre === f.nombre && o.mecanicas?.length))) continue;
          r.push({ clave: `${s.id}|${f.nivel}|${normal(f.nombre)}|mecanica`, tipo: 'sin-mecanica', version: s.version, donde: `${f.nombre} ${f.nivel} (${s.id})`, detalle: frase(f.descripcion, MECANICA.test(f.descripcion) ? MECANICA : MODIFICA) });
        }
        for (const f of s.rasgos) {
          if (!ELIGE_EN_TEXTO.test(f.descripcion) || conMenuDe(f, s.elecciones)) continue;
          if (REGLAS_TEXTO.some((g) => g.sub === s.id && g.rasgo === f.nombre && g.nivel === f.nivel)) continue;
          // La resistencia que se elige y se cambia va en un selector de la ficha (resistenciaVariable.ts)
          if (f.resistenciaVariable) continue;
          // Lo que se elige cada vez que se usa, en la tarjeta del rasgo (opcionesUso.ts)
          if (REGLAS_USO.some((g) => g.id === s.id && g.rasgo === f.nombre && g.nivel === f.nivel)) continue;
          if (tieneConjurosRasgo(s.id, f.nombre, f.nivel)) continue;
          // Los idiomas que da la subclase los cuenta idiomas.ts (IDIOMAS_SUBCLASE)
          if (IDIOMAS_SUBCLASE[s.id]?.rasgo === f.nombre && IDIOMAS_SUBCLASE[s.id].nivel === f.nivel && !/\bcantrip\b/i.test(f.descripcion)) continue;
          r.push({ clave: `${s.id}|${f.nivel}|${normal(f.nombre)}`, tipo: ELIGE_AL_USAR.has(`${s.id}|${f.nivel}|${normal(f.nombre)}`) || soloEligeObjetivos(f.descripcion) ? 'objetivos-al-usar' : 'rasgo-con-eleccion', version: s.version, donde: `${f.nombre} ${f.nivel} (${s.id})`, detalle: frase(f.descripcion) });
        }
      }
    }
  }
  return r.sort((a, b) => a.clave.localeCompare(b.clave));
}

/** La frase del texto que pide elegir, para el informe. */
function frase(texto: string, patron: RegExp = ELIGE_EN_TEXTO): string {
  const t = texto.replace(/\s+/g, ' ');
  const i = t.search(patron);
  return i < 0 ? t.slice(0, 160) : t.slice(Math.max(0, t.lastIndexOf('.', i) + 1), i + 140).trim();
}
