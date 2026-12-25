import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { nuevaCampana } from './campanas';
import { hoja } from './hoja';
import {
  cambiarHerramientas, cuantasActivas, HERRAMIENTAS, HERRAMIENTAS_DEFECTO, herramientasDe, mismasHerramientas, plantillaDe, PLANTILLAS,
  seleccionDePlantilla, usa,
} from './herramientas';
import { comer, descansar } from './reglas';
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
    expect(usa(e, 'biblioteca')).toBe(true);
    expect(e.party.reglas?.edicion).toBe('2024');
  });

  it('una campaña que guardó la música de la mesa (quitada el 2026-12-25) se lee y se cambia igual', () => {
    const e0 = cambiarHerramientas(estadoInicial(), { registro: false });
    const vieja = {
      ...e0,
      party: { ...e0.party, musica: { listas: [{ id: 'l1', nombre: 'Taberna', canciones: [] }] }, reglas: { ...e0.party.reglas, herramientas: { ...e0.party.reglas?.herramientas, musica: true } } },
    } as unknown as Estado;
    expect(herramientasDe(vieja)).toEqual(herramientasDe(e0));
    const e = cambiarHerramientas(vieja, { hambre: false });
    expect(usa(e, 'registro')).toBe(false);
    expect(usa(e, 'hambre')).toBe(false);
    expect(e.party.reglas?.herramientas).not.toHaveProperty('musica');
  });

  it('cambiar unas deja las demás como estaban y no se puede encender lo que no existe', () => {
    const e0 = cambiarHerramientas(estadoInicial(), { registro: false });
    const e1 = cambiarHerramientas(e0, { dados: false, crafteo: true });
    expect(herramientasDe(e1)).toMatchObject({ registro: false, dados: false, crafteo: false, biblioteca: true });
  });

  it('las plantillas se reconocen; tocar una carta la vuelve a medida', () => {
    const ligera = seleccionDePlantilla('ligera');
    expect(plantillaDe(ligera)).toBe('ligera');
    expect(cuantasActivas(ligera)).toBe(0);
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

  it('sin la regla del hambre, comer gasta la comida pero no toca la saciedad ni se está «lleno»', () => {
    const base = estadoInicial();
    const comida = base.objetos.find((o) => o.categoria === 'Comida' && (o.saciedad ?? 0) > 0)!;
    const p = { ...base.personajes[0], saciedad: 7 };
    const e: Estado = { ...base, personajes: [p, ...base.personajes.slice(1)] };
    expect(comer(e, p.id, comida.id).ok).toBe(false);
    const r = comer(e, p.id, comida.id, false);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.estado.personajes[0].saciedad).toBe(7);
    expect(r.estado.objetos.find((o) => o.id === comida.id)?.cantidad ?? 0).toBe(comida.cantidad - 1);
  });

  it('una herramienta nueva entra sola en «Todo el cofre» y no se guarda si no cambia nada', () => {
    const hechas = HERRAMIENTAS.filter((h) => !h.pronto).map((h) => h.id);
    expect(PLANTILLAS.find((x) => x.id === 'completa')!.activas).toEqual(hechas);
    expect(mismasHerramientas(HERRAMIENTAS_DEFECTO, { ...HERRAMIENTAS_DEFECTO })).toBe(true);
    expect(mismasHerramientas(HERRAMIENTAS_DEFECTO, { ...HERRAMIENTAS_DEFECTO, dados: false })).toBe(false);
  });
});
