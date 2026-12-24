// Los conjuros que da una raza o una dote, dentro del creador y de la subida de nivel: los fijos se ven como cartas
// con su icono (y desde qué nivel llegan), la lista y la característica se eligen con botones, y cada hueco a elegir
// abre una ventana con la tabla de los posibles (VentanaConjuros.tsx). Lo elegido va en la `Eleccion` de la raza o dote.

import { useMemo, useState } from 'react';
import { NOMBRE_CAR } from '../../domain/catalogo';
import { listasUsadas, type Eleccion, type EntradaCompendio, type EntradaConjuro } from '../../domain/compendio';
import { candidatos, caracteristicaDe, carsAElegir, listaDe, nombreLista, textoHueco, textoUso, type ConConjuros, type ConjuroOtorgado, type EleccionConjuros } from '../../domain/conjurosOtorgados';
import { conjuroPorNombre } from '../../domain/conjurosSubclase';
import type { Catalogo } from '../../domain/progresion';
import type { Personaje } from '../../domain/tipos';
import { emblemaDe } from '../clases';
import { UI } from '../iconos';
import { Icono } from '../piezas';
import { IconoRasgo } from '../glifos';
import { Selector } from './Selector';
import { IconoConjuro, VentanaConjuros, type MarcaConjuro } from './VentanaConjuros';

const nivelTxt = (n: number) => (n === 0 ? 'Truco' : `Nivel ${n}`);
const resumen = (t: string, n = 180) => { const s = t.replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n).replace(/\s\S*$/, '')}…` : s; };

/** El emblema de la clase de esa lista («Cleric Spells»), si es de una. */
function IconoLista({ l }: { l?: string }) {
  const [fallo, setFallo] = useState(false);
  const url = /^\w+ Spells$/.test(l ?? '') ? emblemaDe(l!.split(' ')[0]) : null;
  return url && !fallo ? <img src={url} alt="" onError={() => setFallo(true)} /> : null;
}

/** Una carta pequeña de conjuro: icono, nombre y una línea. */
function CartaConjuro({ s, sub, apagada, onQuitar }: { s: EntradaConjuro; sub: string; apagada?: boolean; onQuitar?: () => void }) {
  return (
    <li className={`cw-ot-conj ${apagada ? 'apagada' : ''}`} title={resumen(s.descripcion, 400)}>
      <IconoConjuro s={s} />
      <span className="cw-carta-txt"><b>{s.nombre}</b><small>{sub}</small></span>
      {onQuitar && <button type="button" className="ibtn" aria-label={`Quitar ${s.nombre}`} onClick={onQuitar}><Icono d={UI.cruz} size={14} /></button>}
    </li>
  );
}

/**
 * Los conjuros que da una raza o una dote y lo que piden elegir. `nivelPj` decide qué fijos llegan ya y qué huecos se
 * eligen ahora; `listaFija` es la lista que ya decide otra cosa (el trasfondo de 2024 fija la del Iniciado en la magia).
 */
export function ConjurosDeEntrada({ x, cat, valor, onCambio, nivelPj, listaFija, enLinea, soloElegir, marca: marcaDada, antes }: {
  x: ConConjuros; cat: Pick<Catalogo, 'conjuros'>; valor?: Eleccion; onCambio: (v: Eleccion) => void; nivelPj: number; listaFija?: number;
  /** Los conjuros a la vista en vez de tras un botón: la subida de nivel, que dedica un paso a cada cosa. */
  enLinea?: boolean;
  /** Solo lo que se decide: los fijos ya se ven en otro sitio (la tabla de conjuros de la raza). */
  soloElegir?: boolean;
  /** Lo que se avisa de cada conjuro (ya lo tiene, no está en su libro). Los que tienen algo a favor salen primero. */
  marca?: (s: EntradaConjuro) => MarcaConjuro;
  /** Quien la coge: se avisa de los conjuros que ya tiene por otro lado y no deja repetir la lista de una dote que se coge dos veces. */
  antes?: Personaje;
}) {
  const [abierto, setAbierto] = useState<number | null>(null);
  const el: EleccionConjuros = { ...valor?.conjuros, ...(listaFija != null ? { lista: listaFija } : {}) };
  const l = listaDe(x, el);
  const suyos = new Set((antes?.habilidades ?? []).filter((h) => h.conjuro && h.origen !== x.id).flatMap((h) => [h.compendioId, h.nombre]));
  const marca = marcaDada ?? ((s: EntradaConjuro): MarcaConjuro => (suyos.has(s.id) || suyos.has(s.nombre) ? { aviso: 'Ya lo tiene por otro lado' } : {}));
  const usadas = 'categoria' in x ? listasUsadas(x as EntradaCompendio, antes) : [];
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
            <button key={i} type="button" aria-pressed={el.lista === i} disabled={el.lista !== i && !!y.lista && usadas.includes(y.lista)} title={el.lista !== i && y.lista && usadas.includes(y.lista) ? 'Ya eligió esta lista al coger la dote antes' : undefined} className={`cw-ot-op ${el.lista === i ? 'on' : ''}`} onClick={() => poner({ lista: i, ...(el.car ? { car: el.car } : {}) })}>
              <IconoLista l={y.lista} />{nombreLista(y.lista ?? `Lista ${i + 1}`)}
            </button>
          ))}
        </div>
      )}
      {!l && <p className="cw-falta-eleccion">Elige primero de qué lista son sus conjuros.</p>}
      {l && (
        <>
          {cars.length > 0 && (
            <div className="cw-ot-car">
              <span className={car ? '' : 'falta'}>{car ? 'Los lanza con' : 'Elige con qué los lanza'}</span>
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
                        id: s.id, nombre: s.nombre, icono: s.iconoUrl ? <IconoConjuro s={s} /> : <IconoRasgo h={{ nombre: s.nombre, tipo: 'conjuro' }} />, sub: s.conjuro.escuela, grupo: nivelTxt(s.conjuro.nivel),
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
                      titulo={`Elige ${textoHueco(f)}`} origen={x.nombre} nota={`${uso.charAt(0).toLocaleUpperCase('es')}${uso.slice(1)}${car ? `. Se lanza con ${NOMBRE_CAR[car]}` : ''}`} marca={marca} opciones={opciones} elegidos={ids} max={f.cuantos}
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
