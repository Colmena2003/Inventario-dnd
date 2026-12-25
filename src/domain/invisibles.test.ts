// Volverse invisible de verdad, con los textos del compendio de cada edición: los conjuros, las acciones de las criaturas y los
// poderes de los objetos. Y los dobles de Mirror Image, Blade Ward de 2024 y Expeditious Retreat, que también se quedaban en texto.
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import magicos from '../data/compendio/magicos.json';
import bestias from '../data/criaturas/bestias.json';
import companeros from '../data/criaturas/companeros.json';
import conjuradas from '../data/criaturas/conjuradas.json';
import invocaciones from '../data/criaturas/invocaciones.json';
import manual from '../data/criaturas/manual.json';
import { aplicarAccion } from './acciones';
import { adicionalDe } from './accionesComunes';
import { contraObjetivo } from './apuntar';
import { aplicarAtaqueCriatura, prepararAtaqueCriatura } from './ataqueCriatura';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { resolverConjuros, type EntradaCriatura } from './compendioCriaturas';
import { doblesDe } from './dobles';
import { economiaDe } from './economia';
import { prepararInstancias } from './encuentro';
import { idHabilidadObjeto } from './habilidadesObjeto';
import { heroe } from './heroePrueba';
import { invisibilidadDe } from './invisibles';
import { aplicarConjuroCriatura, conSombra, prepararConjuroCriatura } from './lanzadorCriatura';
import { prepararLanzamiento, type EleccionLanzamiento } from './lanzamiento';
import { plantillaDe } from './plantilla';
import { usarPoderObjeto } from './poderesObjeto';
import { crearEntrada } from './registro';
import { trasAtacar } from './trasGolpe';
import type { Criatura, Estado, HabilidadPj, Objeto } from './tipos';

const todos = hechizos as unknown as EntradaConjuro[];
const hechizo = (nombre: string, ed: Ed) => rasgoDeEntrada(todos.find((x) => x.nombre === nombre && x.version === ed)!, nombre);
type Ed = '2014' | '2024';
const EDS: Ed[] = ['2014', '2024'];
const bichos = ([manual, bestias, companeros, conjuradas, invocaciones] as unknown[]).flat() as EntradaCriatura[];
const criatura = (nombre: string, ed: Ed) => ({ ...resolverConjuros(bichos.find((x) => x.ficha.nombre === nombre && x.edicion === ed)!, new Map(todos.map((x) => [x.id, x]))).ficha, id: 'c1', creada: 1, actualizada: 1 }) as Criatura;

function mesa(ed: Ed, sabe: string[] = [], c?: Criatura): Estado {
  const e0 = heroe(ed === '2024' ? 'clase:wizard-2024' : 'clase:wizard', 20);
  return {
    ...e0, party: { ...e0.party, reglas: { ...e0.party?.reglas, edicion: ed } }, registro: [], ...(c ? { bestiario: [c] } : {}),
    personajes: e0.personajes.slice(0, 3).map((p) => ({ ...e0.personajes[0], id: p.id, nombre: p.nombre, agotamiento: 0, espaciosUsados: [], efectos: [], condiciones: [], habilidades: sabe.map((n) => hechizo(n, ed)) })),
    instancias: ['a', 'b'].map((id) => ({ id, nombre: id, pvActual: 50, pvMax: 50, condiciones: [], creada: 0, ...(c ? { criaturaId: 'c1' } : {}) })),
  } as unknown as Estado;
}
/** Lanza por el reductor, como en la mesa. */
function lanza(e: Estado, quien: number, nombre: string, nivel: number, x: Partial<EleccionLanzamiento> = {}): Estado {
  const p = e.personajes[quien], h = p.habilidades!.find((y) => y.nombre === nombre) as HabilidadPj;
  const r = prepararLanzamiento(e, { lanzadorId: p.id, hechizo: h, nivel, objetivos: [], ...x }, () => 1);
  if (!r.ok) throw new Error(r.motivo);
  return aplicarAccion(e, { tipo: 'lanzar-hechizo', plan: r.plan, id: r.plan.id, fecha: 1, quien: { rol: { tipo: 'dm' }, actor: 'DM' } } as never);
}
const id = (e: Estado, i: number) => e.personajes[i].id;
const invisible = (e: Estado, quien: string) => [...e.personajes, ...e.instancias!].find((x) => x.id === quien)!.condiciones.includes('Invisible');
const concentrado = (e: Estado, i: number) => !!e.personajes[i].efectos?.some((x) => x.concentracion && x.lanzadorId === id(e, i));

