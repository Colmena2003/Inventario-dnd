// El lienzo del tablero dentro del hueco del mapa de EsqueletoMesa (B1). Solo envuelve tablero/Lienzo.ts, que se carga
// aparte (import diferido): PixiJS no engorda el paquete principal. Si el navegador no tiene WebGL, se queda el hueco
// con su aviso.

import { useEffect, useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import type { DibujoVision, LienzoTablero, MarcaAlinear, OyentesLienzo, PiezaLienzo } from '../../tablero/Lienzo';
import type { Niebla } from '../../domain/niebla';
import type { FiguraMesa } from '../../domain/figuras';
import type { FormaPieza } from '../../domain/piezas';
import type { VistaEscena } from '../../tablero/vista';
import { useLienzo } from '../lienzo';
import { esFalloDeCarga } from '../versionNueva';

/** Lo que la Mesa puede pedirle al lienzo desde sus botones y desde el canal efímero. */
export interface ControlTablero {
  encuadrar: () => void;
  /** Un ping en este punto del mapa, del color dado. */
  ping: (x: number, y: number, color: string) => void;
  /** Llevar la vista a este punto del mapa (y este zoom; o, si se está más lejos que `zoomMinimo`, acercarse hasta ahí). */
  mirar: (x: number, y: number, zoom?: number, zoomMinimo?: number) => void;
  /** «Alinear con el mapa» (M-1c): marcar una casilla arrastrando; `avisar` recibe el rectángulo en píxeles del mapa. */
  empezarAlinear: (avisar: (r: { x: number; y: number; ancho: number; alto: number } | null) => void) => void;
  /** Mueve el rectángulo o, con `tamano`, lo agranda o encoge. */
  moverAlineacion: (dx: number, dy: number, tamano?: boolean) => void;
  /** Dibuja las referencias ya añadidas y las casillas del rectángulo de ahora; `quitarActual` lo borra. */
  marcasAlinear: (marcas: MarcaAlinear[], n: { nx: number; ny: number } | null, quitarActual?: boolean) => void;
  acabarAlinear: () => void;
  /** Un punto de la pantalla (clientX, clientY) en píxeles del mapa (soltar, arrastrar fichas). */
  aMundo: (clientX: number, clientY: number) => { x: number; y: number };
  /** El centro de lo que se ve ahora, en píxeles del mapa. */
  centro: () => { x: number; y: number };
  /** Botón de en medio (o Espacio + izquierdo, o el izquierdo con la mano) sobre algo encima del mapa: lo mueve. true si lo ha cogido. */
  arrastrar: (e: PointerEvent, mano?: boolean) => boolean;
  /** Volver a pedir la imagen del mapa que no cargó. */
  reintentarMapa: () => void;
  /** Un objeto del suelo mientras se arrastra, se estira o se gira, sin guardarlo todavía (PiezasMesa.tsx). */
  formaPieza: (id: string, f: FormaPieza) => void;
}

interface Props {
  vista: VistaEscena;
  /** La escena que se pinta (null: el tablero vacío). */
  escenaId?: string | null;
  esDm: boolean;
  cuadricula: boolean;
  oyentes?: OyentesLienzo;
  control?: MutableRefObject<ControlTablero | null>;
  /** Si no se pudo crear (sin WebGL, o falló la carga): la Mesa enseña su aviso. */
  onFallo?: (motivo: string) => void;
  /** Si la imagen del mapa que se ve no ha cargado (true) o ya está (false): el tablero sigue funcionando sin ella. */
  onSinMapa?: (falta: boolean) => void;
  /**
   * Lo que va en HTML encima del mapa y se mueve con él (las fichas, M-2): se pinta en píxeles del mapa y esta capa
   * sigue la cámara (`--z` es el zoom, para lo que debe medir lo mismo en pantalla a cualquier zoom).
   */
  capa?: ReactNode;
  /** La niebla de la escena (M-5) y si se ve opaca (un jugador, o el Máster mirando como jugador). */
  niebla?: Niebla | null;
  nieblaOpaca?: boolean;
  /** La visión y la luz (M-7): el campo de quien mira; null o sin ella, se ve todo el mapa. */
  vision?: DibujoVision | null;
  /** Las figuras de color de la escena (B7, figuras.ts). */
  figuras?: readonly FiguraMesa[];
  /** Los objetos del mapa que van en el suelo (domain/piezas.ts); los de encima de las fichas van en `capa`. */
  piezas?: readonly PiezaLienzo[];
}

const SIN_PIEZAS: readonly PiezaLienzo[] = [];

const resolucion = (escala: number) => Math.max(0.5, Math.min(4, escala * (window.devicePixelRatio || 1)));

/**
 * Por qué no se ve el tablero. Si lo que falló fue bajarlo (un corte al abrirlo), se dice eso y se vuelve a probar al
 * recuperar la conexión; antes echaba la culpa al navegador y había que recargar.
 */
export function useFalloLienzo() {
  const [fallo, setFallo] = useState<string | null>(null);
  const sinBajar = !!fallo && esFalloDeCarga(fallo);
  useEffect(() => {
    if (!sinBajar) return;
    const volver = () => setFallo(null);
    window.addEventListener('online', volver);
    return () => window.removeEventListener('online', volver);
  }, [sinBajar]);
  return { fallo, setFallo, sinBajar };
}

export function TableroLienzo({ vista, escenaId, esDm, cuadricula, oyentes, control, onFallo, onSinMapa, capa, niebla, nieblaOpaca = false, vision = null, figuras, piezas = SIN_PIEZAS }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const capaRef = useRef<HTMLDivElement>(null);
  const [lienzo, setLienzo] = useState<LienzoTablero | null>(null);
  const { escala } = useLienzo();
  // Lo de la primera vez; los cambios llegan por los efectos de abajo
  const inicio = useRef({ esDm, cuadricula, escala, onFallo });
  const sinMapa = useRef(onSinMapa);
  sinMapa.current = onSinMapa;

  useEffect(() => {
    let vivo = true;
    let creado: LienzoTablero | null = null;
    const el = host.current;
    if (!el) return;
    const { esDm: dm, cuadricula: cu, escala: es, onFallo: fallo } = inicio.current;
    import('../../tablero/Lienzo')
      .then(({ LienzoTablero: L }) => L.crear(el, { resolucion: resolucion(es), esDm: dm, cuadricula: cu }))
      .then((l) => {
        if (!vivo) { l.destruir(); return; }
        creado = l;
        setLienzo(l);
        if (import.meta.env.DEV) (window as unknown as { __tablero?: LienzoTablero }).__tablero = l;
      })
      .catch((e: unknown) => { if (vivo) fallo?.(e instanceof Error ? e.message : String(e)); });
    return () => {
      vivo = false;
      creado?.destruir();
      setLienzo(null);
    };
  }, []);

  useEffect(() => {
    if (!lienzo) return;
    const avisar = () => sinMapa.current?.(lienzo.mapaFallido);
    void lienzo.ponerEscena(vista).then(avisar, (e: unknown) => inicio.current.onFallo?.(e instanceof Error ? e.message : String(e)));
    avisar();
    const volver = () => void lienzo.reintentarMapa().then(avisar);
    window.addEventListener('online', volver);
    return () => window.removeEventListener('online', volver);
  }, [lienzo, vista]);

  useEffect(() => { lienzo?.ponerOpciones({ esDm, cuadricula }); }, [lienzo, esDm, cuadricula]);
  useEffect(() => { lienzo?.ponerNiebla(niebla, nieblaOpaca); }, [lienzo, niebla, nieblaOpaca]);
  useEffect(() => { lienzo?.ponerVision(vision); }, [lienzo, vision]);
  useEffect(() => { lienzo?.ponerFiguras(figuras); }, [lienzo, figuras]);
  useEffect(() => { lienzo?.ponerPiezas(piezas); }, [lienzo, piezas]);
  useEffect(() => { lienzo?.ponerOpciones({ resolucion: resolucion(escala) }); }, [lienzo, escala]);
  useEffect(() => { lienzo?.ponerOyentes(oyentes ?? {}); }, [lienzo, oyentes]);

  useEffect(() => {
    if (!control) return;
    control.current = lienzo ? {
      encuadrar: () => lienzo.encuadrar(),
      ping: (x, y, color) => lienzo.ping(x, y, color),
      mirar: (x, y, zoom, zoomMinimo) => lienzo.mirar(x, y, zoom, zoomMinimo),
      empezarAlinear: (avisar) => lienzo.empezarAlinear(avisar),
      moverAlineacion: (dx, dy, tamano) => lienzo.moverAlineacion(dx, dy, tamano),
      marcasAlinear: (marcas, n, quitar) => lienzo.ponerMarcasAlinear(marcas, n, quitar),
      acabarAlinear: () => lienzo.acabarAlinear(),
      aMundo: (cx, cy) => lienzo.aMundoCliente(cx, cy),
      centro: () => {
        const r = host.current?.getBoundingClientRect();
        return r ? lienzo.aMundoCliente(r.left + r.width / 2, r.top + r.height / 2) : { x: 0, y: 0 };
      },
      arrastrar: (e, mano) => lienzo.arrastrarDesde(e, mano),
      formaPieza: (id, f) => lienzo.formaPieza(id, f),
      reintentarMapa: () => void lienzo.reintentarMapa().then(() => sinMapa.current?.(lienzo.mapaFallido)),
    } : null;
    return () => { control.current = null; };
  }, [lienzo, control]);

  // La capa de HTML sigue la cámara sin pasar por React (se mueve a cada fotograma al arrastrar el mapa)
  useEffect(() => {
    const el = capaRef.current;
    if (!lienzo || !el) return;
    return lienzo.observarCamara((c) => {
      el.style.transform = `translate(${c.x}px, ${c.y}px) scale(${c.zoom})`;
      el.style.setProperty('--z', String(c.zoom));
    });
  }, [lienzo]);
  // La rueda encima de una ficha hace zoom como sobre el mapa
  useEffect(() => {
    const el = capaRef.current;
    if (!lienzo || !el) return;
    const f = (e: WheelEvent) => lienzo.ruedaDesde(e);
    el.addEventListener('wheel', f, { passive: false });
    return () => el.removeEventListener('wheel', f);
  }, [lienzo]);

  // data-escena: qué escena se está viendo (las pruebas de punta a punta lo miran; el lienzo en sí es un canvas)
  return (
    <>
      <div ref={host} className="mesa-tv-lienzo" data-escena={escenaId ?? ""} data-casilla={vista.pxCasilla} />
      <div className="mesa-tv-capa-marco">
        <div ref={capaRef} className="mesa-tv-capa" style={{ visibility: lienzo ? 'visible' : 'hidden' }}>{capa}</div>
      </div>
    </>
  );
}
