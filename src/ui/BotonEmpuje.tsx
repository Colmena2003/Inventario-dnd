// «Empujar 10 pies» en la tarjeta de un ataque que impacta (Explosión repulsiva, la maestría Push, Garra de Hadar…):
// al pasar el ratón, el tablero enseña adónde iría (VistaEmpuje.tsx); el Máster, con un clic, mueve la ficha. Un
// jugador ve la vista previa pero no mueve fichas ajenas: se lo dice al Máster. Si la línea pasa justo entre dos casillas,
// salen las dos y se elige.

import { useEffect, useMemo, useState } from 'react';
import { casillasDe, fichaDeActor } from '../domain/fichas';
import { escenaDeAmbos, motivoEmpuje, planesEmpuje, textoEmpuje, type PlanEmpuje } from '../domain/empuje';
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
  const planes = useMemo(() => (actorId && objetivoId && escenaId ? planesEmpuje(estado, escenaId, actorId, objetivoId, emp) : null), [estado, escenaId, actorId, objetivoId, emp]);
  const oks = Array.isArray(planes) ? planes : [];
  const fichaId = oks[0]?.fichaId;
  useEffect(() => () => dejarDeVerEmpuje(fichaId), [fichaId]);
  if (hecho != null) return <p className="tj-ef-motivo">{emp.atraer ? 'Atraído' : 'Empujado'} {hecho} pies.</p>;
  if (!actorId || !objetivoId) return <p className="tj-ef-motivo">Marca a quién va el ataque para ver adónde lo {emp.atraer ? 'atraes' : 'empujas'}.</p>;
  if (!oks.length) return <p className="tj-ef-motivo">{planes && !Array.isArray(planes) ? planes.motivo : 'Los dos tienen que estar en el mapa'}</p>;
  const f = fichaDeActor(estado, escenaId!, objetivoId);
  const tam = f ? casillasDe(estado, f) : { ancho: 1, alto: 1 };
  const esDm = rol?.tipo === 'dm';
  const aplicar = (ok: PlanEmpuje) => {
    if (!ok.camino.length) return;
    const m = hacerMesa({ tipo: 'mover-fichas', movs: [{ fichaId: ok.fichaId, x: ok.a.x, y: ok.a.y }] });
    if (m) { avisar(m, true); return; }
    dejarDeVerEmpuje(ok.fichaId);
    setHecho(ok.pies);
    alHacer();
  };
  return <>
    {oks.length > 1 && <p className="tj-ef-motivo">Queda justo entre dos casillas: {esDm ? 'elige a cuál va.' : 'dile al Máster a cuál va.'}</p>}
    {oks.map((ok) => {
      const ver = () => verEmpuje({ escenaId: escenaId!, plan: ok, ancho: tam.ancho, alto: tam.alto });
      const lado = ok.lado ? (ok.lado === 'recto' ? ', más recto' : ', más en diagonal') : '';
      return (
        <div key={ok.lado ?? 'uno'} className="tj-botones tj-empuje" onPointerEnter={ver} onPointerLeave={() => dejarDeVerEmpuje(ok.fichaId)} onFocus={ver} onBlur={() => dejarDeVerEmpuje(ok.fichaId)}>
          {esDm ? (
            <button type="button" className="tj-boton sec" disabled={!ok.camino.length} onClick={() => aplicar(ok)} title="Pasa el ratón para verlo en el mapa">
              {textoEmpuje(emp)}{lado}{ok.pies < emp.pies ? ` (llega a ${ok.pies})` : ''}
            </button>
          ) : (
            <span className="tj-empuje-ver" tabIndex={0}>Ver adónde: {emp.atraer ? 'atraer' : 'empujar'} {ok.pies ? `${ok.pies} pies` : '(no se mueve)'}{lado} <small>(lo mueve el Máster)</small></span>
          )}
          {ok.motivo && <small className="tj-empuje-motivo">{ok.motivo}</small>}
        </div>
      );
    })}
  </>;
}
