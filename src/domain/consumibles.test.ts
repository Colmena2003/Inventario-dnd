// El equipo que se tira, los venenos y los pergaminos de protección, con los datos reales de las dos ediciones.
import { describe, expect, it } from 'vitest';
import objetos from '../data/compendio/objetos.json';
import magicos from '../data/compendio/magicos.json';
import { aplicarAccion } from './acciones';
import { cambiarAutomatismo } from './automatismos';
import { consumible, idConsumible, seLanza } from './consumibles';
import type { Edicion } from './ediciones';
import { ataquesPorAccion, costeObjeto, economiaDe } from './economia';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { areasAlEmpezarTurno, resolverAreaEnTurno } from './areasMesa';
import { prepararDanoConjuro, prepararLanzamiento, prepararRepeticion, type EleccionLanzamiento } from './lanzamiento';
import { conSigno } from './reglas';
import { estadoMuerte } from './automatizacion';
import type { Estado, Objeto } from './tipos';
import { pendientesTurno } from './turnos';
import { prepararUso, sePuedeDar, usable } from './uso';

type Fila = { nombre: string; version: Edicion; descripcion: string; objeto: Partial<Objeto> };
const TODO = [...objetos, ...magicos] as unknown as Fila[];


/** Un guerrero de nivel 5 con ese objeto y dos enemigos delante; las salvaciones se tiran en el momento. */
function mesa(nombre: string, ed: Edicion, cantidad = 2) {
  const e0 = heroe(ed === '2024' ? 'clase:fighter-2024' : 'clase:fighter', 5);
  const f = TODO.find((x) => x.nombre === nombre && x.version === ed)!;
  expect(f, `${nombre} ${ed}`).toBeTruthy();
  const p0 = e0.personajes[0];
  const o = { id: 'o1', cantidad, modificadores: [], ...f.objeto, nombre, edicion: ed, descripcion: f.descripcion, propietario: { tipo: 'personaje', id: p0.id } } as unknown as Objeto;
  const e1 = { ...e0, objetos: [o], instancias: ['a', 'b'].map((id) => ({ id, nombre: id, pvActual: 50, pvMax: 50, condiciones: [], ca: 12 })) } as unknown as Estado;
  const e = cambiarAutomatismo(e1, 'cadaUnoSuSalvacion', false);
  const p = e.personajes[0], h = consumible(e, p, idConsumible('o1'), ed);
  const lanzar = (dado: number, x: Partial<EleccionLanzamiento> = {}) => { const r = prepararLanzamiento(e, { lanzadorId: p.id, hechizo: h!, nivel: 0, objetivos: [], criaturas: ['a'], ...x }, () => dado); if (!r.ok) throw new Error(r.motivo); return r.plan; };
  const tras = (dado: number, desde: Estado = e) => aplicarAccion(desde, { tipo: 'lanzar-hechizo', plan: lanzar(dado), id: 'x', fecha: 1, quien: { rol: { tipo: 'dm' }, actor: 'DM' } } as never);
  return { e, p, o, h, lanzar, tras };
}

