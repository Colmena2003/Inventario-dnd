// Las cartas de lo que el texto de una raza deja elegir, en la ficha, en el creador y al subir de nivel (domain/elegirRaza.ts): las mejoras del Simic Hybrid, el dragón del Draconblood y el
// Ravenite, el rasgo de los semielfos con sangre de un linaje, las competencias que cambian tras cada descanso largo (y lo que cambian así algunas dotes: domain/elegirDote.ts). Una
// carta por opción; se guarda al pulsarla y se puede cambiar. Lo de cada descanso largo, una vez hasta el siguiente.

import { useState } from 'react';
import { tipoDano } from '../domain/actor';
import { yaCompetente } from '../domain/competenciasEquipo';
import { apuntarCambio, elegirDeRaza, eleccionesDeRaza, esDelDescanso, motivoTrasDescanso, type EleccionRaza, type OpcionRaza } from '../domain/elegirRaza';
import { HABILIDADES } from '../domain/catalogo';
import { hoja } from '../domain/hoja';
import { motivoSinPermiso } from '../domain/roles';
import type { HabilidadPj, Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { DANO, Glifo } from './glifos';
import { IconoOpcion, urlDeOpcion } from './iconosEleccion';
import '../styles/elegir-raza.css';

export function ElegirDeRaza({ p, h }: { p: Personaje; h: HabilidadPj }) {
  const { estado, rol, guardarHabilidad } = useCofre();
  const esDm = rol?.tipo === 'dm', delDescanso = esDelDescanso(h);
  const avisar = useAvisar();
  const elegir = (nombre: string) => {
    let m: string | null;
    try { const n = elegirDeRaza(p, h, nombre); m = guardarHabilidad(p.id, delDescanso ? apuntarCambio(estado, n, esDm) : n); } catch (err) { m = (err as Error).message; }
    if (m) avisar(m, true);
  };
  const hj = hoja(estado, p), equipo = hj.compEquipo, dePericia = h.tipo === 'dote' && /pericia/.test(eleccionesDeRaza(p, h)[0]?.titulo ?? '');
  // La pericia se elige entre las que ya domina
  const sinCompetencia = (o: OpcionRaza) => dePericia && !hj.habilidades[HABILIDADES.find(([, n]) => n === o.nombre)![0]].competente;
  return (
    <>
      {eleccionesDeRaza(p, h).map((x) => (
        <CartasDeRaza
          key={x.titulo} x={x} onElegir={elegir}
          // Lo que aún le falta por elegir se puede siempre
          motivo={motivoSinPermiso(estado, rol, { personajeId: p.id }) ?? (delDescanso && x.elegidas.length >= x.cuantas ? motivoTrasDescanso(estado, h, esDm) : null)}
          // «Two proficiencies that you don't have»: las que ya tiene por otro lado salen apagadas
          no={(o) => (sinCompetencia(o) ? 'No eres competente' : null)}
          ya={(o) => (o.grupo === 'Armas' || o.grupo === 'Herramientas') && !x.elegidas.includes(o.nombre) && yaCompetente(equipo, o.nombre)}
        />
      ))}
    </>
  );
}

const dano = (o: OpcionRaza) => DANO[tipoDano(o.nombre) ?? ''];

export function CartasDeRaza({ x, onElegir, ya, no, motivo }: {
  x: EleccionRaza; onElegir: (nombre: string) => void;
  /** Las que ya tiene y no puede elegir. */
  ya?: (o: OpcionRaza) => boolean;
  /** Por qué no puede elegir esa. */
  no?: (o: OpcionRaza) => string | null;
  /** Por qué no puede cambiar ninguna ahora. */
  motivo?: string | null;
}) {
  const grupos = [...new Set(x.opciones.map((o) => o.grupo))];
  const [grupo, setGrupo] = useState(() => x.opciones.find((o) => o.nombre === x.elegidas[0])?.grupo ?? grupos[0]);
  const faltan = x.cuantas - x.elegidas.length;
  // Con icono solo si lo tienen todas: armas, habilidades, tipos de daño
  const conIconos = x.opciones.every((o) => dano(o) || urlDeOpcion(o));
  return (
    <div className={`ce er ${x.opciones.length > 10 ? 'muchas' : ''}`} data-sin-arrastre>
      <h3 className="ce-titulo">{x.titulo}{faltan > 0 ? `: elige ${faltan === 1 ? 'una' : 'dos'}` : ''}</h3>
      {motivo && <p className="ayuda">{motivo}.</p>}
      {grupos.length > 1 && (
        <div className="er-grupos" role="group" aria-label="Qué eliges">
          {grupos.map((g) => <button key={g} type="button" className={g === grupo ? 'on' : ''} aria-pressed={g === grupo} onClick={() => setGrupo(g)}>{g}</button>)}
          {x.elegidas.length > 0 && <span className="er-tienes">{x.elegidas.join(' y ')}</span>}
        </div>
      )}
      <div className="ce-cartas anchas" role="group" aria-label={x.titulo}>
        {x.opciones.filter((o) => grupos.length < 2 || o.grupo === grupo).map((o) => {
          const on = x.elegidas.includes(o.nombre), tiene = !!ya?.(o), veto = on ? null : no?.(o);
          return (
            <button key={o.nombre} type="button" className={`ce-carta ${on ? 'on' : ''}`} aria-pressed={on} disabled={tiene || !!veto || (!!motivo && !on)} onClick={() => onElegir(o.nombre)}>
              {conIconos && <span className="ce-ic" aria-hidden>{dano(o) ? <Glifo id={dano(o)!.glifo} color={dano(o)!.color} tam={24} /> : <IconoOpcion o={{ nombre: o.nombre }} />}</span>}
              <span className="ce-txt"><b>{o.nombre}</b>{(tiene || veto || o.texto) && <small>{tiene ? 'Ya la tienes' : veto ?? o.texto}</small>}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
