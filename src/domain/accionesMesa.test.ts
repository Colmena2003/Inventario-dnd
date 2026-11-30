import { describe, expect, it } from 'vitest';
import { DESHACIBLES_MESA, esAccionMesa, TIPOS_MESA } from './accionesMesa';
import { DESHACIBLES } from './deshacer';

describe('acciones del tablero (accionesMesa.ts)', () => {
  it('lo que se deshace es una acción del tablero y entra en DESHACIBLES', () => {
    for (const t of DESHACIBLES_MESA) {
      expect(TIPOS_MESA.has(t), t).toBe(true);
      expect(DESHACIBLES.has(t), t).toBe(true);
    }
  });

  it('las acciones de siempre no son del tablero', () => {
    for (const tipo of ['mover-objeto', 'cambiar-pv', 'deshacer', 'iniciativa']) expect(esAccionMesa({ tipo })).toBe(false);
  });
});
