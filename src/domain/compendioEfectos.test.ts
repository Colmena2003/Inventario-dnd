import { describe, expect, it } from 'vitest';
import { costeEnEspanol, duracionDe, nivelAutomatizacion } from './compendioEfectos';

describe('del inglés de la wiki a la app', () => {
  it('coste', () => {
    expect(costeEnEspanol('Action + Level 3 Spell Slot')).toBe('Acción · Nivel 3');
    expect(costeEnEspanol('Bonus Action + Level 2 Spell Slot')).toBe('Acción adicional · Nivel 2');
    expect(costeEnEspanol('Reaction + Level 1 Spell Slot')).toBe('Reacción · Nivel 1');
  });

  it('duración en segundos de juego', () => {
    expect(duracionDe('Duration: 10 turns')).toEqual({ tipo: 'tiempo', segundos: 60 });
    expect(duracionDe('Until Long Rest')).toEqual({ tipo: 'descanso', descanso: 'largo' });
    expect(duracionDe('Permanent')).toEqual({ tipo: 'indefinida' });
  });

  it('nivel de automatización', () => {
    expect(nivelAutomatizacion(2, 0)).toBe('completa');
    expect(nivelAutomatizacion(1, 1)).toBe('parcial');
    expect(nivelAutomatizacion(0, 3)).toBe('texto');
  });
});
