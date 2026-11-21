// Calculadora de encuentro (docs/vtt/ANALISIS.md, A3.8), para el DM en la cabecera del Combate: cómo de difícil es lo
// que hay en pie para la party según la edición de la campaña (2014: PX ajustados y umbrales; 2024: presupuesto), y
// el diálogo para repartir los PX de las criaturas al acabar.

import { useState } from 'react';
import { plantillaDe } from '../domain/actor';
import { pxPorDesafio } from '../domain/bestiario';
import { encuentroActual, repartirPx as repartir } from '../domain/dificultad';
import { edicionDe } from '../domain/ediciones';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { useEscape } from './Dialogos';
import { Esquinas } from './piezas';

const miles = (n: number) => n.toLocaleString('es-ES');

export function Dificultad() {
  const { estado } = useCofre();
  const [repartir, setRepartir] = useState(false);
  const ed = edicionDe(estado);
  if (!(estado.instancias ?? []).length) return null;
  const r = encuentroActual(estado, { edicion: ed });
  const titulo = [
    `Reglas de ${ed}. PX de las criaturas en pie: ${miles(r.px)}${r.multiplicador !== 1 ? ` × ${r.multiplicador} = ${miles(r.pxDificultad)} ajustados` : ''}.`,
    ...r.umbrales.map((u) => `${u.nombre}: ${miles(u.px)}`),
    ...(r.sinDesafio ? [`${r.sinDesafio} sin desafío apuntado: no cuentan.`] : []),
  ].join('\n');
  return (
    <>
      <span className={`en-dif ${r.dificultad}`} title={titulo}>
        <small>Dificultad</small><b>{r.nombre}</b>
      </span>
      <button type="button" className="btn sec en-btn" onClick={() => setRepartir(true)}>Repartir PX</button>
      {repartir && <RepartirPx onCerrar={() => setRepartir(false)} />}
    </>
  );
}

function RepartirPx({ onCerrar }: { onCerrar: () => void }) {
  const { estado, repartirPx } = useCofre();
  const avisar = useAvisar();
  useEscape(onCerrar);
  // Los de todas las criaturas del combate, derrotadas o no: el DM ajusta si alguna huyó o no cuenta
  const inicial = (estado.instancias ?? []).reduce((s, i) => s + (pxPorDesafio(plantillaDe(estado, i)?.desafio) ?? plantillaDe(estado, i)?.px ?? 0), 0);
  const [total, setTotal] = useState(inicial);
  const [a, setA] = useState<Set<string>>(() => new Set(estado.personajes.map((p) => p.id)));
  const ids = estado.personajes.map((p) => p.id).filter((id) => a.has(id));
  const reparto = repartir(total, ids);
  const cada = ids.length ? Math.floor(total / ids.length) : 0;
  const hacer = () => {
    if (repartirPx(reparto)) return;
    avisar(`${miles(cada)} PX para cada uno`);
    onCerrar();
  };
  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="px-t" className="panel dialogo px-dialogo">
        <Esquinas />
        <header><h2 id="px-t">Repartir PX</h2><p>Los de las criaturas del combate, a partes iguales.</p></header>
        <label className="px-total">
          <span>PX en total</span>
          <input type="number" min={0} max={1000000} value={total} onChange={(e) => setTotal(Math.max(0, Math.floor(Number(e.target.value)) || 0))} />
        </label>
        <ul className="ped-lista">
          {estado.personajes.map((p) => (
            <li key={p.id}>
              <label className="en-check">
                <input type="checkbox" checked={a.has(p.id)} onChange={() => setA((s) => { const r = new Set(s); if (r.has(p.id)) r.delete(p.id); else r.add(p.id); return r; })} />
                {p.nombre} <small className="px-tiene">{miles(p.px ?? 0)}{a.has(p.id) && cada ? ` → ${miles((p.px ?? 0) + cada)}` : ''} PX</small>
              </label>
            </li>
          ))}
        </ul>
        <div className="acciones">
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={!ids.length || !cada} onClick={hacer}>{cada ? `${miles(cada)} PX a cada uno` : 'Repartir'}</button>
        </div>
      </section>
    </Capa>
  );
}
