// «Cambiar de sitio» en la tarjeta de un rasgo que intercambia dos fichas (Bait and Switch, Tag Team): el Máster las mueve con
// un clic; un jugador no mueve fichas ajenas y ve que lo hace él. Con el familiar no sale: se cambian solas (rasgosAuto.ts).

import { useState } from 'react';
import { escenaDeAmbos } from '../domain/empuje';
import { fichaDeActor } from '../domain/fichas';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';

export function BotonCambioSitio({ actorId, otroId }: { actorId: string | undefined; otroId: string }) {
  const { estado, rol, hacerMesa } = useCofre();
  const avisar = useAvisar();
  const [hecho, setHecho] = useState(false);
  const escenaId = actorId ? escenaDeAmbos(estado, actorId, otroId) : undefined;
  const a = escenaId && fichaDeActor(estado, escenaId, actorId!), b = escenaId && fichaDeActor(estado, escenaId, otroId);
  if (!a || !b) return null;
  if (hecho) return <p className="tj-ef-motivo">Han cambiado de sitio.</p>;
  if (rol?.tipo !== 'dm') return <span className="tj-empuje-ver">Cambian de sitio <small>(los mueve el Máster)</small></span>;
  const cambiar = () => {
    const m = hacerMesa({ tipo: 'mover-fichas', teleporta: true, movs: [{ fichaId: a.id, x: b.x, y: b.y }, { fichaId: b.id, x: a.x, y: a.y }] });
    if (m) avisar(m, true); else setHecho(true);
  };
  return <div className="tj-botones tj-empuje"><button type="button" className="tj-boton sec" onClick={cambiar}>Cambiar de sitio</button></div>;
}
