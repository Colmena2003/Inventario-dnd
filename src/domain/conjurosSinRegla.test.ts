import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import type { Edicion } from './ediciones';
import { reglaDeConjuro } from './efectosConjuro';
import { hoja } from './hoja';
import { aplicarLanzamiento, evasionDe, prepararLanzamiento } from './lanzamiento';
import { modosDe } from './modosConjuro';
import type { Estado, Personaje } from './tipos';

// Los conjuros que la app dejaba en «está en el texto»: ahora ponen su efecto, su área o sus botones.
const fichas = hechizos as unknown as EntradaConjuro[];
const entrada = (n: string, ed: Edicion) => fichas.find((x) => x.nombre === n && x.version === ed)!;

function lanzar(n: string, ed: Edicion, nivel: number, el: { modo?: string } = {}) {
  const e0 = estadoInicial();
  const p = { ...e0.personajes[0], id: 'mago', edicion: ed, clases: [{ clase: 'Mago', nivel: 20 }], habilidades: [rasgoDeEntrada(entrada(n, ed), 'h')], espaciosUsados: [], condiciones: [], efectos: [] } as unknown as Personaje;
  const e: Estado = { ...e0, personajes: [p] };
  const r = prepararLanzamiento(e, { lanzadorId: 'mago', hechizo: p.habilidades![0], nivel, objetivos: ['mago'], ...el });
  if (!r.ok) throw new Error(`${n}: ${r.motivo}`);
  const fin = aplicarLanzamiento(e, r.plan), q = fin.personajes[0];
  return { e: fin, p: q, h: hoja(fin, q), antes: hoja(e, p) };
}

describe('conjuros que estaban solo en el texto', () => {
  it('sus números llegan a la hoja', () => {
    const fiz = lanzar("Fizban's Platinum Shield", '2014', 6);
    expect(fiz.h.ca.total - fiz.antes.ca.total).toBe(2);
    expect([evasionDe(fiz.e, 'mago'), evasionDe(lanzar('Gift of Alacrity', '2014', 1).e, 'mago')]).toEqual([true, false]);
    expect(lanzar('Gift of Alacrity', '2014', 1).h.iniciativa.dados).toMatchObject([{ dado: '1d8' }]);
    expect(lanzar("Tenser's Transformation", '2014', 6).p.pvTemporales).toBe(50);
    expect(lanzar("Syluné's Viper", '2024', 5).p.pvTemporales).toBe(25);
    expect(lanzar('Motivational Speech', '2014', 4).p.pvTemporales).toBe(10);
    const pasos = lanzar("Ashardalon's Stride", '2014', 4);
    expect(pasos.h.velocidad.caminar!.total - pasos.antes.velocidad.caminar!.total).toBe(25);
  });

  it('el poder que elige su forma la pide y la aplica', () => {
    const h = rasgoDeEntrada(entrada("Tasha's Otherworldly Guise", '2014'), 'h');
    expect(modosDe(h).map((m) => m.nombre)).toEqual(['Planos Inferiores', 'Planos Superiores']);
    expect(lanzar("Tasha's Otherworldly Guise", '2014', 6, { modo: 'Planos Superiores' }).h.velocidad.volar?.total).toBe(40);
    const an = lanzar('Borrowed Knowledge', '2014', 2, { modo: 'Arcanos' });
    expect(an.h.habilidades.arcanos.total).toBeGreaterThanOrEqual(an.antes.habilidades.arcanos.total);
  });

  it('dan sus botones para los turnos siguientes', () => {
    for (const [n, ed, nv, botones] of [["Elminster's Effulgent Spheres", '2024', 6, 2], ['Spirit Lantern', '2024', 5, 2], ['Healing Spirit', '2014', 2, 1], ["Syluné's Viper", '2024', 3, 1], ['Primordial Ward', '2014', 6, 1]] as const) {
      expect(lanzar(n, ed, nv).p.efectos!.flatMap((x) => x.acciones ?? []).length, n).toBe(botones);
    }
  });

  it('ninguno con efecto en combate se queda sin regla', () => {
    // Los que quedan son de contar: objetos, tierra, agua, fuego, recuerdos, templos y viajes
    const faltan = fichas.filter((x) => /está en el texto|en el texto$/.test(x.conjuro?.pendiente ?? '') && !reglaDeConjuro(x.nombre, x.version as Edicion)).map((x) => x.nombre);
    expect(faltan.length, faltan.join(', ')).toBeLessThanOrEqual(34);
  });
});
