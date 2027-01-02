import { describe, expect, it } from 'vitest';
import opciones from '../data/compendio/opciones.json';
import { aplicarAccion, type CuerpoAccion } from './acciones';
import { hoja } from './hoja';
import { heroe } from './heroePrueba';
import { infundidosDe, infusionDe, maxInfundidos, objetosParaInfundir, planoDe } from './infusiones';
import { objetoDeEntrada, type EntradaClase, type EntradaObjeto } from './compendio';
import { conPlanos } from './planesArtifice';
import clases from '../data/compendio/clases.json';
import magicos from '../data/compendio/magicos.json';
import { recetaDe } from './rasgosAuto';
import type { Estado, HabilidadPj, Objeto } from './tipos';
import type { Rol } from './roles';

const LISTA = (opciones as unknown as { id: string; nombre: string; tipos?: string[]; descripcion: string }[]).filter((o) => o.tipos?.includes('AI'));
const hab = (nombre: string): HabilidadPj => { const o = LISTA.find((x) => x.nombre === nombre)!; return { id: `i-${nombre}`, nombre, tipo: 'clase', compendioId: o.id, mecanica: 'texto', descripcion: o.descripcion }; };
const objeto = (id: string, nombre: string, extra: Partial<Objeto> = {}): Objeto => ({
  id, nombre, icono: 'bag', categoria: 'Varios', rareza: 'común', cantidad: 1, pesoKg: 1, valorPo: 1, propietario: { tipo: 'alijo' }, equipadoEn: null, ...extra,
});
const espada = (id: string, extra: Partial<Objeto> = {}) => objeto(id, 'Longsword', { tipo: 'arma', categoria: 'Armas', dado: '1d8', tipoDano: 'cortante', propiedades: ['versatil'], ...extra });

function artifice(nivel: number, infusiones: string[], objetos: Objeto[]): Estado {
  const e = heroe('clase:artificer', nivel), p = e.personajes[0];
  return { ...e, objetos: objetos.map((o) => (o.propietario.tipo === 'alijo' && !o.id.startsWith('alijo') ? { ...o, propietario: { tipo: 'personaje', id: p.id } } : o)), personajes: [{ ...p, habilidades: [...p.habilidades!, ...infusiones.map(hab)] }, ...e.personajes.slice(1)] };
}
let n = 0;
const hacer = (e: Estado, c: CuerpoAccion, rol?: Rol) => aplicarAccion(e, { ...c, id: `a${n}`, fecha: 1000 + n++, quien: { rol: rol ?? { tipo: 'jugador', personajeId: e.personajes[0].id }, nombre: 'x' } } as never);
const infunde = (e: Estado, nombre: string, objetoId: string, dano?: string, rol?: Rol) => hacer(e, { tipo: 'infundir', personajeId: e.personajes[0].id, habilidadId: `i-${nombre}`, objetoId, ...(dano ? { dano } : {}) }, rol);
const de = (e: Estado, id: string) => e.objetos.find((o) => o.id === id)!;
/** La biblioteca le pone su ficha a todo lo que pasa por una acción: no cuenta al comparar. */
const sinFicha = ({ fichaId: _f, ...o }: Objeto) => o;

