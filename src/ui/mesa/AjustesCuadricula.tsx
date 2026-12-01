// «Cuadrícula de la escena» (B1, M-1c; diseno/Tablero.dc.html §2): el panel de preparación de cada escena, solo para el
// Máster. Se abre con el engranaje de cada escena en el cajón de escenas, junto a sus «⋯» (el engranaje de arriba a la
// derecha queda para lo que se usa jugando). Reúne:
//   · las casillas: tamaño, desplazamiento y «Alinear con el mapa» con varias referencias (domain/alineacion.ts);
//   · el lienzo: ancho y alto en casillas enteras (las casillas no se deforman), o lo que mida el mapa;
//   · el aspecto: grosor, opacidad, color de la cuadrícula y color de fondo del tablero, cualquiera en RGB.
// Lo que se toca se ve al momento y se guarda medio segundo después (usoTablero.ts). Y soltar un mapa sobre el tablero
// para crear una escena con él (§2c).

import { useEffect, useState, type DragEvent } from 'react';
import { calibrar, casillasQueAbarca, motivoReferencia, normalizar, ZONAS, type Calibracion, type Referencia, type Zona } from '../../domain/alineacion';
import {
  CASILLAS_MAX, CASILLAS_MIN, COLORES_CUADRICULA, colorHex, cuadriculaDe, FONDO_DEFECTO, hexARgb, normalizarHex, PX_CASILLA_MAX, PX_CASILLA_MIN, rgbAHex,
  tableroDe, type CambiosCuadricula, type ColorCuadricula, type Escena,
} from '../../domain/escenas';
import { motivoArchivo } from '../../domain/imagenes';
import { PIES_CASILLA, nuevoRecurso } from '../../domain/recursos';
import type { Documento } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';

const NOMBRES_COLOR: Record<ColorCuadricula, string> = { negro: 'Negro', laton: 'Latón', blanco: 'Blanco', rojo: 'Rojo' };
/** Los colores de siempre, como atajos del selector. */
const PRESETS_REJILLA = (Object.keys(COLORES_CUADRICULA) as ColorCuadricula[]).map((c) => ({ nombre: NOMBRES_COLOR[c], hex: colorHex(c) }));
const PRESETS_FONDO = [
  { nombre: 'Paño de la Mesa', hex: FONDO_DEFECTO }, { nombre: 'Negro', hex: '#000000' }, { nombre: 'Pergamino', hex: '#d9c8a0' },
  { nombre: 'Piedra', hex: '#4a4a48' }, { nombre: 'Bosque', hex: '#2f3d24' },
];
const num = (v: number) => (Math.round(v * 100) / 100).toLocaleString('es');

type Rect = { x: number; y: number; ancho: number; alto: number };

/** Lo que dura una alineación en marcha: el rectángulo de ahora, cuántas casillas abarca y las referencias añadidas. */
export interface Alineando { rect: Rect | null; n: { nx: number; ny: number } | null; refs: Referencia[] }

