// Niveles de acceso (docs/vtt/ANALISIS.md, A1.3 y A1.5), como en Foundry: qué ve cada miembro de cada cosa.
//   · ninguno: no la ve (ni sabe que existe);
//   · limitado: ve lo justo para reconocerla (nombre, imagen…), no sus datos;
//   · observador: la ve entera, pero no la cambia (salvo lo que las reglas de la mesa le dejen);
//   · dueño: la ve y la maneja.
// Quien decide de verdad es el servidor (supabase/08-tablas.sql, `ver_fila`), que no manda a cada navegador lo que no
// debe ver. Estas funciones son la misma regla escrita en el dominio: la usan las pruebas y la pantalla, y las listas de
// campos de aquí deben coincidir con las del SQL (lo comprueba acceso.test.ts).

import type { Fila } from './tablas';

export type NivelAcceso = 'ninguno' | 'limitado' | 'observador' | 'dueno';

export const NIVELES: { id: Exclude<NivelAcceso, 'dueno'>; nombre: string; texto: string }[] = [
  { id: 'observador', nombre: 'A la vista', texto: 'La party ve todo lo apuntado' },
  { id: 'limitado', nombre: 'Solo de vista', texto: 'La party ve el nombre y la imagen, no sus datos' },
  { id: 'ninguno', nombre: 'Oculta', texto: 'Solo la ve el DM' },
];

/** Quien lee: si es DM de la campaña y qué personajes lleva o son suyos. */
export interface Lector {
  esDm: boolean;
  personajes: string[];
}

/** Los campos que ve quien tiene acceso limitado, por tabla. */
export const CAMPOS_LIMITADOS = {
  // El token y lo que ocupa también: los jugadores ven la ficha de la criatura en el mapa (M-2)
  bestiario: ['id', 'nombre', 'imagenUrl', 'tokenUrl', 'actitud', 'tipo', 'tamano', 'espacio', 'acceso', 'creada', 'actualizada'],
  // Una ficha oculta de la biblioteca: lo justo para saber que existe (y no crear otra igual) y a quién se reserva
  biblioteca: ['id', 'ocultaPara', 'soloPara', 'soloDm', 'creada', 'actualizada'],
  // Un objeto sin identificar (visibilidad.ts): dónde está, cuántos, lo que pesa y su aspecto; no lo que es
  objetos: ['id', 'propietario', 'equipadoEn', 'cantidad', 'posicion', 'dentroDe', 'pesoKg', 'ranuraEquipo', 'acceso', 'loVen', 'aspecto', 'creadoPor'],
} as const;

/** Los campos que solo ve el DM (el servidor los guarda aparte). */
export const CAMPOS_DM = {
  personajes: ['notasDm'],
  bestiario: ['notasDm'],
  instancias: ['notasDm'],
  // Lo que hay dentro de un cofre (cofres.ts) no se ve hasta abrirlo, aunque el cofre esté a la vista (R1)
  // (y la CD para forzarlo y si esta vez sube de tier: fase 3)
  cofres: ['lineas', 'preparado', 'notaDm', 'cd', 'mejora', 'sube'],
} as const;