describe.each(EDS)('Invisibility y los suyos (%s)', (ed) => {
  it('pone el estado: le atacan con desventaja', () => {
    const e = lanza(mesa(ed, ['Invisibility']), 0, 'Invisibility', 2, { objetivos: [id(mesa(ed), 1)] });
    expect(invisible(e, id(e, 1))).toBe(true);
    expect(contraObjetivo(e, id(e, 1), { cac: true, atacante: 'a' }).desv.join()).toContain('invisible');
  });
  it('sobre uno mismo no se rompe al lanzarla; sí con el siguiente conjuro o al atacar, y deja de concentrarse', () => {
    const m = mesa(ed, ['Invisibility', 'Shield of Faith', 'Mage Armor']);
    const e = lanza(m, 0, 'Invisibility', 2, { objetivos: [id(m, 0)] });
    expect(invisible(e, id(e, 0))).toBe(true);
    for (const r of [lanza(e, 0, 'Mage Armor', 1, { objetivos: [id(e, 0)] }), trasAtacar(e, id(e, 0), ['a'])]) {
      expect(invisible(r, id(r, 0))).toBe(false);
      expect(concentrado(r, 0)).toBe(false);
    }
  });
  it('«the spell ends for a target that attacks»: solo para él; si era el último, quien la lanzó deja de concentrarse', () => {
    const m = mesa(ed, ['Invisibility']);
    const e = lanza(m, 0, 'Invisibility', 4, { objetivos: [0, 1, 2].map((i) => id(m, i)) });
    const yo = trasAtacar(e, id(e, 0), ['a']);
    expect([0, 1, 2].map((i) => invisible(yo, id(yo, i)))).toEqual([false, true, true]);
    expect(concentrado(yo, 0)).toBe(true);
    const nadie = trasAtacar(trasAtacar(yo, id(e, 1), ['a']), id(e, 2), ['a']);
    expect([0, 1, 2].some((i) => invisible(nadie, id(nadie, i)))).toBe(false);
    expect(concentrado(nadie, 0)).toBe(false);
    // Y perderla la quita a todos
    const pierde = aplicarAccion(e, { tipo: 'terminar-concentracion', personajeId: id(e, 0), id: 'x', fecha: 2, quien: { rol: { tipo: 'dm' }, actor: 'DM' } } as never);
    expect([0, 1, 2].some((i) => invisible(pierde, id(pierde, i)))).toBe(false);
  });
  it('Greater Invisibility aguanta los ataques; Mislead pierde la invisibilidad pero no el doble', () => {
    const m = mesa(ed, ['Greater Invisibility', 'Mislead']);
    const g = trasAtacar(lanza(m, 0, 'Greater Invisibility', 4, { objetivos: [id(m, 0)] }), id(m, 0), ['a']);
    expect(invisible(g, id(g, 0))).toBe(true);
    const d = lanza(m, 0, 'Mislead', 5);
    expect(invisible(d, id(d, 0))).toBe(true);
    const tras = trasAtacar(d, id(d, 0), ['a']);
    expect(invisible(tras, id(d, 0))).toBe(false);
    expect(tras.personajes[0].efectos!.map((x) => x.nombre)).toEqual(['Mislead']);
  });
});

