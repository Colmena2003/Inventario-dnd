// Los objetos del mapa (domain/piezas.ts): imágenes que el Máster suelta encima de la escena y mueve, estira, gira,
// esconde o quita. Los del suelo los pinta el lienzo, debajo de la luz, la niebla y las fichas; los que tapan (un tejado)
// van aquí, en HTML, por encima de las fichas y recortados por la niebla y la visión. El hueco que se agarra es siempre
// HTML, debajo de las fichas, y solo lo tiene el Máster. También, soltar una imagen de fuera y elegir qué es.

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type DragEvent, type MouseEvent, type MutableRefObject, type PointerEvent as PE, type ReactNode } from 'react';
import { CuotaLlena, motivoArchivo } from '../../domain/imagenes';
import { PIES_CASILLA, giroNormal } from '../../domain/fichas';
import { aCentesima, alCentroDeCasilla, datosPieza, estirarPieza, formaDe, NOMBRE_PIEZA_MAX, ordenAlExtremo, piezasDeEscena, tamInicial, type CambiosPieza, type FormaPieza, type Pieza } from '../../domain/piezas';
import { momentosVistos, saleEn, type MomentoVisto } from '../../domain/momentos';
import { escena as escenaPorId } from '../../domain/escenas';
import { nombreDeArchivo, nuevoRecurso, tipoSugerido } from '../../domain/recursos';
import { useCofre } from '../../store/cofre';
import type { PiezaLienzo } from '../../tablero/Lienzo';
import type { VistaEscena } from '../../tablero/vista';
import { useAvisar } from '../avisos';
import { useAreaViva } from './AreaMesa';
import { MIME_FICHA, type Velo } from './CapaFichas';
import { useDentroDelMapa } from './dentroDelMapa';
import { enHoja, escribiendo, tapado } from './teclasMesa';
import type { ControlTablero } from './TableroLienzo';

/** Una imagen lista para ponerla en el mapa: la de un recurso, con su tamaño en píxeles. */
export interface ImagenSuelta { url: string; nombre: string; ancho: number; alto: number; oculta?: boolean }
type Punto = { x: number; y: number };
const ASAS = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const;
type Asa = (typeof ASAS)[number] | 'giro';

/** Arrastrar menos de esto (en casillas) es un clic. */
const UMBRAL = 0.12;
/** Lo que se ve un objeto escondido (solo el Máster) y uno que tapa las fichas (el Máster sigue viendo lo de debajo). */
const ALFA_ESCONDIDA = 0.45;
const ALFA_ENCIMA_MASTER = 0.65;
const FLECHAS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** Lo que se espera tras la última flecha para guardar. */
const EMPUJE_MS = 350;
const mismoSuelo = (a: readonly PiezaLienzo[], b: readonly PiezaLienzo[]) => a.length === b.length && a.every((p, i) => {
  const q = b[i];
  return p.id === q.id && p.url === q.url && p.x === q.x && p.y === q.y && p.ancho === q.ancho && p.alto === q.alto && p.giro === q.giro && p.alfa === q.alfa;
});

const pies = (casillas: number) => String(Math.round(casillas * PIES_CASILLA * 10) / 10).replace('.', ',');

const GIRAR = 'M12 4V1L8 5l4 4V6a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z';

interface Agarre { id: string; asa: Asa | null; puntero: number; desde: Punto; f: FormaPieza; copiar: boolean; /** Cómo va quedando (null: aún es un clic). */ ahora: FormaPieza | null }

/** Cómo va quedando el que se arrastra, se estira, se gira o se empuja. `copiar`: es una copia, el original no se mueve. */
interface EnMano { id: string; f: FormaPieza; asa: Asa | null; copiar?: boolean }
/**
 * Va fuera del estado de React: cambia con cada movimiento del ratón, y en el estado rehacía la Mesa entera. Solo se
 * enteran las piezas de aquí abajo.
 */
function crearMano() {
  let valor: EnMano | null = null;
  const oyentes = new Set<() => void>();
  return {
    ver: () => valor,
    poner: (v: EnMano | null) => { if (v === valor) return; valor = v; oyentes.forEach((f) => f()); },
    suscribir: (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; },
  };
}
type Mano = ReturnType<typeof crearMano>;
const useEnMano = (m: Mano, id: string | undefined) => useSyncExternalStore(m.suscribir, () => { const v = m.ver(); return v && v.id === id ? v : null; });
type Caja = (f: FormaPieza) => CSSProperties;
const formaViva = (p: Pieza, v: EnMano | null) => (v && !v.copiar ? v.f : formaDe(p));

