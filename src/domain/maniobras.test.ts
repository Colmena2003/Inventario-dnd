// Maniobras del Maestro de batalla (huecos de combate, A2.12): todas las del compendio, en las dos ediciones.
import { describe, expect, it } from 'vitest';
import opciones from '../data/compendio/opciones.json';
import { estadoInicial } from '../data/semilla';
import { dadoSuperioridad, dadosSuperioridad, esManiobra, leerManiobra } from './maniobras';
import { migrar } from './objetos';
import { prepararRasgo, recetaDe } from './rasgosAuto';
import type { Estado, HabilidadPj } from './tipos';

type Op = { id: string; nombre: string; version: string; tipoOpcion: string; descripcion: string };
const maniobras = (opciones as Op[]).filter((x) => x.tipoOpcion === 'Maniobra');
const de = (nombre: string, version: string) => maniobras.find((x) => x.nombre === nombre && x.version === version)!;
const hab = (x: Op, id: string): HabilidadPj => ({ id, nombre: x.nombre, tipo: 'clase', compendioId: x.id, descripcion: x.descripcion, mecanica: 'texto' });

describe('maniobras leídas del texto', () => {
  it('todas las del compendio se reconocen como maniobras (trinquete)', () => {
    expect(maniobras.length).toBeGreaterThanOrEqual(43);
    expect(maniobras.filter((x) => !esManiobra(x)).map((x) => `${x.nombre} ${x.version}`)).toEqual([]);
  });

  it('daño, salvación y lo que pasa al fallar, en las dos ediciones', () => {
    for (const v of ['2014', '2024']) {
      expect(leerManiobra(de('Trip Attack', v).descripcion)).toMatchObject({ dado: 'dano', objetivos: 'enemigo', salvacion: 'fue' });
      expect(leerManiobra(de('Menacing Attack', v).descripcion)).toMatchObject({ dado: 'dano', salvacion: 'sab' });
      expect(leerManiobra(de('Precision Attack', v).descripcion)).toMatchObject({ dado: 'otra', objetivos: 'yo' });
      expect(leerManiobra(de('Parry', v).descripcion)).toMatchObject({ dado: 'otra', objetivos: 'yo' });
      expect(leerManiobra(de('Rally', v).descripcion)).toMatchObject({ objetivos: 'aliado' });
      expect(leerManiobra(de('Pushing Attack', v).descripcion).alFallar).toMatch(/15 feet/);
    }
    // Las que piden salvación, todas la dicen
    const conSalvacion = maniobras.filter((x) => /saving throw/i.test(x.descripcion));
    expect(conSalvacion.filter((x) => !leerManiobra(x.descripcion).salvacion)).toEqual([]);
  });

  it('dados por nivel: d8, d10 a nivel 10, d12 a nivel 18; 4, 5 y 6 dados', () => {
    expect([3, 10, 18].map(dadoSuperioridad)).toEqual(['1d8', '1d10', '1d12']);
    expect([3, 7, 15].map(dadosSuperioridad)).toEqual([4, 5, 6]);
  });
});

function guerrero(v: '2014' | '2024'): Estado {
  const e = migrar(estadoInicial());
  const p = e.personajes[0];
  const habs: HabilidadPj[] = [
    { id: 'h-sup', nombre: 'Combat Superiority', tipo: 'subclase', descripcion: 'You learn maneuvers that are fueled by special dice called superiority dice.' },
    hab(de('Trip Attack', v), 'h-trip'), hab(de('Precision Attack', v), 'h-prec'),
  ];
  return { ...e, personajes: e.personajes.map((x) => (x.id === p.id ? { ...x, edicion: v, clases: [{ clase: 'Guerrero', nivel: 10 }], habilidades: habs } : x)) } as Estado;
}

describe('la receta Superioridad en combate', () => {
  for (const v of ['2014', '2024'] as const) {
    it(`gasta un dado y tira la maniobra (${v})`, () => {
      const e = guerrero(v);
      const p = e.personajes[0];
      const r = recetaDe(e, p, p.habilidades!.find((h) => h.id === 'h-sup')!)!;
      expect(r).toMatchObject({ id: 'superioridad', usos: { max: 5, recarga: 'Descanso corto' } });
      expect(r.opciones!.map((o) => o.texto)).toEqual(['Trip Attack', 'Precision Attack', 'Otra maniobra']);
      const trip = r.opciones![0];
      expect(trip).toMatchObject({ dados: '1d10', tipoDados: 'dano', salvacion: { car: 'fue' } });
      const x = prepararRasgo(e, { personajeId: p.id, habilidadId: 'h-sup', opcion: 'h-trip' }, {}, () => 6);
      expect(x.ok).toBe(true);
      if (!x.ok) return;
      expect(x.plan.gasta).toBe(1);
      expect(x.plan.tarjeta.nombre).toBe('Trip Attack (Combat Superiority)');
      expect(x.plan.tarjeta.tiradas[0].tirada.dados.map((d) => d.tipo)).toEqual(['d10']);
      expect(x.plan.tarjeta.salvacion).toMatchObject({ car: 'fue', cd: expect.any(Number) });
    });
  }
});