describe('infusiones del artífice de 2014 (TCE)', () => {
  it('todas las que van en un objeto tienen su receta', () => {
    const e = artifice(14, LISTA.map((x) => x.nombre), []);
    const sin = LISTA.filter((x) => !infusionDe(hab(x.nombre))).map((x) => x.nombre).sort();
    expect(sin).toEqual(['Homunculus Servant', 'Replicate Magic Item']);
    expect(recetaDe(e, e.personajes[0], hab('Enhanced Weapon'))?.id).toBe('infundir');
  });

  it('Enhanced Weapon: «+1 bonus to attack and damage rolls… +2 when you reach 10th level», y al acabar queda como era', () => {
    const e = artifice(5, ['Enhanced Weapon'], [espada('e')]);
    const r = infunde(e, 'Enhanced Weapon', 'e');
    expect(de(r, 'e')).toMatchObject({ nombre: 'Longsword (Enhanced Weapon)', bonoMagico: 1, armaBase: 'Longsword' });
    const p = r.personajes[0];
    const sube = hacer(r, { tipo: 'cambiar-ficha', personajeId: p.id, campos: { clases: [{ ...p.clases[0], nivel: 10 }] } });
    expect(de(sube, 'e').bonoMagico).toBe(2);
    expect(sinFicha(de(hacer(r, { tipo: 'infundir', personajeId: p.id, objetoId: 'e' }), 'e'))).toEqual(de(e, 'e'));
  });

  it('«each of your infusions can be in only one object at a time» y, al pasarse, «the oldest infusion immediately ends»', () => {
    let e = artifice(2, ['Enhanced Weapon', 'Enhanced Defense', 'Resistant Armor'], [espada('a'), espada('b'), objeto('c', 'Shield', { tipo: 'escudo', bonoCa: 2 }), objeto('d', 'Chain Mail', { tipo: 'armadura', ranuraEquipo: 'armadura', armadura: { tipo: 'pesada', caBase: 16 } })]);
    e = infunde(infunde(e, 'Enhanced Weapon', 'a'), 'Enhanced Weapon', 'b');
    expect(infundidosDe(e, e.personajes[0].id).map((o) => o.id)).toEqual(['b']);
    e = infunde(infunde(e, 'Enhanced Defense', 'c'), 'Resistant Armor', 'd', 'fuego');
    expect(infundidosDe(e, e.personajes[0].id).map((o) => o.id)).toEqual(['c', 'd']);
    expect(de(e, 'd')).toMatchObject({ sintonizado: true, modificadores: [{ objetivo: 'resistencia', texto: 'fuego' }] });
    expect(() => infunde(artifice(6, ['Resistant Armor'], [{ ...de(artifice(2, [], [objeto('d', 'Chain Mail', { tipo: 'armadura' })]), 'd'), propietario: { tipo: 'alijo' } }]), 'Resistant Armor', 'd')).toThrow(/tipo de daño/);
  });

  it('solo objetos corrientes del tipo que pide; de una pila, uno', () => {
    const daga = objeto('p', 'Dagger', { tipo: 'arma', dado: '1d4', propiedades: ['ligera', 'arrojadiza'], cantidad: 3 });
    const e = artifice(5, ['Returning Weapon'], [daga, espada('e'), { ...daga, id: 'm', bonoMagico: 1, cantidad: 1 }]);
    expect(objetosParaInfundir(e, e.personajes[0], hab('Returning Weapon')).map((o) => o.id)).toEqual(['p']);
    expect(() => infunde(e, 'Returning Weapon', 'e')).toThrow(/arrojadiza/);
    const r = infunde(e, 'Returning Weapon', 'p');
    expect(de(r, 'p')).toMatchObject({ cantidad: 2, nombre: 'Dagger' });
    expect(infundidosDe(r, e.personajes[0].id)[0]).toMatchObject({ cantidad: 1, bonoMagico: 1 });
    // Al acabar, vuelve con las demás
    const fin = hacer(r, { tipo: 'infundir', personajeId: r.personajes[0].id, objetoId: infundidosDe(r, r.personajes[0].id)[0].id });
    expect(fin.objetos.filter((o) => o.nombre === 'Dagger' && !o.bonoMagico).map((o) => o.cantidad)).toEqual([3]);
  });

  it('un jugador no acaba la que lleva otro; el Máster sí. Si deja de conocerla, desaparece', () => {
    let e = infunde(artifice(5, ['Enhanced Weapon'], [espada('a'), espada('b')]), 'Enhanced Weapon', 'a');
    const otro = e.personajes[1].id;
    const dado = { ...e, objetos: e.objetos.map((o) => (o.id === 'a' ? { ...o, propietario: { tipo: 'personaje' as const, id: otro } } : o)) };
    expect(() => infunde(dado, 'Enhanced Weapon', 'b')).toThrow(/que te lo devuelva/);
    expect(de(infunde(dado, 'Enhanced Weapon', 'b', undefined, { tipo: 'dm' }), 'a').infusion).toBeUndefined();
    const p = e.personajes[0];
    e = hacer(e, { tipo: 'cambiar-ficha', personajeId: p.id, campos: { habilidades: p.habilidades!.filter((h) => h.nombre !== 'Enhanced Weapon') } });
    expect(sinFicha(de(e, 'a'))).toEqual(espada('a', { propietario: { tipo: 'personaje', id: p.id } }));
  });

  it('Radiant Weapon usa «your spell save DC» y Enhanced Arcane Focus sube el ataque de conjuro al sintonizarlo', () => {
    const e = artifice(6, ['Radiant Weapon', 'Enhanced Arcane Focus'], [espada('a'), objeto('v', 'Wand')]);
    const antes = hoja(e, e.personajes[0]).conjuros!;
    const r = infunde(infunde(e, 'Radiant Weapon', 'a'), 'Enhanced Arcane Focus', 'v');
    expect(de(r, 'a')).toMatchObject({ cargas: 4, habilidades: [{ salvacion: { car: 'con', cd: antes.cd.total } }, {}] });
    expect(hoja(r, r.personajes[0]).conjuros!.ataque.total).toBe(antes.ataque.total + 1);
  });
});