export function usePiezasMesa({ esDm, escenaId, preparando, vista, control, mano, quieto, velos, hayFichas, onElegir }: {
  /** El Máster como Máster: mirando como jugador, no. */
  esDm: boolean; escenaId: string | undefined; /** El momento que se prepara (momentos.ts): lo que se pone sale solo en él. */ preparando?: string; vista: VistaEscena; control: MutableRefObject<ControlTablero | null>;
  /** La herramienta de mano: arrastrar mueve el mapa. */ mano: boolean;
  /** Hay una herramienta del mapa encendida: se ven, pero no se tocan. */ quieto: boolean;
  velos: readonly Velo[];
  /** Hay fichas elegidas: el objeto se suelta. */ hayFichas: boolean;
  /** Se ha elegido un objeto: las fichas se sueltan. */ onElegir: () => void;
}) {
  const { estado, hacerMesa } = useCofre();
  const avisar = useAvisar();
  const area = useAreaViva();
  const px = vista.pxCasilla, ox = vista.rejilla?.dx ?? 0, oy = vista.rejilla?.dy ?? 0;
  const todas = useMemo(() => piezasDeEscena({ fichas: estado.fichas }, escenaId), [estado.fichas, escenaId]);
  const abierta = escenaPorId(estado, escenaId);
  const momentos = useMemo(() => momentosVistos({ escenas: estado.escenas }, abierta), [estado.escenas, abierta]);
  /** El momento que se mira: el que se prepara o el que está puesto. */
  const momentoId = preparando ?? momentos.find((m) => m.puesto)?.id;
  const piezas = useMemo(() => todas.filter((p) => saleEn(p, momentoId) && (esDm || !p.oculta)), [todas, esDm, momentoId]);
  // Mover una ficha cambia la lista entera: si los objetos siguen igual, el lienzo no se entera
  const sueloAntes = useRef<PiezaLienzo[]>([]);
  const suelo = useMemo<PiezaLienzo[]>(() => {
    const ahora = piezas.filter((p) => !p.pieza.encima).map((p) => ({ id: p.id, url: p.pieza.url, ...formaDe(p), alfa: p.oculta ? ALFA_ESCONDIDA : 1 }));
    return mismoSuelo(sueloAntes.current, ahora) ? sueloAntes.current : ahora;
  }, [piezas]);

  const [sel, setSel] = useState<string | null>(null);
  const [menu, setMenu] = useState<Punto | null>(null);
  const [enMano] = useState(crearMano);
  const agarre = useRef<Agarre | null>(null);
  // Si otro objeto cambia mientras se arrastra este, el lienzo los recoloca todos: el de la mano, otra vez a donde iba
  useEffect(() => {
    sueloAntes.current = suelo;
    const a = agarre.current;
    if (a?.ahora && !a.copiar) control.current?.formaPieza(a.id, a.ahora);
  }, [suelo, control]);
  const elegida = esDm ? piezas.find((p) => p.id === sel) : undefined;
  const soltarla = useCallback(() => { setSel(null); setMenu(null); }, []);
  useEffect(() => { soltarla(); agarre.current = null; enMano.poner(null); }, [escenaId, momentoId, soltarla, enMano]);
  useEffect(() => { if (hayFichas) soltarla(); }, [hayFichas, soltarla]);

  const elegir = useCallback((id: string) => { setSel(id); onElegir(); }, [onElegir]);
  const editar = useCallback((id: string, cambios: CambiosPieza) => hacerMesa({ tipo: 'editar-pieza', piezaId: id, cambios }), [hacerMesa]);
  const quitar = useCallback((id: string) => { if (!hacerMesa({ tipo: 'quitar-pieza', piezaId: id })) soltarla(); }, [hacerMesa, soltarla]);
  /** El centro no sale del lienzo: un objeto perdido fuera no se podría volver a coger. */
  const dentro = useCallback(<F extends { x: number; y: number; ancho: number; alto: number }>(f: F): F => {
    const eje = (v: number, lado: number, origen: number, largo: number) => aCentesima(Math.min((largo - origen) / px, Math.max(-origen / px, v + lado / 2)) - lado / 2);
    return { ...f, x: eje(f.x, f.ancho, ox, vista.ancho), y: eje(f.y, f.alto, oy, vista.alto) };
  }, [px, ox, oy, vista.ancho, vista.alto]);
  const poner = useCallback((x: ImagenSuelta, c: Punto) => {
    if (!escenaId) return;
    const t = tamInicial(x.ancho, x.alto), piezaId = `pieza-${crypto.randomUUID()}`;
    const sitio = dentro({ x: c.x - t.ancho / 2, y: c.y - t.alto / 2, ...t });
    const m = hacerMesa({ tipo: 'poner-pieza', escenaId, pieza: { piezaId, url: x.url, nombre: x.nombre, ...sitio, ...(x.oculta ? { oculta: true } : {}), ...(preparando ? { momentos: [preparando] } : {}) } });
    if (!m) elegir(piezaId);
  }, [escenaId, hacerMesa, elegir, preparando, dentro]);
  const duplicar = useCallback((p: Pieza, donde?: Punto) => {
    const piezaId = `pieza-${crypto.randomUUID()}`;
    const { x, y } = dentro({ ...formaDe(p), ...(donde ?? { x: p.x + 0.5, y: p.y + 0.5 }) });
    const m = hacerMesa({ tipo: 'poner-pieza', escenaId: p.escenaId, pieza: { ...datosPieza(p), bloqueada: false, piezaId, x, y } });
    if (!m) elegir(piezaId);
  }, [hacerMesa, elegir, dentro]);
  const llevarA = (p: Pieza, extremo: 'frente' | 'fondo') => { const orden = ordenAlExtremo(estado, p, extremo); if (orden !== null) editar(p.id, { orden }); };

  const aCasilla = useCallback((p: Punto) => ({ x: (p.x - ox) / px, y: (p.y - oy) / px }), [ox, oy, px]);
  const raton = (e: { clientX: number; clientY: number }) => (control.current ? aCasilla(control.current.aMundo(e.clientX, e.clientY)) : null);

  // ---- Las flechas ----
  // Mantenidas mandan treinta pasos por segundo: se ve al momento y se guarda una vez al parar (y se deshace de una vez)
  const empuje = useRef<{ id: string; f: FormaPieza; t: number } | null>(null);
  /** Lo último guardado con las flechas, hasta que llega a `piezas`: agarrarla justo después sale de ahí. */
  const asentada = useRef<{ id: string; f: FormaPieza } | null>(null);
  useEffect(() => { asentada.current = null; }, [piezas]);
  const asentarEmpuje = useCallback(() => {
    const m = empuje.current;
    if (!m) return;
    window.clearTimeout(m.t);
    empuje.current = null;
    enMano.poner(null);
    asentada.current = editar(m.id, { x: m.f.x, y: m.f.y }) ? null : { id: m.id, f: m.f };
  }, [editar, enMano]);
  const empujar = (p: Pieza, dx: number, dy: number) => {
    const a = empuje.current?.id === p.id ? empuje.current.f : formaDe(p);
    if (empuje.current) window.clearTimeout(empuje.current.t);
    const f = dentro({ ...a, x: a.x + dx, y: a.y + dy });
    empuje.current = { id: p.id, f, t: window.setTimeout(asentarEmpuje, EMPUJE_MS) };
    enMano.poner({ id: p.id, f, asa: null });
    control.current?.formaPieza(p.id, f);
  };
  // Cualquier otra tecla o clic (Ctrl + Z, elegir otro, quitarlo) va después de lo que ya se ha movido
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (!FLECHAS[e.key] && e.key !== 'Shift') asentarEmpuje(); };
    window.addEventListener('keydown', tecla, true);
    window.addEventListener('pointerdown', asentarEmpuje, true);
    return () => { asentarEmpuje(); window.removeEventListener('keydown', tecla, true); window.removeEventListener('pointerdown', asentarEmpuje, true); };
  }, [asentarEmpuje]);

  const agarrar = (p: Pieza, asa: Asa | null) => (e: PE<HTMLElement>) => {
    if (control.current?.arrastrar(e.nativeEvent, mano)) return;
    const m = e.button === 0 && raton(e);
    if (!m) return;
    e.stopPropagation();
    e.preventDefault();
    setMenu(null);
    elegir(p.id);
    e.currentTarget.setPointerCapture(e.pointerId);
    agarre.current = { id: p.id, asa, puntero: e.pointerId, desde: m, f: asentada.current?.id === p.id ? asentada.current.f : formaDe(p), copiar: !asa && e.altKey, ahora: null };
  };
  const mover = (e: PE<HTMLElement>) => {
    const a = agarre.current, m = a && e.pointerId === a.puntero && raton(e);
    if (!a || !m) return;
    const dx = m.x - a.desde.x, dy = m.y - a.desde.y;
    if (!a.ahora && Math.hypot(dx, dy) < UMBRAL) return;
    let f: FormaPieza;
    if (a.asa === 'giro') {
      const cx = a.f.x + a.f.ancho / 2, cy = a.f.y + a.f.alto / 2;
      const angulo = (p: Punto) => (Math.atan2(p.y - cy, p.x - cx) * 180) / Math.PI;
      const libre = a.f.giro + angulo(m) - angulo(a.desde);
      f = { ...a.f, giro: giroNormal(e.shiftKey ? Math.round(libre / 45) * 45 : libre) ?? 0 };
    } else if (a.asa) f = estirarPieza(a.f, a.asa, m, e.shiftKey);
    else {
      f = dentro({ ...a.f, x: a.f.x + dx, y: a.f.y + dy });
      if (e.shiftKey) f = { ...f, ...alCentroDeCasilla(f) };
    }
    a.ahora = f;
    enMano.poner({ id: a.id, f, asa: a.asa, ...(a.copiar ? { copiar: true } : {}) });
    // Los del suelo los mueve el lienzo; la copia (Alt) deja el original donde está
    if (!a.copiar) control.current?.formaPieza(a.id, f);
  };
  /** Se acaba: se guarda, o vuelve a como estaba. */
  const acabar = (guardar: boolean) => {
    const a = agarre.current, p = a && piezas.find((x) => x.id === a.id);
    agarre.current = null;
    enMano.poner(null);
    if (!a || !p) return;
    const f = a.ahora;
    if (guardar && f) {
      if (a.copiar) { duplicar(p, { x: f.x, y: f.y }); return; }
      const { giro, ...sitio } = f;
      if (!editar(p.id, a.asa === 'giro' ? { giro } : a.asa ? sitio : { x: f.x, y: f.y })) return;
    }
    if (f) control.current?.formaPieza(p.id, formaDe(p));
  };
  const propsAgarre = (p: Pieza, asa: Asa | null) => ({
    onPointerDown: agarrar(p, asa), onPointerMove: mover, onPointerUp: () => acabar(true), onPointerCancel: () => acabar(false),
  });

  // Los atajos de la elegida, los mismos que los de una ficha. Con un cajón o una ventana encima, las teclas son suyas
  const vivo = useRef({ elegida, editar, quitar, soltarla, acabar, empujar });
  vivo.current = { elegida, editar, quitar, soltarla, acabar, empujar };
  const hay = !!elegida;
  useEffect(() => {
    if (!hay) return;
    const tecla = (e: KeyboardEvent) => {
      const { elegida: p, ...o } = vivo.current;
      if (!p || e.defaultPrevented || escribiendo(e.target) || enHoja(e.target)) return;
      if (e.key === 'Escape') { e.preventDefault(); if (agarre.current) o.acabar(false); else o.soltarla(); return; }
      const dir = FLECHAS[e.key];
      if (tapado() || e.ctrlKey || e.metaKey || e.altKey || (e.repeat && !dir)) return;
      if (dir) {
        e.preventDefault();
        if (p.bloqueada) return;
        const paso = e.shiftKey ? 1 : 0.1;
        o.empujar(p, dir[0] * paso, dir[1] * paso);
      } else if (e.key === 'Delete') { e.preventDefault(); o.quitar(p.id); }
      else if (e.key.toLowerCase() === 'h') { e.preventDefault(); o.editar(p.id, { oculta: !p.oculta }); }
    };
    // Pulsar en cualquier otro sitio del mapa la suelta
    const fuera = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (e.button === 0 && t?.closest?.('.mesa-tv-mapa') && !t.closest('.pz')) vivo.current.soltarla();
    };
    window.addEventListener('keydown', tecla);
    window.addEventListener('pointerdown', fuera, true);
    return () => { window.removeEventListener('keydown', tecla); window.removeEventListener('pointerdown', fuera, true); };
  }, [hay]);

  // ---- Soltar imágenes ----
  const nueva = useImagenNueva(esDm, avisar);
  const soltar = {
    /** true si era una imagen de Recursos arrastrada desde el cajón (y se ha puesto). */
    onDrop: (e: DragEvent): boolean => {
      let d: { imagen?: ImagenSuelta } | null = null;
      try { d = JSON.parse(e.dataTransfer.getData(MIME_FICHA)) as { imagen?: ImagenSuelta }; } catch { d = null; }
      const c = raton(e);
      if (!esDm || !d?.imagen || !c) return false;
      e.preventDefault();
      poner(d.imagen, c);
      return true;
    },
    /** Guarda en Recursos las imágenes de fuera y las pone en fila desde ese punto. */
    ponerArchivos: async (archivos: readonly File[], c: Punto, oculta: boolean) => {
      let i = 0;
      for (const a of archivos) {
        const x = await nueva.guardar(a);
        if (x) poner({ ...x, oculta }, { x: c.x + i++, y: c.y });
      }
    },
    casilla: raton,
    guardando: nueva.guardando,
  };
  const ponerEnCentro = (x: ImagenSuelta) => { if (control.current) poner(x, aCasilla(control.current.centro())); };
  /** Lleva la vista a un objeto y lo elige (la lista del cajón). */
  const ir = (p: Pieza) => {
    control.current?.mirar(ox + (p.x + p.tam.ancho / 2) * px, oy + (p.y + p.tam.alto / 2) * px);
    elegir(p.id);
  };

  // ---- Pintar ----
  const caja: Caja = (f) => ({ left: ox + f.x * px, top: oy + f.y * px, width: f.ancho * px, height: f.alto * px, ...(f.giro ? { rotate: `${f.giro}deg` } : {}) });
  const callado = quieto || !!area;
  const tapan = piezas.filter((p) => p.pieza.encima);
  // En el orden en que se ven: las que tapan, encima de las del suelo también para el ratón
  const debajo: ReactNode = esDm && [...piezas.filter((p) => !p.pieza.encima), ...tapan].map((p) => (
    <HuecoPieza key={p.id} p={p} enMano={enMano} caja={caja} sel={sel === p.id} callado={callado} agarre={propsAgarre(p, null)}
      onMenu={(e) => { const m = raton(e); elegir(p.id); if (m) setMenu(m); }} />
  ));
  const encima: ReactNode = (
    <>
      {tapan.length > 0 && <div className="pz-tapan" style={{ width: vista.ancho, height: vista.alto }}>{velos.reduceRight<ReactNode>((dentroV, v) => (
        <div className="mf-velo" style={v.estilo}><div className="mf-velo-dentro" style={{ left: v.margen, top: v.margen }}>{dentroV}</div></div>
      ), tapan.map((p) => <PiezaEncima key={p.id} p={p} enMano={enMano} caja={caja} alfa={p.oculta ? ALFA_ESCONDIDA : esDm ? ALFA_ENCIMA_MASTER : 1} />))}</div>}
      {elegida && <CopiaPieza p={elegida} enMano={enMano} caja={caja} />}
      {elegida && !callado && !menu && <AsasPieza p={elegida} enMano={enMano} caja={caja} agarre={(asa) => propsAgarre(elegida, asa)} onDerecha={() => editar(elegida.id, { giro: 0 })} />}
      {elegida && menu && (
        <MenuPieza p={elegida} onFrente={ordenAlExtremo(estado, elegida, 'frente') === null ? undefined : () => llevarA(elegida, 'frente')}
          onFondo={ordenAlExtremo(estado, elegida, 'fondo') === null ? undefined : () => llevarA(elegida, 'fondo')} momentos={momentos} pos={{ left: ox + menu.x * px, top: oy + menu.y * px }} onCerrar={() => setMenu(null)}
          onEditar={(c) => editar(elegida.id, c)} onDuplicar={() => duplicar(elegida)} onQuitar={() => quitar(elegida.id)} />
      )}
    </>
  );
  return { suelo, debajo, encima, soltar, ponerEnCentro, ir, piezas: todas, momentoId, editar, quitar };
}

