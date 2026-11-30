// El tablero virtual (A5.1, a lo Baldur's Gate 3): el mapa ocupa toda la pantalla y es lo que manda; lo demás va en
// sus bordes, sin ventanas. Arriba, la cinta de iniciativa, que solo aparece mientras hay combate; a la izquierda, el
// grupo en columna de tokens, encima del mapa, y un clic lleva a la ficha; abajo, la barra de mano incrustada en el
// borde (se pliega). La navegación de la Mesa (solo iconos) y las herramientas del mapa van en dos pestañas retráctiles
// del borde izquierdo, cerradas de entrada. Los ajustes del mapa, en su esquina de arriba.
// Todos los retratos son el mismo componente, el token (ui/Token.tsx): la vida y la CA van dentro de él.
// Lo que recuerda cada navegador (barra plegada, cuadrícula) está en domain/mesaPaneles.ts.

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { actorDe, type Actor } from '../../domain/actor';
import { espaciosDe } from '../../domain/conjuros';
import { espaciosDeObjetos } from '../../domain/conjurosObjeto';
import { puedeVerDocumento } from '../../domain/diario';
import { edicionPj } from '../../domain/ediciones';
import { herramientasDe } from '../../domain/herramientas';
import { ordenVisible } from '../../domain/iniciativa';
import { altoBarra, alternarPanel, leerPaneles, ordenDesdeTurno, type Paneles } from '../../domain/mesaPaneles';
import type { Personaje } from '../../domain/tipos';
import { modoVidaPorDefecto } from '../../domain/vidaToken';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { useChat } from '../chatCtx';
import { CasillaEspacios } from '../EspaciosConjuro';
import { imagenCondicion } from '../IconoCondicion';
import { IconoAccion } from '../IconoAccion';
import { ICONOS, UI } from '../iconos';
import { JUEGO } from '../iconosJuego';
import { useLienzo } from '../lienzo';
import { Icono } from '../piezas';
import { Token } from '../Token';

const CLAVE = 'cofre:mesa-paneles';
const leer = () => { try { return localStorage.getItem(CLAVE); } catch { return null; } };
const guardar = (v: Paneles) => { try { localStorage.setItem(CLAVE, JSON.stringify(v)); } catch { /* solo esta sesión */ } };

/** Lo que llevará el mapa cuando se construya (Listado B). */
const PLAN_TABLERO = [
  'El mapa de fondo, elegido de «Mapas», con su cuadrícula en pies',
  'Fichas de personajes y criaturas que se mueven casilla a casilla',
  'Niebla de guerra: cada uno ve lo que ve su personaje',
  'Medir distancias y plantillas de área de los conjuros',
];

type Cajon = 'navegacion' | 'herramientas' | null;

interface Props {
  esDm: boolean;
  /** La tira de iconos de la pestaña de navegación: las secciones de la Mesa, el cofre, la campaña y los ajustes. */
  navegacion: ReactNode;
  onCofre: () => void;
  /** Abre la ficha individual de un personaje (en el cofre). */
  onVerFicha: (id: string) => void;
  /** Para el Máster: abrir los mapas de la campaña. */
  onMapas?: () => void;
}

