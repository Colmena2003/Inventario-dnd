// El tablero virtual (A5.1, a lo Baldur's Gate 3): el mapa ocupa toda la pantalla y es lo que manda; lo demás va en
// sus bordes, sin ventanas. Arriba, la cinta de iniciativa, que solo aparece mientras hay combate; a la izquierda, el
// grupo en columna de tokens, encima del mapa, y un clic lleva a la ficha; abajo, la barra de mano incrustada en el
// borde (se pliega). La navegación de la Mesa (solo iconos) y las herramientas del mapa van en dos pestañas retráctiles
// del borde izquierdo, cerradas de entrada. Los ajustes del mapa, en su esquina de arriba: solo lo que se usa jugando.
// La preparación de cada escena (cuadrícula, lienzo, colores, alinear) va en «Cuadrícula de la escena», que se abre
// con el engranaje de cada escena en el cajón de escenas.
// Todos los retratos son el mismo componente, el token (ui/Token.tsx): la vida y la CA van dentro de él.
// Lo que recuerda cada navegador (barra plegada, cuadrícula) está en domain/mesaPaneles.ts.

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { actorDe, type Actor } from '../../domain/actor';
import { esMapa, puedeVerDocumento } from '../../domain/diario';
import { herramientasDe } from '../../domain/herramientas';
import { ordenVisible } from '../../domain/iniciativa';
import { altoBarra, alternarPanel, leerPaneles, ordenDesdeTurno, type Paneles } from '../../domain/mesaPaneles';
import { modoVida } from '../../domain/vidaToken';
import { estadoMuerte, SALVACIONES_MUERTE } from '../../domain/automatizacion';
import type { Personaje } from '../../domain/tipos';
import { reglasMesaDe } from '../../domain/reglasMesa';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { useChat } from '../chatCtx';
import { imagenCondicion } from '../IconoCondicion';
import { ICONOS, UI } from '../iconos';
import { useLienzo } from '../lienzo';
import { Icono } from '../piezas';
import { Token } from '../Token';
import { BarraMano, useDisposicionBarra, useQuienBarra } from './BarraMano';
import { TableroLienzo, type ControlTablero } from './TableroLienzo';
import { TokenAmpliado, useEnsenarToken } from './TokenAmpliado';
import { BarreraErrores } from '../BarreraErrores';
import { useTablero } from './usoTablero';
import { escena, escenasDe, porCarpetas, principalDe } from '../../domain/escenas';
import { CASILLAS_REFERENCIA, ZONAS } from '../../domain/alineacion';
import { CajonEscenas, DialogoEscena } from './CajonEscenas';
import { propsArrastrar, useFichasTablero } from './CapaFichas';
import { CajonCriaturas, PanelCriatura } from './CajonCriaturas';
import type { DragEvent as DE } from 'react';
import type { OyentesLienzo } from '../../tablero/Lienzo';
import { PanelAlinear, PanelEscena, useSoltarMapa, type Alineando } from './AjustesCuadricula';

const CLAVE = 'cofre:mesa-paneles';
const leer = () => { try { return localStorage.getItem(CLAVE); } catch { return null; } };
const guardar = (v: Paneles) => { try { localStorage.setItem(CLAVE, JSON.stringify(v)); } catch { /* solo esta sesión */ } };


type Cajon = 'navegacion' | 'herramientas' | 'escenas' | 'criaturas' | null;

