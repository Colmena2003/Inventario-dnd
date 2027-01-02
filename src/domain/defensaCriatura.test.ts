// Lo que protege a una criatura por sus rasgos, con las fichas reales: a quién se ataca con desventaja y cuándo deja de estarlo, a quién no le
// hace nada un conjuro, y los golpes con condición que faltaban (Skewer, Rolling Charge, Freeze).
import { describe, expect, it } from 'vitest';
import bestias from '../data/criaturas/bestias.json';
import conjuradas from '../data/criaturas/conjuradas.json';
import manual from '../data/criaturas/manual.json';
import hechizos from '../data/compendio/hechizos.json';
import { aplicarAccion } from './acciones';
import { actorDe, danarAjustado } from './actor';
import { contraObjetivo } from './apuntar';
import { aplicarAtaqueCriatura, prepararAtaqueCriatura } from './ataqueCriatura';
import { cambiarAutomatismo } from './automatismos';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { ESTILO_DM } from './dados';
import { conRepresalias } from './devolverGolpe';
import { embestidaDe } from './golpeTexto';
import { heroe } from './heroePrueba';
import { prepararLanzamiento } from './lanzamiento';
import { probabilidadConjuro } from './probabilidadConjuro';
import { crearEntrada } from './registro';
import type { Criatura, EntradaRegistro, Estado } from './tipos';

type Ed = '2014' | '2024';
const bichos = ([manual, bestias, conjuradas] as unknown as { edicion: string; ficha: Criatura }[][]).flat();
const DM = { rol: { tipo: 'dm' }, actor: 'DM' };
const conjuro = (nombre: string, ed: Ed) => rasgoDeEntrada((hechizos as unknown as EntradaConjuro[]).find((x) => x.nombre === nombre && x.version === ed)!, nombre);

function mesa(nombre: string, ed: Ed, sabe: string[] = [], lejos = 1, combate = true): Estado {
  const e0 = heroe(ed === '2024' ? 'clase:wizard-2024' : 'clase:wizard', 20), p = e0.personajes[0];
  const c = bichos.find((x) => x.ficha.nombre === nombre && x.edicion === ed)!.ficha;
  return cambiarAutomatismo({
    ...e0, party: { ...e0.party, reglas: { ...e0.party?.reglas, edicion: ed } }, registro: [], mesa: { activa: 's' }, bestiario: [{ ...c, id: 'c1', creada: 1, actualizada: 1 }],
    personajes: [{ ...p, id: 'pj', agotamiento: 0, espaciosUsados: [], efectos: [], condiciones: [], habilidades: sabe.map((x) => conjuro(x, ed)) }],
    instancias: [{ id: 'a', nombre, criaturaId: 'c1', pvActual: 90, pvMax: 90, condiciones: [], creada: 0 }],
    escenas: [{ id: 's', nombre: 's', ancho: 80, alto: 50 }], fichas: [{ id: 'f-pj', escenaId: 's', actorId: 'pj', x: 0, y: 0 }, { id: 'f-a', escenaId: 's', actorId: 'a', x: lejos, y: 0 }],
    ...(combate ? { encuentro: { activo: true, ronda: 1, turno: 'pj', turnoDesde: 7, orden: [{ id: 'pj', tipo: 'personaje', iniciativa: 10, desempate: 0 }, { id: 'a', tipo: 'criatura', iniciativa: 5, desempate: 0 }] } } : {}),
  } as unknown as Estado, 'cadaUnoSuSalvacion', false);
}
const desv = (e: Estado, o: object = {}) => contraObjetivo(e, 'a', { cac: true, atacante: 'pj', ...o }).desv;
const con = (e: Estado, condiciones: string[]): Estado => ({ ...e, instancias: e.instancias!.map((i) => ({ ...i, condiciones })) }) as Estado;
let n = 0;
const pasaTurno = (e: Estado) => aplicarAccion(e, { tipo: 'cambiar-turno', dir: 1, desde: e.encuentro!.turno, id: `t${++n}`, fecha: 100 + n, quien: DM } as never);