export function EsqueletoMesa({ esDm, navegacion, onCofre, onVerFicha, onMapas }: Props) {
  const [paneles, setPaneles] = useState<Paneles>(() => leerPaneles(leer()));
  useEffect(() => guardar(paneles), [paneles]);
  const [cajon, setCajon] = useState<Cajon>(null);
  const { compacto } = useLienzo();
  const barra = altoBarra(paneles, compacto);
  const alternarCajon = (c: Exclude<Cajon, null>) => setCajon((x) => (x === c ? null : c));

  // Escape cierra la pestaña abierta (si no hay un diálogo encima que lo use antes)
  useEffect(() => {
    if (!cajon) return;
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) setCajon(null); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [cajon]);

  return (
    <section className={`mesa-tv ${compacto ? 'compacta' : ''}`} aria-label="Tablero virtual" style={{ '--barra': `${barra}px` } as CSSProperties}>
      <div className={`mesa-tv-mapa ${paneles.cuadricula ? 'con-cuadricula' : ''}`} data-boceto="true">
        <div className="mesa-tv-aviso">
          <span className="mesa-eyebrow">En construcción</span>
          <h2>El mapa irá aquí</h2>
          <ul>{PLAN_TABLERO.map((t) => <li key={t}>{t}</li>)}</ul>
          <p className="mesa-pista">{esDm ? 'Tus herramientas de Máster están en la pestaña de la izquierda.' : 'Cuando el Máster monte el tablero, la partida se verá aquí.'}</p>
        </div>
        <AjustesMapa esDm={esDm} paneles={paneles} onAlternar={(id) => setPaneles((p) => alternarPanel(p, id))} onMapas={onMapas} />
      </div>

      <CintaIniciativa esDm={esDm} />
      <ColumnaGrupo esDm={esDm} onVerFicha={onVerFicha} />

      {/* Las dos pestañas retráctiles del borde izquierdo: la navegación y las herramientas del mapa */}
      <div className="mesa-tv-pestanas">
        <button type="button" className={`mesa-tv-pestana ${cajon === 'navegacion' ? 'on' : ''}`} aria-expanded={cajon === 'navegacion'} aria-controls="mesa-cajon-nav"
          title={cajon === 'navegacion' ? 'Cerrar la navegación' : 'Navegación'} onClick={() => alternarCajon('navegacion')}>
          <Icono d={UI.menu} size={20} />
        </button>
        <button type="button" className={`mesa-tv-pestana ${cajon === 'herramientas' ? 'on' : ''}`} aria-expanded={cajon === 'herramientas'} aria-controls="mesa-cajon-herr"
          title={cajon === 'herramientas' ? 'Cerrar las herramientas del mapa' : 'Herramientas del mapa'} onClick={() => alternarCajon('herramientas')}>
          <Icono d={UI.lapiz} size={20} />
        </button>
      </div>
      {cajon === 'navegacion' && (
        <div id="mesa-cajon-nav" className="mesa-tv-cajon nav" role="dialog" aria-label="Navegación de la Mesa">
          {navegacion}
        </div>
      )}
      {cajon === 'herramientas' && (
        <div id="mesa-cajon-herr" className="mesa-tv-cajon herr" role="dialog" aria-label="Herramientas del mapa">
          <HerramientasMapa esDm={esDm} />
        </div>
      )}

      <BarraDeMano esDm={esDm} abierta={paneles.barra} compacto={compacto} onAlternar={() => setPaneles((p) => alternarPanel(p, 'barra'))} onCofre={onCofre} />
    </section>
  );
}

/** Un icono de las tiras de las pestañas, con su nombre en un letrero al pasar el ratón. */
export function ItemIcono({ tip, children, className = '' }: { tip: string; children: ReactNode; className?: string }) {
  return <span className={`mesa-ic-item ${className}`} data-tip={tip}>{children}</span>;
}

