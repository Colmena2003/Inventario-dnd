import { describe, expect, it } from 'vitest';
import { textoCompleto } from './LeerConjuro';

describe('textoCompleto (leer un conjuro entero)', () => {
  const largo = `${'A bright streak flashes. '.repeat(20)}At Higher Levels. The damage increases.`;

  it('usa el del compendio cuando la ficha guarda el mismo texto recortado', () => {
    expect(textoCompleto(largo.slice(0, 300), largo)).toBe(largo);
  });

  it('respeta el texto reescrito a mano en la ficha', () => {
    expect(textoCompleto('Mi versión del conjuro.', largo)).toBe('Mi versión del conjuro.');
  });

  it('sin compendio, el de la ficha; sin ficha, el del compendio', () => {
    expect(textoCompleto('Solo ficha', undefined)).toBe('Solo ficha');
    expect(textoCompleto(undefined, largo)).toBe(largo);
    expect(textoCompleto(undefined, undefined)).toBe('');
  });
});
