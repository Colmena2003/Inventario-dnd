import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import type { EntradaClase } from './compendio';
import { REGLAS_TEXTO } from './decisiones';
import { pasivasDano, type ContextoLanzamiento } from './mecanicasRasgo';
import { reglaUsoDe } from './opcionesUso';
import type { HabilidadPj } from './tipos';

// C-3 punto 3: lo que se elige al usar (Furia 2024, Know Your Enemy…) y las pasivas de daño del Cartógrafo y del
// Reanimador (2024).
const rasgo = (sub: string, nombre: string): HabilidadPj => {
  const r = (clases as unknown as EntradaClase[]).flatMap((c) => c.subclases ?? []).find((s) => s.id === sub)!.rasgos.find((x) => x.nombre === nombre)!;
  return { id: 'r', nombre, tipo: 'subclase', mecanicas: r.mecanicas };
};
const cx = (conjuro: string, escuela: string, nivel = 1): ContextoLanzamiento => ({ lanzadorId: 'p', conjuro, escuela, nivelConjuro: nivel, nivelEspacio: nivel, objetivos: [], mod: { int: 4 } });
const dano = [{ tipo: 'dano' as const, formula: '1d6', etiqueta: 'psíquico' }];

describe('al usarlo, elige', () => {
  it('Furia 2024: alargarla de tres formas; Know Your Enemy: siete características', () => {
    expect(reglaUsoDe({ compendioId: 'clase:barbarian-2024:rage' })?.opciones.map((o) => o.nombre)).toEqual(['Alargar: ataque', 'Alargar: salvación', 'Alargar: acción adicional']);
    expect(reglaUsoDe({ compendioId: 'clase:barbarian:rage' })).toBeUndefined();
    expect(reglaUsoDe({ compendioId: 'subclase:fighter-battle-master:know-your-enemy' })?.opciones).toHaveLength(7);
    for (const id of ['subclase:cleric-arcana-scag:spell-breaker', 'subclase:wizard-conjurer-2024-au:splintered-summons', 'subclase:wizard-graviturgy-egw:gravity-well'])
      expect(reglaUsoDe({ compendioId: id })?.opciones.length).toBe(1);
  });
});

describe('pasivas de daño con lista de conjuros o de escuelas', () => {
  it('Guided Precision: INT al daño de los conjuros de su lista, no de otros', () => {
    const p = { habilidades: [rasgo('subclase:artificer-cartographer-2024-efa', 'Guided Precision')] };
    expect(pasivasDano(p, cx('Mind Spike', 'Adivinación', 2), dano).tiradas[0].formula).toBe('1d6+4');
    expect(pasivasDano(p, cx('Fireball', 'Evocación', 3), dano).tiradas[0].formula).toBe('1d6');
  });

  it('Arcane Conduit (Reanimador): INT a evocación o nigromancia', () => {
    const conducto = REGLAS_TEXTO.find((r) => r.titulo === 'Modificación del compañero')!.fijas!.find((f) => f.nombre === 'Arcane Conduit')!;
    const p = { habilidades: [{ id: 'c', nombre: 'Modificación del compañero: Arcane Conduit', mecanicas: conducto.mecanicas }] };
    expect(pasivasDano(p, cx('Ray of Sickness', 'Nigromancia'), dano).tiradas[0].formula).toBe('1d6+4');
    expect(pasivasDano(p, cx('Shatter', 'Evocación', 2), dano).tiradas[0].formula).toBe('1d6+4');
    expect(pasivasDano(p, cx('Mind Spike', 'Adivinación', 2), dano).tiradas[0].formula).toBe('1d6');
  });
});
