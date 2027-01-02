// Los poderes de objetos mágicos que se lanzan contra otros y los que devuelven el golpe, con los objetos reales de las dos ediciones.
import { describe, expect, it } from 'vitest';
import magicos from '../data/compendio/magicos.json';
import { aplicarAccion } from './acciones';
import { cambiarAutomatismo } from './automatismos';
import { danoMagico } from './aplicar';
import { objetoDeEntrada, type EntradaObjeto } from './compendio';
import { rasgoDe } from './conjurosObjeto';
import { armasContra, contraataquesDe } from './contraataque';
import type { Edicion } from './ediciones';
import { habilidadesDeObjetos, poderLanzable } from './habilidadesObjeto';
import { heroe } from './heroePrueba';
import { prepararLanzamiento, type EleccionLanzamiento } from './lanzamiento';
import { comoLanzable, poderesConRegla } from './poderesLanzables';
import { norm } from './texto';
import type { Estado } from './tipos';

const TODO = magicos as unknown as (EntradaObjeto & { version: Edicion })[];

function mesa(nombre: string, ed: Edicion, poder?: RegExp) {
  const e0 = heroe(ed === '2024' ? 'clase:fighter-2024' : 'clase:fighter', 5), entrada = TODO.find((x) => x.nombre === nombre && x.version === ed)!;
  expect(entrada, `${nombre} ${ed}`).toBeTruthy();
  const o = { ...objetoDeEntrada(entrada, { tipo: 'personaje', id: e0.personajes[0].id }), id: 'o1', sintonizado: true, funcionaSinEquipar: true, ...(entrada.objeto?.tipo === 'arma' ? { equipadoEn: { ranura: 'cuerpoACuerpo', indice: 0 } } : {}) };
  const e = cambiarAutomatismo({ ...e0, registro: [], objetos: [o], instancias: ['a', 'b'].map((id) => ({ id, nombre: id, pvActual: 200, pvMax: 200, condiciones: [], ca: 12 })) } as unknown as Estado, 'cadaUnoSuSalvacion', false);
  const p = e.personajes[0];
  const h = habilidadesDeObjetos(e, p).filter((x) => !poder || poder.test(norm(x.nombre))).map((x) => poderLanzable(e, p.id, x)).find((x) => x);
  const lanzar = (dado: number, x: Partial<EleccionLanzamiento> = {}) => {
    const r = prepararLanzamiento(e, { lanzadorId: p.id, hechizo: h!, nivel: 0, objetivos: [], criaturas: ['a'], ...x }, () => dado);
    if (!r.ok) throw new Error(r.motivo);
    return r.plan;
  };
  const tras = (dado: number, x?: Partial<EleccionLanzamiento>) => aplicarAccion(e, { tipo: 'lanzar-hechizo', plan: lanzar(dado, x), id: 'x', fecha: 1, quien: { rol: { tipo: 'dm' }, actor: 'DM' } } as never);
  const malo = (r: Estado) => r.instancias!.find((x) => x.id === 'a')!;
  return { e, p, h: h!, lanzar, tras, malo };
}

