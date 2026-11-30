// El lienzo del tablero dentro del hueco del mapa de EsqueletoMesa (B1). Solo envuelve tablero/Lienzo.ts, que se carga
// aparte (import diferido): PixiJS no engorda el paquete principal. Si el navegador no tiene WebGL, se queda el hueco
// con su aviso.

import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import type { LienzoTablero } from '../../tablero/Lienzo';
import type { VistaEscena } from '../../tablero/vista';
import { useLienzo } from '../lienzo';

/** Lo que la Mesa puede pedirle al lienzo desde sus botones. */
export interface ControlTablero {
  encuadrar: () => void;
}

interface Props {
  vista: VistaEscena;
  esDm: boolean;
  cuadricula: boolean;
  control?: MutableRefObject<ControlTablero | null>;
  /** Si no se pudo crear (sin WebGL, o falló la carga): la Mesa enseña su aviso. */
  onFallo?: (motivo: string) => void;
}

const resolucion = (escala: number) => Math.max(0.5, Math.min(4, escala * (window.devicePixelRatio || 1)));

export function TableroLienzo({ vista, esDm, cuadricula, control, onFallo }: Props) {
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

  useEffect(() => {
    if (!control) return;
    control.current = lienzo ? { encuadrar: () => lienzo.encuadrar() } : null;
    return () => { control.current = null; };
  }, [lienzo, control]);

  return <div ref={host} className="mesa-tv-lienzo" />;
}
