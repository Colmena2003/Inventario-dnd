// Las clases en el compendio, en tres pasos: elegir la edición, elegir la clase entre sus cartas y verla entera. La
// vista de una clase ocupa todo el ancho: a la izquierda su resumen (datos, competencias, equipo y el botón de
// añadirla); a la derecha sus niveles del 1 al 20, cada uno con lo que da, sus subclases y su tabla. Lo que se elige
// por el camino (estilos de combate, invocaciones, metamagia…) abre una ventana con todas sus opciones.

import { useMemo, useRef, useState, type CSSProperties } from 'react';
import { ABREV_CAR, NOMBRE_HAB } from '../domain/catalogo';
import { textoPrincipales } from '../domain/multiclase';
import { tieneEntrada, type EleccionClase, type EntradaClase, type EntradaCompendio, type OpcionClase, type RasgoClase, type SubclaseCompendio } from '../domain/compendio';
import type { Edicion } from '../domain/ediciones';
import { primerNombre } from '../domain/reglas';
import { motivoSinPermiso } from '../domain/roles';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { BotonFijar } from './compendioPiezas';
import { Capa } from './Capa';
import { useEscape } from './Dialogos';
import { EtiquetaEdicion } from './Edicion';
import { EMBLEMA_LOCAL } from './emblemasLocales';
import { IconoRasgo } from './glifos';
import { Ambiente, Papeles, tieneAmbiente } from './homebrew/Ambiente';
import { UI } from './iconos';
import { iconoElegido } from './iconosBg3';
import { ICONO_CLASE } from './iconosJuego';
import { iconoSubclase } from './iconosSubclase';
import { Esquinas, Icono, iniciales } from './piezas';
import { TextoRasgo } from './TablasRasgo';
import { Imagen } from './Imagen';

const PROGRESION = { completo: 'Lanzador completo', medio: 'Medio lanzador', tercio: 'Un tercio de lanzador', pacto: 'Magia de pacto', artifice: 'Medio lanzador', propia: 'espacios propios' };

const normal = (s: string) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** El emblema de la clase: su icono del compendio o, si no carga, el dibujo de la app. */
export function Emblema({ x, tam }: { x: EntradaClase; tam: number }) {
  // La dirección que falló, no un sí o no: al cambiar de clase, la nueva se intenta
  const [fallo, setFallo] = useState<string | null>(null);
  const dibujo = ICONO_CLASE[x.nombre as keyof typeof ICONO_CLASE];
  const url = x.iconoUrl ?? EMBLEMA_LOCAL[x.nombre];
  return (
    <span className="cc-emblema" style={{ width: tam, height: tam }}>
      {url && fallo !== url ? <img src={url} alt="" onError={() => setFallo(url)} /> : dibujo ? <Icono d={dibujo} /> : x.casera ? <IconoRasgo h={{ nombre: x.nombre, tipo: 'clase', icono: x.casera.icono }} tam={tam * 0.7} /> : null}
    </span>
  );
}

// ── Paso 1: la edición ─────────────────────────────────────────────

const EDICIONES_CLASES: { id: Edicion; titulo: string; libro: string; texto: string }[] = [
  { id: '2014', titulo: 'Reglas de 2014', libro: "Player's Handbook (2014) y suplementos", texto: 'La quinta edición clásica, con las subclases de Xanathar, Tasha y el resto de libros de esos años.' },
  { id: '2024', titulo: 'Reglas de 2024', libro: "Player's Handbook (2024) y suplementos", texto: 'La revisión de 2024: subclase a nivel 3, estilos de combate como dotes, maestrías de arma y dones épicos.' },
];

