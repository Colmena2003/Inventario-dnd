// Las criaturas que traen los conjuros, con las fichas y los conjuros reales del compendio.

import { beforeAll, describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { accionesActivas } from './accionesActivas';
import { aplicarAccion, type Accion } from './acciones';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { cargarCompendioCriaturas, fichaInvocada, type DatosLanzamiento, type EntradaCriatura } from './compendioCriaturas';
import { conReglaConjuro, reglaDeConjuro } from './efectosConjuro';
import type { Edicion } from './ediciones';
import { fichasDe } from './fichas';
import { conjurosQueInvocan, FICHAS_DE_CONJURO, invocaDe, opcionesInvocacion, tareasInvocacion, traeCriaturas } from './invocaciones';
import { alcanceDe } from './alcances';
import { hoja } from './hoja';
import { aplicarLanzamiento, bonosDeHoja, contraConjuro, prepararLanzamiento, vistaLanzamiento } from './lanzamiento';
import { hostiles } from './movimiento';
import type { Estado, Personaje } from './tipos';
import { terminarConcentracion } from './uso';

const fichas = hechizos as unknown as EntradaConjuro[];
let lista: EntradaCriatura[] = [];
beforeAll(async () => { lista = [...FICHAS_DE_CONJURO, ...await cargarCompendioCriaturas()]; });

const datos: DatosLanzamiento = { nivel: 4, ataque: 8, cd: 16, competencia: 4, mod: 4 };
const DM = { rol: { tipo: 'dm' as const }, actor: 'x' };

function mesa(ed: Edicion, nombre: string): Estado {
  const e0 = estadoInicial();
  const h = conReglaConjuro(rasgoDeEntrada(fichas.find((x) => x.nombre === nombre && x.version === ed)!, 'h'), reglaDeConjuro(nombre, ed));
  const p = {
    ...e0.personajes[0], id: 'dru', nombre: 'Ana Pérez', edicion: ed, clases: [{ clase: 'Druida', nivel: 17 }], sab: 18, caracteristicaConjuros: 'sab',
    espaciosMax: undefined, espaciosUsados: [], efectos: [], habilidades: [h], condiciones: [], agotamiento: 0, pvActual: 60,
  } as Personaje;
  return {
    ...e0, personajes: [p], objetos: [], instancias: [], bestiario: [], registro: [], mesa: { activa: 's' }, escenas: [{ id: 's', nombre: 'S', ancho: 30, alto: 30 }] as unknown as Estado['escenas'],
    fichas: [{ id: 'f', escenaId: 's', actorId: 'dru', x: 5, y: 5, creada: 1, actualizada: 1 }],
    encuentro: { activo: true, ronda: 1, turno: 'dru', turnoDesde: 100, orden: [{ id: 'dru', tipo: 'personaje', iniciativa: 15, desempate: 2 }, { id: 'otro', tipo: 'criatura', iniciativa: 10, desempate: 0 }] } as unknown as Estado['encuentro'],
  };
}
function lanzar(ed: Edicion, nombre: string, criatura: string, nivel: number, opcion = 0): Estado {
  const e = mesa(ed, nombre);
  const h = e.personajes[0].habilidades![0];
  const op = opcionesInvocacion(nombre, ed, nivel, lista)![opcion];
  const x = lista.find((y) => op.vale(y) && y.ficha.nombre === criatura && y.edicion === ed)!;
  const r = prepararLanzamiento(e, { lanzadorId: 'dru', hechizo: h, nivel, objetivos: [], invoca: invocaDe(x, op, { ...datos, nivel }, nombre) }, () => 1);
  if (!r.ok) throw new Error(r.motivo);
  return aplicarLanzamiento(e, r.plan);
}
/** Lo que haría la ventana del Máster, hasta que no le quede nada. */
function vigia(e: Estado, fecha = 1000): Estado {
  let r = e;
  for (let k = 0; k < 5; k++) {
    const [t] = tareasInvocacion(r);
    if (!t) return r;
    const a = t.que === 'traer' ? { tipo: 'traer-invocadas', personajeId: t.personajeId, efectoId: t.efectoId } : t.que === 'quitar' ? { tipo: 'quitar-invocadas', ids: t.ids } : t.que === 'descansar' ? { tipo: 'descansar-invocadas', personajeId: t.personajeId, efectoId: t.efectoId } : { tipo: 'mover-fichas', movs: [{ fichaId: t.fichaId, x: t.x, y: t.y }] };
    r = aplicarAccion(r, { ...a, id: `a${k}${fecha}`, fecha, quien: DM } as unknown as Accion);
  }
  throw new Error('no acaba');
}

it('su ataque dice el bono con el que tira, no +0', () => {
  for (const [ed, n, c] of [['2024', 'Summon Beast', 'Bestial Spirit (Land)'], ['2014', 'Conjure Animals', 'Wolf']] as const) {
    const e = vigia(lanzar(ed, n, c, 3)), p = e.personajes[0], h = accionesActivas(p).find((x) => x.tiradas?.some((t) => t.tipo === 'ataque'))!;
    const bono = h.tiradas!.find((t) => t.tipo === 'ataque')!.formula.replace('1d20', '');
    expect(bono).not.toBe('');
    expect(vistaLanzamiento(e, p, h, 0).lineas[0]).toContain(bono);
  }
});

describe('qué trae cada conjuro', () => {
  it('todos están en el compendio y tienen alguna criatura que elegir', () => {
    for (const n of conjurosQueInvocan()) {
      const eds = (['2014', '2024'] as const).filter((ed) => traeCriaturas(n, ed) && fichas.some((f) => f.nombre.toLowerCase() === n && f.version === ed));
      expect(eds.length, n).toBeGreaterThan(0);
      for (const ed of eds) for (const nivel of [fichas.find((f) => f.nombre.toLowerCase() === n && f.version === ed)!.conjuro!.nivel, 9]) {
        const ops = opcionesInvocacion(n, ed, nivel, lista);
        expect(ops?.length, `${n} ${ed}`).toBeGreaterThan(0);
        for (const o of ops!) { expect(lista.some(o.vale), `${n} ${ed}: ${o.nombre}`).toBe(true); expect(o.cuantas).toBeGreaterThan(0); }
      }
    }
  });

  it('Conjurar animales 2014: el doble con un espacio de nivel 5 y el cuádruple con uno de nivel 9', () => {
    const cuantas = (n: number) => opcionesInvocacion('Conjure Animals', '2014', n, lista)!.map((o) => o.cuantas);
    expect(cuantas(3)).toEqual([1, 2, 4, 8]);
    expect(cuantas(5)).toEqual([2, 4, 8, 16]);
    expect(cuantas(9)).toEqual([4, 8, 16, 32]);
    expect(traeCriaturas('Conjure Animals', '2024')).toBe(false);
  });

  it('Conjurar elemental 2014 sube un desafío por nivel; Conjurar celestial, solo a nivel 9', () => {
    expect(opcionesInvocacion('Conjure Elemental', '2014', 7, lista)![0]).toMatchObject({ nombre: 'Una de desafío 7 o menos', hostil: true });
    expect([7, 8, 9].map((n) => opcionesInvocacion('Conjure Celestial', '2014', n, lista)![0].nombre)).toEqual(['Una de desafío 4 o menos', 'Una de desafío 4 o menos', 'Una de desafío 5 o menos']);
  });

  it('Animar objetos 2014: diez diminutos, cinco medianos, dos grandes o uno enorme', () => {
    expect(opcionesInvocacion('Animate Objects', '2014', 5, lista)!.map((o) => o.cuantas)).toEqual([10, 10, 5, 2, 1]);
  });
});

describe('en la mesa', () => {
  it('sin elegir criatura no se lanza', () => {
    const e = mesa('2024', 'Summon Beast');
    expect(prepararLanzamiento(e, { lanzadorId: 'dru', hechizo: e.personajes[0].habilidades![0], nivel: 2, objetivos: [] })).toMatchObject({ ok: false, motivo: 'Elige qué criatura traes' });
  });

  it('Convocar bestia 2024 a nivel 4: sale junto a quien la lanza, con su ficha y su turno detrás', () => {
    const e = vigia(lanzar('2024', 'Summon Beast', 'Bestial Spirit (Land)', 4));
    const [i] = e.instancias!;
    expect(i).toMatchObject({ pvActual: 40, invocada: { personajeId: 'dru' } });
    expect(e.bestiario![0]).toMatchObject({ ca: 15, actitud: 'no agresiva', ataquesPorAccion: 2 });
    expect(e.encuentro!.orden.map((x) => x.id)).toEqual(['dru', i.id, 'otro']);
    expect(fichasDe(e)).toHaveLength(2);
    const [b] = accionesActivas(e.personajes[0]);
    expect(b).toMatchObject({ nombre: 'Bestial Spirit (Land): Rend', tiradas: [{ tipo: 'ataque', formula: '1d20+8' }, { tipo: 'dano', formula: '1d8+8' }], conjuro: { ataques: { base: 2 } } });
  });

  it('se va al perder la concentración o al quedarse a 0 PV, y no vuelve a salir', () => {
    const e = vigia(lanzar('2024', 'Summon Beast', 'Bestial Spirit (Air)', 2));
    const sin = vigia(terminarConcentracion(e, 'dru'));
    expect([sin.instancias, sin.bestiario, fichasDe(sin).length, sin.encuentro!.orden.length]).toEqual([[], [], 1, 2]);
    const caida = vigia({ ...e, instancias: e.instancias!.map((i) => ({ ...i, pvActual: 0 })) });
    expect(caida.instancias).toEqual([]);
  });

  it('Conjurar elemental 2014: al perderlo se queda y se vuelve hostil', () => {
    const e = vigia(lanzar('2014', 'Conjure Elemental', 'Azer', 5));
    const r = vigia(terminarConcentracion(e, 'dru'));
    expect(r.instancias).toHaveLength(1);
    expect(r.instancias![0].invocada).toBeUndefined();
    expect(r.bestiario![0].actitud).toBe('agresiva');
  });

  it('su jugador pide moverla y la ventana del Máster la mueve; la de otro, no', () => {
    const e = vigia(lanzar('2014', 'Conjure Animals', 'Wolf', 3, 3));
    expect(e.instancias).toHaveLength(8);
    const id = e.instancias![0].id;
    const pide = (quien: string, personajeId: string) => aplicarAccion(e, { tipo: 'mover-invocada', personajeId, actorId: id, x: 12, y: 3, id: 'm', fecha: 2000, quien: { rol: { tipo: 'jugador', personajeId: quien }, actor: 'j' } } as unknown as Accion);
    const r = vigia(pide('dru', 'dru'), 2100);
    expect(fichasDe(r).find((f) => f.actorId === id)).toMatchObject({ x: 12, y: 3 });
    expect(() => pide('otro', 'otro')).toThrow(/invocado tú/);
  });

  it('es de la party, y los demonios menores, de nadie', () => {
    const e = vigia(lanzar('2024', 'Summon Beast', 'Bestial Spirit (Land)', 2));
    expect(hostiles(e, 'dru', e.instancias![0].id)).toBe(false);
    const d = vigia(lanzar('2014', 'Summon Lesser Demons', 'Dretch', 3));
    expect(d.instancias!.length).toBeGreaterThan(0);
    expect(hostiles(d, 'dru', d.instancias![0].id)).toBe(true);
    expect(accionesActivas(d.personajes[0])).toEqual([]);
  });

  it('ataca con lo suyo: Pack Tactics y su alcance, y el Agotamiento de quien la trajo no le resta', () => {
    const e0 = vigia(lanzar('2024', 'Summon Beast', 'Bestial Spirit (Land)', 2));
    const e = { ...e0, personajes: e0.personajes.map((p) => (p.id === 'dru' ? { ...p, agotamiento: 2 } : p)) };
    const id = e.instancias![0].id;
    const f = fichasDe(e).find((x) => x.actorId === id)!, dru = fichasDe(e).find((x) => x.actorId === 'dru')!;
    const lobo = { ...e.instancias![0], id: 'lobo', invocada: undefined };
    const pon = (x: number, y: number) => ({ ...e, instancias: [...e.instancias!, lobo], fichas: [...fichasDe(e), { ...f, id: 'f-lobo', actorId: 'lobo', x, y }] });
    const [b] = accionesActivas(e.personajes[0]);
    expect(alcanceDe(b.conjuro)).toMatchObject({ tipo: 'toque', pies: 5 });
    expect(bonosDeHoja(hoja(e, e.personajes[0]), b)).toEqual({ ataque: Number(b.tiradas![0].formula.slice(4)) });
    expect(contraConjuro(pon(dru.x, dru.y + 1), 'dru', 'lobo', b).vent).toContain('Pack Tactics');
    expect(contraConjuro(pon(dru.x + 5, dru.y + 5), 'dru', 'lobo', b).vent).not.toContain('Pack Tactics');
  });
});

describe('la iniciativa de lo que se trae', () => {
  /** Los puestos de las invocadas, en el orden. */
  const puestosDe = (e: Estado) => e.encuentro!.orden.filter((x) => e.instancias!.some((i) => i.id === x.id));

  it('Conjurar animales 2014: tiran su iniciativa, una vez para todo el grupo', () => {
    const e = vigia(lanzar('2014', 'Conjure Animals', 'Wolf', 3, 2));
    const ps = puestosDe(e);
    expect(ps).toHaveLength(4);
    expect(new Set(ps.map((x) => x.iniciativa)).size).toBe(1);
    expect(ps[0].detalle?.d20).toHaveLength(1);
    // Con su DES para desempatar, no pegadas detrás de quien las trae
    expect(ps.every((x) => Number.isInteger(x.desempate))).toBe(true);
  });

  it('Buscar familiar (2014 y 2024) tira la suya; Convocar bestia 2024 comparte la tuya', () => {
    for (const ed of ['2014', '2024'] as const) {
      const op = opcionesInvocacion('Find Familiar', ed, 1, lista)![0];
      const fam = lista.find((y) => op.vale(y) && y.edicion === ed)!;
      const [p] = puestosDe(vigia(lanzar(ed, 'Find Familiar', fam.ficha.nombre, 1)));
      expect(p.detalle?.d20, ed).toHaveLength(1);
      expect(Number.isInteger(p.desempate)).toBe(true);
    }
    const [b] = puestosDe(vigia(lanzar('2024', 'Summon Beast', 'Bestial Spirit (Land)', 4)));
    expect(b).toMatchObject({ iniciativa: 15 });
    expect(b.detalle).toBeUndefined();
  });
});

describe('Animar objetos 2024', () => {
  it('el golpe hace 2d12 + 3 + tu modificador (Enorme) y sube un dado por nivel; 1d4 los medianos, 2d6 los grandes', () => {
    const golpe = (tam: string, nivel: number) => {
      const x = lista.find((y) => y.clave === `animated object (${tam})|xphb`)!;
      return fichaInvocada(x, { ...datos, nivel, mod: 4 }).habilidades.find((h) => h.nombre === 'Slam')!.ataque!.danos[0];
    };
    expect(golpe('huge', 5)).toMatchObject({ cantidad: 2, caras: 12, tipo: 'fuerza', bono: 7 });
    expect(golpe('huge', 7)).toMatchObject({ cantidad: 4, caras: 12, bono: 7 });
    expect(golpe('large', 6)).toMatchObject({ cantidad: 3, caras: 6, bono: 7 });
    expect(golpe('medium or smaller', 5)).toMatchObject({ cantidad: 1, caras: 4, bono: 7 });
    expect(golpe('medium or smaller', 9)).toMatchObject({ cantidad: 5, caras: 4 });
  });
});

describe('Animar muertos y Crear muertos vivientes: el control dura 24 horas', () => {
  it.each([['2014', 'Animate Dead', 'Zombie', 3], ['2024', 'Animate Dead', 'Skeleton', 3], ['2014', 'Create Undead', 'Ghoul', 6], ['2024', 'Create Undead', 'Ghoul', 6]] as const)('%s %s: a las 24 h deja de obedecer y se vuelve hostil', (ed, nombre, criatura, nivel) => {
    const e = vigia(lanzar(ed, nombre, criatura, nivel));
    expect(e.personajes[0].efectos!.find((x) => x.invoca)?.duracion).toEqual({ tipo: 'tiempo', segundos: 24 * 3600 });
    const casi = vigia(aplicarAccion(e, { tipo: 'pasar-tiempo', segundos: 23 * 3600, id: 't1', fecha: 2000, quien: DM } as unknown as Accion), 2000);
    expect(casi.instancias!.every((i) => i.invocada)).toBe(true);
    const r = vigia(aplicarAccion(casi, { tipo: 'pasar-tiempo', segundos: 3600, id: 't2', fecha: 3000, quien: DM } as unknown as Accion), 3000);
    expect(r.instancias!.length).toBeGreaterThan(0);
    expect(r.instancias!.every((i) => !i.invocada)).toBe(true);
    expect(r.bestiario![0].actitud).toBe('agresiva');
  });
});
