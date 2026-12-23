// Lo que el texto de una raza deja elegir (domain/elegirRaza.ts): las mejoras del Simic Hybrid, el dragón del Draconblood y el
// Ravenite, el rasgo de los semielfos con sangre de un linaje. Una carta por opción; se guarda al pulsarla y se puede cambiar.

import { elegirDeRaza, eleccionDeRaza } from '../domain/elegirRaza';
import type { HabilidadPj, Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import '../styles/elegir-raza.css';

export function ElegirDeRaza({ p, h }: { p: Personaje; h: HabilidadPj }) {
  const { guardarHabilidad } = useCofre();
  const avisar = useAvisar();
  const x = eleccionDeRaza(p, h);
  if (!x) return null;
  const elegir = (nombre: string) => {
    let m: string | null;
    try { m = guardarHabilidad(p.id, elegirDeRaza(p, h, nombre)); } catch (err) { m = (err as Error).message; }
    if (m) avisar(m, true);
  };
  const faltan = x.cuantas - x.elegidas.length;
  return (
    <div className={`ce er ${x.opciones.length > 10 ? 'muchas' : ''}`} data-sin-arrastre>
      <h3 className="ce-titulo">{x.titulo}{faltan > 0 ? `: elige ${faltan === 1 ? 'una' : 'dos'}` : ''}</h3>
      <div className="ce-cartas anchas" role="group" aria-label={x.titulo}>
        {x.opciones.map((o) => {
          const on = x.elegidas.includes(o.nombre);
          return (
            <button key={o.nombre} type="button" className={`ce-carta ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => elegir(o.nombre)}>
              <span className="ce-txt"><b>{o.nombre}</b><small>{o.texto}</small></span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
