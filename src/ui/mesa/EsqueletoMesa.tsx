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
import { esMapa } from '../../domain/diario';
import { altoBarra, alternarPanel, leerPaneles, type Paneles } from '../../domain/mesaPaneles';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { useChat } from '../chatCtx';
import { UI } from '../iconos';
import { esApaisado, useLienzo } from '../lienzo';
import { Icono } from '../piezas';
import { BarraMano, useDisposicionBarra, useQuienBarra } from './BarraMano';
import { TableroLienzo, useFalloLienzo, type ControlTablero } from './TableroLienzo';
import { cancelarPeticion, usePeticionObjetivo } from './apuntarMesa';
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
import { PanelAlinear, PanelEscena, type Alineando } from './AjustesCuadricula';
import { CajonObjetos } from './CajonObjetos';
import { DialogoMomento, TiraMomentos } from './MomentosMesa';
import { PreguntaImagen, useImagenNueva, usePiezasMesa, useSoltarImagenes } from './PiezasMesa';
import { useVigiaMesa } from './vigiaMesa';
import { PaletaMedir } from './MedirArea';
import { alternarMenu, cerrarMenu, useCerrarFuera, useMenuAbierto, useMenuLigado, useMenuMesa } from './menuMesa';

const CLAVE = 'cofre:mesa-paneles';
const leer = () => { try { return localStorage.getItem(CLAVE); } catch { return null; } };
const guardar = (v: Paneles) => { try { localStorage.setItem(CLAVE, JSON.stringify(v)); } catch { /* solo esta sesión */ } };


type Cajon = 'escenas' | 'objetos' | 'criaturas' | 'botin' | null;
const CAJONES = ['escenas', 'objetos', 'criaturas', 'botin'] as const;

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
  /** Las hojas de personaje abiertas (HojasMesa.tsx), dentro del proveedor de las fichas informativas. */
  encima?: ReactNode;
  /** Para el Máster: abrir una pantalla completa de preparación (si la campaña la usa). Sale al final de su cajón. */
  pantallas?: Partial<Record<PantallaCajon, () => void>>;
}

/** Las pantallas completas que se abren desde el final de un cajón (en vez de repetirlas en «Más del Máster»). */
export type PantallaCajon = 'mapas' | 'bestiario' | 'compendio' | 'cofres';

/** El pie de un cajón: lo mismo, en su pantalla completa (sale de la Mesa). */
function PieCajon({ enlaces }: { enlaces: [string, (() => void) | undefined][] }) {
  const hay = enlaces.filter((e): e is [string, () => void] => !!e[1]);
  if (!hay.length) return null;
  return (
    <nav className="mesa-cajon-pie" aria-label="Pantallas completas">
      {hay.map(([texto, ir]) => <button key={texto} type="button" className="btn sec peq" onClick={ir}>{texto} ›</button>)}
    </nav>
  );
}

