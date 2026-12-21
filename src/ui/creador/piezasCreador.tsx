// Piezas comunes del creador de personajes y de la subida de nivel: una lista del compendio con buscador y su texto,
// el reparto de puntos de característica, las habilidades a elegir y lo que se decide en un nivel de clase.

import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { cargarCompendio } from '../../data/compendio';
import { ARMAS, ABREV_CAR, NOMBRE_CAR, NOMBRE_HAB, PROPIEDADES } from '../../domain/catalogo';
import { doteDeOpcion, eleccionesDeNotas, tamanoDeRaza, tamanosAElegir } from '../../domain/compendio';
import { HERRAMIENTAS_CONOCIDAS } from '../../domain/competenciasEquipo';
import type { Eleccion, EleccionCaracteristica, EleccionClase, EntradaCompendio, EntradaConjuro, EntradaDote, EntradaObjeto, EntradaOpcion, EntradaRaza, EntradaTrasfondo, OpcionClase } from '../../domain/compendio';
import { catalogoDeBorrador, type Borrador, type Paso } from '../../domain/creador';
import { conjuroPorNombre, tablasDeConjuros, type TablaConjuros } from '../../domain/conjurosSubclase';
import { describirMod } from '../../domain/describir';
import { edicionConjurosPj, edicionDe, edicionPj } from '../../domain/ediciones';
import { esDeDotes, fichaDeOpcion, motivoDote, pactoQueFalta, type Catalogo, type DecisionesNivel, type Ganancia, type GananciaConjuros, type OpcionElegida } from '../../domain/progresion';
import { validarHabilidad } from '../../domain/habilidades';
import { HERRAMIENTAS_LADRON, motivoExperto, opcionesExperto } from '../../domain/decisiones';
import { describirMecanica } from '../../domain/mecanicasRasgo';
import type { Caracteristica, Habilidad, MecanicaRasgo, Personaje } from '../../domain/tipos';
import { nivelTotal } from '../../domain/reglas';
import { useCofre } from '../../store/cofre';
import { ValorPo } from '../Dinero';
import { VentanaOpciones } from '../CompendioClases';
import { faltaConjuros } from '../../domain/conjurosOtorgados';
import { ConjurosDeEntrada } from './ConjurosOtorgados';
import { CamposHabilidad } from '../Habilidades';
import { UI } from '../iconos';
import { Icono } from '../piezas';
import { ElegirOpcionDote, ElegirResistencias, pideOpcion, pideResistencia } from '../ElegirResistencias';
import { sinAcentos as normal } from '../../domain/texto';

/**
 * El compendio que se carga aparte al abrir el creador: el de la edición del personaje (cada uno usa la suya, aunque
 * la campaña sea de otra), con los conjuros de su edición de conjuros; sin personaje, el de la party.
 */
export function useCatalogo(p?: Pick<Personaje, 'edicion' | 'edicionConjuros'>): Catalogo | null {
  const { estado } = useCofre();
  const edicion = p ? edicionPj(estado, p) : edicionDe(estado);
  const edicionConjuros = p ? edicionConjurosPj(estado, p) : edicion;
  const [cat, setCat] = useState<Catalogo | null>(null);
  useEffect(() => {
    let vivo = true;
    cargarCompendio().then((l) => { if (vivo) setCat(catalogoDeBorrador(l, { edicion, edicionConjuros })); }).catch(() => {});
    return () => { vivo = false; };
  }, [edicion, edicionConjuros]);
  return cat;
}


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
export { pideOpcion, pideResistencia };

