// Resistencia a un tipo de daño a elegir (A2.12), de una raza o una dote: en el creador, al subir de nivel y al añadirla
// desde el compendio. Aparte de piezasCreador para que el compendio no cargue el creador (A5.2, peso de la web).

import type { ReactNode } from 'react';
import { elegidasDote, type Eleccion, type EleccionOpcionDote, type EleccionResistencia, type EntradaCompendio } from '../domain/compendio';
import { iconoDano, IconoDanoTexto } from './iconosFicha';
import { ABREV_CAR } from '../domain/catalogo';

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

/**
 * Las opciones de la dote: un botón por opción; se quedan en la ficha y no cambian. Si pide una, va en `opcion`; si pide
 * varias (Metamagic Adept: dos), en `opcionesDote`.
 */
export function ElegirOpcionDote({ o, valor = {}, onCambio, icono }: { o: EleccionOpcionDote; /** El dibujo de cada opción, si lo tiene (un truco). */ icono?: (opcion: string) => ReactNode; valor?: Pick<Eleccion, 'opcion' | 'opcionesDote' | 'carOpcion'>; onCambio: (v: Pick<Eleccion, 'opcion' | 'opcionesDote' | 'carOpcion'>) => void }) {
  const n = o.cuantas ?? 1;
  const elegidas = elegidasDote(o, valor);
  const pulsar = (op: string) => {
    if (n === 1) return onCambio({ ...valor, opcion: op });
    const ya = elegidas.includes(op);
    if (!ya && elegidas.length >= n) return;
    onCambio({ ...valor, opcionesDote: ya ? elegidas.filter((x) => x !== op) : [...elegidas, op] });
  };
  return (
    <div className="cr-habs">
      <span className={`cr-cuenta ${elegidas.length === n ? 'ok' : ''}`}>{o.titulo}: {elegidas.length} / {n}</span>
      <div className="chips" role={n === 1 ? 'radiogroup' : 'group'} aria-label={o.titulo}>
        {o.opciones.map((op) => {
          const on = elegidas.includes(op);
          return <button key={op} type="button" role={n === 1 ? 'radio' : 'checkbox'} aria-checked={on} disabled={!on && n > 1 && elegidas.length >= n} className={`chip ${on ? 'on' : ''}`} onClick={() => pulsar(op)}>{icono?.(op)}{op}</button>;
        })}
      </div>
      {o.car && (
        <>
          <span className={`cr-cuenta ${valor.carOpcion ? 'ok' : ''}`}>Lanza sus conjuros con</span>
          <div className="chips" role="radiogroup" aria-label="Característica de sus conjuros">
            {o.car.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={valor.carOpcion === c} className={`chip ${valor.carOpcion === c ? 'on' : ''}`} onClick={() => onCambio({ ...valor, carOpcion: c })}>{ABREV_CAR[c]}</button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
