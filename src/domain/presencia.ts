// Los otros dos canales de la mesa (docs/vtt/ANALISIS.md, A1.6), además del persistente (las tablas):
//   · presencia: quién está conectado ahora, con qué rol y personaje y, cuando haya tablero, en qué escena;
//   · efímero: avisos que no se guardan y caducan solos: «está escribiendo…» y, con el tablero, arrastres, punteros
//     y la regla de medir. Los punteros de los demás se quitaron el 2026-12-01 (la web iba peor).
// Aquí están los datos y las reglas para enseñarlos; los lleva store/mesa.ts por un canal de Supabase Realtime.

/** Un navegador conectado a la campaña. */
export interface Presente {
  /** Usuario anónimo (con cuentas) o un id de esta pestaña. */
  usuario: string;
  /** Con qué nombre firma: su personaje, «DM» o el del espectador. */
  nombre: string;
  rol: 'dm' | 'jugador' | 'espectador' | null;
  personajeId?: string;
  /** La escena del tablero que tiene abierta (B1); null mientras no hay tablero. */
  escena: string | null;
  /** Desde cuándo está conectado (ms). */
  desde: number;
  /** A quién apunta (M-6): actores que marca como objetivos, con su color. Lo ven todos, no se guarda. */
  objetivos?: string[];
  /** El color del jugador (#rrggbb), para pintar sus marcas. */
  color?: string;
}

/** Lo que viaja por el canal efímero. Nada de esto se guarda. */
export type Efimero =
  | { tipo: 'escribiendo'; quien: string; nombre: string }
  | { tipo: 'dejo-de-escribir'; quien: string }
  // ── El tablero (M-1e). Las coordenadas, en píxeles del mapa de esa escena; `color`, el del jugador (#rrggbb) ──
  /** Un ping (Alt + clic, o mantener el dedo). `centrar`: el Máster lleva ahí la vista de todos. */
  | { tipo: 'ping'; quien: string; nombre: string; color: string; escena: string | null; x: number; y: number; centrar?: boolean }
  /** «Seguid mi cámara»: lo que el Máster está mirando (el centro de su vista y su zoom). */
  | { tipo: 'camara'; quien: string; escena: string | null; x: number; y: number; zoom: number }
  // ── Mover y medir (M-3). Aquí las coordenadas van en casillas (las de las fichas) ──
  /** Arrastra una ficha: los demás ven el fantasma en `destino` y la ruta por `puntos` (sin el origen). */
  | { tipo: 'arrastre'; quien: string; color: string; escena: string | null; fichaId: string; puntos: { x: number; y: number }[]; destino: { x: number; y: number } }
  /** Mide con la regla: los puntos (casillas, centro incluido) y los pies. */
  | { tipo: 'regla'; quien: string; nombre: string; color: string; escena: string | null; puntos: { x: number; y: number }[]; pies: number }
  /** Ha soltado la ficha o la regla (o lo ha dejado). */
  | { tipo: 'fin-trazo'; quien: string };

/** El color de los avisos del tablero: el del jugador si es un #rrggbb; si no, latón. */
export const COLOR_MASTER = '#e0ba62';
export const colorValido = (c: unknown): string => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : COLOR_MASTER);

/** Cuánto dura un «está escribiendo» sin un aviso nuevo, y cada cuánto se repite el aviso mientras se escribe. */
export const ESCRIBIENDO_MS = 4000;
export const REPETIR_ESCRIBIENDO_MS = 2000;

/** Quién escribe ahora: los avisos que no han caducado, sin quien mira (yo). */
export interface Escribiendo { quien: string; nombre: string; hasta: number }

export function anotarEfimero(lista: Escribiendo[], e: Efimero, ahora: number): Escribiendo[] {
  // Los avisos del tablero (ping, cámara) no dicen nada de quién escribe
  if (e.tipo !== 'escribiendo' && e.tipo !== 'dejo-de-escribir') return lista;
  const sin = lista.filter((x) => x.quien !== e.quien && x.hasta > ahora);
  return e.tipo === 'escribiendo' ? [...sin, { quien: e.quien, nombre: e.nombre, hasta: ahora + ESCRIBIENDO_MS }] : sin;
}

/** «Nerys está escribiendo…», «Nerys y Brom están escribiendo…», «Varios están escribiendo…». */
export function textoEscribiendo(lista: Escribiendo[], ahora: number): string {
  const nombres = [...new Set(lista.filter((x) => x.hasta > ahora).map((x) => x.nombre))];
  if (!nombres.length) return '';
  if (nombres.length === 1) return `${nombres[0]} está escribiendo…`;
  if (nombres.length === 2) return `${nombres[0]} y ${nombres[1]} están escribiendo…`;
  return 'Varios están escribiendo…';
}

/** Lo que llega de Realtime (varias entradas por usuario si tiene dos pestañas): uno por usuario, el más antiguo. */
export function presentesDe(estado: Record<string, unknown[]>): Presente[] {
  const porUsuario = new Map<string, Presente>();
  for (const lista of Object.values(estado)) {
    for (const x of lista) {
      const p = x as Partial<Presente>;
      if (typeof p.usuario !== 'string' || typeof p.nombre !== 'string') continue;
      const ya = porUsuario.get(p.usuario);
      const objetivos = Array.isArray(p.objetivos) ? p.objetivos.filter((x): x is string => typeof x === 'string').slice(0, OBJETIVOS_MAX) : [];
      const este: Presente = {
        usuario: p.usuario, nombre: p.nombre, rol: p.rol ?? null, escena: p.escena ?? null, desde: p.desde ?? 0,
        ...(p.personajeId ? { personajeId: p.personajeId } : {}),
        ...(objetivos.length ? { objetivos } : {}), ...(p.color !== undefined ? { color: colorValido(p.color) } : {}),
      };
      if (!ya || este.desde < ya.desde) porUsuario.set(p.usuario, este);
    }
  }
  return [...porUsuario.values()].sort((a, b) => a.desde - b.desde);
}

// ── Objetivos (M-6) ───────────────────────────────────────────────

/** Cuántos objetivos puede marcar uno a la vez (los de un Proyectil mágico de nivel alto caben de sobra). */
export const OBJETIVOS_MAX = 10;

/** Una marca de objetivo sobre una ficha: quién apunta y con qué color. */
export interface MarcaObjetivo { usuario: string; nombre: string; color: string }

/** Quiénes apuntan a cada actor, en esa escena (las marcas de los que miran otra escena no salen). */
export function marcasObjetivo(presentes: readonly Presente[], escena: string | null): Map<string, MarcaObjetivo[]> {
  const res = new Map<string, MarcaObjetivo[]>();
  for (const p of presentes) {
    if (p.escena !== escena) continue;
    for (const id of p.objetivos ?? []) {
      const lista = res.get(id) ?? [];
      lista.push({ usuario: p.usuario, nombre: p.nombre, color: colorValido(p.color) });
      res.set(id, lista);
    }
  }
  return res;
}
