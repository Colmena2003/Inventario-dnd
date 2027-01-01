// Campañas: cada una es una party con sus propios datos y reglas. Aquí está lo que no depende de dónde se
// guardan (store/campanas.ts): los datos de la portada, crear una vacía y el resumen de la pantalla de inicio.

import { estadoVacio } from './objetos';
import { ID_PRINCIPAL, NOMBRE_PRINCIPAL } from './escenas';
import { EDICION_DEFECTO, edicionDe, type Edicion } from './ediciones';
import { cambiarHerramientas, HERRAMIENTAS_DEFECTO, type SeleccionHerramientas } from './herramientas';
import { nivelTotal } from './reglas';
import type { Estado, Party, Personaje } from './tipos';

/** Lo que se rellena al crear o editar una campaña. */
export type DatosCampana = Pick<Party, 'nombre' | 'imagenUrl' | 'premisa' | 'ambientacion' | 'dirige' | 'proximaSesion'>;

export const NOMBRE_MAX = 60;
export const PREMISA_MAX = 600;

export function validarCampana(d: DatosCampana): string | null {
  if (!d.nombre.trim()) return 'Ponle un nombre a la campaña';
  if (d.nombre.trim().length > NOMBRE_MAX) return `El nombre no puede pasar de ${NOMBRE_MAX} letras`;
  if ((d.premisa ?? '').length > PREMISA_MAX) return `La premisa no puede pasar de ${PREMISA_MAX} letras`;
  if (d.proximaSesion && !/^\d{4}-\d{2}-\d{2}$/.test(d.proximaSesion)) return 'La fecha de la próxima sesión no es válida';
  return null;
}

/** Quita espacios sobrantes y los campos vacíos para no guardar restos del formulario. */
function limpiar(d: DatosCampana): DatosCampana {
  const t = (s?: string) => s?.trim() || undefined;
  return { nombre: d.nombre.trim(), imagenUrl: t(d.imagenUrl), premisa: t(d.premisa), ambientacion: t(d.ambientacion), dirige: t(d.dirige), proximaSesion: t(d.proximaSesion) };
}

/** Una campaña nueva, sin personajes ni objetos, con las reglas de la edición y las herramientas elegidas. */
export function nuevaCampana(d: DatosCampana, edicion: Edicion = EDICION_DEFECTO, ahora = Date.now(), herramientas: SeleccionHerramientas = HERRAMIENTAS_DEFECTO): Estado {
  const e = estadoVacio();
  // Nace con su escena principal (domain/escenas.ts): adonde van los jugadores que no están en otra
  const principal = { id: ID_PRINCIPAL, nombre: NOMBRE_PRINCIPAL, visible: true as const, principal: true as const, creada: ahora, actualizada: ahora };
  return cambiarHerramientas({ ...e, escenas: [principal], party: { ...e.party, ...limpiar(d), creada: ahora, reglas: { edicion } } }, herramientas);
}

export function cambiarDatosCampana(e: Estado, d: DatosCampana): Estado {
  const motivo = validarCampana(d);
  if (motivo) throw new Error(motivo);
  const party: Party = { ...e.party };
  for (const k of ['imagenUrl', 'premisa', 'ambientacion', 'dirige', 'proximaSesion'] as const) delete party[k];
  return { ...e, party: { ...party, ...limpiar(d) } };
}

/** Lo que enseña la pantalla de inicio de una campaña sin descargarla entera. */
export interface ResumenCampana {
  /** Código de la party compartida o id de la campaña de este navegador. */
  id: string;
  local: boolean;
  party: Party;
  personajes: Pick<Personaje, 'id' | 'nombre' | 'raza' | 'clases' | 'imagenUrl' | 'color' | 'pvActual' | 'pvMax'>[];
  /** Última vez que alguien guardó algo (ms). */
  actualizado: number;
}

export const resumenDe = (id: string, local: boolean, e: Pick<Estado, 'party' | 'personajes'>, actualizado: number): ResumenCampana => ({
  id, local, actualizado,
  party: e.party,
  // Lo guardado aquí no ha pasado por `migrar`: una campaña a medias no puede dejar sin lista (ni sin app) a las demás
  personajes: (Array.isArray(e.personajes) ? e.personajes : []).map(({ id: pid, nombre, raza, clases, imagenUrl, color, pvActual, pvMax }) => ({ id: pid, nombre: nombre ?? '', raza, clases: clases ?? [], imagenUrl, color, pvActual, pvMax })),
});

/** Nivel medio de la party, redondeado; 0 si no hay personajes. */
export const nivelMedio = (r: Pick<ResumenCampana, 'personajes'>) =>
  r.personajes.length ? Math.round(r.personajes.reduce((s, p) => s + nivelTotal(p as Personaje), 0) / r.personajes.length) : 0;

export const edicionDeResumen = (r: ResumenCampana): Edicion => edicionDe(r);

/** El día del calendario de aquí, en días (para restarlos sin que estorbe el cambio de hora). */
const diaDe = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;

/** «hoy», «ayer», «hace 3 días», «hace 2 meses»… Por días del calendario: lo de anoche es «ayer», no «hoy». */
export function haceCuanto(ms: number, ahora = Date.now()): string {
  const dias = diaDe(new Date(ahora)) - diaDe(new Date(ms));
  if (dias <= 0) return 'hoy';
  if (dias === 1) return 'ayer';
  if (dias < 30) return `hace ${dias} días`;
  const meses = Math.floor(dias / 30);
  if (meses < 12) return meses === 1 ? 'hace un mes' : `hace ${meses} meses`;
  const anos = Math.floor(meses / 12);
  return anos === 1 ? 'hace un año' : `hace ${anos} años`;
}

/** Días que faltan para la próxima sesión (0 = hoy); null si no hay o ya pasó. */
export function diasParaSesion(fecha: string | undefined, ahora = new Date()): number | null {
  if (!fecha) return null;
  const [a, m, d] = fecha.split('-').map(Number);
  const dias = Date.UTC(a, m - 1, d) / 86_400_000 - diaDe(ahora);
  return dias >= 0 ? dias : null;
}

/** Las campañas en las que se ha jugado hace menos van primero. */
export const ordenarCampanas = (l: ResumenCampana[]) => [...l].sort((a, b) => b.actualizado - a.actualizado);
