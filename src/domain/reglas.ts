// Reglas de negocio (HANDOFF §6). Funciones puras: reciben el estado y devuelven uno nuevo.

import { claseEnRegla } from './catalogo';
import { usa } from './herramientas';
import { maxSintonizados } from './pasivasNivel';
import { motivoRequisitoSintonia } from './requisitoSintonia';
import { caracteristica, modsPersonaje } from './efectos';
import { cuentaComoMayor, osoFuerte } from './pasivasRaza';
import { CAMPOS_FICHA } from './tipos';
import type {
  Categoria, EfectoTemporal, Equipado, Estado, Monedas, Movimiento, Objeto, Personaje, Propietario, Rareza, TipoRanura,
} from './tipos';
import { igualDatos } from './igual';
import { norm } from './texto';

export const RAREZAS: Rareza[] = ['común', 'poco común', 'raro', 'muy raro', 'legendario', 'artefacto'];
export const CATEGORIAS: Categoria[] = ['Armas', 'Armaduras', 'Pociones', 'Pergaminos', 'Materiales', 'Comida', 'Llaves/misión', 'Varios'];

export const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** «Murdok» de «Murdok el Rojo»: así se llama a cada uno en avisos y botones. */
export const primerNombre = (nombre: string) => nombre.split(' ')[0];

/**
 * Cómo firma el jugador de un personaje: su primer nombre, o el nombre entero si otro de la party empieza igual
 * («Ana López» y «Ana Ruiz»). Con el primer nombre solo, la app confundía a las dos (bolsas privadas, dados…).
 */
export const nombreDeActor = (e: Pick<Estado, 'personajes'>, p: { id: string; nombre: string }) => {
  const corto = primerNombre(p.nombre);
  return e.personajes.some((x) => x.id !== p.id && primerNombre(x.nombre) === corto) ? p.nombre : corto;
};

/** El personaje que lleva el jugador, por cómo firma (nombreDeActor). */
export const personajeDelJugador = (e: Estado, actor: string) => e.personajes.find((p) => nombreDeActor(e, p) === actor);

// ── Características ────────────────────────────────────────────────

/** [5e] floor((valor − 10) / 2) */
export const modificador = (valor: number) => Math.floor((valor - 10) / 2);

export const conSigno = (n: number) => (n >= 0 ? '+' : '−') + Math.abs(n);

export const nivelTotal = (p: Personaje) => p.clases.reduce((s, c) => s + c.nivel, 0);

/** [5e] +2 en niveles 1–4, +3 en 5–8, etc. */
export const bonoCompetencia = (nivel: number) => 2 + Math.floor((Math.max(1, nivel) - 1) / 4);

// ── Carga ──────────────────────────────────────────────────────────

/** [casera] FUE × 15 lb ≈ FUE × 6,8 kg, redondeado al kilo. */
export const cargaMaxKg = (fue: number) => Math.round(fue * 6.8);

/** Carga máxima con la FUE que dan los objetos (un Cinturón de fuerza de gigante) y sus bonos de carga. */
export function cargaMaxDe(e: Estado, p: Personaje) {
  const mods = modsPersonaje(e, p);
  const extra = mods.filter((m) => m.objetivo === 'carga' && !m.fijar).reduce((s, m) => s + (m.valor ?? 0), 0);
  // Constitución poderosa y las suyas: «you count as one size larger when determining your carrying capacity», el doble
  return Math.max(0, cargaMaxKg(caracteristica(p, mods, 'fue').total) * (cuentaComoMayor(p) ? 2 : 1) * (osoFuerte(p) ? 2 : 1) * (p.efectos?.some(cargaDoble) ? 2 : 1) + extra);
}

/** Peerless Athlete (2014) y Bull's Strength: «your carrying capacity doubles» mientras dura. */
const cargaDoble = (x: EfectoTemporal) => x.modificadores.some((m) => m.objetivo === 'nota' && /^(?:Cargas, empujas|Puede cargar el doble)/.test(m.texto ?? ''));

/** Lo que puede llevar ahora: su carga máxima o, sin la herramienta «Peso y carga», lo que quiera. */
export const limiteCargaDe = (e: Estado, p: Personaje) => (usa(e, 'peso') ? cargaMaxDe(e, p) : Infinity);

/** [5e] 50 monedas por libra (≈ 0,45 kg). Solo cuentan para la carga con la regla de mesa «Las monedas pesan». */
export const pesoMonedasKg = (m: Monedas) => ((m.ppt + m.po + m.pe + m.pp + m.pc) / 50) * 0.45;

export const pesoObjeto = (o: Objeto, cantidad = o.cantidad) => o.pesoKg * cantidad;

const esDe = (o: Objeto, p: Propietario) =>
  mismoPropietario(o.propietario, p);

/** Todo lo que tiene un dueño, también lo que va dentro de sus bolsas. */
export const objetosDe = (e: Estado, p: Propietario) => e.objetos.filter((o) => esDe(o, p));

/** Lo que ocupa casilla en la rejilla principal de un dueño: ni equipado ni dentro de una bolsa. */
export const inventarioDe = (e: Estado, p: Propietario) => objetosDe(e, p).filter((o) => !o.equipadoEn && !o.dentroDe);

// ── Contenedores (bolsas) ──────────────────────────────────────────

/** Lo que hay dentro de una bolsa. */
export const contenidoDe = (e: Estado, bolsaId: string) => e.objetos.filter((o) => o.dentroDe === bolsaId);

/** Lo que pesa de verdad lo que hay dentro de una bolsa. */
export const pesoContenidoKg = (e: Estado, bolsaId: string) => contenidoDe(e, bolsaId).reduce((s, o) => s + pesoObjeto(o), 0);

/** Lo que suma a la carga el contenido de una bolsa: en una mágica, nada o su peso fijo. */
export function pesoContenidoCargaKg(e: Estado, bolsa: Objeto) {
  if (bolsa.contenedor?.magica) return Math.max(0, bolsa.contenedor.pesoFijoKg ?? 0);
  return pesoContenidoKg(e, bolsa.id);
}

