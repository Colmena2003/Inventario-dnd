// Las Antennae del Rust Monster tocan UN objeto de metal que elige el Máster: la armadura o el arma. En la ficha salen como dos
// acciones con el mismo nombre delante (como las de «one of the following effects»), para que el Ataque múltiple las cuente igual.

import type { EntradaCriatura } from '../../src/domain/compendioCriaturas';
import type { HabilidadCriatura } from '../../src/domain/tipos';

export function conAntenas(x: EntradaCriatura): EntradaCriatura {
  if (!x.ficha.habilidades.some((h) => h.nombre === 'Antennae')) return x;
  const habilidades = x.ficha.habilidades.flatMap((h): HabilidadCriatura[] => {
    if (h.nombre !== 'Antennae' || h.tipo !== 'accion') return [h];
    const cd = /\bDC (\d+)\b/.exec(h.descripcion ?? '')?.[1];
    if (!cd) return [h];
    // «can make a DC 11 Dexterity saving throw to avoid the rust monster's touch» (2014) no la trae leída
    const ataque = { objetivos: 1, danos: [], salvacion: { car: 'des' as const, cd: Number(cd), alSuperar: 'nada' as const }, rango: { normal: 5 } };
    return [{ ...h, nombre: 'Antennae: Armor', ataque }, { ...h, id: `${h.id}-arma`, nombre: 'Antennae: Weapon', ataque }];
  });
  return { ...x, ficha: { ...x.ficha, habilidades } };
}
