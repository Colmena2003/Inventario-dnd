// Piezas comunes del creador de personajes y de la subida de nivel: una lista del compendio con buscador y su texto,
// el reparto de puntos de característica, las habilidades a elegir y lo que se decide en un nivel de clase.

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { cargarCompendio } from '../../data/compendio';
import { ABREV_CAR, NOMBRE_CAR, NOMBRE_HAB } from '../../domain/catalogo';
import type { Eleccion, EleccionCaracteristica, EntradaConjuro, EntradaDote, EntradaOpcion, EntradaRaza, EntradaTrasfondo } from '../../domain/compendio';
import { edicionDe } from '../../domain/ediciones';
import { catalogoDe, esDeDotes, fichaDeOpcion, type Catalogo, type DecisionesNivel, type Ganancia, type GananciaConjuros, type OpcionElegida } from '../../domain/progresion';
import type { Caracteristica, Habilidad } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';

/** El compendio de la edición de la party, que se carga aparte al abrir el creador. */
export function useCatalogo(): Catalogo | null {
  const { estado } = useCofre();
  const edicion = edicionDe(estado);
  const [cat, setCat] = useState<Catalogo | null>(null);
  useEffect(() => {
    let vivo = true;
    cargarCompendio().then((l) => { if (vivo) setCat(catalogoDe(l, edicion)); }).catch(() => {});
    return () => { vivo = false; };
  }, [edicion]);
  return cat;
}

const normal = (s: string) => s.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');

export interface ItemLista {
  id: string;
  nombre: string;
  /** Una línea debajo del nombre: «Nivel 1 · Evocación», «PHB». */
  sub?: string;
  icono?: string;
  /** El texto que se lee al elegirlo. */
  texto?: string;
  /** Por qué no se puede elegir (se ve, pero no se marca). */
  bloqueado?: string;
  /** Para agrupar la lista («Elf», «Nivel 1»). */
  grupo?: string;
}

/**
 * Lista elegible con buscador y, a la derecha, el texto de lo último que se ha mirado. Con `max` 1 elegir otro
 * sustituye al anterior; con más, se marcan hasta llegar al máximo.
 */