type PropsAgarre = Record<'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel', (e: PE<HTMLElement>) => void>;

/** Lo que se agarra de un objeto (solo el Máster). Las bloqueadas dejan pasar el ratón: un puente o un tejado grandes no estorban. */
function HuecoPieza({ p, enMano, caja, sel, callado, agarre, onMenu }: {
  p: Pieza; enMano: Mano; caja: Caja; sel: boolean; callado: boolean; agarre: PropsAgarre; onMenu: (e: MouseEvent) => void;
}) {
  const v = useEnMano(enMano, p.id);
  return (
    <div className={`pz ${sel ? 'sel' : ''} ${callado || p.bloqueada ? 'quieta' : ''}`} style={caja(formaViva(p, v))} data-pieza={p.id}
      title={v || sel ? undefined : `${p.pieza.nombre}${p.oculta ? ' · la party no lo ve' : ''}`}
      {...agarre} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); onMenu(e); }} />
  );
}

/** Uno que tapa las fichas: en HTML, por encima de ellas. */
function PiezaEncima({ p, enMano, caja, alfa }: { p: Pieza; enMano: Mano; caja: Caja; alfa: number }) {
  const v = useEnMano(enMano, p.id);
  return <img className="pz-encima" src={p.pieza.url} alt="" draggable={false} data-pieza={p.id} style={{ ...caja(formaViva(p, v)), opacity: alfa }} />;
}

