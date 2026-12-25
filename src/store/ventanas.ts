// El hilo entre las ventanas de este navegador que tienen abierta la misma campaña (jugar en dos pantallas,
// domain/ventanas.ts): un BroadcastChannel por campaña. Por él pasa lo que no va por el servidor: quién está abierta y
// qué enseña, las tiradas ocultas, los objetivos marcados, el rol y, en una campaña de este navegador, cada acción.
// En un navegador sin BroadcastChannel cada ventana va por su cuenta, como antes.

import { useSyncExternalStore } from 'react';
import { anotarVentana, laOtraVentana, quitarVentana, ventanaPrincipal, type AvisoVentana, type Lado, type Ventana } from '../domain/ventanas';
import { alCambiarModo, modoSiguiente, ponerModo } from './modoSiguiente';
import { alCambiarObjetivos, objetivosActuales, ponerObjetivos } from './objetivo';

/** En la dirección de la segunda ventana: la campaña a la que entra sola, sin pasar por la pantalla de inicio (sesion.ts). */
export const PARAMETRO_ABRIR = 'abrir';
const NOMBRE_HIJA = 'cofre-otra-pantalla';

const visible = () => typeof document === 'undefined' || document.visibilityState === 'visible';
const nombreVentana = () => (typeof window === 'undefined' ? '' : window.name ?? '');

let yo: Ventana = { id: crypto.randomUUID(), lado: 'cofre', desde: Date.now(), visible: visible(), nombre: nombreVentana(), hija: nombreVentana().startsWith(NOMBRE_HIJA) };
let otras: readonly Ventana[] = [];
let canal: BroadcastChannel | null = null;
let campanaAbierta = '';
/** Ya ha saludado a las demás. */
let dentro = false;

const alCambiar = new Set<() => void>();
const alOir = new Set<(a: AvisoVentana) => void>();
const poner = (l: readonly Ventana[]) => { if (l !== otras) { otras = l; alCambiar.forEach((f) => f()); } };

/** Se lo dice a las otras ventanas (a ninguna si no hay). */
export function decirVentanas(a: AvisoVentana) {
  // Lo que no se puede copiar entre ventanas no debe tumbar lo que se estaba haciendo aquí
  try { canal?.postMessage(a); } catch { /* la otra lo verá al llegarle por el servidor o al recargar */ }
}

/** Escucha lo que dicen las otras; devuelve cómo dejar de hacerlo. */
export function oirVentanas(f: (a: AvisoVentana) => void) {
  alOir.add(f);
  return () => { alOir.delete(f); };
}

function actualizarme(x: Partial<Ventana>) {
  const n = { ...yo, ...x };
  if (JSON.stringify(n) === JSON.stringify(yo)) return;
  yo = n;
  alCambiar.forEach((f) => f());
  if (dentro) decirVentanas({ que: 'aqui', v: yo });
}

/** Qué web enseña esta ventana (App.tsx). */
export const ponerLado = (lado: Lado) => actualizarme({ lado });

function recibir(a: AvisoVentana) {
  if (a.que === 'hola' || a.que === 'aqui') {
    poner(anotarVentana(otras, a.v));
    if (a.que === 'hola') {
      // Si aún no ha saludado, lo hará enseguida
      if (dentro) decirVentanas({ que: 'aqui', v: yo });
      // La que llega se pone al día con lo que hay marcado
      if (objetivosActuales().length) decirVentanas({ que: 'objetivos', ids: objetivosActuales() });
      if (modoSiguiente()) decirVentanas({ que: 'modo', modo: modoSiguiente() });
    }
  } else if (a.que === 'adios') poner(quitarVentana(otras, a.id));
  else if (a.que === 'objetivos') ponerObjetivos(a.ids);
  else if (a.que === 'modo') ponerModo(a.modo);
  else if (a.que === 'cerrar') { if (a.id === yo.id) window.close(); }
  alOir.forEach((f) => f(a));
}

/**
 * Entra en el hilo de esa campaña. Devuelve cómo salir.
 *
 * Cada ventana tiene cogido un cerrojo del navegador (Web Locks) mientras vive, y las demás esperan a que se suelte: es
 * lo que avisa al momento de que se ha ido, también si se cierra de golpe. Al cerrar una ventana el navegador no siempre
 * entrega el último aviso del canal.
 */
