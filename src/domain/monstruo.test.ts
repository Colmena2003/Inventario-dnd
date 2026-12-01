import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { total } from './dados';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { leerAccion, legendariasMax, prepararAtaque, prepararDano, prepararTiradaCriatura, pruebasDelToken, tieneTirada } from './monstruo';
import { migrar } from './objetos';
import type { Criatura, Estado, PuestoIniciativa } from './tipos';

const dragon: Criatura = {
  id: 'c-dra', nombre: 'Dragón joven', actitud: 'agresiva', ca: 18, pv: 50, velocidad: '40 pies, volar 80 pies',
  caracteristicas: { fue: 19, des: 10, con: 17, int: 12, sab: 11, car: 15 }, salvaciones: 'Des +3, Sab +3',
  habilidades: [
    { id: 'h1', tipo: 'accion', nombre: 'Mordisco', detalle: '+7, 2d10+4 perforante' },
    { id: 'h2', tipo: 'accion', nombre: 'Aliento de fuego', detalle: 'CD 15 DES, 10d6 fuego', descripcion: 'Mitad si la supera.' },
    { id: 'h3', tipo: 'legendaria', nombre: 'Coletazo', detalle: '+7, 1d8+4 contundente' },
    { id: 'h4', tipo: 'rasgo', nombre: 'Anfibio' },
  ],
  botin: [], creada: 1, actualizada: 1,
};
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
function base(): Estado {
  const e: Estado = { ...migrar(estadoInicial()), bestiario: [dragon] };
  const r = prepararInstancias(e, dragon.id, 1, { idBase: 'd', ahora: 1 });
  if (!r.ok) throw new Error(r.motivo);
  return anadirInstancias(e, r.instancias);
}
const e0 = base();
const hacer = (e: Estado, c: CuerpoAccion, q: Quien = dm) => aplicarAccion(e, accion(c, q));
const hab = (id: string) => dragon.habilidades.find((h) => h.id === id)!;

describe('leer las acciones de una criatura (A3.7)', () => {
  it('el detalle en español: ataque, daño con tipo y salvación', () => {
    expect(leerAccion(hab('h1'))).toEqual({ ataque: 7, danos: [{ formula: '2d10+4', tipo: 'perforante' }] });
    expect(leerAccion(hab('h2'))).toEqual({ salvacion: { car: 'des', cd: 15 }, danos: [{ formula: '10d6', tipo: 'fuego' }] });
    expect(tieneTirada(leerAccion(hab('h4')))).toBe(false);
  });

  it('la descripción en inglés de 5etools, con la media delante y dos tipos de daño', () => {
    const d = leerAccion({ descripcion: 'Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 7 (1d10 + 2) piercing damage plus 3 (1d6) poison damage.' });
    expect(d).toEqual({ ataque: 4, alcance: { cuerpo: 5 }, danos: [{ formula: '1d10+2', tipo: 'perforante' }, { formula: '1d6', tipo: 'veneno' }] });
    expect(leerAccion({ descripcion: 'Ranged Weapon Attack: +4 to hit, range 80/320 ft., one target.' }).alcance).toEqual({ distancia: 80, largo: 320 });
    expect(leerAccion({ detalle: '+5, alcance 10 pies, 2d6 cortante' }).alcance).toEqual({ cuerpo: 10 });
    expect(leerAccion({ descripcion: 'Each creature must make a DC 13 Dexterity saving throw, taking 22 (4d10) fire damage on a failed save.' }))
      .toEqual({ salvacion: { car: 'des', cd: 13 }, danos: [{ formula: '4d10', tipo: 'fuego' }] });
  });
});

