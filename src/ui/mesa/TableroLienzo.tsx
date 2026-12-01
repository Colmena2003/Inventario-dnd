// El lienzo del tablero dentro del hueco del mapa de EsqueletoMesa (B1). Solo envuelve tablero/Lienzo.ts, que se carga
// aparte (import diferido): PixiJS no engorda el paquete principal. Si el navegador no tiene WebGL, se queda el hueco
// con su aviso.

import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { LienzoTablero, MarcaAlinear, OyentesLienzo, PunteroVisto } from '../../tablero/Lienzo';
import type { VistaEscena } from '../../tablero/vista';
import { useLienzo } from '../lienzo';

/** Lo que la Mesa puede pedirle al lienzo desde sus botones y desde el canal efímero. */
export interface ControlTablero {
  encuadrar: () => void;
  /** Un ping en este punto del mapa, del color dado. */
  ping: (x: number, y: number, color: string) => void;
  /** Llevar la vista a este punto del mapa (y este zoom). */
  mirar: (x: number, y: number, zoom?: number) => void;
  /** «Alinear con el mapa» (M-1c): marcar una casilla arrastrando; `avisar` recibe el rectángulo en píxeles del mapa. */
  empezarAlinear: (avisar: (r: { x: number; y: number; ancho: number; alto: number } | null) => void) => void;
  /** Mueve el rectángulo o, con `tamano`, lo agranda o encoge. */
  moverAlineacion: (dx: number, dy: number, tamano?: boolean) => void;
  /** Dibuja las referencias ya añadidas y las casillas del rectángulo de ahora; `quitarActual` lo borra. */
  marcasAlinear: (marcas: MarcaAlinear[], n: { nx: number; ny: number } | null, quitarActual?: boolean) => void;
  acabarAlinear: () => void;
}

interface Props {
  vista: VistaEscena;
  /** La escena que se pinta (null: el tablero vacío). */
  escenaId?: string | null;
  esDm: boolean;
  cuadricula: boolean;
  /** Los punteros de los demás en esta escena. */
  punteros?: PunteroVisto[];
  oyentes?: OyentesLienzo;
  control?: MutableRefObject<ControlTablero | null>;
  /** Si no se pudo crear (sin WebGL, o falló la carga): la Mesa enseña su aviso. */
  onFallo?: (motivo: string) => void;
}

const resolucion = (escala: number) => Math.max(0.5, Math.min(4, escala * (window.devicePixelRatio || 1)));

export function TableroLienzo({ vista, escenaId, esDm, cuadricula, punteros, oyentes, control, onFallo }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [lienzo, setLienzo] = useState<LienzoTablero | null>(null);
  const { escala } = useLienzo();
  // Lo de la primera vez; los cambios llegan por los efectos de abajo
  const inicio = useRef({ esDm, cuadricula, escala, onFallo });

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
    lienzo.ponerEscena(vista).catch((e: unknown) => inicio.current.onFallo?.(e instanceof Error ? e.message : String(e)));
  }, [lienzo, vista]);

  useEffect(() => { lienzo?.ponerOpciones({ esDm, cuadricula }); }, [lienzo, esDm, cuadricula]);
  useEffect(() => { lienzo?.ponerOpciones({ resolucion: resolucion(escala) }); }, [lienzo, escala]);
  useEffect(() => { lienzo?.ponerOyentes(oyentes ?? {}); }, [lienzo, oyentes]);
  useEffect(() => { lienzo?.ponerPunteros(punteros ?? []); }, [lienzo, punteros]);

  useEffect(() => {
    if (!control) return;
    control.current = lienzo ? {
      encuadrar: () => lienzo.encuadrar(),
      ping: (x, y, color) => lienzo.ping(x, y, color),
      mirar: (x, y, zoom) => lienzo.mirar(x, y, zoom),
      empezarAlinear: (avisar) => lienzo.empezarAlinear(avisar),
      moverAlineacion: (dx, dy, tamano) => lienzo.moverAlineacion(dx, dy, tamano),
      marcasAlinear: (marcas, n, quitar) => lienzo.ponerMarcasAlinear(marcas, n, quitar),
      acabarAlinear: () => lienzo.acabarAlinear(),
    } : null;
    return () => { control.current = null; };
  }, [lienzo, control]);

  // data-escena: qué escena se está viendo (las pruebas de punta a punta lo miran; el lienzo en sí es un canvas)
  return <div ref={host} className="mesa-tv-lienzo" data-escena={escenaId ?? ""} data-casilla={vista.pxCasilla} />;
}
