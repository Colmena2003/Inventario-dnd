import { describe, expect, it } from 'vitest';
import objetosCompendio from '../data/compendio/objetos.json';
import clasesCompendio from '../data/compendio/clases.json';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { huecoAlEquipar } from './compararEquipo';
import { prepararDescanso } from './descanso';
import { economiaDe } from './economia';
import { hoja } from './hoja';
import { lucesEnMano, lucesEnMochila } from './luzMano';
import { alcanceCuerpo } from './movimiento';
import { migrar } from './objetos';
import { armasOportunidad } from './oportunidad';
import { moverObjeto, ranuraDe, validarMovimiento } from './reglas';
import type { Estado, Objeto, PuestoIniciativa } from './tipos';
import { lucesDeActor } from './vision';

const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const base: Estado = migrar(estadoInicial());
const [pj1, pj2] = base.personajes;
const jug: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'Mérida' };
const otro: Quien = { rol: { tipo: 'jugador', personajeId: pj2.id }, actor: 'Rapunzel' };
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = jug) => aplicarAccion(e, accion(c, q));

const objeto = (id: string, nombre: string, extra: Partial<Objeto> = {}): Objeto => ({
  id, nombre, cantidad: 1, pesoKg: 0.5, valorPo: 0, categoria: 'Varios', tipo: 'varios', icono: 'torch', rareza: 'común',
  propietario: { tipo: 'personaje', id: pj1.id }, equipadoEn: null, ...extra,
} as Objeto);

/** Mérida, sin nada equipado, con 10 antorchas y lo que se le añada. */
function conAntorchas(extra: Objeto[] = [], ed: '2014' | '2024' = '2024'): Estado {
  return {
    ...base,
    personajes: base.personajes.map((p) => (p.id === pj1.id ? { ...p, edicion: ed } : p)),
    objetos: [...base.objetos.filter((o) => !(o.propietario.tipo === 'personaje' && o.propietario.id === pj1.id)), objeto('ant', 'Torch', { cantidad: 10 }), ...extra],
  };
}
const enMano = (e: Estado) => lucesEnMano(e, pj1.id)[0];
const luz = (e: Estado) => lucesDeActor(e, pj1.id).filter((l) => l.origen === 'Torch');

