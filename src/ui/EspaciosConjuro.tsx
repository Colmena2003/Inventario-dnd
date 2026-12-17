// Los espacios de conjuro de un nivel, en una casilla compacta: el numeral arriba y cada espacio como un cuadradito
// que brilla mientras queda. Los de la clase en azul, la magia del pacto en violeta y los que da un objeto en ámbar
// (son los últimos de la casilla, y se gastan primero). Sirve en la pestaña de conjuros (clic en un cuadradito: gastar
// o recuperar) y al lanzar (la casilla entera se elige como el espacio con el que se lanza).
//
// Cada espacio es el icono de BG3 (el de los espacios de conjuro, el morado de la magia del pacto): apagado en gris
// cuando está gastado, en ámbar si es de un objeto.

import type { CSSProperties } from 'react';
import { iconoBg3 } from './iconosBg3';

export const ROMANO = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];

export type TonoEspacio = 'clase' | 'pacto';

interface Props {
  nivel: number;
  max: number;
  usados: number;
  /** Cuántos de los `max` son de objetos (los últimos). */
  extra?: number;
  /** Cuántos se crearon con puntos de hechicería (los primeros que se gastan; se van con el descanso largo). */
  creados?: number;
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

export function CasillaEspacios({ nivel, max, usados, extra = 0, creados = 0, tono = 'clase', nombre, onPip, onElegir, elegida }: Props) {
  const quedan = Math.max(0, max - usados);
  const pips = Array.from({ length: max }, (_, i) => {
    const lleno = i < quedan;
    // Los creados van delante (son los que se gastan antes); los de objetos, al final
    const creado = i < creados;
    const deObjeto = !creado && i >= max - extra;
    const cls = `esc-pip ${lleno ? 'lleno' : ''} ${deObjeto ? 'objeto' : ''} ${creado ? 'creado' : ''}`;
    const titulo = `${nombre}${deObjeto ? ' · de un objeto' : creado ? ' · creado con puntos de hechicería (se va con el descanso largo)' : ''}`;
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
  const icono = iconoBg3(tono === 'pacto' ? 'recurso:pacto' : 'recurso:espacio');
  const estilo = icono ? ({ '--ic': `url("${icono}")` } as CSSProperties) : undefined;
  const cls = `esc-casilla ${tono} ${icono ? 'bg3' : ''} ${quedan === 0 ? 'agotada' : ''} ${elegida ? 'elegida' : ''}`;
  if (onElegir) {
    return (
      <button type="button" role="radio" aria-checked={!!elegida} className={cls} style={estilo} aria-label={`${nombre}: quedan ${quedan} de ${max}`} title={`${nombre}: quedan ${quedan} de ${max}`} onClick={onElegir}>
        {cuerpo}
      </button>
    );
  }
  return <div className={cls} style={estilo} role="group" aria-label={`${nombre}: quedan ${quedan} de ${max}`}>{cuerpo}</div>;
}
