// Los rasgos pasivos de nivel 7 a 20 que la app aplica sola: resistencias, inmunidades, ventajas, lo que dan mientras otro
// rasgo está activo (Full of Stars con la Forma estelar, Song of Victory con el Canto de la hoja) y lo que cambia una regla
// (Elusive: nadie le ataca con ventaja; más objetos sintonizados; no perder la concentración por el daño). 5etools no trae
// sus números: cada uno está leído del compendio de su edición. Se reconocen por el nombre del rasgo, así que valen también
// para los personajes ya hechos.

import { DUENO } from './usoTexto';
import { DANO_CONJUROS } from './actor';
import { EFECTO_ESTELAR } from './circulosDruida';
import { edicionPj, type Edicion } from './ediciones';
import { caracteristica, modsPersonaje, type ModActivo } from './efectos';
import { nivelDeRasgo } from './mecanicasRasgo';
import { todoMenos } from './opcionesSubclase';
import { menteDeHierro } from './pasivasDote';
import { nota, ventaja } from './piezasRasgo';
import { equipadoEn, FURIA, MAX_SINTONIZADOS, modificador } from './reglas';
import { norm } from './texto';
import type { Caracteristica, EfectoTemporal, Estado, HabilidadPj, Modificador, Personaje, PlantillaEfecto } from './tipos';

interface Contexto {
  mod: (k: Caracteristica) => number;
  /** ¿Lleva puesto ese efecto? */
  activo: (...nombres: string[]) => boolean;
  /** Los pies de visión en la oscuridad que ya le dan su raza o lo que lleva. */
  vision: () => number;
  /** El tipo de su armadura puesta. */
  armadura?: string;
  sintonizados: number;
  concentrado: boolean;
}

interface Pasiva { nombre: RegExp; ed?: Edicion; /** De qué clase o subclase, si otro rasgo se llama igual. */ de?: RegExp; mods: (x: Contexto) => Modificador[] }

const resiste = (...tipos: string[]): Modificador[] => tipos.map((texto) => ({ objetivo: 'resistencia', texto }));
const inmune = (...tipos: string[]): Modificador[] => tipos.map((texto) => ({ objetivo: 'inmunidad', texto }));
const inmuneA = (...condiciones: string[]): Modificador[] => condiciones.map((texto) => ({ objetivo: 'inmuneCondicion', texto }));
export const FISICO = ['contundente', 'perforante', 'cortante'];
const FISICO_NO_MAGICO = FISICO.map((t) => `${t} (no mágico)`);

/** Mortal Bulwark (Juramento de los Vigilantes 20): su efecto, y a quién ataca con ventaja mientras dura. */
export const BALUARTE_MORTAL = 'Baluarte mortal';
export const DE_OTRO_PLANO = new Set<string>(['aberracion', 'celestial', 'elemental', 'feerico', 'infernal']);

/** Purity of Spirit (2014), con las palabras que entiende apuntar.ts. */
export const PUREZA = 'Te atacan con desventaja aberraciones, celestiales, elementales, feéricos, infernales y muertos vivientes; no pueden hechizarle, asustarle ni poseerle';

/** En Furia y sin armadura pesada, que en 2014 la deja sin efecto. */
const furioso = ({ activo, armadura }: Contexto) => activo(FURIA) && armadura !== 'pesada';

