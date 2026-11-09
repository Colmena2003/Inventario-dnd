// Ventana de filtros del compendio: cada grupo con sus opciones en losetas grandes y, junto a cada una, cuántas
// fichas tiene. El resultado se ve en directo en el botón de cerrar.

import { useEffect, useMemo } from 'react';
import { contarOpciones, opcionesColumna, type EntradaCompendio, type FiltrosColumna } from '../domain/compendio';
import { Capa } from './Capa';
import { CosteConIcono } from './IconoAccion';
import { UI } from './iconos';
import { Esquinas, Icono } from './piezas';

/** Un grupo del filtro: el id de la columna del dominio y cómo se llama aquí. */
export interface GrupoFiltro { id: string; titulo: string; ayuda?: string }

function Grupo({ g, lista, marcadas, onCambio }: { g: GrupoFiltro; lista: EntradaCompendio[]; marcadas: string[]; onCambio: (v: string[]) => void }) {
  const opciones = useMemo(() => opcionesColumna(lista, g.id), [lista, g.id]);
  const cuentas = useMemo(() => contarOpciones(lista, g.id), [lista, g.id]);
  if (!opciones.length) return null;
  return (
    <section className="cf-grupo" role="group" aria-label={g.titulo}>
      <header>
        <h3>{g.titulo}</h3>
        {g.ayuda && <small>{g.ayuda}</small>}
        {marcadas.length > 0 && <button type="button" className="cf-limpiar" onClick={() => onCambio([])}>Quitar</button>}
      </header>
      <div className="cf-opciones">
        {opciones.map((o) => {
          const on = marcadas.includes(o);
          const n = cuentas.get(o) ?? 0;
          return (
            <button key={o} type="button" className={`cf-op ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => onCambio(on ? marcadas.filter((m) => m !== o) : [...marcadas, o])}>
              <span className="cf-op-txt">{g.id === 'tiempo' ? <CosteConIcono coste={o} tam={18} /> : o}</span>
              <small>{n}</small>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function VentanaFiltros({ titulo, grupos, lista, filtros, total, onCambio, onCerrar }: {
  titulo: string;
  grupos: GrupoFiltro[];
  /** Todas las fichas del apartado, sin filtrar: de ellas salen las opciones y sus cuentas. */
  lista: EntradaCompendio[];
  filtros: FiltrosColumna;
  /** Cuántas quedan con lo marcado. */
  total: number;
  onCambio: (f: FiltrosColumna) => void;
  onCerrar: () => void;
}) {
  const hay = Object.values(filtros).some((v) => v.length);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [onCerrar]);

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="cf-t" className="panel dialogo cf">
        <Esquinas />
        <header className="cf-cab">
          <Icono d={UI.filtro} size={26} />
          <div>
            <h2 id="cf-t">Filtrar {titulo.toLowerCase()}</h2>
            <small>Dentro de un grupo vale cualquiera de lo marcado; entre grupos, se tienen que cumplir todos.</small>
          </div>
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </header>
        <div className="cf-grupos">
          {grupos.map((g) => (
            <Grupo key={g.id} g={g} lista={lista} marcadas={filtros[g.id] ?? []} onCambio={(v) => onCambio({ ...filtros, [g.id]: v })} />
          ))}
        </div>
        <footer className="cf-pie">
          <button type="button" className="btn sec" disabled={!hay} onClick={() => onCambio({})}>Quitar todos los filtros</button>
          <button type="button" className="comp-cta cf-ver" onClick={onCerrar}>
            {total ? `Ver ${total} ${total === 1 ? 'ficha' : 'fichas'}` : 'Nada coincide'}
          </button>
        </footer>
      </section>
    </Capa>
  );
}
