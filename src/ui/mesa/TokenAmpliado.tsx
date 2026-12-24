// Enseñar un token en grande (A5.1): el Máster deja el ratón sobre un token (o lo elige con un clic en la iniciativa) y
// pulsa Mayús + Z; a cada jugador le sale ese token ampliado en su pantalla, y cada uno lo cierra con un clic. Viaja como
// una línea del registro (`accion` con `token`), que ya llega a todos: así no hace falta nada nuevo en el servidor.
// La imagen es la del token tal cual (ui/Token.tsx), solo más grande: no se toca la guardada.

import { afiliacionDe } from '../../domain/hudMesa';
import { useEffect, useRef, useState } from 'react';
import { actorDe, instancia } from '../../domain/actor';
import { QUIEN_DM } from '../../domain/dados';
import { modoVida } from '../../domain/vidaToken';
import { reglasMesaDe } from '../../domain/reglasMesa';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { Token } from '../Token';

/**
 * El token que tiene debajo el ratón (en la iniciativa, la barra o una ficha del mapa) o, si no, el elegido: el de la
 * iniciativa (`.ini-p .token.sel`) o la única ficha elegida en el mapa (`.mf.sel`). `escondida`: es una ficha que los
 * jugadores no ven (no se enseña). Antes solo miraba `.token[data-actor]` y las fichas del mapa no lo llevaban.
 */
function tokenApuntado(): { id: string; escondida: boolean } | null {
  const encima = [...document.querySelectorAll<HTMLElement>('.token[data-actor], .mf[data-actor]')].filter((x) => x.matches(':hover'));
  const fichasSel = document.querySelectorAll<HTMLElement>('.mf.sel[data-actor]');
  const t = encima[encima.length - 1] ?? document.querySelector<HTMLElement>('.ini-p .token.sel[data-actor]') ?? (fichasSel.length === 1 ? fichasSel[0] : null);
  const id = t?.dataset.actor;
  return id ? { id, escondida: !!t?.closest('.mf.escondida') } : null;
}

/** Mayús + Z del Máster: enseña a los jugadores el token apuntado. */
export function useEnsenarToken(esDm: boolean) {
  const { estado, escribir } = useCofre();
  const avisar = useAvisar();
  const ref = useRef(estado);
  ref.current = estado;
  useEffect(() => {
    if (!esDm) return;
    const f = (e: KeyboardEvent) => {
      if (!e.shiftKey || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== 'z') return;
      const destino = e.target as HTMLElement | null;
      if (destino?.closest('input, textarea, select, [contenteditable="true"]')) return;
      const apuntado = tokenApuntado();
      if (!apuntado) { avisar('Pon el ratón sobre un token (o elígelo en el mapa o en la iniciativa) y pulsa Mayús + Z'); return; }
      e.preventDefault();
      if (apuntado.escondida) { avisar('Esa ficha está escondida: enséñala antes en el mapa (H)'); return; }
      const id = apuntado.id;
      // Una criatura oculta (también su retrato en la cinta de iniciativa): enseñarla publicaría su nombre (INC-12 n.º 3)
      if (instancia(ref.current, id)?.oculta) { avisar('Esa criatura está oculta para los jugadores: muéstrala antes'); return; }
      const a = actorDe(ref.current, id);
      if (!a) return;
      escribir({ tipo: 'accion', texto: `El Máster enseña el token de ${a.nombre}`, icono: 'efecto', token: id, autor: 'DM', quien: QUIEN_DM });
      avisar(`Enseñado a los jugadores: ${a.nombre}`);
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [esDm, escribir, avisar]);
}

/** A los jugadores: el último token que ha enseñado el Máster desde que abrieron la Mesa, hasta que lo cierran. */
export function TokenAmpliado({ esDm }: { esDm: boolean }) {
  const { estado } = useCofre();
  const desde = useRef(Date.now());
  const [cerrado, setCerrado] = useState<string | null>(null);
  const ultima = (estado.registro ?? []).find((x) => x.tipo === 'accion' && !!x.token && x.fecha >= desde.current);
  const visto = esDm || !ultima || ultima.id === cerrado;
  // Escape también lo cierra
  useEffect(() => {
    if (visto || !ultima) return;
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') setCerrado(ultima.id); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [visto, ultima]);
  if (visto || !ultima || ultima.tipo !== 'accion' || !ultima.token) return null;
  const a = actorDe(estado, ultima.token);
  if (!a) return null;
  const pj = estado.personajes.find((p) => p.id === a.id);
  return (
    <div className="token-ampliado" role="dialog" aria-label={`Token de ${a.nombre}`} onClick={() => setCerrado(ultima.id)}>
      <Token nombre={a.nombre} token={a.tokenUrl} color={pj?.color} tam={420} pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales}
        modoVida={modoVida(reglasMesaDe(estado).vidaMonstruos, { esDm: false, esPersonaje: !!pj })} ca={pj ? a.ca : undefined} bando={afiliacionDe(estado, a.id)} caido={a.caido} />
      <h2>{a.nombre}</h2>
      <p>Clic para cerrar</p>
    </div>
  );
}
