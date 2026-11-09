// Portada del compendio: una carta grande por apartado, el buscador de todo el compendio y lo fijado. No hay filtros
// aquí: se entra en un apartado y allí se filtra.

import { useDeferredValue, useMemo, useState } from 'react';
import { buscarEnTodo, CATEGORIAS_COMPENDIO, type CategoriaCompendio, type EntradaCompendio } from '../domain/compendio';
import { EtiquetaEdicion } from './Edicion';
import { UI } from './iconos';
import { Esquinas, Icono } from './piezas';
import { Dibujo, ICONO_CATEGORIA, UNO } from './compendioPiezas';

/** Lo que hay en cada apartado, en una línea. */
const LEMA: Record<CategoriaCompendio, string> = {
  clase: 'Rasgos nivel a nivel, subclases y lo que se elige por el camino',
  raza: 'Especies y linajes, con su velocidad, tamaño y rasgos',
  dote: 'Dotes de origen, generales, estilos de combate y dones épicos',
  conjuro: 'Hechizos y trucos de todas las clases',
  objeto: 'Armas, armaduras, herramientas y equipo de aventurero',
};

/** Apartados que aún no están: se enseñan para ver dónde irán. */
const PRONTO = [
  { id: 'trasfondo', texto: 'Trasfondos', lema: 'Orígenes del personaje, con su dote y sus competencias' },
  { id: 'condicion', texto: 'Condiciones', lema: 'Estados como Aturdido, Derribado o Invisible' },
];

export function PortadaCompendio({ lista, error, fijadas, onAbrir, onElegir }: {
  lista: EntradaCompendio[] | null;
  error: boolean;
  fijadas: EntradaCompendio[];
  onAbrir: (c: CategoriaCompendio) => void;
  /** Abre el apartado de la entrada con ella elegida. */
  onElegir: (x: EntradaCompendio) => void;
}) {
  const [texto, setTexto] = useState('');
  const q = useDeferredValue(texto);
  const resultados = useMemo(() => buscarEnTodo(lista ?? [], q), [lista, q]);
  const cuentas = useMemo(() => {
    const r = new Map<CategoriaCompendio, { total: number; '2014': number; '2024': number }>();
    for (const x of lista ?? []) {
      const c = r.get(x.categoria) ?? { total: 0, '2014': 0, '2024': 0 };
      c.total++;
      c[x.version]++;
      r.set(x.categoria, c);
    }
    return r;
  }, [lista]);

  return (
    <section className="panel cp-portada" aria-label="Compendio">
      <Esquinas />
      <header className="cp-cab">
        <div className="cp-titulo">
          <span className="cp-eyebrow">Reglas de 2014 y 2024</span>
          <h1>Compendio</h1>
        </div>
        <div className="cp-buscador">
          <label className="comp-buscar cp-buscar">
            <span className="sr-only">Buscar en todo el compendio</span>
            <Icono d={UI.lupa} size={20} />
            <input type="search" placeholder="Buscar en todo el compendio…" value={texto} onChange={(e) => setTexto(e.target.value)} />
          </label>
          {q.trim() && (
            <div className="cp-resultados" role="listbox" aria-label="Resultados">
              {resultados.length ? resultados.map((x) => (
                <button key={x.id} type="button" role="option" aria-selected={false} className="cp-resultado" onClick={() => onElegir(x)}>
                  <span className="comp-ic"><Dibujo x={x} /></span>
                  <b>{x.nombre}</b>
                  <small>{UNO[x.categoria]}</small>
                  <EtiquetaEdicion edicion={x.version} />
                </button>
              )) : <p className="comp-nada">Nada se llama así.</p>}
            </div>
          )}
        </div>
      </header>

      {error ? (
        <div className="bib-vacia"><h2>No se pudo cargar</h2><p>Comprueba la conexión y vuelve a abrir esta pestaña.</p></div>
      ) : (
        <nav className="cp-cartas" aria-label="Apartados del compendio">
          {CATEGORIAS_COMPENDIO.map((c) => {
            const n = cuentas.get(c.id);
            return (
              <button key={c.id} type="button" className="cp-carta" onClick={() => onAbrir(c.id)}>
                <span className="cp-carta-luz" aria-hidden="true" />
                <img className="cp-carta-ic" src={ICONO_CATEGORIA[c.id]} alt="" />
                <b>{c.texto}</b>
                <span className="cp-lema">{LEMA[c.id]}</span>
                <span className="cp-cuenta">
                  {n ? <><strong>{n.total}</strong><small>{n['2014']} de 2014 · {n['2024']} de 2024</small></> : <small>Cargando…</small>}
                </span>
              </button>
            );
          })}
          {PRONTO.map((c) => (
            <div key={c.id} className="cp-carta cp-pronto" aria-disabled="true">
              <span className="cp-carta-ic cp-carta-vacia"><Icono d={UI.biblioteca} size={64} /></span>
              <b>{c.texto}</b>
              <span className="cp-lema">{c.lema}</span>
              <span className="cp-cuenta"><small>Próximamente</small></span>
            </div>
          ))}
        </nav>
      )}

      <section className="cp-fijados" aria-label="Fijados">
        <h2><Icono d={UI.chincheta} size={18} />Fijados{fijadas.length > 0 && <small>{fijadas.length}</small>}</h2>
        {fijadas.length ? (
          <ul>
            {fijadas.map((x) => (
              <li key={x.id}>
                <button type="button" className="cp-fijado" onClick={() => onElegir(x)}>
                  <span className="comp-ic"><Dibujo x={x} /></span>
                  <span className="comp-fijado-txt"><b>{x.nombre}</b><small>{UNO[x.categoria]} · {x.version}</small></span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="comp-nada">Pulsa la chincheta de cualquier ficha y aparecerá aquí, a mano.</p>}
      </section>
    </section>
  );
}
