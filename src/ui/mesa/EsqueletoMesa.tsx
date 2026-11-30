// El esqueleto de la Mesa (A5.1): el hueco del lienzo en medio y los paneles plegables alrededor, con el aspecto de la
// hoja de diseño del combate (diseno/Combate.dc.html). Arriba, la iniciativa; a la izquierda, las herramientas del
// tablero (aún sin tablero, salvo el registro); a la derecha, el grupo y el diario; abajo, el sitio de la barra de mano
// (A5.9). Lo que está abierto lo recuerda cada navegador (domain/mesaPaneles.ts). El registro sigue siendo el panel
// de siempre, que se abre por encima desde el borde derecho.

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { actorDe } from '../../domain/actor';
import { puedeVerDocumento } from '../../domain/diario';
import { herramientasDe } from '../../domain/herramientas';
import { ordenVisible } from '../../domain/iniciativa';
import { alternarPanel, ANCHO_DERECHA_COMPACTO, leerPaneles, margenesLienzo, type PanelMesa, type Paneles } from '../../domain/mesaPaneles';
import { primerNombre } from '../../domain/reglas';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { useChat } from '../chatCtx';
import { useLienzo } from '../lienzo';
import { IconoAccion } from '../IconoAccion';
import { UI } from '../iconos';
import { Icono } from '../piezas';
import { estadoVida } from '../vidaCombate';

const CLAVE = 'cofre:mesa-paneles';
const HUECO = 8;
const leer = () => { try { return localStorage.getItem(CLAVE); } catch { return null; } };
const guardar = (v: Paneles) => { try { localStorage.setItem(CLAVE, JSON.stringify(v)); } catch { /* solo esta sesión */ } };

/** Lo que llevará el lienzo cuando se construya (Listado B). */
const PLAN_TABLERO = [
  'El mapa de fondo, elegido de «Mapas», con su cuadrícula en pies',
  'Fichas de personajes y criaturas que se mueven casilla a casilla',
  'Niebla de guerra: cada uno ve lo que ve su personaje',
  'Medir distancias y plantillas de área de los conjuros',
];

export function EsqueletoMesa({ esDm }: { esDm: boolean }) {
  const [paneles, setPaneles] = useState<Paneles>(() => leerPaneles(leer()));
  useEffect(() => guardar(paneles), [paneles]);
  const alternar = (id: PanelMesa) => setPaneles((p) => alternarPanel(p, id));
  // En tableta y móvil (A5.3) la columna de la derecha se abre por encima del lienzo y la barra lleva la ficha corta
  const { compacto } = useLienzo();
  const m = margenesLienzo(paneles, compacto);
  const centro = { top: m.arriba + HUECO, bottom: m.abajo + HUECO };
  const derechaAbierta = paneles.grupo || paneles.diario;
  const anchoDerecha = compacto && derechaAbierta ? ANCHO_DERECHA_COMPACTO : m.derecha;

  return (
    <section className={`mesa-escena ${compacto ? 'compacta' : ''}`} aria-label="Mesa de juego">
      <Panel id="iniciativa" titulo="Iniciativa" lado="arriba" abierto={paneles.iniciativa} onAlternar={alternar} style={{ left: 0, right: 0, top: 0, height: m.arriba }}>
        <Iniciativa esDm={esDm} />
      </Panel>

      <Panel id="herramientas" titulo="Herramientas" lado="izquierda" abierto={paneles.herramientas} onAlternar={alternar} style={{ left: 0, width: m.izquierda, ...centro }}>
        <Herramientas esDm={esDm} />
      </Panel>

      <div className={`mesa-derecha ${compacto && derechaAbierta ? 'encima' : ''}`} style={{ right: 0, width: anchoDerecha, ...centro }}>
        {derechaAbierta ? (
          <>
            <Panel id="grupo" titulo="Grupo" lado="derecha" abierto={paneles.grupo} onAlternar={alternar} apilado>
              <Grupo />
            </Panel>
            <Panel id="diario" titulo="Diario" lado="derecha" abierto={paneles.diario} onAlternar={alternar} apilado>
              <DiarioCorto esDm={esDm} />
            </Panel>
          </>
        ) : (
          <div className="mesa-asas-v">
            <button type="button" className="mesa-asa v" aria-expanded={false} title="Abrir: Grupo" onClick={() => alternar('grupo')}><span>Grupo</span></button>
            <button type="button" className="mesa-asa v" aria-expanded={false} title="Abrir: Diario" onClick={() => alternar('diario')}><span>Diario</span></button>
          </div>
        )}
      </div>

      <div className="mesa-lienzo" style={{ left: m.izquierda + HUECO, right: m.derecha + HUECO, ...centro }} data-boceto="true">
        <div className="mesa-tablero-aviso panel">
          <span className="mesa-eyebrow">En construcción</span>
          <h2>Tablero virtual</h2>
          <p>Aquí irá el mapa. Por ahora es el hueco reservado; esto es lo que llevará:</p>
          <ul>{PLAN_TABLERO.map((t) => <li key={t}>{t}</li>)}</ul>
          <p className="mesa-pista">
            {esDm ? 'Tus herramientas de Máster siguen a la izquierda: mapas, recursos, fichas, el bestiario y los PNJ.' : 'Cuando el Máster monte el tablero, la partida se verá aquí.'}
          </p>
        </div>
      </div>

      {/* A la derecha deja sitio al botón de los dados, que flota en la esquina */}
      <Panel id="barra" titulo="Barra de mano" lado="abajo" abierto={paneles.barra} onAlternar={alternar} style={{ left: 0, right: compacto ? 76 : 84, bottom: 0, height: m.abajo }}>
        <BarraDeMano esDm={esDm} compacto={compacto} />
      </Panel>
    </section>
  );
}

