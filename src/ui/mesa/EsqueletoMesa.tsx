// El tablero virtual (A5.1, rehecho a lo Baldur's Gate 3): el mapa ocupa toda la pantalla y es lo que manda; lo demás
// va en sus bordes, sin ventanas. Arriba, la cinta de iniciativa, que solo aparece mientras hay combate; a la
// izquierda, el grupo en columna, encima del mapa, cada uno con su vida, su CA y sus condiciones, y un clic lleva a su
// ficha; abajo, la barra de mano incrustada en el borde (se pliega), con los espacios de conjuro como en la pestaña
// de Conjuros y, a la derecha, Pasar turno y el Cofre. La navegación de la Mesa y las herramientas del mapa van en dos
// pestañas retráctiles del borde izquierdo, cerradas de entrada. Los ajustes del mapa, en su esquina de arriba.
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
import { primerNombre } from '../../domain/reglas';
import type { Personaje } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { useChat } from '../chatCtx';
import { CasillaEspacios } from '../EspaciosConjuro';
import { imagenCondicion } from '../IconoCondicion';
import { IconoAccion } from '../IconoAccion';
import { UI } from '../iconos';
import { JUEGO } from '../iconosJuego';
import { useLienzo } from '../lienzo';
import { Icono } from '../piezas';
import { estadoVida } from '../vidaCombate';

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
  /** Lo que lleva la pestaña de navegación: las herramientas de la Mesa y lo que antes iba en la barra de arriba. */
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
      <ColumnaGrupo onVerFicha={onVerFicha} />

      {/* Las dos pestañas retráctiles del borde izquierdo: la navegación y las herramientas del mapa */}
      <div className="mesa-tv-pestanas">
        <button type="button" className={`mesa-tv-pestana ${cajon === 'navegacion' ? 'on' : ''}`} aria-expanded={cajon === 'navegacion'} aria-controls="mesa-cajon-nav"
          title={cajon === 'navegacion' ? 'Cerrar la navegación' : 'Navegación: herramientas de la Mesa, el cofre, la campaña y los ajustes'} onClick={() => alternarCajon('navegacion')}>
          <Icono d={UI.menu} size={20} />
        </button>
        <button type="button" className={`mesa-tv-pestana ${cajon === 'herramientas' ? 'on' : ''}`} aria-expanded={cajon === 'herramientas'} aria-controls="mesa-cajon-herr"
          title={cajon === 'herramientas' ? 'Cerrar las herramientas del mapa' : 'Herramientas del mapa: seleccionar, medir, dibujar…'} onClick={() => alternarCajon('herramientas')}>
          <Icono d={UI.lapiz} size={20} />
        </button>
      </div>
      {cajon === 'navegacion' && (
        <div id="mesa-cajon-nav" className="mesa-tv-cajon nav" role="dialog" aria-label="Navegación de la Mesa">
          {navegacion}
          <DiarioCorto esDm={esDm} />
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

/** Una cinta de cuero de PV (diseno/Combate.dc.html §3). Sin `cifras`, solo el largo y la palabra (lo que ve un jugador de un enemigo). */
function Cinta({ pv, max, temp = 0, cifras }: { pv: number; max: number; temp?: number; cifras: boolean }) {
  const parte = max > 0 ? Math.max(0, Math.min(1, pv / max)) : 0;
  // Sin cifras, a tramos de un cuarto: que no se pueda medir la vida exacta mirando la cinta
  const largo = cifras ? parte : Math.ceil(parte * 4) / 4;
  const tono = parte > 0.5 ? '' : parte > 0.25 ? 'media' : 'baja';
  const tmp = cifras && max > 0 ? Math.min(1 - largo, temp / max) : 0;
  return (
    <div className="mesa-cinta" role="img" aria-label={cifras ? `${pv} de ${max} PV${temp ? `, ${temp} temporales` : ''}` : estadoVida(pv, max).texto} title={cifras ? undefined : estadoVida(pv, max).texto}>
      <div className="tira">
        <div className={`pv ${tono}`} style={{ width: `${largo * 100}%` }} />
        {tmp > 0 && <div className="tmp" style={{ width: `${tmp * 100}%` }} />}
      </div>
      {cifras && <span className="cifra">{pv} / {max}{temp > 0 && <em> +{temp}</em>}</span>}
    </div>
  );
}

function Retrato({ nombre, imagen, color, clase = '' }: { nombre: string; imagen?: string; color?: string; clase?: string }) {
  const iniciales = nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase();
  return (
    <span className={`mesa-ret ${clase}`} style={{ ['--tint' as string]: color ?? '#7a2e22' }}>
      {imagen ? <img src={imagen} alt="" /> : iniciales}
    </span>
  );
}

/** Las condiciones de un actor, con sus iconos (las que no tienen icono, por su nombre). */
function Condiciones({ a, max = 6 }: { a: Actor; max?: number }) {
  const todas = [...a.condiciones, ...(a.agotamiento > 0 ? [`Agotamiento ${a.agotamiento}`] : [])];
  if (!todas.length) return null;
  const vistas = todas.slice(0, max);
  return (
    <span className="mesa-conds" aria-label={`Condiciones: ${todas.join(', ')}`}>
      {vistas.map((c) => {
        const img = imagenCondicion(c);
        return img
          ? <img key={c} src={img} alt="" title={c} width={22} height={22} draggable={false} />
          : <span key={c} className="mesa-cond-txt" title={c}>{c}</span>;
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
          return (
            <li key={p.id} className={`${actua ? 'turno' : ''} ${a.caido ? 'caido' : ''} ${oculta ? 'oculta' : ''} ${pj ? 'pj' : 'enemigo'}`} aria-current={actua ? 'step' : undefined}>
              {marca && <span className="mesa-tv-ini-ronda" title={`Ronda ${enc.ronda + 1}`} data-n={enc.ronda + 1}>{enc.ronda + 1}</span>}
              <span className="mesa-tv-ini-ficha" title={`${a.nombre} · iniciativa ${p.iniciativa}${oculta ? ' · oculta' : ''}`}>
                <Retrato nombre={a.nombre} imagen={a.imagenUrl} color={pj?.color} />
                <b className="ord">{p.iniciativa}</b>
                <Cinta pv={a.pvActual} max={a.pvMax} cifras={!!pj || esDm} />
                <small>{pj ? primerNombre(a.nombre) : a.nombre}</small>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** El grupo, en columna a la izquierda y encima del mapa, sin marco. Cada uno lleva a su ficha. */
function ColumnaGrupo({ onVerFicha }: { onVerFicha: (id: string) => void }) {
  const { estado } = useCofre();
  if (estado.personajes.length === 0) return null;
  const enc = estado.encuentro;
  const turno = enc?.activo ? enc.turno : null;
  return (
    <ul className="mesa-tv-grupo" aria-label="El grupo">
      {estado.personajes.map((p) => {
        const a = actorDe(estado, p.id);
        if (!a) return null;
        return (
          <li key={p.id} className={`${a.caido ? 'caido' : ''} ${turno === p.id ? 'turno' : ''}`}>
            <button type="button" onClick={() => onVerFicha(p.id)} title={`Abrir la ficha de ${p.nombre}`}>
              <Retrato nombre={p.nombre} imagen={p.imagenUrl} color={p.color} clase="medio" />
              <span className="mesa-tv-grupo-datos">
                <span className="fila">
                  <b>{p.nombre}</b>
                  {a.ca !== undefined && <span className="mesa-ca" title="Clase de armadura"><small>CA</small><b>{a.ca}</b></span>}
                </span>
                <Cinta pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales} cifras />
                <Condiciones a={a} />
              </span>
            </button>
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
        <button key={f.t} type="button" className="mesa-boton" disabled title={`${f.t}: llega con el tablero`} aria-label={`${f.t} (llega con el tablero)`}>
          <Icono d={f.d} size={22} />
        </button>
      ))}
      {usaRegistro && (
        <button type="button" className={`mesa-boton ${chat.abierto ? 'on' : ''}`} title="Registro y chat" aria-label="Registro y chat" aria-pressed={chat.abierto} onClick={chat.alternar}>
          <Icono d={UI.biblioteca} size={22} />
        </button>
      )}
    </div>
  );
}

/** El diario, para leer sin salir de la Mesa: va al pie de la pestaña de navegación. */
function DiarioCorto({ esDm }: { esDm: boolean }) {
  const { estado, rol } = useCofre();
  const [ver, setVer] = useState<string | null>(null);
  if (!herramientasDe(estado).diario) return null;
  const mios = rol?.tipo === 'jugador' ? [rol.personajeId] : [];
  const docs = (estado.documentos ?? []).filter((d) => !d.recurso && puedeVerDocumento(d, esDm, mios));
  return (
    <section className="mesa-tv-seccion" aria-label="Diario">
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
  );
}

/** Los espacios de conjuro de un personaje, en casillas como las de su pestaña de Conjuros (solo para mirar). */
function Espacios({ p }: { p: Personaje }) {
  const { estado } = useCofre();
  const { niveles, pacto } = espaciosDe(p, espaciosDeObjetos(estado, p), edicionPj(estado, p));
  if (!niveles.length && !pacto) return null;
  return (
    <div className="mesa-tv-espacios" role="group" aria-label="Espacios de conjuro">
      {niveles.map((e) => <CasillaEspacios key={e.nivel} nivel={e.nivel} max={e.max} usados={e.usados} extra={e.extra} nombre={`Nivel ${e.nivel}`} />)}
      {pacto && <CasillaEspacios nivel={pacto.nivel} max={pacto.max} usados={pacto.usados} tono="pacto" nombre={`Magia del pacto, nivel ${pacto.nivel}`} />}
    </div>
  );
}

/** Los huecos de la barra de mano: se llenarán con armas, acciones, conjuros y objetos (A5.9). */
const GRUPOS_HUECOS: { t: string; n: number }[] = [
  { t: 'Armas', n: 2 },
  { t: 'Acciones', n: 6 },
  { t: 'Conjuros', n: 8 },
  { t: 'Objetos', n: 4 },
];

/**
 * La barra de mano (A5.9), incrustada en el borde de abajo: quién eres, tu vida y tu CA, lo que te queda en el turno,
 * los huecos de la mano, tus espacios de conjuro y, a la derecha, Pasar turno y el Cofre. Al Máster le enseña a quien
 * le toca. Plegada, queda una franja con el asa y los dos botones.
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
  const tituloPasar = !enc?.activo ? 'Sin combate: no hay turnos que pasar' : puedePasar ? (esDm ? 'Pasar al siguiente turno' : 'Terminar mi turno') : 'Aún no es tu turno';
  const andar = a?.velocidad.caminar;

  const botones = (
    <div className="mesa-tv-mando">
      <button type="button" className={`mesa-tv-gordo pasar ${teToca ? 'brilla' : ''}`} disabled={!puedePasar} onClick={pasar} title={tituloPasar} aria-label={esDm ? 'Pasar turno' : 'Terminar mi turno'}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="mesa-reloj-arena"><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9" /></svg>
        <span>Pasar turno</span>
      </button>
      <button type="button" className="mesa-tv-gordo cofre" onClick={onCofre} title="Ir al cofre: inventario, fichas y compendio" aria-label="Ir al cofre">
        <Icono d={JUEGO.cofre} size={24} />
        <span>Cofre</span>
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
            <div className="mesa-tv-quien">
              <Retrato nombre={a.nombre} imagen={a.imagenUrl} color={pj?.color} clase="grande" />
              <div className="mesa-tv-quien-datos">
                <b title={a.nombre}>{a.nombre}{teToca && <em className="mesa-te-toca"> · ¡Te toca!</em>}{esDm && !propio && <em className="mesa-te-toca"> · le toca</em>}</b>
                <Cinta pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales} cifras />
                <span className="fila">
                  {a.ca !== undefined && <span className="mesa-ca" title="Clase de armadura"><small>CA</small><b>{a.ca}</b></span>}
                  {andar !== undefined && <span className="mesa-vel" title="Velocidad"><b>{andar}</b> pies</span>}
                  <Condiciones a={a} max={4} />
                </span>
              </div>
            </div>
          ) : (
            <p className="mesa-vacio mesa-tv-sin">{esDm ? 'Cuando empiece el combate, aquí verás a quien le toque.' : 'Elige tu personaje para tener su barra de mano.'}</p>
          )}
          <span className="mesa-barra-eco" aria-label="Acción, acción adicional y reacción">
            <IconoAccion tipo="accion" tam={30} /><IconoAccion tipo="adicional" tam={30} /><IconoAccion tipo="reaccion" tam={30} />
          </span>
          {!compacto && (
            <div className="mesa-tv-huecos" title="La barra de mano se llenará con tus armas, acciones, conjuros y objetos (llega pronto)">
              {GRUPOS_HUECOS.map((g) => (
                <div key={g.t} className="mesa-tv-hgrupo">
                  <small>{g.t}</small>
                  <span className="mesa-tv-hrejilla" style={{ '--n': Math.ceil(g.n / 2) } as CSSProperties}>
                    {Array.from({ length: g.n }, (_, i) => <span key={i} className="mesa-tv-hueco" aria-hidden="true" />)}
                  </span>
                </div>
              ))}
            </div>
          )}
          {pj && <Espacios p={pj} />}
          {botones}
        </div>
      ) : (
        <div className="mesa-tv-barra-cuerpo plegada">{botones}</div>
      )}
    </div>
  );
}
