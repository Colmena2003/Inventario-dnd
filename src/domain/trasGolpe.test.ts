// Los conjuros que esperan al siguiente impacto con un arma, con las fichas del compendio.

import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { aplicarAccion, type Accion } from './acciones';
import { accionesActivas } from './accionesActivas';
import { actorDe } from './actor';
import { tiradaAtaque, tiradaDano } from './ataques';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { crearTirada } from './dados';
import type { Edicion } from './ediciones';
import { hoja } from './hoja';
import { aplicarLanzamiento, prepararLanzamiento } from './lanzamiento';
import { retirado } from './movimiento';
import { pendientesPorTurno, resolverPorTurno } from './porTurno';
import type { EntradaRegistro, Estado, Instancia, Objeto, Personaje } from './tipos';
import { concentracionDe } from './uso';

const fichas = hechizos as unknown as EntradaConjuro[];
const rasgo = (nombre: string, ed: Edicion) => rasgoDeEntrada(fichas.find((x) => x.nombre === nombre && x.version === ed)!, `h-${nombre}`);

function mesa(ed: Edicion, ...nombres: string[]): Estado {
  const e0 = estadoInicial();
  const p: Personaje = {
    ...e0.personajes[0], id: 'pal', edicion: ed, clases: [{ clase: 'Hechicero', nivel: 17 }], car: 18, fue: 16, des: 16, caracteristicaConjuros: 'car',
    espaciosMax: undefined, espaciosUsados: [], efectos: [], habilidades: nombres.map((n) => rasgo(n, ed)), condiciones: [], agotamiento: 0, pvActual: 60,
  } as Personaje;
  const arma = (id: string, ranura: 'cuerpoACuerpo' | 'distancia') => ({
    id, nombre: id, tipo: 'arma', dado: '1d8', tipoDano: 'cortante', ranuraEquipo: ranura, equipadoEn: { ranura, indice: 0 }, propietario: { tipo: 'personaje', id: 'pal' }, categoria: 'arma', cantidad: 1, modificadores: [], habilidades: [], propiedades: [],
  }) as unknown as Objeto;
  const i = { id: 'orco', nombre: 'Orco', pvActual: 90, pvMax: 90, condiciones: [], criaturaId: 'c' } as unknown as Instancia;
  return {
    ...e0, personajes: [p], objetos: [arma('Espada', 'cuerpoACuerpo'), arma('Arco', 'distancia')], instancias: [i], registro: [],
    encuentro: { activo: true, ronda: 1, turno: 'pal', turnoDesde: 100, orden: [{ id: 'pal', iniciativa: 20 }, { id: 'orco', iniciativa: 10 }] } as unknown as Estado['encuentro'],
  };
}
const lanza = (e: Estado, id: string, nivel?: number, elegido?: string): Estado => {
  const p = e.personajes[0];
  const h = p.habilidades!.find((x) => x.id === id) ?? accionesActivas(p).find((x) => x.nombre === id)!;
  const r = prepararLanzamiento(e, { lanzadorId: 'pal', hechizo: h, nivel: nivel ?? h.conjuro!.nivel, objetivos: h.conjuro!.objetivos?.tipo === 'aliado' ? ['pal'] : [], ...(elegido ? { elegido } : {}) }, () => 1);
  if (!r.ok) throw new Error(r.motivo);
  return aplicarLanzamiento(e, r.plan);
};
let n = 0;
const anota = (e: Estado, x: Partial<Extract<EntradaRegistro, { tipo: 'tirada' }>>, d20 = 15): Estado => {
  const tirada = crearTirada({ quien: 'pal', nombre: 'P', estilo: {} as never, seleccion: { d20: 1 }, modificador: 5, motivo: 'x' }, () => d20);
  const id = `t${++n}`;
  return aplicarAccion(e, { tipo: 'anotar-tirada', id, fecha: 200, quien: { rol: { tipo: 'dm' }, actor: 'x' }, tirada, entrada: { id, fecha: 200, autor: 'P', quien: 'pal', tipo: 'tirada', tirada, ...x } } as unknown as Accion);
};
const ataca = (e: Estado, arma: 'Espada' | 'Arco' = 'Espada', d20?: number) =>
  anota(e, { objetivos: ['orco'], ataque: { personajeId: 'pal', objetoId: arma, ranura: arma === 'Arco' ? 'distancia' : 'cuerpoACuerpo', indice: 0 } }, d20);
const ultimo = () => `t${n}`;
const formula = (e: Estado, arma: 'Espada' | 'Arco' = 'Espada') => {
  const a = hoja(e, e.personajes[0]).ataques.find((x) => x.objeto.id === arma)!;
  return a.extras.map((x) => `${x.dado} ${x.tipo}`);
};
const pendiente = (e: Estado) => (e.registro ?? []).flatMap((x) => (x.tipo === 'lanzamiento' ? x.lanzamiento.objetivos : [])).find((o) => o.pendiente)?.pendiente;

