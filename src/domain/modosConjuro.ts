// Conjuros que se lanzan de una forma u otra a elección de quien lanza (Agrandar o Reducir, Ceguera o Sordera, las
// maldiciones de Imponer maldición…). Cada forma (ModoConjuro) trae sus propios datos, que sustituyen a los del
// conjuro: el diálogo de lanzar enseña una carta por forma y, al elegirla, todo lo demás (lo que hace, a quién va, la
// salvación, el efecto) ya es el de esa forma. Lo que no cambia se queda como en el conjuro.

import { HABILIDADES } from './catalogo';
import { conTransformacion } from './transformaciones';
import type { HabilidadPj, ModoConjuro } from './tipos';

const enHabilidad = (nombre: string, objetivo: 'compHab' | 'pericia'): ModoConjuro[] => HABILIDADES.map(([id, hab]) => ({
  nombre: hab, conjuro: { efecto: { nombre: `${nombre}: ${hab}`, duracion: { tipo: 'tiempo', segundos: 3600 }, modificadores: [{ objetivo, texto: id }] } },
}));
const disfraz = (nombre: string, texto: string, inmune: string[], condicion: string): ModoConjuro => ({ nombre, texto, conjuro: { efecto: {
  nombre: "Tasha's Otherworldly Guise", duracion: { tipo: 'tiempo', segundos: 60 },
  modificadores: [
    { objetivo: 'ca', valor: 2 }, { objetivo: 'vel:volar', valor: 40, fijar: true },
    ...inmune.map((t) => ({ objetivo: 'inmunidad' as const, texto: t })), { objetivo: 'inmuneCondicion', texto: condicion },
  ],
} } });
/** Formas que no trae el compendio: valen también para los conjuros aprendidos antes. */
const FORMAS: Record<string, ModoConjuro[]> = {
  'bones of the earth': [
    { nombre: 'Al aire libre', texto: 'Quien falle sube 30 pies' },
    { nombre: 'Contra un techo', texto: 'Quien falle recibe 6d6 y queda apresado', tiradas: [{ tipo: 'dano', formula: '6d6', etiqueta: 'contundente' }] },
  ],
  'arcane vigor': [
    { nombre: 'Un dado', texto: 'Gastas un dado de golpe', conjuro: { gastaDados: 1, pendiente: undefined } },
    { nombre: 'Todos los que puedas', texto: 'Dos dados de golpe, y uno más por nivel de espacio', conjuro: { gastaDados: 'todos', pendiente: undefined } },
  ],
  'borrowed knowledge': enHabilidad('Borrowed Knowledge', 'compHab'),
  'skill empowerment': enHabilidad('Skill Empowerment', 'pericia'),
  // Solo en 2014: «You can use this spell to banish an unwilling creature to another plane» (ver `SOLO_SI`)
  'plane shift': [
    { nombre: 'Viajar', texto: 'Tú y hasta ocho criaturas que quieran, cogidas de la mano, a otro plano', tiradas: [], conjuro: { tipo: 'utilidad', objetivos: { tipo: 'aliado', base: 9 }, pendiente: 'El Máster os lleva al otro plano' } },
    { nombre: 'Desterrar', texto: 'Ataque de conjuro a quien toques: si le das y falla CAR, acaba en otro plano', conjuro: { pendiente: undefined } },
  ],
  "tasha's otherworldly guise": [
    disfraz('Planos Inferiores', 'Inmune a fuego y veneno, y a estar envenenado', ['fuego', 'veneno'], 'envenenado'),
    disfraz('Planos Superiores', 'Inmune a radiante y necrótico, y a estar hechizado', ['radiante', 'necrótico'], 'hechizado'),
  ],
};
/** Las formas que solo tiene una edición se reconocen por su texto. */
const SOLO_SI: Record<string, RegExp> = { 'plane shift': /banish an unwilling creature/i };
const conFormas = (h0: HabilidadPj): HabilidadPj => {
  const h = conTransformacion(h0), clave = h.nombre.trim().toLowerCase();
  const modos = h.conjuro && !h.conjuro.modos && (SOLO_SI[clave]?.test(h.descripcion ?? '') ?? true) ? FORMAS[clave] : undefined;
  if (!modos) return h;
  const conjuro = { ...h.conjuro!, modos };
  // Si cada forma dice lo suyo (o nada), lo que quedaba a mano sobra ya antes de elegir
  if (modos.every((m) => m.conjuro && 'pendiente' in m.conjuro)) delete conjuro.pendiente;
  return { ...h, conjuro };
};

/** Las formas de lanzarlo, si tiene. */
export const modosDe = (h: HabilidadPj): ModoConjuro[] => conFormas(h).conjuro?.modos ?? [];

/**
 * El conjuro tal como se lanza con esa forma: sin `modos` (ya está elegido) y con lo suyo encima. Si la forma no es una
 * de las suyas, el conjuro tal cual (y `motivoNoLanzar` pedirá elegir).
 */
export function conModo(h0: HabilidadPj, nombre: string | undefined): HabilidadPj {
  // Polimorfar y los suyos: con lo que la app sabe hacer por ellos (transformaciones.ts)
  const h = conFormas(h0);
  const m = nombre ? modosDe(h).find((x) => x.nombre === nombre) : undefined;
  if (!m || !h.conjuro) return h;
  const { modos: _, ...base } = h.conjuro;
  const conjuro = { ...base, ...m.conjuro };
  // Lo que la forma quita a propósito (un efecto que solo tiene la otra)
  for (const k of Object.keys(m.conjuro ?? {}) as (keyof typeof conjuro)[]) if (conjuro[k] === undefined) delete conjuro[k];
  const r: HabilidadPj = { ...h, conjuro };
  if (m.tiradas) { if (m.tiradas.length) r.tiradas = m.tiradas; else delete r.tiradas; }
  if (m.salvacion === null) delete r.salvacion; else if (m.salvacion) r.salvacion = m.salvacion;
  if (m.tiradas || m.salvacion !== undefined) {
    // Una salvación no lleva tirada de ataque (validarHabilidad)
    if (r.salvacion && r.tiradas) { r.tiradas = r.tiradas.filter((t) => t.tipo !== 'ataque'); if (!r.tiradas.length) delete r.tiradas; }
    r.mecanica = r.salvacion ? 'salvacion' : r.tiradas?.length ? 'tirada' : 'texto';
  }
  // El efecto de la forma lleva su nombre para que se vea cuál es («Enlarge/Reduce: Reducir»)
  if (m.conjuro?.efecto) conjuro.efecto = { ...m.conjuro.efecto, nombre: m.conjuro.efecto.nombre || `${h.nombre}: ${m.nombre}` };
  return r;
}
