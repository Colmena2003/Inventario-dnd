// Los espacios de conjuro de un nivel, en una casilla compacta: el numeral arriba y cada espacio como un cuadradito
// que brilla mientras queda. Los de la clase en azul, la magia del pacto en violeta y los que da un objeto en ámbar
// (son los últimos de la casilla, y se gastan primero). Sirve en la pestaña de conjuros (clic en un cuadradito: gastar
// o recuperar) y al lanzar (la casilla entera se elige como el espacio con el que se lanza).

import type { CSSProperties } from 'react';

export const ROMANO = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];

export type TonoEspacio = 'clase' | 'pacto';

interface Props {
  nivel: number;
  max: number;
  usados: number;
  /** Cuántos de los `max` son de objetos (los últimos). */
  extra?: number;
  tono?: TonoEspacio;
  /** Texto para el lector de pantalla y el título: «Nivel 2», «Magia del pacto, nivel 3». */
  nombre: string;
  /** En la ficha: clic en un cuadradito (lleno: gastar; vacío: recuperar). */
  onPip?: (lleno: boolean) => void;
  /** Al lanzar: la casilla entera se elige. */
  onElegir?: () => void;
  elegida?: boolean;
}

/** Columnas de cuadraditos: 2 (en 2×2) hasta 4 espacios, 3 hasta 9, y 4 si hay más. */
const columnas = (n: number) => (n <= 4 ? 2 : n <= 9 ? 3 : 4);

export function CasillaEspacios({ nivel, max, usados, extra = 0, tono = 'clase', nombre, onPip, onElegir, elegida }: Props) {
  const quedan = Math.max(0, max - usados);
  const pips = Array.from({ length: max }, (_, i) => {
    const lleno = i < quedan;
    const deObjeto = i >= max - extra;
    const cls = `esc-pip ${lleno ? 'lleno' : ''} ${deObjeto ? 'objeto' : ''}`;
    const titulo = `${nombre}${deObjeto ? ' · de un objeto' : ''}`;
    return onPip
      ? <button key={i} type="button" className={cls} title={`${titulo} · ${lleno ? 'clic: gastar' : 'clic: recuperar'}`} aria-label={`${lleno ? 'Gastar' : 'Recuperar'} un espacio: ${titulo}`} onClick={() => onPip(lleno)} />
      : <span key={i} className={cls} aria-hidden="true" />;
  });
  const cuerpo = (
    <>
      <span className="esc-num" aria-hidden="true">{ROMANO[nivel] ?? nivel}</span>
      <span className="esc-pips" style={{ '--cols': columnas(max) } as CSSProperties}>{pips}</span>
    </>
  );
  const cls = `esc-casilla ${tono} ${quedan === 0 ? 'agotada' : ''} ${elegida ? 'elegida' : ''}`;
  if (onElegir) {
    return (
      <button type="button" role="radio" aria-checked={!!elegida} className={cls} aria-label={`${nombre}: quedan ${quedan} de ${max}`} title={`${nombre}: quedan ${quedan} de ${max}`} onClick={onElegir}>
        {cuerpo}
      </button>
    );
  }
  return <div className={cls} role="group" aria-label={`${nombre}: quedan ${quedan} de ${max}`}>{cuerpo}</div>;
}
