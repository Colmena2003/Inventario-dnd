// Lo que el texto de una raza deja elegir (domain/elegirRaza.ts): las mejoras del Simic Hybrid, el dragón del Draconblood y el
// Ravenite, el rasgo de los semielfos con sangre de un linaje, las competencias que cambian tras cada descanso largo. Una
// carta por opción; se guarda al pulsarla y se puede cambiar.

import { useState } from 'react';
import { yaCompetente } from '../domain/competenciasEquipo';
import { elegirDeRaza, eleccionesDeRaza, type EleccionRaza, type OpcionRaza } from '../domain/elegirRaza';
import { hoja } from '../domain/hoja';
import type { HabilidadPj, Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import '../styles/elegir-raza.css';

export function ElegirDeRaza({ p, h }: { p: Personaje; h: HabilidadPj }) {
  const { guardarHabilidad } = useCofre();
  const avisar = useAvisar();
  const elegir = (nombre: string) => {
    let m: string | null;
    try { m = guardarHabilidad(p.id, elegirDeRaza(p, h, nombre)); } catch (err) { m = (err as Error).message; }
    if (m) avisar(m, true);
  };
  return <>{eleccionesDeRaza(p, h).map((x) => <Eleccion key={x.titulo} p={p} x={x} onElegir={elegir} />)}</>;
}

function Eleccion({ p, x, onElegir }: { p: Personaje; x: EleccionRaza; onElegir: (nombre: string) => void }) {
  const { estado } = useCofre();
  const grupos = [...new Set(x.opciones.map((o) => o.grupo))];
  const [grupo, setGrupo] = useState(() => x.opciones.find((o) => o.nombre === x.elegidas[0])?.grupo ?? grupos[0]);
  const faltan = x.cuantas - x.elegidas.length;
  const equipo = hoja(estado, p).compEquipo;
  // «Two proficiencies that you don't have»: las que ya tiene por otro lado salen apagadas
  const ya = (o: OpcionRaza) => (o.grupo === 'Armas' || o.grupo === 'Herramientas') && !x.elegidas.includes(o.nombre) && yaCompetente(equipo, o.nombre);
  return (
    <div className={`ce er ${x.opciones.length > 10 ? 'muchas' : ''}`} data-sin-arrastre>
      <h3 className="ce-titulo">{x.titulo}{faltan > 0 ? `: elige ${faltan === 1 ? 'una' : 'dos'}` : ''}</h3>
      {grupos.length > 1 && (
        <div className="er-grupos" role="group" aria-label="Qué eliges">
          {grupos.map((g) => <button key={g} type="button" className={g === grupo ? 'on' : ''} aria-pressed={g === grupo} onClick={() => setGrupo(g)}>{g}</button>)}
          {x.elegidas.length > 0 && <span className="er-tienes">{x.elegidas.join(' y ')}</span>}
        </div>
      )}
      <div className="ce-cartas anchas" role="group" aria-label={x.titulo}>
        {x.opciones.filter((o) => grupos.length < 2 || o.grupo === grupo).map((o) => {
          const on = x.elegidas.includes(o.nombre), tiene = ya(o);
          return (
            <button key={o.nombre} type="button" className={`ce-carta ${on ? 'on' : ''}`} aria-pressed={on} disabled={tiene} onClick={() => onElegir(o.nombre)}>
              <span className="ce-txt"><b>{o.nombre}</b>{(tiene || o.texto) && <small>{tiene ? 'Ya la tienes' : o.texto}</small>}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