/**
 * Peso que suma una lista de objetos de un mismo dueño: lo de dentro de una bolsa normal pesa como si fuera
 * suelto; lo de una mágica no pesa, y la bolsa mágica suma su peso fijo.
 */
export function pesoCargaKg(e: Estado, lista: Objeto[]) {
  const bolsas = new Map(e.objetos.filter((o) => o.contenedor).map((o) => [o.id, o]));
  return lista.reduce((s, o) => {
    if (o.dentroDe && bolsas.get(o.dentroDe)?.contenedor?.magica) return s;
    const fijo = o.contenedor?.magica ? Math.max(0, o.contenedor.pesoFijoKg ?? 0) : 0;
    return s + pesoObjeto(o) + fijo;
  }, 0);
}

export const pesoPersonajeKg = (e: Estado, p: Personaje) =>
  pesoCargaKg(e, objetosDe(e, { tipo: 'personaje', id: p.id })) + (monedasPesan(e) ? pesoMonedasKg(p.monedas) : 0);

/** La regla de mesa «Las monedas pesan» (apagada por defecto); sin «Peso y carga» no cuenta. */
export const monedasPesan = (e: Pick<Estado, 'party'>) => usa(e, 'peso') && e.party.reglas?.mesa?.monedasPesan === 'si';

export const pesoAlijoKg = (e: Estado) => pesoCargaKg(e, objetosDe(e, { tipo: 'alijo' }));

export type TramoCarga = { id: 'normal' | 'cargado' | 'sobrecargado'; nombre: string; texto: string; color: string };

/** [5e, regla variante] más de ⅓ del máximo es Cargado; más de ⅔, Sobrecargado. */
export function tramoCarga(peso: number, max: number): TramoCarga {
  const p = max > 0 ? peso / max : 1;
  if (p > 2 / 3) return { id: 'sobrecargado', nombre: 'Sobrecargado', texto: 'Sobrecargado · −20 pies vel.', color: '#e0534d' };
  if (p > 1 / 3) return { id: 'cargado', nombre: 'Cargado', texto: 'Cargado · −10 pies vel.', color: '#e0883a' };
  return { id: 'normal', nombre: 'Normal', texto: 'Carga normal', color: '#c9a65a' };
}

// ── Saciedad [casera] ──────────────────────────────────────────────
// Hambre de mazmorra, de 0 a 7. Baja 1 cada 30–90 min (lo decide el DM), 1 con un descanso corto y 4 con
// uno largo, que necesita empezar con al menos 4. Los efectos se acumulan al bajar.

export const SACIEDAD_MAX = 7;
export const SACIEDAD_DESCANSO_LARGO = 4;

export type EstadoSaciedad = {
  nivel: number;
  texto: string;
  color: string;
  /** El efecto más grave, para una sola línea. */
  efecto: string;
  efectos: string[];
  desvPruebas: boolean;
  velMitad: boolean;
  desvAtaquesSalv: boolean;
  pvMitad: boolean;
};

const NIVELES: { texto: string; color: string }[] = [
  { texto: 'Desfallecido', color: '#d8443d' },
  { texto: 'Famélico', color: '#e0534d' },
  { texto: 'Muy hambriento', color: '#e06a3a' },
  { texto: 'Hambriento', color: '#e0883a' },
  { texto: 'Satisfecho', color: '#c9a65a' },
  { texto: 'Saciado', color: '#a9c45a' },
  { texto: 'Saciado', color: '#9cc95e' },
  { texto: 'Lleno', color: '#9cc95e' },
];

export const EFECTOS_HAMBRE: [number, string][] = [
  [3, 'Desventaja en pruebas de característica'],
  [2, 'Velocidad a la mitad'],
  [1, 'Desventaja en tiradas de ataque y salvaciones'],
  [0, 'PV máximos a la mitad'],
];

export function estadoSaciedad(v: number): EstadoSaciedad {
  const nivel = Math.max(0, Math.min(SACIEDAD_MAX, Math.round(v)));
  const efectos = EFECTOS_HAMBRE.filter(([n]) => nivel <= n).map(([, t]) => t);
  return {
    nivel, ...NIVELES[nivel],
    efecto: efectos[efectos.length - 1] ?? 'Sin efectos',
    efectos,
    desvPruebas: nivel <= 3, velMitad: nivel <= 2, desvAtaquesSalv: nivel <= 1, pvMitad: nivel <= 0,
  };
}

export type ResultadoComer = { ok: true; estado: Estado; antes: number; despues: number; texto: string } | { ok: false; motivo: string };

/** Comer gasta 1 unidad y suma su saciedad hasta el máximo. Sin la regla del hambre (`conHambre` falso) solo se gasta. */
export function comer(e: Estado, personajeId: string, objetoId: string, conHambre = true): ResultadoComer {
  const p = e.personajes.find((x) => x.id === personajeId);
  const o = e.objetos.find((x) => x.id === objetoId);
  if (!p) return { ok: false, motivo: 'El personaje ya no existe' };
  if (!o || o.cantidad < 1) return { ok: false, motivo: 'Esa comida ya no está' };
  if (o.categoria !== 'Comida') return { ok: false, motivo: `${o.nombre} no se come` };
  if (!o.saciedad) return { ok: false, motivo: `${o.nombre} no se come sola: es un ingrediente` };
  const objetos = o.cantidad > 1
    ? e.objetos.map((x) => (x.id === o.id ? { ...x, cantidad: x.cantidad - 1 } : x))
    : e.objetos.filter((x) => x.id !== o.id);
  if (!conHambre) return { ok: true, antes: p.saciedad, despues: p.saciedad, texto: `${primerNombre(p.nombre)} come ${o.nombre.toLowerCase()}`, estado: { ...e, objetos } };
  if (p.saciedad >= SACIEDAD_MAX) return { ok: false, motivo: `${primerNombre(p.nombre)} ya está lleno` };
  const despues = Math.min(SACIEDAD_MAX, p.saciedad + o.saciedad);
  return {
    ok: true, antes: p.saciedad, despues, texto: `${primerNombre(p.nombre)} come ${o.nombre.toLowerCase()}: saciedad ${p.saciedad} → ${despues}`,
    estado: { ...e, objetos, personajes: e.personajes.map((x) => (x.id === p.id ? { ...x, saciedad: despues } : x)) },
  };
}

