// Lo que se pinta de cada ficha del tablero (M-2, diseno/Fichas.dc.html §1): su token (Token.tsx) del tamaño de lo
// que ocupa, la placa con el nombre, sus condiciones, el anillo de concentración, la altura, el candado y si está
// escondida. Sale de la ficha (fichas.ts) y de su actor (actor.ts), según quién mira: el Máster lo ve todo; un jugador,
// lo que le deja la regla de mesa de la vida de los monstruos y sin lo escondido (que en tablas ni le llega). Puro.

import { esInvocadaDe } from './invocaciones';
import { actorDe } from './actor';
import { estadoMuerte } from './automatizacion';
import { condicionDe } from './condiciones';
import { casillasDe, enOtroPlano, fichaALaVista, fichasConActor, motivoMover, type Ficha } from './fichas';
import { nombreRevelado } from './encuentro';
import { escena } from './escenas';
import { asomaDeLaNiebla } from './niebla';
import { fichaVista, type Campo } from './vision';
import { visionDe } from './visionMesa';
import { reglasMesaDe } from './reglasMesa';
import type { Estado } from './tipos';
import { concentracionDe } from './uso';
import { modoVida, type ModoVida } from './vidaToken';

export interface FichaVista {
  ficha: Ficha;
  nombre: string;
  /** Solo para el Máster, si la criatura tiene el nombre escondido: el de verdad («Goblin 2»). */
  nombreReal?: string;
  /** La imagen de su token (nunca el retrato). */
  token?: string;
  /** El color del jugador (tiñe el disco sin imagen). */
  color?: string;
  esPersonaje: boolean;
  /** En casillas. */
  ancho: number;
  alto: number;
  pv: number;
  max: number;
  temp: number;
  modoVida: ModoVida;
  /** Solo si quien mira la puede ver (el Máster, o la de un personaje). */
  ca?: number;
  caido: boolean;
  /** A 0 PV: un personaje tirando salvaciones de muerte, estable o muerto; una criatura a 0 PV, muerta. */
  muerte?: 'cayendo' | 'estable' | 'muerto';
  condiciones: string[];
  /** Se está concentrando en un conjuro (su nombre). */
  concentra?: string;
  /** Escondida para los jugadores (el Máster la ve a media opacidad). */
  escondida: boolean;
  /** No está en el mapa: lo han desterrado (Banishment, Maze). */
  enOtroPlano?: true;
  /** Quien mira la puede mover ahora mismo. */
  movible: boolean;
}

export interface Quien {
  esDm: boolean;
  /** Los personajes de quien mira (un jugador, el suyo). */
  personajes: readonly string[];
}

/** El conjuro en el que se concentra un actor: un personaje, por lo que lanzó; una criatura, por sus efectos. */
function concentraDe(e: Estado, id: string, esPersonaje: boolean): string | undefined {
  if (esPersonaje) return concentracionDe(e, id) ?? undefined;
  return (e.instancias ?? []).find((x) => x.id === id)?.efectos?.find((ef) => ef.concentracion)?.nombre;
}

/**
 * Las fichas de la escena tal como las ve quien mira, de abajo arriba. Con `campo` (la visión encendida, M-7), a quien
 * no es el Máster no se le pinta lo que no ven sus fichas (como con la niebla, salvo su propio personaje).
 */
