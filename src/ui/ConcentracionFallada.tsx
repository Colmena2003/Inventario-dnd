// Ha fallado la salvación de concentración, pero tiene con qué evitarlo (domain/concentracionFallada.ts): sus botones y el de
// perderla. Lo ven su jugador y el Máster, en la tarjeta de la tirada y en el aviso de la Mesa.

import { useState } from 'react';
import { ajustarTirada } from '../domain/ajustesTirada';
import type { Atajo } from '../domain/atajosTirada';
import { concentracionFallada, type ConcentracionFallada as Fallada } from '../domain/concentracionFallada';
import { total } from '../domain/dados';
import { primerNombre } from '../domain/reglas';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { useTirarAtajo } from './mesa/AtajosTirada';

/** En la tarjeta de esa tirada, mientras espere. */
export function ConcentracionEnEspera({ entradaId, personajeId }: { entradaId: string; personajeId: string }) {
  const { estado, rol } = useCofre();
  const f = concentracionFallada(estado, personajeId);
  if (f?.entradaId !== entradaId || !(rol?.tipo === 'dm' || (rol?.tipo === 'jugador' && rol.personajeId === personajeId))) return null;
  return <BotonesConcentracion personajeId={personajeId} f={f} />;
}

/** `enMesa`: con los botones grandes del aviso. */
export function BotonesConcentracion({ personajeId, f, enMesa }: { personajeId: string; f: Fallada; enMesa?: boolean }) {
  const { estado, hacerMesa, perderConcentracion } = useCofre();
  const avisar = useAvisar();
  const tirarAtajo = useTirarAtajo();
  const [usando, setUsando] = useState(false);
  const usar = (a: Atajo) => {
    setUsando(true);
    tirarAtajo(a, (ajuste, _n, uso) => {
      setUsando(false);
      const m = hacerMesa({ tipo: 'ajustar-tirada', entradaId: f.entradaId, ajuste, origen: a.nombre, autor: primerNombre(estado.personajes.find((p) => p.id === personajeId)?.nombre ?? 'DM'), atajo: uso });
      if (m) { avisar(m, true); return; }
      // No ha bastado y era lo último que tenía
      if (total(ajustarTirada(f.tirada, ajuste)) < f.cd && f.remedios.length < 2) perderConcentracion(personajeId);
    });
  };
  if (enMesa) return (
    <div className="mv-botones">
      {f.remedios.map((a) => <button key={a.id} type="button" className="mv-r mv-atajo" disabled={usando} onClick={() => usar(a)}><b>{a.nombre}</b><small>{a.titulo}</small></button>)}
      <button type="button" className="mv-nada" disabled={usando} onClick={() => perderConcentracion(personajeId)}>Perder {f.conjuro}</button>
    </div>
  );
  return (
    <span className="pend-botones pend-fallo">
      <small className="pend-txt">Fallas ({total(f.tirada)} contra CD {f.cd})</small>
      {f.remedios.map((a) => <button key={a.id} type="button" className="ajt-atajo" title={a.titulo} disabled={usando} onClick={() => usar(a)}>{a.etiqueta}</button>)}
      <button type="button" className="apl-btn" disabled={usando} onClick={() => perderConcentracion(personajeId)}>Perder {f.conjuro}</button>
    </span>
  );
}