export function cambiarSaciedad(e: Estado, ids: string[], delta: number): Estado {
  const fijar = (v: number) => Math.max(0, Math.min(SACIEDAD_MAX, v + delta));
  return { ...e, personajes: e.personajes.map((p) => (ids.includes(p.id) ? { ...p, saciedad: fijar(p.saciedad) } : p)) };
}

/**
 * Descanso corto: −1. Largo: −4, solo para quien empieza con 4 o más; el resto queda en `bloqueados`.
 * Sin la regla del hambre (`conHambre` falso) descansan todos y la saciedad no cambia.
 */
export function descansar(e: Estado, ids: string[], tipo: 'corto' | 'largo', conHambre = true): { estado: Estado; hechos: string[]; bloqueados: string[] } {
  if (!conHambre) return { estado: e, hechos: ids, bloqueados: [] };
  const bloqueados = tipo === 'largo'
    ? ids.filter((id) => (e.personajes.find((p) => p.id === id)?.saciedad ?? 0) < SACIEDAD_DESCANSO_LARGO)
    : [];
  const hechos = ids.filter((id) => !bloqueados.includes(id));
  return { estado: cambiarSaciedad(e, hechos, tipo === 'largo' ? -SACIEDAD_DESCANSO_LARGO : -1), hechos, bloqueados };
}

/** De la escala antigua de 0 a 100 a la de 0 a 7. */
export const saciedadDesde100 = (v: number) => Math.max(0, Math.min(SACIEDAD_MAX, Math.round((v / 100) * SACIEDAD_MAX)));

// ── Monedas [5e] ───────────────────────────────────────────────────

export const totalEnPo = (m: Monedas) => Math.round(m.ppt * 1000 + m.po * 100 + m.pe * 50 + m.pp * 10 + m.pc) / 100;

// ── Equipo ─────────────────────────────────────────────────────────

/** Cuántas ranuras de cada tipo tiene un personaje. */
export const RANURAS: Record<TipoRanura, number> = {
  cabeza: 1, capa: 1, armadura: 1, guantes: 1, brazales: 1, botas: 1, amuleto: 1, anillo: 2, cuerpoACuerpo: 2, distancia: 2,
};

export const NOMBRE_RANURA: Record<TipoRanura, string> = {
  cabeza: 'Cabeza', capa: 'Capa', armadura: 'Armadura', guantes: 'Guantes', brazales: 'Brazales', botas: 'Botas',
  amuleto: 'Amuleto', anillo: 'Anillo', cuerpoACuerpo: 'Cuerpo a cuerpo', distancia: 'A distancia',
};

/**
 * La ranura que dice el nombre de una prenda o joya sencilla: la ropa, las túnicas y los disfraces van en la de capa;
 * el amuleto (símbolo sagrado) en el cuello y el anillo de sello en la mano. El compendio no la traía y los objetos del
 * equipo inicial no se podían equipar (bug de Discord del 2026-12-12). Solo para objetos sin reglas propias.
 */
export function ranuraPorNombre(nombre: string): TipoRanura | null {
  const n = nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  // [5e] La antorcha, la lámpara, las linternas y la vela se llevan en la mano (la libre: compararEquipo.ts, luzMano.ts)
  if (/\b(torch|antorcha|lamp|lampara|lantern|linterna|candle|vela)\b/.test(n)) return 'cuerpoACuerpo';
  if (/\b(clothes|robes?|costume|vestments|cloak|cape|ropas?|tunica|vestimenta|disfraz|capa|manto)\b/.test(n)) return 'capa';
  if (/\b(amulet|amuleto|collar)\b/.test(n)) return 'amuleto';
  if (/\b(signet ring|ring|anillo)\b/.test(n)) return 'anillo';
  if (/\b(boots|botas)\b/.test(n)) return 'botas';
  if (esBrazal(n)) return 'brazales';
  if (/\b(gloves|guantes)\b/.test(n)) return 'guantes';
  if (/\b(hat|helm|hood|sombrero|yelmo|casco|capucha)\b/.test(n)) return 'cabeza';
  return null;
}

/** Brazales o pulsera: «Bracers of Defense», «Bigby's Beneficent Bracelet», «Brazales de…». */
export const esBrazal = (nombre: string) => /\b(bracers?|bracelet|brazal(es)?|pulsera)\b/i.test(nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, ''));

/** Dónde se equipa: su ranura o, en una prenda sencilla que no la trae (ropa, amuleto…), la que dice su nombre. */
export function ranuraDe(o: Pick<Objeto, 'ranuraEquipo' | 'nombre' | 'tipo'>): TipoRanura | null {
  // [5e] Los brazales no ocupan el sitio de los guantes; el compendio y los guardados de antes los traen en «guantes»
  if (o.ranuraEquipo === 'guantes' && esBrazal(o.nombre)) return 'brazales';
  if (o.ranuraEquipo) return o.ranuraEquipo;
  return !o.tipo || o.tipo === 'varios' || o.tipo === 'equipable' ? ranuraPorNombre(o.nombre) : null;
}

/** [5e] Las armas a dos manos solo van en la mano principal y dejan libre la secundaria. */
export const aDosManos = (o: Objeto | undefined) => !!o?.propiedades?.includes('dosManos');

/** Las luces que se llevan en la mano, por su nombre (en inglés, el del compendio, o en español): luzMano.ts. */
const LUZ_DE_MANO = /\b(torch|antorcha|lamp|lampara|lantern|linterna|candle|vela)\b/;
export const esLuzDeMano = (nombre: string) => LUZ_DE_MANO.test(norm(nombre));