describe('Luz en la mano (antorcha desde el token)', () => {
  it('la antorcha, la lámpara y las linternas se equipan en la mano libre', () => {
    for (const n of ['Torch', 'Antorcha', 'Lamp', 'Hooded Lantern', 'Bullseye Lantern', 'Candle']) expect(ranuraDe({ nombre: n, tipo: 'varios' })).toBe('cuerpoACuerpo');
    expect(huecoAlEquipar(conAntorchas(), objeto('ant', 'Torch'), pj1.id)?.equipar).toEqual({ ranura: 'cuerpoACuerpo', indice: 1 });
  });

  it('ponerla coge una de la pila encendida; apagarla y encenderla sin quitarla; guardarla', () => {
    let e = hacer(conAntorchas(), { tipo: 'luz-mano', personajeId: pj1.id, objetoId: 'ant', modo: 'poner' });
    expect(enMano(e)?.equipadoEn).toEqual({ ranura: 'cuerpoACuerpo', indice: 1 });
    expect(enMano(e)?.cantidad).toBe(1);
    expect(lucesEnMochila(e, pj1.id)[0].cantidad).toBe(9);
    expect(luz(e)).toHaveLength(1);
    expect(luz(e)[0]).toMatchObject({ brillante: 20, tenue: 40 });
    const id = enMano(e).id;
    e = hacer(e, { tipo: 'luz-mano', personajeId: pj1.id, objetoId: id, modo: 'apagar' });
    expect(enMano(e)?.apagada).toBe(true);
    expect(luz(e)).toHaveLength(0);
    expect(() => hacer(e, { tipo: 'luz-mano', personajeId: pj1.id, objetoId: id, modo: 'apagar' })).toThrow(/ya está apagada/);
    e = hacer(e, { tipo: 'luz-mano', personajeId: pj1.id, objetoId: id, modo: 'encender' });
    expect(enMano(e)?.apagada).toBeUndefined();
    expect(luz(e)).toHaveLength(1);
    e = hacer(e, { tipo: 'luz-mano', personajeId: pj1.id, objetoId: id, modo: 'guardar' });
    expect(enMano(e)).toBeUndefined();
    expect(luz(e)).toHaveLength(0);
  });

  it('[5e] va en una mano: el escudo vuelve a la mochila', () => {
    const escudo = objeto('esc', 'Shield', { tipo: 'escudo', icono: 'shield', ranuraEquipo: 'cuerpoACuerpo', bonoCa: 2, equipadoEn: { ranura: 'cuerpoACuerpo', indice: 1 } });
    let e = hacer(conAntorchas([escudo]), { tipo: 'luz-mano', personajeId: pj1.id, objetoId: 'ant', modo: 'poner' });
    expect(e.objetos.find((o) => o.id === 'esc')?.equipadoEn).toBeNull();
    expect(enMano(e)).toBeDefined();
  });


  it('[5e] en combate encenderla gasta la adicional (2024) o la acción (2014); apagarla, nada; solo su jugador o el Máster', () => {
    const puesto = (id: string, n: number): PuestoIniciativa => ({ id, tipo: 'personaje', iniciativa: n, desempate: 0 });
    const combate = (e: Estado) => hacer(hacer(e, { tipo: 'iniciativa', puestos: [puesto(pj1.id, 20), puesto(pj2.id, 10)] }, dm), { tipo: 'empezar-combate' }, dm);
    let e = hacer(combate(conAntorchas()), { tipo: 'luz-mano', personajeId: pj1.id, objetoId: 'ant', modo: 'poner' });
    expect(economiaDe(e, pj1.id).adicional).toBe(true);
    expect(economiaDe(e, pj1.id).accion).toBeFalsy();
    e = hacer(e, { tipo: 'luz-mano', personajeId: pj1.id, objetoId: enMano(e).id, modo: 'apagar' });
    expect(economiaDe(e, pj1.id).accion).toBeFalsy();
    const e14 = hacer(combate(conAntorchas([], '2014')), { tipo: 'luz-mano', personajeId: pj1.id, objetoId: 'ant', modo: 'poner' });
    expect(economiaDe(e14, pj1.id).accion).toBe(true);
    expect(() => hacer(conAntorchas(), { tipo: 'luz-mano', personajeId: pj1.id, objetoId: 'ant', modo: 'poner' }, otro)).toThrow();
    expect(() => hacer(conAntorchas(), { tipo: 'luz-mano', personajeId: pj1.id, objetoId: 'ant', modo: 'poner' }, dm)).not.toThrow();
  });
});