describe('se la ataca con desventaja', () => {
  it.each([['Displacer Beast', '2014', 'Displacement'], ['Displacer Beast', '2024', 'Displacement'], ['Quickling', '2014', 'Blurred Movement'], ['Harvester Devil', '2024', 'Diabolic Ward']] as const)('%s (%s)', (c, ed, rasgo) => {
    const e = mesa(c, ed);
    expect(desv(e)).toContain(rasgo);
    expect(desv(e, { conjuro: true })).toContain(rasgo);
    if (c !== 'Harvester Devil') expect(desv(con(e, ['incapacitado']))).not.toContain(rasgo);
  });
  it('con velocidad 0 se le ve si su texto lo dice: displacer beast de 2014 y quickling, no el de 2024', () => {
    expect(desv(con(mesa('Displacer Beast', '2014'), ['apresado']))).not.toContain('Displacement');
    expect(desv(con(mesa('Quickling', '2014'), ['apresado']))).not.toContain('Blurred Movement');
    expect(desv(con(mesa('Displacer Beast', '2024'), ['apresado']))).toContain('Displacement');
  });
  it('Flail Snail: solo los ataques de conjuro', () => {
    expect(desv(mesa('Flail Snail', '2014'), { conjuro: true })).toContain('Antimagic Shell');
    expect(desv(mesa('Flail Snail', '2014'))).toEqual([]);
  });
  const golpe = (d20: number): EntradaRegistro => crearEntrada({
    autor: 'x', quien: 'pj', tipo: 'tirada', id: `g${++n}`, objetivos: ['a'], ataque: { personajeId: 'pj', objetoId: 'o', ranura: 'cuerpoACuerpo', indice: 0 },
    tirada: { id: 't', quien: 'pj', nombre: 'x', estilo: ESTILO_DM, fecha: 1, dados: [{ tipo: 'd20', valor: d20 }], modificador: 0, motivo: 'Espada · ataque' },
  } as never);
  const ataca = (e: Estado, d20: number) => { const x = conRepresalias(e, golpe(d20)); return aplicarAccion(e, { tipo: 'anotar-tirada', entrada: x, tirada: (x as { tirada: unknown }).tirada, id: x.id, fecha: 1, quien: DM } as never); };
  it('[2014] el golpe que le da la deja a la vista hasta el final de su próximo turno; el fallo, no', () => {
    const e = mesa('Displacer Beast', '2014');
    expect(desv(ataca(e, 2))).toContain('Displacement');
    const dado = ataca(e, 20), suTurno = pasaTurno(dado), despues = pasaTurno(suTurno);
    expect(desv(dado)).not.toContain('Displacement');
    expect(desv(suTurno)).not.toContain('Displacement');
    expect(desv(despues)).toContain('Displacement');
    expect(desv(ataca(mesa('Displacer Beast', '2024'), 20))).toContain('Displacement');
  });
  it('[2024] Diabolic Ward se apaga al atacar, hasta el inicio de su siguiente turno', () => {
    const e = pasaTurno(mesa('Harvester Devil', '2024')), h = e.bestiario![0].habilidades.find((x) => x.ataque?.tirada)!;
    const r = prepararAtaqueCriatura(e, { instanciaId: 'a', habilidadId: h.id, objetivos: ['pj'] }, () => 3);
    if (!r.ok) throw new Error(r.motivo);
    const tras = aplicarAtaqueCriatura(e, r.plan, crearEntrada({ autor: 'DM', tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta, id: 'h1' } as never));
    expect(desv(tras)).not.toContain('Diabolic Ward');
    expect(desv(pasaTurno(tras))).not.toContain('Diabolic Ward');
    expect(desv(pasaTurno(pasaTurno(tras)))).toContain('Diabolic Ward');
  });
});