/** El panel «Cuadrícula de la escena» de la escena abierta. */
export function PanelEscena({ escena, mapa, alineando, onCambiar, onCerrar, onAlinear }: {
  escena: Escena; mapa?: Documento; alineando: boolean;
  onCambiar: (c: CambiosCuadricula) => void; onCerrar: () => void; onAlinear: () => void;
}) {
  const g = cuadriculaDe(escena, mapa);
  const t = tableroDe(escena, mapa);
  const r = mapa?.recurso;
  return (
    <section className="cua-panel" aria-labelledby="cua-t">
      <header className="cua-cab">
        <div>
          <span className="mesa-eyebrow">Cuadrícula de la escena</span>
          <h2 id="cua-t" title={escena.nombre}>{escena.nombre}</h2>
        </div>
        <button type="button" className="cua-cerrar" aria-label="Cerrar la cuadrícula de la escena" onClick={onCerrar}>✕</button>
      </header>
      <div className="cua-cuerpo">
        <fieldset className="cua">
          <legend className="mesa-eyebrow">Casillas</legend>
          <FilaNumero etiqueta="Tamaño" valor={g.px} min={PX_CASILLA_MIN} max={PX_CASILLA_MAX} maxDeslizador={200} paso={1} decimales unidad="px"
            onCambiar={(px) => onCambiar({ px })} />
          <FilaNumero etiqueta="Mover ↔" valor={g.dx} min={0} max={Math.max(1, Math.floor(g.px))} paso={1} decimales unidad="px" onCambiar={(dx) => onCambiar({ dx })} />
          <FilaNumero etiqueta="Mover ↕" valor={g.dy} min={0} max={Math.max(1, Math.floor(g.px))} paso={1} decimales unidad="px" onCambiar={(dy) => onCambiar({ dy })} />
          <button type="button" className="btn sec peq cua-alinear" disabled={alineando} onClick={onAlinear}>
            {alineando ? 'Alineando con el mapa…' : 'Alinear con el mapa…'}
          </button>
          <p className="cua-nota">Una casilla = <b className="n">{PIES_CASILLA}</b> pies.</p>
        </fieldset>

        <fieldset className="cua">
          <legend className="mesa-eyebrow">Lienzo</legend>
          <FilaNumero etiqueta="Ancho" valor={t.casillas.ancho} min={CASILLAS_MIN} max={CASILLAS_MAX} paso={1} unidad="casillas" entero
            onCambiar={(ancho) => onCambiar({ ancho: Math.round(ancho), ...(escena.cuadricula?.alto == null ? { alto: Math.ceil(t.casillas.alto) } : {}) })} />
          <FilaNumero etiqueta="Alto" valor={t.casillas.alto} min={CASILLAS_MIN} max={CASILLAS_MAX} paso={1} unidad="casillas" entero
            onCambiar={(alto) => onCambiar({ alto: Math.round(alto), ...(escena.cuadricula?.ancho == null ? { ancho: Math.ceil(t.casillas.ancho) } : {}) })} />
          <p className="cua-nota">
            Ahora: <b className="n">{num(t.casillas.ancho)} × {num(t.casillas.alto)}</b> casillas ·{' '}
            <b className="n">{num(t.casillas.ancho * PIES_CASILLA)} × {num(t.casillas.alto * PIES_CASILLA)}</b> pies ·{' '}
            <b className="n">{Math.round(t.ancho)} × {Math.round(t.alto)}</b> px.
            {' '}{t.aMano ? 'Tamaño elegido a mano.' : r ? 'Mide lo mismo que el mapa.' : 'El tamaño de siempre.'}
          </p>
          {r && <p className="cua-nota">El mapa mide <b className="n">{r.ancho} × {r.alto}</b> px y va arriba a la izquierda, sin estirarse.</p>}
          {t.mapaCortado && <p className="cua-aviso" role="status">El lienzo es más pequeño que el mapa: el mapa se corta por la derecha o por abajo.</p>}
          {t.aMano && (
            <button type="button" className="btn sec peq cua-alinear" onClick={() => onCambiar({ ancho: null, alto: null })}>
              {r ? 'Ajustar el lienzo al mapa' : 'Volver al tamaño de siempre'}
            </button>
          )}
        </fieldset>

        <fieldset className="cua">
          <legend className="mesa-eyebrow">Aspecto</legend>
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
          <SelectorColor etiqueta="Cuadrícula" valor={colorHex(g.color)} presets={PRESETS_REJILLA} onCambiar={(color) => onCambiar({ color })} />
          <SelectorColor etiqueta="Fondo" valor={t.fondo} presets={PRESETS_FONDO} onCambiar={(fondo) => onCambiar({ fondo })}
            onQuitar={escena.cuadricula?.fondo ? () => onCambiar({ fondo: null }) : undefined} />
          <p className="cua-nota">El fondo es lo que queda fuera del mapa y a su alrededor; no cambia el mapa ni la cuadrícula.</p>
        </fieldset>
      </div>
    </section>
  );
}

/** Un número con su deslizador y su casilla para escribirlo a mano. */
function FilaNumero({ etiqueta, valor, min, max, maxDeslizador, paso, unidad, decimales, entero, onCambiar }: {
  etiqueta: string; valor: number; min: number; max: number; maxDeslizador?: number; paso: number; unidad: string;
  decimales?: boolean; entero?: boolean; onCambiar: (v: number) => void;
}) {
  const [texto, setTexto] = useState(num(valor));
  const [escribiendo, setEscribiendo] = useState(false);
  useEffect(() => { if (!escribiendo) setTexto(num(valor)); }, [valor, escribiendo]);
  const aceptar = () => {
    setEscribiendo(false);
    const v = Number(texto.replace(',', '.'));
    if (Number.isFinite(v) && v >= min && v <= max) onCambiar(entero ? Math.round(v) : decimales ? Math.round(v * 100) / 100 : v);
    else setTexto(num(valor));
  };
  const tope = Math.min(max, maxDeslizador ?? max);
  return (
    <div className="cua-fila">
      <span>{etiqueta}</span>
      <input type="range" aria-label={etiqueta} min={min} max={Math.max(tope, Math.ceil(valor))} step={paso} value={valor} onChange={(e) => onCambiar(Number(e.target.value))} />
      <span className="cua-num">
        <input type="text" inputMode="decimal" aria-label={`${etiqueta} en ${unidad}`} value={texto}
          onFocus={() => setEscribiendo(true)} onChange={(e) => setTexto(e.target.value)} onBlur={aceptar}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') { setTexto(num(valor)); setEscribiendo(false); } }} />
        <small>{unidad}</small>
      </span>
    </div>
  );
}

