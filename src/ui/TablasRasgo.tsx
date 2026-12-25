// El texto de un rasgo, una dote, una raza o un trasfondo del compendio, con sus tablas pintadas como tablas. Las que
// nombran conjuros los enseñan con su icono y, al pulsarlos, su resumen: las de nivel de las subclases («Fiend Expanded
// Spells») y las que asocian conjuros a una elección (la afinidad del Alma divina, el genio, las lunas de Krynn). Si el
// texto trae tablas y nadie pasa los conjuros, se cargan solos del compendio, primero los de la edición del contexto.

import { createContext, Fragment, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { cargarCompendio } from '../data/compendio';
import type { EntradaConjuro } from '../domain/compendio';
import { conjuroDeTabla, notaDeConjuro, tablasDeConjuros, type TablaConjuros } from '../domain/conjurosSubclase';
import type { Edicion } from '../domain/ediciones';
import { columnasDeConjuros, conjurosDeCelda, tablasDeTexto, type TablaTexto } from '../domain/tablasTexto';
import { Imagen } from './Imagen';

/** La edición de los textos que se pintan dentro: un conjuro que está en las dos se enseña con la suya. */
export const EdicionDelTexto = createContext<Edicion | undefined>(undefined);

/** Los conjuros para reconocerlos en un texto con tablas: los que se pasan o los del compendio, los de la edición delante. */
function useConjuros(dados: EntradaConjuro[] | undefined, edicion: Edicion | undefined, hacenFalta: boolean): EntradaConjuro[] {
  const [todos, setTodos] = useState<EntradaConjuro[]>([]);
  const cargar = hacenFalta && !dados;
  useEffect(() => {
    if (!cargar) return;
    let vivo = true;
    cargarCompendio().then((l) => { if (vivo) setTodos(l.filter((x): x is EntradaConjuro => x.categoria === 'conjuro')); }).catch(() => {});
    return () => { vivo = false; };
  }, [cargar]);
  return useMemo(() => dados ?? [...todos.filter((x) => x.version === edicion), ...todos.filter((x) => x.version !== edicion)], [dados, todos, edicion]);
}

const resumenTexto = (t: string, n: number) => { const s = t.replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n).replace(/\s\S*$/, '')}…` : s; };
const capitalizar = (s: string) => s.replace(/(^|[\s/-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());

/** Un conjuro nombrado en una tabla: su icono, su nombre y una línea (y otra con cómo se usa); al pulsarlo se abre su resumen. */
export function ConjuroMini({ n, conjuros, abierto, onAbrir, uso }: { n: string; conjuros: EntradaConjuro[]; abierto: boolean; onAbrir: () => void; uso?: string }) {
  const x = conjuroDeTabla(conjuros, n);
  return (
    <button type="button" className={`cw-conj-mini ${abierto ? 'on' : ''} ${x ? '' : 'sin'}`} aria-expanded={abierto} onClick={onAbrir}>
      <Imagen src={x?.iconoUrl} alt="" siFalla={<span className="cw-carta-ic" aria-hidden>{n.charAt(0).toUpperCase()}</span>} />
      <span><b>{x?.nombre ?? capitalizar(n)}</b><small>{x ? [notaDeConjuro(n), x.conjuro.escuela, x.coste.split(' · ')[0], x.conjuro.concentracion ? 'Concentración' : ''].filter(Boolean).join(' · ') : 'No está en el compendio'}</small>{uso && <small className="cw-conj-uso">{uso}</small>}</span>
    </button>
  );
}

/** El resumen del conjuro abierto, debajo de su tabla. */
export function DetalleConjuro({ n, conjuros }: { n: string | null; conjuros: EntradaConjuro[] }) {
  const x = n ? conjuroDeTabla(conjuros, n) : undefined;
  return x ? (
    <div className="cw-tabla-detalle" aria-live="polite">
      <b>{x.nombre}</b>
      <small>{[x.conjuro.nivel ? `Nivel ${x.conjuro.nivel}` : 'Truco', x.conjuro.escuela, x.alcance, x.duracionTexto].filter(Boolean).join(' · ')}</small>
      <p>{resumenTexto(x.descripcion, 420)}</p>
    </div>
  ) : null;
}

/** Una tabla de conjuros por nivel: una fila por nivel con los conjuros como fichas con icono; al pulsar uno, su resumen. */
export function TablaConjurosVisual({ t, conjuros, titulo }: { t: TablaConjuros; conjuros: EntradaConjuro[]; titulo?: string }) {
  const [abierto, setAbierto] = useState<string | null>(null);
  // «Spell Slot Level»: las dotes que dan un conjuro por cada nivel de espacio que se tenga
  const porEspacio = /^spell slot$/i.test(t.columna);
  const de = t.ampliada ? 'conjuro' : porEspacio ? 'espacio' : 'clase';
  const cabecera = titulo ?? t.titulo ?? 'Conjuros de la subclase';
  return (
    <section className={`cw-tabla-conj ${t.ampliada ? 'ampliada' : 'siempre'}`} aria-label={cabecera}>
      <header>
        <h6>{cabecera}</h6>
        <span className="cw-tabla-tipo">{t.ampliada ? 'Lista ampliada: se suman a los que puedes elegir' : porEspacio ? 'Siempre preparados al tener espacios de ese nivel' : 'Siempre preparados: no ocupan tu cupo'}</span>
      </header>
      <ol>
        {t.filas.map((f) => (
          <li key={f.nivel}>
            <span className="cw-tabla-nv" title={t.ampliada ? (f.nivel ? `Conjuros de nivel ${f.nivel}` : 'Trucos') : porEspacio ? `Con espacios de nivel ${f.nivel}` : `Al llegar al nivel ${f.nivel} de la clase`}>
              <b>{f.nivel}</b><small>{f.nivel ? de : 'truco'}</small>
            </span>
            <div className="cw-tabla-fila">
              {f.nombres.map((n) => <ConjuroMini key={n} n={n} conjuros={conjuros} abierto={abierto === n} onAbrir={() => setAbierto(abierto === n ? null : n)} />)}
            </div>
          </li>
        ))}
      </ol>
      <DetalleConjuro n={abierto} conjuros={conjuros} />
    </section>
  );
}

/** Cualquier otra tabla del texto, con sus columnas; las celdas que son conjuros, como fichas con icono. */
export function TablaTextoVisual({ t, conjuros, nota }: { t: TablaTexto; conjuros: EntradaConjuro[]; nota?: string }) {
  const [abierto, setAbierto] = useState<string | null>(null);
  const existe = (n: string) => !!conjuroDeTabla(conjuros, n);
  const deConjuros = columnasDeConjuros(t, existe);
  return (
    <section className={`cw-tabla-conj cw-tabla-txt ${deConjuros.length ? 'ampliada' : 'simple'} ${deConjuros.length > 2 ? 'ancha' : ''}`} aria-label={t.titulo ?? t.columnas.join(', ')}>
      {(t.titulo || nota) && <header>{t.titulo && <h6>{t.titulo}</h6>}{nota && <span className="cw-tabla-tipo">{nota}</span>}</header>}
      <div className="cw-tabla-scroll">
        <table>
          <thead><tr>{t.columnas.map((c, i) => <th key={i} scope="col" className={deConjuros.includes(i) ? 'conj' : ''}>{c}</th>)}</tr></thead>
          <tbody>
            {t.filas.map((f, k) => (
              <tr key={k}>
                {t.columnas.map((_, i) => {
                  const c = deConjuros.includes(i) && f[i] ? conjurosDeCelda(f[i], existe) : null;
                  return (
                    <td key={i} className={c ? 'conj' : f[i] === '—' ? 'nada' : ''} data-col={t.columnas[i]}>
                      {c ? (
                        <>
                          {c.antes && <span className="cw-tabla-antes">{c.antes}</span>}
                          <span className="cw-tabla-fila">
                            {c.nombres.map((n) => { const id = `${k}:${i}:${n}`; return <ConjuroMini key={n} n={n} conjuros={conjuros} abierto={abierto === id} onAbrir={() => setAbierto(abierto === id ? null : id)} />; })}
                          </span>
                        </>
                      ) : f[i] ?? ''}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <DetalleConjuro n={abierto && abierto.split(':').slice(2).join(':')} conjuros={conjuros} />
    </section>
  );
}

/** Un texto del compendio en párrafos, con sus tablas en su sitio. */
export function TextoRasgo({ texto, conjuros, edicion }: { texto: string; conjuros?: EntradaConjuro[]; edicion?: Edicion }) {
  const delContexto = useContext(EdicionDelTexto);
  const tablas = useMemo(() => tablasDeTexto(texto), [texto]);
  const lista = useConjuros(conjuros, edicion ?? delContexto, tablas.length > 0);
  const piezas = useMemo(() => {
    const lineas = texto.split('\n');
    const niveles = lista.length ? tablasDeConjuros(texto) : [];
    const r: ReactNode[] = [];
    let i = 0;
    const parrafos = (hasta: number) => lineas.slice(i, hasta).forEach((l, k) => { if (l.trim()) r.push(<p key={`p${i + k}`}>{l}</p>); });
    for (const t of tablas) {
      parrafos(t.desde);
      const deNivel = niveles.find((x) => x.hasta === t.hasta);
      r.push(
        <Fragment key={`t${t.desde}`}>
          {t.antes && <p>{t.antes}</p>}
          {deNivel && !deNivel.columnas
            ? <TablaConjurosVisual t={deNivel} conjuros={lista} />
            : <TablaTextoVisual t={t} conjuros={lista} nota={deNivel && (deNivel.ampliada ? 'Lista ampliada: la primera columna y la de tu elección se suman a los que puedes elegir' : 'Los tienes todos: no ocupan tu cupo')} />}
        </Fragment>,
      );
      i = t.hasta + 1;
    }
    parrafos(lineas.length);
    return r;
  }, [texto, tablas, lista]);
  return <>{piezas}</>;
}
