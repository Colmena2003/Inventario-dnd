import { expect, it } from 'vitest';
import { iniciales } from './piezas';

it('las iniciales de un token distinguen a las criaturas numeradas', () => {
  expect(iniciales('Lobo 1')).toBe('L1');
  expect(iniciales('Lobo 12')).toBe('L12');
  expect(iniciales('Aurora Rosalinda de la Bruma')).toBe('AR');
  expect(iniciales('Mulán')).toBe('M');
  expect(iniciales('  ')).toBe('');
});