export function ElegirEdicion({ onElegir, onVolver, cuentas }: { onElegir: (e: Edicion) => void; onVolver: () => void; cuentas: Record<Edicion, number> }) {
  return (
    <section className="panel cc-paso" aria-label="Elige la edición">
      <Esquinas />
      <header className="cc-paso-cab">
        <button type="button" className="comp-volver" onClick={onVolver}><Icono d={UI.flecha} size={14} />Volver</button>
        <div><span className="cp-eyebrow">Clases</span><h1>¿Con qué reglas juegas?</h1></div>
      </header>
      <div className="cc-ediciones">
        {EDICIONES_CLASES.map((e) => (
          <button key={e.id} type="button" className="cc-edicion" onClick={() => onElegir(e.id)}>
            <span className="cp-carta-luz" aria-hidden="true" />
            <b className="cc-anio">{e.id}</b>
            <strong>{e.titulo}</strong>
            <small>{e.libro}</small>
            <p>{e.texto}</p>
            <span className="cc-edicion-n">{cuentas[e.id]} clases</span>
          </button>
        ))}
      </div>
    </section>
  );
}

// ── Paso 2: las clases de esa edición ──────────────────────────────

export function ListaClases({ clases, edicion, onElegir, onVolver, onEdicion, autores }: {
  clases: EntradaClase[];
  /** De qué personaje es cada clase homebrew. */
  autores?: Record<string, string>;
  edicion: Edicion;
  onElegir: (x: EntradaClase) => void;
  onVolver: () => void;
  onEdicion: (e: Edicion) => void;
}) {
  return (
    <section className="panel cc-paso" aria-label={`Clases de ${edicion}`}>
      <Esquinas />
      <header className="cc-paso-cab">
        <button type="button" className="comp-volver" onClick={onVolver}><Icono d={UI.flecha} size={14} />Volver</button>
        <div><span className="cp-eyebrow">Reglas de {edicion}</span><h1>Elige una clase</h1></div>
        <div className="cp-opciones cc-cambiar" role="group" aria-label="Edición">
          {(['2014', '2024'] as Edicion[]).map((e) => (
            <button key={e} type="button" className={`br-op ${e === edicion ? 'on' : ''}`} aria-pressed={e === edicion} onClick={() => onEdicion(e)}>{e}</button>
          ))}
        </div>
      </header>
      <div className="cc-rejilla">
        {clases.map((x) => (
          <button key={x.id} type="button" className="cc-carta" onClick={() => onElegir(x)}>
            <Emblema x={x} tam={110} />
            <b>{x.nombre}</b>
            <small>{x.casera ? `Homebrew${autores?.[x.id] ? ` de ${autores[x.id]}` : ''}` : x.ingles}</small>
            <span className="cc-carta-datos">
              <span title="Dado de golpe"><i>Dado</i>d{x.dadoGolpe}</span>
              <span title="Característica principal"><i>Principal</i>{textoPrincipales(x)}</span>
              <span title="Salvaciones"><i>Salv.</i>{x.salvaciones.map((c) => ABREV_CAR[c]).join(' ')}</span>
            </span>
            <span className="cc-carta-pie">{x.subclases?.length ? `${x.subclases.length} ${x.subclases.length === 1 ? 'subclase' : 'subclases'}` : 'Sin subclases'}{x.conjuros ? ` · ${PROGRESION[x.conjuros.progresion].toLowerCase()}` : ''}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

// ── Paso 3: la clase ───────────────────────────────────────────────

/** La tabla por nivel: competencia, rasgos y las columnas de la clase (furias, espacios…). */
function Tabla({ x }: { x: EntradaClase }) {
  const cols = x.columnas ?? [];
  return (
    <div className="cl-tabla-caja">
      <table className="cl-tabla">
        <thead><tr><th>Nv</th><th>Comp.</th><th className="izq">Rasgos</th>{cols.map((c) => <th key={c}>{c.replace(/^Espacios de nivel /, '')}</th>)}</tr></thead>
        <tbody>
          {(x.tabla ?? []).map((f) => (
            <tr key={f.nivel}>
              <td>{f.nivel}</td><td>+{f.competencia}</td><td className="izq">{f.rasgos.join(', ')}</td>
              {f.valores.map((v, i) => <td key={i}>{v}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {cols.some((c) => c.startsWith('Espacios de nivel')) && <p className="cl-nota">Las columnas con un número son los espacios de conjuro de ese nivel.</p>}
    </div>
  );
}


/** Para elegir desde la ventana (el creador de personajes): lo elegido, cuántas, por qué una no se puede coger. */
export interface SeleccionOpciones {
  elegidos: string[];
  max: number;
  bloqueado?: (o: OpcionClase) => string | undefined;
  onCambio: (nombres: string[]) => void;
}

/**
 * Ventana con todas las opciones de una elección; cada una despliega su texto al pulsarla. En el compendio solo se
 * consultan; con `seleccion` (el creador) cada una lleva su botón para elegirla.
 */
export function VentanaOpciones({ e, clase, nivel, onCerrar, seleccion }: { e: EleccionClase; clase: string; nivel?: number; onCerrar: () => void; seleccion?: SeleccionOpciones }) {
  const [texto, setTexto] = useState('');
  const [abiertas, setAbiertas] = useState<string[]>([]);
  const [hasta, setHasta] = useState<number | null>(null);
  const opciones = e.opciones ?? [];
  const niveles = [...new Set(opciones.map((o) => o.nivel ?? 1))].sort((a, b) => a - b);
  const q = normal(texto);
  const visibles = opciones.filter((o) => (!q || normal(`${o.nombre} ${o.descripcion}`).includes(q)) && (hasta == null || (o.nivel ?? 1) <= hasta));
  const alternar = (n: string) => setAbiertas((l) => (l.includes(n) ? l.filter((x) => x !== n) : [...l, n]));
  // Con la pila de Escape: dentro del creador, Escape cierra solo esta ventana
  useEscape(onCerrar);
  const porNivel = Object.entries(e.porNivel);
  const elegir = (o: OpcionClase) => {
    if (!seleccion) return;
    const { elegidos, max, onCambio } = seleccion;
    if (elegidos.includes(o.nombre)) onCambio(elegidos.filter((x) => x !== o.nombre));
    else if (seleccion.bloqueado?.(o)) return;
    else if (max === 1) onCambio([o.nombre]);
    else if (elegidos.length < max) onCambio([...elegidos, o.nombre]);
  };

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="co-t" className="panel dialogo co">
        <Esquinas />
        <header className="co-cab">
          <div>
            <span className="cp-eyebrow">{clase}{nivel ? ` · nivel ${nivel}` : ''}</span>
            <h2 id="co-t">{e.nombre}</h2>
            {porNivel.length > 0 && (
              <p className="co-ritmo">
                {porNivel.map(([nv, n]) => <span key={nv}><b>{n}</b> a nivel {nv}</span>)}
              </p>
            )}
          </div>
          {seleccion ? (
            <div className="co-sel">
              <span className={`co-sel-cuenta ${seleccion.elegidos.length === seleccion.max ? 'ok' : ''}`}>Elegidas <b>{seleccion.elegidos.length} / {seleccion.max}</b></span>
              <button type="button" className="cv-elige" onClick={onCerrar}>Listo</button>
            </div>
          ) : <button type="button" className="ibtn" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>}
        </header>
        <div className="co-barra">
          <label className="comp-buscar">
            <span className="sr-only">Buscar opción</span>
            <Icono d={UI.lupa} size={18} />
            <input type="search" placeholder={`Buscar entre ${opciones.length}…`} value={texto} onChange={(ev) => setTexto(ev.target.value)} autoFocus />
          </label>
          {niveles.length > 1 && (
            <div className="cp-opciones br-medallas" role="group" aria-label="Disponibles hasta el nivel">
              <span className="br-titulo">Hasta nivel</span>
              <button type="button" className={`br-op ${hasta == null ? 'on' : ''}`} onClick={() => setHasta(null)}>Todas</button>
              {niveles.map((n) => <button key={n} type="button" className={`br-op ${hasta === n ? 'on' : ''}`} onClick={() => setHasta(n)}>{n}</button>)}
            </div>
          )}
          <span className="co-cuenta">{visibles.length} de {opciones.length}</span>
          <button type="button" className="comp-quitar" onClick={() => setAbiertas(abiertas.length ? [] : visibles.map((o) => o.nombre))}>{abiertas.length ? 'Plegar todas' : 'Desplegar todas'}</button>
        </div>
        <ul className="co-lista">
          {visibles.map((o) => (
            <Opcion
              key={o.nombre} o={o} abierta={abiertas.includes(o.nombre)} onClick={() => alternar(o.nombre)}
              eleccion={seleccion && {
                on: seleccion.elegidos.includes(o.nombre),
                motivo: seleccion.bloqueado?.(o),
                lleno: seleccion.max > 1 && seleccion.elegidos.length >= seleccion.max,
                onElegir: () => elegir(o),
              }}
            />
          ))}
          {!visibles.length && <li className="comp-nada">Ninguna opción coincide.</li>}
        </ul>
      </section>
    </Capa>
  );
}

function Opcion({ o, abierta, onClick, eleccion }: {
  o: OpcionClase; abierta: boolean; onClick: () => void;
  eleccion?: { on: boolean; motivo?: string; lleno: boolean; onElegir: () => void };
}) {
  const motivo = eleccion && !eleccion.on ? eleccion.motivo : undefined;
  const bloq = !!eleccion && !eleccion.on && (!!eleccion.motivo || eleccion.lleno);
  return (
    <li className={`co-op ${abierta ? 'abierta' : ''} ${eleccion?.on ? 'on' : ''} ${motivo ? 'bloq' : ''}`}>
      <div className="co-op-fila">
        <button type="button" className="co-op-cab" aria-expanded={abierta} onClick={onClick}>
          <span className="co-op-nv" title={o.nivel ? `Desde nivel ${o.nivel}` : 'Desde el principio'}>{o.nivel ?? '—'}</span>
          <span className="co-op-txt">
            <b>{o.nombre}</b>
            {(motivo ?? o.prerrequisito) && <small>{motivo ?? o.prerrequisito}</small>}
          </span>
          <Icono d={UI.flecha} size={12} />
        </button>
        {eleccion && (
          <button
            type="button" className={`co-op-elegir ${eleccion.on ? 'on' : ''}`} aria-pressed={eleccion.on} disabled={bloq}
            title={motivo ?? (bloq ? 'Ya has elegido todas: quita una antes' : undefined)}
            onClick={eleccion.onElegir}
          >
            {eleccion.on ? '✓ Elegida' : 'Elegir'}
          </button>
        )}
      </div>
      {abierta && (
        <div className="co-op-cuerpo">
          <TextoRasgo texto={o.descripcion} />
          {o.libro && <span className="cl-libro">{o.libro}</span>}
        </div>
      )}
    </li>
  );
}

/** Un rasgo: nombre y el principio del texto; al pulsarlo se lee entero. */
function Rasgo({ r, abierto, onClick, eleccion, onOpciones, onSubclase }: {
  r: RasgoClase;
  abierto: boolean;
  onClick: () => void;
  eleccion?: EleccionClase;
  onOpciones?: () => void;
  onSubclase?: () => void;
}) {
  return (
    <article className={`cv-rasgo ${abierto ? 'abierto' : ''} ${r.deSubclase ? 'de-sub' : ''} ${r.mejora ? 'mejora' : ''}`}>
      <button type="button" className="cv-rasgo-cab" aria-expanded={abierto} onClick={onClick}>
        <b>{r.nombre}</b>
        {r.mejora && <em>Mejora</em>}
        {r.deSubclase && <em>Subclase</em>}
        <Icono d={UI.flecha} size={12} />
      </button>
      {abierto ? (
        <div className="cv-rasgo-txt"><TextoRasgo texto={r.descripcion} /></div>
      ) : (
        r.descripcion && <p className="cv-rasgo-resumen" onClick={onClick}>{r.descripcion.split('\n\n')[0]}</p>
      )}
      {(eleccion?.opciones?.length || onSubclase) && (
        <div className="cv-rasgo-acc">
          {eleccion?.opciones?.length ? (
            <button type="button" className="cv-elige" onClick={onOpciones}>
              <Icono d={UI.estrella} size={16} />Ver las {eleccion.opciones.length} opciones de {eleccion.nombre}
            </button>
          ) : null}
          {onSubclase && <button type="button" className="cv-elige sec" onClick={onSubclase}>Ver las subclases</button>}
        </div>
      )}
    </article>
  );
}

/** Lo que da cada nivel, del 1 al 20 (o los que tengan algo, en una subclase). */
function Niveles({ rasgos, elecciones, tabla, columnas, clase, soloConRasgos, onSubclases }: {
  rasgos: RasgoClase[];
  elecciones: EleccionClase[];
  tabla?: EntradaClase['tabla'];
  columnas?: string[];
  clase: string;
  soloConRasgos?: boolean;
  onSubclases?: () => void;
}) {
  const [abiertos, setAbiertos] = useState<string[]>([]);
  const [opciones, setOpciones] = useState<{ e: EleccionClase; nivel: number } | null>(null);
  const refs = useRef<Record<number, HTMLElement | null>>({});
  const niveles = Array.from({ length: 20 }, (_, i) => i + 1).filter((n) => !soloConRasgos || rasgos.some((r) => r.nivel === n));
  const conEleccion = (n: number) => elecciones.filter((e) => e.porNivel[n] != null);
  const alternar = (k: string) => setAbiertos((l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k]));
  const todas = rasgos.map((r, i) => `${r.nivel}:${i}`);

  return (
    <div className="cv-niveles">
      {opciones && <VentanaOpciones e={opciones.e} clase={clase} nivel={opciones.nivel} onCerrar={() => setOpciones(null)} />}
      <nav className="cv-rail" aria-label="Ir al nivel">
        {niveles.map((n) => {
          const algo = rasgos.some((r) => r.nivel === n);
          return (
            <button key={n} type="button" className={`cv-rail-n ${algo ? 'algo' : ''} ${conEleccion(n).length ? 'elige' : ''}`} onClick={() => refs.current[n]?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
              {n}
            </button>
          );
        })}
        <button type="button" className="cv-rail-todo" title={abiertos.length ? 'Plegar todos los rasgos' : 'Desplegar todos los rasgos'} onClick={() => setAbiertos(abiertos.length ? [] : todas)}>
          <Icono d={UI.ordenar} size={16} />
        </button>
      </nav>
      <div className="cv-scroll">
        {niveles.map((n) => {
          const fila = tabla?.[n - 1];
          const anterior = tabla?.[n - 2];
          // Solo lo que cambia respecto al nivel anterior, para que se vea qué sube
          const cambios = (columnas ?? []).map((c, i) => ({ c, v: fila?.valores[i] ?? '—', antes: anterior?.valores[i] }))
            .filter((x) => x.v !== '—' && x.v !== '0' && x.v !== x.antes);
          const deNivel = rasgos.map((r, i) => ({ r, k: `${r.nivel}:${i}` })).filter((x) => x.r.nivel === n);
          const elige = conEleccion(n);
          // Una elección va con el rasgo que la anuncia; si ninguno la nombra, va sola
          const sueltas = elige.filter((e) => !deNivel.some((x) => normal(x.r.nombre).includes(normal(e.nombre).replace(/s$/, ''))));
          return (
            <section key={n} ref={(el) => { refs.current[n] = el; }} className={`cv-nivel ${deNivel.length ? '' : 'vacio'}`} aria-label={`Nivel ${n}`}>
              <header>
                <span className="cv-nivel-n"><small>Nivel</small>{n}</span>
                {fila && <span className="cv-comp" title="Bonificador de competencia">+{fila.competencia} <small>comp.</small></span>}
                {cambios.length > 0 && (
                  <ul className="cv-cambios">
                    {cambios.map((x) => <li key={x.c}><small>{x.c.replace(/^Espacios de nivel (\d)$/, 'Espacios nv $1')}</small>{x.v}</li>)}
                  </ul>
                )}
              </header>
              <div className="cv-rasgos">
                {deNivel.map(({ r, k }, i) => {
                  // Cada elección, solo en el primer rasgo del nivel que la nombra
                  const nombra = (x: RasgoClase, q: EleccionClase) => normal(x.nombre).includes(normal(q.nombre).replace(/s$/, ''));
                  const e = elige.find((q) => nombra(r, q) && !deNivel.slice(0, i).some((y) => nombra(y.r, q)));
                  return (
                    <Rasgo
                      key={k} r={r} abierto={abiertos.includes(k)} onClick={() => alternar(k)} eleccion={e}
                      onOpciones={e ? () => setOpciones({ e, nivel: n }) : undefined} onSubclase={r.deSubclase ? onSubclases : undefined}
                    />
                  );
                })}
                {sueltas.filter((e) => e.opciones?.length).map((e) => (
                  <button key={e.nombre} type="button" className="cv-mas" onClick={() => setOpciones({ e, nivel: n })}>
                    <Icono d={UI.estrella} size={16} /><span><b>{e.nombre}</b> · tienes {e.porNivel[n]}</span><small>Ver opciones</small>
                  </button>
                ))}
                {!deNivel.length && !sueltas.length && <p className="cv-nada">Sin rasgos nuevos.</p>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** La insignia de una subclase (iconosSubclase.ts); nada si no tiene. */
function Insignia({ s, tam }: { s: SubclaseCompendio; tam: number }) {
  const url = s.casera ? s.iconoUrl ?? iconoElegido(s.icono) : iconoSubclase(s.nombre);
  return <Imagen className="cv-insignia" src={url} alt="" width={tam} height={tam} loading="lazy" draggable={false} siFalla={null} />;
}

function Subclases({ x }: { x: EntradaClase }) {
  const subs = x.subclases ?? [];
  const [id, setId] = useState(subs[0]?.id);
  const s = subs.find((q) => q.id === id) ?? subs[0];
  return (
    <div className="cv-subs">
      <ul className="cv-subs-lista">
        {subs.map((q) => (
          <li key={q.id}>
            <button type="button" className={`cv-sub ${q.id === s?.id ? 'on' : ''}`} aria-pressed={q.id === s?.id} onClick={() => setId(q.id)}>
              <Insignia s={q} tam={46} /><b>{q.nombre}</b><small>{q.libro}</small>
            </button>
          </li>
        ))}
      </ul>
      {s && <SubclaseVista key={s.id} s={s} clase={x.nombre} />}
    </div>
  );
}

function SubclaseVista({ s, clase }: { s: SubclaseCompendio; clase: string }) {
  return (
    <div className="cv-sub-vista">
      <header className="cv-sub-cab">
        <Insignia s={s} tam={92} />
        <h2>{s.nombre}</h2>
        <span className="cl-libro">{s.libro}</span>
        {s.ambiente && <Ambiente a={s.ambiente} />}
        {s.conjuros && <p className="cl-sub-conj">{s.conjuros}</p>}
      </header>
      <Niveles rasgos={s.rasgos} elecciones={s.elecciones ?? []} clase={`${clase} · ${s.corto}`} soloConRasgos />
    </div>
  );
}

function AnadirClase({ x, personajeActivo }: { x: EntradaClase; personajeActivo: string | null }) {
  const { estado, rol, anadirCompendio } = useCofre();
  const avisar = useAvisar();
  const [pjDm, setPjDm] = useState<string | null>(null);
  const esJugador = rol?.tipo === 'jugador';
  const pjId = esJugador ? rol.personajeId : pjDm ?? personajeActivo ?? estado.personajes[0]?.id ?? '';
  const p = estado.personajes.find((q) => q.id === pjId);
  const sinPermiso = motivoSinPermiso(estado, rol);
  if (sinPermiso) return <p className="ayuda">{sinPermiso}</p>;
  const ya = !!p && tieneEntrada(estado, p.id, x);
  const anadir = () => {
    if (!p) return;
    const m = anadirCompendio(p.id, x);
    avisar(m ?? `${x.nombre} añadido a ${primerNombre(p.nombre)}`, !!m);
  };
  return (
    <div className="cv-anadir">
      {!esJugador && estado.personajes.length > 0 && (
        <div className="comp-para" role="radiogroup" aria-label="Personaje al que se añade">
          {estado.personajes.map((q) => (
            <button key={q.id} type="button" role="radio" aria-checked={q.id === pjId} className={q.id === pjId ? 'on' : ''} title={q.nombre} onClick={() => setPjDm(q.id)}>
              <span className="comp-retrato" style={{ '--pj': q.color } as CSSProperties}><Imagen src={q.imagenUrl} alt="" siFalla={iniciales(q.nombre)} /></span>{primerNombre(q.nombre)}
            </button>
          ))}
        </div>
      )}
      <button type="button" className="comp-cta" disabled={!p || ya} onClick={anadir}>
        {ya ? <><Icono d={UI.check} size={18} />{esJugador ? 'Ya la tienes' : 'Ya la tiene'}</> : esJugador ? 'Añadir a mi ficha' : `Añadir a la ficha de ${p ? primerNombre(p.nombre) : '…'}`}
      </button>
      <p className="ayuda">Se suma a sus clases a nivel 1. Los PV máximos no cambian solos.</p>
    </div>
  );
}

export function VistaClase({ x, onVolver, volver = 'Volver a las clases', fijada = false, onFijar, personajeActivo }: {
  x: EntradaClase;
  onVolver: () => void;
  volver?: string;
  fijada?: boolean;
  onFijar?: (id: string) => void;
  personajeActivo: string | null;
}) {
  const conHistoria = tieneAmbiente(x.casera);
  const [vista, setVista] = useState<'historia' | 'niveles' | 'subclases' | 'tabla'>(conHistoria ? 'historia' : 'niveles');
  const comp = x.competencias;
  const elecciones = useMemo(() => x.elecciones ?? [], [x]);
  const pestana = (id: typeof vista, texto: string, n?: number) => (
    <button type="button" role="tab" aria-selected={vista === id} className={vista === id ? 'on' : ''} onClick={() => setVista(id)}>
      {texto}{n != null && <span className="cl-cuenta">{n}</span>}
    </button>
  );
  return (
    <section className="panel cv" aria-label={x.nombre}>
      <Esquinas />
      <aside className="cv-lado">
        <button type="button" className="comp-volver" onClick={onVolver}><Icono d={UI.flecha} size={14} />{volver}</button>
        <div className="cv-id">
          <Emblema x={x} tam={130} />
          <h1>{x.nombre}</h1>
          <span className="cv-ingles">{x.ingles} {!x.casera && <EtiquetaEdicion edicion={x.version} />}</span>
          {x.casera ? <Papeles c={x.casera} /> : onFijar && <BotonFijar x={x as EntradaCompendio} fijada={fijada} onFijar={onFijar} conTexto />}
        </div>
        <dl className="cv-datos">
          <div><dt>Dado de golpe</dt><dd>d{x.dadoGolpe}</dd></div>
          <div><dt>Principal</dt><dd>{textoPrincipales(x)}</dd></div>
          <div><dt>Salvaciones</dt><dd>{x.salvaciones.map((c) => ABREV_CAR[c]).join(' · ')}</dd></div>
          {x.nivelSubclase && !!x.subclases?.length && <div><dt>Subclase</dt><dd>Nivel {x.nivelSubclase}</dd></div>}
          {x.conjuros && <div className="ancho"><dt>Conjuros</dt><dd>{ABREV_CAR[x.conjuros.caracteristica]} · {PROGRESION[x.conjuros.progresion]}</dd></div>}
          {x.multiclase && <div className="ancho"><dt>Multiclase</dt><dd>{x.multiclase}</dd></div>}
        </dl>
        <div className="cv-bloques">
          {comp && (comp.armaduras.length > 0 || comp.armas.length > 0 || comp.herramientas.length > 0) && (
            <section><h3 className="k">Competencias</h3>
              <ul className="cv-lista">
                {comp.armaduras.length > 0 && <li><b>Armaduras</b>{comp.armaduras.join(', ')}</li>}
                {comp.armas.length > 0 && <li><b>Armas</b>{comp.armas.join(', ')}</li>}
                {comp.herramientas.length > 0 && <li><b>Herramientas</b>{comp.herramientas.join(', ')}</li>}
              </ul>
            </section>
          )}
          {comp && comp.habilidades.elige > 0 && (
            <section><h3 className="k">Habilidades · elige {comp.habilidades.elige}</h3>
              <div className="cv-chips">{(comp.habilidades.de.length ? comp.habilidades.de.map((h) => NOMBRE_HAB[h]) : ['Cualquiera']).map((h) => <span key={h}>{h}</span>)}</div>
            </section>
          )}
          {elecciones.length > 0 && (
            <section><h3 className="k">Se elige por el camino</h3>
              <ul className="cv-lista">
                {elecciones.map((e) => <li key={e.nombre}><b>{e.nombre}</b>desde nivel {Object.keys(e.porNivel)[0]}{e.opciones ? ` · ${e.opciones.length} opciones` : ''}</li>)}
              </ul>
            </section>
          )}
          {x.equipo && x.equipo.length > 0 && (
            <section><h3 className="k">Equipo inicial</h3>
              <ul className="cv-lista">{x.equipo.map((e, i) => <li key={i}>{e}</li>)}</ul>
            </section>
          )}
        </div>
        {x.casera ? <p className="ayuda">Para jugarla: «Traer una» al crear el personaje, al subir de nivel o en el homebrew de su ficha.</p> : <AnadirClase x={x} personajeActivo={personajeActivo} />}
      </aside>

      <div className="cv-main">
        <nav className="cl-pestanas cv-pestanas" role="tablist" aria-label="Apartados de la clase">
          {conHistoria && pestana('historia', 'Quiénes son')}
          {pestana('niveles', 'Nivel a nivel')}
          {(!x.casera || !!x.subclases?.length) && pestana('subclases', x.tituloSubclase ? `Subclases · ${x.tituloSubclase}` : 'Subclases', x.subclases?.length)}
          {pestana('tabla', 'Tabla')}
          {x.wiki && <a className="cv-5e" href={x.wiki} target="_blank" rel="noreferrer noopener">Ver en 5etools</a>}
        </nav>
        {vista === 'historia' && x.casera && <div className="cv-historia"><Ambiente a={x.casera} /></div>}
        {vista === 'niveles' && (
          <Niveles rasgos={x.rasgos ?? []} elecciones={elecciones} tabla={x.tabla} columnas={x.columnas} clase={x.nombre} onSubclases={() => setVista('subclases')} />
        )}
        {vista === 'subclases' && <Subclases x={x} />}
        {vista === 'tabla' && <div className="cv-tabla"><Tabla x={x} /></div>}
      </div>
    </section>
  );
}
