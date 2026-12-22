// Lo que la app ya hace por un conjuro (src/domain/efectosConjuro.ts) deja de estar «a mano» en su ficha del compendio.

import type { EntradaConjuro } from '../../src/domain/compendio';
import type { Edicion } from '../../src/domain/ediciones';
import { conReglaConjuro, reglaDeConjuro } from '../../src/domain/efectosConjuro';

export function conEfectos(x: EntradaConjuro): EntradaConjuro {
  const regla = reglaDeConjuro(x.nombre, x.version as Edicion);
  if (!regla) return x;
  const r = conReglaConjuro(x, regla);
  // Una salvación no lleva tirada de ataque, y la mecánica es la de lo que queda
  const mecanica = r.salvacion ? 'salvacion' : r.tiradas?.length ? 'tirada' : 'texto';
  return { ...r, mecanica, ...(regla.queda !== undefined ? { automatizacion: regla.queda ? 'parcial' : 'completa' } : {}) };
}
