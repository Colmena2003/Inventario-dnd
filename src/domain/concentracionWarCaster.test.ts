import { describe, expect, it } from 'vitest';
import dotes from '../data/compendio/dotes.json';
import opciones from '../data/compendio/opciones.json';
import { estadoInicial } from '../data/semilla';
import { hoja, salvacionConcentracion } from './hoja';
import type { HabilidadPj, Modificador, Personaje } from './tipos';

// [2014] War Caster: «You have advantage on Constitution saving throws that you make to maintain your concentration on a
// spell when you take damage». [2024] «You have Advantage on Constitution saving throws that you make to maintain
// Concentration». Eldritch Mind (invocación, 2014 y 2024), lo mismo. Solo en la de concentración, no en las demás de CON.
const e0 = estadoInicial();
const conRasgo = (id: string, nombre: string, mods: Modificador[]) => {
  const h: HabilidadPj = { id: 'h1', nombre, tipo: 'dote', compendioId: id, modificadores: mods };
  const p: Personaje = { ...e0.personajes[0], habilidades: [h], efectos: [] };
  return { e: { ...e0, personajes: [p, ...e0.personajes.slice(1)] }, p };
};
const delCompendio = (lista: { id: string; modificadores?: unknown[] }[], id: string) => lista.find((x) => x.id === id)!.modificadores as Modificador[];

describe('ventaja en la salvación de concentración', () => {
  for (const [lista, id, nombre] of [[dotes, 'dote:war-caster', 'War Caster'], [dotes, 'dote:war-caster-2024', 'War Caster']] as const) {
    it(`${id}: la salvación de concentración sale con ventaja; las demás de CON, no`, () => {
      const { e, p } = conRasgo(id, nombre, delCompendio(lista as never, id));
      const h = hoja(e, p);
      expect(salvacionConcentracion(p, h).vent).toContain(nombre);
      expect(h.salvaciones.con.vent ?? []).not.toContain(nombre);
    });
  }

  it('Eldritch Mind (invocación) también', () => {
    const em = (opciones as { id: string; nombre: string; modificadores?: unknown[] }[]).find((x) => x.nombre === 'Eldritch Mind')!;
    const { e, p } = conRasgo(em.id, em.nombre, em.modificadores as Modificador[]);
    expect(salvacionConcentracion(p, hoja(e, p)).vent).toContain('Eldritch Mind');
  });

  it('un War Caster guardado hace meses (sin aplicaA) también tiene la ventaja', () => {
    const { e, p } = conRasgo('dote:war-caster', 'War Caster', [{ objetivo: 'ventaja', texto: 'salvaciones de CON para mantener la concentración' }]);
    expect(salvacionConcentracion(p, hoja(e, p)).vent).toContain('War Caster');
  });
});
