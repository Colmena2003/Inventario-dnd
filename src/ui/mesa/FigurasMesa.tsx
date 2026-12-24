// Las figuras de color del Máster (B7; el dominio, domain/figuras.ts): rectángulo, polígono, círculo o pincel con un
// color de relleno y una opacidad, para teñir el mapa como un filtro (agua, lava, una zona de magia) o taparlo. El dibujo
// es el de la niebla (NieblaMesa.tsx, useDibujoForma); la paleta va junto a su botón en la columna del mapa y lista las
// figuras de la escena para cambiarles el color, la opacidad o el borde, o borrarlas. Las pinta el lienzo (capa «dibujo»,
// debajo de las fichas y de la niebla).

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { COLORES_FIGURA, FIGURA_INICIAL, NOMBRE_FORMA, opacidadLimpia, type FiguraMesa } from '../../domain/figuras';
import { escenasDe } from '../../domain/escenas';
import { PINCEL_MAX, PINCEL_MIN, type TrazoNiebla } from '../../domain/niebla';
import { nuevoId } from '../../domain/reglas';
import { useCofre } from '../../store/cofre';
import { cuartos, useDibujoForma, type FormaPincel } from './NieblaMesa';
import type { Rejilla } from './Trazos';
import { preguntar } from '../preguntar';

/** Lo elegido en la paleta de figuras: se queda mientras dure la sesión. */
export interface OpcionesFigura { forma: FormaPincel; r: number; color: string; opacidad: number; borde: boolean }
let opciones: OpcionesFigura = { forma: 'rect', r: 1.5, ...FIGURA_INICIAL };
const oyentes = new Set<() => void>();
export function cambiarFigura(c: Partial<OpcionesFigura>) {
  opciones = { ...opciones, ...c };
  if (c.r !== undefined) opciones.r = Math.max(PINCEL_MIN, Math.min(PINCEL_MAX, Math.round(c.r * 4) / 4));
  if (c.opacidad !== undefined) opciones.opacidad = opacidadLimpia(c.opacidad);
  for (const f of oyentes) f();
}
const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };
export const useOpcionesFigura = () => useSyncExternalStore(suscribir, () => opciones);

/** Dibujar figuras sobre el mapa: cada forma que se suelta es una figura nueva con el color y la opacidad elegidos. */
export function useDibujoFiguras({ escenaId, g, aCasilla, activa }: {
  escenaId: string | undefined; g: Rejilla; aCasilla: (e: { clientX: number; clientY: number }) => { x: number; y: number } | null; activa: boolean;
}) {
  const { hacerMesa } = useCofre();
  const o = useOpcionesFigura();
  const alTerminar = useCallback((t: TrazoNiebla) => {
    if (!escenaId) return;
    const { quita: _q, ...forma } = t;
    const figura = { ...forma, id: nuevoId('fig'), color: o.color, opacidad: o.opacidad, ...(o.borde ? { borde: true as const } : {}) } as FiguraMesa;
    hacerMesa({ tipo: 'figura-poner', escenaId, figura });
  }, [escenaId, hacerMesa, o.color, o.opacidad, o.borde]);
  return useDibujoForma({
    escenaId, g, aCasilla, activa, o: { quita: false, forma: o.forma, r: o.r }, alTerminar,
    cambiarR: (r) => cambiarFigura({ r }), color: { color: o.color, opacidad: o.opacidad },
  });
}

const ICONOS: Record<FormaPincel, JSX.Element> = {
  rect: <rect x="4" y="6" width="16" height="12" />,
  poligono: <path d="M4 18l3-12 9 2 4 8-8 4z" />,
  circulo: <circle cx="12" cy="12" r="8" />,
  pincel: <path d="M4 20c3 0 4-2 4-4l9-11 2 2-11 9c-2 0-4 1-4 4z" />,
};
const NOMBRES: Record<FormaPincel, string> = { rect: 'Rectángulo', poligono: 'Polígono', circulo: 'Círculo', pincel: 'Pincel' };
const AYUDA: Record<FormaPincel, string> = {
  rect: 'Arrastra. Con Ctrl, pegado a la cuadrícula.',
  poligono: 'Un clic por esquina; doble clic, Intro o la primera esquina lo cierran.',
  circulo: 'Arrastra del centro al borde.',
  pincel: 'Arrastra. [ y ] cambian el tamaño.',
};

const pct = (n: number) => `${Math.round(n * 100)} %`;

/**
 * Un selector de color que solo avisa al cerrarlo (el «change» del navegador, no cada color por el que pasa): así una
 * figura ya dibujada no manda una acción a toda la mesa por cada tono.
 */
export function ColorAlCerrar({ valor, onCambio, etiqueta }: { valor: string; onCambio: (c: string) => void; etiqueta: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const cambio = useRef(onCambio);
  cambio.current = onCambio;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const f = () => cambio.current(el.value);
    el.addEventListener('change', f);
    return () => el.removeEventListener('change', f);
  }, []);
  useEffect(() => { if (ref.current && ref.current.value !== valor) ref.current.value = valor; }, [valor]);
  return <input ref={ref} type="color" defaultValue={valor} aria-label={etiqueta} />;
}

/** Un deslizador de opacidad (en %) que se mueve en local y avisa al soltarlo. */
function OpacidadAlSoltar({ valor, onCambio, etiqueta }: { valor: number; onCambio: (n: number) => void; etiqueta: string }) {
  const [v, setV] = useState(Math.round(valor * 100));
  useEffect(() => { setV(Math.round(valor * 100)); }, [valor]);
  const fin = () => { if (v !== Math.round(valor * 100)) onCambio(v / 100); };
  return (
    <input type="range" min={5} max={100} step={5} value={v} title={`${v} %`} aria-label={etiqueta}
      onChange={(e) => setV(Number(e.target.value))} onPointerUp={fin} onKeyUp={fin} onBlur={fin} />
  );
}