/**
 * El arma a dos manos `principal` echa lo que haya en la otra mano, salvo una luz (D-4, decidido por la dueña el
 * 2026-12-26): [5e] «Two-Handed» pide las dos manos al atacar, no para llevarla. Con la antorcha en la otra mano la lleva,
 * pero no ataca con ella hasta soltar la luz (hoja.ts, `bloqueo`).
 */
export const ocupaLaOtraMano = (principal: Objeto | undefined, otra: Objeto | undefined) => aDosManos(principal) && !(otra && esLuzDeMano(otra.nombre));
export const esPar = (r: TipoRanura) => r === 'cuerpoACuerpo' || r === 'distancia';

export const equipadoEn = (e: Estado, personajeId: string, ranura: TipoRanura, indice: number) =>
  e.objetos.find(
    (o) => o.propietario.tipo === 'personaje' && o.propietario.id === personajeId &&
      o.equipadoEn?.ranura === ranura && o.equipadoEn.indice === indice,
  );

/** El efecto que pone la Furia del bárbaro (rasgosAuto.ts). */
export const FURIA = 'Furia';
/** El nombre del efecto de Ataque temerario: quien ataca a quien lo lleva, lo hace con ventaja (apuntar.ts). */
export const ATAQUE_TEMERARIO = 'Ataque temerario';

/** [5e] Lleva puesta una armadura pesada: la Furia no funciona con ella (2014) o no se puede usar ni mantener (2024). */
export const conArmaduraPesada = (e: Estado, personajeId: string) => equipadoEn(e, personajeId, 'armadura', 0)?.armadura?.tipo === 'pesada';

export const MAX_SINTONIZADOS = 3;

export const sintonizadosDe = (e: Estado, personajeId: string) =>
  e.objetos.filter((o) => o.sintonizado && o.propietario.tipo === 'personaje' && o.propietario.id === personajeId);

export type ResultadoSintonia =
  | { ok: true; estado: Estado }
  | { ok: false; motivo: string; lleno?: Objeto[] };

/**
 * [5e] Un personaje puede estar sintonizado con 3 objetos como máximo. Si ya tiene 3, hay que
 * indicar cuál deja (`sustituir`); si no, se devuelve la lista para que la interfaz pregunte.
 * Con el objeto ya sintonizado, lo desintoniza.
 */
export function alternarSintonia(e: Estado, objetoId: string, sustituir?: string): ResultadoSintonia {
  const o = e.objetos.find((x) => x.id === objetoId);
  if (!o) return { ok: false, motivo: 'El objeto ya no existe' };
  if (!o.requiereSintonizacion) return { ok: false, motivo: `${o.nombre} no requiere sintonización` };
  const dueno = o.propietario;
  if (dueno.tipo !== 'personaje') return { ok: false, motivo: 'Solo un personaje puede sintonizarse con un objeto' };
  const fijar = (id: string, v: boolean) => (x: Objeto) => (x.id === id ? { ...x, sintonizado: v } : x);
  // [5e] La sintonía con un objeto maldito no se rompe por voluntad propia
  if (o.sintonizado && o.maldito) return { ok: false, motivo: `${o.nombre} está maldito: no puedes romper la sintonía` };
  if (o.sintonizado) return { ok: true, estado: { ...e, objetos: e.objetos.map(fijar(o.id, false)) } };
  // [5e] «Requires attunement by a sorcerer, warlock, or wizard»
  const quien = e.personajes.find((p) => p.id === dueno.id);
  const pide = quien && motivoRequisitoSintonia(e, quien, o);
  if (pide) return { ok: false, motivo: pide };

  const actuales = sintonizadosDe(e, dueno.id);
  if (actuales.length >= maxSintonizados(e, dueno.id)) {
    const quitar = actuales.find((x) => x.id === sustituir);
    if (!quitar) return { ok: false, motivo: 'Límite de sintonización alcanzado', lleno: actuales };
    if (quitar.maldito) return { ok: false, motivo: `${quitar.nombre} está maldito: no puedes romper la sintonía` };
    return { ok: true, estado: { ...e, objetos: e.objetos.map(fijar(quitar.id, false)).map(fijar(o.id, true)) } };
  }
  return { ok: true, estado: { ...e, objetos: e.objetos.map(fijar(o.id, true)) } };
}

// ── Experiencia [5e] ───────────────────────────────────────────────

const PX_NIVEL = [0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000];

/** PX necesarios para el siguiente nivel (null en el 20). */
export const pxSiguienteNivel = (nivel: number) => (nivel >= 20 ? null : PX_NIVEL[nivel]);
export const pxNivelActual = (nivel: number) => PX_NIVEL[Math.max(1, Math.min(20, nivel)) - 1];

// ── Mover objetos ──────────────────────────────────────────────────

/**
 * Adónde va un objeto. `posicion` es la celda de la rejilla del dueño (o de la bolsa) en la que se suelta.
 * Con `dentroDe` va a esa bolsa, y su dueño pasa a ser el de la bolsa sea cual sea `propietario`.
 */
export type Destino = { propietario: Propietario; equipar?: Equipado; posicion?: number; dentroDe?: string };

/** El destino con el dueño real: el de la bolsa, si va a una. */
export function resolverDestino(e: Estado, d: Destino): Destino {
  if (!d.dentroDe) return d;
  const b = e.objetos.find((x) => x.id === d.dentroDe);
  return b ? { ...d, propietario: b.propietario, equipar: undefined } : d;
}

/** Si en la bolsa ya no cabe una pila más (sin contar `sin`). */
function bolsaLlena(objetos: Objeto[], bolsaId: string, sin: string) {
  const cap = objetos.find((x) => x.id === bolsaId)?.contenedor?.capacidad;
  return !!cap && objetos.filter((x) => x.dentroDe === bolsaId && x.id !== sin).length >= cap;
}

