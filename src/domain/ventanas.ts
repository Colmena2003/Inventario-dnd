// Jugar en dos pantallas: varias ventanas del mismo navegador con la misma campaña abierta (el tablero en una y el cofre
// en la otra). Aquí, lo que se dicen entre ellas y las cuentas; el canal que lo lleva es store/ventanas.ts. Nada de esto
// sale de este ordenador: con los demás jugadores se habla por el servidor, como siempre.

import type { Accion } from './acciones';
import type { Modo, Tirada } from './dados';
import type { LineaChat } from './registro';
import type { Rol } from './roles';

/** Las dos webs (ui/web.ts): cuál enseña cada ventana. */
export type Lado = 'cofre' | 'mesa';

export interface Ventana {
  id: string;
  lado: Lado;
  /** Desde cuándo está abierta (ms). */
  desde: number;
  /** Está a la vista: ni minimizada ni tapada del todo. */
  visible: boolean;
  /** El nombre de la ventana del navegador, para traerla delante. */
  nombre: string;
  /** La abrió la otra: es la que el navegador deja cerrar. */
  hija: boolean;
}

export type AvisoVentana =
  /** Acaba de abrirse: las demás responden `aqui`. */
  | { que: 'hola'; v: Ventana }
  | { que: 'aqui'; v: Ventana }
  | { que: 'adios'; id: string }
  /** En una campaña de este navegador, lo que hace una ventana lo repite la otra (sin servidor, nadie más se lo diría). */
  | { que: 'accion'; a: Accion }
  | { que: 'tirada'; t: Tirada }
  /** Una línea oculta del registro: es de la misma persona, así que la ve en sus dos ventanas. */
  | { que: 'linea'; l: LineaChat }
  | { que: 'vaciar-lineas' }
  | { que: 'rol'; rol: Rol }
  /** La campaña se ha borrado o ha pasado a compartida (`codigo`). */
  | { que: 'fuera'; codigo?: string }
  | { que: 'objetivos'; ids: readonly string[] }
  | { que: 'modo'; modo: Modo | 'normal' | null }
  /** Enseña esto tú, que tienes ese lado. */
  | { que: 'ir'; lado: Lado; pestana?: string }
  | { que: 'cerrar'; id: string };

/** Apunta una ventana (o la pone al día); la misma lista si no cambia nada. */
export function anotarVentana(lista: readonly Ventana[], v: Ventana): readonly Ventana[] {
  const ya = lista.find((x) => x.id === v.id);
  if (ya && JSON.stringify(ya) === JSON.stringify(v)) return lista;
  return [...lista.filter((x) => x.id !== v.id), v];
}

export const quitarVentana = (lista: readonly Ventana[], id: string): readonly Ventana[] => (lista.some((x) => x.id === id) ? lista.filter((x) => x.id !== id) : lista);

/**
 * La que hace lo que la app hace sola (abrir los cofres, cerrar los trueques) y la que suena: solo una, o saldría dos
 * veces. Una a la vista antes que una tapada, que no baja lo nuevo del servidor; y, de las que lo están, la más antigua.
 */
export function ventanaPrincipal(lista: readonly Ventana[]): Ventana | undefined {
  return [...lista].sort((a, b) => Number(b.visible) - Number(a.visible) || a.desde - b.desde || (a.id < b.id ? -1 : 1))[0];
}

/** La otra ventana: mejor la que enseña el otro lado. */
export function laOtraVentana(otras: readonly Ventana[], lado: Lado): Ventana | null {
  return otras.find((v) => v.lado !== lado) ?? otras[0] ?? null;
}