/** Las campañas en las que ya se ha intentado crear la escena principal en esta sesión (hasta recargar la página). */
const PRINCIPAL_INTENTADA = new Set<string>();
/** Lo mismo con los mapas escondidos de antes: se enseñan una vez por campaña y sesión. */
const MAPAS_INTENTADOS = new Set<string>();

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
  const quien = useQuienBarra(esDm);
  const [disposicion, setDisposicion] = useDisposicionBarra(quien.pj?.id);
  const barra = altoBarra(paneles, compacto, disposicion.filas);
  const alternarCajon = (c: Exclude<Cajon, null>) => setCajon((x) => (x === c ? null : c));
  // Mayús + Z del Máster: enseñar en grande el token apuntado a los jugadores
  useEnsenarToken(esDm);
  // El lienzo (B1): la escena de cada uno (sin escena, el tablero vacío), punteros, pings y la cámara del Máster
  const control = useRef<ControlTablero | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  const tablero = useTablero(esDm, control);
  const { vista } = tablero;
  // «Cuadrícula de la escena»: el panel de preparación de la escena abierta (solo el Máster)
  const [ajustando, setAjustando] = useState(false);
  // «Alinear con el mapa» (M-1c, con varias referencias: domain/alineacion.ts): lo marcado, en píxeles del mapa
  const [alineando, setAlineando] = useState<Alineando | null>(null);
  const pxAhora = useRef(tablero.vista.pxCasilla);
  pxAhora.current = tablero.vista.pxCasilla;
  const empezarAlinear = () => {
    setAlineando({ rect: null, n: null, refs: [] });
    control.current?.empezarAlinear((rect) => setAlineando((a) => a && ({
      ...a, rect,
      // Siempre un bloque de 3 × 3 (domain/alineacion.ts); null: el clic derecho lo ha borrado
      n: rect ? { nx: CASILLAS_REFERENCIA, ny: CASILLAS_REFERENCIA } : null,
    })));
  };
  const acabarAlinear = () => { control.current?.acabarAlinear(); setAlineando(null); tablero.probarCuadricula(null); };
  // Lo marcado se dibuja en el lienzo y la cuadrícula que sale se ve al momento, sin guardarla hasta «Usar»
  useEffect(() => {
    if (!alineando) return;
    control.current?.marcasAlinear(alineando.refs, alineando.n);
  }, [alineando]);
  const tamanoMapa = { ancho: tablero.vista.mapa?.ancho ?? tablero.vista.ancho, alto: tablero.vista.mapa?.alto ?? tablero.vista.alto };
  // Si se cambia de escena, se acaba la alineación (era de otro mapa)
  const escenaAbierta = tablero.escena?.id;
  useEffect(() => { if (alineando) acabarAlinear(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [escenaAbierta]);
  // La escena principal (domain/escenas.ts): las campañas de antes no la tienen; la crea el Máster al abrir la Mesa,
  // cuando la campaña ya ha cargado (el id es fijo: dos pestañas no la duplican)
  const { estado: estadoCampana, sync, hacerMesa } = useCofre();
  // Se intenta una sola vez por campaña y sesión: si el servidor la rechaza (sin el SQL 16), no se insiste en bucle
  const cargada = !!sync.activa && !sync.recuperando && sync.conexion !== 'conectando';
  const campanaId = sync.activa?.id ?? null;
  const sinPrincipal = !principalDe(estadoCampana);
  useEffect(() => {
    if (!esDm || !cargada || !sinPrincipal || !campanaId || PRINCIPAL_INTENTADA.has(campanaId)) return;
    PRINCIPAL_INTENTADA.add(campanaId);
    hacerMesa({ tipo: 'asegurar-principal' });
  }, [esDm, cargada, sinPrincipal, campanaId, hacerMesa]);
  // Los mapas que se escondieron antes de quitar esa opción: el Máster los enseña al abrir la Mesa (una vez por sesión)
  const mapasEscondidos = (estadoCampana.documentos ?? []).some((d) => esMapa(d) && d.compartido !== 'todos');
  useEffect(() => {
    if (!esDm || !cargada || !mapasEscondidos || !campanaId || MAPAS_INTENTADOS.has(campanaId)) return;
    MAPAS_INTENTADOS.add(campanaId);
    hacerMesa({ tipo: 'ensenar-mapas' });
  }, [esDm, cargada, mapasEscondidos, campanaId, hacerMesa]);
  // Soltar un mapa sobre el tablero: se guarda en Recursos y se abre «Escena nueva» con él (M-1c)
  const [mapaSoltado, setMapaSoltado] = useState<string | null>(null);
  const soltar = useSoltarMapa(esDm, setMapaSoltado);
  const estadoMesa = estadoCampana;
  // Las fichas del mapa (M-2): la capa encima del lienzo, la caja de selección y soltar personajes y criaturas
  const [bloque, setBloque] = useState<string | null>(null);
  const fichas = useFichasTablero({
    esDm: esDm && !tablero.comoJugador, escenaId: tablero.escena?.id, vista, control, onVerFicha,
    onBloque: (id) => { setCajon(null); setBloque(id); },
  });
  const { verMapa } = useChat();
  const escenaId = tablero.escena?.id;
  const elegida = fichas.elegidas.length === 1 ? fichas.elegidas[0] : undefined;
  const fichaId = elegida && !elegida.esPersonaje ? elegida.ficha.id : undefined;
  useEffect(() => {
    if (!esDm || !escenaId) return;
    verMapa({ escenaId, fichaId });
    return () => verMapa(null);
  }, [esDm, escenaId, fichaId, verMapa]);

  const oyentes = useMemo<OyentesLienzo>(() => ({ ...tablero.oyentes, caja: fichas.caja }), [tablero.oyentes, fichas.caja]);
  type Soltar = Partial<Record<'onDragOver' | 'onDragLeave' | 'onDrop', (e: DE) => void>>;
  const sp = soltar.props as Soltar;
  const propsSoltar: Soltar = {
    ...sp,
    onDragOver: (e) => { if (fichas.soltar.acepta(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; return; } sp.onDragOver?.(e); },
    onDrop: (e) => { if (fichas.soltar.onDrop(e)) return; sp.onDrop?.(e); },
  };
  const pausa = !!estadoMesa.mesa?.pausa;

  // Escape cierra la pestaña abierta (si no hay un diálogo encima que lo use antes)
  useEffect(() => {
    if (!cajon) return;
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) setCajon(null); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [cajon]);

  return (
    <section className={`mesa-tv ${compacto ? 'compacta' : ''}`} aria-label="Tablero virtual" style={{ '--barra': `${barra}px` } as CSSProperties}>
      <div className={`mesa-tv-mapa ${soltar.encima ? 'soltando' : ''} ${alineando ? 'alineando' : ''}`} {...propsSoltar}>
        {!fallo && (
          <TableroLienzo vista={vista} esDm={esDm && !tablero.comoJugador} cuadricula={paneles.cuadricula} control={control} onFallo={setFallo}
            oyentes={oyentes} escenaId={tablero.escena?.id ?? null}
            capa={<BarreraErrores donde="las fichas del mapa" clave={tablero.escena?.id} compacta>{fichas.capa}</BarreraErrores>} />
        )}
        {fallo ? (
          <div className="mesa-tv-aviso" role="alert">
            <span className="mesa-eyebrow">Tablero</span>
            <h2>No se pudo abrir el tablero</h2>
            <p className="mesa-pista">Este navegador no ha podido dibujar el mapa ({fallo}). Prueba con otro navegador o actualiza el que tienes.</p>
          </div>
        ) : !tablero.escena && (
          <p className="mesa-tv-aviso chico">
            {esDm ? 'Aún no hay ninguna escena: créala en la pestaña de escenas, a la izquierda.' : 'Cuando el Máster monte el tablero, la partida se verá aquí.'}
          </p>
        )}
        {esDm && tablero.escena && tablero.escena.id !== tablero.delGrupo?.id && (
          <div className="mesa-tv-cinta" role="status">
            Estás viendo <b>{tablero.escena.nombre}</b>{tablero.delGrupo ? <> · el grupo está en <b>{tablero.delGrupo.nombre}</b></> : ' · los jugadores no la ven'}
            <button type="button" className="btn sec peq" onClick={() => tablero.ver(null)}>{tablero.delGrupo ? 'Volver con el grupo' : 'Cerrar'}</button>
          </div>
        )}
        {tablero.letrero && <p className="mesa-tv-letrero" role="status">El Máster os lleva a <b>{tablero.letrero}</b></p>}
        {pausa && tablero.escena && (
          <p className="mesa-tv-pausa" role="status">⌛ {esDm ? 'Has parado el movimiento de los jugadores' : 'El Máster ha parado el movimiento'}</p>
        )}
        {(soltar.encima || soltar.guardando) && (
          <p className="mesa-tv-soltar" aria-live="polite">{soltar.guardando ? 'Guardando el mapa en Recursos…' : 'Suelta el mapa para crear una escena'}</p>
        )}
        <AjustesMapa esDm={esDm} paneles={paneles} onAlternar={(id) => setPaneles((p) => alternarPanel(p, id))} onMapas={onMapas}
          onEncuadrar={fallo ? undefined : () => control.current?.encuadrar()}
          opcionesDm={esDm && !fallo ? [
            { id: 'seguidme', texto: 'Seguid mi cámara', titulo: 'Los jugadores ven lo mismo que tú mientras esté marcado', si: tablero.seguidme, alternar: tablero.alternarSeguidme },
            { id: 'jugador', texto: 'Ver como jugador', titulo: 'Esconde la capa del Máster en tu pantalla', si: tablero.comoJugador, alternar: tablero.alternarComoJugador },
            { id: 'pausa', texto: 'Parar el movimiento', titulo: 'Los jugadores no pueden mover sus fichas mientras esté marcado', si: pausa, alternar: () => hacerMesa({ tipo: 'pausar-mesa', pausa: !pausa }) },
          ] : undefined} />
        {mapaSoltado && (
          <DialogoEscena mapaInicial={mapaSoltado} carpetas={porCarpetas(escenasDe(estadoMesa)).map((g) => g.carpeta).filter(Boolean)}
            onCerrar={(creada) => { setMapaSoltado(null); if (creada) tablero.ver(creada); }} />
        )}
      </div>

      <CintaIniciativa esDm={esDm} />
      <ColumnaGrupo esDm={esDm} onVerFicha={onVerFicha} arrastrable={esDm && !!tablero.escena} />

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
        {esDm && (
          <button type="button" className={`mesa-tv-pestana ${cajon === 'escenas' ? 'on' : ''}`} aria-expanded={cajon === 'escenas'} aria-controls="mesa-cajon-esc"
            title={cajon === 'escenas' ? 'Cerrar las escenas' : 'Escenas'} onClick={() => alternarCajon('escenas')}>
            <Icono d={UI.mapa} size={20} />
          </button>
        )}
        {esDm && (
          <button type="button" className={`mesa-tv-pestana ${cajon === 'criaturas' ? 'on' : ''}`} aria-expanded={cajon === 'criaturas'} aria-controls="mesa-cajon-cri"
            title={cajon === 'criaturas' ? 'Cerrar las criaturas' : 'Criaturas'} onClick={() => { setBloque(null); alternarCajon('criaturas'); }}>
            <Icono d={UI.calavera} size={20} />
          </button>
        )}
      </div>
      {cajon === 'criaturas' && esDm && (
        <div id="mesa-cajon-cri" className="mesa-tv-cajon cri" role="dialog" aria-label="Criaturas">
          <BarreraErrores donde="las criaturas" compacta>
            <CajonCriaturas escenaId={tablero.escena?.id} onPoner={(id) => { if (control.current) fichas.soltarEn({ criatura: id }, control.current.centro()); }} />
          </BarreraErrores>
        </div>
      )}
      {bloque && esDm && !cajon && (
        <div className="mesa-tv-cajon cri" role="dialog" aria-label="Bloque de la criatura">
          <BarreraErrores donde="el bloque de la criatura" clave={bloque} compacta>
            <PanelCriatura instanciaId={bloque} onCerrar={() => setBloque(null)} />
          </BarreraErrores>
        </div>
      )}
      {cajon === 'navegacion' && (
        <div id="mesa-cajon-nav" className="mesa-tv-cajon nav" role="dialog" aria-label="Navegación de la Mesa">
          <BarreraErrores donde="la navegación" compacta>{navegacion}</BarreraErrores>
        </div>
      )}
      {cajon === 'escenas' && esDm && (
        <div id="mesa-cajon-esc" className="mesa-tv-cajon escenas" role="dialog" aria-label="Escenas">
          <BarreraErrores donde="las escenas" compacta>
          <CajonEscenas viendo={tablero.escena?.id ?? null} onVer={(id) => tablero.ver(id === tablero.delGrupo?.id ? null : id)}
            ajustando={ajustando ? tablero.escena?.id ?? null : null}
            onAjustes={(id) => {
              tablero.ver(id === tablero.delGrupo?.id ? null : id);
              setAjustando(true);
              // En tableta no caben los dos uno junto a otro: el cajón se recoge
              if (compacto) setCajon(null);
            }} />
          </BarreraErrores>
        </div>
      )}
      {esDm && ajustando && tablero.escena && !fallo && (
        <div className={`mesa-tv-cajon cuadricula ${cajon === 'escenas' ? 'junto' : ''}`} role="dialog" aria-label="Cuadrícula de la escena">
          {alineando ? (
            <PanelAlinear al={alineando} mapa={tamanoMapa}
              onMover={(dx, dy, tam) => control.current?.moverAlineacion(dx, dy, tam)}
              onAnadir={() => setAlineando((a) => {
                if (!a?.rect || !a.n) return a;
                const r = a.rect, refs = [...a.refs, { x: Math.min(r.x, r.x + r.ancho), y: Math.min(r.y, r.y + r.alto), ancho: Math.abs(r.ancho), alto: Math.abs(r.alto), ...a.n }];
                control.current?.marcasAlinear(refs, null, true);
                return { refs, rect: null, n: null };
              })}
              onQuitar={(i) => setAlineando((a) => a && { ...a, refs: a.refs.filter((_, j) => j !== i) })}
              onIr={(z) => { const d = ZONAS.find((x) => x.id === z)!; control.current?.mirar(tamanoMapa.ancho * d.fx, tamanoMapa.alto * d.fy, 1.5); }}
              onCancelar={acabarAlinear} onProbar={tablero.probarCuadricula}
              onUsar={(c) => { tablero.cambiarCuadricula(c.cuadricula, true); acabarAlinear(); }} />
          ) : (
            <PanelEscena escena={tablero.escena} mapa={tablero.mapa} alineando={false}
              onCambiar={(c) => tablero.cambiarCuadricula(c)} onAlinear={empezarAlinear} onCerrar={() => setAjustando(false)} />
          )}
        </div>
      )}
      {cajon === 'herramientas' && (
        <div id="mesa-cajon-herr" className="mesa-tv-cajon herr" role="dialog" aria-label="Herramientas del mapa">
          <BarreraErrores donde="las herramientas del mapa" compacta><HerramientasMapa esDm={esDm} herramienta={fichas.herramienta} onHerramienta={fichas.setHerramienta} hayEscena={!!tablero.escena} /></BarreraErrores>
        </div>
      )}

      <BarreraErrores donde="la barra de mano" compacta>
        <BarraMano esDm={esDm} abierta={paneles.barra} compacto={compacto} onAlternar={() => setPaneles((p) => alternarPanel(p, 'barra'))} onCofre={onCofre}
          disposicion={disposicion} onDisposicion={setDisposicion} />
      </BarreraErrores>
      <TokenAmpliado esDm={esDm} />
    </section>
  );
}

/** Un icono de las tiras de las pestañas, con su nombre en un letrero al pasar el ratón. */
export function ItemIcono({ tip, children, className = '' }: { tip: string; children: ReactNode; className?: string }) {
  return <span className={`mesa-ic-item ${className}`} data-tip={tip}>{children}</span>;
}

/** El botón de los ajustes del mapa, en su esquina de arriba a la derecha, con su desplegable. */
/** Una casilla del menú de ajustes que solo ve el Máster (M-1e). */
interface OpcionDm { id: string; texto: string; titulo: string; si: boolean; alternar: () => void }

function AjustesMapa({ esDm, paneles, onAlternar, onMapas, onEncuadrar, opcionesDm }: {
  esDm: boolean; paneles: Paneles; onAlternar: (id: 'cuadricula') => void; onMapas?: () => void; onEncuadrar?: () => void; opcionesDm?: OpcionDm[];
}) {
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
          {opcionesDm?.map((o) => (
            <button key={o.id} type="button" role="menuitemcheckbox" aria-checked={o.si} aria-description={o.titulo} onClick={o.alternar}>
              <span className={`mesa-tv-check ${o.si ? 'on' : ''}`} aria-hidden="true" />{o.texto}
            </button>
          ))}
          {onEncuadrar && (
            <button type="button" role="menuitem" onClick={() => { setAbierto(false); onEncuadrar(); }}>
              <Icono d={UI.radar} size={16} />Ver el mapa entero
            </button>
          )}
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
 * Junto al retrato de un personaje caído (como en BG3): sus salvaciones de muerte, tres éxitos y tres fallos, o si ya
 * está estable o ha muerto. Sin esto, la columna solo decía «0/46».
 */
function MuerteEnColumna({ p }: { p: Personaje }) {
  const est = estadoMuerte(p);
  if (est === 'consciente') return null;
  const ex = p.muerte?.exitos ?? 0, fa = p.muerte?.fallos ?? 0;
  const texto = est === 'muerto' ? 'Muerto' : est === 'estable' ? 'Estable' : 'Cayendo';
  return (
    <span className={`mesa-tv-muerte ${est}`} role="status" aria-label={`${texto}: ${ex} éxitos y ${fa} fallos en las salvaciones de muerte`}>
      <b>{texto}</b>
      {est === 'cayendo' && (
        <span className="mesa-tv-muerte-pips" aria-hidden="true">
          {Array.from({ length: SALVACIONES_MUERTE }, (_, i) => <i key={`e${i}`} className={i < ex ? 'exito on' : 'exito'} />)}
          {Array.from({ length: SALVACIONES_MUERTE }, (_, i) => <i key={`f${i}`} className={i < fa ? 'fallo on' : 'fallo'} />)}
        </span>
      )}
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
  // El Máster elige un token con un clic para enseñarlo con Mayús + Z (también vale dejar el ratón encima)
  const [sel, setSel] = useState<string | null>(null);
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
            <li key={p.id} className={`${actua ? 'turno' : ''} ${oculta ? 'oculta' : ''}`} aria-current={actua ? 'step' : undefined}
              title={`${a.nombre}${oculta ? ' · oculta' : ''}${esDm ? ' · clic: elegir; Mayús + Z: enseñarlo a los jugadores' : ''}`} onClick={esDm ? () => setSel((x) => (x === p.id ? null : p.id)) : undefined}>
              {marca && <span className="mesa-tv-ini-ronda" title={`Ronda ${enc.ronda + 1}`} data-n={enc.ronda + 1}>{enc.ronda + 1}</span>}
              <Token nombre={a.nombre} token={a.tokenUrl} actorId={a.id} seleccionado={esDm && sel === p.id} color={pj?.color} tam={tam} pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales}
                modoVida={modoVida(reglasMesaDe(estado).vidaMonstruos, { esDm, esPersonaje: !!pj })} ca={pj || esDm ? a.ca : undefined}
                bando={pj ? 'aliado' : 'enemigo'} turno={actua} caido={a.caido} marca={p.iniciativa} />
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** El grupo, en columna de tokens a la izquierda y encima del mapa, con sus condiciones al lado. Cada uno lleva a su ficha. */
function ColumnaGrupo({ esDm, onVerFicha, arrastrable }: { esDm: boolean; onVerFicha: (id: string) => void; arrastrable?: boolean }) {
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
            <button type="button" onClick={() => onVerFicha(p.id)} title={`${p.nombre} · abrir su ficha${arrastrable ? '; arrástralo al mapa para ponerlo' : ''}`}
              {...(arrastrable ? propsArrastrar({ personaje: p.id }) : {})}>
              <Token nombre={p.nombre} token={p.tokenUrl} actorId={p.id} color={p.color} tam={compacto ? 56 : 74} pv={a.pvActual} max={a.pvMax} temp={a.pvTemporales}
                modoVida={modoVida(reglasMesaDe(estado).vidaMonstruos, { esDm, esPersonaje: true })} ca={a.ca} turno={turno === p.id} caido={a.caido} />
            </button>
            {a.caido ? <MuerteEnColumna p={p} /> : <Condiciones a={a} max={compacto ? 2 : 4} tam={compacto ? 16 : 20} />}
            {/* Llevado por el Máster a otra escena que la del grupo (B1) */}
            {(() => {
              const otra = escena(estado, estado.mesa?.jugadores?.[p.id]);
              return otra ? <span className="mesa-tv-otra" title={`${p.nombre} está en «${otra.nombre}»`}>{otra.nombre}</span> : null;
            })()}
          </li>
        );
      })}
    </ul>
  );
}

