// Lo que la app ya hace por un conjuro (src/domain/efectosConjuro.ts) deja de estar «a mano» en su ficha del compendio.

import type { EntradaConjuro } from '../../src/domain/compendio';
import type { Edicion } from '../../src/domain/ediciones';
import { reglaDeConjuro } from '../../src/domain/efectosConjuro';

export function conEfectos(x: EntradaConjuro): EntradaConjuro {
  const queda = reglaDeConjuro(x.nombre, x.version as Edicion)?.queda;
  if (queda === undefined) return x;
  const { pendiente: _p, ...conjuro } = x.conjuro;
  return { ...x, conjuro: queda ? { ...conjuro, pendiente: queda } : conjuro, automatizacion: queda ? 'parcial' : 'completa' };
}
