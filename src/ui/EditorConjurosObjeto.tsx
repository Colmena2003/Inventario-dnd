// La parte del editor de objetos que le da magia a quien lo lleva (conjurosObjeto.ts): conjuros que enseña (los tiene
// en la ficha mientras el objeto hace efecto, marcados como del objeto) o que suma a su lista (se eligen en «Elegir
// conjuros»), con lanzamientos gratis por descanso, y espacios de conjuro de más por nivel. Los conjuros se buscan en
// el compendio y se copian tal cual, así que el objeto funciona igual aunque luego cambie el catálogo.

import { useEffect, useMemo, useState } from 'react';
import { cargarCompendio } from '../data/compendio';
import { rasgoDeEntrada, type EntradaCompendio, type EntradaConjuro } from '../domain/compendio';
import type { ConjuroDeObjeto, Objeto } from '../domain/tipos';
import { Numero, Seccion } from './camposEditor';
import { ROMANO } from './EspaciosConjuro';
import { UI } from './iconos';
import { Icono } from './piezas';

type Sec = { o: Objeto; cambiar: (c: Partial<Objeto>) => void };

const normal = (s: string) => s.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');
const nivelTexto = (n: number) => (n === 0 ? 'Truco' : `Nivel ${n}`);

/** Buscar un conjuro del compendio por su nombre: los 8 primeros que coinciden. */
function BuscarConjuro({ onElegir }: { onElegir: (x: EntradaConjuro) => void }) {
  const [lista, setLista] = useState<EntradaConjuro[] | null>(null);
  const [q, setQ] = useState('');
  useEffect(() => {
    let vivo = true;
    cargarCompendio().then((l: EntradaCompendio[]) => { if (vivo) setLista(l.filter((x): x is EntradaConjuro => x.categoria === 'conjuro')); }).catch(() => { if (vivo) setLista([]); });
    return () => { vivo = false; };
  }, []);
  const t = normal(q.trim());
  const hallados = useMemo(() => (t.length < 2 || !lista ? [] : lista.filter((x) => normal(x.nombre).includes(t)).sort((a, b) => Number(!normal(a.nombre).startsWith(t)) - Number(!normal(b.nombre).startsWith(t)) || a.nombre.localeCompare(b.nombre)).slice(0, 8)), [t, lista]);
  return (
    <div className="eco-buscar">
      <input type="search" value={q} placeholder={lista ? 'Busca un conjuro del compendio: Misty Step, Fireball…' : 'Abriendo el compendio…'} disabled={!lista} aria-label="Buscar un conjuro para el objeto" onChange={(e) => setQ(e.target.value)} />
      {hallados.length > 0 && (
        <ul role="listbox" aria-label="Conjuros encontrados">
          {hallados.map((x) => (
            <li key={x.id}>
              <button type="button" role="option" aria-selected={false} onClick={() => { onElegir(x); setQ(''); }}>
                {x.iconoUrl ? <img src={x.iconoUrl} alt="" /> : <Icono d={UI.rayo} size={18} />}
                <b>{x.nombre}</b><small>{nivelTexto(x.conjuro.nivel)} · {x.version}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function SeccionConjurosObjeto({ o, cambiar }: Sec) {
  const lista = o.conjuros ?? [];
  const fijar = (i: number, c: Partial<ConjuroDeObjeto>) => cambiar({ conjuros: lista.map((x, j) => (j === i ? { ...x, ...c } : x)) });
  const quitar = (i: number) => {
    const conjuros = lista.filter((_, j) => j !== i);
    // Los usos gastados van por índice: al quitar uno se empiezan de cero, para no cruzarlos con otro conjuro
    cambiar({ conjuros: conjuros.length ? conjuros : undefined, usosConjuros: undefined });
  };
  const espacios = o.espaciosExtra ?? [];
  const fijarEspacio = (i: number, n: number | undefined) => {
    const r = Array.from({ length: 9 }, (_, j) => (j === i ? Math.max(0, Math.floor(n ?? 0)) : espacios[j] ?? 0));
    while (r.length && !r[r.length - 1]) r.pop();
    cambiar({ espaciosExtra: r.length ? r : undefined });
  };
  return (
    <Seccion titulo="Conjuros y espacios" nota="Mientras el objeto haga efecto (igual que sus modificadores), quien lo lleva aprende estos conjuros o los suma a su lista, y gana los espacios de conjuro de abajo. En su ficha salen en ámbar, marcados como del objeto.">
      <div className="campo eco" style={{ gridColumn: 'span 8' }}>
        <span className="k">Conjuros que da</span>
        {lista.map((c, i) => {
          const h = c.hechizo;
          const nivel = h.conjuro?.nivel ?? 0;
          return (
            <div key={i} className="eco-fila">
              <span className="eco-ic">{h.iconoUrl ? <img src={h.iconoUrl} alt="" /> : <Icono d={UI.rayo} size={18} />}</span>
              <span className="eco-nombre"><b>{h.nombre}</b><small>{nivelTexto(nivel)}</small></span>
              <div className="chips" role="radiogroup" aria-label={`Qué hace ${h.nombre}`}>
                <button type="button" role="radio" aria-checked={c.modo === 'aprender'} className={`chip ${c.modo === 'aprender' ? 'on' : ''}`} title="Lo tiene en la ficha, siempre preparado, mientras lleve el objeto" onClick={() => fijar(i, { modo: 'aprender' })}>Lo aprende</button>
                <button type="button" role="radio" aria-checked={c.modo === 'lista'} className={`chip ${c.modo === 'lista' ? 'on' : ''}`} title="Se suma a los conjuros que puede elegir con su clase" onClick={() => fijar(i, { modo: 'lista', gratis: undefined })}>A su lista</button>
              </div>
              {c.modo === 'aprender' && nivel > 0 && (
                <span className="eco-gratis">
                  <label>Gratis<Numero valor={c.gratis?.usos} min={0} max={20} vacio="0" onCambio={(n) => fijar(i, { gratis: n ? { usos: n, descanso: c.gratis?.descanso ?? 'largo' } : undefined })} /></label>
                  {c.gratis && (
                    <select value={c.gratis.descanso} aria-label="Cuándo vuelven los usos gratis" onChange={(e) => fijar(i, { gratis: { ...c.gratis!, descanso: e.target.value as 'largo' | 'corto' } })}>
                      <option value="largo">por descanso largo</option>
                      <option value="corto">por descanso corto</option>
                    </select>
                  )}
                </span>
              )}
              <button type="button" className="ibtn" aria-label={`Quitar ${h.nombre}`} onClick={() => quitar(i)}><Icono d={UI.cruz} /></button>
            </div>
          );
        })}
        <BuscarConjuro onElegir={(x) => cambiar({ conjuros: [...lista, { hechizo: rasgoDeEntrada(x, ''), modo: 'aprender' }] })} />
      </div>
      <div className="campo" style={{ gridColumn: 'span 8' }}>
        <span className="k">Espacios de conjuro de más</span>
        <div className="eco-espacios">
          {Array.from({ length: 9 }, (_, i) => (
            <label key={i} className="eco-esp" title={`Espacios de nivel ${i + 1} de más`}>
              <span>{ROMANO[i + 1]}</span>
              <Numero valor={espacios[i] || undefined} min={0} max={9} vacio="0" onCambio={(n) => fijarEspacio(i, n)} />
            </label>
          ))}
        </div>
      </div>
    </Seccion>
  );
}