describe('las criaturas', () => {
  const usa = (nombre: string, ed: Ed, accion: string) => {
    const e = mesa(ed, [], criatura(nombre, ed)), h = plantillaDe(e, e.instancias![0])!.habilidades.find((x) => x.nombre === accion)!;
    const hacer = (x: Estado) => {
      const r = prepararAtaqueCriatura(x, { instanciaId: 'a', habilidadId: h.id, objetivos: [] }, () => 1);
      if (!r.ok) throw new Error(r.motivo);
      return aplicarAtaqueCriatura(x, r.plan, crearEntrada({ autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta }));
    };
    return { e: hacer(e), h, hacer };
  };
  it('su acción las vuelve invisibles y se rompe como dice su texto', () => {
    // «until it attacks, or until its concentration ends (as if concentrating on a spell)»
    const imp = usa('Imp', '2014', 'Invisibility').e;
    expect(invisible(imp, 'a')).toBe(true);
    expect(imp.instancias![0].efectos![0]).toMatchObject({ acabaAl: 'atacar', concentracion: true });
    expect(invisible(trasAtacar(imp, 'a', []), 'a')).toBe(false);
    // «magically turns invisible until its concentration ends»: atacar no la rompe
    const pixie = usa('Pixie', '2014', 'Superior Invisibility').e;
    expect(invisible(trasAtacar(pixie, 'a', []), 'a')).toBe(true);
  });
  it('si la lanza como conjuro, también; y su siguiente conjuro la rompe', () => {
    const c = criatura('Archmage', '2014'), e = mesa('2014', [], c);
    const con = (x: Estado, nombre: string) => {
      const h = c.lanzador!.conjuros.find((y) => y.nombre === nombre)!, s = conSombra(x, 'a')!;
      const r = prepararConjuroCriatura(x, { lanzadorId: 'a', hechizo: h, nivel: h.conjuro!.nivel, objetivos: [], criaturas: s && nombre === 'Invisibility' ? ['a'] : [] }, () => 1);
      if (!r.ok) throw new Error(r.motivo);
      return aplicarConjuroCriatura(x, r.plan);
    };
    const inv = con(e, 'Invisibility');
    expect(invisible(inv, 'a')).toBe(true);
    expect(invisible(con(inv, 'Mirror Image'), 'a')).toBe(false);
  });
  it('la que 5etools apunta como rasgo se puede usar', () => {
    const { e, h } = usa('Imp', '2024', 'Invisibility');
    expect(h).toMatchObject({ tipo: 'accion', gasto: 'accion' });
    expect(e.instancias![0].efectos![0]).toMatchObject({ acabaAl: 'atacar-o-lanzar', concentracion: true });
    expect(plantillaDe({ bestiario: [criatura('Faerie Dragon (Blue)', '2014')] }, { id: 'x', criaturaId: 'c1' })!.habilidades.find((x) => x.nombre === 'Superior Invisibility')).toMatchObject({ gasto: 'adicional' });
  });
  it('Vanish del poltergeist, «gives itself the Invisible condition or ends that condition on itself»', () => {
    const { e, hacer } = usa('Poltergeist', '2024', 'Vanish');
    expect(invisible(e, 'a')).toBe(true);
    expect(invisible(hacer({ ...e, registro: [] }), 'a')).toBe(false);
  });
  it.each(EDS)('el acechador invisible lo es desde que se pone en la mesa (%s)', (ed) => {
    const r = prepararInstancias(mesa(ed, [], criatura('Invisible Stalker', ed)), 'c1', 1, { idBase: 'z' });
    expect(r.ok && r.instancias[0].condiciones).toEqual(['Invisible']);
    const otro = prepararInstancias(mesa(ed, [], criatura('Imp', ed)), 'c1', 1, { idBase: 'z' });
    expect(otro.ok && otro.instancias[0].condiciones).toEqual([]);
  });
  it('no confunde los textos que solo hablan de lo invisible', () => {
    expect(invisibilidadDe('Within 60 feet of the tressym, magical invisibility fails to conceal anything.')).toBeNull();
    expect(invisibilidadDe('The water weird is invisible while fully immersed in water.')).toBeNull();
    expect(invisibilidadDe('The kuo-toa can sense the presence of any creature within 30 feet of it that is invisible.')).toBeNull();
  });
});

describe('los objetos', () => {
  const con = (idObjeto: string, ed: Ed) => {
    const x = (magicos as unknown as { id: string; objeto: Objeto }[]).find((y) => y.id === idObjeto)!, m = mesa(ed);
    const o = { ...x.objeto, id: 'o1', cantidad: 1, propietario: { tipo: 'personaje', id: id(m, 0) }, equipadoEn: { ranura: x.objeto.ranuraEquipo, indice: 0 }, sintonizado: true, cargas: x.objeto.cargasMax } as unknown as Objeto;
    const e = { ...m, objetos: [o] };
    return usarPoderObjeto(e, id(m, 0), idHabilidadObjeto('o1', o.habilidades![0].id), -1);
  };
  it('Ring of Invisibility: en 2014 se rompe al atacar o lanzar; en 2024, no', () => {
    // «You remain invisible until the ring is removed, until you attack or cast a spell»
    const a = con('magico:ring-of-invisibility', '2014');
    expect(invisible(a, id(a, 0))).toBe(true);
    expect(invisible(trasAtacar(a, id(a, 0), []), id(a, 0))).toBe(false);
    // «You remain Invisible until the ring is removed or until you take a Bonus Action to become visible again»
    const b = con('magico:ring-of-invisibility-2024', '2024');
    expect(invisible(trasAtacar(b, id(b, 0), []), id(b, 0))).toBe(true);
  });
  it('Cloak of Invisibility 2024: 1 carga, 1 hora', () => {
    const c = con('magico:cloak-of-invisibility-2024', '2024');
    expect(invisible(c, id(c, 0))).toBe(true);
    expect(c.objetos[0].cargas).toBe(2);
    expect(c.personajes[0].efectos![0].duracion).toEqual({ tipo: 'tiempo', segundos: 3600 });
  });
});