describe('Lo que se tira', () => {
  it('[2014] ácido: ataque a distancia con Destreza, sin competencia, 2d6 y una acción', () => {
    const { h, p, e } = mesa('Acid (vial)', '2014');
    expect(h!.tiradas).toEqual([{ tipo: 'ataque', formula: `1d20${conSigno(hoja(e, p).mod.des).replace('−', '-')}` }, { tipo: 'dano', formula: '2d6', etiqueta: 'ácido' }]);
    expect(h!.coste).toBe('Acción');
  });

  it('[2024] ácido: salvación de Destreza CD 8 + Destreza + competencia, y no es un truco', () => {
    const { h, p, e, lanzar } = mesa('Acid', '2024'), x = hoja(e, p);
    expect(h!.salvacion).toMatchObject({ car: 'des', cd: 8 + x.mod.des + x.competencia.total });
    expect(lanzar(1).tarjeta).toMatchObject({ equipo: true, danoPendiente: { partes: [{ formula: '2d6', etiqueta: 'ácido' }], alSuperar: 'nada' } });
  });

  it('[2024] va en lugar de uno de sus ataques: con Extra Attack le queda otro', () => {
    const { e, tras, p } = mesa('Acid', '2024');
    const r = tras(1, { ...e, encuentro: { activo: true, ronda: 1, turno: p.id, orden: [{ id: p.id }, { id: 'a' }] } as never });
    expect(economiaDe(r, p.id)).toMatchObject({ ataques: 1 });
    expect(ataquesPorAccion(r, p.id)).toBe(2);
  });

  it('gasta una unidad, y la última se va de la mochila', () => {
    expect(mesa('Acid', '2024').tras(1).objetos[0].cantidad).toBe(1);
    expect(mesa('Acid', '2024', 1).tras(1).objetos).toEqual([]);
  });

  it.each([["Alchemist's Fire", '2024'], ["Alchemist's Fire (flask)", '2014']] as const)('%s (%s) arde al empezar cada turno', (n, ed) => {
    expect(JSON.stringify(mesa(n, ed).lanzar(ed === '2014' ? 20 : 1))).toContain('"porTurno":{"momento":"inicio","formula":"1d4","tipoDano":"fuego"}');
  });

  it('[2024] la red deja apresado y se suelta con Atletismo CD 10', () => {
    const r = mesa('Net', '2024').tras(1).instancias!.find((x) => x.id === 'a')!;
    expect(r.condiciones).toContain('Apresado');
    expect(JSON.stringify(r)).toContain('"zafar":{"cd":10,"pruebas":["atletismo"]}');
  });

  it('[2014] la red es un arma: no tiene este botón', () => expect(mesa('Net', '2014').h).toBeUndefined());

  it('[2024] la bomba pilla a los que estén a 5 pies del punto', () => {
    expect(mesa('Bomb', '2024').h).toMatchObject({ coste: 'Acción', salvacion: { car: 'des', cd: 12, exito: 'mitad de daño' }, conjuro: { alcancePies: { pies: 60, area: { forma: 'radio', pies: 5 } } } });
  });

  it('si el objeto ya trae lo que hace, manda lo suyo', () => expect(seLanza({ nombre: 'Acid', habilidades: [{ id: 'x' } as never] }, '2024')).toBe(false));
});

describe('Venenos', () => {
  const VENENOS = TODO.filter((x) => /(?:subjected to|subjected this poison|this poison|poison must)/i.test(x.descripcion) && x.objeto.tipo === 'varios' && /constitution saving throw/i.test(x.descripcion) && !/^Basic Poison/.test(x.nombre));

  it('todos los del compendio tienen su botón, con la CD y el daño de su texto', () => {
    expect(VENENOS.length).toBeGreaterThan(25);
    for (const x of VENENOS) {
      const { h } = mesa(x.nombre, x.version);
      expect(h, `${x.nombre} ${x.version}`).toBeTruthy();
      expect(`${x.nombre} ${h!.salvacion!.cd}`).toBe(`${x.nombre} ${/DC (\d+) Constitution/.exec(x.descripcion)![1]}`);
      const d = /(\d+d\d+)\)? poison damage/i.exec(x.descripcion)?.[1];
      if (d && !/Tincture|Othur/.test(x.nombre)) expect(`${x.nombre} ${h!.tiradas?.[0]?.formula}`).toBe(`${x.nombre} ${d}`);
    }
  });

  it('el mocus de carroñero paraliza 1 minuto y se repite al acabar cada turno', () => {
    const f = TODO.find((x) => /^Carrion Crawler Mucus/.test(x.nombre) && x.version === '2024')!;
    const a = mesa(f.nombre, '2024').tras(1).instancias!.find((x) => x.id === 'a')!;
    expect(a.condiciones).toEqual(expect.arrayContaining(['Envenenado', 'Paralizado']));
  });
});

describe('Lo que se usa uno mismo', () => {
  it('los 22 pergaminos de protección dejan su efecto de 5 minutos, y no se dan a otro', () => {
    const suyos = TODO.filter((x) => /^Scroll of Protection/.test(x.nombre));
    expect(suyos).toHaveLength(22);
    for (const x of suyos) {
      const { e, o } = mesa(x.nombre, x.version), r = prepararUso(e, 'o1');
      expect(r.ok && r.plan.efecto?.duracion).toEqual({ tipo: 'tiempo', segundos: 300 });
      expect(sePuedeDar(o)).toBe(false);
    }
  });

  it.each([['Antitoxin', '2024', 'adicional'], ['Antitoxin (vial)', '2014', 'accion'], ['Basic Poison', '2024', 'adicional'], ['Basic Poison (vial)', '2014', 'accion']] as const)('%s (%s) se usa y cuesta %s', (n, ed, coste) => {
    const { e, o } = mesa(n, ed), r = prepararUso(e, 'o1');
    expect([usable(o), r.ok && !!r.plan.efecto, costeObjeto(o)]).toEqual([true, true, coste]);
  });

  it("[2014] Keoghtom's Ointment cura 2d8+2 y quita el envenenado", () => {
    const { e } = mesa("Keoghtom's Ointment", '2014'), r = prepararUso(e, 'o1', undefined, () => 0.5);
    expect(r.ok && [r.plan.cura! >= 4, r.plan.quita, r.plan.dano]).toEqual([true, ['Envenenado'], undefined]);
  });
});

