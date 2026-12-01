// La cuadrícula de la escena en el engranaje del mapa, solo para el Máster (B1, M-1c; diseno/Tablero.dc.html §2):
// casilla, desplazamiento, grosor, opacidad y color, que se ven al momento y se guardan al dejar de tocarlos; «Alinear
// con el mapa» (§2b) y soltar un mapa sobre el tablero para crear una escena con él (§2c).

import { useEffect, useState, type DragEvent } from 'react';
import {
  alinearCon, COLORES_CUADRICULA, cuadriculaDe, PX_CASILLA_MAX, PX_CASILLA_MIN, type CambiosCuadricula, type ColorCuadricula, type Escena,
} from '../../domain/escenas';
import { motivoArchivo } from '../../domain/imagenes';
import { PIES_CASILLA, nuevoRecurso } from '../../domain/recursos';
import type { Documento } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';

const NOMBRES_COLOR: Record<ColorCuadricula, string> = { negro: 'Negro', laton: 'Latón', blanco: 'Blanco', rojo: 'Rojo' };
const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/** Los controles de la cuadrícula de la escena abierta. */
export function AjustesCuadricula({ escena, mapa, onCambiar, onAlinear }: {
  escena: Escena; mapa?: Documento; onCambiar: (c: CambiosCuadricula) => void; onAlinear: () => void;
}) {
  const g = cuadriculaDe(escena, mapa);
  const casillas = mapa?.recurso ? [mapa.recurso.ancho / g.px, mapa.recurso.alto / g.px].map((n) => Math.round(n * 2) / 2) : null;
  return (
    <div className="cua">
      <span className="mesa-eyebrow">Cuadrícula de esta escena</span>
      <label className="cua-fila">
        <span>Casilla</span>
        <input type="range" min={PX_CASILLA_MIN} max={Math.min(PX_CASILLA_MAX, 200)} step={1} value={g.px} onChange={(e) => onCambiar({ px: Number(e.target.value) })} />
        <output className="n">{Math.round(g.px)} px</output>
      </label>
      <label className="cua-fila">
        <span>Mover ↔</span>
        <input type="range" min={0} max={Math.round(g.px)} step={1} value={g.dx} onChange={(e) => onCambiar({ dx: Number(e.target.value) })} />
        <output className="n">{Math.round(g.dx)} px</output>
      </label>
      <label className="cua-fila">
        <span>Mover ↕</span>
        <input type="range" min={0} max={Math.round(g.px)} step={1} value={g.dy} onChange={(e) => onCambiar({ dy: Number(e.target.value) })} />
        <output className="n">{Math.round(g.dy)} px</output>
      </label>
      <div className="cua-fila">
        <span>Grosor</span>
        <span className="cua-opc" role="radiogroup" aria-label="Grosor de la cuadrícula">
          {([1, 2, 3] as const).map((n) => (
            <button key={n} type="button" role="radio" aria-checked={g.grosor === n} className={g.grosor === n ? 'on' : ''} onClick={() => onCambiar({ grosor: n })}>{n}</button>
          ))}
        </span>
      </div>
      <label className="cua-fila">
        <span>Opacidad</span>
        <input type="range" min={5} max={100} step={5} value={Math.round(g.opacidad * 100)} onChange={(e) => onCambiar({ opacidad: Number(e.target.value) / 100 })} />
        <output className="n">{Math.round(g.opacidad * 100)} %</output>
      </label>
      <div className="cua-fila">
        <span>Color</span>
        <span className="cua-colores" role="radiogroup" aria-label="Color de la cuadrícula">
          {(Object.keys(COLORES_CUADRICULA) as ColorCuadricula[]).map((c) => (
            <button key={c} type="button" role="radio" aria-checked={g.color === c} aria-label={NOMBRES_COLOR[c]} title={NOMBRES_COLOR[c]}
              className={g.color === c ? 'on' : ''} style={{ background: hex(COLORES_CUADRICULA[c]) }} onClick={() => onCambiar({ color: c })} />
          ))}
        </span>
      </div>
      <button type="button" className="btn sec peq cua-alinear" onClick={onAlinear}>Alinear con el mapa…</button>
      <p className="cua-nota">
        Una casilla = <b className="n">{PIES_CASILLA}</b> pies.
        {casillas && <> El mapa mide <b className="n">{casillas[0]} × {casillas[1]}</b> casillas (<b className="n">{casillas[0] * PIES_CASILLA} × {casillas[1] * PIES_CASILLA}</b> pies).</>}
      </p>
    </div>
  );
}