/** Un panel con su asa: abierto enseña lo de dentro; plegado, solo el asa con su título. */
function Panel({ id, titulo, lado, abierto, onAlternar, style, apilado, children }: {
  id: PanelMesa; titulo: string; lado: 'arriba' | 'izquierda' | 'derecha' | 'abajo'; abierto: boolean;
  onAlternar: (id: PanelMesa) => void; style?: CSSProperties; apilado?: boolean; children: ReactNode;
}) {
  const vertical = lado === 'izquierda' && !abierto;
  return (
    <div className={`mesa-panel ${lado} ${abierto ? 'abierto' : 'plegado'} ${apilado ? 'apilado' : ''}`} style={style} data-panel={id}>
      <button type="button" className={`mesa-asa ${vertical ? 'v' : ''}`} aria-expanded={abierto} title={abierto ? `Plegar: ${titulo}` : `Abrir: ${titulo}`} onClick={() => onAlternar(id)}>
        <span>{titulo}</span>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="mesa-asa-flecha"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {abierto && <div className="mesa-panel-cuerpo">{children}</div>}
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

function Iniciativa({ esDm }: { esDm: boolean }) {
  const { estado, pasarTurno } = useCofre();
  const avisar = useAvisar();
  const enc = estado.encuentro;
  const pasar = (dir: 1 | -1) => { const error = pasarTurno(dir); if (error) avisar(error, true); };
  const orden = ordenVisible(estado, esDm);
  if (!enc || orden.length === 0) {
    return <p className="mesa-vacio">Sin combate. Cuando el Máster tire la iniciativa, el orden de los turnos saldrá aquí.</p>;
  }
  return (
    <div className="mesa-ini">
      <div className="mesa-ronda" title={enc.activo ? `Ronda ${enc.ronda}` : 'Aún no ha empezado'}>
        <span>Ronda</span><b>{enc.activo ? enc.ronda : '–'}</b>
      </div>
      <ol className="mesa-ini-lista">
        {orden.map((p) => {
          const a = actorDe(estado, p.id);
          if (!a) return null;
          const pj = estado.personajes.find((x) => x.id === p.id);
          const turno = enc.activo && enc.turno === p.id;
          const oculta = !pj && !!estado.instancias?.find((i) => i.id === p.id)?.oculta;
          return (
            <li key={p.id} className={`${turno ? 'turno' : ''} ${a.caido ? 'caido' : ''} ${oculta ? 'oculta' : ''}`} aria-current={turno ? 'step' : undefined}>
              <span className="mesa-ini-ret">
                <Retrato nombre={a.nombre} imagen={a.imagenUrl} color={pj?.color} />
                <b className="ord">{p.iniciativa}</b>
              </span>
              <Cinta pv={a.pvActual} max={a.pvMax} cifras={!!pj || esDm} />
              <small title={a.nombre}>{pj ? primerNombre(a.nombre) : a.nombre}{oculta ? ' · oculta' : ''}</small>
            </li>
          );
        })}
      </ol>
      {esDm && enc.activo && (
        <div className="mesa-ini-mando">
          <button type="button" className="mesa-boton-txt" onClick={() => pasar(-1)} title="Volver al turno anterior">Anterior</button>
          <button type="button" className="mesa-boton-txt pri" onClick={() => pasar(1)} title="Pasar al siguiente turno">Siguiente</button>
        </div>
      )}
    </div>
  );
}

/** Las herramientas del lienzo: llegan con el tablero (B1). El registro sí funciona ya. */
function Herramientas({ esDm }: { esDm: boolean }) {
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
    <div className="mesa-herr-lienzo" role="toolbar" aria-label="Herramientas del tablero" aria-orientation="vertical">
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

function Grupo() {
  const { estado } = useCofre();
  if (estado.personajes.length === 0) return <p className="mesa-vacio">Aún no hay personajes.</p>;
  return (
    <ul className="mesa-grupo">
      {estado.personajes.map((p) => {
        const a = actorDe(estado, p.id);
        if (!a) return null;
        return (
          <li key={p.id} className={a.caido ? 'caido' : ''}>
            <Retrato nombre={p.nombre} imagen={p.imagenUrl} color={p.color} />
            <div className="mesa-grupo-datos">
              <b title={p.nombre}>{p.nombre}</b>
              <Cinta pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales} cifras />
            </div>
            {a.ca !== undefined && <span className="mesa-ca" title="Clase de armadura"><small>CA</small><b>{a.ca}</b></span>}
          </li>
        );
      })}
    </ul>
  );
}

function DiarioCorto({ esDm }: { esDm: boolean }) {
  const { estado, rol } = useCofre();
  const [ver, setVer] = useState<string | null>(null);
  const mios = rol?.tipo === 'jugador' ? [rol.personajeId] : [];
  const docs = (estado.documentos ?? []).filter((d) => !d.recurso && puedeVerDocumento(d, esDm, mios));
  if (!herramientasDe(estado).diario) return <p className="mesa-vacio">Esta campaña no usa el diario.</p>;
  if (docs.length === 0) return <p className="mesa-vacio">El diario está vacío.</p>;
  return (
    <ul className="mesa-diario">
      {docs.map((d) => (
        <li key={d.id}>
          <button type="button" aria-expanded={ver === d.id} onClick={() => setVer((v) => (v === d.id ? null : d.id))}>{d.titulo || 'Sin título'}</button>
          {ver === d.id && <p>{d.texto.length > 600 ? `${d.texto.slice(0, 600)}…` : d.texto}</p>}
        </li>
      ))}
    </ul>
  );
}

/**
 * El sitio de la barra de mano (A5.9): de momento, quién eres, tu vida, lo que te queda en el turno y, cuando te toca,
 * el aviso y el botón de terminarlo. En tableta (compacto) lleva además la CA y la velocidad: la ficha corta.
 */
function BarraDeMano({ esDm, compacto }: { esDm: boolean; compacto: boolean }) {
  const { estado, rol, terminarTurno } = useCofre();
  const avisar = useAvisar();
  const pj = rol?.tipo === 'jugador' ? estado.personajes.find((p) => p.id === rol.personajeId) : undefined;
  const a = pj ? actorDe(estado, pj.id) : undefined;
  const enc = estado.encuentro;
  const teToca = !!pj && !!enc?.activo && enc.turno === pj.id;
  const terminar = () => { if (!pj) return; const error = terminarTurno(pj.id); if (error) avisar(error, true); };
  const andar = a?.velocidad.caminar;
  return (
    <div className={`mesa-barra ${teToca ? 'te-toca' : ''}`}>
      {pj && a && (
        <div className="mesa-barra-pj">
          <Retrato nombre={pj.nombre} imagen={pj.imagenUrl} color={pj.color} clase="grande" />
          <div className="mesa-grupo-datos">
            <b>{pj.nombre}{teToca && <em className="mesa-te-toca"> · ¡Te toca!</em>}</b>
            <Cinta pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales} cifras />
          </div>
          {compacto && a.ca !== undefined && <span className="mesa-ca" title="Clase de armadura"><small>CA</small><b>{a.ca}</b></span>}
          {compacto && andar !== undefined && <span className="mesa-vel" title="Velocidad"><b>{andar}</b> pies</span>}
          <span className="mesa-barra-eco" aria-label="Acción, acción adicional y reacción">
            <IconoAccion tipo="accion" tam={28} /><IconoAccion tipo="adicional" tam={28} /><IconoAccion tipo="reaccion" tam={28} />
          </span>
          {teToca && <button type="button" className="mesa-boton-txt pri grande" onClick={terminar}>Terminar mi turno</button>}
        </div>
      )}
      <p className="mesa-vacio">
        {esDm
          ? 'Aquí irá la barra de mano de la criatura a la que le toque: sus ataques, acciones y recursos, a un clic.'
          : 'Aquí irá tu barra de mano: armas, acciones, conjuros, objetos y recursos, a un clic.'}
      </p>
    </div>
  );
}
