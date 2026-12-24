// Qué hace la app con cada dote del compendio, para docs/creador/COBERTURA-DOTES.md. Lo que se puede leer se lee (la entrada,
// el rasgo en la ficha, su receta y qué módulos la nombran); lo que queda a mano se escribe aquí, con su razón. No se usa en la
// app: solo en scripts/cobertura-dotes.ts y en su prueba.
import { readFileSync, readdirSync } from 'node:fs';
import { DOTES, con, dote, receta } from './dotePrueba';
import type { EntradaDote } from './compendio';
import { norm } from './texto';

type Ed = '2014' | '2024';

const AFECTA_AL_MOVER = 'mover la ficha: se arrastra en el mapa';
/** Una parte con números o con efecto en la partida que hay que hacer a mano. La clave es «edición Nombre». */
export const A_MANO: Record<string, string> = {
  '2014 Aberrant Dragonmark': 'el defecto y el aspecto de la marca se escriben a mano',
  '2014 Alert': 'la ventaja que da al atacante la condición Invisible no se quita sola; la de estar escondido o a oscuras, sí',
  '2014 Cartomancer': 'el conjuro cargado en la carta se lanza eligiéndolo en la lista',
  '2014 Chef': 'el 1d8 de más de la comida y las golosinas se tiran con su botón; quién come lo decide la mesa',
  '2024 Chef': 'el 1d8 de más de la comida y las golosinas se tiran con su botón; quién come lo decide la mesa',
  '2014 Cohort of Chaos': 'los vientos y el campo disruptor no siguen a la ficha en el mapa',
  '2014 Dungeon Delver': 'la app no distingue las trampas: la ventaja y la resistencia las aplica el Máster',
  '2014 Healer': 'el punto de golpe al estabilizar con el botiquín',
  '2014 Mounted Combatant': 'la app no lleva monturas: sale como recordatorio',
  '2024 Mounted Combatant': 'la app no lleva monturas: sale como recordatorio',
  '2014 Orcish Fury': 'el ataque de reacción tras Relentless Endurance se hace desde la barra',
  '2014 Ritual Caster': 'los rituales que se encuentran después se añaden desde el compendio',
  '2024 Ritual Caster': 'Quick Ritual (lanzar un ritual con su tiempo normal, una vez al día)',
  '2014 Rune Shaper': 'las runas se eligen al coger la dote; cambiarlas al subir de nivel se hace en la ficha',
  '2014 Skulker': 'esconderse con poca luz y la luz tenue en Percepción salen como recordatorio',
  '2014 Squire of Solamnia': 'el coste de montar: la app no lleva monturas',
  '2014 Telekinetic': `${AFECTA_AL_MOVER}; los 30 pies de más de Mage Hand`,
  '2024 Telekinetic': `${AFECTA_AL_MOVER}; los 30 pies de más de Mage Hand`,
  '2024 Boon of Exquisite Radiance': 'que lo que matas no pueda volver como muerto viviente',
  '2024 Boon of Fluid Forms': 'la forma (bestia, humanoide o monstruosidad de hasta desafío 10) la pone el Máster; el botón la anuncia',
  '2024 Boon of Revelry': 'que quien baila no pueda lanzar conjuros verbales, y que el daño no rompa la concentración',
  '2024 Boon of Spell Recall': 'el 1d4 se tira con su botón después de lanzar, y él devuelve el espacio',
  '2024 Boon of the Bright Sun': 'disipar la oscuridad mágica y dar los PV temporales cada turno se pulsan',
  '2024 Boon of the Night Spirit': 'la forma sombría se enciende y se apaga a mano según la luz',
  '2024 Child of the Sun': 'que el daño no rompa la concentración de Faerie Fire lanzado sin espacio',
  '2024 Cloying Mists': 'los 5 pies menos de velocidad de los enemigos dentro de la niebla',
  '2024 Crafter': 'el objeto de Fast Crafting se añade desde el compendio',
  '2024 Elemental Familiar': 'la resistencia que gana el familiar',
  '2024 Enclave Magic': 'que Beast Sense sin espacio no pida concentración',
  '2024 Familiar Friend': 'que el familiar esté a 5 pies lo comprueba quien pulsa',
  '2024 Greater Mark of Finding': 'el alcance doble de Hunter’s Mark sin espacio y quitar la invisibilidad',
  '2024 Mark of Handling': 'que Animal Friendship y Speak with Animals valgan también con monstruosidades',
  '2024 Mist Walker': 'las Raíces envenenadas se pulsan: la app no cuenta los días en un sitio',
  '2024 Otherworldly Familiar': 'la resistencia y el paso entre objetos del familiar',
  '2024 Potent Dragonmark': 'sin espacios de conjuro no tiene efecto en la app',
  '2024 Soothing Familiar': 'tratar los 1 y 2 al curar como 3: depende de dónde esté el familiar',
  '2024 Street Justice': 'la CD de escapar de cadenas y cuerdas',
  '2024 Vampire’s Plaything': 'la poción o el antitoxina de cada descanso se añade desde el compendio',
  '2024 Zhentarim Ruffian': 'la ventaja de los aliados en la iniciativa la marca cada uno',
};
/** Todo lo que tiene números se aplica; lo que queda es interpretar o narrar. */
export const NARRA: Record<string, string> = {
  '2014 Actor': 'imitar voces y sonidos', '2024 Actor': 'imitar voces y sonidos',
  '2014 Artificer Initiate': 'usar las herramientas como foco', '2014 Dual Wielder': 'desenvainar dos armas a la vez',
  '2014 Keen Mind': 'saber el norte, la hora y recordar', '2014 Linguist': 'escribir en clave', '2014 Observant': 'leer los labios',
  '2014 Telepathic': 'hablar por telepatía', '2014 War Caster': 'lanzar con las manos ocupadas', '2024 War Caster': 'lanzar con las manos ocupadas',
  '2024 Aberrant Anatomy': 'aguantar la respiración', '2024 Boon of Communication': 'entender idiomas y la telepatía',
  '2024 Enchantment Adept': 'lanzar sin componentes', '2024 Illusion Adept': 'lanzar sin componentes',
  '2024 Gathered Whispers': 'lanzar sin componentes', '2024 Harper Agent': 'ayudar desde 30 pies', '2024 Living Shadow': 'lanzar sin componentes',
};

