// El historial de compras y ventas de las tiendas (2026-12-21): los tratos cerrados, del más nuevo al más viejo. El
// Máster ve los de todos; cada jugador, los de sus personajes (domain/tiendas.ts, historialTratos).
import { useState } from 'react';
import { historialTratos } from '../../domain/tiendas';
import { useCofre } from '../../store/cofre';
import { Precio } from './Escaparate';

/** Cuántas líneas se enseñan al abrirlo; el resto, con «Ver más». */
const DE_GOLPE = 20;

const fecha = (ms: number) => new Date(ms).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function HistorialTiendas() {
  const { estado, rol } = useCofre();
  const [cuantas, setCuantas] = useState(DE_GOLPE);
  const esDm = rol?.tipo === 'dm';
  const mios = rol?.tipo === 'jugador' ? rol.personajeId : undefined;
  const lineas = esDm ? historialTratos(estado) : mios ? historialTratos(estado, mios) : [];
  if (!lineas.length) return null;
  return (
    <details className="panel ti-historial">
      <summary>Historial de compras y ventas <small>({lineas.length})</small></summary>
      <ul aria-label="Historial de compras y ventas">
        {lineas.slice(0, cuantas).map((l) => (
          <li key={l.id}>
            <span className="ti-h-cuando">{fecha(l.fecha)}</span>
            <span className="ti-h-que">
              {esDm && <b>{l.personaje} · </b>}<i>{l.tienda}</i>
              {l.comprado.length > 0 && <> · compró {l.comprado.join(', ')}</>}
              {l.vendido.length > 0 && <> · vendió {l.vendido.join(', ')}</>}
              {l.servicio && <> · contrató {l.servicio}</>}
            </span>
            <span className={`ti-h-precio ${l.precioPc < 0 ? 'cobra' : ''}`} title={l.precioPc < 0 ? 'Cobró' : 'Pagó'}>
              {l.precioPc < 0 ? '+' : l.precioPc > 0 ? '−' : ''}<Precio pc={Math.abs(l.precioPc)} tam={12} />
            </span>
          </li>
        ))}
      </ul>
      {lineas.length > cuantas && <button type="button" className="btn sec" onClick={() => setCuantas((n) => n + DE_GOLPE)}>Ver más</button>}
    </details>
  );
}
