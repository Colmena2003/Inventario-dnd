// Habilidades escritas a mano en la ficha de cada personaje (rasgos de clase, conjuros, cosas caseras): con
// su texto completo, una tirada opcional y usos que vuelven con un descanso (uso.ts, prepararRecarga).

import { parsearFormula } from './dados';
import { DESCRIPCION_MAX } from './registro';
import { nuevoId } from './reglas';
import type { Estado, HabilidadPj, Personaje, TarjetaHabilidad, TipoHabilidadPj } from './tipos';

export const TIPOS_HABILIDAD: { id: TipoHabilidadPj; texto: string }[] = [
  { id: 'rasgo', texto: 'Rasgo' }, { id: 'conjuro', texto: 'Conjuro' }, { id: 'accion', texto: 'Acción' },
  { id: 'pasiva', texto: 'Pasiva' }, { id: 'homebrew', texto: 'Casera' },
];

export const COSTES = ['Acción', 'Acción adicional', 'Reacción', 'Gratuita', '1 minuto', 'Ritual'];

/** Por qué no se puede guardar (o null). */
export function validarHabilidad(h: HabilidadPj): string | null {
  if (!h.nombre.trim()) return 'Ponle un nombre';
  if (h.nombre.length > 80) return 'El nombre es demasiado largo';
  if ((h.descripcion ?? '').length > DESCRIPCION_MAX) return `La descripción no puede pasar de ${DESCRIPCION_MAX} letras`;
  if (h.tirada?.trim() && !parsearFormula(h.tirada)) return 'La tirada no se entiende: escribe dados como 8d6 o 1d20+5';
  if (h.usosMax != null && !(Number.isInteger(h.usosMax) && h.usosMax >= 1 && h.usosMax <= 99)) return 'Los usos tienen que ser un número entre 1 y 99';
  return null;
}

function limpiar(h: HabilidadPj): HabilidadPj {
  const r: HabilidadPj = { ...h, nombre: h.nombre.trim() };
  for (const k of ['coste', 'descripcion', 'tirada', 'recarga'] as const) {
    const v = r[k]?.trim();
    if (v) r[k] = v; else delete r[k];
  }
  if (!r.tirada) delete r.efectoTirada;
  if (r.usosMax == null) { delete r.usos; delete r.usosMax; delete r.recarga; } else r.usos = Math.min(r.usosMax, r.usos ?? r.usosMax);
  return r;
}

const conHabilidades = (e: Estado, pjId: string, f: (l: HabilidadPj[], p: Personaje) => HabilidadPj[]): Estado => {
  const p = e.personajes.find((x) => x.id === pjId);
  if (!p) throw new Error('El personaje ya no existe');
  return { ...e, personajes: e.personajes.map((x) => (x.id === pjId ? { ...x, habilidades: f(x.habilidades ?? [], x) } : x)) };
};

/** Crea (sin id o con uno que no existe) o guarda una habilidad. */
export function guardarHabilidad(e: Estado, pjId: string, h: HabilidadPj): Estado {
  const motivo = validarHabilidad(h);
  if (motivo) throw new Error(motivo);
  const limpia = limpiar({ ...h, id: h.id || nuevoId('h') });
  return conHabilidades(e, pjId, (l) => (l.some((x) => x.id === limpia.id) ? l.map((x) => (x.id === limpia.id ? limpia : x)) : [...l, limpia]));
}

export const borrarHabilidad = (e: Estado, pjId: string, id: string) => conHabilidades(e, pjId, (l) => l.filter((x) => x.id !== id));

/** Sube (−1) o baja (+1) una habilidad en la lista. */
export function moverHabilidad(e: Estado, pjId: string, id: string, delta: -1 | 1): Estado {
  return conHabilidades(e, pjId, (l) => {
    const i = l.findIndex((x) => x.id === id), j = i + delta;
    if (i < 0 || j < 0 || j >= l.length) return l;
    const r = l.slice();
    [r[i], r[j]] = [r[j], r[i]];
    return r;
  });
}

/** Gasta (−1) o devuelve (+1) un uso. Sin usos que gastar, falla. */
export function usarHabilidad(e: Estado, pjId: string, id: string, delta: number): Estado {
  return conHabilidades(e, pjId, (l) => l.map((x) => {
    if (x.id !== id || x.usosMax == null) return x;
    const actual = x.usos ?? x.usosMax;
    if (delta < 0 && actual <= 0) throw new Error(`${x.nombre}: sin usos`);
    return { ...x, usos: Math.max(0, Math.min(x.usosMax, actual + delta)) };
  }));
}

/** Lo que se envía al chat: una copia, para que la tarjeta no cambie si luego se edita. */
export const tarjetaDe = (h: HabilidadPj): TarjetaHabilidad => ({
  habilidadId: h.id, nombre: h.nombre, tipo: h.tipo, coste: h.coste, descripcion: h.descripcion?.slice(0, DESCRIPCION_MAX),
  tirada: h.tirada, efectoTirada: h.efectoTirada,
});