/** Cualquier color: los de siempre como atajos, la rueda del navegador y los tres valores R, G, B (o «#rrggbb»). */
function SelectorColor({ etiqueta, valor, presets, onCambiar, onQuitar }: {
  etiqueta: string; valor: string; presets: { nombre: string; hex: string }[]; onCambiar: (hex: string) => void; onQuitar?: () => void;
}) {
  const rgb = hexARgb(valor);
  const [hex, setHex] = useState(valor);
  useEffect(() => setHex(valor), [valor]);
  const canal = (i: number, v: string) => {
    const n = [...rgb];
    n[i] = Math.max(0, Math.min(255, Math.round(Number(v)) || 0));
    onCambiar(rgbAHex(n[0], n[1], n[2]));
  };
  return (
    <div className="cua-color">
      <div className="cua-fila">
        <span>{etiqueta}</span>
        <span className="cua-muestra" style={{ background: valor }} aria-hidden="true" />
        <input type="color" aria-label={`Elegir el color: ${etiqueta.toLowerCase()}`} value={valor} onChange={(e) => onCambiar(e.target.value)} />
        <span className="cua-colores" role="radiogroup" aria-label={`Colores rápidos: ${etiqueta.toLowerCase()}`}>
          {presets.map((p) => (
            <button key={p.hex} type="button" role="radio" aria-checked={valor === p.hex} aria-label={p.nombre} title={p.nombre}
              className={valor === p.hex ? 'on' : ''} style={{ background: p.hex }} onClick={() => onCambiar(p.hex)} />
          ))}
        </span>
      </div>
      <div className="cua-rgb">
        {(['R', 'G', 'B'] as const).map((c, i) => (
          <label key={c}><span>{c}</span>
            <input type="number" min={0} max={255} value={rgb[i]} aria-label={`${etiqueta}: ${c === 'R' ? 'rojo' : c === 'G' ? 'verde' : 'azul'} (0 a 255)`}
              onChange={(e) => canal(i, e.target.value)} />
          </label>
        ))}
        <label className="hex"><span>#</span>
          <input type="text" value={hex.replace('#', '')} maxLength={7} aria-label={`${etiqueta}: código del color`}
            onChange={(e) => { setHex(e.target.value); const h = normalizarHex(e.target.value); if (h && e.target.value.replace('#', '').length === 6) onCambiar(h); }}
            onBlur={() => setHex(valor)} />
        </label>
        {onQuitar && <button type="button" className="cua-quitar" onClick={onQuitar} title="Volver al fondo de siempre">Quitar</button>}
      </div>
    </div>
  );
}

/**
 * «Alinear con el mapa» con varias referencias: el Máster marca un rectángulo de línea a línea que abarque varias
 * casillas, dice cuántas son y lo añade; repite en el centro y las esquinas. Se ve al momento la cuadrícula que sale.
 */