// D-4 (decidido por la dueña, 2026-12-26): con un arma a dos manos se puede llevar una luz en la otra mano, pero no se ataca
// con el arma hasta soltarla. [5e] La propiedad Two-Handed pide las dos manos al atacar, no para llevarla. Su texto NO está
// en el compendio local (objetos.json solo guarda la etiqueta `dosManos`); sí lo dicen otros textos oficiales que se citan abajo.
describe('Luz en la mano con un arma a dos manos (D-4)', () => {
  type Entrada = { nombre: string; version: string; descripcion: string; objeto: Partial<Objeto> };
  const compendio = objetosCompendio as unknown as Entrada[];
  const delCompendio = (id: string, nombre: string, version: '2014' | '2024', extra: Partial<Objeto> = {}): Objeto => {
    const x = compendio.find((y) => y.nombre === nombre && y.version === version)!;
    return { ...objeto(id, nombre), ...x.objeto, id, propietario: { tipo: 'personaje', id: pj1.id }, equipadoEn: null, ...extra } as Objeto;
  };
  const mano = (indice: number) => ({ ranura: 'cuerpoACuerpo' as const, indice });
  const ataques = (e: Estado) => hoja(e, e.personajes.find((p) => p.id === pj1.id)!).ataques;

  it('los textos oficiales: «dos manos» es al atacar (Great Weapon Fighting y la Lance, en las dos ediciones)', () => {
    const texto = JSON.stringify(clasesCompendio);
    // [2014] «a melee weapon that you are wielding with two hands» · [2024] «a Melee weapon that you are holding with two hands»
    expect(texto).toContain('an attack you make with a melee weapon that you are wielding with two hands');
    expect(texto).toContain('an attack you make with a Melee weapon that you are holding with two hands');
    // [2014] «a lance requires two hands to wield when you aren't mounted» · [2024] «A Lance requires two hands to wield…»
    expect(compendio.find((x) => x.nombre === 'Lance' && x.version === '2014')!.descripcion).toMatch(/requires two hands to wield/);
    expect(compendio.find((x) => x.nombre === 'Lance' && x.version === '2024')!.descripcion).toMatch(/requires two hands to wield/);
    // La Greatclub del compendio es a dos manos en las dos ediciones
    for (const ed of ['2014', '2024'] as const) expect(delCompendio('gc', 'Greatclub', ed).propiedades).toContain('dosManos');
  });

  for (const ed of ['2014', '2024'] as const) {
    it(`[${ed}] Greatclub en la mano: la antorcha va a la otra y la Greatclub no ataca hasta soltarla`, () => {
      const gc = delCompendio('gc', 'Greatclub', ed, { equipadoEn: mano(0) });
      let e = hacer(conAntorchas([gc], ed), { tipo: 'luz-mano', personajeId: pj1.id, objetoId: 'ant', modo: 'poner' });
      expect(enMano(e)?.equipadoEn).toEqual(mano(1));
      expect(e.objetos.find((o) => o.id === 'gc')?.equipadoEn).toEqual(mano(0));
      expect(luz(e)).toHaveLength(1);
      const conLuz = ataques(e).find((a) => a.objeto.nombre === 'Greatclub')!;
      expect(conLuz.valido).toBe(false);
      expect(conLuz.bloqueo).toMatch(/^Torch en la otra mano: Greatclub pide las dos manos para atacar/);
      // Apagada sigue en la mano: tampoco
      e = hacer(e, { tipo: 'luz-mano', personajeId: pj1.id, objetoId: enMano(e).id, modo: 'apagar' });
      expect(ataques(e).find((a) => a.objeto.nombre === 'Greatclub')!.bloqueo).toBeDefined();
      // Al guardarla vuelve a poder
      e = hacer(e, { tipo: 'luz-mano', personajeId: pj1.id, objetoId: enMano(e).id, modo: 'guardar' });
      const sinLuz = ataques(e).find((a) => a.objeto.nombre === 'Greatclub')!;
      expect(sinLuz.valido).toBe(true);
      expect(sinLuz.bloqueo).toBeUndefined();
    });
  }

  it('ni como ataque de oportunidad, ni cuenta su alcance: queda el golpe desarmado', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e = conAntorchas([delCompendio('g', 'Glaive', ed, { equipadoEn: mano(0) }), delCompendio('l', 'Torch', ed, { equipadoEn: mano(1) })], ed);
      const con = (x: Estado) => armasOportunidad(x, x.personajes.find((p) => p.id === pj1.id)!).map((a) => a.objeto.nombre);
      expect(con(e)).not.toContain('Glaive');
      expect(con(e).length).toBeGreaterThan(0);
      expect(alcanceCuerpo(e, pj1.id)).toBe(5);
      const suelta = { ...e, objetos: e.objetos.filter((o) => o.id !== 'l') };
      expect(con(suelta)).toContain('Glaive');
      expect(alcanceCuerpo(suelta, pj1.id)).toBe(10);
    }
  });

  it('lo mismo con la lámpara y las linternas; equipar el arma a dos manos con la luz puesta no la tira', () => {
    for (const nombre of ['Lamp', 'Hooded Lantern', 'Bullseye Lantern']) {
      const luzMano = delCompendio('l', nombre, '2024', { equipadoEn: mano(1) });
      const gc = delCompendio('gc', 'Greatclub', '2024');
      const e = moverObjeto(conAntorchas([luzMano, gc]), 'gc', { propietario: { tipo: 'personaje', id: pj1.id }, equipar: mano(0) }, 'Mérida');
      expect(e.objetos.find((o) => o.id === 'l')?.equipadoEn).toEqual(mano(1));
      expect(ataques(e).find((a) => a.objeto.nombre === 'Greatclub')!.bloqueo).toMatch(new RegExp(`^${nombre} en la otra mano`));
    }
  });

  it('no cambia: el escudo o un arma sí salen de la otra mano, y en ella no cabe nada más que una luz', () => {
    const gc = delCompendio('gc', 'Greatclub', '2014');
    const escudo = objeto('esc', 'Shield', { tipo: 'escudo', icono: 'shield', ranuraEquipo: 'cuerpoACuerpo', bonoCa: 2, equipadoEn: mano(1) });
    const e = moverObjeto(conAntorchas([escudo, gc], '2014'), 'gc', { propietario: { tipo: 'personaje', id: pj1.id }, equipar: mano(0) }, 'Mérida');
    expect(e.objetos.find((o) => o.id === 'esc')?.equipadoEn).toBeNull();
    const v = validarMovimiento(e, 'esc', { propietario: { tipo: 'personaje', id: pj1.id }, equipar: mano(1) });
    expect(v).toMatchObject({ ok: false, motivo: 'Greatclub ocupa las dos manos' });
    // Un arma de una mano con la antorcha ataca como siempre
    const daga = delCompendio('dg', 'Dagger', '2024', { equipadoEn: mano(0) });
    const conDaga = hacer(conAntorchas([daga]), { tipo: 'luz-mano', personajeId: pj1.id, objetoId: 'ant', modo: 'poner' });
    expect(ataques(conDaga).find((a) => a.objeto.nombre === 'Dagger')).toMatchObject({ valido: true });
    expect(ataques(conDaga).find((a) => a.objeto.nombre === 'Dagger')!.bloqueo).toBeUndefined();
  });
});