/** Las herramientas del mapa: llegan con el tablero (B1). El registro sí funciona ya. */
function HerramientasMapa({ esDm, herramienta, onHerramienta, hayEscena }: {
  esDm: boolean; herramienta: 'regla' | 'dificil' | null; onHerramienta: (h: 'regla' | 'dificil' | null) => void; hayEscena: boolean;
}) {
  const { estado } = useCofre();
  const chat = useChat();
  const usaRegistro = herramientasDe(estado).registro;
  const futuras: { t: string; d: string; dm?: boolean }[] = [
    { t: 'Seleccionar', d: UI.mano },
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
      {hayEscena && (
        <ItemIcono tip="Medir (M): arrastra por el mapa; clic derecho o P, un punto intermedio">
          <button type="button" className={`mesa-boton ${herramienta === 'regla' ? 'on' : ''}`} aria-label="Medir" aria-pressed={herramienta === 'regla'}
            onClick={() => onHerramienta(herramienta === 'regla' ? null : 'regla')}>
            <Icono d={UI.radar} size={22} />
          </button>
        </ItemIcono>
      )}
      {hayEscena && esDm && (
        <ItemIcono tip="Terreno difícil: pinta casillas arrastrando (Mayús: borra)">
          <button type="button" className={`mesa-boton ${herramienta === 'dificil' ? 'on' : ''}`} aria-label="Terreno difícil" aria-pressed={herramienta === 'dificil'}
            onClick={() => onHerramienta(herramienta === 'dificil' ? null : 'dificil')}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="M3 20h18M4 17l4.5-9 4 6 3-4 4.5 7" /></svg>
          </button>
        </ItemIcono>
      )}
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

