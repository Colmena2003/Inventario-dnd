// Filtros del compendio, en dos piezas:
// - La barra rápida, siempre a la vista sobre la lista: la edición y lo que más se usa de cada apartado (la categoría
//   de un objeto, el nivel de un conjuro…), de un clic y con su icono.
// - El panel completo, que se despliega sobre la lista sin taparla del todo: cada grupo se dibuja según lo que
//   tenga (medallas para números, losetas con icono para categorías, fichas para el resto) y cada opción dice cuántas
//   fichas quedarían con ella teniendo en cuenta lo demás marcado; las que dejarían la lista vacía se apagan.

import { useEffect, useMemo } from 'react';
import { contarOpciones, filtrarCompendio, opcionesColumna, type EntradaCompendio, type FiltrosColumna } from '../domain/compendio';
import { CosteConIcono } from './IconoAccion';
import { UI, type ClaveIcono } from './iconos';
import { Icono, IconoObjeto } from './piezas';

/** Cómo se dibujan las opciones de un grupo. */
export type EstiloGrupo = 'medallas' | 'losetas' | 'fichas';

/** Un grupo del filtro: el id de la columna del dominio y cómo se llama y se dibuja aquí. */
export interface GrupoFiltro {
  id: string;
  titulo: string;
  ayuda?: string;
  estilo?: EstiloGrupo;
  /** Icono de cada opción (en losetas). */
  iconos?: Record<string, ClaveIcono>;
  /** Texto corto de cada opción (en medallas: «T» por «Truco»). */
  corto?: Record<string, string>;
}

/** Lo marcado sin el grupo `id`: con eso se cuenta cuántas quedarían al marcar cada opción del grupo. */
const sinGrupo = (f: FiltrosColumna, id: string): FiltrosColumna => Object.fromEntries(Object.entries(f).filter(([k]) => k !== id));

function Opcion({ g, o, on, n, onClick }: { g: GrupoFiltro; o: string; on: boolean; n: number; onClick: () => void }) {
  const apagada = !on && n === 0;
  const estilo = g.estilo ?? 'fichas';
  const contenido = g.id === 'tiempo' ? <CosteConIcono coste={o} tam={18} /> : estilo === 'medallas' ? (g.corto?.[o] ?? o) : o;
  return (
    <button
      type="button" className={`pf-op pf-${estilo} ${on ? 'on' : ''} ${apagada ? 'apagada' : ''}`} aria-pressed={on}
      title={apagada ? `${o}: nada con lo demás que has marcado` : `${o}: ${n} ${n === 1 ? 'ficha' : 'fichas'}`} onClick={onClick}
    >
      {estilo === 'losetas' && g.iconos?.[o] && <span className="pf-op-ic"><IconoObjeto icono={g.iconos[o]} /></span>}
      <span className="pf-op-txt">{contenido}</span>
      <small>{n}</small>
    </button>
  );
}

function Grupo({ g, lista, filtros, onCambio }: { g: GrupoFiltro; lista: EntradaCompendio[]; filtros: FiltrosColumna; onCambio: (v: string[]) => void }) {
  const opciones = useMemo(() => opcionesColumna(lista, g.id), [lista, g.id]);
  const cuentas = useMemo(() => contarOpciones(filtrarCompendio(lista, { columnas: sinGrupo(filtros, g.id) }), g.id), [lista, filtros, g.id]);
  const marcadas = filtros[g.id] ?? [];
  if (opciones.length < 2) return null;
  return (
    <section className="pf-grupo" role="group" aria-label={g.titulo}>
      <header>
        <h3>{g.titulo}</h3>
        {g.ayuda && <small>{g.ayuda}</small>}
        {marcadas.length > 0 && <button type="button" className="pf-limpiar" onClick={() => onCambio([])}>Quitar</button>}
      </header>
      <div className={`pf-opciones pf-opciones-${g.estilo ?? 'fichas'}`}>
        {opciones.map((o) => {
          const on = marcadas.includes(o);
          return <Opcion key={o} g={g} o={o} on={on} n={cuentas.get(o) ?? 0} onClick={() => onCambio(on ? marcadas.filter((m) => m !== o) : [...marcadas, o])} />;
        })}
      </div>
    </section>
  );
}