describe('los castigos de 2014 esperan al siguiente impacto', () => {
  it('Castigo cegador: 3d8 más solo cuerpo a cuerpo, salvación al impactar y el conjuro sigue', () => {
    let e = lanza(mesa('2014', 'Blinding Smite'), 'h-Blinding Smite');
    expect(formula(e)).toEqual(['3d8 radiante']);
    expect(formula(e, 'Arco')).toEqual([]);
    e = ataca(e);
    const ataque = ultimo();
    expect(pendiente(e)).toBeUndefined();
    e = anota(e, { respondeA: ataque });
    expect(pendiente(e)).toMatchObject({ tipo: 'salvacion', car: 'con', falla: { condiciones: { anadir: ['Cegado'] } } });
    expect(formula(e)).toEqual([]);
    expect(concentracionDe(e, 'pal')).toBeTruthy();
  });

  it('con un arco no se gasta, y Castigo atronador se acaba con el golpe', () => {
    let e = lanza(mesa('2014', 'Thunderous Smite'), 'h-Thunderous Smite');
    e = ataca(e, 'Arco');
    e = anota(e, { respondeA: ultimo() });
    expect(formula(e)).toEqual(['2d6 trueno']);
    e = ataca(e);
    e = anota(e, { respondeA: ultimo() });
    expect(pendiente(e)).toMatchObject({ car: 'fue' });
    expect((e.registro ?? []).some((x) => x.tipo === 'lanzamiento' && x.lanzamiento.empujeAlFallar?.pies === 10)).toBe(true);
    expect(e.personajes[0].efectos).toEqual([]);
  });

  it('su daño sube con el espacio y se dobla en un crítico', () => {
    const e = lanza(mesa('2014', 'Searing Smite'), 'h-Searing Smite', 3);
    expect(formula(e)).toEqual(['3d6 fuego']);
    const a = hoja(e, e.personajes[0]).ataques.find((x) => x.objeto.id === 'Espada')!;
    expect(tiradaDano(a, { critico: true })!.seleccion.d6).toBe(6);
  });

  it('un crítico lo aplica ya, y el segundo ataque del turno no lo repite', () => {
    let e = lanza(mesa('2014', 'Wrathful Smite'), 'h-Wrathful Smite');
    e = ataca(e, 'Espada', 20);
    expect(pendiente(e)).toBeTruthy();
    e = ataca(e, 'Espada', 20);
    expect((e.registro ?? []).filter((x) => x.tipo === 'lanzamiento' && x.id.endsWith('-impacto'))).toHaveLength(1);
  });
});

describe('otros que esperan', () => {
  it('Absorber elementos: la resistencia hasta tu turno y el golpe en él', () => {
    let e = lanza(mesa('2014', 'Absorb Elements'), 'h-Absorb Elements', 2, 'fuego');
    expect(formula(e)).toEqual(['2d6 fuego']);
    expect(formula(e, 'Arco')).toEqual([]);
    expect(hoja(e, e.personajes[0]).resistencias.map((x) => x.texto).join()).toMatch(/fuego/i);
    e = ataca(e);
    e = anota(e, { respondeA: ultimo() });
    expect(formula(e)).toEqual([]);
  });

  it('Golpe del céfiro: no provoca, y su botón da ventaja y daño a un solo ataque', () => {
    let e = lanza(mesa('2014', 'Zephyr Strike'), 'h-Zephyr Strike');
    expect(retirado(e, 'pal')).toBe(true);
    e = lanza(e, 'Zephyr Strike: Golpe del céfiro');
    expect(tiradaAtaque(hoja(e, e.personajes[0]).ataques[0]).modo).toBe('ventaja');
    expect(formula(e)).toEqual(['1d8 fuerza']);
    expect(accionesActivas(e.personajes[0])).toEqual([]);
    e = ataca(e, 'Espada', 1);
    expect(formula(e)).toEqual([]);
    expect(retirado(e, 'pal')).toBe(true);
  });

  it('Heroísmo da sus PV temporales al empezar cada turno', () => {
    let e = lanza(mesa('2014', 'Heroism'), 'h-Heroism');
    const [x] = pendientesPorTurno(e, 'pal', 100);
    expect(x).toMatchObject({ efecto: { temporales: true, formula: '4' } });
    const t = crearTirada({ quien: 'pal', nombre: 'P', estilo: {} as never, seleccion: {}, modificador: 4, motivo: 'x' });
    e = resolverPorTurno({ ...e, personajes: e.personajes.map((p) => ({ ...p, pvTemporales: 0 })) }, 'pal', x.clave, t, true, { id: 'r', fecha: 1, autor: 'P' });
    expect(actorDe(e, 'pal')!.pvTemporales).toBe(4);
  });

  it('Arma mágica y Arma elemental suben en sus niveles', () => {
    const bono = (ed: Edicion, nombre: string, nivel: number) => lanza(mesa(ed, nombre), `h-${nombre}`, nivel, 'fuego').personajes[0].efectos![0].modificadores;
    expect(['2', '3', '4', '6', '9'].map((x) => bono('2014', 'Magic Weapon', Number(x))[0].valor)).toEqual([1, 1, 2, 3, 3]);
    expect([2, 3, 6, 9].map((x) => bono('2024', 'Magic Weapon', x)[0].valor)).toEqual([1, 2, 3, 3]);
    expect([4, 5, 7, 9].map((x) => bono('2024', 'Elemental Weapon', x)[2].texto)).toEqual(['1d4 fuego', '2d4 fuego', '3d4 fuego', '3d4 fuego']);
  });
});