export function fichasParaVer(e: Estado, escenaId: string | undefined, quien: Quien, campo?: Campo | null): FichaVista[] {
  const regla = reglasMesaDe(e).vidaMonstruos;
  const vistas: FichaVista[] = [];
  const niebla = escena(e, escenaId)?.niebla;
  const ev = campo && !quien.esDm ? visionDe(escena(e, escenaId)) : null;
  for (const f of fichasConActor(e, escenaId)) {
    // En otro plano solo la ve el Máster (y su jugador, la suya), como una escondida
    const lejos = enOtroPlano(e, f.actorId);
    const escondida = !fichaALaVista(e, f) || (lejos && !quien.personajes.includes(f.actorId));
    // Sin tablas (campaña de este navegador), lo escondido también está en su estado: no se pinta para un jugador
    if (escondida && !quien.esDm) continue;
    // La niebla tapa en pantalla (decisión A.6): al jugador no se le pinta lo de debajo, salvo su propia ficha
    if (!quien.esDm && !quien.personajes.includes(f.actorId) && !asomaDeLaNiebla(niebla, f.x, f.y, casillasDe(e, f))) continue;
    if (campo && ev && !quien.personajes.includes(f.actorId) && !fichaVista(campo, ev, f, casillasDe(e, f), !f.altura)) continue;
    const a = actorDe(e, f.actorId)!;
    const pj = e.personajes.find((p) => p.id === f.actorId);
    const esPersonaje = !!pj;
    const { ancho, alto } = casillasDe(e, f);
    const concentra = concentraDe(e, f.actorId, esPersonaje);
    const inst = !esPersonaje && quien.esDm ? (e.instancias ?? []).find((x) => x.id === f.actorId) : undefined;
    const nombreReal = inst?.desconocida ? nombreRevelado(e, inst) ?? undefined : undefined;
    vistas.push({
      ficha: f, nombre: a.nombre, ...(nombreReal ? { nombreReal } : {}), token: a.tokenUrl, color: pj?.color, esPersonaje, ancho, alto,
      pv: a.pvActual, max: a.pvMax, temp: a.pvTemporales,
      modoVida: modoVida(regla, { esDm: quien.esDm, esPersonaje }),
      ...(quien.esDm || esPersonaje ? { ca: a.ca } : {}),
      caido: a.caido,
      ...(a.caido ? { muerte: pj ? muerteDe(pj) : muerteDeCriatura(a) } : {}),
      condiciones: [...a.condiciones, ...(a.agotamiento > 0 ? [`Agotamiento ${a.agotamiento}`] : [])],
      ...(concentra ? { concentra } : {}),
      escondida: escondida || lejos,
      ...(lejos ? { enOtroPlano: true as const } : {}),
      // Lo que ha invocado también lo mueve: se lo pide a la ventana del Máster (invocaciones.ts)
      movible: !motivoMover(e, f, quien) || (!f.bloqueada && !e.mesa?.pausa && esInvocadaDe(e, f.actorId, quien.personajes)),
    });
  }
  return vistas;
}

/** Las fichas que caen (aunque sea en parte) dentro de un rectángulo en casillas: la caja de selección. */
export function fichasEnCaja(vistas: FichaVista[], r: { x: number; y: number; ancho: number; alto: number }): string[] {
  return vistas
    .filter((v) => v.ficha.x < r.x + r.ancho && r.x < v.ficha.x + v.ancho && v.ficha.y < r.y + r.alto && r.y < v.ficha.y + v.alto)
    .map((v) => v.ficha.id);
}

/** Cómo está un actor a 0 PV para su token: un personaje, según sus salvaciones de muerte; una criatura, muerta. */
export function muerteDeActor(e: Estado, actorId: string): FichaVista['muerte'] {
  const a = actorDe(e, actorId);
  if (!a?.caido) return undefined;
  const pj = e.personajes.find((p) => p.id === actorId);
  return pj ? muerteDe(pj) : muerteDeCriatura(a);
}

/** Una criatura a 0 PV está muerta, salvo si la han dejado inconsciente adrede (golpe no letal: aplicar.ts). */
const muerteDeCriatura = (a: { condiciones: string[] }): 'estable' | 'muerto' => (a.condiciones.some((c) => condicionDe(c) === 'inconsciente') ? 'estable' : 'muerto');

/** Cómo está un personaje a 0 PV (automatizacion.ts, estadoMuerte), para el token. */
function muerteDe(p: Parameters<typeof estadoMuerte>[0]): 'cayendo' | 'estable' | 'muerto' {
  const m = estadoMuerte(p);
  return m === 'consciente' ? 'cayendo' : m;
}