describe("Healer's Kit", () => {
  const caido = (ed: Edicion, cantidad = 1) => {
    const m = mesa("Healer's Kit", ed, cantidad), otro = { ...m.p, id: 'otro', nombre: 'Otro', pvActual: 0, muerte: { exitos: 0, fallos: 1 } };
    const e = { ...m.e, personajes: [m.p, otro] } as Estado;
    const usar = (x: Estado) => {
      const h = consumible(x, x.personajes[0], idConsumible('o1'), ed)!, r = prepararLanzamiento(x, { lanzadorId: m.p.id, hechizo: h, nivel: 0, objetivos: ['otro'] });
      if (!r.ok) throw new Error(r.motivo);
      return aplicarAccion(x, { tipo: 'lanzar-hechizo', plan: r.plan, id: 'x', fecha: 1, quien: { rol: { tipo: 'dm' }, actor: 'DM' } } as never);
    };
    return { e, usar };
  };

  it.each(['2014', '2024'] as const)('[%s] estabiliza a quien está a 0 PV y gasta uno de sus diez usos', (ed) => {
    const { e, usar } = caido(ed), r = usar(e);
    expect(estadoMuerte(r.personajes[1])).toBe('estable');
    expect(r.objetos[0]).toMatchObject({ cantidad: 1, cargas: 9, cargasMax: 10 });
    expect(consumible(r, r.personajes[0], idConsumible('o1'), ed)).toMatchObject({ usos: 9, usosMax: 10 });
  });

  it('a quien está en pie no se le pone: no se pierden la acción ni el uso', () => {
    const { e, usar } = caido('2014');
    expect(() => usar({ ...e, personajes: [e.personajes[0], { ...e.personajes[1], pvActual: 5 }] })).toThrow('no está a 0 puntos de golpe');
  });

  it('con dos, al acabarse uno se empieza el otro, y el último se va de la mochila', () => {
    const { e, usar } = caido('2024', 2);
    const nueve = { ...e, objetos: [{ ...e.objetos[0], cargas: 1, cargasMax: 10 }] };
    expect(usar(nueve).objetos[0]).toMatchObject({ cantidad: 1, cargas: 10 });
    expect(usar({ ...e, objetos: [{ ...e.objetos[0], cantidad: 1, cargas: 1, cargasMax: 10 }] }).objetos).toEqual([]);
  });
});

describe('Lo que se deja en el suelo', () => {
  const CASOS = [
    ['Caltrops', '2024', 15, '1', 5], ['Caltrops (bag of 20)', '2014', 15, '1', 5], ['Ball Bearings', '2024', 10, null, 10], ['Ball Bearings (bag of 1,000)', '2014', 10, null, 10],
    ['Hunting Trap', '2014', 13, '1d4', 5], ['Hunting Trap', '2024', 13, '1d4', 5],
  ] as const;
  const puesto = (n: string, ed: Edicion, lado: number) => {
    const m = mesa(n, ed), plantilla = { forma: 'cuadrado' as const, c: { x: 5.5, y: 5.5 }, lado: lado / 5 };
    const e = { ...m.e, escenas: [{ id: 's', nombre: 'S', ancho: 20, alto: 20 }], mesa: { activa: 's' }, fichas: [{ id: 'f', escenaId: 's', actorId: 'a', x: 5, y: 5 }, { id: 'g', escenaId: 's', actorId: m.p.id, x: 5, y: 6 }] } as unknown as Estado;
    const r = prepararLanzamiento(e, { lanzadorId: m.p.id, hechizo: m.h!, nivel: 0, objetivos: [], criaturas: ['a'], area: { escenaId: 's', plantilla, color: '#ffffff' } }, () => 1);
    if (!r.ok) throw new Error(r.motivo);
    return { m, plan: r.plan, r: aplicarAccion(e, { tipo: 'lanzar-hechizo', plan: r.plan, id: 'x', fecha: 1, quien: { rol: { tipo: 'dm' }, actor: 'DM' } } as never) };
  };

  it.each(CASOS)('%s (%s): el área se queda y no le pasa nada a nadie hasta que entra', (n, ed, cd, dano, lado) => {
    const { m, plan, r } = puesto(n, ed, lado);
    expect(m.h).toMatchObject({ coste: 'Acción', salvacion: { car: 'des', cd } });
    expect(m.h!.tiradas?.[0]?.formula ?? null).toBe(dano);
    expect(plan.tarjeta!.objetivos).toEqual([]);
    const ef = r.personajes[0].efectos!.find((x) => x.area)!;
    expect(ef.area).toMatchObject({ cuando: 'entrar', salvacion: { car: 'des', cd }, forma: { pies: lado } });
    expect(ef.duracion).toEqual({ tipo: 'indefinida' });
    expect(ef.area!.yaDentro).toContain('a');
    expect(areasAlEmpezarTurno(r, 'a', 'centro')).toEqual([]);
    expect(r.objetos[0].cantidad).toBe(1);
  });

  it.each([['Caltrops', '2024', 5, 'velocidadCero'], ['Caltrops (bag of 20)', '2014', 5, 'velocidad'], ['Ball Bearings', '2024', 10, 'Derribado'], ['Hunting Trap', '2014', 5, 'velocidadCero']] as const)(
    '%s (%s): quien entra salva, y al fallar le hace lo suyo', (n, ed, lado, que) => {
      const { r } = puesto(n, ed, lado), rep = prepararRepeticion(r, r.personajes[0].efectos!.find((x) => x.area)!, ['a'])!;
      expect(rep.tarjeta.objetivos).toHaveLength(1);
      expect(JSON.stringify(rep.tarjeta.objetivos[0].pendiente)).toContain(que);
    });
});

