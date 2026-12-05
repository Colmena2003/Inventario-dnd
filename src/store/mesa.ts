// Los canales de presencia y efímero de una campaña compartida (A1.6; domain/presencia.ts). Van aparte del de la
// sincronización (sincro.ts y sincroTablas.ts, que avisan de versiones nuevas): este no guarda nada, solo dice quién
// está conectado ahora y reparte avisos de usar y tirar. Un canal de Supabase Realtime por campaña, `mesa:<código>`.

import type { RealtimeChannel } from '@supabase/supabase-js';
import { presentesDe, type Efimero, type Presente } from '../domain/presencia';
import { sbDe } from './sincro';

/** Lo que se manda por el canal efímero no puede pasar de esto por segundo y tipo (Realtime tiene un tope por cliente). */
const MIN_MS_POR_TIPO = 250;

export class CanalMesa {
  private canal: RealtimeChannel;
  private yo: Presente;
  private unido = false;
  private ultimoEnvio = new Map<string, number>();
  private cerrado = false;

  constructor(
    codigo: string,
    yo: Presente,
    alPresencia: (presentes: Presente[]) => void,
    alEfimero: (e: Efimero) => void,
  ) {
    this.yo = yo;
    this.canal = sbDe(codigo)
      .channel(`mesa:${codigo}`, { config: { presence: { key: yo.usuario }, broadcast: { self: false } } })
      .on('presence', { event: 'sync' }, () => alPresencia(presentesDe(this.canal.presenceState() as Record<string, unknown[]>)))
      .on('broadcast', { event: 'efimero' }, ({ payload }) => {
        const e = payload as Efimero | null;
        if (e && typeof e === 'object' && typeof e.tipo === 'string' && typeof e.quien === 'string') alEfimero(e);
      })
      .subscribe((estado) => {
        this.unido = estado === 'SUBSCRIBED';
        if (this.unido && !this.cerrado) void this.canal.track(this.yo);
      });
  }

  /** Cambia lo que los demás ven de este navegador (otro rol, otro personaje, otra escena). */
  actualizar(yo: Presente) {
    this.yo = yo;
    if (this.unido && !this.cerrado) void this.canal.track(yo);
  }

  /** Manda un aviso efímero (los que llegan demasiado seguidos del mismo tipo se saltan). */
  efimero(e: Efimero) {
    if (!this.unido || this.cerrado) return;
    const ahora = Date.now();
    if (ahora - (this.ultimoEnvio.get(e.tipo) ?? 0) < MIN_MS_POR_TIPO) return;
    this.ultimoEnvio.set(e.tipo, ahora);
    void this.canal.send({ type: 'broadcast', event: 'efimero', payload: e }).catch(() => {});
  }

  /** Cierra el canal. La promesa acaba cuando Supabase lo ha soltado (antes, pedir otro con el mismo nombre daría este). */
  cerrar(codigo: string): Promise<unknown> {
    this.cerrado = true;
    void this.canal.untrack().catch(() => {});
    const r = sbDe(codigo).removeChannel(this.canal).catch(() => null);
    cerrandose.set(codigo, r);
    void r.then(() => { if (cerrandose.get(codigo) === r) cerrandose.delete(codigo); });
    return r;
  }
}

/** Canales de cada campaña que se están cerrando. */
const cerrandose = new Map<string, Promise<unknown>>();

/**
 * Abre el canal de la mesa cuando el anterior de esa campaña ya se ha cerrado. Al entrar se cierra y se vuelve a abrir
 * enseguida (llega el usuario de la sesión): realtime-js busca los canales por nombre y devolvía el que se estaba
 * cerrando, que se quedaba muerto (sin conectados ni avisos hasta salir y volver a entrar). Devuelve cómo cancelarlo.
 */
export function abrirCanalMesa(codigo: string, crear: () => CanalMesa, alAbrir: (c: CanalMesa | null) => void): () => void {
  let vivo = true;
  let canal: CanalMesa | null = null;
  void (cerrandose.get(codigo) ?? Promise.resolve()).then(() => {
    if (!vivo) return;
    canal = crear();
    alAbrir(canal);
  });
  return () => {
    vivo = false;
    if (canal) { void canal.cerrar(codigo); alAbrir(null); }
  };
}
