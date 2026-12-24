// El tablero virtual (A5.1, a lo Baldur's Gate 3): el mapa ocupa toda la pantalla y es lo que manda; lo demás va en
// sus bordes, sin ventanas. Arriba, la cinta de iniciativa, que solo aparece mientras hay combate; a la izquierda, la
// pestaña GRUPO (ui/mesa/PanelGrupo.tsx), espejo del Registro de la derecha; abajo, la barra de mano incrustada en el
// borde (se pliega) y, en la esquina, el botón de viaje al cofre (ui/BotonViaje.tsx). La navegación de la Mesa (solo iconos) y las herramientas del mapa van en dos pestañas retráctiles
// del borde izquierdo, cerradas de entrada. Los ajustes del mapa, en su esquina de arriba: solo lo que se usa jugando.
// La preparación de cada escena (cuadrícula, lienzo, colores, alinear) va en «Cuadrícula de la escena», que se abre
// con el engranaje de cada escena en el cajón de escenas.
// Todos los retratos son el mismo componente, el token (ui/Token.tsx): la vida y la CA van dentro de él.
// Lo que recuerda cada navegador (barra plegada, cuadrícula) está en domain/mesaPaneles.ts.

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { esMapa, puedeVerDocumento } from '../../domain/diario';
import { herramientasDe } from '../../domain/herramientas';
import { altoBarra, alternarPanel, leerPaneles, type Paneles } from '../../domain/mesaPaneles';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { useChat } from '../chatCtx';
import { ICONOS, UI } from '../iconos';
import { useLienzo } from '../lienzo';
import { Icono, PantallaVacia } from '../piezas';
import { BarraMano, useDisposicionBarra, useQuienBarra } from './BarraMano';
import { TableroLienzo, type ControlTablero } from './TableroLienzo';
import { cancelarPeticion, usePeticionObjetivo } from './apuntarMesa';
import { VentanaAtajos } from '../Atajos';
import { ponerMando } from './mandoMesa';
import { dejarDeSenalar, senalar } from '../../store/senalado';
import { TokenAmpliado, useEnsenarToken } from './TokenAmpliado';
import { VentanaRespuesta } from './VentanaRespuesta';
import { hayDialogoAbierto } from '../Dialogos';
import { BarreraErrores } from '../BarreraErrores';
import { BotonViaje } from '../BotonViaje';
import { useTablero } from './usoTablero';
import { escenasDe, porCarpetas, principalDe } from '../../domain/escenas';
import { CASILLAS_REFERENCIA, ZONAS } from '../../domain/alineacion';
import { CajonEscenas, DialogoEscena } from './CajonEscenas';
import { useFichasTablero, type HerramientaMapa } from './CapaFichas';
import { PaletaNiebla } from './NieblaMesa';
import { PaletaMuros } from './MurosMesa';
import { PanelVision } from './VisionMesa';
import type { Escena } from '../../domain/escenas';
import { PaletaFiguras } from './FigurasMesa';
import { CajonBotin } from './CajonBotin';
import { CajonCriaturas, PanelCriatura } from './CajonCriaturas';
import { PanelGrupo, useGrupoAbierto } from './PanelGrupo';
import { InfoHudProvider } from './InfoHud';
import { AreaMesaProvider } from './AreaMesa';
import { AvisoTuTurno, CintaIniciativa, EncimaBarra, useCentrarActor, useSeguirTurno, useTurnoEnMesa } from './CombateMesa';
import type { DragEvent as DE } from 'react';
import type { OyentesLienzo } from '../../tablero/Lienzo';
import { PanelAlinear, PanelEscena, useSoltarMapa, type Alineando } from './AjustesCuadricula';
import { useVigiaMesa } from './vigiaMesa';
import { alternarMenu, cerrarMenu, useCerrarFuera, useMenuAbierto, useMenuLigado, useMenuMesa } from './menuMesa';

const CLAVE = 'cofre:mesa-paneles';
const leer = () => { try { return localStorage.getItem(CLAVE); } catch { return null; } };
const guardar = (v: Paneles) => { try { localStorage.setItem(CLAVE, JSON.stringify(v)); } catch { /* solo esta sesión */ } };


type Cajon = 'escenas' | 'criaturas' | 'botin' | null;
const CAJONES = ['escenas', 'criaturas', 'botin'] as const;

