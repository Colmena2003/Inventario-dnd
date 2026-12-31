// Diálogos: dividir pila (pantalla 3 del diseño), límite de sintonización (Estados) y elegir quién usa la app.

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { capital, cargaMaxDe, CLASE_RAREZA, type Destino, personajeDelJugador, pesoPersonajeKg, primerNombre } from '../domain/reglas';
import { huecoAlEquipar } from '../domain/compararEquipo';
import { estadoPersonaje, miSolicitud, quienLleva } from '../domain/propiedad';
import type { Rol } from '../domain/roles';
import type { Objeto } from '../domain/tipos';
import { usable } from '../domain/uso';
import { usa } from '../domain/herramientas';
import { avisarPermiso, useCofre } from '../store/cofre';
import { avisarUso } from './avisos';
import { useEditorPersonaje } from './editorPersonajeCtx';
import { UI } from './iconos';
import { Esquinas, fmt1, Icono, iniciales, Ranura } from './piezas';
import { Imagen } from './Imagen';

function Separador() {
  return (
    <svg viewBox="0 0 330 10" width="300" height="10" aria-hidden="true">
      <path d="M0 5h150M180 5h150" stroke="#4d3e25" />
      <path d="M165 1l4 4-4 4-4-4z" fill="#b89a55" />
    </svg>
  );
}

const ENFOCABLES = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex="0"]';
const seVe = (e: HTMLElement) => e.getClientRects().length > 0;

/** Tab en el último control de la ventana vuelve al primero, y con Mayús al revés. */
function darLaVuelta(e: KeyboardEvent, ventana: HTMLElement | null) {
  const actual = document.activeElement as HTMLElement | null;
  if (!ventana || !actual || !ventana.contains(actual)) return;
  const focos = [...ventana.querySelectorAll<HTMLElement>(ENFOCABLES)].filter(seVe);
  if (!focos.length) { e.preventDefault(); return; }
  const primero = focos[0], ultimo = focos[focos.length - 1];
  if (e.shiftKey && (actual === primero || actual === ventana)) { e.preventDefault(); ultimo.focus(); }
  else if (!e.shiftKey && actual === ultimo) { e.preventDefault(); primero.focus(); }
}

/** Las ventanas que ya tienen su useEscape: la que no esté aquí es la que se acaba de abrir. */
const ventanas = new Set<HTMLElement>();

/** Diálogos abiertos, el último encima. */
const pilaEscape: { current: () => void }[] = [];

/** Hay un diálogo abierto: Escape es suyo, y lo de debajo (cajones, menús de la Mesa) no debe cerrarse con él. */
export const hayDialogoAbierto = () => pilaEscape.length > 0;

/**
 * Escape cierra el diálogo, pero solo el de arriba: un «Dividir pila» sobre un editor no se lleva el editor por
 * delante. Al abrirse, el foco entra en la ventana (si no lo pide ya un campo suyo) y con Tab no se sale de ella: sin
 * esto se quedaba en el botón de debajo, y otro Intro lo volvía a pulsar. Al cerrarse, vuelve a donde estaba.
 */
export function useEscape(f: () => void) {
  const ref = useRef(f);
  ref.current = f;
  // Antes de pintarse: un campo con autoFocus ya se habría llevado el foco
  const [antes] = useState(() => document.activeElement as HTMLElement | null);
  useEffect(() => {
    const yo = ref;
    pilaEscape.push(yo);
    const ventana = [...document.querySelectorAll<HTMLElement>('[aria-modal="true"]')].reverse().find((v) => !ventanas.has(v)) ?? null;
    if (ventana) {
      ventanas.add(ventana);
      if (!ventana.contains(document.activeElement)) {
        if (!ventana.hasAttribute('tabindex')) ventana.tabIndex = -1;
        ventana.focus({ preventScroll: true });
      }
    }
    const k = (e: KeyboardEvent) => {
      if (pilaEscape[pilaEscape.length - 1] !== yo) return;
      if (e.key === 'Escape') yo.current();
      else if (e.key === 'Tab' && !e.defaultPrevented) darLaVuelta(e, ventana);
    };
    window.addEventListener('keydown', k);
    return () => {
      window.removeEventListener('keydown', k);
      pilaEscape.splice(pilaEscape.indexOf(yo), 1);
      if (ventana) ventanas.delete(ventana);
      if (antes?.isConnected) antes.focus();
    };
  }, [antes]);
}

