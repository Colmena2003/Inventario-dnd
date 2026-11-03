// Barra de vida: cambia de color según los PV que le quedan sobre su máximo y enseña en blanco los PV
// temporales. En la columna grupal, al pulsarla se abre un panel para dañar, curar o poner temporales.

import { useCallback, useRef, useState, type CSSProperties } from 'react';
import type { Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { UI } from './iconos';
import { useCerrarFuera } from './Menu';
import { Icono } from './piezas';

/** Del rojo (0 %) al verde (100 %) pasando por el ámbar. */
export const colorVida = (pct: number) => `hsl(${Math.round(Math.max(0, Math.min(1, Number.isFinite(pct) ? pct : 0)) * 105)}, 62%, 46%)`;

export function estadoVida(actual: number, max: number) {
  const pct = max > 0 ? actual / max : 0;
  if (actual <= 0) return 'Inconsciente';
  if (pct <= 0.25) return 'Malherido';
  if (pct <= 0.5) return 'Herido';
  if (pct < 1) return 'Magullado';
  return 'Ileso';
}

/** La barra sola. Si los temporales no caben en el máximo, la barra se alarga para que se vean enteros. */
export function BarraVida({ actual, max, temp = 0, alto = 12, etiqueta }: { actual: number; max: number; temp?: number; alto?: number; etiqueta: string }) {
  const escala = Math.max(max, actual + temp) || 1;
  const pct = max > 0 ? actual / max : 0;
  return (
    <div
      className={`vida-barra ${pct <= 0.25 ? 'critica' : ''}`} style={{ height: alto, '--vida': colorVida(pct) } as CSSProperties}
      role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={actual} aria-label={etiqueta}
    >
      <div className="vida-fantasma" style={{ width: `${(actual / escala) * 100}%` }} />
      <div className="vida-llena" style={{ width: `${(actual / escala) * 100}%` }} />
      {temp > 0 && <div className="vida-temp" style={{ left: `${(actual / escala) * 100}%`, width: `${(temp / escala) * 100}%` }} />}
      {escala > max && <span className="vida-tope" style={{ left: `${(max / escala) * 100}%` }} />}
    </div>
  );
}

/** Pie de la columna grupal: la barra con su estado; pulsarla abre el panel para cambiar los PV. */
export function VidaColumna({ p, actual, max }: { p: Personaje; actual: number; max: number }) {
  const [abierto, setAbierto] = useState(false);
  const temp = p.pvTemporales ?? 0;
  const ref = useRef<HTMLDivElement>(null);
  const cerrar = useCallback(() => setAbierto(false), []);
  useCerrarFuera(ref, abierto, cerrar);
  const color = colorVida(actual / max);
  return (
    <div className="vida-col" ref={ref}>
      {abierto && <PanelVida p={p} actual={actual} max={max} temp={temp} />}
      <button
        type="button" className="pie-carga vida-boton" aria-expanded={abierto} aria-haspopup="dialog"
        title="Cambiar los puntos de golpe" onClick={() => setAbierto((x) => !x)}
      >
        <Icono d={UI.corazon} style={{ color }} />
        <div>
          <BarraVida actual={actual} max={max} temp={temp} etiqueta={`PV de ${p.nombre}`} />
          <div className="txt">
            <span style={{ color, fontWeight: 500 }}>{estadoVida(actual, max)}</span>
            <span><b>{actual}</b> / {max}{temp > 0 && <em className="vida-temp-txt"> +{temp}</em>}</span>
          </div>
        </div>
      </button>
    </div>
  );
}

const RAPIDOS = [-5, -1, 1, 5];

function PanelVida({ p, actual, max, temp }: { p: Personaje; actual: number; max: number; temp: number }) {
  const { cambiarPv, fijarPvTemporales } = useCofre();
  const [cantidad, setCantidad] = useState('');
  const n = Math.max(0, Math.floor(Number(cantidad) || 0));
  const aplicar = (delta: number) => { if (delta) { cambiarPv(p.id, delta); setCantidad(''); } };
  return (
    <div className="panel vida-panel" role="dialog" aria-label={`Puntos de golpe de ${p.nombre}`}>
      <div className="vida-panel-cab">
        <span>Puntos de golpe</span>
        <b style={{ color: colorVida(actual / max) }}>{actual}<small> / {max}</small></b>
        {temp > 0 && <span className="vida-chip">+{temp} temp.</span>}
      </div>
      <BarraVida actual={actual} max={max} temp={temp} alto={10} etiqueta={`PV de ${p.nombre}`} />
      <div className="vida-rapidos">
        {RAPIDOS.map((d) => (
          <button key={d} type="button" className={d < 0 ? 'menos' : 'mas'} onClick={() => aplicar(d)}>{d > 0 ? `+${d}` : d}</button>
        ))}
      </div>
      <form className="vida-fila" onSubmit={(e) => { e.preventDefault(); aplicar(-n); }}>
        <input
          type="number" min={0} inputMode="numeric" placeholder="Cantidad" aria-label="Cantidad" autoFocus
          value={cantidad} onChange={(e) => setCantidad(e.target.value)}
        />
        <button type="submit" className="btn pv-dano" disabled={!n}>Daño</button>
        <button type="button" className="btn pv-cura" disabled={!n} onClick={() => aplicar(n)}>Curar</button>
      </form>
      <div className="vida-fila">
        <button type="button" className="btn vida-poner-temp" disabled={!n} onClick={() => { fijarPvTemporales(p.id, n); setCantidad(''); }} title="Los temporales no se suman: se quedan los nuevos">
          Poner {n || ''} temporales
        </button>
        {temp > 0 && <button type="button" className="btn sec" onClick={() => fijarPvTemporales(p.id, 0)}>Quitar</button>}
      </div>
      <span className="vida-ayuda">Intro aplica daño. El daño gasta antes los temporales (en blanco).</span>
    </div>
  );
}
