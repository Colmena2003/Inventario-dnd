// El paso que sigue a un ataque o a un conjuro, para ponerlo encima de la barra de mano de la Mesa sin abrir el registro:
// decir si impacta, tirar el daño y aplicarlo; y, al Máster, lo que los jugadores le proponen aplicar. Sale de lo que ya
// hay en el registro (no guarda nada): en cuanto el paso se da, aquí o desde el registro, desaparece. Reglas puras; lo
// pinta ui/mesa/SiguePaso.tsx.

import { aplicacionesDe, type Aplicacion } from './aplicar';
import { criticoDe } from './dados';
import { ataqueTirado, resolucionDe, tiradasDeEfecto } from './efectosAtaque';
import { segundosAtaques, type SegundoAtaque } from './otroAtaque';
import { faltanParaDano } from './salvacionesPendientes';
import type { EfectoAtaque, EntradaRegistro, Estado } from './tipos';

type Tirada = Extract<EntradaRegistro, { tipo: 'tirada' }>;
type Lanzamiento = Extract<EntradaRegistro, { tipo: 'lanzamiento' }>;

export type Paso =
  /** El ataque está tirado y nadie ha dicho si da (no se conoce la CA, o el objetivo puede reaccionar). */
  | { paso: 'impacto'; id: string; ataque: Tirada }
  /** Ha dado: falta tirar el daño. */
  | { paso: 'dano'; id: string; ataque: Tirada; critico: boolean }
  /** Ha fallado, pero hace daño igual (Graze, Potent Cantrip): falta tirarlo. */
  | { paso: 'fallo'; id: string; ataque: Tirada; efecto: EfectoAtaque }
  /** El daño está tirado y falta que le llegue a alguien. */
  | { paso: 'aplicar'; id: string; ataque: Tirada; dano: Tirada }
  /** Ya resuelto, le da otro ataque contra alguien pegado al primero (Cleave, Horde Breaker). */
  | { paso: 'otro'; id: string; ataque: Tirada; otros: SegundoAtaque[] }
  /** Un conjuro o rasgo con el daño por tirar (se aplica solo al tirarlo). */
  | { paso: 'conjuro'; id: string; lanzamiento: Lanzamiento };

/** Lo que tarda en dejar de ofrecerse un paso que no se da (sigue en el registro). */
export const VIGENCIA_PASO = 3 * 60_000;
/** El de un conjuro o rasgo cuyo daño espera a las salvaciones de otros: cuenta desde que se lanza y alguien puede tardar. */
export const VIGENCIA_ESPERA = 15 * 60_000;
const vigencia = (x: EntradaRegistro) => (x.tipo === 'lanzamiento' && x.lanzamiento.objetivos.some((o) => o.salvacion || o.pendiente) ? VIGENCIA_ESPERA : VIGENCIA_PASO);
/** Como mucho, los últimos. */
export const PASOS_MAX = 3;

/**
 * Los pasos pendientes de lo que ha tirado quien mira, los más recientes primero. `mio`: si la entrada es suya (un
 * jugador, lo de su personaje; el Máster, lo que ha lanzado desde su navegador).
 */
export function pasosPendientes(e: Estado, mio: (x: EntradaRegistro) => boolean, ahora: number): Paso[] {
  const lista = e.registro ?? [];
  const r: Paso[] = [];
  const otro = (x: Tirada) => { const otros = segundosAtaques(e, x); if (otros.length) r.push({ paso: 'otro', id: x.id, ataque: x, otros }); };
  for (const x of lista) {
    if (r.length >= PASOS_MAX) break;
    if (ahora - x.fecha > vigencia(x) || !mio(x)) continue;
    if (x.tipo === 'lanzamiento') {
      const tirado = lista.some((y) => y.tipo === 'tirada' && y.respondeA === x.id && !y.efectoId);
      if (x.lanzamiento.danoPendiente && !tirado && faltanParaDano(x.lanzamiento) === 0) r.push({ paso: 'conjuro', id: x.id, lanzamiento: x });
      continue;
    }
    // Un ataque con arma o de conjuro; una prueba suelta no tiene pasos
    if (x.tipo !== 'tirada' || !ataqueTirado(x)) continue;
    const crit = criticoDe(x.tirada);
    const resol = resolucionDe(lista, x.id, crit);
    if (resol && !resol.impacta) {
      const efecto = x.efectos?.find((y) => y.disparo === 'fallo' && y.tipo === 'dano');
      if (!efecto) { otro(x); continue; }
      const [hecho] = tiradasDeEfecto(lista, x.id, efecto.id);
      if (!hecho) r.push({ paso: 'fallo', id: x.id, ataque: x, efecto });
      else { if (!aplicacionesDe(e, hecho.tirada.id).length) r.push({ paso: 'aplicar', id: x.id, ataque: x, dano: hecho }); otro(x); }
      continue;
    }
    const dano = lista.find((y): y is Tirada => y.tipo === 'tirada' && y.respondeA === x.id && !y.efectoId);
    if (dano) {
      if (!aplicacionesDe(e, dano.tirada.id).length) r.push({ paso: 'aplicar', id: x.id, ataque: x, dano });
      otro(x);
    } else if (resol && !x.ataque && !x.siguiente) continue; // No hace daño: ya ha dejado lo suyo
    else if (resol) r.push({ paso: 'dano', id: x.id, ataque: x, critico: crit === 'exito' || !!x.criticoSiImpacta });
    else r.push({ paso: 'impacto', id: x.id, ataque: x });
  }
  return r;
}

/** Lo que los jugadores han propuesto aplicar y espera al Máster (el más antiguo primero: es el orden de la partida). */
export const propuestasPendientes = (e: Estado): Aplicacion[] =>
  (e.registro ?? []).filter((x): x is Aplicacion => x.tipo === 'aplicacion' && x.estado === 'propuesta').slice(0, PASOS_MAX).reverse();