describe('Mirror Image y Blade Ward contra el ataque de una criatura', () => {
  const ataca = (e: Estado, dado: (caras: number) => number) => {
    const h = e.bestiario![0].habilidades.find((x) => x.ataque)!;
    const r = prepararAtaqueCriatura(e, { instanciaId: 'a', habilidadId: h.id, objetivos: [id(e, 0)] }, dado);
    if (!r.ok) throw new Error(r.motivo);
    return { plan: r.plan, e: aplicarAtaqueCriatura(e, r.plan, crearEntrada({ autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta })) };
  };
  it('[2024] «If any of the d6s rolls a 3 or higher, one of the duplicates is hit instead of you»', () => {
    let e = lanza(mesa('2024', ['Mirror Image'], criatura('Goblin', '2014')), 0, 'Mirror Image', 2);
    expect(doblesDe(e, id(e, 0))).toBe(3);
    const nada = ataca(e, (c) => (c === 20 ? 19 : 2));
    expect(nada.plan.detalle[0].impacta).toBe(true);
    expect(doblesDe(nada.e, id(e, 0))).toBe(3);
    const pv = e.personajes[0].pvActual;
    for (const quedan of [2, 1, 0]) {
      e = { ...ataca(e, (c) => (c === 20 ? 19 : 3)).e, registro: [] };
      expect(doblesDe(e, id(e, 0))).toBe(quedan);
    }
    expect(e.personajes[0].pvActual).toBe(pv);
    expect(e.personajes[0].efectos).toEqual([]);
  });
  it('[2014] el d20 dice a quién va (6, 8, 11) y el doble tiene CA 10 + DES', () => {
    const e = lanza(mesa('2014', ['Mirror Image'], criatura('Goblin', '2014')), 0, 'Mirror Image', 2);
    const tira = (...l: number[]) => { let i = 0; return (c: number) => (c === 20 ? l[Math.min(i++, l.length - 1)] : 1); };
    expect(ataca(e, tira(19, 5)).plan.detalle[0].impacta).toBe(true);
    const rompe = ataca(e, tira(19, 6));
    expect(rompe.plan.detalle[0]).toMatchObject({ impacta: false, fallado: true });
    expect(doblesDe(rompe.e, id(e, 0))).toBe(2);
    // Falla también contra el doble: sigue ahí
    expect(doblesDe(ataca(e, tira(2, 6)).e, id(e, 0))).toBe(3);
  });
  it('no engañan a quien está cegado', () => {
    const e0 = lanza(mesa('2024', ['Mirror Image'], criatura('Goblin', '2014')), 0, 'Mirror Image', 2);
    const e = { ...e0, instancias: e0.instancias!.map((i) => ({ ...i, condiciones: ['Cegado'] })) };
    expect(ataca(e, (c) => (c === 20 ? 19 : 6)).plan.detalle[0].impacta).toBe(true);
  });
  it('[2024] Blade Ward: «the attacker subtracts 1d4 from the attack roll»', () => {
    const e = lanza(mesa('2024', ['Blade Ward'], criatura('Goblin', '2014')), 0, 'Blade Ward', 0);
    const n = (x: Estado) => ataca(x, (c) => (c === 20 ? 10 : 3)).plan.detalle[0].ataque!.total;
    expect(n(mesa('2024', [], criatura('Goblin', '2014'))) - n(e)).toBe(3);
  });
});

describe.each(EDS)('Expeditious Retreat y Feign Death (%s)', (ed) => {
  it('corre al lanzarla y, mientras dura, Correr va como acción adicional', () => {
    const m0 = mesa(ed, ['Expeditious Retreat']);
    const m = { ...m0, encuentro: { activo: true, ronda: 1, turno: id(m0, 0), turnoDesde: 1, orden: [{ id: id(m0, 0), iniciativa: 10 }] } } as unknown as Estado;
    expect(adicionalDe(m, id(m, 0), 'correr')).toBe(false);
    const e = lanza(m, 0, 'Expeditious Retreat', 1);
    expect(economiaDe(e, id(e, 0)).carreras).toBe(1);
    expect(adicionalDe(e, id(e, 0), 'correr')).toBe(true);
    expect(adicionalDe(e, id(e, 0), 'retirarse')).toBe(false);
  });
  it('Feign Death: cegado, incapacitado, sin moverse y resistente a todo menos lo psíquico', () => {
    const m = mesa(ed, ['Feign Death']), e = lanza(m, 0, 'Feign Death', 3, { objetivos: [id(m, 1)] });
    expect(e.personajes[1].condiciones).toEqual(['Cegado', 'Incapacitado']);
    expect(e.personajes[1].efectos![0].modificadores.filter((x) => x.objetivo === 'resistencia')).toHaveLength(12);
  });
});