/** La copia que se lleva con Alt, hasta que se suelta. */
function CopiaPieza({ p, enMano, caja }: { p: Pieza; enMano: Mano; caja: Caja }) {
  const v = useEnMano(enMano, p.id);
  return v?.copiar ? <img className="pz-encima" src={p.pieza.url} alt="" style={{ ...caja(v.f), opacity: 0.7 }} /> : null;
}

/** El marco del elegido, con sus asas y lo que va midiendo. */
function AsasPieza({ p, enMano, caja, agarre, onDerecha }: { p: Pieza; enMano: Mano; caja: Caja; agarre: (asa: Asa) => PropsAgarre; onDerecha: () => void }) {
  const v = useEnMano(enMano, p.id);
  if (v?.copiar) return null;
  return (
    <div className="mf-asas pz" style={caja(formaViva(p, v))} aria-hidden="true">
      {!p.bloqueada && ASAS.map((asa) => <i key={asa} className={`mf-asa ${asa}`} title="Estirar (Mayús: sin guardar la proporción)" {...agarre(asa)} />)}
      {!p.bloqueada && (
        <i className="mf-asa-giro" title="Girar (Mayús: de 45 en 45; doble clic: derecho)" {...agarre('giro')}
          onDoubleClick={(e) => { e.stopPropagation(); if (p.giro) onDerecha(); }}>
          <svg viewBox="0 0 24 24" className="mf-ic" aria-hidden="true"><path d={GIRAR} /></svg>
        </i>
      )}
      {v?.asa && <b className="mf-asa-medida">{v.asa === 'giro' ? `${v.f.giro}°` : `${pies(v.f.ancho)} × ${pies(v.f.alto)} pies`}</b>}
    </div>
  );
}

