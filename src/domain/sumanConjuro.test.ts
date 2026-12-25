// Los rasgos de subclase que suman a una tirada de sus conjuros, con los datos reales y en las dos ediciones; que con varios
// rayos lo lleve uno solo, y Expert Divination.
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { EFECTO_FUEGO } from './circulosDruida';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { crearTirada } from './dados';
import { heroe } from './heroePrueba';
import { aplicarLanzamiento, prepararLanzamiento, vistaLanzamiento, type EleccionLanzamiento } from './lanzamiento';
import type { EntradaRegistro, Estado, Personaje } from './tipos';
import { conUnaVez } from './unaVez';

const conjuro = (nombre: string, ed: string) => rasgoDeEntrada((hechizos as unknown as EntradaConjuro[]).find((x) => x.nombre === nombre && x.version === ed)!, `h-${nombre}`);
const edDe = (clase: string) => (clase.endsWith('-2024') ? '2024' : '2014');

function lanzar(clase: string, sub: string, nivel: number, nombre: string, mas: Partial<Personaje> = {}, el: Partial<EleccionLanzamiento> = {}) {
  const h = conjuro(nombre, edDe(clase));
  let e: Estado = heroe(clase, nivel, sub, { espaciosUsados: [], ...mas });
  e = { ...e, personajes: e.personajes.map((p, i) => (i ? { ...p, pvMax: 90, pvActual: 10 } : { ...p, int: 18, habilidades: [...p.habilidades!, h] })) };
  const [p, otro] = e.personajes;
  const r = prepararLanzamiento(e, { lanzadorId: p.id, hechizo: h, nivel: h.conjuro!.nivel, objetivos: h.conjuro!.objetivos?.tipo === 'aliado' ? [otro.id] : [], ...el }, () => 4);
  if (!r.ok) throw new Error(r.motivo);
  return { e, p, h, plan: r.plan, dano: r.plan.tarjeta?.danoPendiente?.partes[0]?.formula, siguiente: r.plan.ataques[0]?.siguiente, cura: r.plan.curas[0]?.n };
}

const ALQ = [['clase:artificer', 'subclase:artificer-alchemist-tce'], ['clase:artificer-2024', 'subclase:artificer-alchemist-2024-efa']] as const;
const ART = [['clase:artificer', 'subclase:artificer-artillerist-tce'], ['clase:artificer-2024', 'subclase:artificer-artillerist-2024-efa']] as const;

describe('Suman a una tirada del conjuro', () => {
  it.each(ALQ)('Alchemical Savant (%s): INT al ácido y a la curación, no al rayo', (c, s) => {
    expect(lanzar(c, s, 5, 'Acid Splash').dano).toBe('2d6+4');
    expect(lanzar(c, s, 5, 'Shocking Grasp').siguiente!.formula).toBe('2d8');
    const con = lanzar(c, s, 5, 'Cure Wounds').cura!, sin = lanzar(c, s, 4, 'Cure Wounds').cura!;
    expect(con - sin).toBe(4);
  });

  it('Alchemical Savant: como mínimo +1, y el necrótico solo en 2014', () => {
    expect(lanzar(...ALQ[0], 5, 'Acid Splash').plan.tarjeta!.pasivas).toContain('Alchemical Savant: +4 al daño ácido');
    const tonto = lanzar(...ALQ[0], 5, 'Acid Splash');
    const v = vistaLanzamiento({ ...tonto.e, objetos: [] }, { ...tonto.p, int: 8, efectos: [] }, tonto.h, 0);
    expect(v.pasivas).toContain('Alchemical Savant: +1 al daño ácido');
    expect(lanzar(...ALQ[0], 5, 'Chill Touch').siguiente!.formula).toMatch(/\+4$/);
    expect(lanzar(...ALQ[1], 5, 'Chill Touch').siguiente!.formula).not.toMatch(/\+/);
  });

  it.each(ART)('Arcane Firearm (%s): 1d8 más al daño de sus conjuros, no a la curación', (c, s) => {
    expect(lanzar(c, s, 5, 'Fire Bolt').siguiente!.formula).toBe('2d10+1d8');
    expect(lanzar(c, s, 4, 'Fire Bolt').siguiente!.formula).toBe('1d10');
    expect(lanzar(c, s, 5, 'Cure Wounds').cura).toBe(lanzar(c, s, 4, 'Cure Wounds').cura);
  });

  it('Spiritual Focus (2014), desde el nivel 6: 1d6 al daño o a la curación', () => {
    const b = ['clase:bard', 'subclase:bard-spirits-vrgr'] as const;
    expect(lanzar(...b, 6, 'Thunderwave').dano).toBe('2d8+1d6');
    expect(lanzar(...b, 5, 'Thunderwave').dano).toBe('2d8');
    expect(lanzar(...b, 6, 'Cure Wounds').cura! - lanzar(...b, 5, 'Cure Wounds').cura!).toBe(4);
  });

  it('Power from Beyond (2024): solo gastando un espacio', () => {
    const b = ['clase:bard-2024', 'subclase:bard-spirits-2024-rhw'] as const;
    expect(lanzar(...b, 6, 'Thunderwave').dano).toBe('2d8+1d6');
    expect(lanzar(...b, 6, 'Vicious Mockery').dano).toBe('2d6');
  });

  it('Enhanced Bond (2014): 1d8 al fuego o a la curación, con el espíritu invocado', () => {
    const d = ['clase:druid', 'subclase:druid-wildfire-tce'] as const;
    const conEspiritu = { efectos: [{ id: 'x', nombre: EFECTO_FUEGO, modificadores: [], duracion: { tipo: 'indefinida' as const } }] };
    expect(lanzar(...d, 6, 'Produce Flame', conEspiritu).siguiente!.formula).toBe('2d8+1d8');
    expect(lanzar(...d, 6, 'Produce Flame', { efectos: [] }).siguiente!.formula).toBe('2d8');
    expect(lanzar(...d, 6, 'Thunderwave', conEspiritu).dano).toBe('2d8');
    expect(lanzar(...d, 6, 'Cure Wounds', conEspiritu).cura! - lanzar(...d, 6, 'Cure Wounds', { efectos: [] }).cura!).toBe(4);
  });
});