export function EleccionDeEntrada({ x, valor = {}, onCambio, yaTiene, sinReparto }: {
  x: EntradaRaza | EntradaTrasfondo | EntradaDote | EntradaOpcion; valor?: Eleccion; onCambio: (v: Eleccion) => void; yaTiene?: Habilidad[];
  /** No pide el reparto de características (el origen lo hace en la etapa de Características). */
  sinReparto?: boolean;
}) {
  const el = 'eleccion' in x && !sinReparto ? x.eleccion : undefined;
  const habs = 'eligeHabilidades' in x ? x.eligeHabilidades : undefined;
  const res = pideResistencia(x);
  const op = pideOpcion(x);
  const tamanos = x.categoria === 'raza' ? tamanosAElegir(x) : [];
  // Lo que piden elegir sus notas: herramientas, armas, pericias y la habilidad de los linajes élficos (C-6)
  const notas = x.categoria === 'raza' || x.categoria === 'dote' ? eleccionesDeNotas(x) : {};
  if (!el && !habs && !res && !op && !tamanos.length && !Object.keys(notas).length) return null;
  return (
    <div className="cr-eleccion">
      <span className="k">{x.nombre}</span>
      {el && <Reparto el={el} valor={valor.reparto} onCambio={(reparto) => onCambio({ ...valor, reparto })} />}
      {/* Si una nota dice de cuáles («Perspicacia, Percepción o Supervivencia»), solo esas */}
      {!!habs && <ElegirHabilidades cuantas={habs} de={notas.habilidad?.de ?? (Object.keys(NOMBRE_HAB) as Habilidad[])} valor={valor.habilidades} yaTiene={yaTiene} onCambio={(habilidades) => onCambio({ ...valor, habilidades })} />}
      {res && <ElegirResistencias r={res} valor={valor.resistencias} onCambio={(resistencias) => onCambio({ ...valor, resistencias })} />}
      {op && <ElegirOpcionDote o={op} valor={valor} onCambio={(v) => onCambio({ ...valor, ...v })} />}
      {notas.habilidad && !habs && (
        <ElegirHabilidades cuantas={notas.habilidad.cuantas} de={notas.habilidad.de} valor={valor.habilidadesNota} yaTiene={yaTiene} onCambio={(habilidadesNota) => onCambio({ ...valor, habilidadesNota })} />
      )}
      {!!notas.pericias && (
        <div className="cr-habs">
          <span className="k cr-sub-eleccion">Pericia (en una habilidad con la que ya tenga competencia)</span>
          <ElegirHabilidades cuantas={notas.pericias} de={Object.keys(NOMBRE_HAB) as Habilidad[]} valor={valor.pericias} onCambio={(pericias) => onCambio({ ...valor, pericias })} />
        </div>
      )}
      {!!notas.herramientas && (
        <ElegirDeLista titulo="Herramientas" cuantas={notas.herramientas} opciones={HERRAMIENTAS_CONOCIDAS.map((h) => ({ id: h, nombre: cap(h) }))} valor={valor.herramientas} onCambio={(herramientas) => onCambio({ ...valor, herramientas })} />
      )}
      {!!notas.armas && (
        <ElegirDeLista titulo="Armas" cuantas={notas.armas} opciones={[...ARMAS].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((a) => ({ id: a.nombre.toLocaleLowerCase('es'), nombre: a.nombre }))} valor={valor.armas} onCambio={(armas) => onCambio({ ...valor, armas })} />
      )}
      {tamanos.length > 0 && x.categoria === 'raza' && (
        <div className="cr-habs">
          <span className="cr-cuenta ok">Tamaño</span>
          <div className="chips" role="radiogroup" aria-label="Tamaño">
            {tamanos.map((t) => {
              const on = tamanoDeRaza(x, valor) === t;
              return <button key={t} type="button" role="radio" aria-checked={on} className={`chip ${on ? 'on' : ''}`} onClick={() => onCambio({ ...valor, tamano: t })}>{cap(t)}</button>;
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/** Elegir N cosas de una lista larga (herramientas, armas): las elegidas como chips que se quitan y un desplegable para añadir. */
function ElegirDeLista({ titulo, cuantas, opciones, valor = [], onCambio }: {
  titulo: string; cuantas: number; opciones: { id: string; nombre: string }[]; valor?: string[]; onCambio: (v: string[]) => void;
}) {
  const nombre = (id: string) => opciones.find((o) => o.id === id)?.nombre ?? id;
  return (
    <div className="cr-habs">
      <span className={`cr-cuenta ${valor.length === cuantas ? 'ok' : ''}`}>{titulo}: elige {cuantas} · {valor.length} / {cuantas}</span>
      <div className="chips">
        {valor.map((v) => <button key={v} type="button" className="chip on" aria-label={`Quitar ${nombre(v)}`} title="Quitar" onClick={() => onCambio(valor.filter((y) => y !== v))}>{nombre(v)} ×</button>)}
        {valor.length < cuantas && (
          <select aria-label={`Añadir: ${titulo.toLocaleLowerCase('es')}`} value="" onChange={(e) => e.target.value && onCambio([...valor, e.target.value])}>
            <option value="">Añadir…</option>
            {opciones.filter((o) => !valor.includes(o.id)).map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
          </select>
        )}
      </div>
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

// ── Cartas, fichas y rasgos ────────────────────────────────────────

/** Lo que recibe cada etapa del asistente. */
export interface PropsPaso {
  b: Borrador;
  cat: Catalogo;
  cambiar: (c: Partial<Borrador>) => void;
  /** Salta a otra etapa. */
  ir: (p: Paso) => void;
  falta: Record<Paso, string[]>;
  /** Todo el compendio, para elegir con otro catálogo (la edición de los conjuros). */
  lista: EntradaCompendio[];
}

export interface Carta {
  id: string;
  nombre: string;
  /** Una línea bajo el nombre: velocidad y tamaño, dote del trasfondo… */
  sub?: string;
  icono?: string;
  /** Para agrupar las cartas bajo una cabecera («Elf»). */
  grupo?: string;
  /** Una marca pequeña en la esquina: la fuente («PHB»). */
  etiqueta?: string;
}

/**
 * Una galería de cartas elegibles con, al lado, el detalle de la que se está mirando. Pulsar una carta la elige y la
 * abre; con `compacta` las cartas van encima y el detalle debajo (para subclases dentro de un nivel).
 */
export function Galeria({ cartas, elegido, onElegir, detalle, compacta, vacio = 'No hay nada que elegir' }: {
  cartas: Carta[]; elegido?: string; onElegir: (id: string) => void; detalle: (id: string | null) => ReactNode; compacta?: boolean; vacio?: string;
}) {
  const [texto, setTexto] = useState('');
  const [mirando, setMirando] = useState<string | null>(elegido ?? null);
  const q = normal(texto.trim());
  const visibles = useMemo(() => (q ? cartas.filter((x) => normal(`${x.nombre} ${x.sub ?? ''} ${x.grupo ?? ''}`).includes(q)) : cartas), [cartas, q]);
  let grupo: string | undefined;
  return (
    <div className={`cw-galeria ${compacta ? 'compacta' : ''}`}>
      <div className="cw-galeria-cartas">
        {cartas.length > 8 && <input className="cw-buscar" type="search" value={texto} placeholder="Buscar…" aria-label="Buscar" onChange={(e) => setTexto(e.target.value)} />}
        <div className="cw-cartas" role="listbox">
          {!visibles.length && <p className="cr-vacio">{vacio}</p>}
          {visibles.map((x) => {
            const cabecera = x.grupo && x.grupo !== grupo ? (grupo = x.grupo) : null;
            const on = x.id === elegido;
            return (
              <Fragment key={x.id}>
                {cabecera && <h5 className="cw-grupo">{cabecera}</h5>}
                <button type="button" role="option" aria-selected={on} className={`cw-carta ${on ? 'on' : ''} ${mirando === x.id ? 'visto' : ''}`} onClick={() => { setMirando(x.id); onElegir(x.id); }}>
                  {x.icono ? <img src={x.icono} alt="" /> : <span className="cw-carta-ic" aria-hidden>{x.nombre.charAt(0)}</span>}
                  <span className="cw-carta-txt"><b>{x.nombre}</b>{x.sub && <small>{x.sub}</small>}</span>
                  {x.etiqueta && <i className="cw-carta-fuente">{x.etiqueta}</i>}
                  {on && <span className="cw-carta-sello" aria-hidden>✓</span>}
                </button>
              </Fragment>
            );
          })}
        </div>
      </div>
      <div className="cw-galeria-detalle" aria-live="polite">
        {detalle(mirando ?? elegido ?? null) ?? <p className="cr-texto-sub">Pulsa una carta para ver lo que da.</p>}
      </div>
    </div>
  );
}

/** Una línea con lo importante del objeto: «1d8 cortante · versátil», «CA 16», «Paquete». */
export function lineaObjeto(o: EntradaObjeto): string {
  const x = o.objeto;
  return [
    x.dado && `${x.dado} ${x.tipoDano ?? ''}`.trim(), x.armadura && `CA ${x.armadura.caBase}`, x.tipoArma && `arma ${x.tipoArma}`,
    x.propiedades?.length ? x.propiedades.map((k) => PROPIEDADES[k]?.nombre.toLowerCase() ?? k).join(', ') : '', o.contenido?.length ? 'Paquete' : '',
  ].filter(Boolean).join(' · ');
}

export const textoPeso = (kg: number) => `${Math.round(kg * 10) / 10} kg`;

/** La carta de un objeto del compendio: icono, nombre, estadísticas, peso y valor. */
export function CartaObjeto({ o, n = 1, grande, onPulsar, on, sinValor }: { o: EntradaObjeto; n?: number; grande?: boolean; onPulsar?: () => void; on?: boolean; sinValor?: boolean }) {
  const cuerpo = (
    <>
      {o.iconoUrl ? <img src={o.iconoUrl} alt="" /> : <span className="cw-carta-ic" aria-hidden>{o.nombre.charAt(0)}</span>}
      <span className="cw-carta-txt">
        <b>{n > 1 ? `${n} × ` : ''}{o.nombre}</b>
        {lineaObjeto(o) && <small>{lineaObjeto(o)}</small>}
        <span className="cw-etiquetas"><i>{o.grupo}</i>{o.objeto.pesoKg ? <i>{textoPeso(o.objeto.pesoKg)}</i> : null}{o.objeto.valorPo && !sinValor ? <i><ValorPo po={o.objeto.valorPo} /></i> : null}</span>
      </span>
      {on && <span className="cw-carta-sello" aria-hidden>✓</span>}
    </>
  );
  return onPulsar
    ? <button type="button" className={`cw-obj ${grande ? 'grande' : ''} ${on ? 'on' : ''}`} aria-pressed={on} onClick={onPulsar}>{cuerpo}</button>
    : <div className={`cw-obj ${grande ? 'grande' : ''}`}>{cuerpo}</div>;
}

/** El texto de una entrada del compendio partido en sus rasgos: «Darkvision. Tienes…» → título y texto. */
export function partirRasgos(texto: string): { titulo?: string; texto: string }[] {
  return texto.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean).map((p) => {
    const m = /^([A-Z][^.\n:]{1,46})\.\s+([\s\S]+)$/.exec(p);
    return m ? { titulo: m[1], texto: m[2] } : { texto: p };
  });
}

/**
 * Un rasgo con su nombre, el nivel al que se gana y su texto. Con `conjuros` (el catálogo), las tablas de conjuros
 * de la subclase («Fiend Expanded Spells», «Life Domain Spells») se pintan con sus iconos en lugar de en texto.
 */
export function Rasgo({ titulo, nivel, texto, conjuros, mecanicas }: { titulo?: string; nivel?: number; texto: string; conjuros?: EntradaConjuro[]; mecanicas?: MecanicaRasgo[] }) {
  const lineas = texto.split('\n');
  const tablas = conjuros ? tablasDeConjuros(texto) : [];
  const piezas: ReactNode[] = [];
  let i = 0;
  const parrafos = (hasta: number) => lineas.slice(i, hasta).forEach((l, k) => { if (l.trim()) piezas.push(<p key={`p${i + k}`}>{l}</p>); });
  for (const t of tablas) {
    parrafos(t.desde);
    piezas.push(<TablaConjurosVisual key={`t${t.desde}`} t={t} conjuros={conjuros!} />);
    i = t.hasta + 1;
  }
  parrafos(lineas.length);
  return (
    <div className="cw-rasgo">
      {titulo && <h6>{titulo}{nivel !== undefined && <small>nivel {nivel}</small>}</h6>}
      {mecanicas?.length ? <ul className="cw-mecanicas">{mecanicas.map((m, k) => <li key={k}>{describirMecanica(m)}</li>)}</ul> : null}
      {piezas}
    </div>
  );
}

const resumenTexto = (t: string, n: number) => { const s = t.replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n).replace(/\s\S*$/, '')}…` : s; };
const capitalizar = (s: string) => s.replace(/(^|[\s/-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());

/** Una tabla de conjuros de subclase: una fila por nivel con los conjuros como fichas con icono; al pulsar uno, su resumen. */
export function TablaConjurosVisual({ t, conjuros }: { t: TablaConjuros; conjuros: EntradaConjuro[] }) {
  const [abierto, setAbierto] = useState<string | null>(null);
  const visto = abierto ? conjuroPorNombre(conjuros, abierto) : undefined;
  return (
    <section className={`cw-tabla-conj ${t.ampliada ? 'ampliada' : 'siempre'}`} aria-label={t.titulo ?? 'Conjuros de la subclase'}>
      <header>
        <h6>{t.titulo ?? 'Conjuros de la subclase'}</h6>
        <span className="cw-tabla-tipo">{t.ampliada ? 'Lista ampliada: se suman a los que puedes elegir' : 'Siempre preparados: no ocupan tu cupo'}</span>
      </header>
      <ol>
        {t.filas.map((f) => (
          <li key={f.nivel}>
            <span className="cw-tabla-nv" title={t.ampliada ? `Conjuros de nivel ${f.nivel}` : `Al llegar al nivel ${f.nivel} de la clase`}>
              <b>{f.nivel}</b><small>{t.ampliada ? 'conjuro' : 'clase'}</small>
            </span>
            <div className="cw-tabla-fila">
              {f.nombres.map((n) => {
                const x = conjuroPorNombre(conjuros, n);
                return (
                  <button key={n} type="button" className={`cw-conj-mini ${abierto === n ? 'on' : ''} ${x ? '' : 'sin'}`} aria-expanded={abierto === n} onClick={() => setAbierto(abierto === n ? null : n)}>
                    {x?.iconoUrl ? <img src={x.iconoUrl} alt="" /> : <span className="cw-carta-ic" aria-hidden>{n.charAt(0).toUpperCase()}</span>}
                    <span><b>{x?.nombre ?? capitalizar(n)}</b><small>{x ? [x.conjuro.escuela, x.coste.split(' · ')[0], x.conjuro.concentracion ? 'Concentración' : ''].filter(Boolean).join(' · ') : 'No está en el compendio'}</small></span>
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ol>
      {visto && (
        <div className="cw-tabla-detalle" aria-live="polite">
          <b>{visto.nombre}</b>
          <small>{[visto.conjuro.nivel ? `Nivel ${visto.conjuro.nivel}` : 'Truco', visto.conjuro.escuela, visto.alcance, visto.duracionTexto].filter(Boolean).join(' · ')}</small>
          <p>{resumenTexto(visto.descripcion, 420)}</p>
        </div>
      )}
    </section>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Lo que da una raza, un trasfondo o una dote: datos clave, lo que suma a la ficha y sus rasgos uno a uno. */
export function FichaEntrada({ x, hijos }: { x: EntradaRaza | EntradaTrasfondo | EntradaDote; hijos?: ReactNode }) {
  const datos: string[] = [];
  if (x.categoria === 'raza') datos.push(`${x.velocidad} pies`, cap(x.tamano));
  if (x.categoria === 'trasfondo') {
    if (x.habilidades.length) datos.push(x.habilidades.map((h) => NOMBRE_HAB[h]).join(', '));
    if (x.eligeHabilidades) datos.push(`${x.eligeHabilidades} habilidad${x.eligeHabilidades > 1 ? 'es' : ''} a elegir`);
    if (x.herramientas?.length) datos.push(x.herramientas.join(', '));
    if (x.idiomas?.length) datos.push(x.idiomas.join(', '));
  }
  const suma = x.modificadores.filter((m) => m.objetivo !== 'nota').map(describirMod);
  // Los aumentos que se eligen (semielfo, trasfondos de 2024) no están en los modificadores fijos: se anuncian aparte
  if (x.categoria !== 'dote' && x.eleccion) {
    const { opciones, puntos, maxCada } = x.eleccion;
    const entre = opciones.length === 6 ? 'cualquier característica' : opciones.map((c) => ABREV_CAR[c]).join(', ');
    suma.push(puntos === 3 && maxCada === 2 ? `Aumento de característica: +2 y +1, o +1 en tres, entre ${entre}` : `Aumento de característica: ${puntos} ${puntos === 1 ? 'punto' : 'puntos'} entre ${entre}`);
  }
  const notas = x.modificadores.filter((m) => m.objetivo === 'nota' && m.texto).map((m) => m.texto!);
  return (
    <article className="cw-ficha">
      <header>
        {x.iconoUrl && <img src={x.iconoUrl} alt="" />}
        <div><h4>{x.nombre}</h4><p className="cw-ficha-sub">{x.libro ?? x.fuente}</p></div>
      </header>
      {datos.length > 0 && <div className="cw-datos">{datos.map((t) => <span key={t}>{t}</span>)}</div>}
      {x.categoria === 'trasfondo' && x.dote && <p className="cw-dote">Dote de origen: <b>{x.dote.nombre}</b></p>}
      {x.categoria === 'raza' && x.dote && <p className="cw-dote">Da una dote{x.dote.tipo === 'Origen' ? ' de origen' : ''} a elegir</p>}
      {(suma.length > 0 || notas.length > 0) && (
        <div className="cw-suma">
          <h5>Obtienes</h5>
          <ul>{suma.map((t) => <li key={t}>{t}</li>)}{notas.map((t) => <li key={t} className="nota">{t}</li>)}</ul>
        </div>
      )}
      {hijos}
      <div className="cw-rasgos">{partirRasgos(x.descripcion).map((r, i) => <Rasgo key={i} titulo={r.titulo} texto={r.texto} />)}</div>
    </article>
  );
}

/**
 * La mejora de un nivel (4, 8, 12…): dos cartas grandes, aumentar características o coger una dote. Debajo, una barra
 * discreta para el «Rasgo personalizado» (las «cajas» que el DM hace para cada personaje): al pulsarla ocupa el sitio de
 * las cartas con el mismo formulario que los rasgos de la ficha, y con nombre ya vale como la elección de este nivel.
 */
function DecisionMejora({ cat, d, mejora, dote, onCambio, nivelPj, antes }: { cat: Catalogo; d: DecisionesNivel; mejora: ItemLista[]; dote?: EntradaDote; onCambio: (d: DecisionesNivel) => void; nivelPj: number; antes?: Personaje }) {
  const idAsi = ID_MEJORA[cat.edicion];
  const asi = cat.dotes.find((x) => x.id === idAsi);
  const modo: 'asi' | 'dote' | null = !d.mejora ? null : d.mejora.doteId === idAsi ? 'asi' : 'dote';
  const [quiere, setQuiere] = useState<'asi' | 'dote' | null>(modo);
  const actual = quiere ?? modo;
  const propio = d.rasgoPropio;
  const motivoPropio = propio ? validarHabilidad(propio) : null;
  const ok = propio ? !motivoPropio : !motivoDote(cat, d.mejora);
  const nombre = useRef<HTMLInputElement>(null);
  const abierto = !!propio;
  useEffect(() => { if (abierto) nombre.current?.focus(); }, [abierto]);
  if (propio) {
    return (
      <Bloque titulo="Mejora de característica o dote" ok={ok} nota="En lugar de la mejora o la dote, un rasgo hecho para tu personaje. Lo que pongas va a tus rasgos y sus modificadores cuentan en la ficha.">
        <div className="cw-propio">
          <header>
            <span className="cw-propio-ic" aria-hidden="true"><Icono d={UI.lapiz} size={18} /></span>
            <b>Rasgo personalizado</b>
            <button type="button" className="hab-mini" onClick={() => onCambio({ ...d, rasgoPropio: undefined })}>← Volver a mejora o dote</button>
          </header>
          <div className="hab-editor">
            <CamposHabilidad p={antes} b={propio} nombreRef={nombre} sinConjuro cambiar={(c) => onCambio({ ...d, rasgoPropio: { ...propio, ...c } })} />
          </div>
          {motivoPropio && <p className="cw-propio-falta" role="status">{motivoPropio}</p>}
        </div>
      </Bloque>
    );
  }
  return (
    <Bloque titulo="Mejora de característica o dote" ok={ok} nota="Cada cuatro niveles eliges: subir tus características o aprender una dote.">
      <div className="cw-mejora">
        <button type="button" aria-pressed={actual === 'asi'} className={`cw-mejora-carta ${actual === 'asi' ? 'on' : ''}`} onClick={() => { setQuiere('asi'); if (asi) onCambio({ ...d, mejora: { doteId: asi.id } }); }}>
          <span className="cw-mejora-ic">+2</span>
          <b>Aumento de características</b>
          <small>Sube una característica +2 o dos +1, hasta un máximo de 20.</small>
        </button>
        <button type="button" aria-pressed={actual === 'dote'} className={`cw-mejora-carta ${actual === 'dote' ? 'on' : ''}`} onClick={() => { setQuiere('dote'); if (modo === 'asi') onCambio({ ...d, mejora: undefined }); }}>
          <span className="cw-mejora-ic">★</span>
          <b>Una dote</b>
          <small>Cambia el aumento por una capacidad nueva. Lee su efecto antes de elegir.</small>
        </button>
      </div>
      <button type="button" className="cw-mejora-otro" onClick={() => onCambio({ ...d, rasgoPropio: { id: '', nombre: '', tipo: 'homebrew', mecanica: 'texto' } })}>
        <Icono d={UI.lapiz} size={13} /><b>Rasgo personalizado</b><span>una «caja» o un rasgo casero en su lugar</span>
      </button>
      {actual === 'asi' && asi && <EleccionDeEntrada x={asi} valor={d.mejora} onCambio={(v) => onCambio({ ...d, mejora: { ...v, doteId: asi.id } })} />}
      {actual === 'dote' && (
        <>
          <Lista max={1} elegidos={modo === 'dote' ? [d.mejora!.doteId] : []} onCambio={([id]) => onCambio({ ...d, mejora: id ? { doteId: id } : undefined })} items={mejora.filter((x) => x.id !== idAsi)} />
          {dote && modo === 'dote' && <EleccionDeEntrada x={dote} valor={d.mejora} onCambio={(v) => onCambio({ ...d, mejora: { ...v, doteId: dote.id } })} />}
          {dote && modo === 'dote' && <ConjurosDeEntrada x={dote} cat={cat} nivelPj={nivelPj} valor={d.mejora} onCambio={(v) => onCambio({ ...d, mejora: { ...v, doteId: dote.id } })} />}
        </>
      )}
    </Bloque>
  );
}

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
/** Experto: duplica el bonificador en competencias que ya se tienen. Hasta que no estén elegidas, queda bloqueado. */
function BloqueExperto({ g, antes, d, onCambio }: { g: Ganancia; antes?: Personaje; d: DecisionesNivel; onCambio: (d: DecisionesNivel) => void }) {
  const ex = g.experto!;
  const ok = antes ? opcionesExperto(antes, ex.herramientas) : { habilidades: [] as Habilidad[], herramientas: false };
  const elegidas = d.experto ?? [];
  const validas = ok.habilidades.length + (ok.herramientas ? 1 : 0);
  const motivo = motivoExperto(antes, ex.cuantas, ex.herramientas, elegidas);
  const nombre = (k: string) => (k === HERRAMIENTAS_LADRON ? 'Herramientas de ladrón' : NOMBRE_HAB[k as Habilidad] ?? k);
  const alternar = (k: string) => {
    if (elegidas.includes(k)) onCambio({ ...d, experto: elegidas.filter((x) => x !== k) });
    else if (elegidas.length < ex.cuantas) onCambio({ ...d, experto: [...elegidas, k] });
  };
  if (validas < ex.cuantas) {
    return (
      <Bloque titulo={'Experto'} nota="Primero elige las competencias de clase: el Experto solo puede recaer en algo en lo que ya seas competente.">
        <p className="cw-bloqueada">Bloqueado hasta que elijas tus competencias</p>
      </Bloque>
    );
  }
  const todas = [...ok.habilidades, ...(ok.herramientas ? [HERRAMIENTAS_LADRON] : [])];
  const huerfanas = elegidas.filter((k) => !todas.includes(k));
  return (
    <Bloque titulo="Experto" ok={!motivo} nota={`Elige ${ex.cuantas} competencias en las que ya seas competente: tu bonificador de competencia se duplica en ellas.`}>
      <div className="cr-habs">
        <span className={`cr-cuenta ${elegidas.length === ex.cuantas ? 'ok' : ''}`}>Elige {ex.cuantas}: {elegidas.length} / {ex.cuantas}</span>
        <div className="chips">
          {[...todas, ...huerfanas].map((k) => {
            const on = elegidas.includes(k);
            const rota = huerfanas.includes(k);
            return (
              <button key={k} type="button" role="checkbox" aria-checked={on} className={`chip ${on ? 'on' : ''} ${rota ? 'cr-rep-hab' : ''} ${k === HERRAMIENTAS_LADRON ? 'herr' : ''}`} title={rota ? 'Ya no eres competente en esto: quítala' : undefined} onClick={() => alternar(k)}>
                {nombre(k)}{rota ? ' (ya no vale)' : ''}
              </button>
            );
          })}
        </div>
      </div>
    </Bloque>
  );
}

export function DecisionesDeNivel({ cat, g, d, onCambio, antes }: { cat: Catalogo; g: Ganancia; d: DecisionesNivel; onCambio: (d: DecisionesNivel) => void; antes?: Personaje }) {
  const mejora = useMemo(() => dotesDeMejora(cat), [cat]);
  const dote = cat.dotes.find((x) => x.id === d.mejora?.doteId);
  // El nivel de personaje que tendrá: decide qué conjuros de una dote llegan ya
  const nivelPj = (antes ? nivelTotal(antes) : 0) + 1;
  return (
    <>
      {g.eligeSubclase && (
        <Bloque titulo={g.clase.tituloSubclase ?? 'Subclase'} ok={!!g.subclase}>
          <Galeria
            elegido={d.subclaseId} onElegir={(id) => onCambio({ ...d, subclaseId: id })} compacta
            cartas={g.clase.subclases!.map((s) => ({ id: s.id, nombre: s.nombre, sub: s.corto || s.libro, etiqueta: s.fuente }))}
            detalle={(id) => {
              const s = g.clase.subclases!.find((x) => x.id === id);
              return s ? (
                <article className="cw-ficha">
                  <h4>{s.nombre}</h4>
                  <p className="cw-ficha-sub">{s.libro}</p>
                  {s.rasgos.filter((r) => r.nivel <= g.nivel).map((r) => <Rasgo key={r.nombre + r.nivel} titulo={r.nombre} nivel={r.nivel} texto={r.descripcion} conjuros={cat.conjuros} mecanicas={r.mecanicas} />)}
                  {s.rasgos.some((r) => r.nivel > g.nivel) && <p className="cw-ficha-sub">Más adelante: {s.rasgos.filter((r) => r.nivel > g.nivel).map((r) => `${r.nombre} (${r.nivel})`).join(', ')}.</p>}
                </article>
              ) : null;
            }}
          />
        </Bloque>
      )}
      {g.experto && <BloqueExperto g={g} antes={antes} d={d} onCambio={onCambio} />}
      {/* Los conjuros a elegir que da un rasgo (Arcano místico, «Savant», trucos extra…: conjurosRasgo.ts) */}
      {g.conjurosRasgo.map((x) => (
        <Bloque key={x.id} titulo={x.nombre} ok={!faltaConjuros(x, { conjuros: d.conjurosRasgo?.[x.id] }, nivelPj, cat.conjuros).length}>
          <ConjurosDeEntrada x={x} cat={cat} nivelPj={nivelPj} valor={{ conjuros: d.conjurosRasgo?.[x.id] }} onCambio={(v) => onCambio({ ...d, conjurosRasgo: { ...d.conjurosRasgo, [x.id]: v.conjuros ?? {} } })} />
        </Bloque>
      ))}
      {g.mejora && <DecisionMejora cat={cat} d={d} mejora={mejora} dote={dote} onCambio={onCambio} nivelPj={nivelPj} antes={antes} />}
      {g.elecciones.map(({ eleccion, nuevas }) => {
        const elegidas = d.elecciones?.[eleccion.nombre] ?? [];
        const poner = (v: OpcionElegida[]) => onCambio({ ...d, elecciones: { ...d.elecciones, [eleccion.nombre]: v } });
        const elegir = (nombres: string[]) => poner(nombres.map((nombre) => elegidas.find((o) => o.nombre === nombre) ?? { nombre }));
        // Las elecciones de un rasgo de subclase con pocas opciones (el dragón del linaje, el espíritu totémico) van en cartas a la vista
        const enCartas = eleccion.tipo.includes('texto') && (eleccion.opciones?.length ?? 0) <= 12;
        return (
          <Bloque key={eleccion.nombre} titulo={eleccion.nombre} ok={elegidas.length === nuevas}>
            {enCartas
              ? <EleccionEnCartas eleccion={eleccion} max={nuevas} elegidos={elegidas.map((o) => o.nombre)} onCambio={elegir} />
              : (
                <EleccionConVentana
                  eleccion={eleccion} clase={g.clase.nombre} nivel={g.nivel} max={nuevas} elegidos={elegidas.map((o) => o.nombre)}
                  bloqueado={(o) => (o.nivel && o.nivel > g.nivel ? `Pide nivel ${o.nivel}` : pactoQueFalta(o, antes, d))}
                  onCambio={elegir}
                />
              )}
            {elegidas.map((o) => {
              const ficha = fichaDeOpcion(cat, eleccion, o.nombre);
              const cambiar = (v: Eleccion) => poner(elegidas.map((x) => (x.nombre === o.nombre ? { ...v, nombre: o.nombre } : x)));
              return ficha && (esDeDotes(eleccion) || ficha.categoria === 'opcion') ? (
                <Fragment key={o.nombre}>
                  <EleccionDeEntrada x={ficha} valor={o} onCambio={cambiar} />
                  <ConjurosDeEntrada x={ficha} cat={cat} nivelPj={nivelPj} valor={o} onCambio={cambiar} />
                  <DoteDeLaOpcion cat={cat} ficha={ficha} o={o} nivelPj={nivelPj} onCambio={cambiar} />
                </Fragment>
              ) : null;
            })}
          </Bloque>
        );
      })}
    </>
  );
}

/** Lo que pide la dote que da una opción (Lessons of the First Ones con Skilled o Magic Initiate), debajo de la opción. */
function DoteDeLaOpcion({ cat, ficha, o, nivelPj, onCambio }: { cat: Catalogo; ficha: EntradaDote | EntradaOpcion; o: Eleccion; nivelPj: number; onCambio: (v: Eleccion) => void }) {
  const dote = doteDeOpcion(cat.dotes, ficha, o);
  if (!dote) return null;
  const cambiar = (doteOpcion: Eleccion) => onCambio({ ...o, doteOpcion });
  return (
    <>
      <EleccionDeEntrada x={dote} valor={o.doteOpcion} onCambio={cambiar} />
      <ConjurosDeEntrada x={dote} cat={cat} nivelPj={nivelPj} valor={o.doteOpcion ?? {}} onCambio={cambiar} />
    </>
  );
}

/**
 * Una elección de clase (estilo de combate, invocaciones, metamagia, maniobras…) como en el compendio: el botón abre
 * la ventana con todas las opciones, su buscador y el filtro por nivel, y debajo queda lo elegido en tarjetas.
 */
function EleccionConVentana({ eleccion, clase, nivel, max, elegidos, bloqueado, onCambio }: {
  eleccion: EleccionClase; clase: string; nivel: number; max: number; elegidos: string[];
  bloqueado: (o: OpcionClase) => string | undefined; onCambio: (nombres: string[]) => void;
}) {
  const [abierta, setAbierta] = useState(false);
  const opciones = eleccion.opciones ?? [];
  const elegidas = elegidos.map((n) => opciones.find((o) => o.nombre === n) ?? { nombre: n, descripcion: '', fuente: '' });
  const faltan = max - elegidos.length;
  return (
    <div className="cw-eleccion-clase">
      <div className="cw-eleccion-acc">
        <button type="button" className="cv-elige" onClick={() => setAbierta(true)}>
          <Icono d={UI.estrella} size={16} />
          {elegidos.length ? 'Cambiar' : 'Elegir'} entre las {opciones.length} opciones de {eleccion.nombre}
        </button>
        <span className={`cr-cuenta ${faltan === 0 ? 'ok' : ''}`}>{elegidos.length} / {max}</span>
      </div>
      {elegidas.length > 0 && (
        <ul className="cw-elegidas">
          {elegidas.map((o) => (
            <li key={o.nombre}>
              <details>
                <summary><b>{o.nombre}</b>{(o.prerrequisito || o.fuente) && <small>{[o.prerrequisito, o.fuente].filter(Boolean).join(' · ')}</small>}</summary>
                {o.descripcion.split('\n').filter(Boolean).map((l, i) => <p key={i}>{l}</p>)}
              </details>
              <button type="button" className="ibtn" aria-label={`Quitar ${o.nombre}`} onClick={() => onCambio(elegidos.filter((x) => x !== o.nombre))}><Icono d={UI.cruz} size={14} /></button>
            </li>
          ))}
        </ul>
      )}
      {faltan > 0 && <p className="cw-falta-eleccion">{faltan === max ? `Elige ${max === 1 ? 'una' : max}` : `Te ${faltan === 1 ? 'falta una' : `faltan ${faltan}`}`} en la ventana de opciones.</p>}
      {abierta && <VentanaOpciones e={eleccion} clase={clase} nivel={nivel} onCerrar={() => setAbierta(false)} seleccion={{ elegidos, max, bloqueado, onCambio }} />}
    </div>
  );
}

/**
 * Una elección corta de un rasgo (el dragón del linaje dracónico, el espíritu totémico, la afinidad elemental) como
 * mini menú: una carta por opción, con su color si lo tiene, y debajo el texto de lo elegido.
 */
function EleccionEnCartas({ eleccion, max, elegidos, onCambio }: { eleccion: EleccionClase; max: number; elegidos: string[]; onCambio: (nombres: string[]) => void }) {
  const opciones = eleccion.opciones ?? [];
  const [mirando, setMirando] = useState<string | null>(elegidos[0] ?? null);
  const visto = opciones.find((o) => o.nombre === mirando);
  const alternar = (n: string) => {
    setMirando(n);
    if (elegidos.includes(n)) onCambio(elegidos.filter((x) => x !== n));
    else if (max === 1) onCambio([n]);
    else if (elegidos.length < max) onCambio([...elegidos, n]);
  };
  return (
    <div className="cw-en-cartas">
      <div className="cw-en-cartas-rejilla" role="listbox" aria-label={eleccion.nombre}>
        {opciones.map((o) => {
          const on = elegidos.includes(o.nombre);
          return (
            <button key={o.nombre} type="button" role="option" aria-selected={on} className={`cw-en-carta ${on ? 'on' : ''}`} onClick={() => alternar(o.nombre)} title={o.descripcion}>
              <span className="cw-en-escama" style={o.color ? { '--escama': o.color } as CSSProperties : undefined} aria-hidden>{o.color ? '' : o.nombre.charAt(0)}</span>
              <b>{o.nombre}</b>
              {on && <span className="cw-carta-sello" aria-hidden>✓</span>}
            </button>
          );
        })}
      </div>
      {visto && <p className="cw-en-texto"><b>{visto.nombre}.</b> {visto.descripcion}</p>}
    </div>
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