describe('Los poderes que se lanzan', () => {
  // Cada entrada de la tabla es un poder que existe, y cada objeto que lo trae se puede lanzar de verdad
  const filas = TODO.flatMap((o) => (o.objeto?.habilidades ?? []).flatMap((h) => { const x = comoLanzable(h as never, o.nombre); return x ? [{ o, h, x }] : []; }));
  it('toda la tabla sale en el compendio', () => {
    const hay = new Set(filas.flatMap((f) => [norm(f.h.nombre), norm(f.x.nombre)]).map((n) => n.replace(/[’`]/g, "'")));
    expect(poderesConRegla().filter((k) => !hay.has(k) && k !== 'radiant weapon')).toEqual([]);
  });
  it('todos se pueden lanzar: tienen salvación, daño, ataque o un efecto seguro', () => {
    const mal: string[] = [];
    for (const { o, h } of filas) {
      const m = mesa(o.nombre, o.version, new RegExp(`^${norm(h.nombre).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`));
      const t = m.h.conjuro!.objetivos!.tipo;
      try {
        const plan = m.lanzar(1, t === 'yo' || t === 'aliado' ? { objetivos: [m.p.id], criaturas: [] } : {});
        if (t !== 'yo' && t !== 'aliado' && !m.h.salvacion && !m.h.tiradas?.length && !/Repulsion/.test(h.nombre)) mal.push(`${o.nombre} ${o.version} · ${h.nombre}: no hace nada`);
        if (!plan) mal.push(o.nombre);
      } catch (x) { mal.push(`${o.nombre} ${o.version} · ${h.nombre}: ${(x as Error).message}`); }
    }
    expect(mal).toEqual([]);
    expect(filas.length).toBe(99);
  }, 60_000);

  it.each(['2014', '2024'] as const)('[%s] Wand of Paralysis: 60 pies, CON CD 15, paralizado un minuto y gasta una carga', (ed) => {
    const m = mesa('Wand of Paralysis', ed);
    expect(m.h.conjuro).toMatchObject({ equipo: 'magico', innato: true, alcancePies: { tipo: 'distancia', pies: 60 } });
    expect(m.h.salvacion).toMatchObject({ car: 'con', cd: 15 });
    const r = m.tras(1);
    expect(m.malo(r).condiciones).toContain('Paralizado');
    expect(r.objetos[0].cargas).toBe(m.e.objetos[0].cargas! - 1);
    expect(m.malo(m.tras(20)).condiciones).not.toContain('Paralizado');
  });
  it.each(['2014', '2024'] as const)('[%s] Horn of Blasting: un cono de 30 pies, 5d6 de trueno y ensordecido', (ed) => {
    const m = mesa('Horn of Blasting', ed);
    expect(m.h.conjuro!.alcancePies).toEqual({ tipo: 'personal', area: { forma: 'cono', pies: 30 } });
    expect(m.h.tiradas).toEqual([expect.objectContaining({ tipo: 'dano', formula: ed === '2014' ? '5d6' : '5d8' })]);
    expect(m.malo(m.tras(1)).condiciones).toContain('Ensordecido');
  });
  it('su daño es mágico, y no cuenta como conjuro', () => {
    const m = mesa('Wand of Paralysis', '2024'), tarjeta = m.lanzar(1).tarjeta!;
    expect(tarjeta.equipo).toBe('magico');
    expect(danoMagico({ ...m.e, registro: [{ id: 'x', fecha: 1, autor: 'a', quien: 'dm', tipo: 'lanzamiento', lanzamiento: tarjeta }] } as never, 'x')).toBe(true);
  });
  it('Thunderclap de un bastón es el del bastón, no el truco', () => {
    const m = mesa('Staff of Thunder and Lightning', '2014', /^thunderclap$/);
    expect(m.h.nombre).toBe('Thunderclap [Staff of Thunder and Lightning]');
    expect(m.h.conjuro!.alcancePies).toEqual({ tipo: 'personal', area: { forma: 'emanacion', pies: 60 } });
    expect(m.malo(m.tras(1)).condiciones).toContain('Ensordecido');
  });
  it('el objeto que se gasta se va de la mochila', () => {
    const r = mesa('Bead of Force', '2014').tras(1);
    expect(r.objetos[0]?.cantidad ?? 0).toBe(0);
  });
});

describe('Los que devuelven el golpe', () => {
  const golpe = (fecha = 1) => ({ id: 'g', fecha, autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: { criatura: 'a', nombre: 'Garra', ataques: [{ actorId: '', impacta: true, cac: true }] } });
  const con = (nombre: string, ed: Edicion) => {
    const m = mesa(nombre, ed), g = golpe(); g.lanzamiento.ataques[0].actorId = m.p.id;
    const l = contraataquesDe(m.e, m.p.id, g as never, 2);
    return { ...m, l };
  };
  it.each([['Sword of Answering', '2024'], ['Sword of Answering (Answerer)', '2014'], ["Ruin's Wake (Dormant)", '2014'], ["Ruin's Wake (Exalted)", '2014']] as const)('%s (%s): un ataque con esa arma y con ventaja', (n, ed) => {
    const { l, e, p } = con(n, ed);
    expect(l).toHaveLength(1);
    const a = armasContra(e, p, l[0]);
    expect(a.map((x) => [x.objeto.id, x.modoBase])).toEqual([['o1', 'ventaja']]);
  });
  it('Khrusor ciega al impactar', () => {
    const { l, e, p } = con('Khrusor, Spear of Heliod', '2014');
    expect(armasContra(e, p, l[0])[0].efectos).toContainEqual(expect.objectContaining({ condicion: 'Cegado', dura: 'inicioSuyo' }));
  });
  it.each([
    ['Rod of Retribution', '2014', '2d10'], ['Sapphire Buckler', '2014', '2d6'], ['Shield of the Uven Rune', '2014', '3d6'],
    ['The Bloody End (Awakened)', '2014', '1d6'], ['The Bloody End (Exalted)', '2014', '2d6'], ['Dazzling Weapon', '2024', undefined], ['Repulsion Shield', '2024', undefined],
  ] as const)('%s (%s): se lanza contra quien ha golpeado, %s', (n, ed, dados) => {
    const { l, e, p } = con(n, ed);
    expect(l).toHaveLength(1);
    expect(l[0].habilidad.tiradas?.[0]?.formula).toBe(dados);
    const h = rasgoDe(e, p, l[0].habilidad.id)!, r = prepararLanzamiento(e, { lanzadorId: p.id, hechizo: h, nivel: 0, objetivos: [], criaturas: ['a'] }, () => 1);
    expect(r.ok).toBe(true);
    if (r.ok && n === 'Repulsion Shield') expect(JSON.stringify(r.plan)).toContain('empuje');
  });
});