const LARGO = /[\n|]+/g;
const corto = (t: string) => t.replace(LARGO, ' ').trim();
const unir = (l: (string | false | 0 | undefined)[], sep = '; ') => l.filter(Boolean).join(sep);
const clave = (x: EntradaDote) => `${x.version} ${x.nombre.replace(/'/g, '’')}`;

let codigo: (readonly [string, string])[] | undefined;
/** Los módulos del dominio que tienen una regla con ese nombre. */
function modulosDe(nombre: string): string[] {
  codigo ??= readdirSync('src/domain').filter((f) => /\.ts$/.test(f) && !/\.test\.|Prueba|auditoria|^tipos|^texto/.test(f))
    .map((f) => [f.replace('.ts', ''), readFileSync(`src/domain/${f}`, 'utf8').toLowerCase().replace(/\\'/g, "'")] as const);
  const n = norm(nombre).replace(/[.*+?()]/g, '\\$&'), re = new RegExp(`[\\^(:|'"]${n}[)|$'"@]`);
  return codigo.filter(([, t]) => re.test(t)).map(([f]) => f);
}

export interface FilaDote { ed: Ed; nombre: string; fuente: string; tipo: string; pide: string; elige: string; usos: string; botones: string; siempre: string; estado: 'Completa' | 'Completa, con parte narrada' | 'Parcial' | 'Solo descrita'; queda: string }

export function filaDote(x: EntradaDote): FilaDote {
  const ed = x.version as Ed, e5 = con(x.nombre, ed, { nivel: 5 }), e20 = con(x.nombre, ed, { nivel: 20 });
  const r = receta(e20), ops = r ? (r.opciones?.length ? r.opciones : [r as unknown as { texto?: string; pendiente?: unknown }]) : [];
  const u5 = dote(e5).usosMax, u20 = dote(e20).usosMax;
  const conj = x.conjuros ?? [], eligeConj = conj.some((c) => c.conjuros.some((y) => 'elige' in y));
  const notas = x.modificadores.filter((m) => m.objetivo === 'nota' && /^(?:competencia|pericia|aprende|sabe) /i.test(m.texto ?? '')).map((m) => m.texto!);
  const elige = unir([
    x.eleccion && 'característica', x.eligeHabilidades && `${x.eligeHabilidades} ${x.oHerramientas ? 'habilidades o herramientas' : 'habilidades'}`,
    (x.eligeResistencia || x.resistenciaVariable) && 'tipo de daño', x.eligeOpcion && corto(x.eligeOpcion.titulo).toLowerCase(),
    conj.length > 1 && 'lista de conjuros', eligeConj && 'conjuros', conj.some((c) => Array.isArray(c.car) && c.car.length > 1) && 'característica de lanzamiento',
    // Las notas «Competencia con…» y «Aprende/Sabe…» las leen competenciasEquipo.ts e idiomas.ts; las de «a elegir» salen con su menú
    ...notas.filter((t) => /a elegir/.test(t)).map((t) => (/idioma/i.test(t) ? 'idioma' : /instrumento/i.test(t) ? 'instrumento' : /herramienta/i.test(t) ? 'herramienta' : /arma/i.test(t) ? 'armas' : 'pericia')),
  ], ', ');
  const mods = [...new Set(x.modificadores.filter((m) => m.objetivo !== 'nota').map((m) => m.objetivo))];
  const modulos = modulosDe(x.nombre);
  const siempre = unir([mods.length > 0 && mods.join(', '), notas.length > 0 && 'competencias o idiomas', conj.length > 0 && 'conjuros en la ficha', modulos.length > 0 && modulos.map((m) => `\`${m}\``).join(' ')]);
  const k = clave(x), porPaso = ops.some((o) => (o as { pendiente?: unknown }).pendiente);
  const queda = unir([A_MANO[k], !A_MANO[k] && porPaso && 'un paso que la app anuncia al usarla (casi siempre, mover la ficha en el mapa)', NARRA[k]]);
  const algo = !!(siempre || ops.length || elige);
  return {
    ed, nombre: x.nombre, fuente: x.fuente ?? '', tipo: x.tipoDote ?? '', pide: corto(x.prerrequisito ?? ''), elige,
    usos: u20 ? `${u5 === u20 ? u20 : `${u5 ?? 0} a ${u20}`}${dote(e20).recarga ? `, ${dote(e20).recarga!.toLowerCase()}` : ''}` : '',
    botones: ops.map((o) => corto(o.texto ?? x.nombre)).join(', '), siempre,
    estado: !algo ? 'Solo descrita' : A_MANO[k] || porPaso ? 'Parcial' : NARRA[k] ? 'Completa, con parte narrada' : 'Completa', queda,
  };
}

/** Los nombres que están en las dos ediciones, los que solo están en una y los repetidos dentro de la misma. */
export function nombresDotes() {
  const de = (ed: Ed) => DOTES.filter((x) => x.version === ed).map((x) => x.nombre);
  const n14 = new Map(de('2014').map((n) => [norm(n).replace(/-/g, ' '), n])), l24 = de('2024'), k24 = l24.map((n) => norm(n).replace(/-/g, ' '));
  const enDos = l24.filter((_, i) => n14.has(k24[i]));
  const solo14 = [...n14].filter(([k]) => !k24.includes(k)).map(([, n]) => n);
  const repetidas = (['2014', '2024'] as const).flatMap((ed) => de(ed).filter((n, i, l) => l.indexOf(n) !== i).map((n) => `${n} (${ed})`));
  return { enDos, solo14, solo24: l24.length - enDos.length, repetidas };
}

export function documentoCobertura(): string {
  const filas = DOTES.map(filaDote).sort((a, b) => a.ed.localeCompare(b.ed) || a.nombre.localeCompare(b.nombre, 'en'));
  const { enDos, solo14, solo24, repetidas } = nombresDotes();
  const cuenta = (ed: Ed) => { const l = filas.filter((f) => f.ed === ed), n = (s: string) => l.filter((f) => f.estado === s).length;
    return `| ${ed} | ${l.length} | ${n('Completa')} | ${n('Completa, con parte narrada')} | ${n('Parcial')} | ${n('Solo descrita')} |`; };
  const tabla = (ed: Ed) => ['| Dote | Fuente y tipo | Requisitos | Se elige | Usos | Botones | Dónde actúa | Estado | Qué queda a mano |', '|---|---|---|---|---|---|---|---|---|',
    ...filas.filter((f) => f.ed === ed).map((f) => `| **${f.nombre}** | ${unir([f.fuente, f.tipo], ', ')} | ${f.pide} | ${f.elige} | ${f.usos} | ${f.botones} | ${f.siempre} | ${f.estado} | ${f.queda} |`)];
  return [
    '# Cobertura de las dotes', '',
    '> Generado por `npx tsx scripts/cobertura-dotes.ts`. No editar a mano: lo que queda a mano se escribe en `src/domain/coberturaDotesPrueba.ts`.', '',
    '- **Completa**: la app pide lo que haya que elegir y aplica o tira todo lo que tiene números.',
    '- **Completa, con parte narrada**: lo mismo, y lo que falta es interpretación.',
    '- **Parcial**: queda un paso con efecto en la partida que hace una persona; la última columna dice cuál.',
    '- **Usos**: a nivel 5 y a nivel 20, con una característica de prueba. **Dónde actúa**: lo que cambia en la hoja y los módulos de `src/domain/` con su regla.', '',
    '| Edición | Dotes | Completas | Con parte narrada | Parciales | Solo descritas |', '|---|---|---|---|---|---|', cuenta('2014'), cuenta('2024'), '',
    '## Nombres', '',
    `- En las dos ediciones, con reglas distintas y guardadas por separado (${enDos.length}): ${enDos.join(', ')}.`,
    `- Solo en 2014 (${solo14.length}): ${solo14.join(', ')}.`,
    `- Solo en 2024: ${solo24}.`,
    `- Repetidas dentro de una edición: ${repetidas.length ? repetidas.join(', ') : 'ninguna'}.`, '',
    '## 2014', '', ...tabla('2014'), '', '## 2024', '', ...tabla('2024'), '',
  ].join('\n');
}
