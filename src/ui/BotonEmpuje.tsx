// «Empujar 10 pies» en la tarjeta de un ataque que impacta (Explosión repulsiva, la maestría Push, Garra de Hadar…):
// al pasar el ratón, el tablero enseña adónde iría (VistaEmpuje.tsx); el Máster, con un clic, mueve la ficha. Un
// jugador ve la vista previa pero no mueve fichas ajenas: se lo dice al Máster.

import { useEffect, useMemo, useState } from 'react';
import { casillasDe, fichaDeActor } from '../domain/fichas';
import { escenaDeAmbos, esPlanEmpuje, motivoEmpuje, planEmpuje, textoEmpuje } from '../domain/empuje';
import type { Empuje } from '../domain/tipos';
import { teletransportar } from '../store/teletransporte';
import { useCofre } from '../store/cofre';
import { dejarDeVerEmpuje, verEmpuje } from '../store/empujePrevio';
import { useAvisar } from './avisos';

interface Props { emp: Empuje; actorId: string | undefined; objetivoId: string | undefined }

export function BotonEmpuje({ emp, actorId, objetivoId }: Props) {
  const lados = useMemo(() => { const { ambos: _a, ...uno } = emp; return emp.ambos ? [uno, { ...uno, atraer: true }] : [uno]; }, [emp]);
  // Al aplicar uno de los dos, el otro ya no se ofrece
  const [hecho, setHecho] = useState<number | null>(null);
  if (emp.libre) return <AdondeQuiera emp={emp} actorId={actorId} objetivoId={objetivoId} />;
  return <>{lados.map((x, i) => (hecho === null || hecho === i) && <EnLinea key={i} emp={x} actorId={actorId} objetivoId={objetivoId} alHacer={() => setHecho(i)} />)}</>;
}

/** A la casilla que se elija (Crusher): el Máster la marca en el mapa. */
function AdondeQuiera({ emp, actorId, objetivoId }: Props) {
  const { estado, rol } = useCofre();
  const escenaId = actorId && objetivoId ? escenaDeAmbos(estado, actorId, objetivoId) : undefined;
  const motivo = actorId && objetivoId ? motivoEmpuje(estado, escenaId, actorId, objetivoId, emp) : 'Marca a quién mueves';
  if (motivo) return <p className="tj-ef-motivo">{motivo}</p>;
  if (rol?.tipo !== 'dm') return <span className="tj-empuje-ver">Hasta {emp.pies} pies, adonde quieras <small>(lo mueve el Máster)</small></span>;
  return <div className="tj-botones tj-empuje"><button type="button" className="tj-boton sec" onClick={() => teletransportar({ actorId: objetivoId!, nombre: 'Empujar', pies: emp.pies, andando: true })}>Mover {emp.pies} pies: elegir casilla</button></div>;
}

function EnLinea({ emp, actorId, objetivoId, alHacer }: Props & { alHacer: () => void }) {
  const { estado, rol, hacerMesa } = useCofre();
  const avisar = useAvisar();
  // Una vez aplicado, no se ofrece otro empuje desde el sitio nuevo
  const [hecho, setHecho] = useState<number | null>(null);
  const escenaId = actorId && objetivoId ? escenaDeAmbos(estado, actorId, objetivoId) : undefined;
  const plan = useMemo(() => (actorId && objetivoId && escenaId ? planEmpuje(estado, escenaId, actorId, objetivoId, emp) : null), [estado, escenaId, actorId, objetivoId, emp]);
  const ok = plan && esPlanEmpuje(plan) ? plan : null;
  useEffect(() => () => dejarDeVerEmpuje(ok?.fichaId), [ok?.fichaId]);
  if (hecho != null) return <p className="tj-ef-motivo">{emp.atraer ? 'Atraído' : 'Empujado'} {hecho} pies.</p>;
  if (!actorId || !objetivoId) return <p className="tj-ef-motivo">Marca a quién va el ataque para ver adónde lo {emp.atraer ? 'atraes' : 'empujas'}.</p>;
  if (!ok) return <p className="tj-ef-motivo">{plan?.motivo ?? 'Los dos tienen que estar en el mapa'}</p>;
  const f = fichaDeActor(estado, escenaId!, objetivoId);
  const tam = f ? casillasDe(estado, f) : { ancho: 1, alto: 1 };
  const ver = () => verEmpuje({ escenaId: escenaId!, plan: ok, ancho: tam.ancho, alto: tam.alto });
  const esDm = rol?.tipo === 'dm';
  const aplicar = () => {
    if (!ok.camino.length) return;
    const m = hacerMesa({ tipo: 'mover-fichas', movs: [{ fichaId: ok.fichaId, x: ok.a.x, y: ok.a.y }] });
    if (m) { avisar(m, true); return; }
    dejarDeVerEmpuje(ok.fichaId);
    setHecho(ok.pies);
    alHacer();
  };
  return (
    <div className="tj-botones tj-empuje" onPointerEnter={ver} onPointerLeave={() => dejarDeVerEmpuje(ok.fichaId)} onFocus={ver} onBlur={() => dejarDeVerEmpuje(ok.fichaId)}>
      {esDm ? (
        <button type="button" className="tj-boton sec" disabled={!ok.camino.length} onClick={aplicar} title="Pasa el ratón para verlo en el mapa">
          {textoEmpuje(emp)}{ok.pies < emp.pies ? ` (llega a ${ok.pies})` : ''}
        </button>
      ) : (
        <span className="tj-empuje-ver" tabIndex={0}>Ver adónde: {ok.pies ? `${ok.pies} pies` : 'no se mueve'} <small>(lo mueve el Máster)</small></span>
      )}
      {ok.motivo && <small className="tj-empuje-motivo">{ok.motivo}</small>}
    </div>
  );
}