export function PanelAlinear({ al, mapa, onCasillas, onAnadir, onQuitar, onIr, onUsar, onCancelar, onMover, onProbar }: {
  al: Alineando; mapa: { ancho: number; alto: number };
  onCasillas: (n: { nx: number; ny: number }) => void; onAnadir: () => void; onQuitar: (i: number) => void;
  onIr: (z: Zona) => void; onUsar: (c: Calibracion) => void; onCancelar: () => void;
  onMover: (dx: number, dy: number, tamano: boolean) => void;
  /** La cuadrícula que sale, para verla sobre el mapa sin guardarla (null: la de antes). */
  onProbar: (c: Calibracion['cuadricula'] | null) => void;
}) {
  const actual: Referencia | null = al.rect && al.n ? { ...normalizar(al.rect), ...al.n } : null;
  const motivo = actual ? motivoReferencia(actual) : null;
  const todas = [...al.refs, ...(actual && !motivo ? [actual] : [])];
  const calib = calibrar(todas, mapa);
  const clave = calib ? `${calib.cuadricula.px}|${calib.cuadricula.dx}|${calib.cuadricula.dy}` : '';
  useEffect(() => { onProbar(calib ? calib.cuadricula : null); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [clave]);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea')) return;
      const paso = e.shiftKey ? 10 : 1;
      const d = ({ ArrowLeft: [-paso, 0], ArrowRight: [paso, 0], ArrowUp: [0, -paso], ArrowDown: [0, paso] } as Record<string, [number, number]>)[e.key];
      if (d) { e.preventDefault(); onMover(d[0], d[1], e.altKey || e.ctrlKey); }
      else if (e.key === 'Enter' && actual && !motivo) { e.preventDefault(); onAnadir(); }
      else if (e.key === 'Escape') { e.preventDefault(); onCancelar(); }
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [actual, motivo, onAnadir, onCancelar, onMover]);
  return (
    <section className="cua-alin" aria-label="Alinear con el mapa">
      <span className="mesa-eyebrow">Alinear con el mapa</span>
      <ol className="cua-pasos">
        <li>Arrastra sobre el mapa un rectángulo <b>de línea a línea</b> que abarque <b>varias casillas</b> enteras (cuantas más, mejor).</li>
        <li>Di cuántas casillas abarca: verás sus casillas dibujadas dentro para comprobarlo.</li>
        <li>Añádelo y repite en el <b>centro</b> y en las <b>cuatro esquinas</b>.</li>
      </ol>
      <p className="cua-nota">Flechas: mover el rectángulo · Alt + flechas: cambiar su tamaño · Mayús: de 10 en 10 · Intro: añadirlo.</p>
      {al.rect ? (
        <div className="cua-ref-actual">
          <span>Abarca</span>
          <input type="number" min={1} max={200} aria-label="Casillas de ancho" value={al.n?.nx ?? 1} onChange={(e) => onCasillas({ nx: Math.max(1, Math.round(Number(e.target.value)) || 1), ny: al.n?.ny ?? 1 })} />
          <span>×</span>
          <input type="number" min={1} max={200} aria-label="Casillas de alto" value={al.n?.ny ?? 1} onChange={(e) => onCasillas({ nx: al.n?.nx ?? 1, ny: Math.max(1, Math.round(Number(e.target.value)) || 1) })} />
          <span>casillas</span>
          <button type="button" className="btn pri peq" disabled={!!motivo} onClick={onAnadir}>Añadir referencia</button>
          {motivo && <p className="cua-aviso">{motivo}</p>}
        </div>
      ) : <p className="cua-nota"><i>Marca un rectángulo sobre el mapa.</i></p>}
      {al.refs.length > 0 && (
        <ul className="cua-refs">
          {al.refs.map((r, i) => (
            <li key={i}>
              <span>Referencia {i + 1}: <b className="n">{r.nx} × {r.ny}</b> casillas</span>
              <button type="button" onClick={() => onQuitar(i)} aria-label={`Quitar la referencia ${i + 1}`}>Quitar</button>
            </li>
          ))}
        </ul>
      )}
      <div className="cua-zonas" role="group" aria-label="Zonas comprobadas: pulsa una para ir a mirarla">
        {ZONAS.map((z) => (
          <button key={z.id} type="button" className={`z-${z.id} ${calib?.zonas[z.id] ? 'ok' : ''}`} onClick={() => onIr(z.id)}
            title={`${z.nombre}: ${calib?.zonas[z.id] ? 'comprobada' : 'sin comprobar'} · ir a mirarla`}>
            {calib?.zonas[z.id] ? '✓' : '·'}
          </button>
        ))}
      </div>
      {calib && (
        <div className={`cua-resultado ${calib.buena ? 'buena' : ''}`} role="status">
          <p>
            Casilla de <b className="n">{num(calib.cuadricula.px)}</b> px · movida <b className="n">{num(calib.cuadricula.dx)}</b> y{' '}
            <b className="n">{num(calib.cuadricula.dy)}</b> px · la línea que más se aparta, <b className="n">{num(calib.desvioMax)}</b> px.
          </p>
          {calib.buena ? <p>Casa en el centro y en las cuatro esquinas.</p> : calib.avisos.map((a) => <p key={a} className="cua-aviso">{a}</p>)}
        </div>
      )}
      <div className="cua-acciones">
        <button type="button" className="btn sec peq" onClick={onCancelar}>Cancelar</button>
        <button type="button" className="btn pri peq" disabled={!calib} onClick={() => calib && onUsar(calib)}>
          {calib && !calib.buena ? 'Usarla de todos modos' : 'Usar esta alineación'}
        </button>
      </div>
    </section>
  );
}

/** Lo que propone el panel para el rectángulo recién marcado: las casillas que abarca con la casilla de ahora. */
export const casillasDe = (r: Rect, px: number) => casillasQueAbarca(r, px);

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