const PASIVAS: Pasiva[] = [
  // [2024] Wondrous Alteration, mientras dure Alter Self; los 2d6 del golpe, en desarmado.ts
  { nombre: /^wondrous alteration$/, ed: '2024', mods: ({ activo }) => [
    ...(activo('Adaptación acuática') ? [nota('Bajo el agua, puede correr como acción adicional')] : []),
    ...(activo('Otro aspecto') ? [ventaja('pruebas de Engaño', 'hab:engano')] : []),
    ...(activo('Armas naturales') ? [ventaja('mantener la concentración', 'salv:concentracion')] : []),
  ] },
  // Siempre
  { nombre: /^nature's ward$/, ed: '2014', mods: () => [...inmune('veneno'), ...inmuneA('envenenado'), nota('Elementales y feéricos no pueden hechizarle ni asustarle')] },
  { nombre: /^nature's ward$/, ed: '2024', mods: () => inmuneA('envenenado') },
  { nombre: /^fungal body$/, mods: () => [...inmuneA('cegado', 'ensordecido', 'asustado', 'envenenado'), nota('Los críticos contra él cuentan como golpes normales')] },
  { nombre: /^saint of forge and fire$/, mods: ({ armadura }) => [...inmune('fuego'), ...(armadura === 'pesada' ? resiste(...FISICO_NO_MAGICO) : [])] },
  { nombre: /^avatar of battle$/, ed: '2014', mods: () => resiste(...FISICO_NO_MAGICO) },
  { nombre: /^supernatural resistance$/, de: /paladin/, mods: () => resiste(...FISICO_NO_MAGICO) },
  { nombre: /^emissary of redemption$/, mods: () => resiste('todo el daño') },
  { nombre: /^spell resistance$/, de: /wizard/, mods: () => [ventaja('salvaciones contra conjuros'), ...resiste(DANO_CONJUROS)] },
  { nombre: /^inured to undeath$/, mods: () => [...resiste('necrótico'), nota('No le pueden bajar los PV máximos')] },
  { nombre: /^necrotic husk$/, ed: '2024', mods: ({ activo }) => (activo('Forma de pavor') ? inmune('necrótico') : resiste('necrótico')) },
  { nombre: /^thought shield$/, mods: () => resiste('psíquico') },
  { nombre: /^wind soul$/, mods: () => [...inmune('relámpago', 'trueno'), { objetivo: 'vel:volar', valor: 60, fijar: true }] },
  { nombre: /^feral senses$/, ed: '2024', mods: () => [{ objetivo: 'sentido:ciega', valor: 30, fijar: true }] },
  { nombre: /^inspiring commander$/, mods: () => inmuneA('hechizado', 'asustado') },
  { nombre: /^ancient might$/, mods: () => [...inmuneA('agotamiento')] },
  { nombre: /^hungering might$/, mods: ({ mod }) => [{ objetivo: 'salv:con', valor: Math.max(1, mod('sab')) }] },
  { nombre: /^unyielding spirit$/, mods: () => [ventaja('salvaciones contra Paralizado y Aturdido')] },
  { nombre: /^beguiling twist$/, mods: () => [ventaja('salvaciones contra Hechizado y Asustado')] },
  { nombre: /^aura of hate$/, mods: ({ mod }) => [{ objetivo: 'dano:cac', valor: Math.max(1, mod('car')) }] },
  { nombre: /^soul of artifice$/, ed: '2014', mods: ({ sintonizados }) => (sintonizados ? [{ objetivo: 'salv:todas', valor: sintonizados }] : []) },
  { nombre: /^tokens of the departed$/, ed: '2024', mods: () => [ventaja('salvaciones de muerte y de CON, con una baratija del alma', 'salv:muerte', 'salv:con')] },
  { nombre: /^survivor$/, ed: '2024', de: /fighter/, mods: () => [ventaja('salvaciones de muerte', 'salv:muerte'), nota('En una salvación de muerte, de 18 a 20 cuenta como un 20')] },
  { nombre: /^foe slayer$/, ed: '2014', mods: ({ mod }) => (mod('sab') > 0 ? [{ objetivo: 'danoExtra', texto: String(mod('sab')), condicion: 'una vez por turno, contra un enemigo predilecto' }] : []) },
  // Trepar y nadar a su velocidad, en las dos ediciones (lo que suma a caminar, en pasivasClase.ts)
  { nombre: /^roving$/, mods: () => (['vel:trepar', 'vel:nadar'] as const).map((objetivo) => ({ objetivo, texto: 'caminar' })) },
  // [2014] «You gain a swimming speed of 40 feet, and you can breathe underwater»
  { nombre: /^gift of the sea$/, mods: () => [{ objetivo: 'vel:nadar', valor: 40, fijar: true }, nota('Respira bajo el agua')] },
  // [2024] «you gain a Swim Speed equal to your Speed»
  { nombre: /^aquatic affinity$/, mods: () => [{ objetivo: 'vel:nadar', texto: 'caminar' }] },
  // [2014] «climbing no longer costs you extra movement»; [2024] «a Climb Speed equal to your Speed»
  { nombre: /^second-story work$/, ed: '2014', mods: ({ mod }) => [{ objetivo: 'vel:trepar', texto: 'caminar' }, ...(mod('des') > 0 ? [nota(`Salta ${mod('des')} pies más de largo con carrerilla`)] : [])] },
  { nombre: /^second-story work$/, ed: '2024', mods: () => [{ objetivo: 'vel:trepar', texto: 'caminar' }, nota('Salta con su Destreza en vez de con su Fuerza')] },
  { nombre: /^psychic defenses$/, mods: () => [...resiste('psíquico'), ventaja('salvaciones contra Hechizado y Asustado')] },
  { nombre: /^necromancy spellbook$/, mods: () => resiste('necrótico') },
  { nombre: /^dance virtuoso$/, mods: () => [ventaja('pruebas de Interpretación en las que baile')] },
  { nombre: /^vigilant defender$/, mods: () => [nota('Un ataque de oportunidad en cada turno de los demás, sin gastar la reacción')] },
  { nombre: /^land's stride$/, mods: () => [ventaja('salvaciones contra plantas mágicas que estorban el paso, como Entangle')] },
  // [2024] «You gain proficiency in the Arcana and Nature skills»
  { nombre: /^arcane archer lore$/, ed: '2024', mods: () => ['arcanos', 'naturaleza'].map((texto) => ({ objetivo: 'compHab', texto })) },
  // 2014: siempre bajo Protection from Evil and Good
  { nombre: /^purity of spirit$/, mods: () => [nota(PUREZA)] },
  // Lo que da mientras tiene otro rasgo activo
  { nombre: /^stormborn$/, de: /cleric/, mods: () => [{ objetivo: 'vel:volar', texto: 'caminar' }, nota('Volar: solo al aire libre')] },
  { nombre: /^full of stars$/, mods: ({ activo }) => (activo(...Object.values(EFECTO_ESTELAR)) ? resiste(...FISICO) : []) },
  { nombre: /^song of victory$/, mods: ({ activo, mod }) => (activo('Canto de la hoja') ? [{ objetivo: 'dano:cac', valor: Math.max(1, mod('int')) }] : []) },
  { nombre: /^durable magic$/, mods: ({ concentrado }) => (concentrado ? [{ objetivo: 'ca', valor: 2 }, { objetivo: 'salv:todas', valor: 2 }] : []) },
  { nombre: /^superior dread$/, mods: ({ activo }) => (activo('Forma de pavor') ? [...resiste(...FISICO), { objetivo: 'vel:volar', texto: 'caminar' }] : []) },
  { nombre: /^stride of the elements$/, mods: ({ activo }) => (activo('Sintonía elemental') ? (['vel:volar', 'vel:nadar'] as const).map((objetivo) => ({ objetivo, texto: 'caminar' })) : []) },
  // Las opciones elegidas en un rasgo de subclase («Título: Opción», opcionesSubclase.ts)
  { nombre: /^(?:espiritu totemico|totem spirit): (?:bear|oso)$/, mods: (x) => (furioso(x) ? todoMenos('psíquico') : []) },
  { nombre: /^(?:espiritu totemico|totem spirit): (?:elk|alce)$/, mods: (x) => (furioso(x) ? [{ objetivo: 'vel:caminar', valor: 15 }] : []) },
  { nombre: /^(?:espiritu totemico|totem spirit): (?:tiger|tigre)$/, mods: (x) => (furioso(x) ? [nota('Salta 10 pies más de largo y 3 más de alto')] : []) },
  { nombre: /^(?:aspecto de la bestia|aspect of the beast): (?:bear|oso)$/, mods: () => [ventaja('pruebas de FUE para empujar, tirar, levantar o romper'), nota('Carga el doble')] },
  { nombre: /^(?:aspecto de la bestia|aspect of the beast): (?:eagle|aguila)$/, mods: () => [nota('Ve con detalle a 1 milla, y la luz tenue no le da desventaja en Percepción')] },
  { nombre: /^(?:vinculo totemico|totemic attunement): (?:eagle|aguila)$/, mods: (x) => (furioso(x) ? [{ objetivo: 'vel:volar', texto: 'caminar' }, nota('Cae si acaba el turno en el aire')] : []) },
  { nombre: /^(?:alma de la tormenta|storm soul): sea$/, mods: () => [...resiste('relámpago'), { objetivo: 'vel:nadar', valor: 30, fijar: true }, nota('Respira bajo el agua')] },
  { nombre: /^(?:tacticas defensivas|defensive tactics): steel will$/, mods: () => [ventaja('salvaciones contra Asustado')] },
  { nombre: /^(?:aspecto de lo salvaje|aspect of the wilds): (?:owl|buho)$/, mods: ({ vision }) => { const ya = vision(); return [ya ? { objetivo: 'sentido:oscuridad', valor: ya + 60, fijar: true } : { objetivo: 'sentido:oscuridad', valor: 60 }]; } },
  { nombre: /^(?:aspecto de lo salvaje|aspect of the wilds): (?:panther|pantera)$/, mods: () => [{ objetivo: 'vel:trepar', texto: 'caminar' }] },
  { nombre: /^(?:aspecto de lo salvaje|aspect of the wilds): salmon$/, mods: () => [{ objetivo: 'vel:nadar', texto: 'caminar' }] },
  // El alcance de más ya lo cuenta la hoja (golpesDeRasgo.ts)
  { nombre: /^demiurgic colossus$/, mods: ({ activo }) => (activo(FURIA) ? [nota('En Furia: tamaño Grande o Enorme, si cabe')] : []) },
  // [2014 y 2024] «You have Immunity to the Charmed and Frightened conditions while your Rage is active»
  { nombre: /^mindless rage$/, mods: ({ activo }) => (activo(FURIA) ? inmuneA('hechizado', 'asustado') : []) },
  { nombre: /^chemical mastery$/, mods: () => [...resiste('ácido', 'veneno'), ...inmuneA('envenenado')] },
];

const deClase = (h: Pick<HabilidadPj, 'tipo' | 'conjuro'>) => !h.conjuro && h.tipo !== 'raza' && h.tipo !== 'dote';
/** El rasgo de clase o subclase con ese nombre (en inglés, como en el compendio), si lo tiene. */
export const rasgoDe = (p: Pick<Personaje, 'habilidades'>, nombre: RegExp, de?: RegExp): HabilidadPj | undefined =>
  p.habilidades?.find((h) => deClase(h) && nombre.test(norm(h.nombre)) && (!de || !h.compendioId || de.test(h.compendioId)));

/**
 * [2014] Vigilant Defender (caballero 18): «a special reaction that you can take once on every creature's turn, except your
 * turn… only to make an opportunity attack». Mientras no haya atacado ya en ese turno, le vale aunque no tenga reacción.
 */
export function vigilante(e: Estado, id: string): boolean {
  const p = e.personajes.find((x) => x.id === id), enc = e.encuentro;
  if (!p || !enc?.activo || enc.turno === id || !rasgoDe(p, /^vigilant defender$/)) return false;
  return !(e.registro ?? []).some((x) => x.tipo === 'tirada' && !!x.ataque && x.quien === id && x.fecha >= (enc.turnoDesde ?? 0));
}

/** Los modificadores de sus pasivas de nivel alto, con el nombre del rasgo como origen. */
export function modsPasivasNivel(e: Estado, p: Personaje, ed: Edicion): ModActivo[] {
  const r: ModActivo[] = [];
  let mods: ModActivo[] | undefined;
  for (const h of p.habilidades ?? []) {
    if (!deClase(h)) continue;
    const n = norm(h.nombre);
    const x = PASIVAS.find((y) => y.nombre.test(n) && (!y.ed || y.ed === ed) && (!y.de || !h.compendioId || y.de.test(h.compendioId)));
    if (!x) continue;
    const lista = x.mods({
      mod: (k) => modificador(caracteristica(p, (mods ??= modsPersonaje(e, p)), k).total),
      vision: () => Math.max(0, ...(mods ??= modsPersonaje(e, p)).flatMap((m) => (m.objetivo === 'sentido:oscuridad' && m.fijar ? [m.valor ?? 0] : []))),
      activo: (...nombres) => !!p.efectos?.some((ef) => nombres.includes(ef.nombre)),
      armadura: equipadoEn(e, p.id, 'armadura', 0)?.armadura?.tipo,
      sintonizados: e.objetos.filter((o) => o.sintonizado && o.propietario.tipo === 'personaje' && o.propietario.id === p.id).length,
      concentrado: e.personajes.some((q) => q.efectos?.some((ef) => ef.concentracion && (ef.lanzadorId ?? q.id) === p.id)) || !!e.instancias?.some((i) => i.efectos?.some((ef) => ef.concentracion && ef.lanzadorId === p.id)),
    });
    // Lo que el importador ya le puso (resistencias leídas de su texto) no se repite
    r.push(...lista.filter((m) => !h.modificadores?.some((y) => y.objetivo === m.objetivo && y.texto === m.texto)).map((m) => ({ ...m, origen: h.nombre, objetoId: `pasiva:${h.id}` })));
  }
  return r;
}

// ── Lo que cambia una regla ──────────────────────────────────────────

/** [5e] Elusive: «no attack roll has advantage against you while you aren't incapacitated»; Trance of Order, mientras dura. */
export const sinVentajaContra = (p: Pick<Personaje, 'habilidades' | 'efectos'>, incapacitado: boolean): string | null =>
  (incapacitado ? undefined : rasgoDe(p, /^elusive$/)?.nombre) ?? p.efectos?.find((ef) => ef.modificadores.some((m) => m.objetivo === 'sinVentajaContra'))?.nombre ?? null;

/** Cuántos objetos mágicos puede tener sintonizados: 3, y más para el artífice y el ladrón de 2024. */
export function maxSintonizados(e: Estado, personajeId: string): number {
  const p = e.personajes.find((x) => x.id === personajeId);
  if (!p) return MAX_SINTONIZADOS;
  if (rasgoDe(p, /^magic item master$/)) return 6;
  if (rasgoDe(p, /^(?:magic item savant|advanced artifice)$/)) return 5;
  return rasgoDe(p, /^magic item adept$/) || (edicionPj(e, p) === '2024' && rasgoDe(p, /^use magic device$/)) ? 4 : MAX_SINTONIZADOS;
}

/**
 * El daño no le hace perder la concentración en ese conjuro: Focused Conjuration (conjuración) y Relentless Hunter (Hunter's
 * Mark), y Boon of the Iron Mind con todos. `escuela`: la del conjuro, en español como en su ficha.
 */
export function concentracionFirme(p: Pick<Personaje, 'habilidades' | 'efectos'>, conjuro: string): string | null {
  const hierro = menteDeHierro(p);
  if (hierro) return hierro;
  const suyo = p.habilidades?.find((h) => h.conjuro && norm(h.nombre) === norm(conjuro));
  const foco = rasgoDe(p, /^focused conjuration$/);
  if (foco && /^conj/.test(norm(suyo?.conjuro?.escuela ?? ''))) return foco.nombre;
  // [2024] Child of the Sun (el Faerie Fire sin espacio) y Boon of Revelry: «taking damage doesn't break your Concentration on it»
  if (p.efectos?.some((x) => x.concentracion && x.firme && norm(x.nombre) === norm(conjuro))) return 'Child of the Sun';
  const fiesta = norm(conjuro) === "otto's irresistible dance" ? p.habilidades?.find((h) => h.tipo === 'dote' && norm(h.nombre) === 'boon of revelry') : undefined;
  if (fiesta) return fiesta.nombre;
  const caza = rasgoDe(p, /^relentless hunter$/);
  return caza && /^(?:hunter's mark|marca del cazador)$/.test(norm(conjuro)) ? caza.nombre : null;
}

/** El d20 no baja de lo que le haga llegar a su Fuerza: Indomitable Might, «you can use that score in place of the total». */
export function fuerzaIndomable(p: Pick<Personaje, 'habilidades'>, ed: Edicion): { origen: string; salvaciones: boolean } | null {
  const h = rasgoDe(p, /^indomitable might$/);
  return h ? { origen: h.nombre, salvaciones: ed === '2024' } : null;
}

/** Lo que le devuelve los PV al empezar o acabar su turno sin que lo use: Survivor del campeón y Protective Spirit. */
export function regeneraciones(e: Estado, p: Personaje, pvMax: number): { id: string; nombre: string; momento: 'inicio' | 'fin'; formula: string }[] {
  const con = () => modificador(caracteristica(p, modsPersonaje(e, p), 'con').total);
  const r: ReturnType<typeof regeneraciones> = [];
  if (p.pvActual <= 0) return r;
  const campeon = rasgoDe(p, /^survivor$/, /fighter/);
  // «No more than half of your hit points left» (2014) y Bloodied (2024) son lo mismo
  if (campeon && p.pvActual <= Math.floor(pvMax / 2)) r.push({ id: campeon.id, nombre: campeon.nombre, momento: 'inicio', formula: String(Math.max(1, 5 + con())) });
  const espiritu = rasgoDe(p, /^protective spirit$/);
  if (espiritu && p.pvActual < pvMax / 2) r.push({ id: espiritu.id, nombre: espiritu.nombre, momento: 'fin', formula: `1d6+${Math.floor(nivelDeRasgo(p, espiritu) / 2)}` });
  return r;
}

// ── No caer a 0 PV ───────────────────────────────────────────────────

export interface NoCae {
  habilidadId: string;
  nombre: string;
  /** Con cuántos PV se queda. */
  pv: number;
  /** De qué rasgo sale el uso (el suyo o el que paga: el ki) y cuántos tiene a tope. */
  pagaDe: { habilidadId: string; max: number; recarga: string };
  /** El efecto que le queda (la forma gaseosa). */
  deja?: PlantillaEfecto;
}

/** Gaseous Form con lo que cambia la dote: vuela a 20 pies y recupera 10 PV al empezar cada turno. */
const FORMA_NIEBLA: PlantillaEfecto = {
  nombre: 'Forma gaseosa', duracion: { tipo: 'tiempo', segundos: 3600 }, porTurno: { momento: 'inicio', formula: '10', cura: true },
  modificadores: [
    { objetivo: 'vel:volar', valor: 20, fijar: true }, { objetivo: 'velocidadMax', valor: 20 },
    ...(['contundente', 'perforante', 'cortante'] as const).map((texto) => ({ objetivo: 'resistencia' as const, texto })), { objetivo: 'inmuneCondicion', texto: 'derribado' },
    { objetivo: 'ventaja', texto: 'salvaciones de Fuerza, Destreza y Constitución', aplicaA: ['salv:fue', 'salv:des', 'salv:con'] },
    { objetivo: 'nota', texto: 'No ataca, no lanza conjuros, no habla ni usa objetos; pasa por rendijas de 1 pulgada' },
  ],
};

/**
 * [5e] «When you are reduced to 0 hit points and are not killed outright, you can drop to 1 hit point instead»: el primero
 * que pueda usar. Los que no gastan nada más ni piden decidir se aplican solos, como Relentless Endurance.
 */
const NO_CAE = /^(relentless endurance|aguante incansable|resistencia implacable|resistencia incansable|boon of misty escape)$/;
/** ¿Lo resuelve solo la app al caer a 0 PV? (para la lista de lo que falta por hacer). */
export const evitaCaer = (h: Pick<HabilidadPj, 'nombre'>) => NO_CAE.test(norm(h.nombre));

export const PROTECTORES = 'Don de los protectores';
export const PROTECTORES_USADO = 'Don de los protectores usado';

/**
 * El efecto que lleva encima y no le deja caer: Death Ward («the target instead drops to 1 Hit Point, and the spell ends»)
 * o su nombre en el Libro de las sombras de un brujo (Gift of the Protectors), si nadie lo ha gastado desde su descanso largo.
 */
export function noCaeDeEfecto(e: Estado, p: Pick<Personaje, 'efectos'>): { efecto: EfectoTemporal; pv: number } | null {
  for (const efecto of p.efectos ?? []) {
    const pv = efecto.modificadores.find((m) => m.objetivo === 'noCae')?.valor ?? (norm(efecto.nombre) === 'death ward' ? 1 : null);
    if (pv == null) continue;
    if (efecto.nombre === PROTECTORES && e.personajes.find((q) => q.id === efecto.lanzadorId)?.efectos?.some((x) => x.nombre === PROTECTORES_USADO)) continue;
    return { efecto, pv };
  }
  return null;
}

export function noCaeCon(p: Personaje, pvMax: number): NoCae | null {
  const queda = (h: HabilidadPj, max = 1) => (h.usos ?? h.usosMax ?? max) > 0;
  const suyo = (h: HabilidadPj, pv: number): NoCae => ({ habilidadId: h.id, nombre: h.nombre, pv, pagaDe: { habilidadId: h.id, max: h.usosMax ?? 1, recarga: h.recarga ?? 'Descanso largo' } });
  const raza = p.habilidades?.find((h) => evitaCaer(h) && !/^boon/.test(norm(h.nombre)));
  if (raza && queda(raza)) return suyo(raza, 1);
  // [2024] «you can instead drop to 1 Hit Point and cast Gaseous Form without expending a spell slot»
  const niebla = p.habilidades?.find((h) => !h.conjuro && norm(h.nombre) === 'boon of misty escape');
  if (niebla && queda(niebla)) return { ...suyo(niebla, 1), deja: FORMA_NIEBLA };
  const centinela = rasgoDe(p, /^undying sentinel$/);
  // [2024] «your Hit Points instead change to 1, and you regain a number of Hit Points equal to three times your Paladin level»
  if (centinela && queda(centinela)) return suyo(centinela, /three times your paladin level/i.test(centinela.descripcion ?? '') ? Math.min(pvMax, 1 + 3 * nivelDeRasgo(p, centinela)) : 1);
  const antiguo = rasgoDe(p, /^ancient might$/);
  if (antiguo && queda(antiguo) && p.efectos?.some((ef) => ef.nombre === 'Ira de lo salvaje')) return suyo(antiguo, Math.min(pvMax, 2 * nivelDeRasgo(p, antiguo)));
  const muerte = rasgoDe(p, /^mastery of death$/);
  const ki = muerte && p.habilidades?.find((h) => DUENO.ki.test(norm(h.nombre)));
  if (muerte && ki && queda(ki, ki.usosMax ?? 0)) return { habilidadId: muerte.id, nombre: muerte.nombre, pv: 1, pagaDe: { habilidadId: ki.id, max: ki.usosMax ?? 1, recarga: ki.recarga ?? 'Descanso corto' } };
  return null;
}

// ── Devolver el golpe sin gastar nada ────────────────────────────────

export interface Represalia { nombre: string; dano: number; tipo: string }

/** El daño que recibe quien le acaba de dar, sin reacción ni usos: Scornful Rebuke, Thought Shield, Spiked Retribution… `partes`: lo que ha recibido, por tipos. */
export function represaliasDe(e: Estado, p: Personaje, golpe: { cac: boolean; partes: { tipo?: string; dano: number }[] }): Represalia[] {
  if (p.pvActual <= 0) return [];
  const r: Represalia[] = [];
  const total = golpe.partes.reduce((s, x) => s + x.dano, 0);
  const desden = rasgoDe(p, /^scornful rebuke$/);
  if (desden) r.push({ nombre: desden.nombre, dano: Math.max(1, modificador(caracteristica(p, modsPersonaje(e, p), 'car').total)), tipo: 'psíquico' });
  const mente = rasgoDe(p, /^thought shield$/);
  const psiquico = golpe.partes.filter((x) => norm(x.tipo ?? '') === 'psiquico').reduce((s, x) => s + x.dano, 0);
  if (mente && psiquico) r.push({ nombre: mente.nombre, dano: psiquico, tipo: 'psíquico' });
  const pinchos = rasgoDe(p, /^spiked retribution$/);
  if (pinchos && golpe.cac && p.efectos?.some((ef) => ef.nombre === FURIA) && /spiked|pinchos|puas/.test(norm(equipadoEn(e, p.id, 'armadura', 0)?.nombre ?? ''))) r.push({ nombre: pinchos.nombre, dano: 3, tipo: 'perforante' });
  const redencion = rasgoDe(p, /^emissary of redemption$/);
  if (redencion && Math.floor(total / 2)) r.push({ nombre: redencion.nombre, dano: Math.floor(total / 2), tipo: 'radiante' });
  return r;
}
