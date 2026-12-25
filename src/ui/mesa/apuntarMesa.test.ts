import { afterEach, describe, expect, it, vi } from 'vitest';
import { cancelarPeticion, pedirObjetivo, responderPeticion } from './apuntarMesa';

describe('elegir un objetivo en el mapa', () => {
  afterEach(() => cancelarPeticion());

  it('a quien no se puede, dice por qué y se sigue eligiendo', () => {
    const elegir = vi.fn();
    pedirObjetivo({ atacanteId: 'yo', escenaId: 'e', texto: '', elegir, impide: (id) => (id === 'lejos' ? 'Está a 60 pies' : null) });
    expect(responderPeticion('lejos')).toBe('Está a 60 pies');
    expect(elegir).not.toHaveBeenCalled();
    // La petición sigue viva: el siguiente clic, en uno que vale, cuenta
    expect(responderPeticion('cerca')).toBeNull();
    expect(elegir).toHaveBeenCalledWith('cerca');
    // Y ya no queda nada que elegir
    responderPeticion('otro');
    expect(elegir).toHaveBeenCalledTimes(1);
  });

  it('quien ataca no se elige a sí mismo, y sin impedimento vale cualquiera (el Máster decide)', () => {
    const elegir = vi.fn();
    pedirObjetivo({ atacanteId: 'yo', escenaId: 'e', texto: '', elegir, llega: () => false });
    responderPeticion('yo');
    expect(elegir).not.toHaveBeenCalled();
    responderPeticion('lejos');
    expect(elegir).toHaveBeenCalledWith('lejos');
  });
});
