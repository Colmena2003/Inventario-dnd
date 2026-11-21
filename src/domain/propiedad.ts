// Quién lleva cada personaje (docs/vtt/ANALISIS.md, A1.3; supabase/07-propiedad.sql). Con cuentas, cada personaje
// tiene uno o varios dueños (el mismo jugador en dos navegadores cuenta dos veces). Uno sin dueño se coge con un clic;
// uno con dueño se pide, y sus dueños o un DM aceptan. Un DM puede llevar cualquiera sin ser su dueño.
// Aquí solo están los datos y las reglas para la pantalla; quien decide de verdad es el servidor.

export interface Dueno {
  personajeId: string;
  usuario: string;
  /** El nombre que dio al entrar o al pedirlo, si dio alguno. */
  nombre: string | null;
  soyYo: boolean;
}

export interface SolicitudPersonaje {
  id: string;
  personajeId: string;
  usuario: string;
  nombre: string | null;
  creado: string;
  /** La he hecho yo. */
  mia: boolean;
  /** Soy dueño de ese personaje o DM: puedo aceptarla o rechazarla. */
  puedoResolver: boolean;
}

export interface Propiedad {
  duenos: Dueno[];
  /** Las pendientes que me tocan: las mías y las que puedo resolver. */
  solicitudes: SolicitudPersonaje[];
}

/**
 * Cómo está un personaje para este navegador en «¿Quién eres?»:
 * - `libre`: sin dueño, se coge con un clic y pasa a ser tuyo;
 * - `mio`: soy uno de sus dueños;
 * - `ajeno`: tiene otros dueños; hay que pedirlo (un DM lo puede llevar igualmente);
 * - `pedido`: tiene otros dueños y ya lo he pedido.
 */
export type EstadoPersonaje = 'libre' | 'mio' | 'ajeno' | 'pedido';

export function estadoPersonaje(p: Propiedad | null, personajeId: string): EstadoPersonaje {
  if (!p) return 'libre';
  const suyos = p.duenos.filter((d) => d.personajeId === personajeId);
  if (!suyos.length) return 'libre';
  if (suyos.some((d) => d.soyYo)) return 'mio';
  return p.solicitudes.some((s) => s.mia && s.personajeId === personajeId) ? 'pedido' : 'ajeno';
}

/** Nombre para enseñar a quien lleva un personaje: el que dio, o «otro jugador». Varios, separados por « y ». */
export function quienLleva(p: Propiedad | null, personajeId: string): string {
  const otros = (p?.duenos ?? []).filter((d) => d.personajeId === personajeId && !d.soyYo);
  if (!otros.length) return '';
  const con = [...new Set(otros.map((d) => d.nombre?.trim() ?? '').filter(Boolean))];
  return con.length ? con.join(' y ') : 'otro jugador';
}

/** Las solicitudes que me esperan para responder (las de otros sobre personajes míos, o todas si soy DM). */
export const solicitudesParaMi = (p: Propiedad | null) => (p?.solicitudes ?? []).filter((s) => s.puedoResolver && !s.mia);

/** Mi solicitud pendiente sobre ese personaje, si la hay. */
export const miSolicitud = (p: Propiedad | null, personajeId: string) =>
  p?.solicitudes.find((s) => s.mia && s.personajeId === personajeId) ?? null;

/** Los personajes de los que es dueño un usuario. */
export const personajesDe = (p: Propiedad | null, usuario: string) =>
  (p?.duenos ?? []).filter((d) => d.usuario === usuario).map((d) => d.personajeId);