/** Por qué no puede entrar un objeto en una bolsa (o null si puede). */
export function motivoNoCabe(e: Estado, o: Objeto, bolsaId: string): string | null {
  const b = e.objetos.find((x) => x.id === bolsaId);
  if (!b || !b.contenedor) return 'Esa bolsa ya no existe';
  if (b.id === o.id) return 'Una bolsa no puede ir dentro de sí misma';
  if (o.contenedor) return 'No se puede meter una bolsa dentro de otra';
  if (b.dentroDe) return 'Esa bolsa está dentro de otra';
  const cap = b.contenedor.capacidad;
  if (cap && o.dentroDe !== b.id) {
    const dentro = contenidoDe(e, b.id);
    if (dentro.length >= cap && !dentro.some((x) => apilables(x, { ...o, dentroDe: b.id }))) return `${b.nombre} está llena (${dentro.length}/${cap})`;
  }
  return null;
}

/** Lo que suma un objeto (con su contenido si es una bolsa) a la carga de quien lo lleva, puesto en `dentroDe`. */
function aporteKg(e: Estado, o: Objeto, n: number, dentroDe: string | undefined) {
  if (dentroDe && e.objetos.find((x) => x.id === dentroDe)?.contenedor?.magica) return 0;
  return pesoObjeto(o, n) + (o.contenedor ? pesoContenidoCargaKg(e, o) : 0);
}

export type Validacion =
  | { ok: true; pesoNuevo?: number; max?: number }
  | { ok: false; motivo: string; pesoNuevo?: number; max?: number; /** Es de otro personaje: hay que pedírselo. */ pedir?: boolean };

export function mismoPropietario(a: Propietario, b: Propietario): boolean {
  if (a.tipo === 'personaje') return b.tipo === 'personaje' && a.id === b.id;
  if (a.tipo === 'suelo') return b.tipo === 'suelo' && a.escenaId === b.escenaId && a.x === b.x && a.y === b.y;
  return b.tipo === 'alijo';
}

// En es-ES Intl no agrupa los números de 4 cifras por defecto; el diseño escribe «2.400» y «1.248».
const formato = (decimales: number) =>
  new Intl.NumberFormat('es-ES', { minimumFractionDigits: decimales, maximumFractionDigits: decimales, useGrouping: 'always' } as unknown as Intl.NumberFormatOptions);
// Se preparan la primera vez que se usan, no al abrir la web: crear el primero cuesta unos 50 ms (A5.2)
const formatos: Intl.NumberFormat[] = [];
const conDecimales = (d: number) => (formatos[d] ??= formato(d));
const fmtKg = (n: number) => conDecimales(1).format(n);
const fmtNum = (n: number) => conDecimales(Number.isInteger(n) ? 0 : 2).format(n);

// ── Objetos malditos ───────────────────────────────────────────────

export const esArmadura = (o: Objeto) => !!o.armadura && o.armadura.tipo !== 'ropa';
export const esEscudo = (o: Objeto) => !o.armadura && !!o.bonoCa && o.ranuraEquipo === 'cuerpoACuerpo';
/** Corroído del todo (corrosion.ts): el arma, con −5; la armadura, cuando su CA baja a 10; el escudo, cuando no da nada. */
export function destruido(o: Objeto): boolean {
  const { ca = 0, ataque = 0, dano = 0 } = o.corrosion ?? {};
  return ataque + dano >= 5 || (ca > 0 && (esArmadura(o) ? o.armadura!.caBase - ca <= 10 : ca >= (o.bonoCa ?? 0)));
}

/** Maldito y equipado: no se puede desequipar, mover, dar ni borrar hasta que se levante la maldición. */
export const atrapado = (o: Objeto | undefined) => !!o?.maldito && !!o.equipadoEn;
export const motivoMaldito = (o: Objeto) => `${o.nombre} está maldito: no se puede desequipar`;