function MenuPieza({ p, onFrente, onFondo, momentos, pos, onCerrar, onEditar, onDuplicar, onQuitar }: {
  p: Pieza; /** Encima o debajo de los demás objetos; sin él, ya lo está. */ onFrente?: () => void; onFondo?: () => void; momentos: readonly MomentoVisto[]; pos: { left: number; top: number }; onCerrar: () => void; onEditar: (c: CambiosPieza) => void; onDuplicar: () => void; onQuitar: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [nombre, setNombre] = useState(p.pieza.nombre);
  const guardar = () => { if (nombre.trim() && nombre.trim() !== p.pieza.nombre) onEditar({ nombre }); };
  const cerrar = useRef(() => {});
  cerrar.current = () => { guardar(); onCerrar(); };
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('button')?.focus();
    const fuera = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) cerrar.current(); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); cerrar.current(); } };
    window.addEventListener('pointerdown', fuera);
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('pointerdown', fuera); window.removeEventListener('keydown', esc); };
  }, []);
  useDentroDelMapa(ref);
  const hacer = (f: () => void) => () => { cerrar.current(); f(); };
  const unico = momentos.filter((m) => saleEn(p, m.id)).length === 1;
  return (
    <div ref={ref} className="mf-flotante mf-menu pz" style={pos} role="menu" aria-label={p.pieza.nombre} onPointerDown={(e) => e.stopPropagation()} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); }}>
      <input className="pz-nombre" aria-label="Nombre del objeto" value={nombre} maxLength={NOMBRE_PIEZA_MAX} onChange={(e) => setNombre(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') cerrar.current(); }} />
      <button type="button" role="menuitem" className="mf-pri" onClick={hacer(() => onEditar({ oculta: !p.oculta }))}>{p.oculta ? 'Enseñar a los jugadores' : 'Esconder a los jugadores'}<small>H</small></button>
      <button type="button" role="menuitem" onClick={hacer(() => onEditar({ encima: !p.pieza.encima }))}>{p.pieza.encima ? 'Ponerlo debajo de las fichas' : 'Ponerlo encima de las fichas'}<small>{p.pieza.encima ? 'en el suelo' : 'un tejado'}</small></button>
      {onFrente && <button type="button" role="menuitem" onClick={hacer(onFrente)}>Traer al frente<small>de los objetos</small></button>}
      {onFondo && <button type="button" role="menuitem" onClick={hacer(onFondo)}>Enviar al fondo<small>de los objetos</small></button>}
      <button type="button" role="menuitem" onClick={hacer(() => onEditar({ bloqueada: !p.bloqueada }))}>{p.bloqueada ? 'Desbloquear' : 'Bloquear'}<small>{p.bloqueada ? '' : 'se suelta en Objetos'}</small></button>
      {!!p.giro && !p.bloqueada && <button type="button" role="menuitem" onClick={hacer(() => onEditar({ giro: 0 }))}>Quitar el giro</button>}
      <button type="button" role="menuitem" onClick={hacer(onDuplicar)}>Duplicar<small>Alt + arrastrar</small></button>
      {momentos.length > 0 && <>
        <hr />
        <p className="pz-sale" id="pz-sale">Sale en</p>
        <div role="group" aria-labelledby="pz-sale">
          {momentos.map((m) => {
            const sale = saleEn(p, m.id);
            return (
              <button key={m.id} type="button" role="menuitemcheckbox" aria-checked={sale} title={sale && unico ? 'Tiene que salir en alguno: para que no salga, escóndelo o quítalo' : undefined}
                onClick={() => { if (sale && unico) return; const l = momentos.filter((x) => (x.id === m.id ? !sale : saleEn(p, x.id))).map((x) => x.id); onEditar({ momentos: l.length === momentos.length ? [] : l }); }}>
                <span><span className={`mesa-tv-check ${sale ? 'on' : ''}`} aria-hidden="true" />{m.nombre}</span>{m.puesto && <small>el de ahora</small>}
              </button>
            );
          })}
        </div>
      </>}
      <hr />
      <button type="button" role="menuitem" className="mf-peligro" onClick={hacer(onQuitar)}>Quitar del mapa<small>Supr</small></button>
    </div>
  );
}

