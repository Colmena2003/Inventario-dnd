// Efectos que duran e invocaciones (revisión de reglas 2026-12-25)
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { migrar } from './objetos';
import hechizos from '../data/compendio/hechizos.json';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { accionesActivas } from './accionesActivas';
import { actorDe } from './actor';
import { aplicarLanzamiento, prepararLanzamiento } from './lanzamiento';
import { terminarConcentracion } from './uso';
import type { Edicion } from './ediciones';
import type { Estado, HabilidadPj, Instancia, Personaje } from './tipos';

const e0: Estado = migrar(estadoInicial());
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm));

/** El primer personaje con un efecto y una condición «hasta el final de su próximo turno». */
function conTurnos(e: Estado): Estado {
  const p = e.personajes[0];
  return {
    ...e,
    personajes: e.personajes.map((x) => x.id !== p.id ? x : {
      ...x,
      efectos: [{ id: 'ef-t', nombre: 'Color Spray', modificadores: [], duracion: { tipo: 'turno', momento: 'fin' } }],
      condiciones: ['Cegado'],
      detalleCondiciones: { cegado: { desde: 0, fuente: 'Color Spray', duracion: { tipo: 'turno', momento: 'fin' } } },
    }),
  };
}

describe('los efectos «hasta su próximo turno» fuera de combate', () => {
  it('acaban al terminar el combate', () => {
    const enCombate: Estado = { ...conTurnos(e0), encuentro: { activo: true, ronda: 2, turno: null, orden: [] } as unknown as Estado['encuentro'] };
    const e = hacer(enCombate, { tipo: 'terminar-combate' });
    expect(e.encuentro).toBeUndefined();
    const p = e.personajes[0];
    expect(p.efectos ?? []).toHaveLength(0);
    expect(p.condiciones).not.toContain('Cegado');
  });

  it('acaban al pasar una ronda o más fuera de combate', () => {
    const e = hacer(conTurnos(e0), { tipo: 'pasar-tiempo', segundos: 3600 });
    expect(e.personajes[0].efectos ?? []).toHaveLength(0);
    expect(e.personajes[0].condiciones).not.toContain('Cegado');
  });

  it('menos de una ronda no basta', () => {
    const e = hacer(conTurnos(e0), { tipo: 'pasar-tiempo', segundos: 3 });
    expect(e.personajes[0].efectos ?? []).toHaveLength(1);
    expect(e.personajes[0].condiciones).toContain('Cegado');
  });
});

// ── Mover la marca (Hunter's Mark, Hex) ──────────────────────────────

function mesaMarca(nombre: string, ed: Edicion): Estado {
  const f = (hechizos as unknown as EntradaConjuro[]).find((x) => x.nombre === nombre && x.version === ed)!;
  const h = rasgoDeEntrada(f, 'h-marca');
  const base = estadoInicial();
  const pj: Personaje = { ...base.personajes[0], id: 'exp', edicion: ed, clases: [{ clase: 'Explorador', nivel: 9 }], sab: 16, caracteristicaConjuros: 'sab', espaciosMax: undefined, espaciosUsados: [], efectos: [], habilidades: [h], condiciones: [], agotamiento: 0, pvActual: 60 };
  const orco = (id: string) => ({ id, nombre: id, pvActual: 15, pvMax: 15, condiciones: [], criaturaId: 'c-orco' }) as unknown as Instancia;
  const c = { id: 'c-orco', nombre: 'Orco', actitud: 'agresiva', tipo: 'humanoid', ca: 13, pv: 15, velocidad: '30 pies', salvaciones: '', habilidades: [], botin: [], creada: 1, actualizada: 1 };
  return { ...base, party: { ...base.party, reglas: { ...base.party.reglas, edicion: ed } }, personajes: [pj], objetos: [], instancias: [orco('o1'), orco('o2')], bestiario: [c] as unknown as Estado['bestiario'], registro: [] };
}
const lanzar = (e: Estado, h: HabilidadPj, criatura: string) => {
  const r = prepararLanzamiento(e, { lanzadorId: 'exp', hechizo: h, nivel: h.conjuro!.nivel || 1, objetivos: [], criaturas: [criatura], ...(h.conjuro?.elige ? { elegido: 'Fuerza' } : {}) }, () => 10);
  if (!r.ok) throw new Error(r.motivo);
  return aplicarLanzamiento(e, r.plan);
};
const marcas = (e: Estado, id: string) => (actorDe(e, id)?.efectos ?? []).filter((x) => x.lanzadorId === 'exp').map((x) => x.nombre);

describe('mover la marca de Hunter\'s Mark y Hex', () => {
  for (const [nombre, ed] of [["Hunter's Mark", '2014'], ["Hunter's Mark", '2024'], ['Hex', '2014'], ['Hex', '2024']] as const) {
    it(`${nombre} ${ed}: con una acción adicional, cuando el marcado cae a 0 PV, pasa a otro; se va con la concentración`, () => {
      const e0 = mesaMarca(nombre, ed);
      const e1 = lanzar(e0, e0.personajes[0].habilidades![0], 'o1');
      expect(marcas(e1, 'o1')).toEqual([nombre]);
      const mover = accionesActivas(e1.personajes[0]).find((h) => /marca|maldecir/i.test(h.nombre));
      expect(mover?.coste).toBe('Acción adicional');
      // Con el marcado en pie, no
      expect(prepararLanzamiento(e1, { lanzadorId: 'exp', hechizo: mover!, nivel: mover!.conjuro!.nivel, objetivos: [], criaturas: ['o2'] }).ok).toBe(false);
      const caido: Estado = { ...e1, instancias: e1.instancias!.map((i) => (i.id === 'o1' ? { ...i, pvActual: 0 } : i)) };
      const e2 = lanzar(caido, mover!, 'o2');
      expect(marcas(e2, 'o1')).toEqual([]);
      expect(marcas(e2, 'o2')).toEqual([nombre]);
      expect(marcas(terminarConcentracion(e2, 'exp'), 'o2')).toEqual([]);
    });
  }
});
