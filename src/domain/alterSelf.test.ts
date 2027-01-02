// Alter Self en la hoja, Wondrous Alteration (mago transmutador de 2024) y Mantle of Whispers (bardo de los susurros, 2014).
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { heroe } from './heroePrueba';
import { hoja, salvacionConcentracion } from './hoja';
import { aplicarLanzamiento, prepararLanzamiento } from './lanzamiento';
import { aplicarRasgo, prepararRasgo, recetaDe, type EleccionRasgo } from './rasgosAuto';
import type { Estado, HabilidadPj } from './tipos';

const alter = (v: '2014' | '2024') => rasgoDeEntrada((hechizos as unknown as EntradaConjuro[]).find((x) => x.nombre === 'Alter Self' && x.version === v)!, 'alter');
function lanzado(v: '2014' | '2024', modo: string, rasgos: string[] = []) {
  const e0 = heroe(v === '2014' ? 'clase:wizard' : 'clase:wizard-2024', 5, undefined, { int: 18, fue: 10, des: 10 }), h = alter(v);
  const e: Estado = { ...e0, objetos: [], personajes: e0.personajes.map((p, i) => (i ? p : { ...p, condiciones: [], agotamiento: 0, efectos: [], espaciosUsados: [], habilidades: [h, ...rasgos.map((n, j) => ({ id: `r${j}`, nombre: n, tipo: 'subclase' } as HabilidadPj))] })) };
  const id = e.personajes[0].id, r = prepararLanzamiento(e, { lanzadorId: id, hechizo: h, nivel: 2, objetivos: [id], modo, ...(modo === 'Armas naturales' ? { elegido: 'perforante' } : {}) }, () => 3);
  if (!r.ok) throw new Error(r.motivo);
  const f = aplicarLanzamiento(e, r.plan);
  return hoja(f, f.personajes[0]);
}

describe('Alter Self', () => {
  it.each(['2014', '2024'] as const)('[%s] Adaptación acuática: nada a su velocidad', (v) => {
    const h = lanzado(v, 'Adaptación acuática');
    expect(h.velocidad.nadar.total).toBe(h.velocidad.caminar.total);
  });
  it('[2014] Armas naturales: 1d6 del tipo elegido, con Fuerza y +1', () => {
    expect(lanzado('2014', 'Armas naturales').desarmado).toMatchObject({ dado: '1d6', tipo: 'perforante', car: 'fue', dano: '1d6+1', bono: { total: 4 } });
  });
  it('[2024] Armas naturales: con la característica de lanzamiento, sin +1', () => {
    expect(lanzado('2024', 'Armas naturales').desarmado).toMatchObject({ dado: '1d6', tipo: 'perforante', car: 'int', dano: '1d6+4', bono: { total: 7 } });
  });
  it('[2024] Wondrous Alteration: 2d6 y ventaja para concentrarse; con otro aspecto, ventaja en Engaño', () => {
    const h = lanzado('2024', 'Armas naturales', ['Wondrous Alteration']);
    expect(h.desarmado.dado).toBe('2d6');
    expect(salvacionConcentracion(h.p, h).vent).toEqual(['Wondrous Alteration']);
    expect(lanzado('2024', 'Cambiar de aspecto', ['Wondrous Alteration']).habilidades.engano.vent).toEqual(['Wondrous Alteration']);
    expect(lanzado('2024', 'Cambiar de aspecto').habilidades.engano.vent ?? []).toEqual([]);
  });
});

it('Mantle of Whispers [XGE 2014]: se captura la sombra con la reacción y después se usa', () => {
  let e = heroe('clase:bard', 6, 'subclase:bard-whispers-xge');
  const p = () => e.personajes[0], h = () => p().habilidades!.find((x) => x.nombre === 'Mantle of Whispers')!;
  const usa = (opcionId: string) => { const r = prepararRasgo(e, { personajeId: p().id, habilidadId: h().id, opcion: opcionId } as EleccionRasgo); if (!r.ok) throw new Error(r.motivo); e = aplicarRasgo(e, r.plan); };
  expect(() => usa('usar')).toThrow(/Captura antes/);
  usa('capturar');
  expect(recetaDe(e, p(), h())!.opciones![0].id).toBe('usar');
  usa('usar');
  expect(p().efectos!.map((x) => x.nombre)).toEqual(expect.arrayContaining(['Mantle of Whispers']));
  expect(p().efectos!.some((x) => x.nombre === 'Sombra capturada')).toBe(false);
});
