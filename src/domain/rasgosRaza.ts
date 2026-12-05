// Rasgos de raza que la app resuelve sola. La raza entra en la ficha como un solo rasgo con todo su texto (compendio.ts,
// rasgoDeEntrada), así que se reconocen por su `compendioId` o, en una ficha hecha a mano, por el nombre del rasgo:
//
// - Arma de aliento (los 35 dracónidos con tipo de daño: 10 del PHB de 2014, 10 de 2024 y 15 de Fizban): los dados
//   suben con el nivel, los usos son 1 por descanso corto (2014) o tu competencia por descanso largo (2024 y Fizban), y
//   cada criatura elegida tira su salvación (DES; CON en los colores de veneno y frío de 2014) contra 8 + CON + competencia.
// - Manos sanadoras (aasimar de 2024 y los tres de Monstruos del Multiverso): cura tantos d4 como tu competencia.
// - Arranque de adrenalina (orco de 2024 y del Multiverso): Correr como acción adicional y PV temporales iguales a tu
//   competencia, tantas veces como tu competencia por descanso corto (2024) o largo (Multiverso).
// - Usos que valen tu competencia (las ascendencias de gigante del goliat y el Sentido de la piedra del enano, de
//   2024): se ponen al día al subir de nivel.
// - Aguante incansable (semiorco, orco de 2024 y orco del Multiverso): a 0 PV sin morir en el acto, se queda a 1 PV
//   una vez por descanso largo. Lo aplica `recibirDano` (automatizacion.ts) con el automatismo «aguante». En el orco,
//   el contador de la raza es el de la adrenalina: el Aguante gastado queda como un efecto hasta el descanso largo.
// - Afortunado (los seis medianos de 2014, el de 2024 y los dos kithkin de Lorwyn): un 1 natural en el d20 de un ataque, una prueba o una
//   salvación se vuelve a tirar (tiradasPj.ts, con el automatismo «d20»).
// - Aguante de piedra (goliat del Multiverso y ascendencia de gigante de piedra de 2024): reacción al recibir daño que
//   lo reduce en 1d12 + CON (reacciones.ts), con tantos usos como tu competencia por descanso largo.
//
// Puro. Las recetas las usa rasgosAuto.ts (recetaDe), igual que las de clase.

import { ABREV_CAR } from './catalogo';
import { edicionPj, type Edicion } from './ediciones';
import { hoja } from './hoja';
import { bonoCompetencia, nivelTotal } from './reglas';
import { norm } from './texto';
import type { RecetaRasgo } from './rasgosAuto';
import type { Caracteristica, Estado, HabilidadPj, Personaje, TiradaHab } from './tipos';

const CORTO = 'Descanso corto';
const LARGO = 'Descanso largo';

const id = (h: Pick<HabilidadPj, 'compendioId'>) => h.compendioId ?? '';
const nombre = (h: Pick<HabilidadPj, 'nombre'>) => norm(h.nombre);

// ── Arma de aliento ─────────────────────────────────────────────

/** Cómo escala el aliento: el del PHB de 2014 (d6) o el de 2024 y Fizban (d10). */
type Aliento = '2014' | '2024';

/** Qué aliento tiene ese rasgo, o null si no es un arma de aliento que la app sepa resolver. */
export function tipoAliento(h: Pick<HabilidadPj, 'compendioId' | 'nombre'>, ed: Edicion): Aliento | null {
  const c = id(h);
  if (/^raza:[a-z]+-dragonborn$/.test(c)) return '2014';
  if (/^raza:dragonborn-[a-z-]+-(2024|ftd)$/.test(c)) return '2024';
  if (c.startsWith('raza:')) return null;
  return /^(arma de aliento|breath weapon)\b/.test(nombre(h)) ? ed : null;
}

/** [5e] Los dados del aliento por nivel de personaje: 2d6 (3d6 a 6, 4d6 a 11, 5d6 a 16) o 1d10 (2d10 a 5, 3d10 a 11, 4d10 a 17). */
export function dadosAliento(t: Aliento, nivel: number): string {
  if (t === '2014') return `${nivel >= 16 ? 5 : nivel >= 11 ? 4 : nivel >= 6 ? 3 : 2}d6`;
  return `${nivel >= 17 ? 4 : nivel >= 11 ? 3 : nivel >= 5 ? 2 : 1}d10`;
}

/** El tipo de daño del aliento: el de su tirada (el importador lo saca del color). */
const danoDe = (h: Pick<HabilidadPj, 'tiradas'>) => h.tiradas?.find((t) => t.tipo === 'dano')?.etiqueta;