export function EsqueletoMesa({ esDm, preparar, consulta, sistema, onCofre, onVerFicha, encima, pantallas = {} }: Props) {
  const [paneles, setPaneles] = useState<Paneles>(() => leerPaneles(leer()));
  useEffect(() => guardar(paneles), [paneles]);
  // Los cajones, como todo lo que se abre desde la tira, se llevan en una sola cuenta (menuMesa.ts): abrir uno cierra los demás
  const menu = useMenuAbierto();
  const cajon: Cajon = CAJONES.find((c) => c === menu) ?? null;
  const cerrarCajon = () => { if (cajon) cerrarMenu(cajon); };
  // Al salir de la Mesa (el pie de un cajón lleva a su pantalla completa), el cajón no se queda «abierto» para la vuelta
  useEffect(() => () => CAJONES.forEach(cerrarMenu), []);
  const [grupoAbierto, alternarGrupo] = useGrupoAbierto();
  const lienzo = useLienzo();
  const { compacto, ancho } = lienzo;
  // El móvil en vertical: no cabe la primera fila de la barra entera
  const estrecha = compacto && ancho < 620;
  // Una tableta en vertical: la barra cabe entera, pero no el Registro al lado del mapa (ui/PanelChat.tsx no lo abre solo)
  const sinLado = compacto && ancho < 900;
  // Y apaisado: ancho de sobra y muy poco alto, así que la barra va en una sola fila
  const apaisada = esApaisado(lienzo);
  const quien = useQuienBarra(esDm);
  const [disposicion, setDisposicion] = useDisposicionBarra(quien.clave);
  const barra = altoBarra(paneles, compacto, disposicion.filas, apaisada);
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
  const { fallo, setFallo, sinBajar } = useFalloLienzo();
  const [sinMapa, setSinMapa] = useState(false);
  const tablero = useTablero(esDm, control);
  const { vista, preparando } = tablero;
  /** La escena que se mira; mientras se prepara uno de sus momentos (domain/momentos.ts), sigue siendo ella. */
  const suEscena = preparando?.escena ?? tablero.escena;
  const verEscena = (id: string) => tablero.ver(id === tablero.delGrupo?.id ? null : id);
  const [momentoAbierto, setMomentoAbierto] = useState<{ momentoId?: string; archivo?: File } | null>(null);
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
  const estadoMesa = estadoCampana;
  // Las fichas del mapa (M-2): la capa encima del lienzo, la caja de selección y soltar personajes y criaturas
  const [bloque, setBloque] = useState<string | null>(null);
  const fichas = useFichasTablero({
    esDm: esDm && !tablero.comoJugador, escenaId: tablero.escena?.id, vista, control, onVerFicha,
    onBloque: (id) => setBloque(id),
  });
  // Los objetos del mapa (PiezasMesa.tsx): del suelo, en el lienzo; los que tapan las fichas, en la capa
  const piezas = usePiezasMesa({
    esDm: esDm && !tablero.comoJugador, escenaId: suEscena?.id, preparando: preparando?.momento.id, vista, control, mano: fichas.herramienta === 'mano',
    quieto: !!fichas.herramienta && fichas.herramienta !== 'mano', velos: fichas.velos, hayFichas: fichas.elegidas.length > 0, onElegir: fichas.soltarElegidas,
  });
  // Soltar una imagen de fuera sobre el tablero: un objeto, o un mapa, que se guarda en Recursos y abre «Escena nueva» (M-1c)
  const [mapaSoltado, setMapaSoltado] = useState<string | null>(null);
  const avisarImagen = useAvisar();
  const imagenNueva = useImagenNueva(esDm, avisarImagen);
  const soltar = useSoltarImagenes(esDm && !tablero.comoJugador, piezas.soltar.casilla);
  const comoEscena = async (f: File) => { soltar.cerrar(); const r = await imagenNueva.guardar(f, true); if (r) setMapaSoltado(r.recursoId); };
  // Sin escena abierta no hay dónde poner un objeto: es un mapa
  const conEscena = !!tablero.escena;
  const soltadas = soltar.soltadas;
  useEffect(() => { if (soltadas && !conEscena) void comoEscena(soltadas.archivos[0]); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [soltadas, conEscena]);
  const guardandoImagen = imagenNueva.guardando || piezas.soltar.guardando;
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
    onDrop: (e) => { if (piezas.soltar.onDrop(e) || fichas.soltar.onDrop(e)) return; sp.onDrop?.(e); },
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
  // El Máster ve el mapa entero para preparar, y el espectador, para mirar; con un combate en marcha (y la cámara siguiendo
  // el turno), a quien actúa
  const enTurno = useRef<string | null | undefined>(null);
  enTurno.current = (seguir || compacto) && estadoMesa.encuentro?.activo ? estadoMesa.encuentro.turno : null;
  useEffect(() => {
    const aQuien = propioId && !esDm ? propioId : enTurno.current;
    if (!aQuien || !escenaId) return;
    let quedan = 25;
    const t = setInterval(() => { if (centrarVivo.current(aQuien, true) || --quedan <= 0) clearInterval(t); }, 200);
    // Quien ya ha tocado el mapa manda: no se le mueve debajo de la ficha que acaba de agarrar
    const parar = () => clearInterval(t);
    window.addEventListener('pointerdown', parar, true);
    window.addEventListener('wheel', parar, true);
    return () => { parar(); window.removeEventListener('pointerdown', parar, true); window.removeEventListener('wheel', parar, true); };
    // En casillas: otro momento de la escena con más resolución mide lo mismo y no mueve la cámara de nadie
  }, [esDm, propioId, escenaId, Math.round(vista.ancho / vista.pxCasilla), Math.round(vista.alto / vista.pxCasilla)]);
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
    <section className={`mesa-tv ${compacto ? 'compacta' : ''} ${estrecha ? 'estrecha' : ''} ${sinLado ? 'sin-lado' : ''} ${apaisada ? 'apaisada' : ''}`} aria-label="Tablero virtual" style={{ '--barra': `${barra}px` } as CSSProperties}>
      <div className={`mesa-tv-mapa ${soltar.encima ? 'soltando' : ''} ${alineando ? 'alineando' : ''} ${conMano ? 'con-mano' : ''}`} {...propsSoltar}>
        {!fallo && (
          <TableroLienzo vista={vista} esDm={esDm && !tablero.comoJugador} cuadricula={paneles.cuadricula} control={control} onFallo={setFallo} onSinMapa={setSinMapa}
            oyentes={oyentes} escenaId={tablero.escena?.id ?? null}
            niebla={tablero.escena?.niebla} nieblaOpaca={!esDm || tablero.comoJugador} vision={vision} figuras={tablero.escena?.figuras} piezas={piezas.suelo}
            capa={<BarreraErrores donde="las fichas del mapa" clave={tablero.escena?.id} compacta>{piezas.debajo}{fichas.capa}{piezas.encima}
              {soltadas && conEscena && (
                <PreguntaImagen s={soltadas} vista={vista} onCerrar={soltar.cerrar} onMomento={soltadas.archivos.length === 1 ? () => { soltar.cerrar(); setMomentoAbierto({ archivo: soltadas.archivos[0] }); } : undefined}
                  onEscena={soltadas.archivos.length === 1 ? () => void comoEscena(soltadas.archivos[0]) : undefined}
                  onObjeto={(oculta) => { soltar.cerrar(); void piezas.soltar.ponerArchivos(soltadas.archivos, soltadas.en, oculta); }} />
              )}
            </BarreraErrores>} />
        )}
        {fallo ? (
          <div className="mesa-tv-aviso" role="alert">
            <span className="mesa-eyebrow">Tablero</span>
            <h2>No se pudo abrir el tablero</h2>
            {sinBajar ? <>
              <p className="mesa-pista">Se ha cortado la conexión mientras se cargaba. Se abrirá al volver.</p>
              <button type="button" className="btn sec" onClick={() => setFallo(null)}>Reintentar</button>
            </> : <p className="mesa-pista">Este navegador no ha podido dibujar el mapa ({fallo}). Prueba con otro navegador o actualiza el que tienes.</p>}
          </div>
        ) : !tablero.escena && (
          <p className="mesa-tv-aviso chico">
            {esDm ? 'Aún no hay ninguna escena: créala en la pestaña de escenas, a la izquierda.' : 'Cuando el Máster monte el tablero, la partida se verá aquí.'}
          </p>
        )}
        {preparando && (
          <div className="mesa-tv-cinta" role="status">
            Preparas <b>{preparando.momento.nombre}</b> · la party no lo ve
            <button type="button" className="btn pri peq" onClick={() => { tablero.asentar(); if (!hacerMesa({ tipo: 'cambiar-momento', momentoId: preparando.momento.id })) verEscena(preparando.escena.id); }}>Enseñarlo</button>
            <button type="button" className="btn sec peq" onClick={() => verEscena(preparando.escena.id)}>Volver</button>
          </div>
        )}
        {esDm && suEscena && !fallo && !tablero.comoJugador && (
          <TiraMomentos escena={suEscena} preparando={preparando?.momento.id ?? null} onPreparar={(id) => (id ? tablero.ver(id) : verEscena(suEscena.id))}
            onAntes={tablero.asentar} onNuevo={() => { tablero.asentar(); setMomentoAbierto({}); }} onEditar={(momentoId) => setMomentoAbierto({ momentoId })} />
        )}
        {momentoAbierto && suEscena && (
          <DialogoMomento key={momentoAbierto.momentoId ?? 'nuevo'} escena={suEscena} {...momentoAbierto} onCerrar={(creado) => { setMomentoAbierto(null); if (creado) tablero.ver(creado); }} />
        )}
        {esDm && tablero.escena && !preparando && tablero.escena.id !== tablero.delGrupo?.id && (
          <div className="mesa-tv-cinta" role="status">
            Estás viendo <b>{tablero.escena.nombre}</b>{tablero.delGrupo ? <> · el grupo está en <b>{tablero.delGrupo.nombre}</b></> : ' · los jugadores no la ven'}
            <button type="button" className="btn sec peq" onClick={() => tablero.ver(null)}>{tablero.delGrupo ? 'Volver con el grupo' : 'Cerrar'}</button>
          </div>
        )}
        {sinMapa && !fallo && tablero.escena && (
          <div className="mesa-tv-sinmapa" role="alert">
            No ha cargado la imagen del mapa. Se puede seguir jugando.
            <button type="button" className="btn sec peq" onClick={() => control.current?.reintentarMapa()}>Reintentar</button>
          </div>
        )}
        {tablero.letrero && <p className="mesa-tv-letrero" role="status">El Máster os lleva a <b>{tablero.letrero}</b></p>}
        {pausa && tablero.escena && (
          <p className="mesa-tv-pausa" role="status">⌛ {esDm ? 'Has parado el movimiento de los jugadores' : 'El Máster ha parado el movimiento'}</p>
        )}
        <PreguntaObjetivo />
        {(soltar.encima || guardandoImagen) && (
          <p className="mesa-tv-soltar" aria-live="polite">{guardandoImagen ? 'Guardando la imagen en Recursos…' : conEscena ? 'Suelta la imagen: un objeto del mapa o una escena nueva' : 'Suelta el mapa para crear una escena'}</p>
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

      {/* La tira de la izquierda, siempre a la vista, por momentos de la partida: arriba lo que usan todos (mover y medir);
          luego lo del Máster (pintar el mapa, montar la escena, lo que ven los jugadores); consultar; y al pie, lo de siempre.
          Cada cosa sale una sola vez, con un dibujo y un nombre suyos, y su letrero lleva la tecla. */}
      <nav className="mesa-riel" aria-label="Herramientas de la Mesa">
        <BarreraErrores donde="las herramientas del mapa" compacta>
          <HerramientasMapa esDm={esDm} herramienta={fichas.herramienta} onHerramienta={fichas.setHerramienta} hayEscena={!!tablero.escena}
            escenaId={tablero.escena?.id} escena={tablero.escena} comoJugador={tablero.comoJugador} onComoJugador={tablero.alternarComoJugador} />
        </BarreraErrores>
        {esDm && (
          <div className="mesa-riel-grupo" role="group" aria-label="Montar la escena">
            <ItemIcono tip="Escenas" detalle="Mapas de la campaña y dónde está el grupo">
              <button type="button" className={`mesa-boton ${cajon === 'escenas' ? 'on' : ''}`} aria-label="Escenas" aria-expanded={cajon === 'escenas'} aria-controls="mesa-cajon-esc"
                onClick={() => alternarCajon('escenas')}>
                <Icono d={UI.mapa} size={22} />
              </button>
            </ItemIcono>
            <ItemIcono tip="Objetos del mapa" detalle="Imágenes que se mueven, se estiran y se esconden">
              <button type="button" className={`mesa-boton ${cajon === 'objetos' ? 'on' : ''}`} aria-label="Objetos del mapa" aria-expanded={cajon === 'objetos'} aria-controls="mesa-cajon-obj"
                onClick={() => alternarCajon('objetos')}>
                {/* Una imagen con sus asas de estirar */}
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
                  <path d="M5 5h14v14H5z" /><path d="M7.5 16.5 11 11l2.6 3.4 1.6-1.9 1.8 4z" fill="currentColor" stroke="none" /><circle cx="15" cy="9" r="1.3" fill="currentColor" stroke="none" />
                  <path d="M3 3h4v4H3zM17 3h4v4h-4zM3 17h4v4H3zM17 17h4v4h-4z" fill="#0d0b09" />
                </svg>
              </button>
            </ItemIcono>
            <ItemIcono tip="Criaturas" detalle="Ponerlas en el mapa y preparar encuentros">
              <button type="button" className={`mesa-boton ${cajon === 'criaturas' ? 'on' : ''}`} aria-label="Criaturas" aria-expanded={cajon === 'criaturas'} aria-controls="mesa-cajon-cri"
                onClick={() => alternarCajon('criaturas')}>
                <Icono d={UI.calavera} size={22} />
              </button>
            </ItemIcono>
            <ItemIcono tip="Botín y tiendas" detalle="Cofres, vendedores y objetos en el mapa">
              <button type="button" className={`mesa-boton ${cajon === 'botin' ? 'on' : ''}`} aria-label="Botín y tiendas" aria-expanded={cajon === 'botin'} aria-controls="mesa-cajon-botin"
                onClick={() => alternarCajon('botin')}>
                <Icono d={UI.cofre} size={22} />
              </button>
            </ItemIcono>
            {preparar}
          </div>
        )}
        {esDm && tablero.escena && !fallo && (
          <div className="mesa-riel-grupo" role="group" aria-label="Los jugadores">
            <ItemIcono tip={tablero.comoJugador ? 'Viendo como jugador' : 'Ver como jugador'} detalle={tablero.comoJugador ? 'Pulsa para volver a verlo todo' : 'Esconde lo del Máster y lo que tapa la niebla'}>
              <button type="button" className={`mesa-boton ${tablero.comoJugador ? 'on' : ''}`} aria-label="Ver como jugador" aria-pressed={tablero.comoJugador} onClick={tablero.alternarComoJugador}>
                <Icono d={UI.ojo} size={22} />
              </button>
            </ItemIcono>
            <ItemIcono tip="Seguid mi cámara" detalle={tablero.seguidme ? 'Los jugadores siguen tu cámara: pulsa para soltarlos' : 'Los jugadores ven lo mismo que tú'}>
              <button type="button" className={`mesa-boton ${tablero.seguidme ? 'on' : ''}`} aria-label="Seguid mi cámara" aria-pressed={tablero.seguidme} onClick={tablero.alternarSeguidme}>
                {/* Una cámara de cine con un ojo dentro: los jugadores ven lo que ves tú */}
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="6" width="14" height="12" rx="1.5" /><path d="M16 10.5 22 7.5v9l-6-3" />
                  <path d="M4.6 12c1.1-1.8 2.6-2.7 4.4-2.7s3.3.9 4.4 2.7c-1.1 1.8-2.6 2.7-4.4 2.7S5.7 13.8 4.6 12z" /><circle cx="9" cy="12" r="1.1" fill="currentColor" />
                </svg>
              </button>
            </ItemIcono>
            <ItemIcono tip={pausa ? 'Movimiento parado' : 'Parar el movimiento'} detalle={pausa ? 'Pulsa para dejar mover a los jugadores' : 'Los jugadores no pueden mover sus fichas'}>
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
          <VistaMapa paneles={paneles} escena={esDm && !fallo ? tablero.escena : undefined} onAlternar={(id) => setPaneles((p) => alternarPanel(p, id))}
            onSombra={() => fichas.setHerramienta('sombra')} onEncuadrar={fallo ? undefined : () => control.current?.encuadrar()} />
          {sistema}
        </div>
      </nav>
      {cajon === 'objetos' && esDm && (
        <div id="mesa-cajon-obj" className="mesa-tv-cajon cri" role="dialog" aria-label="Objetos del mapa">
          <BarreraErrores donde="los objetos del mapa" compacta>
            <CajonObjetos escenaId={suEscena?.id} momentoId={piezas.momentoId} piezas={piezas.piezas} onPoner={piezas.ponerEnCentro} onIr={piezas.ir} onEditar={piezas.editar} onQuitar={piezas.quitar} />
          </BarreraErrores>
          <PieCajon enlaces={[['Recursos', pantallas.mapas]]} />
        </div>
      )}
      {cajon === 'criaturas' && esDm && (
        <div id="mesa-cajon-cri" className="mesa-tv-cajon cri" role="dialog" aria-label="Criaturas">
          <BarreraErrores donde="las criaturas" compacta>
            <CajonCriaturas escenaId={tablero.escena?.id} onPoner={(id) => { if (control.current) fichas.soltarEn({ criatura: id }, control.current.centro()); }}
              onSacar={fichas.sacarEncuentro} onVerEscena={(id) => tablero.ver(id === tablero.delGrupo?.id ? null : id)} />
          </BarreraErrores>
          <PieCajon enlaces={[['Bestiario', pantallas.bestiario], ['Compendio de criaturas', pantallas.compendio]]} />
        </div>
      )}
      {cajon === 'botin' && esDm && (
        <div id="mesa-cajon-botin" className="mesa-tv-cajon cri" role="dialog" aria-label="Botín y tiendas">
          <BarreraErrores donde="el botín y las tiendas" compacta>
            <CajonBotin escenaId={tablero.escena?.id} onPoner={(d) => { if (control.current) fichas.soltarEn(d, control.current.centro()); }} />
          </BarreraErrores>
          <PieCajon enlaces={[['Cofres de botín', pantallas.cofres]]} />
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
          <CajonEscenas viendo={suEscena?.id ?? null} onVer={verEscena}
            ajustando={ajustando ? suEscena?.id ?? null : null}
            onMomento={(id) => { if (id !== suEscena?.id) verEscena(id); cerrarCajon(); setMomentoAbierto({}); }}
            onAjustes={(id) => {
              // La cuadrícula del momento que se prepara es suya: no se sale de él
              if (id !== suEscena?.id) verEscena(id);
              setAjustando(true);
              // En tableta no caben los dos uno junto a otro: el cajón se recoge
              if (compacto) cerrarCajon();
            }} />
          </BarreraErrores>
          <PieCajon enlaces={[['Todos los mapas', pantallas.mapas]]} />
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
          disposicion={disposicion} onDisposicion={setDisposicion} onVerFicha={onVerFicha} />
      </BarreraErrores>
      <BarreraErrores donde="la ventana de reacciones" compacta><VentanaRespuesta esDm={esDm} /></BarreraErrores>
      <BotonViaje en="mesa" onIr={onCofre} />
      <TokenAmpliado esDm={esDm} />
      {encima}
    </section>
    </AreaMesaProvider>
    </InfoHudProvider>
  );
}

/** El letrero de un icono de la tira: su nombre, una línea de ayuda y, si tiene, su tecla (la misma que en la lista de atajos). */
export function Letrero({ tip, detalle, tecla }: { tip: string; detalle?: string; tecla?: string }) {
  return (
    <span className="mesa-ic-tip" aria-hidden="true">
      <span><b>{tip}</b>{detalle && <small>{detalle}</small>}</span>
      {tecla && <kbd>{tecla}</kbd>}
    </span>
  );
}

/** Un icono de la tira, con su letrero al pasar el ratón. */
export function ItemIcono({ tip, detalle, tecla, children, className = '' }: {
  tip: string; detalle?: string; /** La tecla que hace lo mismo, tal cual sale en la lista de atajos. */ tecla?: string; children: ReactNode; className?: string;
}) {
  return <span className={`mesa-ic-item ${className}`}>{children}<Letrero tip={tip} detalle={detalle} tecla={tecla} /></span>;
}

/** «Vista del mapa» (cuadrícula, pantalla completa, ver el mapa entero y, el Máster, visión y luz), al pie de la tira, con su desplegable. */
function VistaMapa({ paneles, onAlternar, onEncuadrar, escena, onSombra }: {
  paneles: Paneles; /** Solo la del Máster: para «Visión y luz». */ escena?: Escena; onAlternar: (id: 'cuadricula') => void; onEncuadrar?: () => void;
  /** Enciende la herramienta de pintar la sombra (sol.ts). */ onSombra?: () => void;
}) {
  const { abierto, alternar, cerrar } = useMenuMesa('ajustes');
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
    <div className={`mesa-ic-item mesa-tv-ajustes ${abierto ? 'con-flotante' : ''}`} ref={ancla}>
      <button type="button" className={`mesa-boton ${abierto ? 'on' : ''}`} aria-expanded={abierto} aria-haspopup="true" aria-label="Vista del mapa" onClick={alternar}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
          <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" /><circle cx="15" cy="6" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="17" cy="18" r="2" />
        </svg>
      </button>
      <Letrero tip="Vista del mapa" detalle={escena ? 'Cuadrícula, pantalla completa, visión y luz' : 'Cuadrícula y pantalla completa'} />
      {abierto && (
        <div className={`mesa-tv-menu ${escena ? 'ancho' : ''}`} role="menu" aria-label="Vista del mapa">
          <span className="mesa-eyebrow">Vista del mapa</span>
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
          {escena && <PanelVision escena={escena} onPintarSombra={onSombra && (() => { cerrar(); onSombra(); })} />}
        </div>
      )}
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

const SVG_LINEA = { viewBox: '0 0 24 24', width: 22, height: 22, 'aria-hidden': true, fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

type Pincel = 'niebla' | 'muros' | 'figuras' | 'dificil' | 'sombra';
/** Los pinceles del Máster, en el orden de su fila. Sin `tecla`: no tiene atajo (decidido por la dueña el 2026-12-24). */
const PINCELES: { id: Pincel; nombre: string; detalle: string; tecla?: string; icono: ReactNode }[] = [
  { id: 'niebla', nombre: 'Niebla', detalle: 'Tapa y destapa el mapa', tecla: 'N',
    icono: <svg {...SVG_LINEA}><path d="M7 15.5a3.8 3.8 0 0 1-.4-7.6 5.3 5.3 0 0 1 10.2 1.3A3.2 3.2 0 0 1 17 15.5z" /><path d="M3 19h7M13 19h8M6 22h10" /></svg> },
  { id: 'muros', nombre: 'Muros y luces', detalle: 'Muros, puertas y luces del mapa', tecla: 'W',
    icono: <svg {...SVG_LINEA}><path d="M3 6h18v12H3zM3 12h18M9 6v6M15 12v6" /></svg> },
  { id: 'figuras', nombre: 'Figuras', detalle: 'Formas de color para teñir el mapa', tecla: 'G',
    icono: <svg {...SVG_LINEA} fill="currentColor" fillOpacity=".35" strokeWidth={1.6}><rect x="3" y="9" width="11" height="11" rx="1" /><circle cx="15" cy="9" r="6" /></svg> },
  { id: 'dificil', nombre: 'Terreno difícil', detalle: 'Pinta casillas arrastrando (Mayús: borra)',
    icono: <svg {...SVG_LINEA}><path d="M3 20h18M4 17l4.5-9 4 6 3-4 4.5 7" /></svg> },
  { id: 'sombra', nombre: 'Pintar la sombra', detalle: 'Donde no da el sol (Mayús: borra)',
    icono: <svg {...SVG_LINEA}><circle cx="8" cy="8" r="3.5" /><path d="M8 1.5v1M1.5 8h1M3.4 3.4l.7.7M12.6 3.4l-.7.7M3.4 12.6l.7-.7" /><path d="M10 21a3.5 3.5 0 0 1 .4-7 4.5 4.5 0 0 1 8.5 1.2A3 3 0 0 1 18.5 21z" fill="currentColor" fillOpacity=".35" /></svg> },
];
/** La niebla no cambia con el momento (domain/momentos.ts). */
const NIEBLA_DE_TODOS = 'Es la misma en todos los momentos: píntala con la escena puesta';
const SIN_SOL = 'Apagado: enciende el sol en Vista del mapa › Visión y luz';

/**
 * «Pinceles del Máster»: un solo botón de la tira para niebla, muros y luces, figuras, terreno difícil y sombra. Abre una
 * fila al lado para elegir uno (abrirla suelta el que hubiera); el botón enseña el pincel puesto y su paleta sale junto a
 * él. Las teclas N, W y G los encienden sin abrir la fila (CapaFichas.tsx).
 */
function PincelesMaster({ herramienta, onHerramienta, escenaId, escena, comoJugador, onComoJugador }: {
  herramienta: HerramientaMapa; onHerramienta: (h: HerramientaMapa) => void; escenaId: string; escena: Escena; comoJugador: boolean; onComoJugador: () => void;
}) {
  const { abierto, alternar, cerrar } = useMenuMesa('pinceles');
  const ancla = useRef<HTMLSpanElement>(null);
  useCerrarFuera(abierto, ancla, cerrar);
  const puesto = PINCELES.find((p) => p.id === herramienta);
  const conPaleta = herramienta === 'niebla' || herramienta === 'muros' || herramienta === 'figuras';
  const abrir = () => {
    // La fila es para elegir: se suelta el pincel que hubiera (sin ella, su paleta se quedaría debajo)
    if (!abierto && puesto) onHerramienta(null);
    alternar();
  };
  return (
    <span ref={ancla} className={`mesa-ic-item ${abierto || conPaleta ? 'con-flotante' : ''}`}>
      <button type="button" className={`mesa-boton ${abierto || puesto ? 'on' : ''}`} aria-label="Pinceles del Máster" aria-haspopup="true" aria-expanded={abierto} onClick={abrir}>
        {puesto ? puesto.icono : (
          <svg {...SVG_LINEA}><path d="M14.5 4.5l5 5L10 19H5v-5z" /><path d="M12.5 6.5l5 5" /></svg>
        )}
      </button>
      <Letrero tip={puesto ? puesto.nombre : 'Pinceles del Máster'} tecla={puesto?.tecla}
        detalle={puesto ? 'Pulsa para cambiar de pincel; Esc o clic derecho lo sueltan' : 'Niebla, muros y luces, figuras, terreno difícil y sombra'} />
      {abierto && (
        <div className="mesa-pinceles" role="group" aria-label="Pinceles del Máster">
          {PINCELES.map((p) => {
            // Sin el sol (Visión y luz), la sombra no hace nada: sale apagada y dice cómo encenderlo
            const porque = p.id === 'sombra' && !escena.sol ? SIN_SOL : p.id === 'niebla' && escena.momentoDe ? NIEBLA_DE_TODOS : null;
            const apagado = !!porque;
            return (
              <ItemIcono key={p.id} tip={p.nombre} detalle={porque ?? p.detalle} tecla={p.tecla}>
                <button type="button" className="mesa-boton" aria-label={p.nombre} aria-disabled={apagado || undefined}
                  onClick={() => { if (apagado) return; cerrar(); onHerramienta(p.id); }}>
                  {p.icono}
                </button>
              </ItemIcono>
            );
          })}
        </div>
      )}
      {herramienta === 'niebla' && <PaletaNiebla escenaId={escenaId} comoJugador={comoJugador} onComoJugador={onComoJugador} />}
      {herramienta === 'muros' && <PaletaMuros escena={escena} />}
      {herramienta === 'figuras' && <PaletaFiguras escenaId={escenaId} />}
    </span>
  );
}

/** Las herramientas del mapa: mover y medir (todos) y los pinceles del Máster. Señalar un punto es Alt + clic, sin herramienta. */
function HerramientasMapa({ esDm, herramienta, onHerramienta, hayEscena, escenaId, escena, comoJugador, onComoJugador }: {
  esDm: boolean; herramienta: HerramientaMapa; onHerramienta: (h: HerramientaMapa) => void; hayEscena: boolean;
  /** Para las paletas de la niebla (M-5), los muros (M-7) y las figuras. */
  escenaId?: string; escena?: Escena; comoJugador: boolean; onComoJugador: () => void;
}) {
  // La fila de formas de Medir sale mientras está encendido; si se abre otro menú de la tira, se aparta (Medir sigue)
  const otroMenu = useMenuAbierto() !== null;
  const paletaMedir = herramienta === 'regla' && !otroMenu;
  if (!hayEscena) return null;
  return (
    <>
      <div className="mesa-riel-grupo" role="group" aria-label="Mover y medir">
        <ItemIcono tip="Elegir y mover fichas" detalle="Esc suelta cualquier otra herramienta" tecla="Esc">
          <button type="button" className={`mesa-boton ${herramienta === null ? 'on' : ''}`} aria-label="Elegir y mover fichas" aria-pressed={herramienta === null}
            onClick={() => onHerramienta(null)}>
            <svg {...SVG_LINEA}><path d="M6 3l12 10-6 .8L9 20z" /></svg>
          </button>
        </ItemIcono>
        <ItemIcono tip="Mover el mapa" detalle="Arrástralo con el botón izquierdo" tecla="V">
          <button type="button" className={`mesa-boton ${herramienta === 'mano' ? 'on' : ''}`} aria-label="Mover el mapa" aria-pressed={herramienta === 'mano'}
            onClick={() => onHerramienta(herramienta === 'mano' ? null : 'mano')}>
            <svg {...SVG_LINEA}><path d="M8 12.5V6.2a1.5 1.5 0 0 1 3 0V11M11 11V4.6a1.5 1.5 0 0 1 3 0V11M14 11V6a1.5 1.5 0 0 1 3 0v6M17 9.6a1.5 1.5 0 0 1 3 0V14c0 4-2.6 7-6.6 7-3 0-4.6-1.3-6.2-3.8L4.3 13.5c-1-1.6 1-3 2.2-1.8L8 13.4" /></svg>
          </button>
        </ItemIcono>
        <ItemIcono tip="Medir" detalle="En línea o con un área (círculo, cuadrado, cono, haz); arrastra por el mapa" tecla="M"
          className={paletaMedir ? 'con-flotante' : ''}>
          <button type="button" className={`mesa-boton ${herramienta === 'regla' ? 'on' : ''}`} aria-label="Medir" aria-pressed={herramienta === 'regla'}
            onClick={() => onHerramienta(herramienta === 'regla' ? null : 'regla')}>
            <svg {...SVG_LINEA}><path d="M3 16.5 16.5 3 21 7.5 7.5 21z" /><path d="M7 12.5l1.8 1.8M9.8 9.7l2.6 2.6M12.6 6.9l1.8 1.8M15.4 4.1l2.6 2.6" /></svg>
          </button>
          {paletaMedir && <PaletaMedir />}
        </ItemIcono>
      </div>
      {esDm && escenaId && escena && (
        <div className="mesa-riel-grupo" role="group" aria-label="Pintar el mapa">
          <PincelesMaster herramienta={herramienta} onHerramienta={onHerramienta} escenaId={escenaId} escena={escena} comoJugador={comoJugador} onComoJugador={onComoJugador} />
        </div>
      )}
    </>
  );
}
