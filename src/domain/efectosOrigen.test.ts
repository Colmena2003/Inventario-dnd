// Lo que hacen al usarse los rasgos de raza, las dotes y las opciones, con el texto de cada edición (efectosOrigen.ts), y
// los ataques que da un rasgo con su acción adicional o su reacción (recetaTexto.ts, economia.ts).

import { describe, expect, it } from 'vitest';
import dotes from '../data/compendio/dotes.json';
import opciones from '../data/compendio/opciones.json';
import razas from '../data/compendio/razas.json';
import { economiaDe, gastarAtaque, atacando } from './economia';
import { cambiarAutomatismo } from './automatismos';
import { heroe } from './heroePrueba';
import { lanzarConjuro, opcionesDe } from './conjuros';
import { contraObjetivo } from './apuntar';
import { ajustarUsosPorNivel, aplicarRasgo, prepararRasgo, recetaDe } from './rasgosAuto';
import { ataquesQueDa, objetivoUnico } from './recetaTexto';
import type { Estado, HabilidadPj, Instancia, Personaje } from './tipos';
import { usoDe } from './usoTexto';

interface Entrada { id: string; nombre: string; version: '2014' | '2024'; descripcion: string }
const yo = (e: Estado) => e.personajes[0];
const FUENTE = { raza: razas, dote: dotes, clase: opciones } as unknown as Record<'raza' | 'dote' | 'clase', Entrada[]>;
/** El rasgo tal y como se guarda en la ficha: el de raza, con todo su texto junto (un personaje guardado de hace meses). */
const dar = (e: Estado, tipo: 'raza' | 'dote' | 'clase', ed: '2014' | '2024', nombre: string): Estado => {
  const x = FUENTE[tipo].find((y) => y.nombre === nombre && y.version === ed);
  if (!x) throw new Error(`No está ${nombre} (${ed})`);
  const h: HabilidadPj = { id: 'nuevo', nombre: x.nombre, tipo, descripcion: x.descripcion, compendioId: x.id };
  return ajustarUsosPorNivel({ ...e, personajes: e.personajes.map((p, i) => (i ? p : { ...p, habilidades: [...(p.habilidades ?? []), h] })) }, yo(e).id);
};
const conBicho = (e: Estado): Estado => ({
  ...e,
  bestiario: [{ id: 'c1', nombre: 'Lobo', tipo: 'Bestia', fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10, ca: 12, pv: 30, habilidades: [] }] as unknown as Estado['bestiario'],
  instancias: [{ id: 'i1', criaturaId: 'c1', nombre: 'Lobo', pvActual: 30, pvMax: 30, condiciones: [], ca: 12 }] as unknown as Instancia[],
});
const enCombate = (e: Estado): Estado => {
  const c = conBicho(e);
  return { ...c, encuentro: { activo: true, ronda: 1, turno: 0, orden: [{ id: yo(c).id, iniciativa: 20 }, { id: 'i1', iniciativa: 1 }] } as unknown as Estado['encuentro'] };
};
const suyo = (e: Estado, nombre: string) => {
  const h = yo(e).habilidades!.find((x) => x.nombre === nombre);
  if (!h) throw new Error(`${nombre} no está: ${yo(e).habilidades!.map((x) => x.nombre).join(', ')}`);
  return h;
};
const usar = (e: Estado, nombre: string, extra = {}, dado = 3): Estado => {
  const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: suyo(e, nombre).id, ...extra }, {}, () => dado);
  if (!r.ok) throw new Error(`${nombre}: ${r.motivo}`);
  return aplicarRasgo(e, r.plan);
};
const lobo = (e: Estado) => e.instancias![0];
const eco = (e: Estado) => economiaDe(e, yo(e).id);

describe('razas', () => {
  it('un trasgo guardado con todo junto acaba con su Nimble Escape aparte', () => {
    for (const [ed, raza] of [['2014', 'Goblin']] as const) {
      const e = dar(enCombate(heroe('clase:fighter', 5)), 'raza', ed, raza);
      expect(suyo(e, 'Nimble Escape')).toBeTruthy();
    }
  });
  it('Adrenaline Rush del orco de 2024: corre y gana PV temporales iguales a la competencia', () => {
    const e = usar(dar(enCombate(heroe('clase:fighter-2024', 5)), 'raza', '2024', 'Orc'), 'Adrenaline Rush');
    expect(eco(e).carreras).toBe(1);
    expect(yo(e).pvTemporales).toBe(3);
  });
});