export function DividirPila({ objeto, destino, onCancelar, onMover }: {
  objeto: Objeto;
  destino: Destino;
  onCancelar: () => void;
  onMover: (cantidad: number) => void;
}) {
  const { estado, validar } = useCofre();
  const max = objeto.cantidad;
  const [n, setN] = useState(Math.max(1, Math.floor(max / 2)));
  const fijar = (x: number) => setN(Math.max(1, Math.min(max, x)));
  useEscape(onCancelar);

  const pj = destino.propietario.tipo === 'personaje' ? estado.personajes.find((p) => p.id === (destino.propietario as { id: string }).id) : undefined;
  const v = validar(objeto.id, destino, n);
  const anade = objeto.pesoKg * n;
  const base = pj ? pesoPersonajeKg(estado, pj) : 0;
  const cap = pj ? cargaMaxDe(estado, pj) : 0;
  const origenPj = objeto.propietario.tipo === 'personaje' ? estado.personajes.find((p) => p.id === (objeto.propietario as { id: string }).id) : undefined;
  const nombreOrigen = origenPj ? primerNombre(origenPj.nombre) : objeto.propietario.tipo === 'suelo' ? 'suelo' : 'alijo';

  return (
    <>
      <div className="velo" onClick={onCancelar} />
      <section role="dialog" aria-modal="true" aria-labelledby="dp-t" className="panel dialogo">
        <Esquinas />
        <header>
          <h2 id="dp-t">Dividir pila</h2>
          <Separador />
        </header>
        <div className="dp-par">
          <div>
            <Ranura objeto={{ ...objeto, cantidad: max - n }} aria-hidden="true" style={{ cursor: 'default' }} />
            <div className="info">
              <span>{objeto.nombre}</span>
              <span>{objeto.propietario.tipo === 'personaje' ? 'De ' : 'Del '}<b style={{ color: origenPj?.color }}>{nombreOrigen}</b> · quedan {max - n}</span>
            </div>
          </div>
          <Icono d={UI.flecha} size={30} style={{ color: 'var(--oro)' }} />
          <div>
            <div className="info">
              <span>{pj?.nombre ?? 'Alijo de la party'}</span>
              <span>recibirá {n}</span>
            </div>
            <div className="dp-dest" style={{ '--c': pj?.color ?? '#b89a55' } as React.CSSProperties}>
              <Imagen src={pj?.imagenUrl} alt="" siFalla={pj ? iniciales(pj.nombre) : <Icono d={UI.cofre} size={26} />} />
            </div>
          </div>
        </div>

        <div className="dp-cant">
          <label htmlFor="dp-r">¿Cuántas unidades de {objeto.nombre.toLowerCase()} mover?</label>
          <div>
            <button type="button" className="step" aria-label="Una menos" onClick={() => fijar(n - 1)}><Icono d={UI.menos} /></button>
            <output aria-live="polite">{n}</output>
            <button type="button" className="step" aria-label="Una más" onClick={() => fijar(n + 1)}><Icono d={UI.mas} /></button>
          </div>
          <input id="dp-r" type="range" min={1} max={max} value={n} onChange={(e) => fijar(Number(e.target.value))} />
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="button" className="chip" onClick={() => fijar(1)}>1</button>
            <button type="button" className="chip" onClick={() => fijar(Math.floor(max / 2))}>Mitad</button>
            <button type="button" className="chip" onClick={() => fijar(max)}>Todas</button>
          </div>
        </div>

        {pj && !usa(estado, 'peso') && !v.ok && <p className="aviso error" role="alert">{v.motivo}</p>}
        {pj && usa(estado, 'peso') && (
          <div className="dp-carga">
            <div>
              <span style={{ color: 'var(--texto-2)' }}>Carga de {primerNombre(pj.nombre)} tras mover</span>
              <span>
                <b>{fmt1(base + anade)}</b> / {cap} kg{' '}
                <span style={{ color: v.ok ? '#9cc95e' : 'var(--no)' }}>(+{fmt1(anade)} kg)</span>
              </span>
            </div>
            <div className="barra-carga">
              <div style={{ height: 8, width: `${Math.min(100, (base / cap) * 100)}%`, background: 'var(--t-c9a65a)' }} />
              <div style={{ position: 'absolute', top: 0, height: 8, left: `${Math.min(100, (base / cap) * 100)}%`, width: `${Math.max(0, Math.min(100 - (base / cap) * 100, (anade / cap) * 100))}%`, background: v.ok ? '#9cc95e' : 'var(--no)', boxShadow: '0 0 8px rgba(156,201,94,.6)' }} />
              <span className="tic" style={{ left: '33.3%' }} />
              <span className="tic" style={{ left: '66.6%' }} />
            </div>
            {!v.ok && <span style={{ color: '#ffd6d3', fontSize: 14 }}>{v.motivo}</span>}
          </div>
        )}

        <div className="acciones">
          <button type="button" className="btn sec" onClick={onCancelar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={!v.ok} aria-disabled={!v.ok} onClick={() => onMover(n)}>
            Mover {n}
          </button>
        </div>
      </section>
    </>
  );
}

// ── Sintonización ──────────────────────────────────────────────────

const CtxSintonia = createContext<(o: Objeto) => void>(() => {});
const CtxDoble = createContext<(o: Objeto) => void>(() => {});

/** Sintoniza o desintoniza un objeto; con 3 ya sintonizados, pregunta cuál sustituir. */
export const useSintonia = () => useContext(CtxSintonia);

/**
 * Doble clic en un objeto: lo usa si se puede (gasta una carga o una unidad); si no se gasta, lo quita si está puesto
 * o lo pone en su hueco (`huecoAlEquipar`; del alijo, al personaje de quien maneja la app); si no, lo sintoniza.
 * Uno que se gasta y pide sintonía se sintoniza antes de usarlo; uno que se equipa, al equiparlo.
 */
export const useDobleClic = () => useContext(CtxDoble);

export function SintoniaProvider({ onAviso, children }: { onAviso: (texto: string, error?: boolean) => void; children: ReactNode }) {
  const { estado, actor, sintonizar, usar, mover } = useCofre();
  const [lleno, setLleno] = useState<{ objeto: Objeto; actuales: Objeto[] } | null>(null);

  const pedir = useCallback((o: Objeto) => {
    if (!o.requiereSintonizacion) return;
    const r = sintonizar(o.id);
    if (r.ok) onAviso(o.sintonizado ? `${o.nombre} ya no está sintonizado` : `${o.nombre} sintonizado (requiere un descanso corto)`);
    else if (r.lleno) setLleno({ objeto: o, actuales: r.lleno });
    else onAviso(r.motivo, true);
  }, [sintonizar, onAviso]);

  const doble = useCallback((o: Objeto) => {
    const yo = personajeDelJugador(estado, actor);
    // Lo que se equipa y no se gasta se pone en su hueco; lo que pide sintonía y es suyo, se sintoniza también
    // Lo puesto que no se gasta se quita (vuelve a la mochila; la sintonía se queda, como al arrastrarlo)
    if (o.equipadoEn && !usable(o)) {
      const v = mover(o.id, { propietario: o.propietario }, undefined, o.propietario);
      onAviso(v.ok ? `Quitado: ${o.nombre}` : v.motivo, !v.ok);
      return;
    }
    const hueco = usable(o) ? null : huecoAlEquipar(estado, o, yo?.id ?? null);
    if (hueco) {
      const v = mover(o.id, { propietario: { tipo: 'personaje', id: hueco.personajeId }, equipar: hueco.equipar }, undefined, o.propietario);
      if (!v.ok) { onAviso(v.motivo, true); return; }
      // Del alijo ya avisa el movimiento (App), y al cambiar de dueño pierde la sintonía: esa se pide aparte
      if (o.propietario.tipo !== 'personaje') return;
      onAviso(`Equipado: ${o.nombre}`);
      if (o.requiereSintonizacion && !o.sintonizado) pedir(o);
      return;
    }
    if (!usable(o) || (o.requiereSintonizacion && !o.sintonizado)) { pedir(o); return; }
    avisarUso(onAviso, usar(o.id, yo?.id));
  }, [pedir, usar, mover, estado, actor, onAviso]);

  return (
    <CtxSintonia.Provider value={pedir}>
    <CtxDoble.Provider value={doble}>
      {children}
      {lleno && (
        <LimiteSintonia
          {...lleno}
          onCancelar={() => setLleno(null)}
          onSustituir={(id) => {
            const r = sintonizar(lleno.objeto.id, id);
            if (r.ok) onAviso(`${lleno.objeto.nombre} sintonizado (requiere un descanso corto)`);
            else onAviso(r.motivo, true);
            setLleno(null);
          }}
        />
      )}
    </CtxDoble.Provider>
    </CtxSintonia.Provider>
  );
}

function LimiteSintonia({ objeto, actuales, onCancelar, onSustituir }: {
  objeto: Objeto;
  actuales: Objeto[];
  onCancelar: () => void;
  onSustituir: (id: string) => void;
}) {
  const [elegido, setElegido] = useState(actuales[0]?.id);
  useEscape(onCancelar);
  return (
    <>
      <div className="velo" onClick={onCancelar} />
      <section role="dialog" aria-modal="true" aria-labelledby="ls-t" className="panel dialogo ls-dialogo">
        <Esquinas />
        <div className="ls-objeto">
          <Ranura objeto={{ ...objeto, cantidad: 1 }} aria-hidden="true" style={{ width: 72, height: 72, cursor: 'default' }} />
          <span className={`ls-nombre ${CLASE_RAREZA[objeto.rareza]}`}>{objeto.nombre}</span>
          <span className="ls-sub">{capital(objeto.rareza)} · requiere sintonización</span>
          <span className="ls-rombos" aria-hidden="true">
            {actuales.map((a) => <i key={a.id} className={CLASE_RAREZA[a.rareza]} />)}
            <i className="nuevo" />
          </span>
          <span className="ls-ocupadas">{actuales.length} / {actuales.length} ocupadas</span>
        </div>
        <fieldset className="ls-lista">
          <legend id="ls-t">Límite de sintonización alcanzado</legend>
          <p>
            Un personaje solo puede estar sintonizado con {actuales.length} objetos. Elige cuál deja de estarlo para
            sintonizar {objeto.nombre}. Sintonizar lleva un descanso corto.
          </p>
          {actuales.map((a) => (
            <label key={a.id} className={`ls-opcion ${elegido === a.id ? 'on' : ''}`}>
              <input type="radio" name="ls" checked={elegido === a.id} onChange={() => setElegido(a.id)} />
              <Ranura objeto={{ ...a, cantidad: 1, requiereSintonizacion: false }} aria-hidden="true" style={{ width: 36, height: 36, cursor: 'default' }} />
              <span>{a.nombre} · <span className={CLASE_RAREZA[a.rareza]} style={{ color: 'var(--rc)' }}>{capital(a.rareza)}</span></span>
            </label>
          ))}
          <div className="acciones">
            <button type="button" className="btn sec" onClick={onCancelar}>Cancelar</button>
            <button type="button" className="btn pri" disabled={!elegido} onClick={() => elegido && onSustituir(elegido)}>Sustituir sintonización</button>
          </div>
        </fieldset>
      </section>
    </>
  );
}

/**
 * Quién eres en esta campaña. Un jugador gestiona su personaje y el alijo (lo de los demás lo pide); el DM, todo; un
 * espectador solo mira.
 *
 * Sin cuentas es una elección del navegador, como antes. Con cuentas (supabase/06 y 07) lo guarda el servidor:
 * - un personaje libre se coge con un clic y pasa a ser tuyo; uno con dueño se pide, y su jugador o el DM aceptan
 *   (también sirve para entrar desde otro dispositivo);
 * - «Soy el DM» pide el permiso de DM, salvo en una campaña que aún no tenga ninguno;
 * - quien tiene el permiso de DM puede llevar cualquier personaje.
 */
export function QuienEres({ onCerrar, cerrable }: { onCerrar: () => void; cerrable?: boolean }) {
  const { estado, rol, setRol, sync } = useCofre();
  const cuentas = sync.cuentas;
  const prop = sync.propiedad;
  const dmCerrado = !!cuentas && !cuentas.esDm && cuentas.hayDm;
  const editorPj = useEditorPersonaje();
  const [nombre, setNombre] = useState(rol?.tipo === 'espectador' ? rol.nombre ?? '' : cuentas?.nombre ?? '');
  const [pidiendo, setPidiendo] = useState<string | null>(null);
  // Mientras se crea el personaje propio este diálogo se aparta; si se cancela, vuelve
  const [creando, setCreando] = useState(false);
  const elegir = (r: Rol) => { setRol(r); onCerrar(); };
  const es = (r: Rol) => JSON.stringify(r) === JSON.stringify(rol);

  // Si mientras está abierto me dan el personaje que pedí (lo acepta su jugador), el diálogo ya no hace falta
  const rolAlAbrir = useRef(JSON.stringify(rol));
  useEffect(() => {
    if (rol && JSON.stringify(rol) !== rolAlAbrir.current) onCerrar();
  }, [rol, onCerrar]);

  const pedir = async (personajeId: string, quien: string) => {
    setPidiendo(personajeId);
    const motivo = await sync.pedirPersonaje(personajeId, nombre);
    setPidiendo(null);
    avisarPermiso(motivo ?? `Se lo has pedido a ${quien}. En cuanto acepte, pasas a llevarlo; mientras tanto puedes mirar como espectador.`);
  };
  /**
   * Quien aún no es miembro (entra desde otro navegador) no recibe del servidor quién lleva cada personaje: todos le
   * salen libres. Se pide primero; si de verdad no tiene dueño, el servidor lo dice y se coge directamente.
   */
  const pedirOCoger = async (r: Rol & { tipo: 'jugador' }, quien: string) => {
    setPidiendo(r.personajeId);
    const motivo = await sync.pedirPersonaje(r.personajeId, nombre);
    setPidiendo(null);
    if (motivo && /no tiene dueño/i.test(motivo)) { elegir(r); return; }
    avisarPermiso(motivo ?? `Ese personaje ya lo lleva otra persona: se lo has pedido${quien ? ` a ${quien}` : ''}. En cuanto lo acepte (o el DM), pasas a llevarlo; mientras tanto puedes mirar como espectador.`);
  };
  const retirar = async (solicitudId: string) => {
    const motivo = await sync.responderSolicitud(solicitudId, false);
    if (motivo) avisarPermiso(motivo);
  };
  const crearPropio = () => {
    setCreando(true);
    editorPj.nuevo({ propio: true, alCerrar: (creado) => (creado ? onCerrar() : setCreando(false)) });
  };
  useEscape(cerrable && !creando ? onCerrar : () => {});
  if (creando) return null;
  return (
    <>
      <div className="velo" onClick={cerrable ? onCerrar : undefined} />
      <section role="dialog" aria-modal="true" aria-labelledby="qe-t" className="panel dialogo quien-dialogo">
        <Esquinas />
        <header>
          <h2 id="qe-t">¿Quién eres?</h2>
          <Separador />
        </header>
        <p>
          Elige tu personaje, o crea uno nuevo si acabas de llegar: podrás gestionar su inventario, su ficha y el alijo.
          {cuentas ? ' Los que ya lleva otro jugador se piden: le llega un aviso para aceptarlo.' : ' Lo de los demás se pide, y a su jugador le llega un aviso para aceptarlo.'}
        </p>
        {cuentas && (
          <label className="quien-nombre">
            <span>Tu nombre en la mesa</span>
            <input placeholder="Para que sepan quién eres al pedir un personaje" maxLength={30} value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </label>
        )}
        <div className="quien-cartas">
          {estado.personajes.map((p) => {
            const r: Rol = { tipo: 'jugador', personajeId: p.id };
            const est = cuentas ? estadoPersonaje(prop, p.id) : 'libre';
            const quien = quienLleva(prop, p.id);
            const comoDm = !!cuentas?.esDm && (est === 'ajeno' || est === 'pedido');
            const mia = miSolicitud(prop, p.id);
            // Ajeno o pedido (sin ser DM): la carta pide o enseña que ya está pedido; lo demás se elige
            // Sin ser miembro todavía, «libre» puede no serlo (ver pedirOCoger)
            const sinDatos = !!cuentas && !cuentas.rol && est === 'libre';
            const accion = sinDatos ? () => void pedirOCoger(r, quien)
              : comoDm || est === 'libre' || est === 'mio'
                ? () => elegir(r)
                : est === 'ajeno' ? () => void pedir(p.id, quien) : undefined;
            const etiqueta = !cuentas ? null
              : est === 'mio' ? 'Tuyo'
                : est === 'libre' ? 'Libre'
                  : comoDm ? `Lo lleva ${quien} · tú, como DM`
                    : est === 'pedido' ? 'Pedido · esperando respuesta'
                      : `Lo lleva ${quien}`;
            return (
              <div key={p.id} className={`quien-carta-envoltura est-${est}`}>
                <button
                  type="button" className={`quien-carta ${es(r) ? 'on' : ''}`} style={{ '--c': p.color } as React.CSSProperties}
                  disabled={!accion || pidiendo === p.id} onClick={accion}
                  title={est === 'ajeno' && !comoDm ? `Pedírselo a ${quien}` : undefined}
                >
                  <span className="quien-retrato"><Imagen src={p.imagenUrl} alt="" siFalla={iniciales(p.nombre)} /></span>
                  <b>{p.nombre}</b>
                  <small>{p.raza} · {p.clases.map((c) => `${c.clase} ${c.nivel}`).join(' / ')}</small>
                  {etiqueta && <span className="quien-estado">{etiqueta}</span>}
                  {est === 'ajeno' && !comoDm && <span className="quien-pedir">{pidiendo === p.id ? 'Pidiendo…' : 'Pedírselo'}</span>}
                </button>
                {mia && !comoDm && (
                  <button type="button" className="btn sec quien-retirar" onClick={() => void retirar(mia.id)}>Retirar la petición</button>
                )}
              </div>
            );
          })}
          <button type="button" className="quien-carta quien-nuevo" onClick={crearPropio}>
            <span className="quien-retrato"><Icono d={UI.mas} size={26} /></span>
            <b>Crear mi personaje</b>
            <small>Entra con uno nuevo y pasa a ser tuyo</small>
          </button>
        </div>
        <div className="quien-otros">
          <button
            type="button" className={`quien-otro ${rol?.tipo === 'dm' ? 'on' : ''}`} disabled={dmCerrado}
            title={dmCerrado ? 'Esta campaña ya tiene DM: pídele que te nombre en Ajustes › Quién hay en la campaña' : undefined}
            onClick={() => elegir({ tipo: 'dm' })}
          >
            <Icono d={UI.corona} size={22} />
            <span>
              <b>Soy el DM</b>
              <small>
                {dmCerrado
                  ? 'Esta campaña ya tiene DM. Si vas a dirigir, pídele que te nombre en Ajustes'
                  : cuentas && !cuentas.hayDm
                    ? 'Esta campaña aún no tiene DM: si lo eliges, pasas a serlo'
                    : 'Puede gestionar a todos los personajes y responder a las peticiones'}
              </small>
            </span>
          </button>
          <form className={`quien-otro ${rol?.tipo === 'espectador' ? 'on' : ''}`} onSubmit={(e) => { e.preventDefault(); elegir({ tipo: 'espectador', ...(nombre.trim() ? { nombre: nombre.trim().slice(0, 30) } : {}) }); }}>
            <Icono d={UI.ojo} size={22} />
            <span><b>Espectador</b><small>Ve la partida y las tiradas, pero no puede cambiar nada</small></span>
            {!cuentas && <input aria-label="Tu nombre (opcional)" placeholder="Tu nombre (opcional)" value={nombre} onChange={(e) => setNombre(e.target.value)} />}
            <button type="submit" className="btn sec">Mirar</button>
          </form>
        </div>
        <p className="quien-nota">
          {cuentas
            ? 'Se guarda en la campaña para este navegador. El permiso de DM y los personajes con dueño los reparte el servidor; en Ajustes › Quién hay en la campaña el DM ve quién lleva cada uno.'
            : 'Se guarda en este navegador. Sin cuentas no es una contraseña: sirve para ordenar la mesa, no para proteger los datos.'}
        </p>
      </section>
    </>
  );
}