/** Qué nivel tiene el lector sobre una fila. */
export function nivelFila(f: Pick<Fila, 't' | 's' | 'para' | 'quien' | 'acceso'>, l: Lector): NivelAcceso {
  const mio = (pj: string | null | undefined) => !!pj && l.personajes.includes(pj);
  switch (f.t) {
    case 'objetos':
      // Lo que hay dentro de una bolsa privada solo lo ve el jugador de su personaje (ni el DM, como en la pantalla)
      if (f.s && !mio(f.s)) return 'ninguno';
      if (l.esDm) return 'dueno';
      // A1.3 (visibilidad.ts): oculto, de solo algunos personajes o sin identificar
      if (f.acceso === 'ninguno') return 'ninguno';
      if (f.para && !f.para.split(',').some((id) => mio(id))) return 'ninguno';
      return f.acceso === 'limitado' ? 'limitado' : 'dueno';
    case 'biblioteca':
      // Reservada al DM: todos sus objetos están ocultos o sin identificar
      if (f.acceso === 'ninguno' && !l.esDm) return 'ninguno';
      return !f.s || mio(f.s) ? 'observador' : 'limitado';
    case 'registro':
      // Un mensaje privado: quien lo escribe y a quien va («dm» es el DM)
      if (!f.para) return 'observador';
      if (mio(f.para) || mio(f.quien)) return 'observador';
      if (l.esDm && (f.para === 'dm' || f.quien === 'dm')) return 'observador';
      return 'ninguno';
    case 'bestiario':
      if (l.esDm) return 'dueno';
      return f.acceso === 'ninguno' ? 'ninguno' : f.acceso === 'limitado' ? 'limitado' : 'observador';
    case 'documentos':
      // El diario: el DM lo ve todo; los demás, lo compartido con todos o con uno de sus personajes
      if (l.esDm) return 'dueno';
      if (f.acceso === 'observador') return 'observador';
      return (f.para ?? '').split(',').some((id) => mio(id)) ? 'observador' : 'ninguno';
    case 'instancias':
      // Una criatura en combate oculta (emboscada) solo la ve el DM; las demás, todos, pero solo el DM las maneja
      if (l.esDm) return 'dueno';
      return f.acceso === 'ninguno' ? 'ninguno' : 'observador';
    case 'escenas':
      // Una escena preparada (aún no a la vista) solo la ve el DM, que es el único que las cambia (escenas.ts)
      if (l.esDm) return 'dueno';
      return f.acceso === 'ninguno' ? 'ninguno' : 'observador';
    case 'fichas':
      // Una ficha escondida, de una escena preparada o de una criatura oculta solo la ve el DM (fichas.ts); las demás,
      // todos. Mover la suya lo deja el servidor aparte (aplicar_accion), no el nivel
      if (l.esDm) return 'dueno';
      return f.acceso === 'ninguno' ? 'ninguno' : 'observador';
    case 'tiendas':
      // Una tienda cerrada solo la ve el Máster (tiendas.ts)
      if (l.esDm) return 'dueno';
      return f.acceso === 'ninguno' ? 'ninguno' : 'observador';
    case 'cofres':
      // Un cofre que no está a la vista solo lo ve el Máster (cofres.ts); lo de dentro, nunca (CAMPOS_DM)
      if (l.esDm) return 'dueno';
      return f.acceso === 'ninguno' ? 'ninguno' : 'observador';
    case 'tratos':
      // Un trato: el Máster y el jugador del personaje que trata
      if (l.esDm) return 'dueno';
      return mio(f.para) ? 'observador' : 'ninguno';
    case 'conocidos':
      // El registro de PNJ de la party (conocidos.ts): como el diario, a la vista de todos o solo de algunos personajes
      if (l.esDm) return 'dueno';
      if (f.acceso === 'observador') return 'observador';
      return (f.para ?? '').split(',').some((id) => mio(id)) ? 'observador' : 'ninguno';
    default:
      return 'observador';
  }
}

/** La fila tal como la ve el lector (null si no la ve): limitada a sus campos y sin los del DM si no lo es. */
export function filaPara(f: Fila, l: Lector): Fila | null {
  const nivel = nivelFila(f, l);
  if (nivel === 'ninguno') return null;
  let d = f.d;
  if (nivel === 'limitado') {
    const campos = CAMPOS_LIMITADOS[f.t as keyof typeof CAMPOS_LIMITADOS] as readonly string[] | undefined;
    if (campos) d = Object.fromEntries(Object.entries(d).filter(([k]) => campos.includes(k)));
  }
  const delDm = CAMPOS_DM[f.t as keyof typeof CAMPOS_DM] as readonly string[] | undefined;
  if (delDm && !l.esDm) d = Object.fromEntries(Object.entries(d).filter(([k]) => !delDm.includes(k)));
  return d === f.d ? f : { ...f, d };
}

/**
 * Una criatura tal como la ve quien no es DM, también sin servidor (campañas de este navegador o en una sola fila):
 * null si está oculta; sin sus datos si es «solo de vista»; sin las notas del DM siempre.
 */
export function criaturaPara<C extends { acceso?: string; notasDm?: string }>(c: C, esDm: boolean): C | null {
  if (esDm) return c;
  const f = filaPara({ t: 'bestiario', id: '', d: c as unknown as Record<string, unknown>, acceso: c.acceso ?? 'observador' }, { esDm: false, personajes: [] });
  return f ? ({ habilidades: [], botin: [], ...f.d } as unknown as C) : null;
}

/** Lo que el servidor le manda a ese lector. */
export const filasPara = (filas: Fila[], l: Lector) => filas.map((f) => filaPara(f, l)).filter((f): f is Fila => !!f);
