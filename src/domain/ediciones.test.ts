// Que un personaje no mezcle ediciones: su hoja, el mapa, sus salvaciones, su concentración y sus descansos usan la
// edición del propio personaje; las criaturas, la de la party.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { contraObjetivo } from './apuntar';
import { cambiarEdicion, edicionDeActor } from './ediciones';
import { recuperarDados, motivoSinDescanso } from './descanso';
import { insigniasDe } from './insignias';
import type { Estado } from './tipos';

const base = estadoInicial();
/** Party de 2024 con el primer personaje hecho en 2014 (por ejemplo, la campaña cambió de edición después). */
function mixta(): Estado {
  const e = cambiarEdicion(base, '2024');
  return { ...e, personajes: e.personajes.map((p, i) => ({ ...p, edicion: i === 0 ? '2014' as const : '2024' as const })) };
}

describe('Un personaje juega con su edición, no con la de la party', () => {
  it('edicionDeActor: la del personaje; quien no la trae, la de la party', () => {
    const e = mixta();
    expect(edicionDeActor(e, e.personajes[0].id)).toBe('2014');
    expect(edicionDeActor(e, e.personajes[1].id)).toBe('2024');
    expect(edicionDeActor(e, 'lobo-que-no-es-personaje')).toBe('2024');
  });

  it('el agotamiento 1 de un personaje de 2014 da desventaja en pruebas (no el −2 de 2024) también en sus insignias', () => {
    const e = mixta();
    const p = { ...e.personajes[0], agotamiento: 1 };
    const e1 = { ...e, personajes: e.personajes.map((x) => (x.id === p.id ? p : x)) };
    const txt = JSON.stringify(insigniasDe(e1, { ...p, efectos: p.efectos ?? [] } as never));
    expect(txt).not.toMatch(/−2|-2/);
  });

  it('descansos: 2014 recupera la mitad de los dados de golpe; 2024, todos', () => {
    const p = { ...base.personajes[0], clases: [{ clase: 'Guerrero', nivel: 4 }], dadosGolpeUsados: { 10: 4 } } as never;
    expect(recuperarDados(p, '2014').recuperados).toBe(2);
    expect(recuperarDados(p, '2024').recuperados).toBe(4);
    expect(motivoSinDescanso({ pvActual: 0 }, 'corto', '2014')).toBeNull();
  });

  it('contraObjetivo no falla con un objetivo de otra edición', () => {
    const e = mixta();
    expect(contraObjetivo(e, e.personajes[0].id, { cac: true })).toMatchObject({ vent: [], desv: [] });
  });
});
