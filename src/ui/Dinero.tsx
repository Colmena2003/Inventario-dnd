// Cantidades de dinero con el icono de su moneda: el único sitio que decide cómo se ven. Se usa en precios, presupuestos,
// valores de objetos, reparto de botín y el historial. El dibujo de cada moneda sale de `Moneda` (piezas.tsx).

import { Fragment, type ReactNode } from 'react';
import { monedasDe } from '../domain/equipoInicial';
import { CLAVES, type ClaveMoneda } from '../domain/monedas';
import { fmtNum } from '../domain/reglas';
import { Moneda } from './piezas';

/** Una cantidad de una moneda: «12 [oro]». */
export function Dinero({ k, cantidad, tam }: { k: ClaveMoneda; cantidad: number | string; tam?: number }) {
  return <span className="dinero">{typeof cantidad === 'number' ? fmtNum(cantidad) : cantidad}<Moneda k={k} tam={tam} /></span>;
}

/** Un precio en piezas de cobre, con sus monedas: «12 [oro] 5 [plata]». Sin nada, «0 [oro]». */
export function Precio({ pc, tam }: { pc: number; tam?: number }) {
  const m = monedasDe(pc);
  const partes = CLAVES.filter((k) => m[k]);
  if (!partes.length) return <Dinero k="po" cantidad={0} tam={tam} />;
  return <>{partes.map((k) => <Dinero key={k} k={k} cantidad={m[k]} tam={tam} />)}</>;
}

/** El valor de un objeto, dado en piezas de oro, en la moneda más alta que quede entera (como `fmtValor`): «15 [oro]», «5 [plata]», «2 [cobre]». */
export function ValorPo({ po, tam, vacio = '—' }: { po: number; tam?: number; vacio?: ReactNode }) {
  if (!po) return <>{vacio}</>;
  if (po >= 1) return <Dinero k="po" cantidad={+po.toFixed(2)} tam={tam} />;
  if (po * 10 >= 1 && Number.isInteger(+(po * 10).toFixed(4))) return <Dinero k="pp" cantidad={+(po * 10).toFixed(2)} tam={tam} />;
  return <Dinero k="pc" cantidad={+(po * 100).toFixed(2)} tam={tam} />;
}

const CANTIDAD = /(\d[\d.,]*)\s?(PPT|PO|PE|PP|PC)\b/g;

/** Un texto escrito con «12 PO», «3 PC»…: cada cantidad pasa a llevar el icono de su moneda (para el historial, que se guarda como texto). */
export function TextoConMonedas({ texto }: { texto: string }) {
  const trozos: ReactNode[] = [];
  let ultimo = 0;
  for (const m of texto.matchAll(CANTIDAD)) {
    const i = m.index ?? 0;
    if (i > ultimo) trozos.push(texto.slice(ultimo, i));
    trozos.push(<Dinero key={i} k={m[2].toLowerCase() as ClaveMoneda} cantidad={m[1]} />);
    ultimo = i + m[0].length;
  }
  if (ultimo < texto.length) trozos.push(texto.slice(ultimo));
  return <>{trozos.map((t, i) => <Fragment key={i}>{t}</Fragment>)}</>;
}