type Rect = { x: number; y: number; ancho: number; alto: number };

/** La barra de «Alinear con el mapa»: el Máster marca una casilla arrastrando, la afina con las flechas y la acepta. */
export function BarraAlinear({ rect, onMover, onUsar, onCancelar }: {
  rect: Rect | null; onMover: (dx: number, dy: number) => void; onUsar: (g: CambiosCuadricula) => void; onCancelar: () => void;
}) {
  const g = rect ? alinearCon(rect) : null;
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const paso = e.shiftKey ? 10 : 1;
      const d = ({ ArrowLeft: [-paso, 0], ArrowRight: [paso, 0], ArrowUp: [0, -paso], ArrowDown: [0, paso] } as Record<string, [number, number]>)[e.key];
      if (d) { e.preventDefault(); onMover(d[0], d[1]); }
      else if (e.key === 'Enter' && g) { e.preventDefault(); onUsar(g); }
      else if (e.key === 'Escape') { e.preventDefault(); onCancelar(); }
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [g, onMover, onUsar, onCancelar]);
  return (
    <div className="mesa-tv-cinta" role="status">
      {g ? <>Casilla de <b className="n">{Math.round(g.px ?? 0)}</b> px · flechas para afinarla</> : rect ? 'Esa casilla es demasiado pequeña o grande' : 'Arrastra un cuadrado sobre una casilla dibujada en el mapa'}
      <button type="button" className="btn sec peq" onClick={onCancelar}>Cancelar</button>
      <button type="button" className="btn pri peq" disabled={!g} onClick={() => g && onUsar(g)}>Usar esta casilla</button>
    </div>
  );
}

function medir(f: File): Promise<{ ancho: number; alto: number }> {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => { ok({ ancho: img.naturalWidth, alto: img.naturalHeight }); URL.revokeObjectURL(url); };
    img.onerror = () => { mal(new Error('No es una imagen')); URL.revokeObjectURL(url); };
    img.src = url;
  });
}

/**
 * Soltar un mapa sobre el tablero (solo el Máster): se guarda en Recursos como mapa (WebP y miniatura, como en
 * Recursos) y se devuelve su id para abrir «Escena nueva» con él.
 */
export function useSoltarMapa(esDm: boolean, alGuardar: (mapaId: string) => void) {
  const { prepararRecurso, guardarDocumento } = useCofre();
  const avisar = useAvisar();
  const [encima, setEncima] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const conImagen = (e: DragEvent) => [...e.dataTransfer.items].some((i) => i.kind === 'file' && i.type.startsWith('image/'));
  if (!esDm) return { encima: false, guardando: false, props: {} };
  return {
    encima, guardando,
    props: {
      onDragOver: (e: DragEvent) => { if (conImagen(e)) { e.preventDefault(); setEncima(true); } },
      onDragLeave: (e: DragEvent) => { if (e.currentTarget === e.target) setEncima(false); },
      onDrop: async (e: DragEvent) => {
        const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('image/'));
        setEncima(false);
        if (!f) return;
        e.preventDefault();
        const motivo = motivoArchivo(f.size, f.type);
        if (motivo) { avisar(`«${f.name}»: ${motivo}`); return; }
        setGuardando(true);
        try {
          const orig = await medir(f);
          const r = await prepararRecurso(f, true);
          const doc = nuevoRecurso(crypto.randomUUID(), f.name, r.url, orig, { ancho: r.ancho, alto: r.alto },
            { ...(r.miniatura ? { miniatura: r.miniatura } : {}), bytes: r.bytes });
          doc.recurso.tipo = 'mapa';
          if (!guardarDocumento(doc)) alGuardar(doc.id);
        } catch {
          avisar(`No se pudo leer «${f.name}»`);
        } finally {
          setGuardando(false);
        }
      },
    },
  };
}
