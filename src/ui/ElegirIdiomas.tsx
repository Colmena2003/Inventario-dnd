// Elegir idiomas (C-6): los fijos, que salen solos, y los que se eligen, en dos grupos (estándar y raros o exóticos).
// Lo usan el asistente (paso de Origen) y el editor de la ficha. El dominio, en domain/idiomas.ts.
import type { Edicion } from '../domain/ediciones';
import { idiomasParaElegir, type Idiomas } from '../domain/idiomas';

export function ElegirIdiomas({ idiomas, edicion, valor, onCambio, libre }: {
  idiomas: Idiomas; edicion: Edicion; valor: string[]; onCambio: (v: string[]) => void;
  /** En el editor se pueden marcar más de los que tocan (el Máster da uno de premio); en el asistente, no. */
  libre?: boolean;
}) {
  const elegidos = valor.filter((x) => !idiomas.fijos.includes(x));
  const lleno = !libre && elegidos.length >= idiomas.aElegir;
  const alternar = (x: string) => {
    if (elegidos.includes(x)) onCambio(elegidos.filter((y) => y !== x));
    else if (!lleno) onCambio([...elegidos, x]);
    else if (idiomas.aElegir === 1) onCambio([x]);
  };
  const cuenta = idiomas.aElegir
    ? `Elige ${idiomas.aElegir}: ${Math.min(elegidos.length, idiomas.aElegir)} / ${idiomas.aElegir}`
    : 'No le toca elegir ninguno';
  return (
    <div className="cr-habs idiomas-elegir">
      <p className="idiomas-fijos"><b>Sabe:</b> {idiomas.fijos.join(', ') || 'ninguno fijo'}</p>
      {idiomas.origenes.length > 0 && <p className="idiomas-origen">{idiomas.origenes.map((o) => `${o.de}: ${o.cuantos}`).join(' · ')}</p>}
      <span className={`cr-cuenta ${elegidos.length >= idiomas.aElegir ? 'ok' : ''}`}>{cuenta}{libre && elegidos.length > idiomas.aElegir ? ` (y ${elegidos.length - idiomas.aElegir} más)` : ''}</span>
      {idiomasParaElegir(edicion).map((g) => (
        <div key={g.titulo} className="idiomas-grupo">
          <span className="k">{g.titulo}</span>
          <div className="chips">
            {g.idiomas.filter((x) => !idiomas.fijos.includes(x)).map((x) => {
              const on = elegidos.includes(x);
              return <button key={x} type="button" role="checkbox" aria-checked={on} className={`chip ${on ? 'on' : ''}`} disabled={!on && lleno && idiomas.aElegir !== 1} onClick={() => alternar(x)}>{x}</button>;
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