describe('dotes', () => {
  it('Durable (2024): gasta un dado de golpe y cura lo que salga', () => {
    const e = dar(heroe('clase:fighter-2024', 5), 'dote', '2024', 'Durable'), r = usar(e, 'Durable', {}, 7);
    expect(yo(r).pvActual).toBe(yo(e).pvActual + 7);
    expect(yo(r).dadosGolpeUsados).toBeTruthy();
  });
});

describe('maniobras y ki', () => {
  it('Golpe aturdidor: quien falla queda aturdido de verdad, y la CD no falta en las dotes ni en las disciplinas', () => {
    for (const [clase, rasgo] of [['clase:monk', 'Ki'], ['clase:monk-2024', "Monk's Focus"]]) {
      const e = cambiarAutomatismo(conBicho(heroe(clase, 5)), 'cadaUnoSuSalvacion', false);
      expect(JSON.stringify(lobo(usar(e, rasgo, { opcion: 'aturdidor', criaturas: ['i1'] })))).toMatch(/Aturdido/);
    }
    for (const [tipo, ed, nombre, cd] of [['dote', '2014', 'Telekinetic', 14], ['dote', '2024', 'Telekinetic', 14], ['dote', '2024', 'Shield Master', 14], ['clase', '2014', 'Water Whip', 14], ['clase', '2014', 'Stone Rune', 13]] as const) {
      const e = dar(heroe(ed === '2014' ? 'clase:fighter' : 'clase:fighter-2024', 5), tipo, ed, nombre);
      expect([nombre, recetaDe(e, yo(e), suyo(e, nombre))?.opciones?.find((o) => o.salvacion)?.salvacion?.cd]).toEqual([nombre, cd]);
    }
  });
  it('Menacing Attack: suma el dado al daño y, si falla, queda asustado', () => {
    for (const [ed, clase, sub] of [['2014', 'clase:fighter', 'subclase:fighter-battle-master'], ['2024', 'clase:fighter-2024', 'subclase:fighter-battle-master-2024']] as const) {
      const e = cambiarAutomatismo(dar(conBicho(heroe(clase, 5, sub)), 'clase', ed, 'Menacing Attack'), 'cadaUnoSuSalvacion', false);
      // 8 + competencia 3 + Fuerza 3: el guerrero no lanza conjuros y la CD es la de sus maniobras
      expect(recetaDe(e, yo(e), suyo(e, 'Menacing Attack'))!.opciones![0].salvacion!.cd).toBe(14);
      const r = usar(e, 'Menacing Attack', { criaturas: ['i1'] });
      expect(lobo(r).pvActual).toBeLessThan(30);
      expect(JSON.stringify(lobo(r))).toMatch(/Asustado/);
    }
  });
  it('una disciplina elemental gasta el ki de la reserva y sin ki no se puede lanzar', () => {
    const e0 = heroe('clase:monk', 5, 'subclase:monk-four-elements');
    const h = { id: 'manos', nombre: 'Burning Hands', tipo: 'conjuro', coste: 'Acción · 2 Ki · Sweeping Cinder Strike', conjuro: { nivel: 1, escuela: 'evocacion', innato: true } } as unknown as HabilidadPj;
    const con = (ki: number): Estado => ({ ...e0, personajes: e0.personajes.map((p, i) => (i ? p : { ...p, habilidades: [...p.habilidades!.filter((x) => x.nombre !== 'Ki'), { id: 'ki', nombre: 'Ki', tipo: 'clase', usos: ki, usosMax: 5 } as HabilidadPj, h] })) });
    const e = con(5), id = yo(e).id;
    expect(opcionesDe(yo(e), h)[0].libres).toBe(2);
    expect(suyo(lanzarConjuro(e, id, 'manos', { nivel: 1 }), 'Ki').usos).toBe(3);
    expect(opcionesDe(yo(con(1)), h)).toEqual([]);
    expect(() => lanzarConjuro(con(1), id, 'manos', { nivel: 1 })).toThrow(/ki/);
  });
});

