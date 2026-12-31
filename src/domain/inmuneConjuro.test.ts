// Shield y el Brooch of Shielding contra Magic Missile (auditoría de combate 2026-12-31, inmuneConjuro.ts).
//   [2014] Shield: «you take no damage from magic missile» · [2024] Shield: «you take no damage from Magic Missile»
//   [2014] Brooch of Shielding: «resistance to force damage, and you have immunity to damage from the magic missile spell»
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { cambiarAutomatismo } from './automatismos';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { prepararDanoConjuro, prepararLanzamiento } from './lanzamiento';
import { aplicar, previa } from './aplicar';
import { protegidoDeConjuro } from './inmuneConjuro';
import type { Criatura, EfectoTemporal, EntradaRegistro, Estado, Objeto } from './tipos';

const conjuro = (nombre: string, ed: 2014 | 2024) => (hechizos as unknown as EntradaConjuro[]).find((x) => x.nombre === nombre && x.version === String(ed))!;
/** El efecto de Shield tal como lo deja el compendio de esa edición (+5 CA y la nota). */
const escudo = (ed: 2014 | 2024): EfectoTemporal => ({ id: 'ef-shield', ...conjuro('Shield', ed).conjuro.efecto!, duracion: { tipo: 'tiempo', segundos: 6 } } as EfectoTemporal);
const ogro: Criatura = { id: 'ogro', nombre: 'Ogro', actitud: 'agresiva', pv: 60, ca: 12, habilidades: [], botin: [], creada: 1, actualizada: 1 };

function mesa(ed: 2014 | 2024) {
  const h = rasgoDeEntrada(conjuro('Magic Missile', ed), 'h-mm');
  let e: Estado = heroe(ed === 2014 ? 'clase:wizard' : 'clase:wizard-2024', 5, undefined, { espaciosUsados: [] });
  e = { ...e, bestiario: [ogro], personajes: e.personajes.map((p, i) => (i ? { ...p, pvMax: 60, pvActual: 60, efectos: [], condiciones: [], resistencias: [] } : { ...p, habilidades: [...p.habilidades!, h] })) };
  const r = prepararInstancias(e, 'ogro', 1, { idBase: 'ogro', ahora: 1 });
  if (!r.ok) throw new Error(r.motivo);
  e = cambiarAutomatismo(anadirInstancias(e, r.instancias), 'cadaUnoSuSalvacion', false);
  const [yo, otra, tercera] = e.personajes.map((p) => p.id);
  const danos = (est: Estado, objetivos: string[], criaturas: string[] = []) => {
    const l = prepararLanzamiento(est, { lanzadorId: yo, hechizo: h, nivel: 1, objetivos, criaturas }, () => 4);
    if (!l.ok) throw new Error(l.motivo);
    return Object.fromEntries(prepararDanoConjuro(est, { quien: yo, nombre: 'x', estilo: {} as never }, l.plan.tarjeta!.danoPendiente!, () => 4).golpes!.map((g) => [g.personajeId, g.n]));
  };
  return { e, yo, otra, tercera, danos };
}

describe('Magic Missile contra Shield', () => {
  it('con Shield puesto no hace daño al aplicarlo (2014 y 2024); a quien no lo lleva, sí', () => {
    for (const ed of [2014, 2024] as const) {
      const m = mesa(ed);
      const lanz = { id: 'r-mm', fecha: 1, autor: 'Mago', tipo: 'lanzamiento', lanzamiento: { nombre: 'Magic Missile' } } as unknown as EntradaRegistro;
      const tir = { id: 'r-dano', fecha: 1, autor: 'Mago', tipo: 'tirada', respondeA: 'r-mm', tirada: { id: 't', fecha: 1, quien: m.yo, nombre: 'Mago', estilo: {} as never, dados: [{ tipo: 'd4', valor: 4 }], modificador: 3 } } as unknown as EntradaRegistro;
      const e: Estado = { ...m.e, registro: [lanz, tir], personajes: m.e.personajes.map((p) => (p.id === m.otra ? { ...p, efectos: [escudo(ed)] } : p)) };
      expect(protegidoDeConjuro(e, m.otra, 'Magic Missile')).toBe('Shield');
      expect(previa(e, m.otra, 10, { tipoDano: 'fuerza', respondeA: 'r-dano' })?.hecho).toBe(0);
      expect(previa(e, m.tercera, 10, { tipoDano: 'fuerza', respondeA: 'r-dano' })?.hecho).toBe(10);
      const r = aplicar(e, { id: 'ap', fecha: 2, autor: 'DM', tipo: 'aplicacion', respondeA: 'r-dano' } as never, { respondeA: 'r-dano', tipoDano: 'fuerza', objetivos: [{ id: m.otra, cantidad: 10 }, { id: m.tercera, cantidad: 10 }] });
      expect(r.personajes.find((p) => p.id === m.otra)!.pvActual).toBe(60);
      expect(r.personajes.find((p) => p.id === m.tercera)!.pvActual).toBe(50);
    }
  });

  it('una criatura con Shield (el mago del bestiario) tampoco recibe daño', () => {
    const m = mesa(2014);
    const e = { ...m.e, instancias: m.e.instancias!.map((i) => ({ ...i, efectos: [escudo(2014)] })) };
    expect(m.danos(e, [], ['ogro:0'])['ogro:0']).toBe(0);
    expect(m.danos(m.e, [], ['ogro:0'])['ogro:0']).toBeGreaterThan(0);
  });

  it('Shield no protege de otros conjuros', () => {
    const m = mesa(2024);
    const e = { ...m.e, personajes: m.e.personajes.map((p) => (p.id === m.otra ? { ...p, efectos: [escudo(2024)] } : p)) };
    expect(protegidoDeConjuro(e, m.otra, 'Fire Bolt')).toBeNull();
  });

  it('el Brooch of Shielding: inmune a Magic Missile y resistencia a fuerza', () => {
    const m = mesa(2014);
    const broche: Objeto = { id: 'o-broche', nombre: 'Brooch of Shielding', icono: 'ring', categoria: 'Varios', rareza: 'poco común', cantidad: 1, pesoKg: 0, valorPo: 0,
      propietario: { tipo: 'personaje', id: m.otra }, equipadoEn: { ranura: 'amuleto', indice: 0 }, requiereSintonizacion: true, sintonizado: true, compendioId: 'magico:brooch-of-shielding' } as Objeto;
    const e = { ...m.e, objetos: [...m.e.objetos, broche] };
    expect(protegidoDeConjuro(e, m.otra, 'Magic Missile')).toBe('Brooch of Shielding');
    expect(hoja(e, e.personajes.find((p) => p.id === m.otra)!).resistencias.map((x) => x.texto ?? x)).toContain('fuerza');
    expect(previa(e, m.otra, 10, { tipoDano: 'fuerza' })?.hecho).toBe(5); // sin conjuro: solo la resistencia
  });
});