describe('La luz de mano arde con el tiempo de la campaña', () => {
  // [5e] PHB 2014 y 2024, «Torch»: «A torch burns for 1 hour» / «A Torch burns for 1 hour»
  const texto = (id: string) => (objetosCompendio as { id: string; descripcion: string }[]).find((x) => x.id === id)!.descripcion;
  const ponerla = (e: Estado) => hacer(e, { tipo: 'luz-mano', personajeId: pj1.id, objetoId: 'ant', modo: 'poner' });
  const pasar = (e: Estado, segundos: number) => hacer(e, { tipo: 'pasar-tiempo', segundos }, dm);

  it('la antorcha encendida se consume al cabo de 1 hora, en las dos ediciones', () => {
    expect(texto('objeto:torch')).toMatch(/burns for 1 hour/);
    expect(texto('objeto:torch-2024')).toMatch(/burns for 1 hour/);
    for (const ed of ['2014', '2024'] as const) {
      let e = ponerla(conAntorchas([], ed));
      e = pasar(e, 30 * 60);
      expect(enMano(e)?.quemada).toBe(1800);
      expect(luz(e)).toHaveLength(1);
      e = pasar(e, 30 * 60);
      expect(enMano(e)).toBeUndefined();
      expect(luz(e)).toHaveLength(0);
      // Las otras nueve siguen en la mochila, sin estrenar
      expect(lucesEnMochila(e, pj1.id)[0]).toMatchObject({ cantidad: 9 });
      expect(lucesEnMochila(e, pj1.id)[0].quemada).toBeUndefined();
    }
  });

  it('apagada no arde y guarda lo que ya había ardido', () => {
    let e = pasar(ponerla(conAntorchas()), 40 * 60);
    const id = enMano(e).id;
    e = hacer(e, { tipo: 'luz-mano', personajeId: pj1.id, objetoId: id, modo: 'apagar' });
    e = pasar(e, 8 * 3600);
    expect(enMano(e)).toMatchObject({ apagada: true, quemada: 2400 });
    e = hacer(e, { tipo: 'luz-mano', personajeId: pj1.id, objetoId: id, modo: 'encender' });
    e = pasar(e, 20 * 60);
    expect(enMano(e)).toBeUndefined();
  });

  it('un descanso corto (1 hora) también la consume; la lámpara dura 6 horas y se apaga sin aceite', () => {
    expect(texto('objeto:lamp')).toMatch(/burns for 6 hours on a flask/);
    let e = ponerla(conAntorchas());
    const plan = prepararDescanso(e, [pj1.id], 'corto');
    expect(plan.terminados.join()).toMatch(/Torch de Aldric \(se consume\)/);
    e = hacer(e, { tipo: 'descansar', plan }, dm);
    expect(enMano(e)).toBeUndefined();

    let l = hacer(conAntorchas([objeto('lam', 'Lamp')]), { tipo: 'luz-mano', personajeId: pj1.id, objetoId: 'lam', modo: 'poner' });
    l = pasar(l, 5 * 3600);
    expect(lucesEnMano(l, pj1.id)[0]).toMatchObject({ nombre: 'Lamp', quemada: 5 * 3600 });
    l = pasar(l, 3600);
    expect(lucesEnMano(l, pj1.id)[0]).toMatchObject({ nombre: 'Lamp', apagada: true, quemada: 0 });
    expect(lucesDeActor(l, pj1.id)).toHaveLength(0);
  });

  it('lo que no es una luz encendida en la mano no cambia', () => {
    const e = conAntorchas();
    const tras = pasar(e, 3 * 3600).objetos.find((o) => o.id === 'ant')!;
    expect(tras).toMatchObject(e.objetos.find((o) => o.id === 'ant')!);
    expect(tras.quemada).toBeUndefined();
  });
});