describe('un ataque con la acción adicional no gasta la acción de Atacar', () => {
  const ataques = (tipo: 'dote' | 'clase', ed: '2014' | '2024', nombre: string) => {
    const x = FUENTE[tipo].find((y) => y.nombre === nombre && y.version === ed)!;
    const u = usoDe({ id: 'x', nombre, tipo, descripcion: x.descripcion } as HabilidadPj);
    return u ? ataquesQueDa(u) : undefined;
  };
  it('se lee del texto en las dos ediciones, y no donde el que ataca es otro', () => {
    for (const ed of ['2014', '2024'] as const) for (const n of ['Polearm Master', 'Great Weapon Master']) expect(ataques('dote', ed, n)).toBe(1);
    expect(ataques('clase', '2014', "Commander's Strike")).toBeUndefined();
    expect(ataques('clase', '2014', 'Brace')).toBe(1);
  });
  it('Polearm Master: gasta la adicional y el siguiente ataque sale gratis aunque la acción ya esté gastada', () => {
    for (const [ed, clase] of [['2014', 'clase:fighter'], ['2024', 'clase:fighter-2024']] as const) {
      const e = gastarAtaque(dar(enCombate(heroe(clase, 1)), 'dote', ed, 'Polearm Master'), yo(heroe(clase, 1)).id);
      expect([eco(e).accion, atacando(e, yo(e).id)]).toEqual([true, false]);
      const r = usar(e, 'Polearm Master');
      expect([eco(r).sueltos, atacando(r, yo(r).id)]).toEqual([1, true]);
      const f = gastarAtaque(r, yo(r).id);
      expect([eco(f).accion, eco(f).sueltos, eco(f).ataques]).toEqual([true, undefined, 1]);
    }
  });
  it('Ráfaga de golpes: dos ataques, tres con el Foco elevado de 2024', () => {
    const n = (clase: string, nivel: number, rasgo: string) => { const e = enCombate(heroe(clase, nivel)); const op = recetaDe(e, yo(e), suyo(e, rasgo))!.opciones!.find((o) => /r[aá]faga/i.test(o.texto))!; return op.ataques; };
    expect([n('clase:monk', 5, 'Ki'), n('clase:monk-2024', 5, "Monk's Focus"), n('clase:monk-2024', 10, "Monk's Focus")]).toEqual([2, 2, 3]);
  });
});

describe('a quién va', () => {
  it('lo que alcanza a una sola criatura se pulsa en el mapa; lo que pide elegir algo más abre su ventana', () => {
    const e = dar(heroe('clase:fighter-2024', 5, 'subclase:fighter-battle-master-2024'), 'clase', '2024', 'Menacing Attack');
    expect(objetivoUnico(recetaDe(e, yo(e), suyo(e, 'Menacing Attack'))!)).toBe('enemigo');
    const m = heroe('clase:monk-2024', 5);
    expect(objetivoUnico(recetaDe(m, yo(m), suyo(m, "Monk's Focus"))!)).toBeNull();
    const b = heroe('clase:bard', 5);
    expect(objetivoUnico(recetaDe(b, yo(b), suyo(b, 'Bardic Inspiration'))!)).toBe('otro');
  });
});

describe('lo que da desventaja a quien ataca', () => {
  it('Blur: le atacan con desventaja sin que nadie lo diga', () => {
    const e = conBicho(heroe('clase:wizard-2024', 5));
    const p = { ...yo(e), efectos: [{ id: 'b', nombre: 'Blur', modificadores: [{ objetivo: 'nota', valor: 0, texto: 'Le atacan con desventaja' }] }] } as unknown as Personaje;
    const r = { ...e, personajes: [p, ...e.personajes.slice(1)] };
    const o = { cac: true, atacante: 'i1' };
    expect([contraObjetivo(e, p.id, o).desv, contraObjetivo(r, p.id, o).desv]).toEqual([[], ['Blur']]);
  });
});