export function validarMovimiento(e: Estado, objetoId: string, destino0: Destino, cantidad?: number): Validacion {
  const o = e.objetos.find((x) => x.id === objetoId);
  if (!o) return { ok: false, motivo: 'El objeto ya no existe' };
  if (o.monedas && destino0.propietario.tipo !== 'suelo') return { ok: false, motivo: 'Las monedas van a una bolsa: cógelas del suelo' };
  const n = cantidad ?? o.cantidad;
  if (!Number.isInteger(n) || n < 1 || n > o.cantidad) return { ok: false, motivo: 'Cantidad no válida' };
  if (destino0.dentroDe) {
    const motivo = motivoNoCabe(e, o, destino0.dentroDe);
    if (motivo) return { ok: false, motivo };
  }
  const destino = resolverDestino(e, destino0);

  // Un objeto maldito equipado no sale de su ranura
  const quieto = !!destino.equipar && mismoPropietario(o.propietario, destino.propietario) &&
    o.equipadoEn?.ranura === destino.equipar.ranura && o.equipadoEn.indice === destino.equipar.indice;
  if (atrapado(o) && !quieto) return { ok: false, motivo: motivoMaldito(o) };

  if (destino.equipar) {
    if (destino.propietario.tipo !== 'personaje') return { ok: false, motivo: destino.propietario.tipo === 'suelo' ? 'En el suelo no se equipa nada' : 'El alijo no tiene equipo' };
    if (ranuraDe(o) !== destino.equipar.ranura) {
      return { ok: false, motivo: `No se puede equipar en ${NOMBRE_RANURA[destino.equipar.ranura].toLowerCase()}` };
    }
    if (!quieto && destruido(o)) return { ok: false, motivo: `${o.nombre} está destruida por la corrosión` };
    const { ranura, indice } = destino.equipar;
    // Tampoco se le puede quitar el sitio poniendo otro encima (ni soltando la otra mano con un arma a dos manos)
    const ocupante = equipadoEn(e, destino.propietario.id, ranura, indice);
    if (ocupante && ocupante.id !== o.id && atrapado(ocupante)) return { ok: false, motivo: motivoMaldito(ocupante) };
    const otraMano = esPar(ranura) && indice === 0 ? equipadoEn(e, destino.propietario.id, ranura, 1) : undefined;
    const secundaria = ocupaLaOtraMano(o, otraMano) ? otraMano : undefined;
    if (secundaria && secundaria.id !== o.id && atrapado(secundaria)) return { ok: false, motivo: motivoMaldito(secundaria) };
    if (esPar(ranura) && indice === 1) {
      if (aDosManos(o)) return { ok: false, motivo: `${o.nombre} es a dos manos: va en la mano principal` };
      const principal = equipadoEn(e, destino.propietario.id, ranura, 0);
      if (principal && principal.id !== o.id && ocupaLaOtraMano(principal, o)) {
        return { ok: false, motivo: `${principal.nombre} ocupa las dos manos` };
      }
    }
  }

  if (destino.propietario.tipo === 'suelo') {
    const { escenaId, x, y } = destino.propietario;
    if (!(e.escenas ?? []).some((s) => s.id === escenaId)) return { ok: false, motivo: 'Esa escena ya no existe' };
    if (!Number.isInteger(x) || !Number.isInteger(y) || Math.abs(x) > 1000 || Math.abs(y) > 1000) return { ok: false, motivo: 'Esa casilla se sale del tablero' };
  }

  if (destino.propietario.tipo === 'personaje') {
    const pid = destino.propietario.id;
    const p = e.personajes.find((x) => x.id === pid);
    if (!p) return { ok: false, motivo: 'El personaje ya no existe' };
    const max = limiteCargaDe(e, p);
    const actual = pesoPersonajeKg(e, p);
    // Dentro de lo suyo solo cambia algo al meter o sacar de una bolsa mágica
    const dentro = destino.equipar ? undefined : destino.dentroDe;
    const llega = aporteKg(e, o, n, dentro);
    const anade = mismoPropietario(o.propietario, destino.propietario) ? llega - aporteKg(e, o, n, o.dentroDe) : llega;
    const pesoNuevo = actual + anade;
    if (anade > 1e-9 && pesoNuevo > max + 1e-9) {
      return { ok: false, motivo: `Sobrepeso: ${fmtKg(pesoNuevo)} kg supera su máximo de ${max} kg`, pesoNuevo, max };
    }
    return { ok: true, pesoNuevo, max };
  }
  return { ok: true };
}

/**
 * Dos pilas que se pueden juntar: el mismo objeto (toda su ficha igual, con las mismas cargas), en el mismo sitio,
 * sin equipar ni sintonizar. Las bolsas nunca. Si no, juntar una varita gastada con una llena le daría cargas, o
 * una pila limpia se tragaría la maldición de la otra.
 */
export const apilables = (a: Objeto, b: Objeto) =>
  a.id !== b.id && !a.monedas && !b.monedas && !a.equipadoEn && !b.equipadoEn && !a.sintonizado && !b.sintonizado && !a.contenedor && !b.contenedor &&
  (a.dentroDe ?? null) === (b.dentroDe ?? null) && (a.ocultoPara ?? null) === (b.ocultoPara ?? null) &&
  // Lo oculto, lo sin identificar y lo de solo algunos no se apila (A1.3): cada uno se descubre por su lado
  !a.acceso && !b.acceso && !a.loVen?.length && !b.loVen?.length &&
  (a.cargas ?? null) === (b.cargas ?? null) && igualDatos(a.corrosion ?? null, b.corrosion ?? null) && CAMPOS_FICHA.every((k) => igualDatos(a[k] ?? null, b[k] ?? null));

/**
 * Id nuevo: prefijo, hora y una parte aleatoria. La hora deja los ids en orden de creación; la parte aleatoria evita
 * que dos navegadores que crean algo en el mismo milisegundo saquen el mismo (antes era un contador por pestaña).
 */
export const nuevoId = (prefijo: string) => generadorIds?.(prefijo) ?? `${prefijo}-${Date.now().toString(36)}-${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`;

let generadorIds: ((prefijo: string) => string) | null = null;

/**
 * Ejecuta `f` sacando los ids nuevos de una semilla (el id de una acción, acciones.ts): repetir la misma acción sobre
 * otro estado crea los mismos ids, como los dados ya tirados dan el mismo resultado.
 */
export function conIdsDe<T>(semilla: string, f: () => T): T {
  const antes = generadorIds;
  let n = 0;
  generadorIds = (prefijo) => `${prefijo}-${semilla}-${(n++).toString(36)}`;
  try { return f(); } finally { generadorIds = antes; }
}

/** Los historiales (movimientos y monedas) guardan las últimas entradas. */
export const HISTORIAL_MAX = 200;

/** Apunta en el historial que un objeto ha cambiado de manos. */
export function anotarMovimiento(e: Estado, o: Objeto, cantidad: number, origen: Propietario, destino: Propietario, actor: string): Movimiento[] {
  const m: Movimiento = {
    id: nuevoId('m'), objetoId: o.id, objetoNombre: o.nombre, rareza: o.rareza, icono: o.icono, cantidad, origen, destino, actor, fecha: Date.now(),
  };
  return [m, ...e.movimientos].slice(0, HISTORIAL_MAX);
}

// ── Rejilla ────────────────────────────────────────────────────────

/**
 * Coloca los objetos en las celdas de una rejilla: cada uno en su `posicion` si la tiene y está libre, y
 * el resto en los primeros huecos. Siempre queda al menos una celda libre al final y filas completas.
 */
export function rejilla<T extends { posicion?: number }>(lista: T[], minimo: number, porFila: number): (T | undefined)[] {
  const fijos = new Map<number, T>();
  const sueltos: T[] = [];
  for (const o of lista) {
    const p = o.posicion;
    if (p !== undefined && Number.isInteger(p) && p >= 0 && !fijos.has(p)) fijos.set(p, o);
    else sueltos.push(o);
  }
  const necesarias = Math.max(Math.max(-1, ...fijos.keys()) + 1, lista.length) + 1;
  const celdas: (T | undefined)[] = Array.from({ length: Math.max(minimo, Math.ceil(necesarias / porFila) * porFila) }, (_, i) => fijos.get(i));
  let i = 0;
  for (const o of sueltos) {
    while (celdas[i]) i++;
    celdas[i] = o;
  }
  return celdas;
}

