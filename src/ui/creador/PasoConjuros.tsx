// Etapa «Conjuros». Solo aplica si la clase lanza conjuros hasta el nivel elegido. La edición del catálogo de conjuros
// se elige aparte de la de las reglas (un personaje de 2014 puede usar los conjuros de 2024): cambiarla solo cambia
// las versiones de los conjuros, nunca la clase, los rasgos ni la progresión. Hay una sección por cada nivel de la
// clase que da conjuros nuevos, con sus cupos de trucos y conjuros, y a la derecha el texto del que se está mirando.

import { useMemo, useState } from 'react';
import { NOMBRE_CAR } from '../../domain/catalogo';
import type { EntradaConjuro } from '../../domain/compendio';
import { decisionesDe, elegidoDe, recorrido, vistaPrevia } from '../../domain/creador';
import { EDICIONES } from '../../domain/ediciones';
import { hoja } from '../../domain/hoja';
import { conSigno } from '../../domain/reglas';
import { useCofre } from '../../store/cofre';
import type { PropsPaso } from './piezasCreador';
import { Rasgo, partirRasgos } from './piezasCreador';

const normal = (s: string) => s.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');
const nivelTexto = (n: number) => (n === 0 ? 'Truco' : `Nivel ${n}`);

function CartaConjuro({ x, on, visto, lleno, onPulsar }: { x: EntradaConjuro; on: boolean; visto: boolean; lleno: boolean; onPulsar: () => void }) {
  return (
    <button type="button" role="option" aria-selected={on} disabled={lleno && !on} className={`cw-conj ${on ? 'on' : ''} ${visto ? 'visto' : ''}`} onClick={onPulsar}>
      {x.iconoUrl ? <img src={x.iconoUrl} alt="" /> : <span className="cw-carta-ic" aria-hidden>{x.nombre.charAt(0)}</span>}
      <span className="cw-carta-txt">
        <b>{x.nombre}</b>
        <small>{[x.conjuro.escuela, x.coste].filter(Boolean).join(' · ')}</small>
        <span className="cw-etiquetas">
          <i className={x.conjuro.nivel === 0 ? 'truco' : ''}>{nivelTexto(x.conjuro.nivel)}</i>
          {x.conjuro.concentracion && <i>Concentración</i>}
          {x.conjuro.ritual && <i>Ritual</i>}
        </span>
      </span>
      {on && <span className="cw-carta-sello" aria-hidden>✓</span>}
    </button>
  );
}

