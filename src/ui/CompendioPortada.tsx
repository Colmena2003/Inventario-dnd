// Portada del compendio: una carta grande por apartado, el buscador de todo el compendio y lo fijado. No hay filtros
// aquí: se entra en un apartado y allí se filtra.

import { useDeferredValue, useMemo, useState } from 'react';
import { buscarEnTodo, CATEGORIAS_PORTADA, enPortada, type CategoriaCompendio, type EntradaCompendio } from '../domain/compendio';
import { hallarConBase } from '../domain/objetosMagicos';
import { EtiquetaEdicion } from './Edicion';
import { UI } from './iconos';
import { Esquinas, Icono } from './piezas';
import { Dibujo, ICONO_CATEGORIA, UNO } from './compendioPiezas';

/** Lo que hay en cada apartado, en una línea. */
const LEMA: Record<CategoriaCompendio, string> = {
  clase: 'Rasgos nivel a nivel, subclases y lo que se elige por el camino',
  raza: 'Especies y linajes, con su velocidad, tamaño y rasgos',
  dote: 'Dotes de origen, generales, estilos de combate y dones épicos',
  conjuro: 'Conjuros y trucos de todas las clases',
  objeto: 'Armas, armaduras, equipo, kits de oficio y pociones',
  magico: 'Armas, anillos, varitas, capas, artefactos… con su dibujo, sus cargas y sus poderes',
  opcion: 'Invocaciones, metamagia, maniobras, runas y otras opciones de clase para añadir a la ficha',
  trasfondo: 'Orígenes del personaje, con sus competencias y, en 2024, su dote',
  condicion: 'Cegado, Derribado, Invisible… y estados como Concentración',
};


export function PortadaCompendio({ lista, onReintentar, fijadas, onAbrir, onElegir }: {
  lista: EntradaCompendio[] | null;
  /** Solo si no se ha podido bajar. */
  onReintentar?: () => void;
  fijadas: EntradaCompendio[];
  onAbrir: (c: CategoriaCompendio) => void;
  /** Abre el apartado de la entrada con ella elegida. */
  onElegir: (x: EntradaCompendio, baseId?: string) => void;
}) {
  const [texto, setTexto] = useState('');
  const q = useDeferredValue(texto);
  // Sin las opciones de clase: se buscan dentro de su clase
  // «+1 longsword» es «+1 Weapon» sobre esa espada: sale con su nombre y ya elegida
  const resultados = useMemo(() => [
    ...buscarEnTodo((lista ?? []).filter(enPortada), q).map((x) => ({ x, nombre: x.nombre, baseId: undefined as string | undefined })),
    ...hallarConBase(lista ?? [], q).map((h) => ({ x: h.x as EntradaCompendio, nombre: h.nombre, baseId: h.base?.id })),
  ].slice(0, 40), [lista, q]);
  const fijadasVisibles = fijadas.filter(enPortada);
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
              {resultados.length ? resultados.map(({ x, nombre, baseId }) => (
                <button key={x.id + (baseId ?? '')} type="button" role="option" aria-selected={false} className="cp-resultado" onClick={() => onElegir(x, baseId)}>
                  <span className="comp-ic"><Dibujo x={x} /></span>
                  <b>{nombre}</b>
                  <small>{UNO[x.categoria]}</small>
                  <EtiquetaEdicion edicion={x.version} />
                </button>
              )) : <p className="comp-nada">Nada se llama así.</p>}
            </div>
          )}
        </div>
      </header>

      {onReintentar ? (
        <div className="bib-vacia"><h2>No se pudo cargar</h2><p>Comprueba la conexión.</p><button type="button" className="btn sec" onClick={onReintentar}>Reintentar</button></div>
      ) : (
        <nav className="cp-cartas" aria-label="Apartados del compendio">
          {CATEGORIAS_PORTADA.map((c) => {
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
        </nav>
      )}

      <section className="cp-fijados" aria-label="Fijados">
        <h2><Icono d={UI.chincheta} size={18} />Fijados{fijadasVisibles.length > 0 && <small>{fijadasVisibles.length}</small>}</h2>
        {fijadasVisibles.length ? (
          <ul>
            {fijadasVisibles.map((x) => (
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
