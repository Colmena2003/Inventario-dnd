import { lazy, Suspense, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { herramientasDe } from './domain/herramientas';
import type { Destino } from './domain/reglas';
import type { Objeto } from './domain/tipos';
import { useCofre } from './store/cofre';
import { ArrastreProvider, type Objetivo } from './ui/arrastre';
import { CtxAvisar } from './ui/avisos';
import { Bestiario } from './ui/Bestiario';
import { Biblioteca } from './ui/Biblioteca';
import { BolsasProvider, VentanasBolsas } from './ui/Bolsas';
import { ChatProvider, PanelChat } from './ui/Chat';
import { BandejaDados, MesaDados } from './ui/Dados';
import { Despensa } from './ui/Despensa';
import { DetalleProvider } from './ui/DetalleObjeto';
import { DescansoProvider } from './ui/Descanso';
import { DividirPila, QuienEres, SintoniaProvider } from './ui/Dialogos';
import { EditorPersonajeProvider } from './ui/EditorPersonaje';
import { DialogoParty } from './ui/Party';
import { PantallaInicio } from './ui/Inicio';
import { EditorProvider } from './ui/EditorObjeto';
import { Estadisticas } from './ui/Estadisticas';
import { FiltrosProvider } from './ui/filtrosCtx';
import { AvisoActual, Grupal, PieGrupal, type Aviso } from './ui/Grupal';
import { Individual } from './ui/Individual';
import { MenuProvider } from './ui/Menu';
import { PantallaMonedas } from './ui/Monedas';
import { PESTANAS, pestanaDisponible, Retratos, Topbar, type Pestana } from './ui/Marco';
import { ALTO, ANCHO_MIN, CtxLienzo, useMedidasLienzo } from './ui/lienzo';
import { TooltipProvider } from './ui/Tooltip';
import { AvisosPeticiones } from './ui/Peticiones';
import { AtajosCantidad } from './ui/Contador';
import { primerNombre } from './domain/reglas';

// El compendio y sus datos pesan: se cargan al abrir la pestaña
const Compendio = lazy(() => import('./ui/Compendio').then((m) => ({ default: m.Compendio }), () => ({
  // Sin conexión o tras publicar una versión nueva: se avisa aquí sin tumbar el resto de la app
  default: () => <section className="pronto"><h2>No se pudo abrir el compendio</h2><p>Comprueba la conexión y recarga la página.</p></section>,
})));

export default function App() {
  const { estado, rol, mover, comer, pedir, sync } = useCofre();
  const medidas = useMedidasLienzo();
  const { escala, ancho } = medidas;
  const lienzo = useRef<HTMLDivElement>(null);
  const [pestana, setPestana] = useState<Pestana>('grupal');
  const [activo, setActivo] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [dividir, setDividir] = useState<{ objeto: Objeto; destino: Destino } | null>(null);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [quien, setQuien] = useState(false);
  // Quien aún no ha dicho quién es lo elige en cuanto se sabe qué personajes hay (al entrar en la campaña)
  const listo = !!sync.activa && sync.conexion !== 'conectando';
  useEffect(() => { if (listo && !rol) setQuien(true); }, [listo, rol]);
  const [party, setParty] = useState(false);

  // Cada campaña empieza en la vista grupal, sin nada abierto de la anterior
  const campana = sync.activa?.id;
  useEffect(() => {
    setPestana('grupal'); setActivo(null); setBusqueda(''); setDividir(null); setParty(false); setAviso(null);
    if (!campana) setQuien(false);
  }, [campana]);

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
    if (sync.descartes) avisar('Otro jugador ha cambiado eso antes que tú: tu último cambio no se ha aplicado', true);
  }, [sync.descartes, avisar]);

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
        : !objeto.dentroDe && JSON.stringify(destino.propietario) === JSON.stringify(objeto.propietario));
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

  const titulo = PESTANAS.find((t) => t.id === pestana)?.label ?? '';
  const flotante = (clase = 'abajo') => <div className={`avisos-flot ${clase}`}><AvisoActual aviso={aviso} /></div>;
  const estiloLienzo = { transform: `scale(${escala})`, left: (window.innerWidth - ancho * escala) / 2, top: Math.max(0, (window.innerHeight - ALTO * escala) / 2), width: ancho, '--extra': `${ancho - ANCHO_MIN}px` } as CSSProperties;

  // Sin campaña abierta: la presentación y la lista de campañas
  if (!sync.activa) {
    return (
      <div className="visor">
        <CtxLienzo.Provider value={medidas}>
          <div ref={lienzo} className="lienzo" style={estiloLienzo}>
            <PantallaInicio />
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
          ref={lienzo} className="lienzo" style={estiloLienzo}
        >
          <svg className="grano" aria-hidden="true" width={ancho} height={ALTO}>
            <filter id="grain">
              <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves={3} stitchTiles="stitch" />
              <feColorMatrix values="0 0 0 0 .55  0 0 0 0 .45  0 0 0 0 .32  0 0 0 .09 0" />
            </filter>
            <rect width={ancho} height={ALTO} filter="url(#grain)" />
          </svg>
          <div className="vineta" aria-hidden="true" />

          <TooltipProvider lienzo={lienzo} escala={escala}>
          <MenuProvider lienzo={lienzo} escala={escala}>
            <Topbar activa={pestana} onPestana={setPestana} busqueda={busqueda} onBusqueda={setBusqueda} onParty={() => setParty(true)} onQuien={() => setQuien(true)} />
            <ChatProvider>
            <BolsasProvider>
            <EditorPersonajeProvider onAviso={avisar}>
            <EditorProvider onAviso={avisar}>
            <SintoniaProvider onAviso={avisar}>
            <DescansoProvider>
            <DetalleProvider onAviso={avisar}>
            <Retratos activo={activo} onActivo={(id) => { setActivo(id); setPestana('individual'); }} />
            {pestana === 'grupal' || !disponible ? (
              <>
                <Grupal busqueda={busqueda} onVerFicha={(id) => { setActivo(id); setPestana('individual'); }} />
                <PieGrupal aviso={aviso} />
              </>
            ) : pestana === 'individual' ? (
              <>
                <Individual personajeId={activo} busqueda={busqueda} avisar={avisar} onCompendio={() => setPestana('compendio')} />
                {flotante('')}
              </>
            ) : pestana === 'monedas' ? (
              <>
                <PantallaMonedas avisar={avisar} />
                {flotante()}
              </>
            ) : pestana === 'despensa' ? (
              <>
                <Despensa avisar={avisar} busqueda={busqueda} />
                {flotante()}
              </>
            ) : pestana === 'estadisticas' ? (
              <>
                <Estadisticas />
                {flotante()}
              </>
            ) : pestana === 'compendio' ? (
              <>
                <Suspense fallback={<section className="pronto"><p>Abriendo el compendio…</p></section>}>
                  <Compendio personajeActivo={activo} />
                </Suspense>
                {flotante()}
              </>
            ) : pestana === 'biblioteca' ? (
              <>
                <Biblioteca busqueda={busqueda} />
                {flotante()}
              </>
            ) : pestana === 'bestiario' ? (
              <>
                <Bestiario busqueda={busqueda} />
                {flotante()}
              </>
            ) : (
              <section className="pronto">
                <h2>{titulo}</h2>
                <p>Esta pantalla todavía no está construida.</p>
                <button type="button" className="btn sec" onClick={() => setPestana('grupal')}>Volver al inventario grupal</button>
              </section>
            )}
            {/* Las bolsas abiertas flotan sobre las pantallas de inventario */}
            {(pestana === 'grupal' || pestana === 'individual' || pestana === 'despensa') && <VentanasBolsas busqueda={busqueda} />}
            {/* Registro de partida: desplegable desde el borde derecho en todas las pantallas */}
            {herramientas.registro && <PanelChat />}
            </DetalleProvider>
            </DescansoProvider>
            </SintoniaProvider>
            </EditorProvider>
            </EditorPersonajeProvider>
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
            {/* En el inventario grupal va dentro del alijo */}
            {herramientas.dados && pestana !== 'grupal' && disponible && <BandejaDados />}
            {quien && <QuienEres onCerrar={() => setQuien(false)} cerrable={!!rol} />}
            <AvisosPeticiones />
            <AtajosCantidad />
            {party && <DialogoParty onCerrar={() => setParty(false)} avisar={avisar} />}
          </MenuProvider>
          </TooltipProvider>
        </div>
        <MesaDados />
      </ArrastreProvider>
      </FiltrosProvider>
      </CtxAvisar.Provider>
      </CtxLienzo.Provider>
    </div>
  );
}