/** [5e] La salvación: DES; en el PHB de 2014, CON para los colores de veneno (verde) y frío (plata y blanco). */
const salvacionAliento = (t: Aliento, dano?: string): Caracteristica => (t === '2014' && /^(veneno|frio|poison|cold)$/.test(norm(dano ?? '')) ? 'con' : 'des');

function recetaAliento(e: Estado, p: Personaje, h: HabilidadPj, t: Aliento): RecetaRasgo | null {
  const dano = danoDe(h);
  // Los dracónidos de Wildemount eligen su color en el texto: sin tipo de daño no hay nada que tirar
  if (!dano) return null;
  const hj = hoja(e, p);
  const nivel = Math.max(1, nivelTotal(p));
  const dados = dadosAliento(t, nivel);
  const car = salvacionAliento(t, dano);
  const cd = 8 + hj.mod.con + hj.competencia.total;
  const forma = t === '2014' ? 'Acción' : 'En lugar de un ataque';
  const lema = `${forma}: ${dados} de ${dano} en su área; salvación de ${ABREV_CAR[car]} CD ${cd}, mitad si la supera`;
  return {
    id: 'aliento', objetivos: 'enemigo', unidad: 'usos', lema,
    usos: t === '2014' ? { max: 1, recarga: CORTO } : { max: hj.competencia.total, recarga: LARGO },
    opciones: [{
      id: 'aliento', texto: 'Arma de aliento', lema, objetivos: 'enemigo', area: true,
      dados, tipoDados: 'dano', etiqueta: dano, salvacion: { car, cd, exito: 'mitad de daño' },
    }],
  };
}

// ── Manos sanadoras ─────────────────────────────────────────────

/** [MPMM, 5.5e] El aasimar que cura con las manos: el de 2024 y los tres del Multiverso. */
export const esManosSanadoras = (h: Pick<HabilidadPj, 'compendioId' | 'nombre' | 'descripcion'>) =>
  (/^raza:aasimar/.test(id(h)) && /healing hands|manos sanadoras/i.test(h.descripcion ?? ''))
  || (!id(h).startsWith('raza:') && /^(manos sanadoras|manos curativas|healing hands)$/.test(nombre(h)));

function recetaManos(e: Estado, p: Personaje): RecetaRasgo {
  const pb = hoja(e, p).competencia.total;
  const dados = `${pb}d4`;
  return {
    id: 'manos-sanadoras', objetivos: 'aliado', dados, tipoDados: 'curacion',
    lema: `Acción: tocas a una criatura y recupera ${dados} PV (tantos d4 como tu competencia)`,
    usos: { max: 1, recarga: LARGO },
  };
}

// ── Arranque de adrenalina ──────────────────────────────────────

/** [MPMM, 5.5e] El orco con Arranque de adrenalina (Adrenaline Rush). */
export const esAdrenalina = (h: Pick<HabilidadPj, 'compendioId' | 'nombre' | 'descripcion'>) =>
  (/^raza:orc-/.test(id(h)) && /adrenaline rush|arranque de adrenalina/i.test(h.descripcion ?? ''))
  || (!id(h).startsWith('raza:') && /^(arranque de adrenalina|subidon de adrenalina|adrenaline rush)$/.test(nombre(h)));

function recetaAdrenalina(e: Estado, p: Personaje, h: HabilidadPj): RecetaRasgo {
  const pb = hoja(e, p).competencia.total;
  // [5.5e] El de 2024 vuelve con un descanso corto; el del Multiverso, con uno largo
  const recarga = id(h) === 'raza:orc-mpmm' || (!id(h) && edicionPj(e, p) === '2014') ? LARGO : CORTO;
  return {
    id: 'adrenalina', objetivos: 'yo', unidad: 'usos', pvTemporales: pb,
    lema: `Acción adicional: Correr y ganar ${pb} PV temporales`,
    usos: { max: pb, recarga },
  };
}

/** La receta de un rasgo de raza, o null si no es de los que la app resuelve. */
export function recetaRaza(e: Estado, p: Personaje, h: HabilidadPj): RecetaRasgo | null {
  const t = tipoAliento(h, edicionPj(e, p));
  if (t) return recetaAliento(e, p, h, t);
  if (esManosSanadoras(h)) return recetaManos(e, p);
  if (esAdrenalina(h)) return recetaAdrenalina(e, p, h);
  return null;
}

/** Lo que la app ya resuelve de una raza del compendio (para la auditoría): receta o usos que suben con el nivel. */
export const razaResuelta = (x: Pick<HabilidadPj, 'compendioId' | 'nombre' | 'descripcion' | 'tiradas'>) =>
  (!!tipoAliento(x, '2024') && !!danoDe(x)) || esManosSanadoras(x) || esAdrenalina(x) || USOS_COMPETENCIA.test(id(x)) || esAfortunado(x) || esAguantePiedra(x);

