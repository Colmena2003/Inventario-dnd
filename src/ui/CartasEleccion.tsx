// Las cartas de una elección: el tipo de daño de un conjuro, la característica de Maleficio, la forma de Agrandar o
// Reducir, la opción de un rasgo al usarlo… Siempre igual en toda la app: una carta por opción con su icono (el del
// tipo de daño con su color, la abreviatura de una característica o el glifo de su nombre), su nombre y, si la tiene,
// una línea con lo que hace. Con `onElegir` es una elección (radio); con `onPulsar`, cada carta es un botón que actúa.

import { useState, type CSSProperties } from 'react';
import { tipoDano } from '../domain/actor';
import { DANO, Glifo, glifoDe } from './glifos';

export interface OpcionCarta {
  /** Lo que se guarda al elegirla. */
  valor: string;
  /** Lo que se lee; sin él, el valor con mayúscula. */
  nombre?: string;
  /** Una línea con lo que hace. */
  texto?: string;
  desactivada?: boolean;
  /** Su imagen (un icono de BG3); sin ella, la de su nombre. */
  imagen?: string;
}

const CARACTERISTICA: Record<string, string> = {
  fuerza: 'FUE', destreza: 'DES', constitucion: 'CON', inteligencia: 'INT', sabiduria: 'SAB', carisma: 'CAR',
};
const sinTildes = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const capital = (s: string) => s.charAt(0).toLocaleUpperCase('es') + s.slice(1);

/** Icono y color de una opción por su nombre: un tipo de daño, una característica o lo que diga el catálogo de glifos. */
function aspectoDe(nombre: string, de?: 'dano' | 'caracteristica'): { icono: JSX.Element; color?: string } {
  // «Fuerza» es una característica y también un tipo de daño: manda lo que se elige
  const car = de !== 'dano' ? CARACTERISTICA[sinTildes(nombre)] : undefined;
  if (car) return { icono: <b className="ce-abrev">{car}</b> };
  const dano = de !== 'caracteristica' ? DANO[tipoDano(nombre) ?? ''] : undefined;
  if (dano && tipoDano(nombre) === sinTildes(nombre.split(/[\s(]/)[0])) return { icono: <Glifo id={dano.glifo} color={dano.color} tam={26} />, color: dano.color };
  const g = glifoDe(nombre);
  if (g) return { icono: <Glifo id={g.glifo} color={g.color} tam={26} />, color: g.color };
  return { icono: <b className="ce-abrev ce-letra">{nombre.trim().charAt(0).toLocaleUpperCase('es')}</b> };
}

export function CartasEleccion({ titulo, opciones, valor, onElegir, onPulsar, conTexto, etiqueta }: {
  titulo?: string;
  opciones: OpcionCarta[];
  valor?: string;
  onElegir?: (v: string) => void;
  /** Cada carta actúa al pulsarla (no se queda marcada). */
  onPulsar?: (v: string) => void;
  /** Cartas anchas con su línea de texto (las formas de un conjuro, las opciones de un rasgo). */
  conTexto?: boolean;
  /** Nombre accesible del grupo si no hay título. */
  etiqueta?: string;
}) {
  const radio = !!onElegir;
  const de = /caracter[ií]stica/i.test(titulo ?? etiqueta ?? '') ? 'caracteristica' : /da[ñn]o|elemento|resistencia/i.test(titulo ?? etiqueta ?? '') ? 'dano' : undefined;
  return (
    <div className="ce">
      {titulo && <h3 className="ce-titulo">{titulo}</h3>}
      <div className={`ce-cartas ${conTexto ? 'anchas' : ''}`} role={radio ? 'radiogroup' : 'group'} aria-label={titulo ?? etiqueta}>
        {opciones.map((o) => {
          const nombre = o.nombre ?? capital(o.valor);
          const { icono, color } = o.imagen ? { icono: <img src={o.imagen} alt="" />, color: undefined } : aspectoDe(o.nombre ?? o.valor, de);
          const on = radio && valor === o.valor;
          return (
            <button
              key={o.valor} type="button" className={`ce-carta ${on ? 'on' : ''} ${o.imagen ? 'con-imagen' : ''}`} disabled={o.desactivada}
              style={color ? ({ '--ce': color } as CSSProperties) : undefined}
              {...(radio ? { role: 'radio', 'aria-checked': on } : {})}
              title={conTexto ? undefined : o.texto}
              onClick={() => (radio ? onElegir!(o.valor) : onPulsar?.(o.valor))}
            >
              <span className="ce-ic" aria-hidden="true">{icono}</span>
              <span className="ce-txt">
                <b>{nombre}</b>
                {conTexto && o.texto && <small>{o.texto}</small>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * La última opción elegida para algo (el tipo de daño de Rayo cromático…), guardada en este navegador: la próxima vez
 * sale ya marcada y basta con lanzar. Solo vale si sigue siendo una de las opciones.
 */
export function useUltimaEleccion(clave: string | undefined, opciones: string[]): [string | undefined, (v: string | undefined) => void] {
  const k = clave ? `cofre:eleccion:${clave}` : undefined;
  const [v, setV] = useState<string | undefined>();
  const poner = (x: string | undefined) => {
    setV(x);
    try { if (k && x) localStorage.setItem(k, x); } catch { /* sin almacenamiento: solo dura esta vez */ }
  };
  if (v && opciones.includes(v)) return [v, poner];
  if (opciones.length === 1) return [opciones[0], poner];
  let guardada: string | null = null;
  try { guardada = k ? localStorage.getItem(k) : null; } catch { /* sin almacenamiento */ }
  return [guardada && opciones.includes(guardada) ? guardada : undefined, poner];
}