export function abrirVentanas(campana: string): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => {};
  const c = new BroadcastChannel(`cofre:ventanas:${campana}`);
  const cerrojo = (id: string) => `cofre:ventana:${campana}:${id}`;
  const fin = new AbortController();
  const vigiladas = new Set<string>();
  // Cada entrada, con su id: el cerrojo de la anterior ya se soltó
  yo = { ...yo, id: crypto.randomUUID() };
  canal = c;
  campanaAbierta = campana;
  const vigilar = (id: string) => {
    if (!navigator.locks || vigiladas.has(id)) return;
    vigiladas.add(id);
    navigator.locks.request(cerrojo(id), { signal: fin.signal }, () => { vigiladas.delete(id); poner(quitarVentana(otras, id)); }).catch(() => { /* esta se ha ido antes */ });
  };
  c.onmessage = (e) => {
    const a = e.data as AvisoVentana;
    recibir(a);
    if (a.que === 'hola' || a.que === 'aqui') vigilar(a.v.id);
  };
  const vista = () => actualizarme({ visible: visible() });
  const irse = () => decirVentanas({ que: 'adios', id: yo.id });
  document.addEventListener('visibilitychange', vista);
  window.addEventListener('pagehide', irse);
  const sinObjetivos = alCambiarObjetivos((ids) => decirVentanas({ que: 'objetivos', ids }));
  const sinModo = alCambiarModo((modo) => decirVentanas({ que: 'modo', modo }));
  let soltar = () => {};
  const saludar = () => {
    if (fin.signal.aborted) return;
    dentro = true;
    decirVentanas({ que: 'hola', v: yo });
  };
  // Se saluda con el cerrojo ya cogido: si no, la otra lo encontraría libre y daría a esta por cerrada
  if (navigator.locks) void navigator.locks.request(cerrojo(yo.id), () => { saludar(); return new Promise<void>((ok) => { if (fin.signal.aborted) ok(); else soltar = ok; }); }).catch(saludar);
  else saludar();
  return () => {
    irse();
    fin.abort();
    soltar();
    dentro = false;
    document.removeEventListener('visibilitychange', vista);
    window.removeEventListener('pagehide', irse);
    sinObjetivos();
    sinModo();
    c.close();
    if (canal === c) canal = null;
    poner([]);
  };
}

// ── Abrir, traer delante y juntar ──

export interface Apertura {
  /** `pestana`: el navegador no deja sacar una ventana suelta, pero sí una pestaña. `nada`: ninguna de las dos. */
  como: 'ventana' | 'pestana' | 'nada';
  /** La dirección del otro lado y el nombre de su ventana, para un enlace que se abra a mano. */
  url: string;
  nombre: string;
}

/**
 * Abre el otro lado en su propia ventana, que se arrastra a la otra pantalla. Con las ventanas emergentes permitidas
 * todavía puede no salir (extensiones que las bloquean, navegadores metidos en otra app): entonces se prueba con una
 * pestaña, y si tampoco, quien llama ofrece la dirección. Las ventanas abiertas a mano se reconocen igual.
 */
export function abrirOtraVentana(lado: Lado, hash: string): Apertura {
  // Con nombre, la otra puede traer esta delante
  if (!window.name) window.name = `cofre-principal-${yo.id}`;
  const u = new URL(window.location.href);
  if (campanaAbierta) u.searchParams.set(PARAMETRO_ABRIR, campanaAbierta);
  u.hash = lado === 'mesa' ? hash : '';
  const url = u.href;
  const nombre = `${NOMBRE_HIJA}-${yo.id}`;
  const { availWidth: w, availHeight: h, availLeft = 0, availTop = 0 } = window.screen as Screen & { availLeft?: number; availTop?: number };
  const ancho = Math.round(w * 0.85), alto = Math.round(h * 0.85);
  const izq = Math.round(availLeft + (w - ancho) / 2), arriba = Math.round(availTop + (h - alto) / 2);
  const suelta = window.open(url, nombre, `popup=yes,width=${ancho},height=${alto},left=${izq},top=${arriba}`);
  const como = suelta ? 'ventana' : window.open(url, nombre) ? 'pestana' : 'nada';
  actualizarme({ nombre: window.name });
  return { como, url, nombre };
}

/** Trae delante la otra ventana, si el navegador deja (con dos pantallas ya se ve). */
export function traerDelante(v: Ventana) {
  if (!v.nombre) return;
  try {
    const w = window.open('', v.nombre);
    // Si el navegador no la conoce por su nombre (se abrió a mano), habrá sacado una en blanco: fuera
    if (w && w !== window && w.location.href === 'about:blank') w.close();
    else w?.focus();
  } catch { /* se queda detrás */ }
}

/** Vuelve a una sola ventana: se cierra la que se abrió para la otra pantalla. false si hay que cerrarla a mano. */
export function juntarVentanas(otra: Ventana): boolean {
  if (yo.hija) { window.close(); return true; }
  if (!otra.hija) return false;
  decirVentanas({ que: 'cerrar', id: otra.id });
  return true;
}

// ── Para las pantallas ──

const suscribir = (f: () => void) => { alCambiar.add(f); return () => { alCambiar.delete(f); }; };
const leerOtra = () => laOtraVentana(otras, yo.lado);
const leerPrincipal = () => ventanaPrincipal([yo, ...otras])?.id === yo.id;

/** La otra ventana de esta campaña, o null si solo está esta. */
export const useOtraVentana = (): Ventana | null => useSyncExternalStore(suscribir, leerOtra, leerOtra);
/** Esta ventana es la que hace lo automático y la que suena (siempre, si solo hay una). */
export const useVentanaPrincipal = (): boolean => useSyncExternalStore(suscribir, leerPrincipal, leerPrincipal);
const leerPrincipalMesa = () => yo.lado !== 'mesa' || ventanaPrincipal([yo, ...otras].filter((v) => v.lado === 'mesa'))?.id === yo.id;
/** De las ventanas que enseñan la Mesa, esta es la que hace lo automático del tablero (vigiaMesa.ts): si no, cada pestaña lo haría. */
export const useVentanaPrincipalMesa = (): boolean => useSyncExternalStore(suscribir, leerPrincipalMesa, leerPrincipalMesa);
