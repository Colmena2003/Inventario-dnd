// Los conjuros que da una raza o una dote, dentro del creador y de la subida de nivel: los fijos se ven como cartas
// con su icono (y desde qué nivel llegan), la lista y la característica se eligen con botones, y cada hueco a elegir
// abre una ventanita con los conjuros posibles en cartas con icono. Lo elegido va en la `Eleccion` de la raza o dote.

import { useMemo, useState } from 'react';
import { NOMBRE_CAR } from '../../domain/catalogo';
import type { Eleccion, EntradaConjuro } from '../../domain/compendio';
import { candidatos, caracteristicaDe, carsAElegir, listaDe, nombreLista, textoHueco, textoUso, type ConConjuros, type ConjuroOtorgado, type EleccionConjuros } from '../../domain/conjurosOtorgados';
import { conjuroPorNombre } from '../../domain/conjurosSubclase';
import type { Catalogo } from '../../domain/progresion';
import { Capa } from '../Capa';
import { useEscape } from '../Dialogos';
import { UI } from '../iconos';
import { TextoRasgo } from '../TablasRasgo';
import { Esquinas, Icono } from '../piezas';
import { IconoRasgo } from '../glifos';
import { Selector, type Pieza } from './Selector';
import { sinAcentos as normal } from '../../domain/texto';