describe.each(['2014', '2024'] as const)('Replicate Magic Item (%s): hace el objeto del plano', (ed) => {
  const id = ed === '2014' ? 'clase:artificer' : 'clase:artificer-2024';
  const lista = (magicos as unknown as EntradaObjeto[]).filter((x) => x.version === ed);
  const planos = conPlanos((clases as unknown as EntradaClase[]).find((c) => c.id === id)!, lista).elecciones!.flatMap((x) => x.opciones ?? []).filter((o) => o.enFicha);
  const plano = (nombre: string): HabilidadPj => ({ id: `p-${nombre}`, nombre, tipo: 'clase', mecanica: 'texto', descripcion: planos.find((o) => o.nombre === nombre)!.enFicha });
  const con = (nivel: number, nombres: string[]): Estado => { const e = heroe(id, nivel), p = e.personajes[0]; return { ...e, objetos: [], personajes: [{ ...p, habilidades: [...p.habilidades!, ...nombres.map(plano)] }, ...e.personajes.slice(1)] }; };
  const crea = (e: Estado, nombre: string, oid = `o-${nombre}`) => hacer(e, { tipo: 'infundir', personajeId: e.personajes[0].id, habilidadId: `p-${nombre}`, objetoId: oid, crea: { ...objetoDeEntrada(lista.find((x) => x.nombre === nombre)!, { tipo: 'alijo' }), id: oid } });

  it('todos los planos encuentran su objeto', () => {
    expect(planos.length).toBeGreaterThan(20);
    expect(planos.filter((o) => { const x = planoDe({ descripcion: o.enFicha }); return x?.edicion !== ed || !lista.some((y) => y.nombre === x.objeto); }).map((o) => o.nombre)).toEqual([]);
  });

  it('con el máximo del nivel, desaparece el más antiguo y lo que guardaba se queda fuera', () => {
    const quiere = ['Bag of Holding', 'Alchemy Jug', 'Goggles of Night'];
    let e = crea(con(2, quiere), 'Bag of Holding');
    expect(maxInfundidos(e.personajes[0])).toBe(2);
    expect(de(e, 'o-Bag of Holding')).toMatchObject({ propietario: { tipo: 'personaje', id: e.personajes[0].id }, infusion: { creado: true } });
    e = { ...e, objetos: [...e.objetos, objeto('dentro', 'Rope', { propietario: { tipo: 'personaje', id: e.personajes[0].id }, dentroDe: 'o-Bag of Holding' })] };
    e = crea(crea(e, 'Alchemy Jug'), 'Goggles of Night');
    expect(e.objetos.map((o) => o.nombre).sort()).toEqual(['Alchemy Jug', 'Goggles of Night', 'Rope']);
    expect(de(e, 'dentro').dentroDe).toBeUndefined();
    // «If you replace a plan you know with a new plan, any magic item created with the replaced plan immediately vanishes»
    const p = e.personajes[0];
    e = hacer(e, { tipo: 'cambiar-ficha', personajeId: p.id, campos: { habilidades: p.habilidades!.filter((h) => h.nombre !== 'Alchemy Jug') } });
    expect(e.objetos.map((o) => o.nombre).sort()).toEqual(['Goggles of Night', 'Rope']);
    expect(() => crea(e, 'Alchemy Jug', 'otro')).toThrow(/ya no está/);
  });
});