export function PasoConjuros({ b, cat, cambiar }: PropsPaso) {
  const { estado } = useCofre();
  const el = elegidoDe(b, cat);
  const pasos = useMemo(() => recorrido(estado, b, cat, el).filter((p) => p.g.conjuros), [estado, b, cat, el]);
  const [texto, setTexto] = useState('');
  const [filtro, setFiltro] = useState<number | 'todos'>('todos');
  const [mirando, setMirando] = useState<string | null>(null);
  const edicionConjuros = b.edicionConjuros ?? b.edicion!;
  const h = useMemo(() => { const p = vistaPrevia(estado, b, cat); return hoja({ ...estado, personajes: [...estado.personajes, p] }, p); }, [estado, b, cat]);

  if (!el.clase) return <p className="cw-vacio-grande">Elige primero una clase.</p>;
  if (!pasos.length) return <p className="cw-vacio-grande">{el.clase.nombre} no lanza conjuros hasta el nivel {b.nivel}. Esta etapa no aplica a tu personaje.</p>;

  const todosElegidos = b.niveles.flatMap((d) => d.conjuros ?? []);
  const q = normal(texto.trim());
  const visto = cat.conjuros.find((x) => x.id === mirando);
  const poner = (nivel: number, ids: string[]) => {
    const l = [...b.niveles];
    while (l.length < nivel) l.push({});
    l[nivel - 1] = { ...l[nivel - 1], conjuros: ids };
    cambiar({ niveles: l });
  };
  const cambiarEdicion = (ed: typeof edicionConjuros) => {
    if (ed === edicionConjuros) return;
    // Los conjuros de una edición no existen en la otra: se vacían los elegidos, y solo ellos
    cambiar({ edicionConjuros: ed, niveles: b.niveles.map((d) => ({ ...d, conjuros: undefined })) });
    setMirando(null);
  };

  return (
    <div className="cw-conjuros">
      <section className="cw-conj-cab">
        <div className="cw-conj-ed" role="radiogroup" aria-label="Edición de los conjuros">
          <span>Conjuros de</span>
          {EDICIONES.map((x) => <button key={x.id} type="button" role="radio" aria-checked={edicionConjuros === x.id} className={edicionConjuros === x.id ? 'on' : ''} onClick={() => cambiarEdicion(x.id)}>{x.id}</button>)}
          <small>{edicionConjuros === b.edicion ? `Los mismos que las reglas del personaje (${b.edicion}).` : `El personaje usa las reglas de ${b.edicion}, pero sus conjuros son de ${edicionConjuros}.`}</small>
        </div>
        <dl className="cw-conj-datos">
          <div><dt>Característica</dt><dd>{h.conjuros ? NOMBRE_CAR[h.conjuros.car] : el.clase.conjuros ? NOMBRE_CAR[el.clase.conjuros.caracteristica] : '—'}</dd></div>
          <div><dt>CD de salvación</dt><dd>{h.conjuros?.cd.total ?? '—'}</dd></div>
          <div><dt>Ataque de conjuro</dt><dd>{h.conjuros ? conSigno(h.conjuros.ataque.total) : '—'}</dd></div>
        </dl>
      </section>

      <div className="cw-conj-filtros">
        <input type="search" value={texto} placeholder="Buscar un conjuro…" aria-label="Buscar un conjuro" onChange={(e) => setTexto(e.target.value)} />
        <div className="chips">
          {(['todos', ...Array.from({ length: Math.max(...pasos.map((p) => p.g.conjuros!.nivelMax)) + 1 }, (_, n) => n)] as (number | 'todos')[]).map((n) => (
            <button key={n} type="button" className={`chip ${filtro === n ? 'on' : ''}`} onClick={() => setFiltro(n)}>{n === 'todos' ? 'Todos' : n === 0 ? 'Trucos' : `Nivel ${n}`}</button>
          ))}
        </div>
      </div>

      <div className="cw-conj-cuerpo">
        <div className="cw-conj-secciones">
          {pasos.map((p) => {
            const gc = p.g.conjuros!;
            const mios = decisionesDe(b, p.nivel).conjuros ?? [];
            const otros = todosElegidos.filter((id) => !mios.includes(id));
            const pool = cat.conjuros
              .filter((x) => x.clases.includes(el.clase!.nombre) && x.conjuro.nivel <= gc.nivelMax && !otros.includes(x.id))
              .filter((x) => (filtro === 'todos' || x.conjuro.nivel === filtro) && (!q || normal(`${x.nombre} ${x.conjuro.escuela ?? ''}`).includes(q)))
              .sort((a, c) => a.conjuro.nivel - c.conjuro.nivel || a.nombre.localeCompare(c.nombre, 'es'));
            const esTruco = (id: string) => cat.conjuros.find((x) => x.id === id)?.conjuro.nivel === 0;
            const nTrucos = mios.filter(esTruco).length;
            const nConj = mios.length - nTrucos;
            const libreConj = gc.modo === 'lista';
            const alternar = (x: EntradaConjuro) => {
              setMirando(x.id);
              if (mios.includes(x.id)) { poner(p.nivel, mios.filter((id) => id !== x.id)); return; }
              if (x.conjuro.nivel === 0 ? nTrucos < gc.trucos : libreConj || nConj < gc.conjuros) poner(p.nivel, [...mios, x.id]);
            };
            let grupo = -1;
            return (
              <section key={p.nivel} className="cw-conj-seccion">
                <header>
                  <h3>{b.nivel > 1 ? `Nivel ${p.nivel} de ${el.clase!.nombre}` : 'Tus conjuros'}</h3>
                  {gc.trucos > 0 && <span className={`cw-cupo ${nTrucos === gc.trucos ? 'ok' : ''}`}>Trucos {nTrucos} / {gc.trucos}</span>}
                  {(gc.conjuros > 0 || libreConj) && <span className={`cw-cupo ${libreConj || nConj === gc.conjuros ? 'ok' : ''}`}>Conjuros {nConj}{libreConj ? '' : ` / ${gc.conjuros}`}</span>}
                  <small>{gc.modo === 'preparados' ? 'Preparados: salen ya preparados en la ficha.' : gc.modo === 'conocidos' ? 'Conocidos: siempre los tiene listos.' : gc.modo === 'libro' ? 'Los que escribe en su libro; cada día prepara algunos.' : 'Prepara cada día de toda la lista de su clase: añade los que quieras tener a mano.'} Hasta nivel {gc.nivelMax}.</small>
                </header>
                {!pool.length && <p className="cr-vacio">Ningún conjuro coincide con el filtro.</p>}
                <div className="cw-conj-rejilla" role="listbox" aria-multiselectable>
                  {pool.map((x) => {
                    const cab = x.conjuro.nivel !== grupo ? (grupo = x.conjuro.nivel) : null;
                    const lleno = x.conjuro.nivel === 0 ? nTrucos >= gc.trucos : !libreConj && nConj >= gc.conjuros;
                    return (
                      <div key={x.id} className="cw-conj-celda">
                        {cab !== null && <h5 className="cw-grupo">{nivelTexto(cab)}</h5>}
                        <CartaConjuro x={x} on={mios.includes(x.id)} visto={mirando === x.id} lleno={lleno} onPulsar={() => alternar(x)} />
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
        <aside className="cw-conj-detalle" aria-live="polite">
          {visto ? (
            <article className="cw-ficha">
              <header>{visto.iconoUrl && <img src={visto.iconoUrl} alt="" />}<div><h4>{visto.nombre}</h4><p className="cw-ficha-sub">{nivelTexto(visto.conjuro.nivel)} · {visto.conjuro.escuela} · {visto.libro ?? visto.fuente}</p></div></header>
              <div className="cw-datos">
                {[visto.coste, visto.alcance, visto.duracionTexto, visto.conjuro.concentracion ? 'Concentración' : '', visto.conjuro.ritual ? 'Ritual' : ''].filter(Boolean).map((t) => <span key={t}>{t}</span>)}
              </div>
              <div className="cw-rasgos">{partirRasgos(visto.descripcion).map((r, i) => <Rasgo key={i} titulo={r.titulo} texto={r.texto} />)}</div>
            </article>
          ) : <p className="cr-texto-sub">Pulsa un conjuro para elegirlo y leer lo que hace.</p>}
        </aside>
      </div>
    </div>
  );
}
