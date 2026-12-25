// Sculpt Spells y Potent Cantrip del mago evocador, con sus conjuros reales en las dos ediciones.
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { cambiarAutomatismo } from './automatismos';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { crearTirada, total } from './dados';
import { aLaMitad, tiradaDeEfecto } from './efectosAtaque';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { heroe } from './heroePrueba';
import { prepararDanoConjuro, prepararLanzamiento, vistaLanzamiento } from './lanzamiento';
import type { Criatura, Estado } from './tipos';

const SUB = { 2014: ['clase:wizard', 'subclase:wizard-evocation'], 2024: ['clase:wizard-2024', 'subclase:wizard-evoker-2024'] } as const;
const ficha = (actitud: Criatura['actitud'], id: string): Criatura => ({ id, nombre: id, actitud, pv: 60, ca: 12, habilidades: [], botin: [], creada: 1, actualizada: 1 });

function mesa(ed: 2014 | 2024, nivel: number, conjuro: string, conSub = true) {
  const h = rasgoDeEntrada((hechizos as unknown as EntradaConjuro[]).find((x) => x.nombre === conjuro && x.version === String(ed))!, 'h');
  let e: Estado = heroe(SUB[ed][0], nivel, conSub ? SUB[ed][1] : undefined, { espaciosUsados: [] });
  e = { ...e, bestiario: [ficha('agresiva', 'ogro'), ficha('no agresiva', 'perro')], personajes: e.personajes.map((p, i) => (i ? { ...p, pvMax: 60, pvActual: 60, efectos: [], condiciones: [], resistencias: [] } : { ...p, habilidades: [...p.habilidades!, h] })) };
  for (const id of ['ogro', 'perro']) { const r = prepararInstancias(e, id, 1, { idBase: id, ahora: 1 }); if (!r.ok) throw new Error(r.motivo); e = anadirInstancias(e, r.instancias); }
  e = cambiarAutomatismo(e, 'cadaUnoSuSalvacion', false);
  const [yo, ...party] = e.personajes.map((p) => p.id);
  const lanzar = (objetivos: string[], criaturas: string[], caras = 1) => {
    const r = prepararLanzamiento(e, { lanzadorId: yo, hechizo: h, nivel: h.conjuro!.nivel, objetivos, criaturas }, (n) => (n === 20 ? caras : 4));
    if (!r.ok) throw new Error(r.motivo);
    return r.plan;
  };
  const danos = (plan: ReturnType<typeof lanzar>) => Object.fromEntries(prepararDanoConjuro(e, { quien: yo, nombre: 'x', estilo: {} as never }, plan.tarjeta!.danoPendiente!, () => 4).golpes!.map((g) => [g.personajeId, g.n]));
  return { e, h, yo, party, ogro: 'ogro:0', perro: 'perro:0', lanzar, danos };
}

describe('Sculpt Spells', () => {
  it('Fireball no toca a los suyos (2014 y 2024); sí a los enemigos y a quien lo lanza', () => {
    for (const ed of [2014, 2024] as const) {
      const m = mesa(ed, 6, 'Fireball');
      const n = m.danos(m.lanzar([m.yo, ...m.party], [m.ogro, m.perro]));
      // Hasta 1 + 3: los tres de la party y el aliado
      for (const id of [...m.party, m.perro]) expect(n[id]).toBe(0);
      expect(n[m.ogro]).toBe(32);
      expect(n[m.yo]).toBeGreaterThan(0);
    }
  });

  it('hasta 1 + el nivel del conjuro, y solo si es de evocación y tiene el rasgo', () => {
    const uno = mesa(2024, 6, 'Thunderwave');
    const n = uno.danos(uno.lanzar(uno.party, [uno.perro]));
    expect([...uno.party, uno.perro].filter((id) => n[id] === 0)).toHaveLength(2);
    const sin = mesa(2014, 6, 'Fireball', false);
    expect(Object.values(sin.danos(sin.lanzar(sin.party, []))).every((x) => x > 0)).toBe(true);
    const otra = mesa(2014, 6, 'Hypnotic Pattern');
    expect(JSON.stringify(otra.lanzar(otra.party, []).tarjeta)).not.toContain('Sculpt Spells');
  });
});

describe('Potent Cantrip', () => {
  it('quien supera la salvación del truco recibe la mitad', () => {
    for (const ed of [2014, 2024] as const) {
      const con = mesa(ed, 6, 'Acid Splash'), sin = mesa(ed, 6, 'Acid Splash', false);
      expect(con.danos(con.lanzar([], [con.ogro], 20))[con.ogro]).toBe(4);
      expect(sin.danos(sin.lanzar([], [sin.ogro], 20))[sin.ogro]).toBe(0);
      expect(vistaLanzamiento(con.e, con.e.personajes[0], con.h, 0).lineas.join()).toContain('mitad');
    }
  });

  it('[2024] al fallar el ataque, la mitad del daño; en 2014, nada', () => {
    const ef = (ed: 2014 | 2024) => { const m = mesa(ed, 6, 'Fire Bolt'); return m.lanzar([], [m.ogro]).ataques[0].efectos ?? []; };
    expect(ef(2014)).toEqual([]);
    const [x] = ef(2024);
    expect(x).toMatchObject({ disparo: 'fallo', tipo: 'dano', formula: '2d10', mitad: true });
    const t = crearTirada({ quien: 'x', nombre: 'x', estilo: {} as never, ...tiradaDeEfecto(x)! }, (() => { const l = [6, 3]; return () => l.shift()!; })());
    expect([total(t), total(aLaMitad(t))]).toEqual([9, 4]);
  });
});