export function Lista({ items, elegidos, max, onCambio, vacio = 'No hay nada que elegir' }: {
  items: ItemLista[]; elegidos: string[]; max: number; onCambio: (ids: string[]) => void; vacio?: string;
}) {
  const [texto, setTexto] = useState('');
  const [mirando, setMirando] = useState<string | null>(elegidos[0] ?? null);
  const q = normal(texto.trim());
  const visibles = useMemo(() => (q ? items.filter((x) => normal(`${x.nombre} ${x.sub ?? ''} ${x.grupo ?? ''}`).includes(q)) : items), [items, q]);
  const visto = items.find((x) => x.id === mirando);
  const pulsar = (x: ItemLista) => {
    setMirando(x.id);
    if (x.bloqueado && !elegidos.includes(x.id)) return;
    if (elegidos.includes(x.id)) onCambio(elegidos.filter((id) => id !== x.id));
    else if (max === 1) onCambio([x.id]);
    else if (elegidos.length < max) onCambio([...elegidos, x.id]);
  };
  let grupo: string | undefined;
  return (
    <div className="cr-lista">
      <div className="cr-lista-col">
        <div className="cr-buscar">
          <input value={texto} placeholder="Buscar…" aria-label="Buscar" onChange={(e) => setTexto(e.target.value)} />
          {max > 1 && <span className={`cr-cuenta ${elegidos.length === max ? 'ok' : ''}`}>{elegidos.length} / {max}</span>}
        </div>
        <ul role="listbox" aria-multiselectable={max > 1}>
          {!visibles.length && <li className="cr-vacio">{vacio}</li>}
          {visibles.map((x) => {
            const cabecera = x.grupo && x.grupo !== grupo ? (grupo = x.grupo) : null;
            const on = elegidos.includes(x.id);
            return (
              <li key={x.id} className="cr-li">
                {cabecera && <span className="cr-grupo">{cabecera}</span>}
                <button
                  type="button" role="option" aria-selected={on} title={x.bloqueado}
                  className={`cr-item ${on ? 'on' : ''} ${x.bloqueado && !on ? 'bloq' : ''} ${mirando === x.id ? 'visto' : ''}`}
                  onClick={() => pulsar(x)}
                >
                  {x.icono ? <img src={x.icono} alt="" /> : <span className="cr-sin-icono" aria-hidden>{x.nombre.charAt(0)}</span>}
                  <span className="cr-item-txt"><b>{x.nombre}</b>{x.sub && <small>{x.sub}</small>}</span>
                  <span className="cr-marca" aria-hidden>{on ? '✓' : ''}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <article className="cr-texto" aria-live="polite">
        {visto ? (
          <>
            <h4>{visto.nombre}</h4>
            {visto.sub && <p className="cr-texto-sub">{visto.sub}</p>}
            {visto.bloqueado && <p className="cr-aviso">{visto.bloqueado}</p>}
            {(visto.texto ?? '').split('\n').filter(Boolean).map((l, i) => <p key={i}>{l}</p>)}
          </>
        ) : <p className="cr-texto-sub">Pulsa una opción para leer lo que hace.</p>}
      </article>
    </div>
  );
}

/** Reparto de puntos de una mejora de característica: «+2 y +1», «+1 a una», «2 puntos donde quieras». */
export function Reparto({ el, valor = {}, onCambio }: { el: EleccionCaracteristica; valor?: Partial<Record<Caracteristica, number>>; onCambio: (v: Partial<Record<Caracteristica, number>>) => void }) {
  const usados = Object.values(valor).reduce((s, n) => s + (n ?? 0), 0);
  const tope = el.maxCada ?? el.puntos;
  const poner = (c: Caracteristica, d: number) => {
    const n = (valor[c] ?? 0) + d;
    if (n < 0 || n > tope || usados + d > el.puntos) return;
    const r = { ...valor, [c]: n };
    if (!n) delete r[c];
    onCambio(r);
  };
  return (
    <div className="cr-reparto">
      <span className={`cr-cuenta ${usados === el.puntos ? 'ok' : ''}`}>Reparte {el.puntos}: {usados} / {el.puntos}{el.maxCada ? ` · como mucho +${el.maxCada} en una` : ''}</span>
      <div className="cr-reparto-cars">
        {el.opciones.map((c) => (
          <span key={c} className={`cr-rep ${valor[c] ? 'on' : ''}`} title={NOMBRE_CAR[c]}>
            <b>{ABREV_CAR[c]}</b>
            <button type="button" className="ibtn" aria-label={`Quitar 1 a ${NOMBRE_CAR[c]}`} onClick={() => poner(c, -1)}>−</button>
            <span className="cr-num">+{valor[c] ?? 0}</span>
            <button type="button" className="ibtn" aria-label={`Sumar 1 a ${NOMBRE_CAR[c]}`} onClick={() => poner(c, 1)}>+</button>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Elegir N habilidades de una lista; las que ya tiene por otro lado salen marcadas como repetidas. */
export function ElegirHabilidades({ cuantas, de, valor = [], onCambio, yaTiene = [] }: {
  cuantas: number; de: Habilidad[]; valor?: Habilidad[]; onCambio: (v: Habilidad[]) => void; yaTiene?: Habilidad[];
}) {
  const alternar = (h: Habilidad) => {
    if (valor.includes(h)) onCambio(valor.filter((x) => x !== h));
    else if (valor.length < cuantas) onCambio([...valor, h]);
    else if (cuantas === 1) onCambio([h]);
  };
  return (
    <div className="cr-habs">
      <span className={`cr-cuenta ${valor.length === cuantas ? 'ok' : ''}`}>Elige {cuantas}: {valor.length} / {cuantas}</span>
      <div className="chips">
        {de.map((h) => {
          const on = valor.includes(h);
          const rep = yaTiene.includes(h);
          return (
            <button key={h} type="button" role="checkbox" aria-checked={on} className={`chip ${on ? 'on' : ''} ${rep ? 'cr-rep-hab' : ''}`} title={rep ? 'Ya la tiene por otro lado' : undefined} onClick={() => alternar(h)}>
              {NOMBRE_HAB[h]}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Lo que pide elegir una raza, un trasfondo o una dote: reparto de puntos y habilidades. */
export function EleccionDeEntrada({ x, valor = {}, onCambio, yaTiene }: {
  x: EntradaRaza | EntradaTrasfondo | EntradaDote | EntradaOpcion; valor?: Eleccion; onCambio: (v: Eleccion) => void; yaTiene?: Habilidad[];
}) {
  const el = 'eleccion' in x ? x.eleccion : undefined;
  const habs = 'eligeHabilidades' in x ? x.eligeHabilidades : undefined;
  if (!el && !habs) return null;
  return (
    <div className="cr-eleccion">
      <span className="k">{x.nombre}</span>
      {el && <Reparto el={el} valor={valor.reparto} onCambio={(reparto) => onCambio({ ...valor, reparto })} />}
      {!!habs && <ElegirHabilidades cuantas={habs} de={Object.keys(NOMBRE_HAB) as Habilidad[]} valor={valor.habilidades} yaTiene={yaTiene} onCambio={(habilidades) => onCambio({ ...valor, habilidades })} />}
    </div>
  );
}

/** Un bloque con título y, a la derecha, si está completo. */
export function Bloque({ titulo, ok, nota, children }: { titulo: string; ok?: boolean; nota?: string; children: ReactNode }) {
  return (
    <section className="cr-bloque">
      <header><h3>{titulo}</h3>{ok !== undefined && <span className={`cr-sello ${ok ? 'ok' : ''}`}>{ok ? 'Listo' : 'Por elegir'}</span>}</header>
      {nota && <p className="cr-nota">{nota}</p>}
      {children}
    </section>
  );
}

const ID_MEJORA: Record<string, string> = { '2014': 'dote:ability-improvement', '2024': 'dote:ability-score-improvement-2024' };

/** Las dotes que se pueden coger en lugar de la mejora: la mejora primero, luego las generales (sin dones épicos). */
function dotesDeMejora(cat: Catalogo): ItemLista[] {
  const mejora = cat.dotes.find((d) => d.id === ID_MEJORA[cat.edicion]);
  const resto = cat.dotes.filter((d) => d !== mejora && (cat.edicion === '2014' || d.tipoDote === 'General')).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  return [...(mejora ? [mejora] : []), ...resto].map((d) => ({ id: d.id, nombre: d === mejora ? 'Mejora de característica' : d.nombre, sub: d.prerrequisito ?? d.fuente, texto: d.descripcion }));
}

/**
 * Lo que se decide en un nivel de clase, menos los conjuros y los PV: subclase, mejora o dote y las opciones de clase
 * (estilos de combate, invocaciones, metamagia…). Lo usan el creador (nivel 1) y la subida de nivel.
 */
export function DecisionesDeNivel({ cat, g, d, onCambio }: { cat: Catalogo; g: Ganancia; d: DecisionesNivel; onCambio: (d: DecisionesNivel) => void }) {
  const mejora = useMemo(() => dotesDeMejora(cat), [cat]);
  const dote = cat.dotes.find((x) => x.id === d.mejora?.doteId);
  return (
    <>
      {g.eligeSubclase && (
        <Bloque titulo={g.clase.tituloSubclase ?? 'Subclase'} ok={!!g.subclase}>
          <Lista
            max={1} elegidos={d.subclaseId ? [d.subclaseId] : []} onCambio={([id]) => onCambio({ ...d, subclaseId: id })}
            items={g.clase.subclases!.map((s) => ({ id: s.id, nombre: s.nombre, sub: s.libro, texto: s.rasgos.filter((r) => r.nivel <= g.nivel).map((r) => `${r.nombre} (nivel ${r.nivel}). ${r.descripcion}`).join('\n') }))}
          />
        </Bloque>
      )}
      {g.mejora && (
        <Bloque titulo="Mejora de característica o dote" ok={!!dote} nota="La mejora sube 2 puntos (o 1 y 1); una dote cambia la mejora por su rasgo.">
          <Lista max={1} elegidos={d.mejora ? [d.mejora.doteId] : []} onCambio={([id]) => onCambio({ ...d, mejora: id ? { doteId: id } : undefined })} items={mejora} />
          {dote && <EleccionDeEntrada x={dote} valor={d.mejora} onCambio={(v) => onCambio({ ...d, mejora: { ...v, doteId: dote.id } })} />}
        </Bloque>
      )}
      {g.elecciones.map(({ eleccion, nuevas }) => {
        const elegidas = d.elecciones?.[eleccion.nombre] ?? [];
        const poner = (v: OpcionElegida[]) => onCambio({ ...d, elecciones: { ...d.elecciones, [eleccion.nombre]: v } });
        return (
          <Bloque key={eleccion.nombre} titulo={eleccion.nombre} ok={elegidas.length === nuevas} nota={nuevas > 1 ? `Elige ${nuevas}.` : undefined}>
            <Lista
              max={nuevas} elegidos={elegidas.map((o) => o.nombre)}
              onCambio={(nombres) => poner(nombres.map((nombre) => elegidas.find((o) => o.nombre === nombre) ?? { nombre }))}
              items={(eleccion.opciones ?? []).map((o) => ({
                id: o.nombre, nombre: o.nombre, sub: [o.prerrequisito, o.fuente].filter(Boolean).join(' · '), texto: o.descripcion,
                bloqueado: o.nivel && o.nivel > g.nivel ? `Pide nivel ${o.nivel}` : undefined,
              }))}
            />
            {elegidas.map((o) => {
              const ficha = fichaDeOpcion(cat, eleccion, o.nombre);
              return ficha && (esDeDotes(eleccion) || ficha.categoria === 'opcion')
                ? <EleccionDeEntrada key={o.nombre} x={ficha} valor={o} onCambio={(v) => poner(elegidas.map((x) => (x.nombre === o.nombre ? { ...v, nombre: o.nombre } : x)))} />
                : null;
            })}
          </Bloque>
        );
      })}
    </>
  );
}

const NIVEL = (n: number) => (n ? `Nivel ${n}` : 'Trucos');

/** Elegir los trucos y conjuros nuevos de un nivel, de la lista de la clase. */
export function ElegirConjuros({ cat, clase, gc, valor = [], onCambio, yaTiene = [] }: {
  cat: Catalogo; clase: string; gc: GananciaConjuros; valor?: string[]; onCambio: (ids: string[]) => void; yaTiene?: string[];
}) {
  const lista = useMemo(() => cat.conjuros
    .filter((x) => x.clases.includes(clase) && x.conjuro.nivel <= gc.nivelMax && !yaTiene.includes(x.id))
    .sort((a, b) => a.conjuro.nivel - b.conjuro.nivel || a.nombre.localeCompare(b.nombre, 'es')), [cat, clase, gc.nivelMax, yaTiene]);
  const item = (x: EntradaConjuro): ItemLista => ({
    id: x.id, nombre: x.nombre, icono: x.iconoUrl, grupo: NIVEL(x.conjuro.nivel), texto: x.descripcion,
    sub: [x.conjuro.escuela, x.coste, x.alcance, x.conjuro.concentracion ? 'Concentración' : '', x.conjuro.ritual ? 'Ritual' : ''].filter(Boolean).join(' · '),
  });
  const trucos = lista.filter((x) => x.conjuro.nivel === 0);
  const conNivel = lista.filter((x) => x.conjuro.nivel > 0);
  const elegidos = (l: EntradaConjuro[]) => valor.filter((id) => l.some((x) => x.id === id));
  const poner = (l: EntradaConjuro[], ids: string[]) => onCambio([...valor.filter((id) => !l.some((x) => x.id === id)), ...ids]);
  const nConj = gc.modo === 'lista' ? conNivel.length : gc.conjuros;
  const lema: Record<typeof gc.modo, string> = {
    preparados: 'Los conjuros que prepara: salen ya preparados en la ficha.',
    conocidos: 'Los conjuros que conoce: siempre los tiene listos.',
    libro: 'Los conjuros que escribe en su libro; cada día prepara algunos de ellos.',
    lista: 'Prepara cada día de toda la lista de su clase: añade ahora los que quieras tener a mano en la ficha.',
  };
  return (
    <>
      {gc.trucos > 0 && (
        <Bloque titulo="Trucos" ok={elegidos(trucos).length === gc.trucos}>
          <Lista max={gc.trucos} items={trucos.map(item)} elegidos={elegidos(trucos)} onCambio={(ids) => poner(trucos, ids)} />
        </Bloque>
      )}
      {(gc.conjuros > 0 || gc.modo === 'lista') && gc.nivelMax > 0 && (
        <Bloque titulo={`Conjuros hasta nivel ${gc.nivelMax}`} ok={gc.modo === 'lista' || elegidos(conNivel).length === gc.conjuros} nota={lema[gc.modo]}>
          <Lista max={nConj} items={conNivel.map(item)} elegidos={elegidos(conNivel)} onCambio={(ids) => poner(conNivel, ids)} />
        </Bloque>
      )}
    </>
  );
}