describe('Con varios rayos, una sola tirada de daño', () => {
  it.each([['clase:wizard', 'subclase:wizard-evocation'], ['clase:wizard-2024', 'subclase:wizard-evoker-2024']])('Empowered Evocation (%s) en Scorching Ray: lo lleva el primer daño que se tire', (c, s) => {
    const { plan, e, p } = lanzar(c, s, 10, 'Scorching Ray');
    expect(plan.ataques).toHaveLength(3);
    const s0 = plan.ataques[0].siguiente!;
    expect(s0).toMatchObject({ formula: '2d6', unaVez: { suma: '+4' } });
    const tiro = (id: string, mas: Partial<Extract<EntradaRegistro, { tipo: 'tirada' }>>) => ({ id, fecha: 1, autor: 'x', quien: p.id, tipo: 'tirada', tirada: crearTirada({ quien: p.id, nombre: 'x', estilo: {} as never, seleccion: { d6: 2 }, modificador: 0, motivo: 'x' }), ...mas }) as EntradaRegistro;
    const rayos = plan.ataques.map((a, i) => tiro(`r${i}`, { siguiente: a.siguiente }));
    const con = (...l: EntradaRegistro[]): Estado => ({ ...e, registro: [...rayos, ...l] });
    expect(conUnaVez(con(), 'r0', s0).formula).toBe('2d6+4');
    // El primero falla; el segundo tira su daño y se lo lleva; el tercero, ya no
    const tras = con(tiro('d1', { respondeA: 'r1' }));
    expect(conUnaVez(tras, 'r1', s0).formula).toBe('2d6+4');
    expect(conUnaVez(tras, 'r2', s0)).toEqual({ formula: '2d6', motivo: s0.motivo });
  });

  it('Agonizing Blast sigue sumando en cada rayo', () => {
    const h = conjuro('Eldritch Blast', '2014');
    const e = heroe('clase:warlock', 5, undefined, { car: 18 });
    const p = e.personajes[0], q = { ...p, habilidades: [...p.habilidades!, h, { id: 'ab', nombre: 'Agonizing Blast', compendioId: 'opcion:agonizing-blast' }] };
    const r = prepararLanzamiento({ ...e, personajes: [q] }, { lanzadorId: p.id, hechizo: h, nivel: 0, objetivos: [] }, () => 4);
    expect(r.ok && r.plan.ataques.map((a) => [a.siguiente!.formula.replace(/\d+$/, 'N'), a.siguiente!.unaVez])).toEqual([['1d10+N', undefined], ['1d10+N', undefined]]);
  });
});

describe('Expert Divination', () => {
  it.each([['clase:wizard', 'subclase:wizard-divination'], ['clase:wizard-2024', 'subclase:wizard-diviner-2024']])('%s: recupera el espacio gastado más alto por debajo del que usa', (c, s) => {
    const x = lanzar(c, s, 6, 'Clairvoyance', { espaciosUsados: [2, 1, 0] });
    expect(x.plan.recupera).toBe(2);
    expect(aplicarLanzamiento(x.e, x.plan).personajes[0].espaciosUsados!.slice(0, 3)).toEqual([2, 0, 1]);
    expect(x.plan.tarjeta!.pasivas).toContain('Expert Divination: recuperas un espacio de nivel 2');
    expect(lanzar(c, s, 6, 'Clairvoyance', { espaciosUsados: [0, 0, 1] }).plan.recupera).toBeUndefined();
    expect(lanzar(c, s, 6, 'Fireball', { espaciosUsados: [2, 1, 0] }).plan.recupera).toBeUndefined();
    expect(lanzar(c, s, 5, 'Clairvoyance', { espaciosUsados: [2, 1, 0] }).plan.recupera).toBeUndefined();
  });
});