const esImagen = (f: File) => f.type.startsWith('image/');

export function medir(f: File): Promise<{ ancho: number; alto: number }> {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => { ok({ ancho: img.naturalWidth, alto: img.naturalHeight }); URL.revokeObjectURL(url); };
    img.onerror = () => { mal(new Error('No es una imagen')); URL.revokeObjectURL(url); };
    img.src = url;
  });
}

/**
 * Guardar en Recursos una imagen de fuera. `mapa`: como mapa (grande y con su cuadrícula); si no, como un objeto, que solo
 * ve el Máster en Recursos (lo que ven los jugadores es lo que se pone en la escena). Null si no se ha podido (y lo dice).
 */
export function useImagenNueva(esDm: boolean, avisar: (t: string, mal?: boolean) => void) {
  const { prepararRecurso, guardarDocumento } = useCofre();
  const [guardando, setGuardando] = useState(false);
  /** La imagen ya subida y su documento, sin meterlo en Recursos (un momento lo lleva en su acción: momentos.ts). */
  const preparar = async (f: File, mapa = false) => {
    if (!esDm) return null;
    const motivo = motivoArchivo(f.size, f.type);
    if (motivo) { avisar(`«${f.name}»: ${motivo}`, true); return null; }
    setGuardando(true);
    try {
      const orig = await medir(f);
      const r = await prepararRecurso(f, mapa);
      const doc = nuevoRecurso(crypto.randomUUID(), f.name, r.url, orig, { ancho: r.ancho, alto: r.alto }, { ...(r.miniatura ? { miniatura: r.miniatura } : {}), bytes: r.bytes });
      doc.recurso.tipo = mapa ? 'mapa' : 'otro';
      doc.compartido = mapa ? 'todos' : 'nadie';
      return doc;
    } catch (err) {
      if (!(err instanceof CuotaLlena)) avisar(`No se pudo leer «${f.name}»`, true);
      return null;
    } finally {
      setGuardando(false);
    }
  };
  const guardar = async (f: File, mapa = false): Promise<(ImagenSuelta & { recursoId: string }) | null> => {
    const doc = await preparar(f, mapa);
    if (!doc || guardarDocumento(doc)) return null;
    return { recursoId: doc.id, url: doc.imagenUrl!, nombre: nombreDeArchivo(f.name).slice(0, NOMBRE_PIEZA_MAX), ancho: doc.recurso.ancho, alto: doc.recurso.alto };
  };
  return { guardar, preparar, guardando };
}

