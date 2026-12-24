// La música de la mesa: listas de canciones de YouTube que prepara el Máster y que suenan a la vez para todos.
// Va en los ajustes de la campaña (`party.musica`, fila `ajustes`), que solo cambia el Máster y leen todos: no hace falta
// SQL. Lo que suena se guarda como «qué canción y desde cuándo» (`inicio`, la hora del Máster en que la canción estaría en
// su segundo 0): cada navegador calcula por dónde va con su reloj y se pone ahí. El volumen es de cada uno, no se guarda aquí.

/** Una canción: el vídeo de YouTube (sus 11 letras) y el nombre que se le ve en la lista. */
export interface Cancion {
  id: string;
  video: string;
  titulo: string;
}

export interface ListaMusica {
  id: string;
  nombre: string;
  canciones: Cancion[];
}

/** Lo que suena. Con `pausa`, está parada en ese segundo. */
export interface Sonando {
  listaId: string;
  cancionId: string;
  /** Hora (ms, la del Máster) en que la canción estaría en su segundo 0. */
  inicio: number;
  pausa?: number;
}

export interface MusicaMesa {
  listas: ListaMusica[];
  sonando?: Sonando;
  /** La lista que suena sola al empezar un combate. */
  combate?: string;
  /** La lista de cada escena (id de la escena → id de la lista): suena sola al llevar al grupo allí. */
  escenas?: Record<string, string>;
  /** Lo que sonaba antes del combate y por qué segundo iba, para volver a ello al acabar. */
  antes?: { listaId: string; cancionId: string; segundo: number };
}

export const LISTAS_MAX = 30;
export const CANCIONES_MAX = 100;
export const NOMBRE_LISTA_MAX = 40;
export const TITULO_CANCION_MAX = 120;

/** Lo que el Máster cambia de la música (acción `musica` de accionesMesa.ts). Los ids nuevos vienen dentro. */
export type CambioMusica =
  | { op: 'crear-lista'; listaId: string; nombre: string }
  | { op: 'renombrar-lista'; listaId: string; nombre: string }
  | { op: 'borrar-lista'; listaId: string }
  | { op: 'anadir'; listaId: string; cancionId: string; video: string; titulo: string }
  | { op: 'renombrar'; listaId: string; cancionId: string; titulo: string }
  | { op: 'quitar'; listaId: string; cancionId: string }
  /** La lleva al puesto `a` de su lista. */
  | { op: 'mover'; listaId: string; cancionId: string; a: number }
  /** Pone esa canción para todos, desde su principio (o desde `segundo`). */
  | { op: 'poner'; listaId: string; cancionId: string; segundo?: number }
  | { op: 'pausar'; segundo: number }
  | { op: 'seguir' }
  | { op: 'parar' }
  /**
   * La siguiente de la lista (tras la última, la primera). `trasDe`: solo si aún suena esa (cuando una canción acaba, el
   * navegador del Máster pide la siguiente; con dos pestañas abiertas, la segunda petición ya no hace nada).
   */
  | { op: 'siguiente'; trasDe?: string }
  | { op: 'anterior' }
  // ── Música automática: la pone sola el navegador del Máster (musicaAutomatica) ──
  /** La lista del combate (null: ninguna). */
  | { op: 'lista-combate'; listaId: string | null }
  /** La lista de una escena (null: ninguna). */
  | { op: 'lista-escena'; escenaId: string; listaId: string | null }
  /** Pone la primera canción de esa lista, si no suena ya esa lista. `guardar`: apunta lo que sonaba para volver luego. */
  | { op: 'empezar-lista'; listaId: string; guardar?: true }
  /** Vuelve a lo que sonaba antes del combate, por donde iba. */
  | { op: 'volver' };

const SIN_MUSICA: MusicaMesa = { listas: [] };

/** La música de la campaña, o vacía. */
export const musicaDe = (m: MusicaMesa | undefined): MusicaMesa => (m && Array.isArray(m.listas) ? m : SIN_MUSICA);

/** Las 11 letras del vídeo de un enlace de YouTube (watch, youtu.be, shorts, embed, music), o null si no lo es. */
export function videoDeEnlace(enlace: string): string | null {
  const t = enlace.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(t)) return t;
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  let id: string | null = null;
  if (host === 'youtu.be') id = u.pathname.split('/')[1] ?? null;
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (u.pathname === '/watch') id = u.searchParams.get('v');
    else {
      const m = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/?#]+)/);
      id = m?.[1] ?? null;
    }
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

