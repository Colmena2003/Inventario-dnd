// Elegir entre opciones con icono, como en un videojuego: arriba, las ranuras que hay que llenar; en medio, la rejilla de
// iconos con sus filtros; y a un lado, lo que hace la que se mira. Lo usan la subida de nivel y el creador para las
// invocaciones, la metamagia, las maniobras, las dotes, los conjuros, las habilidades y todo lo que se elige.

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { sinAcentos as normal } from '../../domain/texto';
import { UI } from '../iconos';
import { Icono } from '../piezas';
import { TextoRasgo } from '../TablasRasgo';

export interface Pieza {
  id: string;
  nombre: string;
  icono: ReactNode;
  /** Una línea debajo del nombre: «Nivel 5 · Pact of the Blade». */
  sub?: string;
  /** El filtro en el que sale («Trucos», «Nivel 2»). */
  grupo?: string;
  /** Por qué no se puede elegir: se ve y se lee, pero no se marca. */
  bloqueado?: string | null;
  /** Algo que conviene saber y no impide elegirla (una dote que pide CAR 13). */
  aviso?: string | null;
  /** Viene de fuera de la lista de su clase (la del patrón, los Secretos mágicos). */
  extra?: string;
  etiquetas?: string[];
  texto?: string;
  color?: string;
}

interface Props {
  piezas: Pieza[];
  elegidos: string[];
  /** Cuántas; null, las que quiera. */
  max: number | null;
  onCambio: (ids: string[]) => void;
  /** Qué se elige, para la cuenta: «invocación», «invocaciones». */
  cosa: [uno: string, varios: string];
  /** Lo que se añade al detalle (la ficha de una subclase); si devuelve algo, sustituye al texto. */
  detalle?: (id: string) => ReactNode;
  /** Cartas grandes, para elegir una entre pocas (la subclase). */
  grande?: boolean;
  /** Sin panel de detalle ni textos: habilidades y pericias. */
  simple?: boolean;
  /** Con sus filtros y su buscador, pero sin panel de detalle: herramientas y armas, que no tienen texto. */
  sinDetalle?: boolean;
  /** Enseña primero solo las que se pueden coger. */
  soloLibres?: boolean;
  /** Lo que piden a su vez las elegidas (los puntos de un don, el truco de una invocación): encima de la lista, que debajo no se ve. */
  pide?: ReactNode;
}