/** Lo que se ha soltado sobre el mapa y aún no se sabe qué es. */
export interface Soltadas { archivos: File[]; en: Punto; grande: boolean }

/** Soltar archivos de imagen sobre el tablero (solo el Máster): se pregunta qué son, en el sitio donde han caído. */
export function useSoltarImagenes(esDm: boolean, casilla: (e: { clientX: number; clientY: number }) => Punto | null) {
  const [encima, setEncima] = useState(false);
  const [soltadas, setSoltadas] = useState<Soltadas | null>(null);
  const conImagen = (e: DragEvent) => [...e.dataTransfer.items].some((i) => i.kind === 'file' && i.type.startsWith('image/'));
  return {
    encima, soltadas, cerrar: () => setSoltadas(null),
    props: esDm ? {
      onDragOver: (e: DragEvent) => { if (conImagen(e)) { e.preventDefault(); setEncima(true); } },
      onDragLeave: (e: DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setEncima(false); },
      onDrop: async (e: DragEvent) => {
        const archivos = [...e.dataTransfer.files].filter(esImagen);
        setEncima(false);
        if (!archivos.length) return;
        e.preventDefault();
        const en = casilla(e) ?? { x: 0, y: 0 };
        // Por su tamaño: una imagen grande suele ser un mapa
        const t = archivos.length === 1 ? await medir(archivos[0]).catch(() => null) : null;
        setSoltadas({ archivos, en, grande: !!t && tipoSugerido(t.ancho, t.alto) === 'mapa' });
      },
    } : {},
  };
}