/** Los colores a mano y el selector de cualquier otro. */
function Colores({ valor, onCambio, nombre }: { valor: string; onCambio: (c: string) => void; nombre: string }) {
  return (
    <div className="mn-fila fg-colores" role="radiogroup" aria-label={nombre}>
      {COLORES_FIGURA.map((c) => (
        <button key={c} type="button" role="radio" aria-checked={valor === c} aria-label={c} title={c}
          className={`fg-color ${valor === c ? 'on' : ''}`} style={{ background: c }} onClick={() => onCambio(c)} />
      ))}
      <label className="fg-color otro" title="Otro color">
        <input type="color" value={valor} aria-label={`${nombre}: otro`} onChange={(e) => onCambio(e.target.value)} />
      </label>
    </div>
  );
}

/** La paleta de las figuras, junto a su botón: lo que se va a dibujar y las figuras que ya hay. */
export function PaletaFiguras({ escenaId }: { escenaId: string }) {
  const { estado, hacerMesa } = useCofre();
  const o = useOpcionesFigura();
  const figuras = escenasDe(estado).find((x) => x.id === escenaId)?.figuras ?? [];
  const editar = (f: FiguraMesa, cambios: { color?: string; opacidad?: number; borde?: boolean }) =>
    hacerMesa({ tipo: 'figura-editar', escenaId, figuraId: f.id, cambios });
  const borrarTodas = async () => {
    if (!(await preguntar({ titulo: '¿Borrar todas las figuras?', texto: 'Las de esta escena. Con Ctrl+Z se recuperan.', confirmar: 'Borrar las figuras' }))) return;
    hacerMesa({ tipo: 'figura-quitar', escenaId });
  };
  return (
    <div className="mn-paleta fg-paleta" role="group" aria-label="Figuras">
      <div className="mn-t">Figuras de color</div>
      <div className="mn-fila" role="radiogroup" aria-label="Forma">
        {(Object.keys(ICONOS) as FormaPincel[]).map((f) => (
          <button key={f} type="button" role="radio" aria-checked={o.forma === f} aria-label={NOMBRES[f]} title={NOMBRES[f]}
            className={`mn-o ${o.forma === f ? 'on' : ''}`} onClick={() => cambiarFigura({ forma: f })}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{ICONOS[f]}</svg>
          </button>
        ))}
      </div>
      {o.forma === 'pincel' && (
        <label className="mn-rango">Pincel
          <input type="range" min={PINCEL_MIN} max={PINCEL_MAX} step={0.25} value={o.r} onChange={(e) => cambiarFigura({ r: Number(e.target.value) })} />
          <span className="mn-num">{cuartos(o.r)}</span> {o.r === 1 ? 'casilla' : 'casillas'}
        </label>
      )}
      <Colores valor={o.color} nombre="Color de relleno" onCambio={(color) => cambiarFigura({ color })} />
      <label className="mn-rango">Opacidad
        <input type="range" min={5} max={100} step={5} value={Math.round(o.opacidad * 100)} onChange={(e) => cambiarFigura({ opacidad: Number(e.target.value) / 100 })} />
        <span className="mn-num">{pct(o.opacidad)}</span>
      </label>
      <label className="fg-check"><input type="checkbox" checked={o.borde} onChange={(e) => cambiarFigura({ borde: e.target.checked })} /> Con borde</label>
      <p className="mn-ayuda">{AYUDA[o.forma]} Opacidad baja: tiñe como un filtro; alta: tapa.</p>
      {figuras.length > 0 && (
        <>
          <hr />
          <ul className="fg-lista" aria-label="Figuras de la escena">
            {[...figuras].reverse().map((f, i) => (
              <li key={f.id}>
                <span className="fg-muestra" style={{ background: f.color, opacity: Math.max(0.25, f.opacidad) }} aria-hidden="true" />
                <span className="fg-nombre">{NOMBRE_FORMA[f.f]} {figuras.length - i}</span>
                <ColorAlCerrar valor={f.color} etiqueta={`Color de ${NOMBRE_FORMA[f.f]} ${figuras.length - i}`} onCambio={(color) => editar(f, { color })} />
                <OpacidadAlSoltar valor={f.opacidad} etiqueta={`Opacidad de ${NOMBRE_FORMA[f.f]} ${figuras.length - i}`} onCambio={(opacidad) => editar(f, { opacidad })} />
                <button type="button" className={`mn-o fg-borde ${f.borde ? 'on' : ''}`} aria-pressed={!!f.borde} title="Borde" aria-label={`Borde de ${NOMBRE_FORMA[f.f]} ${figuras.length - i}`}
                  onClick={() => editar(f, { borde: !f.borde })}>▢</button>
                <button type="button" className="mn-o fg-quitar" title="Borrar" aria-label={`Borrar ${NOMBRE_FORMA[f.f]} ${figuras.length - i}`}
                  onClick={() => hacerMesa({ tipo: 'figura-quitar', escenaId, figuraIds: [f.id] })}>✕</button>
              </li>
            ))}
          </ul>
          <div className="mn-fila"><button type="button" className="mn-o" onClick={borrarTodas}>Borrar todas</button></div>
        </>
      )}
    </div>
  );
}