describe('tirar con la criatura (A3.7)', () => {
  it('el ataque lleva su bono y su daño para tirarlo desde el registro', () => {
    const r = prepararAtaque(e0, 'd:0', hab('h1'), () => 10)!;
    expect(total(r.tirada)).toBe(17);
    expect(r.tirada).toMatchObject({ quien: 'dm', nombre: 'Dragón joven 1', motivo: 'Mordisco · ataque' });
    expect(r.siguiente).toEqual({ formula: '2d10+4', motivo: 'Mordisco · daño perforante' });
    expect(prepararAtaque(e0, 'd:0', hab('h2'))).toBeNull();
  });

  it('con una condición que da desventaja al atacar, tira dos d20', () => {
    const e = { ...e0, instancias: e0.instancias!.map((i) => ({ ...i, condiciones: ['Envenenado'] })) };
    expect(prepararAtaque(e, 'd:0', hab('h1'))!.tirada.modo).toBe('desventaja');
  });

  it('el daño sin ataque, y las salvaciones y pruebas con sus bonos', () => {
    const [t] = prepararDano(e0, 'd:0', hab('h2'), () => 3);
    expect(total(t)).toBe(30);
    expect(t.motivo).toBe('Aliento de fuego · daño fuego');
    expect(total(prepararTiradaCriatura(e0, 'd:0', 'salvacion', 'des', () => 10)!)).toBe(13);
    expect(total(prepararTiradaCriatura(e0, 'd:0', 'prueba', 'fue', () => 10)!)).toBe(14);
    expect(prepararTiradaCriatura(e0, 'd:0', 'salvacion', 'des')!.sinCritico).toBe(true);
  });

  it('usa la pericia guardada, también con signos, nombres compuestos, ceros y fichas en inglés', () => {
    const e = { ...e0, bestiario: [{ ...dragon, pericias: 'Atletismo+6, Juego de manos −2, Insight +0' }] };
    const opciones = pruebasDelToken(e, e.instancias![0], 'habilidad');
    const bonos = Object.fromEntries(opciones.map(p => [p.id, p.valor.total]));
    expect(opciones).toHaveLength(18);
    expect(bonos).toMatchObject({ atletismo: 6, juegoDeManos: -2, perspicacia: 0, intimidacion: 2 });
  });

  it('aplica las condiciones y efectos solo al token que los tiene', () => {
    const e = { ...e0, bestiario: [{ ...dragon, salvaciones: 'Des +0', pericias: 'Atletismo +6' }] };
    const i = e.instancias![0];
    const afectada = { ...i, condiciones: ['Envenenado'], efectos: [{
      id: 'fuerza', nombre: 'Fuerza aumentada', duracion: { tipo: 'indefinida' as const },
      modificadores: [{ objetivo: 'car:fue' as const, valor: 2 }, { objetivo: 'hab:atletismo' as const, valor: 1 }],
    }] };
    const atletismo = (actor: typeof i) => pruebasDelToken(e, actor, 'habilidad').find(p => p.id === 'atletismo')!.valor;
    expect(atletismo(afectada)).toMatchObject({ total: 8, desv: ['Envenenado'] });
    expect(atletismo(i).total).toBe(6);
    const salvaciones = pruebasDelToken(e, afectada, 'salvacion');
    expect(salvaciones.find(p => p.id === 'des')!.valor.total).toBe(0);
    expect(salvaciones.find(p => p.id === 'fue')!.valor.total).toBe(5);
  });

  it('una escondida tira en privado', () => {
    const e = { ...e0, instancias: e0.instancias!.map((i) => ({ ...i, oculta: true })) };
    expect(prepararAtaque(e, 'd:0', hab('h1'))!.tirada.privada).toBe(true);
  });
});

describe('acciones legendarias (A3.7)', () => {
  it('tiene 3 si su plantilla tiene alguna; se gastan y no pasan del máximo; solo el DM', () => {
    expect(legendariasMax(e0, e0.instancias![0])).toBe(3);
    let e = e0;
    for (let k = 0; k < 3; k++) e = hacer(e, { tipo: 'legendaria', instanciaId: 'd:0', delta: 1 });
    expect(e.instancias![0].legendarias).toEqual({ usadas: 3 });
    expect(() => hacer(e, { tipo: 'legendaria', instanciaId: 'd:0', delta: 1 })).toThrow('Ya ha gastado sus 3');
    e = hacer(e, { tipo: 'legendaria', instanciaId: 'd:0', delta: -1 });
    expect(e.instancias![0].legendarias!.usadas).toBe(2);
    expect(motivoAccion(e, { tipo: 'legendaria', instanciaId: 'd:0', delta: 1, quien: { rol: { tipo: 'jugador', personajeId: e.personajes[0].id }, actor: 'x' } })).not.toBeNull();
  });

  it('las recupera al empezar su turno', () => {
    const puesto = (id: string, n: number, tipo: PuestoIniciativa['tipo']): PuestoIniciativa => ({ id, tipo, iniciativa: n, desempate: 0 });
    let e = hacer(e0, { tipo: 'iniciativa', puestos: [puesto(e0.personajes[0].id, 20, 'personaje'), puesto('d:0', 10, 'criatura')] });
    e = hacer(e, { tipo: 'empezar-combate' });
    e = hacer(e, { tipo: 'legendaria', instanciaId: 'd:0', delta: 1 });
    e = hacer(e, { tipo: 'legendaria', instanciaId: 'd:0', delta: 1 });
    e = hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: e.encuentro!.turno });
    expect(e.encuentro!.turno).toBe('d:0');
    expect(e.instancias![0].legendarias!.usadas).toBe(0);
  });
});
