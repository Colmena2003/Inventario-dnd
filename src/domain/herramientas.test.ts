import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { nuevaCampana } from './campanas';
import { hoja } from './hoja';
import {
  cambiarHerramientas, cuantasActivas, HERRAMIENTAS_DEFECTO, herramientasDe, plantillaDe, seleccionDePlantilla, usa,
} from './herramientas';
import { descansar } from './reglas';
import type { Estado } from './tipos';

describe('herramientas de la campaña', () => {
  it('una campaña de antes (sin elegir) usa todas las hechas; lo que está por llegar no', () => {
    const e = estadoInicial();
    expect(herramientasDe(e)).toEqual(HERRAMIENTAS_DEFECTO);
    expect(usa(e, 'hambre')).toBe(true);
    expect(usa(e, 'crafteo')).toBe(false);
  });

  it('se eligen al crear la campaña y no tocan la edición', () => {
    const sel = { ...HERRAMIENTAS_DEFECTO, hambre: false, bestiario: false };
    const e = nuevaCampana({ nombre: 'Sin hambre' }, '2024', 1, sel);
    expect(usa(e, 'hambre')).toBe(false);
    expect(usa(e, 'bestiario')).toBe(false);
    expect(usa(e, 'tesoro')).toBe(true);
    expect(e.party.reglas?.edicion).toBe('2024');
  });

  it('cambiar unas deja las demás como estaban y no se puede encender lo que no existe', () => {
    const e0 = cambiarHerramientas(estadoInicial(), { registro: false });
    const e1 = cambiarHerramientas(e0, { dados: false, crafteo: true });
    expect(herramientasDe(e1)).toMatchObject({ registro: false, dados: false, crafteo: false, biblioteca: true });
  });

  it('las plantillas se reconocen; tocar una carta la vuelve a medida', () => {
    const ligera = seleccionDePlantilla('ligera');
    expect(plantillaDe(ligera)).toBe('ligera');
    expect(cuantasActivas(ligera)).toBe(1);
    expect(plantillaDe(HERRAMIENTAS_DEFECTO)).toBe('completa');
    expect(plantillaDe({ ...ligera, dados: true })).toBeNull();
  });

  it('sin la regla del hambre nadie sufre sus efectos ni se le bloquea el descanso', () => {
    const base = estadoInicial();
    const hambriento: Estado = { ...base, personajes: base.personajes.map((p) => ({ ...p, saciedad: 0 })) };
    const p = hambriento.personajes[0];
    expect(hoja(hambriento, p).saciedad.efectos.length).toBeGreaterThan(0);
    const sinHambre = cambiarHerramientas(hambriento, { hambre: false });
    expect(hoja(sinHambre, p).saciedad.efectos).toEqual([]);

    const ids = hambriento.personajes.map((x) => x.id);
    expect(descansar(hambriento, ids, 'largo').bloqueados).toEqual(ids);
    const r = descansar(hambriento, ids, 'largo', false);
    expect(r.bloqueados).toEqual([]);
    expect(r.hechos).toEqual(ids);
    expect(r.estado.personajes.map((x) => x.saciedad)).toEqual(ids.map(() => 0));
  });
});
