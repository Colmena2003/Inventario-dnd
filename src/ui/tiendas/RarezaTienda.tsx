// La rareza de lo que se ofrece en la tienda (2026-12-25), para que los jugadores la lean y no solo la adivinen por el
// color del marco: la gema de la biblioteca (GemaRareza, con su forma y su color) y el nombre. En el escaparate va en
// cada tarjeta; en el trueque, debajo de cada casilla (`CasillaRareza`). Un objeto sin identificar no la enseña.
import type { ReactNode } from 'react';
import { CLASE_RAREZA } from '../../domain/reglas';
import type { Objeto, Rareza } from '../../domain/tipos';
import { GemaRareza } from '../GemaRareza';

/** La rareza que se puede enseñar de un objeto: ninguna si está sin identificar (para quien no es el Máster) o no la trae. */
export const rarezaVisible = (o: Pick<Objeto, 'rareza' | 'acceso'>, esDm: boolean): Rareza | undefined =>
  (!esDm && o.acceso === 'limitado') || !(o.rareza in CLASE_RAREZA) ? undefined : o.rareza;

export function EtiquetaRareza({ rareza, mini }: { rareza?: Rareza; mini?: boolean }) {
  if (!rareza) return null;
  return (
    <span className={`ti-rareza ${CLASE_RAREZA[rareza]} ${mini ? 'mini' : ''}`} title={mini ? rareza : undefined}>
      <GemaRareza rareza={rareza} size={mini ? 8 : 12} texto />
    </span>
  );
}

/** Una casilla del trueque con su rareza debajo. */
export function CasillaRareza({ rareza, children }: { rareza?: Rareza; children: ReactNode }) {
  return (
    <div className="tq-casilla">
      {children}
      {rareza ? <EtiquetaRareza rareza={rareza} mini /> : <span className="ti-rareza mini vacia" aria-hidden="true" />}
    </div>
  );
}
