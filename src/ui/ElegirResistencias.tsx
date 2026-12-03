// Resistencia a un tipo de daño a elegir (A2.12), de una raza o una dote: en el creador, al subir de nivel y al añadirla
// desde el compendio. Aparte de piezasCreador para que el compendio no cargue el creador (A5.2, peso de la web).

import type { EleccionOpcionDote, EleccionResistencia, EntradaCompendio } from '../domain/compendio';
import { iconoDano, IconoDanoTexto } from './iconosFicha';

/** La resistencia a elegir de una raza o dote, si se elige con menú (con `segunLista` la fija su lista de conjuros). */
export function pideResistencia(x: EntradaCompendio): EleccionResistencia | undefined {
  const r = 'eligeResistencia' in x ? x.eligeResistencia : undefined;
  return r && !r.segunLista ? r : undefined;
}

const capital = (s: string) => s.charAt(0).toLocaleUpperCase('es') + s.slice(1);

/** Resistencias a elegir (A2.12): un botón por tipo de daño, con su icono y su color. */
export function ElegirResistencias({ r, valor = [], onCambio }: { r: EleccionResistencia; valor?: string[]; onCambio: (v: string[]) => void }) {
  const alternar = (t: string) => {
    if (valor.includes(t)) onCambio(valor.filter((x) => x !== t));
    else if (valor.length < r.cuantas) onCambio([...valor, t]);
    else if (r.cuantas === 1) onCambio([t]);
  };
  return (
    <div className="cr-habs">
      <span className={`cr-cuenta ${valor.length === r.cuantas ? 'ok' : ''}`}>Resistencia a {r.cuantas === 1 ? 'un tipo' : `${r.cuantas} tipos`} de daño: {valor.length} / {r.cuantas}</span>
      <div className="chips">
        {r.de.map((t) => {
          const on = valor.includes(t);
          const { d, tipo } = iconoDano(t);
          return (
            <button key={t} type="button" role="checkbox" aria-checked={on} className={`chip ${on ? 'on' : ''} fx-dano dano-${tipo}`} onClick={() => alternar(t)}>
              <IconoDanoTexto texto={t} d={d} /> {capital(t)}
            </button>
          );
        })}
      </div>
    </div>
  );
}


/** La opción a elegir al coger una dote (Strike of the Giants), si la pide. */
export function pideOpcion(x: EntradaCompendio): EleccionOpcionDote | undefined {
  return 'eligeOpcion' in x ? x.eligeOpcion : undefined;
}

/** Una opción de la dote: un botón por opción; se queda en la ficha y no cambia. */
export function ElegirOpcionDote({ o, valor, onCambio }: { o: EleccionOpcionDote; valor?: string; onCambio: (v: string) => void }) {
  return (
    <div className="cr-habs">
      <span className={`cr-cuenta ${valor ? 'ok' : ''}`}>{o.titulo}: {valor ? 1 : 0} / 1</span>
      <div className="chips" role="radiogroup" aria-label={o.titulo}>
        {o.opciones.map((op) => (
          <button key={op} type="button" role="radio" aria-checked={valor === op} className={`chip ${valor === op ? 'on' : ''}`} onClick={() => onCambio(op)}>{op}</button>
        ))}
      </div>
    </div>
  );
}