/** Está en la rejilla de ese dueño (la principal, o la de la bolsa `dentroDe`). */
export const enRejilla = (o: Objeto, p: Propietario, dentroDe?: string) =>
  esDe(o, p) && !o.equipadoEn && (o.dentroDe ?? undefined) === (dentroDe ?? undefined);

/** Fija la posición actual de todo lo que hay en una rejilla, para poder mover uno sin descolocar al resto. */
function fijarPosiciones(objetos: Objeto[], p: Propietario, dentroDe?: string): Objeto[] {
  const donde = new Map<string, number>();
  rejilla(objetos.filter((o) => enRejilla(o, p, dentroDe)), 0, 1).forEach((o, i) => o && donde.set(o.id, i));
  return objetos.map((o) => (donde.has(o.id) ? { ...o, posicion: donde.get(o.id) } : o));
}

/**
 * Mueve `cantidad` unidades de un objeto. Si la pila se divide, la parte movida es un objeto nuevo.
 * Sin `posicion`, al llegar se junta con una pila igual del destino o va al primer hueco. Con `posicion`
 * va a esa celda: se junta con lo que haya si es igual, se intercambia si lo mueve su dueño entero, y si
 * no, busca hueco. Si se equipa en una ranura ocupada, lo que había vuelve al inventario del mismo
 * personaje. Cambiar de dueño quita la sintonización.
 *
 * `intocable`: lo que quien mueve no puede cambiar (lo de otro personaje, para un jugador). Lo que da no se junta con
 * esas pilas ni recoloca su rejilla: llega como pila aparte al primer hueco, porque el servidor no deja a un jugador
 * cambiar las filas de otro (auditoría 2026-12-26: dar flechas a quien ya tenía fallaba con «pídeselo»).
 */
export function moverObjeto(e: Estado, objetoId: string, destino0: Destino, actor: string, cantidad?: number, intocable?: (o: Objeto) => boolean): Estado {
  const v = validarMovimiento(e, objetoId, destino0, cantidad);
  if (!v.ok) throw new Error(v.motivo);
  const destino = resolverDestino(e, destino0);
  const o = e.objetos.find((x) => x.id === objetoId)!;
  const n = cantidad ?? o.cantidad;
  const cambiaDueno = !mismoPropietario(o.propietario, destino.propietario);
  const dentro = destino.equipar ? undefined : destino.dentroDe;
  const cambiaSitio = (o.dentroDe ?? undefined) !== dentro;
  const ajenaLaRejilla = !!intocable && e.objetos.some((x) => x.id !== o.id && enRejilla(x, destino.propietario, dentro) && intocable(x));
  const pos = destino.equipar || ajenaLaRejilla ? undefined : destino.posicion;
  let objetos = e.objetos.slice();

  // Quita lo que ocupaba la ranura de destino
  if (destino.equipar && destino.propietario.tipo === 'personaje') {
    const ocupante = equipadoEn(e, destino.propietario.id, destino.equipar.ranura, destino.equipar.indice);
    if (ocupante && ocupante.id !== o.id) {
      objetos = objetos.map((x) => (x.id === ocupante.id ? { ...x, equipadoEn: null, posicion: undefined } : x));
    }
    // Un arma a dos manos libera la mano secundaria (salvo una luz: D-4)
    const { ranura, indice } = destino.equipar;
    const otraMano = esPar(ranura) && indice === 0 ? equipadoEn(e, destino.propietario.id, ranura, 1) : undefined;
    const secundaria = ocupaLaOtraMano(o, otraMano) ? otraMano : undefined;
    if (secundaria && secundaria.id !== o.id) {
      objetos = objetos.map((x) => (x.id === secundaria.id ? { ...x, equipadoEn: null, posicion: undefined } : x));
    }
  }

  if (pos !== undefined) objetos = fijarPosiciones(objetos, destino.propietario, dentro);
  const d = objetos.find((x) => x.id === objetoId)!;
  const ocupante = pos === undefined ? undefined : objetos.find((x) => x.id !== d.id && enRejilla(x, destino.propietario, dentro) && x.posicion === pos);
  const entera = n === d.cantidad;
  // Soltarlo donde ya estaba no cambia nada
  if (!cambiaDueno && !cambiaSitio && !destino.equipar && !d.equipadoEn && (pos === undefined || (d.posicion === pos && entera))) return e;

  const movido: Objeto = {
    ...d,
    id: entera ? d.id : nuevoId('o'),
    cantidad: n,
    propietario: destino.propietario,
    equipadoEn: destino.equipar ?? null,
    // La prenda sin ranura que se equipa por su nombre se queda con ella (así cuenta como equipada en todo lo demás)
    ...(destino.equipar && !d.ranuraEquipo ? { ranuraEquipo: destino.equipar.ranura } : {}),
    // [5e] La sintonía no depende de llevarlo equipado: solo se pierde al cambiar de dueño. Un trozo separado de una
    // pila sintonizada no lo está (si no, se pasaría del máximo de objetos sintonizados)
    sintonizado: cambiaDueno || !entera ? false : d.sintonizado,
    posicion: pos,
  };
  // Una bolsa privada que cambia de manos deja de serlo: si no, nadie más podría ver lo que hay dentro
  if (cambiaDueno) delete movido.privadaPara;
  if (dentro) movido.dentroDe = dentro;
  else delete movido.dentroDe;

  objetos = entera
    ? objetos.filter((x) => x.id !== d.id)
    : objetos.map((x) => (x.id === d.id ? { ...x, cantidad: x.cantidad - n } : x));

  let pila: Objeto | undefined;
  if (!movido.equipadoEn) {
    pila = pos !== undefined
      ? (ocupante && apilables(ocupante, movido) ? ocupante : undefined)
      : objetos.find((x) => enRejilla(x, destino.propietario, dentro) && apilables(x, movido) && !intocable?.(x));
    // En una bolsa llena solo cabe si se junta con una pila igual (motivoNoCabe): aunque se suelte en otra casilla
    if (!pila && dentro && bolsaLlena(objetos, dentro, movido.id)) pila = objetos.find((x) => enRejilla(x, destino.propietario, dentro) && apilables(x, movido) && !intocable?.(x));
  }
  if (pila) {
    objetos = objetos.map((x) => (x.id === pila!.id ? { ...x, cantidad: x.cantidad + n } : x));
  } else {
    if (ocupante) {
      // Se cambian de sitio si su dueño mueve la pila entera; si no, lo nuevo busca hueco
      if (!cambiaDueno && !cambiaSitio && !d.equipadoEn && entera) objetos = objetos.map((x) => (x.id === ocupante.id ? { ...x, posicion: d.posicion } : x));
      else movido.posicion = undefined;
    }
    objetos = [...objetos, movido];
  }

  // Una bolsa se lleva todo lo que tiene dentro
  if (cambiaDueno && o.contenedor) {
    objetos = objetos.map((x) => (x.dentroDe === o.id ? { ...x, propietario: destino.propietario, equipadoEn: null, sintonizado: false } : x));
  }

  const movimientos = cambiaDueno ? anotarMovimiento(e, { ...o, id: pila?.id ?? movido.id }, n, o.propietario, destino.propietario, actor) : e.movimientos;

  return { ...e, objetos, movimientos };
}