/** El segundo del enlace (`?t=90`, `t=1m30s`), o 0. */
export function segundoDeEnlace(enlace: string): number {
  const m = enlace.match(/[?&#]t=(\d+h)?(\d+m)?(\d+)s?\b/);
  if (!m) return 0;
  return (parseInt(m[1] ?? '0') || 0) * 3600 + (parseInt(m[2] ?? '0') || 0) * 60 + (parseInt(m[3]) || 0);
}

export const listaDe = (m: MusicaMesa | undefined, listaId: string | undefined) => musicaDe(m).listas.find((l) => l.id === listaId);

/** La lista y la canción que suenan (o están en pausa), si siguen existiendo. */
export function loQueSuena(m: MusicaMesa | undefined): { lista: ListaMusica; cancion: Cancion; sonando: Sonando } | null {
  const s = musicaDe(m).sonando;
  if (!s) return null;
  const lista = listaDe(m, s.listaId);
  const cancion = lista?.canciones.find((c) => c.id === s.cancionId);
  return lista && cancion ? { lista, cancion, sonando: s } : null;
}

/** Por qué segundo va la canción a esta hora (ms). */
export function segundoActual(s: Sonando, ahora: number): number {
  if (s.pausa != null) return s.pausa;
  return Math.max(0, (ahora - s.inicio) / 1000);
}

const nombreLimpio = (n: unknown, max: number): string => (typeof n === 'string' ? n.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const idValido = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= 80;
const segundoValido = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x < 1e6;

/** Por qué no vale ese cambio (null si vale). */
export function motivoMusica(m: MusicaMesa | undefined, c: CambioMusica): string | null {
  const mu = musicaDe(m);
  if (!c || typeof c !== 'object') return 'Ese cambio de música no es válido';
  const lista = 'listaId' in c ? mu.listas.find((l) => l.id === c.listaId) : undefined;
  switch (c.op) {
    case 'crear-lista':
      if (!idValido(c.listaId) || lista) return 'Esa lista ya existe';
      if (mu.listas.length >= LISTAS_MAX) return `Como mucho ${LISTAS_MAX} listas`;
      return nombreLimpio(c.nombre, NOMBRE_LISTA_MAX) ? null : 'Ponle un nombre a la lista';
    case 'renombrar-lista':
      if (!lista) return 'Esa lista ya no está';
      return nombreLimpio(c.nombre, NOMBRE_LISTA_MAX) ? null : 'Ponle un nombre a la lista';
    case 'borrar-lista':
      return lista ? null : 'Esa lista ya no está';
    case 'anadir':
      if (!lista) return 'Esa lista ya no está';
      if (!idValido(c.cancionId) || lista.canciones.some((x) => x.id === c.cancionId)) return 'Esa canción ya está';
      if (lista.canciones.length >= CANCIONES_MAX) return `Como mucho ${CANCIONES_MAX} canciones por lista`;
      return typeof c.video === 'string' && /^[A-Za-z0-9_-]{11}$/.test(c.video) ? null : 'Eso no es un enlace de YouTube';
    case 'renombrar':
      if (!lista?.canciones.some((x) => x.id === c.cancionId)) return 'Esa canción ya no está';
      return nombreLimpio(c.titulo, TITULO_CANCION_MAX) ? null : 'Ponle un nombre a la canción';
    case 'quitar':
    case 'mover':
      if (!lista?.canciones.some((x) => x.id === c.cancionId)) return 'Esa canción ya no está';
      return c.op === 'mover' && !(Number.isInteger(c.a) && c.a >= 0) ? 'Ese puesto no vale' : null;
    case 'poner':
      if (!lista?.canciones.some((x) => x.id === c.cancionId)) return 'Esa canción ya no está';
      return c.segundo === undefined || segundoValido(c.segundo) ? null : 'Ese segundo no vale';
    case 'pausar':
      return segundoValido(c.segundo) ? null : 'Ese segundo no vale';
    case 'seguir':
    case 'parar':
    case 'siguiente':
    case 'anterior':
    case 'volver':
      return null;
    case 'lista-combate':
      return c.listaId === null || mu.listas.some((l) => l.id === c.listaId) ? null : 'Esa lista ya no está';
    case 'lista-escena':
      if (!idValido(c.escenaId)) return 'Esa escena no vale';
      return c.listaId === null || mu.listas.some((l) => l.id === c.listaId) ? null : 'Esa lista ya no está';
    case 'empezar-lista':
      return lista ? null : 'Esa lista ya no está';
    default:
      return 'Ese cambio de música no existe';
  }
}

/** La canción de al lado en su lista (`paso` 1 o -1), dando la vuelta. */
function deAlLado(lista: ListaMusica, cancionId: string, paso: 1 | -1): Cancion | undefined {
  const n = lista.canciones.length;
  if (!n) return undefined;
  const i = lista.canciones.findIndex((x) => x.id === cancionId);
  return lista.canciones[i < 0 ? 0 : (i + paso + n) % n];
}

/**
 * Aplica un cambio a la música. Puro: `fecha` es la de la acción (la hora del Máster), que marca desde cuándo suena una
 * canción. Lanza un Error con el motivo si no vale.
 */
export function cambiarMusica(m: MusicaMesa | undefined, c: CambioMusica, fecha: number): MusicaMesa {
  const motivo = motivoMusica(m, c);
  if (motivo) throw new Error(motivo);
  const mu = musicaDe(m);
  // `null` para: sin segundo argumento, lo que suena se queda como estaba
  const conListas = (listas: ListaMusica[], sonando: Sonando | null | undefined = mu.sonando): MusicaMesa => {
    const { sonando: _s, listas: _l, ...resto } = mu;
    return sonando ? { ...resto, listas, sonando } : { ...resto, listas };
  };
  const conLista = (listaId: string, f: (l: ListaMusica) => ListaMusica) => mu.listas.map((l) => (l.id === listaId ? f(l) : l));
  const sonando = mu.sonando;
  switch (c.op) {
    case 'crear-lista':
      return conListas([...mu.listas, { id: c.listaId, nombre: nombreLimpio(c.nombre, NOMBRE_LISTA_MAX), canciones: [] }]);
    case 'renombrar-lista':
      return conListas(conLista(c.listaId, (l) => ({ ...l, nombre: nombreLimpio(c.nombre, NOMBRE_LISTA_MAX) })));
    case 'borrar-lista': {
      const r = conListas(mu.listas.filter((l) => l.id !== c.listaId), sonando?.listaId === c.listaId ? null : sonando);
      // Nada se queda apuntando a la lista borrada
      if (r.combate === c.listaId) delete r.combate;
      if (r.antes?.listaId === c.listaId) delete r.antes;
      if (r.escenas) {
        const escenas = Object.fromEntries(Object.entries(r.escenas).filter(([, l]) => l !== c.listaId));
        if (Object.keys(escenas).length) r.escenas = escenas; else delete r.escenas;
      }
      return r;
    }
    case 'anadir': {
      const titulo = nombreLimpio(c.titulo, TITULO_CANCION_MAX) || 'Canción de YouTube';
      return conListas(conLista(c.listaId, (l) => ({ ...l, canciones: [...l.canciones, { id: c.cancionId, video: c.video, titulo }] })));
    }
    case 'renombrar':
      return conListas(conLista(c.listaId, (l) => ({ ...l, canciones: l.canciones.map((x) => (x.id === c.cancionId ? { ...x, titulo: nombreLimpio(c.titulo, TITULO_CANCION_MAX) } : x)) })));
    case 'quitar': {
      const quitaLaQueSuena = sonando?.listaId === c.listaId && sonando.cancionId === c.cancionId;
      return conListas(conLista(c.listaId, (l) => ({ ...l, canciones: l.canciones.filter((x) => x.id !== c.cancionId) })), quitaLaQueSuena ? null : sonando);
    }
    case 'mover':
      return conListas(conLista(c.listaId, (l) => {
        const x = l.canciones.find((y) => y.id === c.cancionId)!;
        const resto = l.canciones.filter((y) => y.id !== c.cancionId);
        const a = Math.min(c.a, resto.length);
        return { ...l, canciones: [...resto.slice(0, a), x, ...resto.slice(a)] };
      }));
    case 'poner':
      return conListas(mu.listas, { listaId: c.listaId, cancionId: c.cancionId, inicio: fecha - Math.round((c.segundo ?? 0) * 1000) });
    case 'pausar':
      return sonando ? conListas(mu.listas, { ...sonando, pausa: Math.round(c.segundo * 10) / 10 }) : mu;
    case 'seguir': {
      if (!sonando || sonando.pausa == null) return mu;
      const { pausa, ...resto } = sonando;
      return conListas(mu.listas, { ...resto, inicio: fecha - Math.round(pausa * 1000) });
    }
    case 'parar':
      return conListas(mu.listas, null);
    case 'lista-combate': {
      const { combate: _c, ...resto } = mu;
      return c.listaId ? { ...resto, combate: c.listaId } : resto;
    }
    case 'lista-escena': {
      const escenas = { ...(mu.escenas ?? {}) };
      if (c.listaId) escenas[c.escenaId] = c.listaId; else delete escenas[c.escenaId];
      const { escenas: _e, ...resto } = mu;
      return Object.keys(escenas).length ? { ...resto, escenas } : resto;
    }
    case 'empezar-lista': {
      const lista = mu.listas.find((l) => l.id === c.listaId)!;
      if (sonando?.listaId === lista.id && sonando.pausa == null) return mu;
      const primera = lista.canciones[0];
      if (!primera) return mu;
      const ahora = loQueSuena(mu);
      const r = conListas(mu.listas, { listaId: lista.id, cancionId: primera.id, inicio: fecha });
      if (c.guardar && ahora && ahora.sonando.pausa == null) {
        r.antes = { listaId: ahora.lista.id, cancionId: ahora.cancion.id, segundo: Math.round(segundoActual(ahora.sonando, fecha) * 10) / 10 };
      } else delete r.antes;
      return r;
    }
    case 'volver': {
      const a = mu.antes;
      const { antes: _a, ...sin } = mu;
      if (!a) return mu;
      const sigue = mu.listas.find((l) => l.id === a.listaId)?.canciones.some((x) => x.id === a.cancionId);
      if (!sigue) return sin;
      const { sonando: _s, ...resto } = sin;
      return { ...resto, sonando: { listaId: a.listaId, cancionId: a.cancionId, inicio: fecha - Math.round(a.segundo * 1000) } };
    }
    case 'siguiente':
    case 'anterior': {
      const ahora = loQueSuena(mu);
      if (!ahora) return mu;
      if (c.op === 'siguiente' && c.trasDe && c.trasDe !== ahora.cancion.id) return mu;
      const otra = deAlLado(ahora.lista, ahora.cancion.id, c.op === 'siguiente' ? 1 : -1)!;
      return conListas(mu.listas, { listaId: ahora.lista.id, cancionId: otra.id, inicio: fecha });
    }
  }
}

/** Cómo está la mesa para la música automática: si hay combate y en qué escena está el grupo. */
export interface MomentoMesa {
  combate: boolean;
  escenaId?: string;
}

/**
 * Lo que la música tiene que hacer sola al pasar la mesa de `antes` a `ahora` (o null): al empezar un combate, su lista
 * (apuntando lo que sonaba); al acabarlo, volver a lo de antes o a la lista de la escena; al llevar al grupo a otra
 * escena fuera de combate, la lista de esa escena. Lo lanza el navegador del Máster.
 */
export function musicaAutomatica(m: MusicaMesa | undefined, antes: MomentoMesa, ahora: MomentoMesa): CambioMusica | null {
  const mu = musicaDe(m);
  const conCanciones = (id: string | undefined) => (id && mu.listas.find((l) => l.id === id)?.canciones.length ? id : undefined);
  const deEscena = conCanciones(ahora.escenaId ? mu.escenas?.[ahora.escenaId] : undefined);
  if (!antes.combate && ahora.combate) {
    const combate = conCanciones(mu.combate);
    return combate ? { op: 'empezar-lista', listaId: combate, guardar: true } : null;
  }
  if (antes.combate && !ahora.combate) {
    // Solo si sigue sonando la del combate: si el Máster ha puesto otra cosa, se respeta
    if (!mu.combate || mu.sonando?.listaId !== mu.combate) return null;
    if (mu.antes) return { op: 'volver' };
    return deEscena ? { op: 'empezar-lista', listaId: deEscena } : { op: 'parar' };
  }
  if (!ahora.combate && antes.escenaId !== ahora.escenaId && deEscena) return { op: 'empezar-lista', listaId: deEscena };
  return null;
}
