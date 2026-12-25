// La forma con la que mide la regla de la Mesa (tecla M): línea, como siempre, o un área (medirArea.ts). La fila para
// elegirla sale junto al botón Medir mientras está encendido; lo elegido se queda mientras dure la sesión. Lo que se
// dibuja al medir (la forma, la mía y la de los demás) también está aquí; quién la mueve y la manda, en CapaFichas.tsx.

import { useEffect, useSyncExternalStore, type CSSProperties } from 'react';
import type { Plantilla } from '../../domain/areasMesa';
import { FORMAS_MEDIDA, type FormaMedida } from '../../domain/medirArea';
import { FormaSvg, useResaltarArea } from './AreaMesa';
import type { Rejilla } from './Trazos';

let forma: FormaMedida = 'linea';
const oyentes = new Set<() => void>();
export function cambiarFormaMedida(f: FormaMedida) {
  forma = f;
  for (const o of oyentes) o();
}
const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };
export const useFormaMedida = () => useSyncExternalStore(suscribir, () => forma);

const ICONOS: Record<FormaMedida, JSX.Element> = {
  linea: <path d="M4 20 20 4M4 20h.01M20 4h.01" />,
  circulo: <circle cx="12" cy="12" r="8" />,
  cuadrado: <rect x="4.5" y="4.5" width="15" height="15" />,
  cono: <path d="M4 12 20 4v16z" />,
  haz: <rect x="3" y="9.5" width="18" height="5" />,
};

/** La fila de formas de Medir, al lado del botón. */
export function PaletaMedir() {
  const f = useFormaMedida();
  const actual = FORMAS_MEDIDA.find((x) => x.id === f)!;
  return (
    <div className="mn-paleta" role="group" aria-label="Medir">
      <div className="mn-t">Medir con</div>
      <div className="mn-fila" role="radiogroup" aria-label="Forma">
        {FORMAS_MEDIDA.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={f === x.id} aria-label={x.nombre} title={x.nombre}
            className={`mn-o ${f === x.id ? 'on' : ''}`} onClick={() => cambiarFormaMedida(x.id)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{ICONOS[x.id]}</svg>
          </button>
        ))}
      </div>
      <p className="mn-ayuda"><b>{actual.nombre}.</b> {actual.ayuda} Al soltar, se borra.</p>
    </div>
  );
}

/**
 * Un área que se está midiendo (mía o de otro), con el color de quien mide. Con `dentro` (la mía), esas fichas se
 * iluminan y las demás se apagan, como al lanzar un conjuro.
 */
export function DibujoFormaMedida({ g, plantilla, color, dentro }: { g: Rejilla; plantilla: Plantilla; color: string; dentro?: string[] }) {
  const resaltar = useResaltarArea();
  const clave = dentro?.join(',');
  useEffect(() => {
    if (!dentro) return;
    resaltar(plantilla, dentro, color);
    return () => resaltar(null, [], color);
  }, [plantilla, clave, color, resaltar]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <svg className="mt-svg area-plantilla" aria-hidden="true" style={{ '--ac': color } as CSSProperties}>
      <FormaSvg p={plantilla} g={g} />
    </svg>
  );
}
