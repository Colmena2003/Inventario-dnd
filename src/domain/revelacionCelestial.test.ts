import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { extrasCondicionales, tiradaDano } from './ataques';
import { hoja } from './hoja';
import { recetaDe } from './rasgosAuto';
import type { HabilidadPj, Personaje } from './tipos';
import { aplicarEfecto } from './uso';

// Aasimar: al transformarse, una vez en cada turno, daño extra igual a su competencia. La hoja lo deja como daño a
// elegir al tirar (clic derecho en el daño del arma), con su tipo.
const base = estadoInicial();

function transformado(nombre: string, nivel = 5) {
  const h = { id: 'h-rev', nombre, tipo: 'raza' } as HabilidadPj;
  const p: Personaje = { ...base.personajes[0], clases: [{ clase: 'Guerrero', nivel }], habilidades: [h], efectos: [] };
  let e = { ...base, personajes: [p, ...base.personajes.slice(1)] };
  const r = recetaDe(e, p, h)!;
  e = aplicarEfecto(e, [p.id], r.efecto!);
  return { r, h: hoja(e, e.personajes[0]) };
}

describe('Revelación celestial del aasimar', () => {
  it('sin forma en el nombre (2024, MPMM): radiante o necrótico a elegir, +competencia', () => {
    const { r, h } = transformado('Celestial Revelation');
    expect(r.lema).toContain('+3 de daño radiante o necrótico');
    const a = h.ataques[0];
    const cond = extrasCondicionales(a).filter((x) => x.origen.startsWith('Revelación'));
    expect(cond.map((x) => `${x.dado} ${x.tipo}`)).toEqual(['3 radiante', '3 necrótico']);
    // No se suma solo: se elige al tirar
    const normal = tiradaDano(a)!;
    const con = tiradaDano(a, { condicionales: [extrasCondicionales(a).indexOf(cond[0])] })!;
    expect(con.modificador - normal.modificador).toBe(3);
  });

  it('con la forma en el nombre (VGM): solo su tipo, y Alma radiante da vuelo', () => {
    const alma = transformado('Celestial Revelation (Radiant Soul)', 9);
    expect(extrasCondicionales(alma.h.ataques[0]).filter((x) => x.origen.startsWith('Revelación')).map((x) => `${x.dado} ${x.tipo}`)).toEqual(['4 radiante']);
    expect(alma.h.velocidad.volar.total).toBeGreaterThan(0);
    const sudario = transformado('Celestial Revelation (Necrotic Shroud)');
    expect(extrasCondicionales(sudario.h.ataques[0]).filter((x) => x.origen.startsWith('Revelación')).map((x) => x.tipo)).toEqual(['necrótico']);
  });
});