/**
 * Las tiradas de un rasgo de raza con los dados de su nivel, para enseñarlas y tirarlas desde la ficha (el compendio
 * guarda las del nivel 1). null si no cambian con el nivel.
 */
export function tiradasRazaPorNivel(h: HabilidadPj, nivelPj: number): TiradaHab[] | null {
  if (!h.tiradas?.length || !id(h).startsWith('raza:')) return null;
  const t = tipoAliento(h, '2014');
  const nivel = Math.max(1, nivelPj);
  if (t) return h.tiradas.map((x) => (x.tipo === 'dano' ? { ...x, formula: dadosAliento(t, nivel) } : x));
  if (esManosSanadoras(h)) return h.tiradas.map((x) => (x.tipo === 'curacion' ? { ...x, formula: `${bonoCompetencia(nivel)}d4` } : x));
  return null;
}

// ── Usos que valen la competencia ───────────────────────────────

/** Las razas de 2024 cuyos usos (sin receta) valen tu competencia por descanso largo. */
const USOS_COMPETENCIA = /^raza:(goliath-[a-z]+-giant-ancestry-2024|goliath-mpmm|dwarf-2024)$/;

/**
 * [5.5e, MPMM] Los usos de los rasgos de raza que no tienen receta y valen tu bonificador por competencia: las seis
 * ascendencias de gigante del goliat, el Aguante de piedra del goliat del Multiverso y el Sentido de la piedra del
 * enano. null si no dependen del nivel.
 */
export function usosRazaPorNivel(p: Personaje, h: HabilidadPj): { max: number; recarga: string } | null {
  if (USOS_COMPETENCIA.test(id(h))) return { max: bonoCompetencia(Math.max(1, nivelTotal(p))), recarga: LARGO };
  return null;
}

// ── Aguante incansable ──────────────────────────────────────────

/** [5e] El rasgo que da Aguante incansable (Relentless Endurance): la raza entera o un rasgo escrito a mano. */
export const esAguanteIncansable = (h: Pick<HabilidadPj, 'compendioId' | 'nombre' | 'descripcion'>) =>
  (id(h).startsWith('raza:') && /relentless endurance|aguante incansable/i.test(h.descripcion ?? ''))
  || /^(aguante incansable|resistencia incansable|relentless endurance)$/.test(nombre(h));

/** El efecto que recuerda que ya gastó el Aguante incansable, cuando el contador de la raza es otro (el del orco). */
export const AGUANTE_GASTADO = 'Aguante incansable gastado';

/**
 * El rasgo con Aguante incansable que aún puede usar, y si lleva la cuenta su contador (`contador`) o el efecto
 * AGUANTE_GASTADO. Sin contador, se entiende que le queda su uso.
 */
export function aguanteDisponible(p: Pick<Personaje, 'habilidades' | 'efectos'>): { h: HabilidadPj; contador: boolean } | undefined {
  const h = (p.habilidades ?? []).find(esAguanteIncansable);
  if (!h) return undefined;
  const contador = !esAdrenalina(h);
  if (contador ? (h.usos ?? h.usosMax ?? 1) <= 0 : p.efectos?.some((ef) => ef.nombre === AGUANTE_GASTADO)) return undefined;
  return { h, contador };
}

// ── Afortunado ──────────────────────────────────────────────────

/**
 * [5e] Afortunado (Lucky; Luck en 2024) del mediano: la raza entera, o un rasgo de raza escrito a mano con ese nombre.
 * La dote Afortunado es otra cosa (puntos de suerte) y no cuenta.
 */
export const esAfortunado = (h: Pick<HabilidadPj, 'compendioId' | 'nombre' | 'descripcion'> & { tipo?: HabilidadPj['tipo'] }) =>
  (id(h).startsWith('raza:') && /\bLuck(y)?\. When you roll a 1\b/.test(h.descripcion ?? ''))
  || (!id(h) && h.tipo === 'raza' && /^(afortunado|suerte del mediano|lucky)$/.test(nombre(h)));

// ── Aguante de piedra ───────────────────────────────────────────

/** [MPMM, 5.5e] Aguante de piedra (Stone's Endurance) del goliat: la raza entera o un rasgo escrito a mano. */
export const esAguantePiedra = (h: Pick<HabilidadPj, 'compendioId' | 'nombre' | 'descripcion'>) =>
  (id(h).startsWith('raza:') && /Stone.s Endurance\./.test(h.descripcion ?? ''))
  || (!id(h).startsWith('raza:') && /^(aguante de piedra|resistencia de piedra|aguante petreo|stone.?s endurance)$/.test(nombre(h)));
