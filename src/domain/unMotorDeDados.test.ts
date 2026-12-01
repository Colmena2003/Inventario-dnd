// Auditoría (docs/auditoria/INFORME.md, «Dos generadores de azar distintos»): pociones, recargas y descansos tiran con
// el mismo dado que la mesa (`azar`, criptográfico y sin sesgo), no con Math.random.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tirar } from './uso';

afterEach(() => vi.restoreAllMocks());

describe('un solo motor de dados', () => {
  it('las tiradas de texto (pociones, recargas) no usan Math.random', () => {
    const espia = vi.spyOn(Math, 'random');
    for (let i = 0; i < 200; i++) {
      const t = tirar('Recuperas 2d4+2 PV')!;
      expect(t.total).toBeGreaterThanOrEqual(4);
      expect(t.total).toBeLessThanOrEqual(10);
    }
    expect(espia).not.toHaveBeenCalled();
  });

  it('en las pruebas se puede seguir pasando un generador fijo', () => {
    expect(tirar('1d6', () => 0.999)!.total).toBe(6);
    expect(tirar('1d6', () => 0)!.total).toBe(1);
  });
});
