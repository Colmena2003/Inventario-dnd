// La tabla de los conjuros que da una raza, en su descripción del creador: una fila por nivel de personaje, como la de
// las subclases, con cuántas veces se lanza cada uno y con qué característica. Se ve también antes de elegir la raza.

import { Fragment, useState } from 'react';
import { NOMBRE_CAR } from '../../domain/catalogo';
import type { Eleccion, EntradaConjuro } from '../../domain/compendio';
import { candidatos, caracteristicaDe, carsAElegir, listaDe, tablaOtorgados, textoHueco, textoUso, type ConConjuros, type ConjuroDeFila } from '../../domain/conjurosOtorgados';
import { UI } from '../iconos';
import { Icono } from '../piezas';
import { ConjuroMini, DetalleConjuro } from '../TablasRasgo';

const enLista = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} o ${l[l.length - 1]}` : l[0]);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function TablaConjurosRaza({ x, conjuros, titulo, valor }: { x: ConConjuros; conjuros: EntradaConjuro[]; titulo: string; valor?: Eleccion }) {
  // Lo abierto: un conjuro (`c:nivel:nombre`) o los posibles de un hueco (`h:nivel:índice`) y, dentro, el que se lee
  const [abierto, setAbierto] = useState<string | null>(null);
  const [leido, setLeido] = useState<string | null>(null);
  const { filas, alternativas } = tablaOtorgados(x, valor?.conjuros);
  if (!filas.length) return null;
  const abrir = (k: string) => { setAbierto(abierto === k ? null : k); setLeido(null); };
  const lista = listaDe(x, valor?.conjuros) ?? x.conjuros?.[0];
  const car = caracteristicaDe(lista, valor);
  const cars = carsAElegir(lista);
  const conQue = car ? `Lanzas con ${NOMBRE_CAR[car]}` : cars.length ? `Lanzas con ${enLista(cars.map((c) => NOMBRE_CAR[c]))}, a tu elección` : '';
  const uso = (c: ConjuroDeFila) => cap(textoUso(c));

  return (
    <section className="cw-tabla-conj cw-tabla-raza siempre" aria-label={titulo}>
      <header>
        <h6>{titulo}</h6>
        <span className="cw-tabla-tipo">{[alternativas ? 'Eliges uno de estos' : '', conQue].filter(Boolean).join(' · ')}</span>
      </header>
      <ol>
        {filas.map((f) => {
          const hueco = f.conjuros.find((c) => abierto === `h:${f.nivel}:${c.hueco}`)?.elige;
          const deFila = `c:${f.nivel}:`;
          const leyendo = abierto?.startsWith(deFila) ? abierto.slice(deFila.length) : hueco ? leido : null;
          return (
            <Fragment key={f.nivel}>
              <li>
                <span className="cw-tabla-nv" title={`Al llegar al nivel ${f.nivel} de personaje`}><b>{f.nivel}</b><small>nivel</small></span>
                <div className="cw-tabla-fila">
                  {f.conjuros.map((c, i) => {
                    const elegidos = c.hueco ? (valor?.conjuros?.elegidos?.[c.hueco] ?? []).map((id) => conjuros.find((s) => s.id === id)?.nombre).filter((n): n is string => !!n) : [];
                    const nombres = c.nombre ? [c.nombre] : elegidos;
                    if (nombres.length) return nombres.map((n) => <ConjuroMini key={`${i}:${n}`} n={n} conjuros={conjuros} uso={uso(c)} abierto={abierto === `c:${f.nivel}:${n}`} onAbrir={() => abrir(`c:${f.nivel}:${n}`)} />);
                    const k = `h:${f.nivel}:${c.hueco}`;
                    return (
                      <button key={i} type="button" className={`cw-conj-mini ${abierto === k ? 'on' : ''}`} aria-expanded={abierto === k} onClick={() => abrir(k)}>
                        <span className="cw-carta-ic" aria-hidden><Icono d={UI.estrella} size={18} /></span>
                        <span><b>{textoHueco(c.elige!)}</b><small>{abierto === k ? 'Ocultar' : 'Ver'} los {candidatos(conjuros, c.elige!).length} posibles</small><small className="cw-conj-uso">{uso(c)}</small></span>
                      </button>
                    );
                  })}
                </div>
              </li>
              {hueco && (
                <li className="cw-tabla-abierto">
                  <div className="cw-tabla-fila cw-tabla-cands">
                    {candidatos(conjuros, hueco).map((s) => <ConjuroMini key={s.id} n={s.nombre} conjuros={conjuros} abierto={leido === s.nombre} onAbrir={() => setLeido(leido === s.nombre ? null : s.nombre)} />)}
                  </div>
                </li>
              )}
              {leyendo && <li className="cw-tabla-abierto"><DetalleConjuro n={leyendo} conjuros={conjuros} /></li>}
            </Fragment>
          );
        })}
      </ol>
    </section>
  );
}