/** El panel con todos los grupos: se abre sobre la lista, que se sigue viendo y cambia mientras se marca. */
export function PanelFiltros({ grupos, lista, filtros, total, onCambio, onCerrar }: {
  grupos: GrupoFiltro[];
  /** Las fichas del apartado sin filtrar (con la búsqueda por nombre ya aplicada). */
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
    <>
      <div className="pf-velo" onClick={onCerrar} />
      <aside className="pf" role="dialog" aria-modal="false" aria-labelledby="pf-t">
        <header className="pf-cab">
          <Icono d={UI.filtro} size={22} />
          <h2 id="pf-t">Filtros</h2>
          <span className="pf-total"><b>{total}</b> {total === 1 ? 'ficha' : 'fichas'}</span>
          <button type="button" className="ibtn" aria-label="Cerrar los filtros" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </header>
        <div className="pf-grupos">
          {grupos.map((g) => <Grupo key={g.id} g={g} lista={lista} filtros={filtros} onCambio={(v) => onCambio({ ...filtros, [g.id]: v })} />)}
        </div>
        <footer className="pf-pie">
          <button type="button" className="btn sec" disabled={!hay} onClick={() => onCambio({})}>Quitar todo</button>
          <button type="button" className="comp-cta pf-listo" onClick={onCerrar}>Listo</button>
        </footer>
      </aside>
    </>
  );
}

/**
 * La barra rápida: pestañas de un grupo, de una en una («Todo» las quita). Si en el panel se marcaron varias,
 * salen todas encendidas.
 */
export function BarraRapida({ g, todas, lista, filtros, onCambio }: {
  g: GrupoFiltro;
  /** Todo el apartado: de aquí salen las pestañas, para que no bailen al buscar. */
  todas: EntradaCompendio[];
  lista: EntradaCompendio[];
  filtros: FiltrosColumna;
  onCambio: (f: FiltrosColumna) => void;
}) {
  const opciones = useMemo(() => opcionesColumna(todas, g.id), [todas, g.id]);
  const cuentas = useMemo(() => contarOpciones(filtrarCompendio(lista, { columnas: sinGrupo(filtros, g.id) }), g.id), [lista, filtros, g.id]);
  const marcadas = filtros[g.id] ?? [];
  const total = useMemo(() => filtrarCompendio(lista, { columnas: sinGrupo(filtros, g.id) }).length, [lista, filtros, g.id]);
  const poner = (v: string[]) => onCambio({ ...filtros, [g.id]: v });
  const medallas = g.estilo === 'medallas';
  return (
    <div className={`cp-opciones ${medallas ? 'br-medallas' : ''}`} role="group" aria-label={g.titulo}>
      {medallas && <span className="br-titulo">{g.titulo}</span>}
      <button type="button" className={`br-op ${marcadas.length ? '' : 'on'}`} aria-pressed={!marcadas.length} onClick={() => poner([])}>
        <span className="br-op-txt">{medallas ? 'Todos' : 'Todo'}</span>{!medallas && <small>{total}</small>}
      </button>
      {opciones.map((o) => {
        const on = marcadas.includes(o);
        const n = cuentas.get(o) ?? 0;
        return (
          <button key={o} type="button" className={`br-op ${on ? 'on' : ''} ${!n && !on ? 'apagada' : ''}`} aria-pressed={on} title={`${o}: ${n}`} onClick={() => poner(on && marcadas.length === 1 ? [] : [o])}>
            {g.iconos?.[o] && <span className="br-op-ic"><IconoObjeto icono={g.iconos[o]} /></span>}
            <span className="br-op-txt">{g.corto?.[o] ?? o}</span>
            {!medallas && <small>{n}</small>}
          </button>
        );
      })}
    </div>
  );
}
