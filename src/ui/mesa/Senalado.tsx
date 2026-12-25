// Lo que se ve al pasar el ratón por alguien en la Mesa (store/senalado.ts): su ficha o su retrato se iluminan y, sobre
// una ficha del mapa, sale a cuántos pies está de la mía (sin encender la regla). Va en componentes sueltos, que se
// repintan solos: ni la capa de fichas ni la cinta se repintan al mover el ratón.

import { useMemo } from 'react';
import { enCombate } from '../../domain/accionesComunes';
import { alcanzables, manchaDe } from '../../domain/alcanceMovimiento';
import { piesEntre } from '../../domain/apuntar';
import { escena } from '../../domain/escenas';
import { fichaDeActor, type LimitesLienzo } from '../../domain/fichas';
import type { FichaVista } from '../../domain/fichasVista';
import { dificilDe, lastreDe, restanteDe, type Punto } from '../../domain/movimiento';
import { asomaDeLaNiebla } from '../../domain/niebla';
import { reglasMesaDe } from '../../domain/reglasMesa';
import { fichaVista, type Campo } from '../../domain/vision';
import { pasoContraMuro, visionDe } from '../../domain/visionMesa';
import { useCofre } from '../../store/cofre';
import { actorDeBarra, useEnMano } from '../../store/enMano';
import { useSenalado } from '../../store/senalado';
import { Etiqueta, useModoMovimiento, type Rejilla } from './Trazos';

/** Ilumina la ficha (si el ratón está en una lista) o los retratos (si está en el mapa) con una regla de estilo. */
export function LuzSenalado() {
  const s = useSenalado();
  if (!s) return null;
  const id = CSS.escape(s.actorId);
  return (
    <style>{s.en === 'lista'
      ? `.mf[data-actor="${id}"]:not(.fantasma) .mf-luz { display: block; }
         .mf[data-actor="${id}"]:not(.fantasma) .token.con-imagen { --sel: #fff3cf; --sel-g: var(--senal-g); --sel-luz: var(--senal-luz); --img-contorno: var(--contorno); }
         .mf[data-actor="${id}"]:not(.fantasma) .token.con-imagen .token-cuerpo { animation: mf-senal .9s ease-in-out infinite alternate; }`
      : `.ini-p[data-id="${id}"] .ini-retrato, .ini-p[data-id="esp-${id}"] .ini-retrato, .gm[data-actor="${id}"] .gm-token { filter: brightness(1.35); }`}
    </style>
  );
}

/**
 * Los pies desde mi ficha (el Máster: desde la que lleva en la barra de mano, o quien actúa) hasta la que tiene el ratón
 * encima, medidos como el alcance de un arma.
 */
export function DistanciaSenalado({ escenaId, esDm, vistas, g }: { escenaId: string | undefined; esDm: boolean; vistas: FichaVista[]; g: Rejilla }) {
  const s = useSenalado();
  const enMano = useEnMano();
  const { estado, rol } = useCofre();
  if (s?.en !== 'mapa' || !escenaId) return null;
  const turno = estado.encuentro?.activo ? estado.encuentro.turno : null;
  const desde = rol?.tipo === 'jugador' ? rol.personajeId : esDm ? actorDeBarra(enMano, turno) : null;
  const v = vistas.find((x) => x.ficha.actorId === s.actorId);
  // Solo desde una ficha que quien mira también ve
  const mia = desde && desde !== s.actorId && vistas.some((x) => x.ficha.actorId === desde) ? fichaDeActor(estado, escenaId, desde) : undefined;
  if (!v || !mia) return null;
  return (
    <Etiqueta x={g.ox + (v.ficha.x + v.ancho / 2) * g.px} y={g.oy + v.ficha.y * g.px} tono="azul">{String(piesEntre(estado, mia, v.ficha)).replace('.', ',')} pies</Etiqueta>
  );
}

/**
 * Hasta dónde llega una ficha en combate con el movimiento que le queda, como en BG3: al arrastrarla (`arrastrada`) y al
 * pasar el ratón por la de quien tiene el turno. Cuenta muros, puertas cerradas, terreno difícil y el borde del mapa. A
 * un jugador solo le enseña lo que ya ve: la mancha no puede descubrirle lo que tapan la niebla o la oscuridad.
 */
export function AlcanceMovimiento({ escenaId, esDm, vistas, g, lim, arrastrada, campo }: {
  escenaId: string | undefined; esDm: boolean; vistas: FichaVista[]; g: Rejilla; lim: LimitesLienzo; arrastrada?: FichaVista; campo: Campo | null;
}) {
  const s = useSenalado();
  const { estado } = useCofre();
  const turno = estado.encuentro?.activo ? estado.encuentro.turno : null;
  const v = arrastrada ?? (s?.en === 'mapa' && s.actorId === turno ? vistas.find((x) => x.ficha.actorId === turno && x.movible) : undefined);
  const actorId = v?.ficha.actorId;
  const modo = useModoMovimiento(estado, actorId);
  const mancha = useMemo(() => {
    if (!v || !actorId || !enCombate(estado, actorId)) return null;
    const esc = escena(estado, escenaId);
    const tam = { ancho: v.ancho, alto: v.alto };
    const fuera = (p: Punto) => p.x < lim.x0 - 1e-6 || p.y < lim.y0 - 1e-6 || p.x + tam.ancho > lim.x1 + 1e-6 || p.y + tam.alto > lim.y1 + 1e-6;
    const ev = visionDe(esc);
    const visto = (p: Punto) => esDm || (asomaDeLaNiebla(esc?.niebla, p.x, p.y, tam) && (!campo || !ev || fichaVista(campo, ev, p, tam)));
    const l = alcanzables(v.ficha, restanteDe(estado, actorId, modo).queda, {
      regla: reglasMesaDe(estado).diagonales, tam, dificil: dificilDe(estado, escenaId, actorId), ...lastreDe(estado, actorId),
      // Por lo que no se ve tampoco se pasa: si no, un hueco en la mancha delataría un muro a oscuras
      para: (a, b) => fuera(b) || !visto(b) || (!esDm && pasoContraMuro(esc, a, [b], tam) >= 0),
    });
    return l.length ? manchaDe([...l, v.ficha], tam, (p) => ({ x: g.ox + p.x * g.px, y: g.oy + p.y * g.px })) : null;
  }, [estado, v, actorId, modo, escenaId, esDm, campo, lim, g]);
  if (!mancha) return null;
  return (
    <svg className="mt-svg mt-llega" aria-hidden="true">
      <path className="mt-llega-fondo" d={mancha.relleno} />
      <path className="mt-llega-borde" d={mancha.borde} />
    </svg>
  );
}