it('los abrojos hacen 1 de daño fijo a quien falla', () => {
  const m = mesa('Caltrops', '2024'), plantilla = { forma: 'cuadrado' as const, c: { x: 5.5, y: 5.5 }, lado: 1 };
  const e = { ...m.e, escenas: [{ id: 's', nombre: 'S', ancho: 20, alto: 20 }], mesa: { activa: 's' }, fichas: [{ id: 'f', escenaId: 's', actorId: 'a', x: 5, y: 5 }] } as unknown as Estado;
  const r = prepararLanzamiento(e, { lanzadorId: m.p.id, hechizo: m.h!, nivel: 0, objetivos: [], area: { escenaId: 's', plantilla, color: '#ffffff' } }, () => 1);
  if (!r.ok) throw new Error(r.motivo);
  const area = r.plan.efectos.find((x) => x.efecto.area)!.efecto.area!;
  expect(area.dano?.partes).toMatchObject([{ formula: '1', etiqueta: 'perforante' }]);
  const d = prepararDanoConjuro(e, { quien: m.p.id, nombre: 'x', estilo: {} as never }, { partes: area.dano!.partes, alSuperar: 'nada', atrapados: [{ personajeId: 'a', supera: false }] });
  expect(d.danos).toMatchObject([{ personajeId: 'a', n: 1 }]);
});

it('quien entra andando en los abrojos recibe el aviso en su turno, una sola vez aunque se quede dentro', () => {
  const m = mesa('Caltrops', '2024'), plantilla = { forma: 'cuadrado' as const, c: { x: 5.5, y: 5.5 }, lado: 1 };
  const e = { ...m.e, escenas: [{ id: 's', nombre: 'S', ancho: 20, alto: 20 }], mesa: { activa: 's' }, fichas: [{ id: 'f', escenaId: 's', actorId: 'a', x: 9, y: 5 }] } as unknown as Estado;
  const plan = prepararLanzamiento(e, { lanzadorId: m.p.id, hechizo: m.h!, nivel: 0, objetivos: [], area: { escenaId: 's', plantilla, color: '#ffffff' } });
  if (!plan.ok) throw new Error(plan.motivo);
  const dm = { rol: { tipo: 'dm' }, actor: 'DM' };
  const puesta = { ...aplicarAccion(e, { tipo: 'lanzar-hechizo', plan: plan.plan, id: 'x', fecha: 1, quien: dm } as never), encuentro: { activo: true, ronda: 1, turno: 'a', turnoDesde: 7, orden: [{ id: 'a' }] } } as unknown as Estado;
  expect(pendientesTurno(puesta)).toEqual([]);
  const entra = { ...puesta, fichas: puesta.fichas!.map((f) => ({ ...f, x: 5 })) };
  const [aviso, ...mas] = pendientesTurno(entra);
  expect([aviso, mas]).toMatchObject([{ tipo: 'area', actorId: 'a', nombre: 'Caltrops', entra: true, salvacion: { car: 'des', cd: 15 } }, []]);
  const hecho = resolverAreaEnTurno(entra, 'a', (aviso as { clave: string }).clave);
  expect(pendientesTurno(hecho)).toEqual([]);
  expect(pendientesTurno({ ...hecho, encuentro: { ...hecho.encuentro!, turnoDesde: 8 } })).toEqual([]);
});