/** El botón de los ajustes del mapa, en su esquina de arriba a la derecha, con su desplegable. */
function AjustesMapa({ esDm, paneles, onAlternar, onMapas }: { esDm: boolean; paneles: Paneles; onAlternar: (id: 'cuadricula') => void; onMapas?: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const ancla = useRef<HTMLDivElement>(null);
  const [completa, setCompleta] = useState(() => typeof document !== 'undefined' && !!document.fullscreenElement);
  useEffect(() => {
    const f = () => setCompleta(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  }, []);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: PointerEvent) => { if (!ancla.current?.contains(e.target as Node)) setAbierto(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(false); };
    window.addEventListener('pointerdown', fuera);
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointerdown', fuera); window.removeEventListener('keydown', esc); };
  }, [abierto]);
  const pantallaCompleta = () => {
    const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
    p?.catch(() => { /* el navegador no deja: no pasa nada */ });
  };
  return (
    <div className="mesa-tv-ajustes" ref={ancla}>
      <button type="button" className={`mesa-tv-redondo ${abierto ? 'on' : ''}`} aria-expanded={abierto} aria-haspopup="true" title="Ajustes del mapa" onClick={() => setAbierto((v) => !v)}>
        <Icono d={UI.engranaje} size={20} />
      </button>
      {abierto && (
        <div className="mesa-tv-menu" role="menu" aria-label="Ajustes del mapa">
          <span className="mesa-eyebrow">Ajustes del mapa</span>
          <button type="button" role="menuitemcheckbox" aria-checked={paneles.cuadricula} onClick={() => onAlternar('cuadricula')}>
            <span className={`mesa-tv-check ${paneles.cuadricula ? 'on' : ''}`} aria-hidden="true" />Cuadrícula
          </button>
          <button type="button" role="menuitemcheckbox" aria-checked={completa} onClick={pantallaCompleta}>
            <span className={`mesa-tv-check ${completa ? 'on' : ''}`} aria-hidden="true" />Pantalla completa
          </button>
          {esDm && onMapas && (
            <button type="button" role="menuitem" onClick={() => { setAbierto(false); onMapas(); }}>
              <Icono d={UI.mapa} size={16} />Elegir el mapa…
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Las condiciones de un actor, con sus iconos (las que no tienen icono, por su nombre). */
function Condiciones({ a, max = 6, tam = 22 }: { a: Actor; max?: number; tam?: number }) {
  const todas = [...a.condiciones, ...(a.agotamiento > 0 ? [`Agotamiento ${a.agotamiento}`] : [])];
  if (!todas.length) return null;
  const vistas = todas.slice(0, max);
  return (
    <span className="mesa-conds" aria-label={`Condiciones: ${todas.join(', ')}`} style={{ '--ic': `${tam}px` } as CSSProperties}>
      {vistas.map((c) => {
        const img = imagenCondicion(c);
        return img
          ? <img key={c} src={img} alt="" title={c} draggable={false} />
          : <span key={c} className="mesa-cond-txt" title={c}>{c.slice(0, 2)}</span>;
      })}
      {todas.length > max && <span className="mesa-cond-txt" title={todas.slice(max).join(', ')}>+{todas.length - max}</span>}
    </span>
  );
}

/**
 * La cinta de iniciativa, arriba y en medio, sobre el mapa. Solo existe mientras hay combate: sin él no queda ni el
 * hueco. Empieza por quien actúa; los que ya actuaron esta ronda van al final, tras la marca de la ronda siguiente.
 */
function CintaIniciativa({ esDm }: { esDm: boolean }) {
  const { estado, pasarTurno } = useCofre();
  const avisar = useAvisar();
  const { compacto } = useLienzo();
  const enc = estado.encuentro;
  const orden = ordenVisible(estado, esDm);
  if (!enc || orden.length === 0) return null;
  const turno = enc.activo ? enc.turno : null;
  const atras = () => { const error = pasarTurno(-1); if (error) avisar(error, true); };
  const cinta = ordenDesdeTurno(orden, turno);
  return (
    <div className="mesa-tv-ini" role="region" aria-label="Orden de iniciativa">
      <div className="mesa-ronda" title={enc.activo ? `Ronda ${enc.ronda}` : 'Aún no ha empezado'}>
        <span>Ronda</span><b>{enc.activo ? enc.ronda : '–'}</b>
      </div>
      {esDm && enc.activo && (
        <button type="button" className="mesa-tv-redondo chico" onClick={atras} title="Volver al turno anterior" aria-label="Volver al turno anterior">
          <svg viewBox="0 0 24 24" aria-hidden="true" className="mesa-flecha"><path d="M15 6l-6 6 6 6" /></svg>
        </button>
      )}
      <ol className="mesa-tv-ini-lista">
        {cinta.map(({ item: p, vuelta }, i) => {
          const a = actorDe(estado, p.id);
          if (!a) return null;
          const pj = estado.personajes.find((x) => x.id === p.id);
          const actua = !!turno && turno === p.id;
          const oculta = !pj && !!estado.instancias?.find((x) => x.id === p.id)?.oculta;
          const marca = vuelta && !cinta[i - 1]?.vuelta;
          const tam = compacto ? (actua ? 52 : 42) : (actua ? 70 : 54);
          return (
            <li key={p.id} className={`${actua ? 'turno' : ''} ${oculta ? 'oculta' : ''}`} aria-current={actua ? 'step' : undefined} title={`${a.nombre}${oculta ? ' · oculta' : ''}`}>
              {marca && <span className="mesa-tv-ini-ronda" title={`Ronda ${enc.ronda + 1}`} data-n={enc.ronda + 1}>{enc.ronda + 1}</span>}
              <Token nombre={a.nombre} imagen={a.imagenUrl} color={pj?.color} tam={tam} pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales}
                modoVida={modoVidaPorDefecto({ esDm, esPersonaje: !!pj })} ca={pj || esDm ? a.ca : undefined}
                bando={pj ? 'aliado' : 'enemigo'} turno={actua} caido={a.caido} marca={p.iniciativa} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** El grupo, en columna de tokens a la izquierda y encima del mapa, con sus condiciones al lado. Cada uno lleva a su ficha. */
function ColumnaGrupo({ esDm, onVerFicha }: { esDm: boolean; onVerFicha: (id: string) => void }) {
  const { estado } = useCofre();
  const { compacto } = useLienzo();
  if (estado.personajes.length === 0) return null;
  const enc = estado.encuentro;
  const turno = enc?.activo ? enc.turno : null;
  return (
    <ul className="mesa-tv-grupo" aria-label="El grupo">
      {estado.personajes.map((p) => {
        const a = actorDe(estado, p.id);
        if (!a) return null;
        return (
          <li key={p.id}>
            <button type="button" onClick={() => onVerFicha(p.id)} title={`${p.nombre} · abrir su ficha`}>
              <Token nombre={p.nombre} imagen={p.imagenUrl} color={p.color} tam={compacto ? 52 : 66} pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales}
                modoVida={modoVidaPorDefecto({ esDm, esPersonaje: true })} ca={a.ca} turno={turno === p.id} caido={a.caido} />
            </button>
            <Condiciones a={a} max={compacto ? 2 : 4} tam={compacto ? 16 : 20} />
          </li>
        );
      })}
    </ul>
  );
}

/** Las herramientas del mapa: llegan con el tablero (B1). El registro sí funciona ya. */
function HerramientasMapa({ esDm }: { esDm: boolean }) {
  const { estado } = useCofre();
  const chat = useChat();
  const usaRegistro = herramientasDe(estado).registro;
  const futuras: { t: string; d: string; dm?: boolean }[] = [
    { t: 'Seleccionar', d: UI.mano },
    { t: 'Medir', d: UI.radar },
    { t: 'Dibujar', d: UI.lapiz },
    { t: 'Señalar', d: UI.chincheta },
    { t: 'Niebla', d: UI.ojo, dm: true },
  ];
  return (
    <div className="mesa-herr-lienzo" role="toolbar" aria-label="Herramientas del mapa" aria-orientation="vertical">
      {futuras.filter((f) => !f.dm || esDm).map((f) => (
        <ItemIcono key={f.t} tip={`${f.t} (llega con el tablero)`}>
          <button type="button" className="mesa-boton" disabled aria-label={`${f.t} (llega con el tablero)`}>
            <Icono d={f.d} size={22} />
          </button>
        </ItemIcono>
      ))}
      {usaRegistro && (
        <ItemIcono tip="Registro y chat">
          <button type="button" className={`mesa-boton ${chat.abierto ? 'on' : ''}`} aria-label="Registro y chat" aria-pressed={chat.abierto} onClick={chat.alternar}>
            <Icono d={UI.biblioteca} size={22} />
          </button>
        </ItemIcono>
      )}
    </div>
  );
}

/** El diario, como un icono más de la navegación: abre al lado la lista para leer sin salir de la Mesa. */
export function BotonDiario({ esDm }: { esDm: boolean }) {
  const { estado, rol } = useCofre();
  const [abierto, setAbierto] = useState(false);
  const [ver, setVer] = useState<string | null>(null);
  if (!herramientasDe(estado).diario) return null;
  const mios = rol?.tipo === 'jugador' ? [rol.personajeId] : [];
  const docs = (estado.documentos ?? []).filter((d) => !d.recurso && puedeVerDocumento(d, esDm, mios));
  return (
    <ItemIcono tip="Diario" className={abierto ? 'con-flotante' : ''}>
      <button type="button" className={`mesa-nav-ic ${abierto ? 'on' : ''}`} aria-label="Diario" aria-expanded={abierto} onClick={() => setAbierto((v) => !v)}>
        <Icono d={ICONOS.scroll} size={22} />
      </button>
      {abierto && (
        <section className="mesa-nav-flotante" aria-label="Diario">
          <span className="mesa-eyebrow">Diario</span>
          {docs.length === 0 ? <p className="mesa-vacio">El diario está vacío.</p> : (
            <ul className="mesa-diario">
              {docs.map((d) => (
                <li key={d.id}>
                  <button type="button" aria-expanded={ver === d.id} onClick={() => setVer((v) => (v === d.id ? null : d.id))}>{d.titulo || 'Sin título'}</button>
                  {ver === d.id && <p>{d.texto.length > 600 ? `${d.texto.slice(0, 600)}…` : d.texto}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </ItemIcono>
  );
}

/** Los espacios de conjuro de un personaje, en casillas como las de su pestaña de Conjuros (solo para mirar). */
function Espacios({ p }: { p: Personaje }) {
  const { estado } = useCofre();
  const { niveles, pacto } = espaciosDe(p, espaciosDeObjetos(estado, p), edicionPj(estado, p));
  if (!niveles.length && !pacto) return null;
  return (
    <div className="mb-espacios" role="group" aria-label="Espacios de conjuro">
      {niveles.map((e) => <CasillaEspacios key={e.nivel} nivel={e.nivel} max={e.max} usados={e.usados} extra={e.extra} nombre={`Nivel ${e.nivel}`} />)}
      {pacto && <CasillaEspacios nivel={pacto.nivel} max={pacto.max} usados={pacto.usados} tono="pacto" nombre={`Magia del pacto, nivel ${pacto.nivel}`} />}
    </div>
  );
}

/** Los grupos de huecos de la mano, de dos filas: se llenarán con armas, acciones, conjuros y objetos (A5.9). */
const GRUPOS_HUECOS: { t: string; cols: number }[] = [
  { t: 'Armas', cols: 1 },
  { t: 'Acciones', cols: 3 },
  { t: 'Conjuros', cols: 5 },
  { t: 'Objetos', cols: 2 },
];

/**
 * La barra de mano (A5.9), incrustada en el borde de abajo, a lo BG3: el token (vida y CA dentro) asomando por encima,
 * sus condiciones y su velocidad, acción/adicional/reacción en columna, la mano en dos filas de huecos por grupos, los
 * espacios de conjuro y, a la derecha, Pasar turno y el cofre. Al Máster le enseña a quien le toca. Plegada, queda una
 * franja con el asa y los dos botones.
 */
function BarraDeMano({ esDm, abierta, compacto, onAlternar, onCofre }: { esDm: boolean; abierta: boolean; compacto: boolean; onAlternar: () => void; onCofre: () => void }) {
  const { estado, rol, terminarTurno, pasarTurno } = useCofre();
  const avisar = useAvisar();
  const enc = estado.encuentro;
  const turno = enc?.activo ? enc.turno : null;
  const propio = rol?.tipo === 'jugador' ? estado.personajes.find((p) => p.id === rol.personajeId) : undefined;
  // El Máster ve a quien le toca; un jugador, a su personaje
  const id = propio?.id ?? (esDm ? turno : null);
  const a = id ? actorDe(estado, id) : undefined;
  const pj = id ? estado.personajes.find((p) => p.id === id) : undefined;
  const teToca = !!propio && turno === propio.id;
  const puedePasar = esDm ? !!enc?.activo : teToca;
  const pasar = () => {
    const error = esDm ? pasarTurno(1) : propio ? terminarTurno(propio.id) : null;
    if (error) avisar(error, true);
  };
  const tituloPasar = !enc?.activo ? 'Pasar turno (sin combate)' : puedePasar ? (esDm ? 'Pasar al siguiente turno' : 'Terminar mi turno') : 'Pasar turno (aún no es tu turno)';
  const andar = a?.velocidad.caminar;

  const botones = (
    <div className="mb-mando">
      <button type="button" className={`mb-pasar ${teToca ? 'brilla' : ''}`} disabled={!puedePasar} onClick={pasar} title={tituloPasar} aria-label={esDm ? 'Pasar turno' : 'Terminar mi turno'}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="mesa-reloj-arena"><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9" /></svg>
      </button>
      <button type="button" className="mb-cofre" onClick={onCofre} title="Ir al cofre" aria-label="Ir al cofre">
        <Icono d={JUEGO.cofre} size={20} />
      </button>
    </div>
  );

  return (
    <div className={`mesa-tv-barra ${abierta ? 'abierta' : 'plegada'} ${teToca ? 'te-toca' : ''}`} role="region" aria-label="Barra de mano">
      <button type="button" className="mesa-tv-asa" aria-expanded={abierta} title={abierta ? 'Plegar la barra de mano' : 'Abrir la barra de mano'} onClick={onAlternar}>
        <span>Barra de mano</span>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="mesa-flecha"><path d="M6 15l6-6 6 6" /></svg>
      </button>
      {abierta ? (
        <div className="mesa-tv-barra-cuerpo">
          {a ? (
            <div className="mb-quien" title={`${a.nombre}${teToca ? ' · ¡te toca!' : esDm && !propio ? ' · le toca' : ''}`}>
              <Token nombre={a.nombre} imagen={a.imagenUrl} color={pj?.color} tam={compacto ? 68 : 96} pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales}
                modoVida={modoVidaPorDefecto({ esDm, esPersonaje: !!pj })} ca={a.ca} bando={pj ? 'aliado' : 'enemigo'} turno={teToca || (esDm && !!turno && turno === id)} caido={a.caido} />
              <div className="mb-estado">
                {andar !== undefined && <span className="mb-vel" title="Velocidad"><b>{andar}</b> pies</span>}
                <Condiciones a={a} max={4} tam={20} />
              </div>
            </div>
          ) : (
            <p className="mesa-vacio mb-sin">{esDm ? 'Cuando empiece el combate, aquí verás a quien le toque.' : 'Elige tu personaje para tener su barra de mano.'}</p>
          )}
          <div className="mb-mano">
            <span className="mb-eco" aria-label="Acción, acción adicional y reacción">
              <IconoAccion tipo="accion" tam={22} /><IconoAccion tipo="adicional" tam={22} /><IconoAccion tipo="reaccion" tam={22} />
            </span>
            {!compacto && GRUPOS_HUECOS.map((g) => (
              <span key={g.t} className="mb-grupo" title={`${g.t}: llega pronto`} style={{ '--cols': g.cols } as CSSProperties}>
                {Array.from({ length: g.cols * 2 }, (_, i) => <span key={i} className="mb-hueco" aria-hidden="true" />)}
              </span>
            ))}
          </div>
          {pj && <Espacios p={pj} />}
          {botones}
        </div>
      ) : (
        <div className="mesa-tv-barra-cuerpo plegada">{botones}</div>
      )}
    </div>
  );
}
