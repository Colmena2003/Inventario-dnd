// Cuántas cosas hace una criatura con su Ataque múltiple, puesto en su ficha del compendio con la misma lectura que usa la
// app (src/domain/multiataque.ts). Lo aplican el importador y scripts/aplicar-multiataque.ts.

import type { EntradaCriatura } from '../../src/domain/compendioCriaturas';
import { esMultiataque, recetaMultiataque } from '../../src/domain/multiataque';

export function conMultiataque(x: EntradaCriatura): EntradaCriatura {
  const h = x.ficha.habilidades.find(esMultiataque);
  if (!h) return x;
  const inv = x.invocacion;
  // Las que dependen del nivel del conjuro: la mitad, y una más solo si «it uses Breath Weapon» (no si la puede cambiar por un ataque)
  if (inv?.multiataque) return { ...x, invocacion: { ...inv, multiataque: { mas: /\band it uses\b/i.test(h.descripcion ?? '') ? 1 : 0 } } };
  const total = recetaMultiataque(x.ficha)?.total;
  return !total || total < 2 ? x : { ...x, ficha: { ...x.ficha, ataquesPorAccion: total } };
}