/** «¿Qué es esta imagen?», en el punto donde ha caído. */
export function PreguntaImagen({ s, vista, onObjeto, onMomento, onEscena, onCerrar }: {
  s: Soltadas; vista: VistaEscena; onObjeto: (oculta: boolean) => void; onMomento?: () => void; onEscena?: () => void; onCerrar: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [oculta, setOculta] = useState(false);
  const cerrar = useRef(onCerrar);
  cerrar.current = onCerrar;
  useEffect(() => {
    const fuera = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) cerrar.current(); };
    window.addEventListener('pointerdown', fuera);
    return () => window.removeEventListener('pointerdown', fuera);
  }, []);
  useDentroDelMapa(ref);
  const px = vista.pxCasilla, varias = s.archivos.length > 1, escenaPri = s.grande && !!onEscena;
  return (
    <div ref={ref} className="mf-flotante mf-pop pz-pregunta" role="dialog" aria-label="Qué es esta imagen"
      style={{ left: (vista.rejilla?.dx ?? 0) + s.en.x * px, top: (vista.rejilla?.dy ?? 0) + s.en.y * px }}
      onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCerrar(); } }}>
      <h4>{varias ? `${s.archivos.length} imágenes` : nombreDeArchivo(s.archivos[0].name)}</h4>
      <div className="pz-opciones">
        <button type="button" autoFocus={!escenaPri} className={`btn ${escenaPri ? 'sec' : 'pri'}`} onClick={() => onObjeto(oculta)}>
          <b>{varias ? 'Objetos del mapa' : 'Objeto del mapa'}</b><small>se mueve, se estira y se quita</small>
        </button>
        {onMomento && (
          <button type="button" className="btn sec" onClick={onMomento}>
            <b>Otro momento</b><small>esta escena, cambiada</small>
          </button>
        )}
        {onEscena && (
          <button type="button" autoFocus={escenaPri} className={`btn ${escenaPri ? 'pri' : 'sec'}`} onClick={onEscena}>
            <b>Escena nueva</b><small>es un mapa entero</small>
          </button>
        )}
      </div>
      <label className="mf-check"><input type="checkbox" checked={oculta} onChange={(e) => setOculta(e.target.checked)} /> El objeto entra escondido (solo lo ves tú)</label>
    </div>
  );
}
