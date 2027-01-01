import { lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { AvisoMovil } from './ui/AvisoMovil';
import { cargarIconos } from './ui/iconosJuego';
import { herramientasDe } from './domain/herramientas';
import type { Destino } from './domain/reglas';
import type { Objeto } from './domain/tipos';
import { motivoAbrirHoja } from './domain/tiradasHoja';
import { abrirHoja } from './domain/ventanasHoja';
import { useCofre } from './store/cofre';
import { cambiarHojas, hojasDeCampana } from './store/hojasMesa';
import { ArrastreProvider, type Objetivo } from './ui/arrastre';
import { CtxAvisar, useAvisoConexion } from './ui/avisos';
import { BolsasProvider, VentanasBolsas } from './ui/Bolsas';
import { VentanaBolsaMonedas } from './ui/BolsaMonedas';
import { ChatProvider, PanelChat } from './ui/PanelChat';
import { Atajos } from './ui/Atajos';
import { useMantenerDedo } from './ui/mantenerDedo';
import { BuscadorRapido } from './ui/BuscadorRapido';
import { BandejaDados, MesaDados } from './ui/Dados';
import { DetalleProvider } from './ui/detalleCtx';
import { DescansoProvider } from './ui/descansoCtx';
import { DividirPila, QuienEres, SintoniaProvider } from './ui/Dialogos';
import { EditorPersonajeProvider } from './ui/editorPersonajeCtx';
import { ExportarIAProvider } from './ui/exportarIACtx';
import { DialogoParty } from './ui/Party';
import { EditorProvider } from './ui/EditorObjetoProvider';
import { FiltrosProvider } from './ui/filtrosCtx';
import { AvisoActual, Grupal, PieGrupal, type Aviso } from './ui/Grupal';
import { Individual, ponerPestanaFicha, type PestanaFicha } from './ui/Individual';
import { FichaEnMesa } from './ui/mesa/FichaEnMesa';
import { HojasMesa } from './ui/mesa/HojasMesa';
import { MenuProvider } from './ui/Menu';
import { PESTANAS, pestanaDisponible, Retratos, Topbar, type Pestana } from './ui/Marco';
import { ANCHO_MIN, CtxLienzo, useMedidasLienzo } from './ui/lienzo';
import { useWeb, type Web } from './ui/web';
import { seccionGuardada, useSeccionRecordada } from './ui/seccion';
import { pantallaDiferida } from './ui/pantallaDiferida';
import { decirVentanas, oirVentanas, ponerLado, traerDelante, useOtraVentana } from './store/ventanas';
import { BotonViaje } from './ui/BotonViaje';
import { TooltipProvider } from './ui/Tooltip';
import { AvisosPeticiones } from './ui/Peticiones';
import { AtajosCantidad } from './ui/Contador';
import { Preguntas } from './ui/preguntar';
import { primerNombre } from './domain/reglas';
import { igualDatos } from './domain/igual';

// Las pantallas que no son el inventario se cargan al abrirlas: la app arranca con menos código
const cargarCompendio = () => import('./ui/Compendio');
const cargarEstadisticas = () => import('./ui/Estadisticas');
const cargarBestiario = () => import('./ui/Bestiario');
const cargarDiario = () => import('./ui/Diario');
const cargarMesa = () => import('./ui/mesa/Mesa');
const cargarBiblioteca = () => import('./ui/Biblioteca');
const cargarDespensa = () => import('./ui/Despensa');
// La pantalla de elegir campaña solo se ve sin campaña abierta (A5.2, peso de la web)
const PantallaInicio = lazy(() => import('./ui/Inicio').then((m) => ({ default: m.PantallaInicio })));
const Compendio = pantallaDiferida('el compendio', () => cargarCompendio().then((m) => m.Compendio));
const Estadisticas = pantallaDiferida('las estadísticas', () => cargarEstadisticas().then((m) => m.Estadisticas));
const Bestiario = pantallaDiferida('el bestiario', () => cargarBestiario().then((m) => m.Bestiario));
const Diario = pantallaDiferida('el diario', () => cargarDiario().then((m) => m.Diario));
// El Atlas lleva el lienzo del tablero (PixiJS, diferido dentro): solo se baja al abrirlo
const CofresEnJuego = pantallaDiferida('los cofres de botín', () => import('./ui/CofresEnJuego').then((m) => m.CofresEnJuego));
const TratoEnDirecto = pantallaDiferida('el trato en directo', () => import('./ui/TratoEnDirecto').then((m) => m.TratoEnDirecto));
const TiendaEnMesa = pantallaDiferida('la tienda', () => import('./ui/mesa/TiendaEnMesa').then((m) => m.TiendaEnMesa));
const PuertaTrastienda = pantallaDiferida('la puerta de la trastienda', () => import('./ui/tiendas/PuertaTrastienda').then((m) => m.PuertaTrastienda));
const AvisoTrueque = pantallaDiferida('el aviso del trueque', () => import('./ui/tiendas/Trueque').then((m) => m.AvisoTrueque));
const ResolverTiradasTienda = pantallaDiferida('las tiradas de las tiendas', () => import('./ui/tiendas/AvisoTiradas').then((m) => m.ResolverTiradasTienda));
const AvisoTiradas = pantallaDiferida('los avisos de tiradas de las tiendas', () => import('./ui/tiendas/AvisoTiradas').then((m) => m.AvisoTiradas));
const SincronizarTrueques = pantallaDiferida('los trueques', () => import('./ui/tiendas/Trueque').then((m) => m.SincronizarTrueques));
const ReproductorMusica = pantallaDiferida('la música', () => import('./ui/mesa/MusicaMesa').then((m) => m.ReproductorMusica));
const Tiendas = pantallaDiferida('las tiendas', () => import('./ui/Tiendas').then((m) => m.Tiendas));
const Conocidos = pantallaDiferida('los personajes conocidos', () => import('./ui/Conocidos').then((m) => m.Conocidos));
const Atlas = pantallaDiferida('el atlas', () => import('./ui/atlas/Atlas').then((m) => m.Atlas));
const Investigacion = pantallaDiferida('el tablero de investigación', () => import('./ui/investigacion/Investigacion').then((m) => m.Investigacion));
const Mesa = pantallaDiferida('la mesa de juego', () => cargarMesa().then((m) => m.Mesa));
const Biblioteca = pantallaDiferida('la biblioteca', () => cargarBiblioteca().then((m) => m.Biblioteca));
const Despensa = pantallaDiferida('la despensa', () => cargarDespensa().then((m) => m.Despensa));

/** Las ventanas que se abren a media partida: ya bajadas, un corte de conexión no las deja sin abrir. */
const VENTANAS: (() => Promise<unknown>)[] = [
  () => import('./ui/DetalleObjeto'), () => import('./ui/EditorObjeto'), () => import('./ui/LanzarConjuro'), () => import('./ui/UsarRasgo'),
  () => import('./ui/Descanso'), () => import('./ui/EditorPersonaje'), () => import('./ui/Tiendas'), () => import('./ui/Conocidos'), () => import('./ui/Chat'),
];

/** Con la app ya pintada y el navegador libre, se traen en segundo plano: al pulsar una pestaña, abre al momento. */
function precargarPantallas() {
  const traer = () => { for (const f of [cargarEstadisticas, cargarDespensa, cargarBiblioteca, cargarBestiario, cargarDiario, cargarMesa, cargarCompendio, ...VENTANAS]) (f() as Promise<unknown>).catch(() => { /* ya avisará al abrirla */ }); };
  if ('requestIdleCallback' in window) window.requestIdleCallback(traer, { timeout: 4000 });
  else setTimeout(traer, 1500);
}

/** El último personaje que miró este navegador en cada campaña (el DM y los espectadores no controlan ninguno). */
const claveActivo = (campana: string) => `cofre:activo:${campana}`;
function leerActivo(campana: string | undefined) {
  if (!campana) return null;
  try { return localStorage.getItem(claveActivo(campana)); } catch { return null; }
}

export default function App() {
  const { estado, rol, mover, comer, pedir, sync } = useCofre();
  const lienzo = useRef<HTMLDivElement>(null);
  const [pestana, setPestana] = useState<Pestana>('grupal');
  // El cofre o la Mesa (el tablero virtual): dos webs aparte sobre la misma campaña (ui/web.ts)
  const [web, irAWeb] = useWeb();
  const [activo, setActivo] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [dividir, setDividir] = useState<{ objeto: Objeto; destino: Destino } | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [quien, setQuien] = useState(false);
  // Los iconos de objeto y de clase llegan justo después de abrir (A5.2, peso): al tenerlos, se vuelve a pintar
  const [, setIconos] = useState(false);
  useMantenerDedo();
  useEffect(() => { void cargarIconos().then(() => setIconos(true)); }, []);
  // Quien aún no ha dicho quién es lo elige en cuanto se sabe qué personajes hay (al entrar en la campaña)
  const listo = !!sync.activa && sync.conexion !== 'conectando';
  useEffect(() => { if (listo && !rol) setQuien(true); }, [listo, rol]);
  const [party, setParty] = useState(false);

  // Cada campaña empieza en la vista grupal, sin nada abierto de la anterior (al recargar, donde estaba)
  const campana = sync.activa?.id;
  useEffect(() => {
    setPestana(seccionGuardada(campana)); setActivo(leerActivo(campana)); setBusqueda(''); setDividir(null); setParty(false); setAviso(null);
    if (!campana) setQuien(false);
    else precargarPantallas();
  }, [campana]);
  // Nada más crear una campaña compartida se enseña su código, para invitar al resto de la mesa
  const recien = !!campana && sync.recienCreada === campana;
  useEffect(() => { if (recien) setParty(true); }, [recien]);
  const cerrarParty = useCallback(() => { setParty(false); sync.yaInvitados(); }, [sync]);

  // El personaje que controla este navegador. Un jugador vuelve siempre al suyo; quien no controla ninguno, al
  // último que miró. Si el elegido ya no está en la party, tampoco se queda colgado.
  const propio = rol?.tipo === 'jugador' ? rol.personajeId : null;
  useEffect(() => { if (propio) setActivo(propio); }, [propio, campana]);
  const personajeActivo = (activo && estado.personajes.some((p) => p.id === activo) ? activo : null) ?? propio ?? estado.personajes[0]?.id ?? null;
  /** Algo que abrir al llegar a una pestaña desde otra (el tablero de investigación abre la ficha de lo que trae). */
  const [abrirEn, setAbrirEn] = useState<{ pestana: 'bestiario' | 'conocidos' | 'diario' | 'atlas' | 'tiendas'; id: string } | null>(null);
  // La ficha de un personaje abierta encima del tablero (ui/mesa/FichaEnMesa.tsx)
  const [fichaMesa, setFichaMesa] = useState<string | null>(null);
  const cerrarFichaMesa = useCallback(() => setFichaMesa(null), []);
  // En el tablero, los personajes se abren en su hoja flotante (ui/mesa/HojasMesa.tsx); de ella se va a la ficha entera
  useEffect(() => hojasDeCampana(campana ?? null), [campana]);
  const verFichaMesa = useCallback((id: string, pestana: PestanaFicha = 'datos') => { ponerPestanaFicha(pestana); setFichaMesa(id); }, []);
  const verPersonaje = useCallback((id: string) => {
    setActivo(id);
    setPestana('individual');
    if (!campana) return;
    try { localStorage.setItem(claveActivo(campana), id); } catch { /* solo se pierde al recargar */ }
  }, [campana]);
  /** Al entrar en Individual desde otra pestaña, se abre el personaje de cada uno. */
  const irAPestana = useCallback((p: Pestana) => {
    setAbrirEn(null);
    if (p === 'individual' && pestana !== 'individual' && propio) setActivo(propio);
    setPestana(p);
  }, [pestana, propio]);

  // Cada movimiento nuevo se anuncia en el pie; los que ya había al entrar en la campaña, no
  const ultimo = estado.movimientos[0]?.id;
  const visto = useRef(ultimo);
  const vistoEn = useRef(campana);
  useEffect(() => {
    const otra = vistoEn.current !== campana;
    if (ultimo && ultimo !== visto.current && !otra && campana) setAviso({ id: Date.now(), tipo: 'mov', movId: ultimo });
    visto.current = ultimo;
    vistoEn.current = campana;
  }, [ultimo, campana]);
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(null), 6000);
    return () => clearTimeout(t);
  }, [aviso]);

  const avisar = useCallback((texto: string, error?: boolean) => {
    setAviso({ id: Date.now(), tipo: error ? 'error' : 'info', texto });
  }, []);

  // Lo que no se hace por falta de permiso (cofre.tsx) se cuenta en el pie
  useEffect(() => {
    const f = (e: Event) => avisar((e as CustomEvent<string>).detail, true);
    window.addEventListener('cofre:aviso', f);
    return () => window.removeEventListener('cofre:aviso', f);
  }, [avisar]);

  /** Mueve; si es de otro personaje, se lo pide a su jugador. */
  const moverOPedir = useCallback((objeto: Objeto, destino: Destino, cantidad?: number) => {
    const v = mover(objeto.id, destino, cantidad, objeto.propietario);
    if (v.ok) return;
    if (!v.pedir) { avisar(v.motivo, true); return; }
    const m = pedir(objeto.id, destino, cantidad);
    const dueno = estado.personajes.find((p) => objeto.propietario.tipo === 'personaje' && p.id === objeto.propietario.id);
    avisar(m ?? `Has pedido ${objeto.nombre} a ${dueno ? primerNombre(dueno.nombre) : 'su dueño'}: le llega un aviso para aceptarlo`, !!m);
  }, [mover, pedir, avisar, estado.personajes]);

  // Otro jugador guardó antes algo que choca con un cambio de este: se avisa de que no se ha aplicado
  useEffect(() => {
    if (sync.descartes) avisar(sync.motivoDescarte ?? 'Otro jugador ha cambiado eso antes que tú: tu último cambio no se ha aplicado', true);
  }, [sync.descartes, sync.motivoDescarte, avisar]);
  useAvisoConexion(sync.conexion, avisar);

  const soltar = useCallback((objeto: Objeto, objetivo: Objetivo, conMayus: boolean) => {
    // En la despensa, soltar comida sobre un personaje es dársela de comer
    if (objetivo.comer) {
      const p = estado.personajes.find((x) => x.id === objetivo.comer);
      if (objeto.categoria !== 'Comida' || !p) { avisar(`${objeto.nombre} no se come`, true); return; }
      const r = comer(p.id, objeto.id);
      avisar(r.ok ? r.texto : r.motivo, !r.ok);
      return;
    }
    let destino = objetivo.destino!;
    // Dentro de una bolsa, el dueño es el de la bolsa
    if (destino.dentroDe) {
      const bolsa = estado.objetos.find((o) => o.id === destino.dentroDe);
      if (bolsa) destino = { ...destino, propietario: bolsa.propietario };
    }
    // Soltarlo en el fondo de la rejilla (o de la bolsa) en la que ya está no hace nada
    const mismoSitio =
      !destino.equipar && !objeto.equipadoEn && destino.posicion === undefined &&
      (destino.dentroDe
        ? destino.dentroDe === objeto.dentroDe
        : !objeto.dentroDe && igualDatos(destino.propietario, objeto.propietario));
    if (mismoSitio) return;
    if (conMayus && objeto.cantidad > 1) {
      setDividir({ objeto, destino });
      return;
    }
    moverOPedir(objeto, destino);
  }, [estado.personajes, estado.objetos, comer, avisar, moverOPedir]);

  // Si el DM apaga la herramienta de la pestaña abierta, se vuelve al inventario grupal
  const herramientas = herramientasDe(estado);
  const disponible = pestanaDisponible(herramientas, pestana);
  useEffect(() => { if (!disponible) setPestana('grupal'); }, [disponible]);
  // Si la campaña no usa el tablero, la Mesa no se abre: se queda en el cofre
  const enMesa = web === 'mesa' && herramientas.tablero;
  useSeccionRecordada(campana, pestana, listo && !enMesa, irAPestana);
  // Dos pantallas (ui/DosPantallas.tsx): si el otro lado está en otra ventana, se enseña allí y esta se queda como está
  const aqui: Web = enMesa ? 'mesa' : 'cofre';
  useEffect(() => { ponerLado(aqui); }, [aqui]);
  const otra = useOtraVentana();
  const irA = (w: Web, p?: Pestana) => {
    if (otra && otra.lado === w && w !== aqui) {
      decirVentanas({ que: 'ir', lado: w, ...(p ? { pestana: p } : {}) });
      traerDelante(otra);
      return;
    }
    if (p) setPestana(p);
    irAWeb(w);
  };
  useEffect(() => oirVentanas((a) => {
    if (a.que === 'ir' && a.lado === aqui && a.pestana && PESTANAS.some((t) => t.id === a.pestana)) irAPestana(a.pestana as Pestana);
    // Ha dicho quién es en la otra ventana: aquí ya no se pregunta
    else if (a.que === 'rol') setQuien(false);
  }), [aqui, irAPestana]);
  // La Mesa y la lista de campañas saben ponerse en modo compacto en una pantalla pequeña (A5.3, tableta); el cofre, no
  const medidas = useMedidasLienzo(enMesa || !sync.activa);
  const { escala, ancho, alto, compacto } = medidas;
  const verHoja = (id: string) => {
    const m = motivoAbrirHoja(estado, rol, id);
    if (m) { avisar(m, true); return; }
    setFichaMesa(null);
    cambiarHojas((s) => abrirHoja(s, id, { ancho, alto }));
  };
  useEffect(() => { if (campana && web === 'mesa' && !herramientas.tablero) irAWeb('cofre'); }, [campana, web, herramientas.tablero, irAWeb]);

  const titulo = PESTANAS.find((t) => t.id === pestana)?.label ?? '';
  const flotante = (clase = 'abajo') => <div className={`avisos-flot ${clase}`}><AvisoActual aviso={aviso} /></div>;
  const estiloLienzo = { transform: `scale(${escala})`, left: Math.max(0, (window.innerWidth - ancho * escala) / 2), top: Math.max(0, (window.innerHeight - alto * escala) / 2), width: ancho, height: alto, '--alto': `${alto}px`, '--extra': `${compacto ? 0 : ancho - ANCHO_MIN}px` } as CSSProperties;

  // Sin campaña abierta: la presentación y la lista de campañas
  if (!sync.activa) {
    return (
      <div className="visor">
        <CtxLienzo.Provider value={medidas}>
          <div ref={lienzo} className={`lienzo ${compacto ? 'compacto' : ''}`} style={estiloLienzo}>
            <Suspense fallback={null}><PantallaInicio /></Suspense>
            <Preguntas />
          </div>
        </CtxLienzo.Provider>
      </div>
    );
  }

  return (
    <div className="visor">
      <CtxLienzo.Provider value={medidas}>
      <CtxAvisar.Provider value={avisar}>
      <FiltrosProvider>
      <ArrastreProvider escala={escala} onSoltar={soltar} soloClic={!rol || rol.tipo === 'espectador'}>
        <div
          ref={lienzo} className={`lienzo ${compacto ? 'compacto' : ''}`} style={estiloLienzo}
        >
          <div className="grano" aria-hidden="true" />
          <div className="vineta" aria-hidden="true" />

          <TooltipProvider lienzo={lienzo} escala={escala}>
          <MenuProvider lienzo={lienzo} escala={escala}>
            {/* Con su key: las bolsas abiertas y el chat de una campaña no pasan a la siguiente */}
            <ChatProvider key={campana}>
            <BolsasProvider>
            <ExportarIAProvider onAviso={avisar}>
            <EditorPersonajeProvider onAviso={avisar}>
            <EditorProvider onAviso={avisar}>
            <SintoniaProvider onAviso={avisar}>
            <DescansoProvider>
            <DetalleProvider onAviso={avisar}>
            {enMesa ? (
            <Suspense fallback={<section className="pronto"><p>Abriendo…</p></section>}>
              <>
                <Mesa onCofre={() => { setFichaMesa(null); irA('cofre'); }} onParty={() => setParty(true)} onQuien={() => setQuien(true)} onVerFicha={verHoja}
                  encima={<HojasMesa onFichaCompleta={verFichaMesa} tapadas={!!fichaMesa} />} />
                {/* La tienda del vendedor que se pulsa en el mapa, y sus avisos */}
                {herramientas.tiendas && <TiendaEnMesa />}
                {/* La ficha que se abre desde el tablero sale encima, sin irse al cofre */}
                {fichaMesa && (
                  <FichaEnMesa personajeId={fichaMesa} onCerrar={cerrarFichaMesa}
                    onCompendio={() => { setFichaMesa(null); irA('cofre', 'compendio'); }} />
                )}
                {flotante()}
              </>
            </Suspense>
            ) : (
            <>
            <Topbar activa={pestana} onPestana={irAPestana} onMesa={() => irA('mesa')} busqueda={busqueda} onBusqueda={setBusqueda} onParty={() => setParty(true)} onQuien={() => setQuien(true)} />
            <Retratos activo={personajeActivo} onActivo={verPersonaje} />
            {herramientas.tablero && <BotonViaje en="cofre" onIr={() => irA('mesa')} />}
            {/* El trato de tienda en curso, en directo, en cualquier pantalla del cofre (C-7) */}
            {herramientas.tiendas && <Suspense fallback={null}><TratoEnDirecto /><PuertaTrastienda /><AvisoTiradas /><AvisoTrueque onIr={(id: string) => { setAbrirEn({ pestana: 'tiendas', id }); setPestana('tiendas'); }} /></Suspense>}
            <Suspense fallback={<section className="pronto"><p>Abriendo…</p></section>}>
            {pestana === 'grupal' || !disponible ? (
              <>
                <Grupal busqueda={busqueda} onVerFicha={verPersonaje} onInvitar={() => setParty(true)} />
                <PieGrupal aviso={aviso} />
              </>
            ) : pestana === 'individual' ? (
              <>
                <Individual personajeId={personajeActivo} busqueda={busqueda} avisar={avisar} onCompendio={() => setPestana('compendio')} onInvitar={() => setParty(true)} />
                {flotante('')}
              </>
            ) : pestana === 'despensa' ? (
              <>
                <Despensa avisar={avisar} busqueda={busqueda} />
                {flotante()}
              </>
            ) : pestana === 'estadisticas' ? (
              <>
                <Estadisticas onInvitar={() => setParty(true)} />
                {flotante()}
              </>
            ) : pestana === 'compendio' ? (
              <>
                <Compendio personajeActivo={personajeActivo} />
                {flotante()}
              </>
            ) : pestana === 'biblioteca' ? (
              <>
                <Biblioteca busqueda={busqueda} />
                {flotante()}
              </>
            ) : pestana === 'bestiario' ? (
              <>
                <Bestiario busqueda={busqueda} libro="party" abrir={abrirEn?.pestana === 'bestiario' ? abrirEn.id : undefined} />
                {flotante()}
              </>
            ) : pestana === 'diario' ? (
              <>
                <Diario busqueda={busqueda} abrir={abrirEn?.pestana === 'diario' ? abrirEn.id : undefined} />
                {flotante()}
              </>
            ) : pestana === 'tiendas' ? (
              <>
                <Tiendas abrir={abrirEn?.pestana === 'tiendas' ? abrirEn.id : undefined} />
                {flotante()}
              </>
            ) : pestana === 'conocidos' ? (
              <>
                <Conocidos busqueda={busqueda} abrir={abrirEn?.pestana === 'conocidos' ? abrirEn.id : undefined} />
                {flotante()}
              </>
            ) : pestana === 'atlas' ? (
              <>
                <Atlas abrir={abrirEn?.pestana === 'atlas' ? abrirEn.id : undefined} />
                {flotante()}
              </>
            ) : pestana === 'investigacion' ? (
              <>
                <Investigacion onVerPersonaje={verPersonaje} onIr={(p, id) => { setAbrirEn({ pestana: p, id }); setPestana(p); }} />
                {flotante()}
              </>
            ) : (
              <section className="pronto">
                <h2>{titulo}</h2>
                <p>Esta pantalla todavía no está construida.</p>
                <button type="button" className="btn sec" onClick={() => setPestana('grupal')}>Volver al inventario grupal</button>
              </section>
            )}
            </Suspense>
            </>
            )}
            {/* Las bolsas abiertas flotan sobre las pantallas de inventario */}
            {!enMesa && (pestana === 'grupal' || pestana === 'individual' || pestana === 'despensa') && <VentanasBolsas busqueda={busqueda} />}
            {/* La bolsa de monedas abierta (la de un personaje o la común), en cualquier pantalla (en la Mesa se abre desde la hoja) */}
            <VentanaBolsaMonedas />
            {/* Registro de partida: desplegable desde el borde derecho en todas las pantallas */}
            {herramientas.registro && <PanelChat />}
            {/* Atajos de teclado (tecla ?): necesitan el registro, por eso van dentro de su proveedor */}
            <Atajos irAPestana={irAPestana} numeros={!enMesa} />
            <BuscadorRapido enMesa={enMesa} irAPestana={irAPestana} onPersonaje={enMesa ? verHoja : verPersonaje} />
            {/* Dentro del editor de personajes: quien llega sin personaje puede crear el suyo desde aquí */}
            {quien && <QuienEres onCerrar={() => setQuien(false)} cerrable={!!rol} />}
            </DetalleProvider>
            </DescansoProvider>
            </SintoniaProvider>
            </EditorProvider>
            </EditorPersonajeProvider>
            </ExportarIAProvider>
            </BolsasProvider>
            </ChatProvider>

            {dividir && (
              <DividirPila
                objeto={dividir.objeto}
                destino={dividir.destino}
                onCancelar={() => setDividir(null)}
                onMover={(n) => {
                  moverOPedir(dividir.objeto, dividir.destino, n);
                  setDividir(null);
                }}
              />
            )}
            {/* En todas las pestañas en la misma esquina (en la grupal, el alijo le deja el hueco) */}
            {herramientas.dados && (enMesa || disponible) && <BandejaDados />}
            <AvisosPeticiones />
            {/* Los cofres de botín: el aviso, la apertura que ven todos y la app del Máster que los abre (las dos webs) */}
            {herramientas.cofres && <Suspense fallback={null}><CofresEnJuego /></Suspense>}
            {/* Los trueques de las tiendas: la app del Máster junta las ayudas y los cierra (las dos webs) */}
            {herramientas.tiendas && <Suspense fallback={null}><SincronizarTrueques /><ResolverTiradasTienda /></Suspense>}
            {/* La música de la mesa: suena en las dos webs, aunque se ponga desde la Mesa */}
            {herramientas.musica && <Suspense fallback={null}><ReproductorMusica /></Suspense>}
            <AtajosCantidad />
            <Preguntas />
            {party && <DialogoParty onCerrar={cerrarParty} avisar={avisar} nueva={recien} />}
          </MenuProvider>
          </TooltipProvider>
        </div>
        <MesaDados />
        {!enMesa && <AvisoMovil onMesa={herramientas.tablero ? () => irA('mesa') : undefined} />}
      </ArrastreProvider>
      </FiltrosProvider>
      </CtxAvisar.Provider>
      </CtxLienzo.Provider>
    </div>
  );
}