const nivelTxt = (n: number) => (n === 0 ? 'Truco' : `Nivel ${n}`);
const resumen = (t: string, n = 180) => { const s = t.replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n).replace(/\s\S*$/, '')}…` : s; };

/** Una carta pequeña de conjuro: icono, nombre y una línea. */
function CartaConjuro({ s, sub, apagada, onQuitar }: { s: EntradaConjuro; sub: string; apagada?: boolean; onQuitar?: () => void }) {
  return (
    <li className={`cw-ot-conj ${apagada ? 'apagada' : ''}`} title={resumen(s.descripcion, 400)}>
      {s.iconoUrl ? <img src={s.iconoUrl} alt="" /> : <span className="cw-carta-ic" aria-hidden>{s.nombre.charAt(0)}</span>}
      <span className="cw-carta-txt"><b>{s.nombre}</b><small>{sub}</small></span>
      {onQuitar && <button type="button" className="ibtn" aria-label={`Quitar ${s.nombre}`} onClick={onQuitar}><Icono d={UI.cruz} size={14} /></button>}
    </li>
  );
}

/** La ventana para elegir los conjuros de un hueco: cartas con icono, buscador y cuántos faltan. */
export function VentanaConjuros({ titulo, origen, opciones, elegidos, max, onCambio, onCerrar }: {
  titulo: string; origen: string; opciones: EntradaConjuro[]; elegidos: string[]; max: number; onCambio: (ids: string[]) => void; onCerrar: () => void;
}) {
  const [texto, setTexto] = useState('');
  const [mirando, setMirando] = useState<string | null>(elegidos[0] ?? null);
  useEscape(onCerrar);
  const q = normal(texto.trim());
  const visibles = q ? opciones.filter((x) => normal(`${x.nombre} ${x.conjuro.escuela ?? ''}`).includes(q)) : opciones;
  const visto = opciones.find((x) => x.id === mirando);
  const alternar = (id: string) => {
    setMirando(id);
    if (elegidos.includes(id)) onCambio(elegidos.filter((x) => x !== id));
    else if (max === 1) onCambio([id]);
    else if (elegidos.length < max) onCambio([...elegidos, id]);
  };
  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="cw-otv-t" className="panel dialogo co cw-otv">
        <Esquinas />
        <header className="co-cab">
          <div>
            <span className="cp-eyebrow">{origen}</span>
            <h2 id="cw-otv-t">{titulo}</h2>
          </div>
          <div className="co-sel">
            <span className={`co-sel-cuenta ${elegidos.length === max ? 'ok' : ''}`}>Elegidos <b>{elegidos.length} / {max}</b></span>
            <button type="button" className="cv-elige" onClick={onCerrar}>Listo</button>
          </div>
        </header>
        <div className="co-barra">
          <label className="comp-buscar">
            <span className="sr-only">Buscar conjuro</span>
            <Icono d={UI.lupa} size={18} />
            <input type="search" placeholder={`Buscar entre ${opciones.length}…`} value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus />
          </label>
          <span className="co-cuenta">{visibles.length} de {opciones.length}</span>
        </div>
        <div className="cw-otv-cuerpo">
          <div className="cw-otv-rejilla" role="listbox" aria-multiselectable={max > 1}>
            {!visibles.length && <p className="cr-vacio">Ningún conjuro cumple lo que pide.</p>}
            {visibles.map((x) => {
              const on = elegidos.includes(x.id);
              const lleno = !on && max > 1 && elegidos.length >= max;
              return (
                <button key={x.id} type="button" role="option" aria-selected={on} className={`cw-otv-carta ${on ? 'on' : ''} ${mirando === x.id ? 'visto' : ''}`} disabled={lleno} onClick={() => alternar(x.id)}>
                  {x.iconoUrl ? <img src={x.iconoUrl} alt="" /> : <span className="cw-carta-ic" aria-hidden>{x.nombre.charAt(0)}</span>}
                  <b>{x.nombre}</b>
                  <small>{nivelTxt(x.conjuro.nivel)} · {x.conjuro.escuela ?? '—'}</small>
                  {on && <span className="cw-carta-sello" aria-hidden>✓</span>}
                </button>
              );
            })}
          </div>
          <aside className="cw-otv-detalle" aria-live="polite">
            {visto ? (
              <>
                <header>
                  {visto.iconoUrl && <img src={visto.iconoUrl} alt="" />}
                  <div><h3>{visto.nombre}</h3><small>{nivelTxt(visto.conjuro.nivel)} · {visto.conjuro.escuela ?? '—'}{visto.alcance ? ` · ${visto.alcance}` : ''}</small></div>
                </header>
                <TextoRasgo texto={visto.descripcion} />
              </>
            ) : <p className="cr-texto-sub">Pulsa un conjuro para elegirlo y leerlo.</p>}
          </aside>
        </div>
      </section>
    </Capa>
  );
}

/**
 * Los conjuros que da una raza o una dote y lo que piden elegir. `nivelPj` decide qué fijos llegan ya y qué huecos se
 * eligen ahora; `listaFija` es la lista que ya decide otra cosa (el trasfondo de 2024 fija la del Iniciado en la magia).
 */
export function ConjurosDeEntrada({ x, cat, valor, onCambio, nivelPj, listaFija, enLinea, soloElegir, marca }: {
  x: ConConjuros; cat: Pick<Catalogo, 'conjuros'>; valor?: Eleccion; onCambio: (v: Eleccion) => void; nivelPj: number; listaFija?: number;
  /** Los conjuros a la vista en vez de tras un botón: la subida de nivel, que dedica un paso a cada cosa. */
  enLinea?: boolean;
  /** Solo lo que se decide: los fijos ya se ven en otro sitio (la tabla de conjuros de la raza). */
  soloElegir?: boolean;
  /** Lo que se avisa de cada conjuro (ya lo tiene, no está en su libro). Los que tienen algo a favor salen primero. */
  marca?: (s: EntradaConjuro) => Pick<Pieza, 'bloqueado' | 'aviso' | 'extra'>;
}) {
  const [abierto, setAbierto] = useState<number | null>(null);
  const el: EleccionConjuros = { ...valor?.conjuros, ...(listaFija != null ? { lista: listaFija } : {}) };
  const l = listaDe(x, el);
  const poner = (c: EleccionConjuros) => onCambio({ ...valor, conjuros: c });
  const ficha = (c: ConjuroOtorgado) => (c.nombre ? conjuroPorNombre(cat.conjuros, c.nombre) : undefined);
  // Lo elegido en los otros huecos no se puede repetir
  const usados = useMemo(() => new Set(Object.values(el.elegidos ?? {}).flat()), [el.elegidos]);
  if (!x.conjuros?.length) return null;
  const varias = x.conjuros.length > 1 && listaFija == null;
  const cars = carsAElegir(l);
  const car = caracteristicaDe(l, { ...valor, conjuros: el });
  if (soloElegir && !varias && !cars.length && !l?.conjuros.some((c) => c.elige)) return null;

  return (
    <div className="cw-otorgados">
      {!enLinea && <h5>Conjuros de {x.nombre}</h5>}
      {varias && (
        <div className="cw-ot-opciones" role="group" aria-label="Lista de conjuros">
          {x.conjuros.map((y, i) => (
            <button key={i} type="button" aria-pressed={el.lista === i} className={`cw-ot-op ${el.lista === i ? 'on' : ''}`} onClick={() => poner({ lista: i, ...(el.car ? { car: el.car } : {}) })}>
              {nombreLista(y.lista ?? `Lista ${i + 1}`)}
            </button>
          ))}
        </div>
      )}
      {!l && <p className="cw-falta-eleccion">Elige primero de qué lista son sus conjuros.</p>}
      {l && (
        <>
          {cars.length > 0 && (
            <div className="cw-ot-car">
              <span>Lanza con</span>
              <div className="cw-ot-opciones" role="group" aria-label="Característica para lanzar">
                {cars.map((c) => <button key={c} type="button" aria-pressed={car === c} className={`cw-ot-op ${car === c ? 'on' : ''}`} onClick={() => poner({ ...el, car: c })}>{NOMBRE_CAR[c]}</button>)}
              </div>
            </div>
          )}
          {cars.length === 0 && car && <p className="cw-ot-nota">Lanza estos conjuros con {NOMBRE_CAR[car]}.</p>}
          {l.car === 'heredada' && !car && <p className="cw-ot-nota">Los lanza con la característica que sube esta dote.</p>}
          <ul className="cw-ot-lista">
            {l.conjuros.map((c, i) => {
              const tarde = c.desde > nivelPj;
              const uso = `${textoUso(c)}${c.desde > 1 ? ` · desde nivel ${c.desde}` : ''}`;
              if (c.nombre) {
                if (soloElegir) return null;
                const s = ficha(c);
                return s ? <CartaConjuro key={i} s={s} sub={uso} apagada={tarde} /> : <li key={i} className="cw-ot-conj apagada"><span className="cw-carta-txt"><b>{c.nombre}</b><small>{uso}</small></span></li>;
              }
              const f = c.elige!;
              const ids = el.elegidos?.[String(i)] ?? [];
              const opciones = candidatos(cat.conjuros, f).filter((s) => ids.includes(s.id) || !usados.has(s.id));
              const elegidas = ids.map((id) => cat.conjuros.find((s) => s.id === id)).filter((s): s is EntradaConjuro => !!s);
              const quitar = (id: string) => poner({ ...el, elegidos: { ...el.elegidos, [i]: ids.filter((y) => y !== id) } });
              if (enLinea && !tarde) {
                return (
                  <li key={i} className="cw-ot-hueco enlinea">
                    <h6>{textoHueco(f)}<small>{uso}</small></h6>
                    <Selector
                      max={f.cuantos} cosa={['conjuro', 'conjuros']} elegidos={ids} onCambio={(nuevos) => poner({ ...el, elegidos: { ...el.elegidos, [i]: nuevos } })}
                      piezas={opciones.map((s) => ({ s, m: marca?.(s) ?? {} })).sort((a, b) => Number(!!b.m.extra) - Number(!!a.m.extra) || a.s.conjuro.nivel - b.s.conjuro.nivel).map(({ s, m }) => ({
                        id: s.id, nombre: s.nombre, icono: s.iconoUrl ? <img src={s.iconoUrl} alt="" /> : <IconoRasgo h={{ nombre: s.nombre, tipo: 'conjuro' }} />, sub: s.conjuro.escuela, grupo: nivelTxt(s.conjuro.nivel),
                        texto: s.descripcion, etiquetas: [nivelTxt(s.conjuro.nivel), s.coste.split(' · ')[0], s.alcance, s.duracionTexto].filter((t): t is string => !!t), ...m,
                      }))}
                    />
                  </li>
                );
              }
              return (
                <li key={i} className={`cw-ot-hueco ${tarde ? 'apagada' : ''}`}>
                  <div className="cw-eleccion-acc">
                    <button type="button" className="cv-elige" disabled={tarde} onClick={() => setAbierto(i)}>
                      <Icono d={UI.estrella} size={16} />
                      {ids.length ? 'Cambiar' : 'Elegir'}: {textoHueco(f)}
                    </button>
                    <span className={`cr-cuenta ${ids.length === f.cuantos ? 'ok' : ''}`}>{tarde ? `Nivel ${c.desde}` : `${ids.length} / ${f.cuantos}`}</span>
                  </div>
                  <small className="cw-ot-uso">{uso}</small>
                  {elegidas.length > 0 && <ul className="cw-ot-lista">{elegidas.map((s) => <CartaConjuro key={s.id} s={s} sub={textoUso(c)} onQuitar={() => quitar(s.id)} />)}</ul>}
                  {abierto === i && (
                    <VentanaConjuros
                      titulo={`Elige ${textoHueco(f)}`} origen={x.nombre} opciones={opciones} elegidos={ids} max={f.cuantos}
                      onCambio={(nuevos) => poner({ ...el, elegidos: { ...el.elegidos, [i]: nuevos } })} onCerrar={() => setAbierto(null)}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