export type OrdenInventario = 'rareza' | 'categoria' | 'valor' | 'peso' | 'nombre';

export const ORDENES: { id: OrdenInventario; texto: string }[] = [
  { id: 'rareza', texto: 'Rareza' }, { id: 'categoria', texto: 'Tipo' }, { id: 'valor', texto: 'Valor' }, { id: 'peso', texto: 'Peso' }, { id: 'nombre', texto: 'Nombre' },
];

/** Los órdenes que se ofrecen en esta campaña: por peso, solo si se usa. */
export const ordenesDe = (e: Pick<Estado, 'party'>) => (usa(e, 'peso') ? ORDENES : ORDENES.filter((o) => o.id !== 'peso'));


/**
 * Junta las pilas iguales del inventario (lo no equipado) de un dueño, o de una de sus bolsas con `dentroDe`,
 * y las coloca en orden desde la primera celda.
 */
export function ordenarInventario(e: Estado, p0: Propietario, orden: OrdenInventario, dentroDe?: string): Estado {
  const p = dentroDe ? (e.objetos.find((x) => x.id === dentroDe)?.propietario ?? p0) : p0;
  const pilas: Objeto[] = [];
  for (const o of e.objetos.filter((x) => enRejilla(x, p, dentroDe))) {
    const igual = pilas.find((x) => apilables(x, o));
    if (igual) igual.cantidad += o.cantidad;
    else pilas.push({ ...o });
  }
  const nombre = (a: Objeto, b: Objeto) => a.nombre.localeCompare(b.nombre, 'es');
  const rareza = (a: Objeto, b: Objeto) => RAREZAS.indexOf(b.rareza) - RAREZAS.indexOf(a.rareza);
  const por: Record<OrdenInventario, (a: Objeto, b: Objeto) => number> = {
    rareza: (a, b) => rareza(a, b) || nombre(a, b),
    categoria: (a, b) => CATEGORIAS.indexOf(a.categoria) - CATEGORIAS.indexOf(b.categoria) || rareza(a, b) || nombre(a, b),
    valor: (a, b) => b.valorPo * b.cantidad - a.valorPo * a.cantidad || nombre(a, b),
    peso: (a, b) => b.pesoKg * b.cantidad - a.pesoKg * a.cantidad || nombre(a, b),
    nombre,
  };
  pilas.sort(por[orden]).forEach((o, i) => { o.posicion = i; });
  const quedan = new Map(pilas.map((o) => [o.id, o]));
  return {
    ...e,
    objetos: e.objetos.filter((o) => !enRejilla(o, p, dentroDe) || quedan.has(o.id)).map((o) => quedan.get(o.id) ?? o),
  };
}

// ── Presentación ───────────────────────────────────────────────────

export const CLASE_RAREZA: Record<Rareza, string> = {
  'común': 'r-c', 'poco común': 'r-u', 'raro': 'r-r', 'muy raro': 'r-m', 'legendario': 'r-l', 'artefacto': 'r-a',
};

export const COLOR_RAREZA: Record<Rareza, string> = {
  'común': '#cfc8ba', 'poco común': '#5fcf6d', 'raro': '#55a3ff', 'muy raro': '#b874ff', 'legendario': '#f5a93c', 'artefacto': '#ec4652',
};

export const nombreDe = (e: Estado, p: Propietario) =>
  p.tipo === 'alijo' ? 'Alijo de la party' : p.tipo === 'suelo' ? 'En el suelo' : e.personajes.find((x) => x.id === p.id)?.nombre ?? '¿?';

export { fmtKg, fmtNum };

/**
 * Sus clases para las reglas que reconocen una clase por su nombre. Una casera no hereda nada por parecerse («Mago de
 * sangre»), salvo que diga que cuenta como una del manual: entonces hace de ella a su nivel. Las escritas en femenino en
 * la ficha («Pícara») salen con el nombre del manual, que es el que buscan las reglas.
 */
export const clasesDeRegla = <T extends { clase: string; casera?: string; cuentaComo?: string }>(p: { clases: T[] }): T[] =>
  p.clases.flatMap((c) => (!c.casera ? [claseEnRegla(c.clase) === c.clase ? c : { ...c, clase: claseEnRegla(c.clase) }] : c.cuentaComo ? [{ ...c, clase: c.cuentaComo }] : []));