export function Selector({ piezas, elegidos, max, onCambio, cosa, detalle, grande, simple, sinDetalle, soloLibres = false, pide }: Props) {
  const [texto, setTexto] = useState('');
  const [grupo, setGrupo] = useState<string | null>(null);
  const [libres, setLibres] = useState(soloLibres);
  const [mirando, setMirando] = useState<string | null>(null);
  const [encima, setEncima] = useState<string | null>(null);
  const [lleno, setLleno] = useState(false);
  const grupos = useMemo(() => [...new Set(piezas.map((x) => x.grupo).filter((x): x is string => !!x))], [piezas]);
  const bloqueadas = piezas.some((x) => x.bloqueado || x.aviso);
  const q = normal(texto.trim());
  const visibles = piezas.filter((x) => (!grupo || x.grupo === grupo) && (!libres || (!x.bloqueado && !x.aviso) || elegidos.includes(x.id)) && (!q || normal(`${x.nombre} ${x.sub ?? ''} ${x.etiquetas?.join(' ') ?? ''}`).includes(q)));
  const visto = piezas.find((x) => x.id === (encima ?? mirando)) ?? piezas.find((x) => x.id === elegidos.at(-1)) ?? (simple || sinDetalle ? undefined : visibles.find((x) => !x.bloqueado) ?? visibles[0]);
  const faltan = max == null ? 0 : max - elegidos.length;

  // Al elegir una que pide algo, se lleva la vista hasta ahí: suele haberse pulsado con la lista ya bajada
  const caja = useRef<HTMLDivElement>(null), recien = useRef(false);
  useEffect(() => {
    if (recien.current && caja.current?.childElementCount) caja.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    recien.current = false;
  }, [elegidos]);

  const alternar = (x: Pieza) => {
    recien.current = !elegidos.includes(x.id);
    setMirando(x.id);
    setEncima(null); // si al elegirla se mueve la lista, no se enseña la que queda bajo el ratón
    setLleno(false);
    if (elegidos.includes(x.id)) onCambio(elegidos.filter((id) => id !== x.id));
    else if (x.bloqueado) return;
    else if (max === 1) onCambio([x.id]);
    else if (max == null || elegidos.length < max) onCambio([...elegidos, x.id]);
    else setLleno(true);
  };
  const ranuras = max == null ? elegidos.length : max;

  return (
    <div className={`se ${grande ? 'grande' : ''} ${simple || sinDetalle ? 'simple' : ''}`}>
      {!(max === 1 && (grande || piezas.length <= 6)) && (
        <div className={`se-ranuras ${lleno ? 'lleno' : ''}`} onAnimationEnd={() => setLleno(false)}>
          <span className={`se-cuenta ${faltan === 0 ? 'ok' : ''}`} role="status">
            {max == null ? (elegidos.length ? `${elegidos.length} ${elegidos.length === 1 ? cosa[0] : cosa[1]}` : `Añade los que quieras`)
              : faltan > 0 ? <>Elige <b>{faltan}</b> {faltan === 1 ? cosa[0] : cosa[1]}</> : lleno ? `Ya has elegido ${max}: quita algo para cambiarlo` : 'Elegido'}
          </span>
          {ranuras <= 14 && (
            <ol>
              {Array.from({ length: ranuras }, (_, i) => {
                const x = piezas.find((y) => y.id === elegidos[i]);
                return (
                  <li key={x?.id ?? `v${i}`} className={x ? 'on' : ''}>
                    {x ? <button type="button" title={`Quitar ${x.nombre}`} aria-label={`Quitar ${x.nombre}`} onClick={() => alternar(x)}><span className="se-ic">{x.icono}</span><b>{x.nombre}</b><Icono d={UI.cruz} size={12} /></button> : <span className="se-hueco" aria-hidden />}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
      {pide && <div className="se-pide" ref={caja}>{pide}</div>}
      {(piezas.length > 12 || grupos.length > 1) && !grande && !simple && (
        <div className="se-filtros">
          {piezas.length > 12 && (
            <label className="se-buscar"><Icono d={UI.lupa} size={16} /><input type="search" value={texto} placeholder={`Buscar entre ${piezas.length}`} aria-label="Buscar" onChange={(e) => setTexto(e.target.value)} /></label>
          )}
          {grupos.length > 1 && (
            <div className="se-grupos" role="group" aria-label="Filtrar">
              {[null, ...grupos].map((x) => <button key={x ?? 'todo'} type="button" aria-pressed={grupo === x} className={grupo === x ? 'on' : ''} onClick={() => setGrupo(x)}>{x ?? 'Todo'}</button>)}
            </div>
          )}
          {bloqueadas && <button type="button" className={`se-libres ${libres ? 'on' : ''}`} aria-pressed={libres} onClick={() => setLibres(!libres)}>Solo lo que puedes elegir</button>}
        </div>
      )}
      <div className="se-cuerpo">
        <div className="se-rejilla" role="listbox" aria-multiselectable={max !== 1} aria-label={cosa[1]} onPointerLeave={() => setEncima(null)}>
          {!visibles.length && <p className="se-vacio">Nada con esos filtros.</p>}
          {visibles.map((x) => {
            const on = elegidos.includes(x.id);
            return (
              <button
                key={x.id} type="button" role="option" aria-selected={on} aria-disabled={!!x.bloqueado && !on} title={x.bloqueado ?? x.aviso ?? undefined}
                className={`se-pieza ${on ? 'on' : ''} ${x.bloqueado && !on ? 'bloq' : ''} ${x.aviso && !on ? 'avisa' : ''} ${visto?.id === x.id ? 'visto' : ''}`}
                style={x.color ? { '--se-color': x.color } as CSSProperties : undefined}
                onClick={() => alternar(x)} onFocus={() => setMirando(x.id)} onPointerMove={(e) => { if (e.pointerType === 'mouse' && encima !== x.id && (e.movementX || e.movementY)) setEncima(x.id); }}
              >
                <span className="se-ic">{x.icono}</span>
                <span className="se-txt"><b>{x.nombre}</b>{(x.sub || x.bloqueado || x.aviso) && <small>{(!on && (x.bloqueado || x.aviso)) || x.sub}</small>}</span>
                {x.extra && <i className="se-extra" title={x.extra} />}
                {on && <span className="se-sello" aria-hidden><Icono d={UI.check} size={12} /></span>}
              </button>
            );
          })}
        </div>
        {!simple && !sinDetalle && (
          <aside className="se-detalle" aria-live="polite">
            {visto ? (
              <article key={visto.id}>
                <header>
                  <span className="se-ic">{visto.icono}</span>
                  <div><h4>{visto.nombre}</h4>{visto.sub && <p>{visto.sub}</p>}</div>
                </header>
                {(visto.etiquetas?.length || visto.extra) && <div className="se-etiquetas">{visto.extra && <i className="extra">{visto.extra}</i>}{visto.etiquetas?.map((t) => <i key={t}>{t}</i>)}</div>}
                {(visto.bloqueado || visto.aviso) && !elegidos.includes(visto.id) && <p className="se-motivo">{visto.bloqueado ?? `${visto.aviso}. Lo decide la mesa.`}</p>}
                {detalle?.(visto.id) ?? <TextoRasgo texto={visto.texto ?? ''} />}
              </article>
            ) : <p className="se-vacio">Pasa por encima de una para leer lo que hace.</p>}
          </aside>
        )}
      </div>
    </div>
  );
}