/** Las campañas en las que ya se ha intentado crear la escena principal en esta sesión (hasta recargar la página). */
const PRINCIPAL_INTENTADA = new Set<string>();
/** Lo mismo con los mapas escondidos de antes: se enseñan una vez por campaña y sesión. */
const MAPAS_INTENTADOS = new Set<string>();

interface Props {
  esDm: boolean;
  /** Del Máster: el botón «Preparar la partida» (las pantallas de gestión), arriba en la tira de la izquierda. */
  preparar?: ReactNode;
  /** Diario y buscador, en la tira. */
  consulta: ReactNode;
  /** Al pie de la tira: deshacer, el reloj, la campaña y los ajustes. */
  sistema: ReactNode;
  onCofre: () => void;
  /** Abre la ficha individual de un personaje (en el cofre). */
  onVerFicha: (id: string) => void;
  /** Para el Máster: abrir los mapas de la campaña. */
  onMapas?: () => void;
}

export function EsqueletoMesa({ esDm, preparar, consulta, sistema, onCofre, onVerFicha, onMapas }: Props) {
  const [paneles, setPaneles] = useState<Paneles>(() => leerPaneles(leer()));
  useEffect(() => guardar(paneles), [paneles]);
  // Los cajones, como todo lo que se abre desde la tira, se llevan en una sola cuenta (menuMesa.ts): abrir uno cierra los demás
  const menu = useMenuAbierto();
  const cajon: Cajon = CAJONES.find((c) => c === menu) ?? null;
  const cerrarCajon = () => { if (cajon) cerrarMenu(cajon); };
  const [grupoAbierto, alternarGrupo] = useGrupoAbierto();
  const { compacto, ancho } = useLienzo();
  // El móvil en vertical: no cabe la primera fila de la barra entera
  const estrecha = compacto && ancho < 620;
  const quien = useQuienBarra(esDm);
  const [disposicion, setDisposicion] = useDisposicionBarra(quien.clave);
  const barra = altoBarra(paneles, compacto, disposicion.filas);
  // El Registro (ui/PanelChat.tsx) vive fuera del tablero: el alto de la barra se publica en la raíz para que se pare
  // encima de ella, como el panel del Grupo (styles/hud.css), y no tape las casillas de conjuros
  useEffect(() => {
    const raiz = document.documentElement;
    raiz.style.setProperty('--barra-mesa', `${barra}px`);
    return () => { raiz.style.removeProperty('--barra-mesa'); };
  }, [barra]);
  const alternarCajon = (c: Exclude<Cajon, null>) => alternarMenu(c);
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
  useVigiaMesa(esDm && cargada);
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
    onBloque: (id) => setBloque(id),
  });
  // El bloque de una criatura sale donde los cajones: abrir otro menú lo cierra, y cambiar de escena también (era de otra)
  useMenuLigado('bloque', !!bloque, () => setBloque(null));
  useEffect(() => { setBloque(null); }, [escenaAbierta]);
  // Las paletas de niebla, muros y figuras salen junto a la tira: abrir otro menú apaga la herramienta
  const conPaleta = fichas.herramienta === 'niebla' || fichas.herramienta === 'muros' || fichas.herramienta === 'figuras';
  useMenuLigado('paleta', conPaleta, () => fichas.setHerramienta(null));
  const { verMapa } = useChat();
  const escenaId = tablero.escena?.id;
  const elegida = fichas.elegidas.length === 1 ? fichas.elegidas[0] : undefined;
  const fichaId = elegida && !elegida.esPersonaje ? elegida.ficha.id : undefined;
  useEffect(() => {
    if (!esDm || !escenaId) return;
    verMapa({ escenaId, fichaId });
    return () => verMapa(null);
  }, [esDm, escenaId, fichaId, verMapa]);

  // La visión (M-7): lo que pinta el lienzo; el Máster la ve velada salvo mirando como jugador
  const { campo, exploradas } = fichas;
  const vision = useMemo(() => (campo ? { campo, opaca: !esDm || tablero.comoJugador, exploradas } : null), [campo, esDm, tablero.comoJugador, exploradas]);
  // Con la mano no hay caja de selección: el botón izquierdo mueve el mapa
  const conMano = fichas.herramienta === 'mano';
  const oyentes = useMemo<OyentesLienzo>(() => ({ ...tablero.oyentes, ...(conMano ? {} : { caja: fichas.caja }) }), [tablero.oyentes, fichas.caja, conMano]);
  type Soltar = Partial<Record<'onDragOver' | 'onDragLeave' | 'onDrop', (e: DE) => void>>;
  const sp = soltar.props as Soltar;
  const propsSoltar: Soltar = {
    ...sp,
    onDragOver: (e) => { if (fichas.soltar.acepta(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; return; } sp.onDragOver?.(e); },
    onDrop: (e) => { if (fichas.soltar.onDrop(e)) return; sp.onDrop?.(e); },
  };
  const pausa = !!estadoMesa.mesa?.pausa;
  // El combate en el tablero (M-4): la cámara sigue a quien actúa; clic en la cinta centra su ficha
  const [seguir, alternarSeguir] = useSeguirTurno();
  const centrar = useCentrarActor(esDm && !tablero.comoJugador, escenaId, vista, control);
  useTurnoEnMesa(esDm, seguir, centrar);
  // Un jugador entra en cada escena mirando a su personaje, de cerca (con el mapa entero, las fichas salían diminutas);
  // «Ver el mapa entero», en los ajustes del mapa. El lienzo tarda en estar listo: se prueba hasta que deja
  const propioId = quien.propio?.id;
  const centrarVivo = useRef(centrar);
  centrarVivo.current = centrar;
  // El Máster ve el mapa entero para preparar; con un combate en marcha (y la cámara siguiendo el turno), a quien actúa
  const enTurno = useRef<string | null | undefined>(null);
  enTurno.current = (seguir || compacto) && estadoMesa.encuentro?.activo ? estadoMesa.encuentro.turno : null;
  useEffect(() => {
    const aQuien = esDm ? enTurno.current : propioId;
    if (!aQuien || !escenaId) return;
    let quedan = 25;
    const t = setInterval(() => { if (centrarVivo.current(aQuien, true) || --quedan <= 0) clearInterval(t); }, 200);
    // Quien ya ha tocado el mapa manda: no se le mueve debajo de la ficha que acaba de agarrar
    const parar = () => clearInterval(t);
    window.addEventListener('pointerdown', parar, true);
    window.addEventListener('wheel', parar, true);
    return () => { parar(); window.removeEventListener('pointerdown', parar, true); window.removeEventListener('wheel', parar, true); };
  }, [esDm, propioId, escenaId, vista.ancho, vista.alto]);
  const avisarCinta = useAvisar();
  const avisarSinFicha = (id: string) => {
    const nombre = estadoMesa.personajes.find((p) => p.id === id)?.nombre ?? (estadoMesa.instancias ?? []).find((i) => i.id === id)?.nombre;
    if (nombre) avisarCinta(`${nombre} no tiene ficha en esta escena`);
  };

  // Para el buscador rápido (Ctrl + K), que vive fuera del tablero
  const mandoVivo = useRef({ fichas: fichas.vistas, centrar, ver: tablero.ver, delGrupo: tablero.delGrupo?.id });
  mandoVivo.current = { fichas: fichas.vistas, centrar, ver: tablero.ver, delGrupo: tablero.delGrupo?.id };
  useEffect(() => ponerMando({
    fichas: () => mandoVivo.current.fichas,
    // Centrada y encendida un momento, para dar con ella a la primera
    centrar: (id) => { mandoVivo.current.centrar(id, true); senalar(id, 'lista'); setTimeout(() => dejarDeSenalar(id), 1800); },
    verEscena: (id) => mandoVivo.current.ver(id === mandoVivo.current.delGrupo ? null : id),
  }), []);

  // Escape cierra el cajón o el bloque de la criatura abiertos (si no hay un diálogo encima que lo use antes). Se escucha
  // antes que los atajos del mapa: con la criatura elegida, soltarla se comía el Escape y el bloque no se cerraba
  const hayCajon = !!cajon || !!bloque;
  useEffect(() => {
    if (!hayCajon) return;
    const f = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || hayDialogoAbierto()) return;
      // Un campo del cajón que se cierra con su propio Escape (el nombre de una carpeta)
      if ((e.target as Element | null)?.closest?.('[data-escape-propio]')) return;
      e.preventDefault();
      const m = menuAbiertoAhora.current;
      if (m) cerrarMenu(m);
    };
    window.addEventListener('keydown', f, true);
    return () => window.removeEventListener('keydown', f, true);
  }, [hayCajon]);
  const menuAbiertoAhora = useRef<Exclude<Cajon, null> | 'bloque' | null>(null);
  menuAbiertoAhora.current = cajon ?? (bloque ? 'bloque' : null);

  return (
    <InfoHudProvider>
    <AreaMesaProvider control={control} escenaId={tablero.escena?.id} g={{ px: vista.pxCasilla, ox: vista.rejilla?.dx ?? 0, oy: vista.rejilla?.dy ?? 0 }}>
    <section className={`mesa-tv ${compacto ? 'compacta' : ''} ${estrecha ? 'estrecha' : ''}`} aria-label="Tablero virtual" style={{ '--barra': `${barra}px` } as CSSProperties}>
      <div className={`mesa-tv-mapa ${soltar.encima ? 'soltando' : ''} ${alineando ? 'alineando' : ''} ${conMano ? 'con-mano' : ''}`} {...propsSoltar}>
        {!fallo && (
          <TableroLienzo vista={vista} esDm={esDm && !tablero.comoJugador} cuadricula={paneles.cuadricula} control={control} onFallo={setFallo}
            oyentes={oyentes} escenaId={tablero.escena?.id ?? null}
            niebla={tablero.escena?.niebla} nieblaOpaca={!esDm || tablero.comoJugador} vision={vision} figuras={tablero.escena?.figuras}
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
        <PreguntaObjetivo />
        {(soltar.encima || soltar.guardando) && (
          <p className="mesa-tv-soltar" aria-live="polite">{soltar.guardando ? 'Guardando el mapa en Recursos…' : 'Suelta el mapa para crear una escena'}</p>
        )}
        {mapaSoltado && (
          <DialogoEscena mapaInicial={mapaSoltado} carpetas={porCarpetas(escenasDe(estadoMesa)).map((g) => g.carpeta).filter(Boolean)}
            onCerrar={(creada) => { setMapaSoltado(null); if (creada) tablero.ver(creada); }} />
        )}
      </div>

      <CintaIniciativa esDm={esDm} seguir={seguir} onSeguir={alternarSeguir}
        onCentrar={(id) => { if (!centrar(id)) avisarSinFicha(id); }} />
      <EncimaBarra esDm={esDm} />
      <PanelGrupo esDm={esDm} onVerFicha={onVerFicha} arrastrable={esDm && !!tablero.escena}
        onCentrar={(id) => { if (!centrar(id, true)) avisarSinFicha(id); }}
        // Los cajones y el bloque de una criatura salen en el mismo sitio: mientras están, el grupo se recoge (y vuelve solo)
        abierto={grupoAbierto && !cajon && !bloque} onAlternar={() => { if (cajon || bloque) { cerrarCajon(); setBloque(null); if (grupoAbierto) return; } alternarGrupo(); }} />
      <AvisoTuTurno esDm={esDm && !tablero.comoJugador} />

      {/* La tira de la izquierda, siempre a la vista: todo lo que se usa jugando a un clic, por grupos. Lo que abre un
          cajón (escenas, criaturas) lo abre al lado; las herramientas del mapa se encienden y se apagan aquí mismo. */}
      <nav className="mesa-riel" aria-label="Herramientas de la Mesa">
        {esDm && (
          <div className="mesa-riel-grupo" role="group" aria-label="Preparar">
            <ItemIcono tip="Escenas: mapas de la campaña y dónde está el grupo">
              <button type="button" className={`mesa-boton ${cajon === 'escenas' ? 'on' : ''}`} aria-label="Escenas" aria-expanded={cajon === 'escenas'} aria-controls="mesa-cajon-esc"
                onClick={() => alternarCajon('escenas')}>
                <Icono d={UI.mapa} size={22} />
              </button>
            </ItemIcono>
            <ItemIcono tip="Criaturas: ponerlas en el mapa y preparar encuentros">
              <button type="button" className={`mesa-boton ${cajon === 'criaturas' ? 'on' : ''}`} aria-label="Criaturas" aria-expanded={cajon === 'criaturas'} aria-controls="mesa-cajon-cri"
                onClick={() => alternarCajon('criaturas')}>
                <Icono d={UI.calavera} size={22} />
              </button>
            </ItemIcono>
            <ItemIcono tip="Botín y tiendas: cofres, vendedores y objetos en el mapa">
              <button type="button" className={`mesa-boton ${cajon === 'botin' ? 'on' : ''}`} aria-label="Botín y tiendas" aria-expanded={cajon === 'botin'} aria-controls="mesa-cajon-botin"
                onClick={() => alternarCajon('botin')}>
                <Icono d={UI.cofre} size={22} />
              </button>
            </ItemIcono>
            {preparar}
          </div>
        )}
        <BarreraErrores donde="las herramientas del mapa" compacta>
          <HerramientasMapa esDm={esDm} herramienta={fichas.herramienta} onHerramienta={fichas.setHerramienta} hayEscena={!!tablero.escena}
            escenaId={tablero.escena?.id} escena={tablero.escena} comoJugador={tablero.comoJugador} onComoJugador={tablero.alternarComoJugador} />
        </BarreraErrores>
        {esDm && tablero.escena && !fallo && (
          <div className="mesa-riel-grupo" role="group" aria-label="Lo que ven los jugadores">
            <ItemIcono tip={tablero.comoJugador ? 'Viendo como jugador: pulsa para volver a verlo todo' : 'Ver como jugador: esconde la capa del Máster y lo que tapa la niebla'}>
              <button type="button" className={`mesa-boton ${tablero.comoJugador ? 'on' : ''}`} aria-label="Ver como jugador" aria-pressed={tablero.comoJugador} onClick={tablero.alternarComoJugador}>
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="7.5" r="3.5" /><path d="M5 20c.6-4 3.4-6 7-6s6.4 2 7 6" />
                </svg>
              </button>
            </ItemIcono>
            <ItemIcono tip={tablero.seguidme ? 'Los jugadores siguen tu cámara: pulsa para soltarlos' : 'Seguid mi cámara: los jugadores ven lo mismo que tú'}>
              <button type="button" className={`mesa-boton ${tablero.seguidme ? 'on' : ''}`} aria-label="Seguid mi cámara" aria-pressed={tablero.seguidme} onClick={tablero.alternarSeguidme}>
                <Icono d={UI.camara} size={22} />
              </button>
            </ItemIcono>
            <ItemIcono tip={pausa ? 'Movimiento parado: pulsa para dejar mover a los jugadores' : 'Parar el movimiento de los jugadores'}>
              <button type="button" className={`mesa-boton ${pausa ? 'on alerta' : ''}`} aria-label="Parar el movimiento" aria-pressed={pausa} onClick={() => hacerMesa({ tipo: 'pausar-mesa', pausa: !pausa })}>
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                  <circle cx="12" cy="12" r="9" /><path d="M9.5 8.5v7M14.5 8.5v7" />
                </svg>
              </button>
            </ItemIcono>
          </div>
        )}
        <div className="mesa-riel-grupo" role="group" aria-label="Consultar">{consulta}</div>
        <div className="mesa-riel-grupo mesa-riel-pie" role="group" aria-label="Campaña">
          <AjustesMapa esDm={esDm} paneles={paneles} escena={esDm && !fallo ? tablero.escena : undefined} onAlternar={(id) => setPaneles((p) => alternarPanel(p, id))} onMapas={onMapas}
            onSombra={() => fichas.setHerramienta('sombra')} onEncuadrar={fallo ? undefined : () => control.current?.encuadrar()} />
          {sistema}
        </div>
      </nav>
      {cajon === 'criaturas' && esDm && (
        <div id="mesa-cajon-cri" className="mesa-tv-cajon cri" role="dialog" aria-label="Criaturas">
          <BarreraErrores donde="las criaturas" compacta>
            <CajonCriaturas escenaId={tablero.escena?.id} onPoner={(id) => { if (control.current) fichas.soltarEn({ criatura: id }, control.current.centro()); }}
              onSacar={fichas.sacarEncuentro} onVerEscena={(id) => tablero.ver(id === tablero.delGrupo?.id ? null : id)} />
          </BarreraErrores>
        </div>
      )}
      {cajon === 'botin' && esDm && (
        <div id="mesa-cajon-botin" className="mesa-tv-cajon cri" role="dialog" aria-label="Botín y tiendas">
          <BarreraErrores donde="el botín y las tiendas" compacta>
            <CajonBotin escenaId={tablero.escena?.id} onPoner={(d) => { if (control.current) fichas.soltarEn(d, control.current.centro()); }} />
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
      {cajon === 'escenas' && esDm && (
        <div id="mesa-cajon-esc" className="mesa-tv-cajon escenas" role="dialog" aria-label="Escenas">
          <BarreraErrores donde="las escenas" compacta>
          <CajonEscenas viendo={tablero.escena?.id ?? null} onVer={(id) => tablero.ver(id === tablero.delGrupo?.id ? null : id)}
            ajustando={ajustando ? tablero.escena?.id ?? null : null}
            onAjustes={(id) => {
              tablero.ver(id === tablero.delGrupo?.id ? null : id);
              setAjustando(true);
              // En tableta no caben los dos uno junto a otro: el cajón se recoge
              if (compacto) cerrarCajon();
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
      <BarreraErrores donde="la barra de mano" compacta>
        <BarraMano esDm={esDm} abierta={paneles.barra} compacto={compacto} onAlternar={() => setPaneles((p) => alternarPanel(p, 'barra'))}
          disposicion={disposicion} onDisposicion={setDisposicion} />
      </BarreraErrores>
      <BarreraErrores donde="la ventana de reacciones" compacta><VentanaRespuesta esDm={esDm} /></BarreraErrores>
      <BotonViaje en="mesa" onIr={onCofre} />
      <TokenAmpliado esDm={esDm} />
    </section>
    </AreaMesaProvider>
    </InfoHudProvider>
  );
}

/** Un icono de las tiras de las pestañas, con su nombre en un letrero al pasar el ratón. */
export function ItemIcono({ tip, children, className = '' }: { tip: string; children: ReactNode; className?: string }) {
  return <span className={`mesa-ic-item ${className}`} data-tip={tip}>{children}</span>;
}

/** El botón de los ajustes del mapa (la vista: cuadrícula, pantalla completa, visión y luz), al pie de la tira, con su desplegable. */
function AjustesMapa({ esDm, paneles, onAlternar, onMapas, onEncuadrar, escena, onSombra }: {
  esDm: boolean; paneles: Paneles; escena?: Escena; onAlternar: (id: 'cuadricula') => void; onMapas?: () => void; onEncuadrar?: () => void; /** Enciende la herramienta de pintar la sombra (sol.ts). */ onSombra?: () => void;
}) {
  const { abierto, alternar, cerrar } = useMenuMesa('ajustes');
  const [atajos, setAtajos] = useState(false);
  const ancla = useRef<HTMLDivElement>(null);
  const [completa, setCompleta] = useState(() => typeof document !== 'undefined' && !!document.fullscreenElement);
  useEffect(() => {
    const f = () => setCompleta(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  }, []);
  useCerrarFuera(abierto, ancla, cerrar);
  const pantallaCompleta = () => {
    const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
    p?.catch(() => { /* el navegador no deja: no pasa nada */ });
  };
  return (
    <div className={`mesa-ic-item mesa-tv-ajustes ${abierto ? 'con-flotante' : ''}`} data-tip="Vista del mapa: cuadrícula, pantalla completa, visión y luz" ref={ancla}>
      <button type="button" className={`mesa-boton ${abierto ? 'on' : ''}`} aria-expanded={abierto} aria-haspopup="true" aria-label="Ajustes del mapa" onClick={alternar}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
          <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" /><circle cx="15" cy="6" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="18" r="2" />
        </svg>
      </button>
      {abierto && (
        <div className={`mesa-tv-menu ${escena ? 'ancho' : ''}`} role="menu" aria-label="Ajustes del mapa">
          <span className="mesa-eyebrow">Ajustes del mapa</span>
          <button type="button" role="menuitemcheckbox" aria-checked={paneles.cuadricula} onClick={() => onAlternar('cuadricula')}>
            <span className={`mesa-tv-check ${paneles.cuadricula ? 'on' : ''}`} aria-hidden="true" />Cuadrícula
          </button>
          <button type="button" role="menuitemcheckbox" aria-checked={completa} onClick={pantallaCompleta}>
            <span className={`mesa-tv-check ${completa ? 'on' : ''}`} aria-hidden="true" />Pantalla completa
          </button>
          {onEncuadrar && (
            <button type="button" role="menuitem" onClick={() => { cerrar(); onEncuadrar(); }}>
              <Icono d={UI.radar} size={16} />Ver el mapa entero
            </button>
          )}
          {esDm && onMapas && (
            <button type="button" role="menuitem" onClick={() => { cerrar(); onMapas(); }}>
              <Icono d={UI.mapa} size={16} />Elegir el mapa…
            </button>
          )}
          <button type="button" role="menuitem" onClick={() => { cerrar(); setAtajos(true); }}>
            <Icono d={UI.rayo} size={16} />Atajos de teclado (?)
          </button>
          {escena && <PanelVision escena={escena} onPintarSombra={onSombra && (() => { cerrar(); onSombra(); })} />}
        </div>
      )}
      {atajos && <VentanaAtajos onCerrar={() => setAtajos(false)} />}
    </div>
  );
}


/** Mientras se elige en el mapa a quién va un ataque, qué se está eligiendo y cómo dejarlo. */
function PreguntaObjetivo() {
  const peticion = usePeticionObjetivo();
  // Un conjuro lo dice en su tira, encima de la barra (LanzarConjuro.tsx)
  return peticion?.texto && (
    <div className="mesa-tv-apunta" role="status">
      {peticion.texto}<small>Esc o clic derecho: dejarlo</small>
      <button type="button" aria-label="Dejarlo" title="Dejarlo (Esc)" onClick={cancelarPeticion}>×</button>
    </div>
  );
}

/** Las herramientas del mapa (señalar un punto es Alt + clic, sin herramienta). */
function HerramientasMapa({ esDm, herramienta, onHerramienta, hayEscena, escenaId, escena, comoJugador, onComoJugador }: {
  esDm: boolean; herramienta: HerramientaMapa; onHerramienta: (h: HerramientaMapa) => void; hayEscena: boolean;
  /** Para la paleta de la niebla (M-5) y la de los muros (M-7). */
  escenaId?: string; escena?: Escena; comoJugador: boolean; onComoJugador: () => void;
}) {
  if (!hayEscena) return null;
  return (
    <div className="mesa-riel-grupo" role="group" aria-label="Herramientas del mapa">
      <ItemIcono tip="Elegir y mover fichas (Esc)">
        <button type="button" className={`mesa-boton ${herramienta === null ? 'on' : ''}`} aria-label="Elegir y mover fichas" aria-pressed={herramienta === null}
          onClick={() => onHerramienta(null)}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="M6 3l12 10-6 .8L9 20z" /></svg>
        </button>
      </ItemIcono>
      <ItemIcono tip="Mover el mapa (V): arrástralo con el botón izquierdo">
        <button type="button" className={`mesa-boton ${herramienta === 'mano' ? 'on' : ''}`} aria-label="Mover el mapa" aria-pressed={herramienta === 'mano'}
          onClick={() => onHerramienta(herramienta === 'mano' ? null : 'mano')}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M8 12.5V6.2a1.5 1.5 0 0 1 3 0V11M11 11V4.6a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v6M17 9.6a1.5 1.5 0 0 1 3 0V14c0 4-2.6 7-6.6 7-3 0-4.6-1.3-6.2-3.8L4.3 13.5c-1-1.6 1-3 2.2-1.8L8 13.4" /></svg>
        </button>
      </ItemIcono>
      {hayEscena && (
        <ItemIcono tip="Medir distancias (M): arrastra por el mapa; clic derecho o P, un punto intermedio">
          <button type="button" className={`mesa-boton ${herramienta === 'regla' ? 'on' : ''}`} aria-label="Medir" aria-pressed={herramienta === 'regla'}
            onClick={() => onHerramienta(herramienta === 'regla' ? null : 'regla')}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
              <path d="M3 16.5 16.5 3 21 7.5 7.5 21z" /><path d="M7 12.5l1.8 1.8M9.8 9.7l2.6 2.6M12.6 6.9l1.8 1.8M15.4 4.1l2.6 2.6" />
            </svg>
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
      {/* Solo con el sol puesto (Visión y luz): sin él, la sombra no hace nada */}
      {esDm && (escena?.sol || herramienta === 'sombra') && (
        <ItemIcono tip="Pintar la sombra: donde no da el sol (Mayús: borra)">
          <button type="button" className={`mesa-boton ${herramienta === 'sombra' ? 'on' : ''}`} aria-label="Pintar la sombra" aria-pressed={herramienta === 'sombra'}
            onClick={() => onHerramienta(herramienta === 'sombra' ? null : 'sombra')}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="8" r="3.5" /><path d="M8 1.5v1M1.5 8h1M3.4 3.4l.7.7M12.6 3.4l-.7.7M3.4 12.6l.7-.7" /><path d="M10 21a3.5 3.5 0 0 1 .4-7 4.5 4.5 0 0 1 8.5 1.2A3 3 0 0 1 18.5 21z" fill="currentColor" fillOpacity=".35" /></svg>
          </button>
        </ItemIcono>
      )}
      {hayEscena && esDm && escenaId && (
        <ItemIcono tip="Niebla (N): tapa y destapa el mapa" className={herramienta === 'niebla' ? 'con-flotante' : ''}>
          <button type="button" className={`mesa-boton ${herramienta === 'niebla' ? 'on' : ''}`} aria-label="Niebla" aria-pressed={herramienta === 'niebla'}
            onClick={() => onHerramienta(herramienta === 'niebla' ? null : 'niebla')}>
            <Icono d={UI.ojo} size={22} />
          </button>
          {herramienta === 'niebla' && <PaletaNiebla escenaId={escenaId} comoJugador={comoJugador} onComoJugador={onComoJugador} />}
        </ItemIcono>
      )}
      {hayEscena && esDm && escena && (
        <ItemIcono tip="Muros y luces (W): muros, puertas y luces del mapa" className={herramienta === 'muros' ? 'con-flotante' : ''}>
          <button type="button" className={`mesa-boton ${herramienta === 'muros' ? 'on' : ''}`} aria-label="Muros y luces" aria-pressed={herramienta === 'muros'}
            onClick={() => onHerramienta(herramienta === 'muros' ? null : 'muros')}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="M3 6h18v12H3zM3 12h18M9 6v6M15 12v6" /></svg>
          </button>
          {herramienta === 'muros' && <PaletaMuros escena={escena} />}
        </ItemIcono>
      )}
      {hayEscena && esDm && escenaId && (
        <ItemIcono tip="Figuras (G): formas de color para teñir el mapa" className={herramienta === 'figuras' ? 'con-flotante' : ''}>
          <button type="button" className={`mesa-boton ${herramienta === 'figuras' ? 'on' : ''}`} aria-label="Figuras" aria-pressed={herramienta === 'figuras'}
            onClick={() => onHerramienta(herramienta === 'figuras' ? null : 'figuras')}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="currentColor" fillOpacity=".35" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><rect x="3" y="9" width="11" height="11" rx="1" /><circle cx="15" cy="9" r="6" /></svg>
          </button>
          {herramienta === 'figuras' && <PaletaFiguras escenaId={escenaId} />}
        </ItemIcono>
      )}
    </div>
  );
}

/** El diario, como un icono más de la navegación: abre al lado la lista para leer sin salir de la Mesa. Se cierra con
 *  Escape, con un clic fuera o al abrir otro menú de la tira. Vacío, lleva a escribir en el diario del cofre. */
export function BotonDiario({ esDm, onEscribir }: { esDm: boolean; /** Ir al diario del cofre, a escribir. */ onEscribir?: () => void }) {
  const { estado, rol } = useCofre();
  const { abierto, alternar, cerrar } = useMenuMesa('diario');
  const ancla = useRef<HTMLSpanElement>(null);
  useCerrarFuera(abierto, ancla, cerrar);
  const [ver, setVer] = useState<string | null>(null);
  if (!herramientasDe(estado).diario) return null;
  const mios = rol?.tipo === 'jugador' ? [rol.personajeId] : [];
  const docs = (estado.documentos ?? []).filter((d) => !d.recurso && puedeVerDocumento(d, esDm, mios));
  // Escribe el Máster y quien lleva un personaje (como en el diario del cofre); quien solo mira, no
  const escribe = esDm || rol?.tipo === 'jugador';
  return (
    <span ref={ancla} className={`mesa-ic-item ${abierto ? 'con-flotante' : ''}`} data-tip="Diario">
      <button type="button" className={`mesa-boton ${abierto ? 'on' : ''}`} aria-label="Diario" aria-haspopup="dialog" aria-expanded={abierto} onClick={alternar}>
        <Icono d={ICONOS.scroll} size={22} />
      </button>
      {abierto && (
        <section className="mesa-nav-flotante" role="dialog" aria-label="Diario">
          <span className="mesa-eyebrow">Diario</span>
          {docs.length === 0 ? (
            <PantallaVacia icono={ICONOS.scroll} titulo="El diario está en blanco"
              accion={escribe && onEscribir && { texto: esDm ? 'Escribir el primero' : 'Escribir la primera nota', hacer: () => { cerrar(); onEscribir(); } }}>
              {esDm ? 'Escribe en el diario del cofre un lugar, un PNJ o una carta, y elige quién lo ve.' : 'Aquí salen tus notas, las de la party y lo que el Máster comparta contigo.'}
            </PantallaVacia>
          ) : (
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
    </span>
  );
}