describe('conjuros que no le hacen nada', () => {
  const plan = (e: Estado, nombre: string, nivel: number) => {
    const r = prepararLanzamiento(e, { lanzadorId: 'pj', hechizo: e.personajes[0].habilidades!.find((x) => x.nombre === nombre)!, nivel, objetivos: [], criaturas: ['a'] }, () => 5);
    if (!r.ok) throw new Error(r.motivo);
    return r.plan;
  };
  const texto = (e: Estado, nombre: string, nivel: number) => JSON.stringify(plan(e, nombre, nivel).tarjeta);
  const prob = (e: Estado, nombre: string) => probabilidadConjuro(e, e.personajes[0], 'a', e.personajes[0].habilidades!.find((x) => x.nombre === nombre)!, { esDm: true })?.p;
  it('Rakshasa de 2014: hasta nivel 6 no le afecta, sube con el espacio', () => {
    const e = mesa('Rakshasa', '2014', ['Hold Monster', 'Fire Bolt']);
    expect(texto(e, 'Hold Monster', 5)).toContain('No le afecta: Limited Magic Immunity');
    expect(texto(e, 'Hold Monster', 7)).not.toContain('Limited Magic Immunity');
    const rayo = plan(e, 'Fire Bolt', 0);
    expect(rayo.ataques ?? []).toEqual([]);
    expect(JSON.stringify(rayo.tarjeta)).toContain('No le afecta: Limited Magic Immunity');
    expect(rayo.tarjeta!.danoPendiente).toBeUndefined();
    expect(prob(e, 'Hold Monster')).toBe(0);
  });
  it('Rakshasa de 2024: supera solo las salvaciones, y los ataques de conjuro fallan', () => {
    const e = mesa('Rakshasa', '2024', ['Hold Monster', 'Fire Bolt']);
    const t = plan(e, 'Hold Monster', 7).tarjeta;
    expect(JSON.stringify(t)).toContain('Greater Magic Resistance: la supera sola');
    expect(JSON.stringify(t)).not.toContain('paralizado');
    expect(plan(e, 'Fire Bolt', 0).ataques ?? []).toEqual([]);
    expect(prob(e, 'Hold Monster')).toBe(0);
    expect(prob(e, 'Fire Bolt')).toBe(0);
  });
  it('Tarrasque: ni Magic Missile ni ataques a distancia; Hold Monster, sí. La línea, solo en 2014', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e = mesa('Tarrasque', ed, ['Magic Missile', 'Fire Bolt', 'Hold Monster', 'Lightning Bolt', 'Shocking Grasp'], 2);
      expect(texto(e, 'Magic Missile', 1)).toContain('Reflective Carapace');
      expect(plan(e, 'Fire Bolt', 0).ataques ?? []).toEqual([]);
      expect(texto(e, 'Hold Monster', 5)).not.toContain('Reflective Carapace');
      expect(texto(e, 'Lightning Bolt', 3).includes('Reflective Carapace')).toBe(ed === '2014');
    }
  });
  it('Hollyphant: por el nivel del conjuro, no por el espacio, y solo desde fuera de sus 10 pies', () => {
    expect(texto(mesa('Hollyphant', '2014', ['Hold Monster'], 6), 'Hold Monster', 9)).toContain('Aura of Invulnerability');
    expect(texto(mesa('Hollyphant', '2014', ['Hold Monster'], 1), 'Hold Monster', 5)).not.toContain('Aura of Invulnerability');
  });
});

describe('golpes con condición', () => {
  it('Skewer: 3d6 más con el tridente, una vez por turno, y otros tantos PV temporales', () => {
    const e = pasaTurno(mesa('Lizard King', '2014')), de = (k: string) => e.bestiario![0].habilidades.find((x) => x.nombre === k)!.id;
    const pega = (x: Estado, k: string) => { const r = prepararAtaqueCriatura(x, { instanciaId: 'a', habilidadId: de(k), objetivos: ['pj'] }, (c) => (c === 20 ? 19 : 3)); if (!r.ok) throw new Error(r.motivo); return r.plan; };
    const p = pega(e, 'Trident');
    expect(p.tarjeta.objetivos[0].cambios.join()).toContain('Skewer: +3d6');
    expect(p.temporales).toEqual([{ actorId: 'a', n: 9 }]);
    const tras = aplicarAtaqueCriatura(e, p, crearEntrada({ autor: 'DM', tipo: 'lanzamiento', lanzamiento: p.tarjeta, id: 's1' } as never));
    expect(actorDe(tras, 'a')!.pvTemporales).toBe(9);
    expect(JSON.stringify(pega(tras, 'Trident').tarjeta)).not.toContain('Skewer');
    expect(JSON.stringify(pega(e, 'Bite').tarjeta)).not.toContain('Skewer');
  });
  it('Rolling Charge del galeb duhr: 20 pies, 2d6 más y a prueba de derribo', () => {
    const hs = mesa('Galeb Duhr', '2014').bestiario![0].habilidades;
    expect(embestidaDe(hs.find((x) => x.nombre === 'Slam')!, hs)).toMatchObject({ pies: 20, dano: { formula: '2d6' }, salvacion: { cd: 16 } });
  });
  it.each(['2014', '2024'] as const)('Freeze del elemental de agua (%s): 20 pies menos tras recibir frío', (ed) => {
    const e = mesa('Water Elemental', ed), v = (x: Estado) => actorDe(x, 'a')!.velocidad.caminar;
    expect(v(danarAjustado(e, 'a', 5, false, ['frio']))).toBe(v(e)! - 20);
    expect(v(danarAjustado(e, 'a', 5, false, ['fuego']))).toBe(v(e));
  });
});
