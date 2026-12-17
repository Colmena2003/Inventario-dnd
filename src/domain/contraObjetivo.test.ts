// Lo que da el objetivo a quien le ataca (derribado, paralizado, esquivando…), igual para armas, conjuros y criaturas.
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { apuntarArma, contraObjetivo, fuentesApunte, modoConMapa, textoContra } from './apuntar';
import { prepararAtaqueCriatura } from './ataqueCriatura';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { esquiva } from './economia';
import { prepararInstancias } from './encuentro';
import { hoja } from './hoja';
import { prepararLanzamiento } from './lanzamiento';
import { migrar } from './objetos';
import { tirarSalvacion } from './salvaciones';
import { pasosPendientes } from './siguePaso';
import type { Criatura, EntradaRegistro, Estado, Personaje } from './tipos';

const lobo = {
  id: 'lobo', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', pv: 11, ca: 13, botin: [], creada: 0, actualizada: 0,
  habilidades: [
    { id: 'mordisco', tipo: 'accion', nombre: 'Mordisco', descripcion: 'Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 7 (2d4 + 2) piercing damage.' },
    { id: 'arco', tipo: 'accion', nombre: 'Arco', descripcion: 'Ranged Weapon Attack: +4 to hit, range 30/120 ft., one target. Hit: 5 (1d6 + 2) piercing damage.' },
  ],
} as unknown as Criatura;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm, 1000));
const base: Estado = { ...migrar(estadoInicial()), bestiario: [lobo] };
const pj = base.personajes[0].id;

/** El personaje en (2, 2) y el lobo a `x` casillas, con el combate empezado. */
function mesa(x: number, condLobo: string[] = [], pjCambios: Partial<Personaje> = {}): Estado {
  let e: Estado = { ...base, personajes: base.personajes.map((p) => (p.id === pj ? { ...p, condiciones: [], ...pjCambios } : p)) };
  e = hacer(e, { tipo: 'crear-escena', escenaId: 'esc', nombre: 'Cueva', visible: true });
  const p = prepararInstancias(e, 'lobo', 1, { idBase: 'i', ahora: 1000 });
  if (!p.ok) throw new Error(p.motivo);
  e = hacer(e, { tipo: 'poner-fichas', escenaId: 'esc', instancias: p.instancias, fichas: [{ fichaId: 'f', actorId: pj, x: 2, y: 2 }, { fichaId: 'l', actorId: 'i:0', x: 2 + x, y: 2 }] });
  return {
    ...e, mesa: { ...e.mesa, activa: 'esc' }, instancias: e.instancias!.map((i) => ({ ...i, condiciones: condLobo })),
    encuentro: { activo: true, ronda: 1, turno: pj, orden: [{ id: pj, tipo: 'personaje', iniciativa: 10, desempate: 0 }, { id: 'i:0', tipo: 'criatura', iniciativa: 5, desempate: 0 }] },
  } as Estado;
}
const espada = { cuerpo: 5 }, arco = { normal: 80, largo: 320 };

describe('un arma contra el objetivo', () => {
  it('derribado: ventaja a 5 pies y desventaja más lejos, aunque sea con un arma larga', () => {
    expect(apuntarArma(mesa(1, ['Derribado']), 'esc', pj, 'i:0', espada)).toMatchObject({ modo: 'ventaja', vent: ['Lobo 1: derribado'] });
    expect(apuntarArma(mesa(2, ['Derribado']), 'esc', pj, 'i:0', { cuerpo: 10 })).toMatchObject({ modo: 'desventaja' });
    expect(apuntarArma(mesa(6, ['Derribado']), 'esc', pj, 'i:0', arco)).toMatchObject({ modo: 'desventaja' });
  });
  it('paralizado: ventaja, y crítico si impacta a 5 pies', () => {
    expect(apuntarArma(mesa(1, ['Paralizado']), 'esc', pj, 'i:0', espada)).toMatchObject({ modo: 'ventaja', autoCrit: true });
    const lejos = apuntarArma(mesa(6, ['Paralizado']), 'esc', pj, 'i:0', arco)!;
    expect(lejos.modo).toBe('ventaja');
    expect(lejos.autoCrit).toBeUndefined();
  });
  it('con una ventaja y dos desventajas la tirada es normal', () => {
    // A más de 80 pies (desventaja) de alguien paralizado (ventaja), con la desventaja de la hoja
    const a = apuntarArma(mesa(20, ['Paralizado']), 'esc', pj, 'i:0', arco);
    expect(modoConMapa(undefined, 'desventaja', ...fuentesApunte(a))).toBeNull();
    expect(modoConMapa(undefined, undefined, ...fuentesApunte(a))).toBeNull();
    expect(textoContra({ vent: a!.vent, desv: a!.motivos })).toContain('se anulan');
  });
});

describe('esquivar', () => {
  const esquivando = (c: Partial<Personaje> = {}) => mesa(1, [], { economia: { esquivando: true }, ...c });
  it('quien le ataca lo hace con desventaja y él tiene ventaja en DES', () => {
    const e = esquivando();
    expect(esquiva(e, pj)).toBe(true);
    expect(contraObjetivo(e, pj, { cac: true }).desv).toHaveLength(1);
    expect(hoja(e, e.personajes.find((p) => p.id === pj)!).salvaciones.des.vent).toContain('Esquivar');
    const r = prepararAtaqueCriatura(e, { instanciaId: 'i:0', habilidadId: 'mordisco', objetivos: [pj] }, () => 5);
    expect(r.ok && r.plan.dados[0].modo).toBe('desventaja');
  });
  it('no vale apresado, incapacitado ni fuera del combate', () => {
    expect(esquiva(esquivando({ condiciones: ['Apresado'] }), pj)).toBe(false);
    expect(esquiva(esquivando({ condiciones: ['Aturdido'] }), pj)).toBe(false);
    expect(esquiva({ ...esquivando(), encuentro: undefined }, pj)).toBe(false);
  });
  it('una criatura que esquiva también salva DES con ventaja', () => {
    const e = mesa(1);
    const x = { ...e, instancias: e.instancias!.map((i) => ({ ...i, economia: { esquivando: true as const } })) };
    expect(tirarSalvacion(x, 'i:0', 'des', 12, 'Salvación', () => 5)?.tirada.modo).toBe('ventaja');
    expect(tirarSalvacion(e, 'i:0', 'des', 12, 'Salvación', () => 5)?.tirada.modo).toBeUndefined();
  });
});

describe('una criatura en el mapa', () => {
  const ataque = (e: Estado, habilidadId: string) => {
    const r = prepararAtaqueCriatura(e, { instanciaId: 'i:0', habilidadId, objetivos: [pj] }, () => 12);
    if (!r.ok) throw new Error(r.motivo);
    return r.plan;
  };
  it('dispara con desventaja a lo lejos o con alguien pegado', () => {
    expect(ataque(mesa(5), 'arco').dados[0].modo).toBeUndefined();
    expect(ataque(mesa(10), 'arco').dados[0].modo).toBe('desventaja');
    expect(ataque(mesa(1), 'arco').dados[0].modo).toBe('desventaja');
  });
  it('la cobertura de los muros sube la CA contra la que tira', () => {
    const e = mesa(5);
    const ca = ataque(e, 'arco').detalle[0].ataque!.ca!;
    const con = hacer(e, { tipo: 'poner-muros', escenaId: 'esc', muros: [{ id: 'm', p: [4, -5, 4, 9], tipo: 'terreno' }] });
    expect(ataque(con, 'arco').detalle[0].ataque!.ca).toBe(ca + 2);
  });
});

describe('un conjuro de ataque', () => {
  const ficha = (n: string) => (hechizos as unknown as EntradaConjuro[]).find((x) => x.nombre === n && x.version === '2014')!;
  const lanzar = (e0: Estado, nombre: string, criaturas: string[] = ['i:0']) => {
    const h = rasgoDeEntrada(ficha(nombre), 'h');
    const e = { ...e0, personajes: e0.personajes.map((p) => (p.id === pj ? { ...p, caracteristicaConjuros: 'int' as const, clases: [{ clase: 'Mago', nivel: 5 }], habilidades: [h] } : p)) } as Estado;
    const r = prepararLanzamiento(e, { lanzadorId: pj, hechizo: h, nivel: h.conjuro!.nivel, objetivos: [], criaturas }, () => 12);
    if (!r.ok) throw new Error(r.motivo);
    return r.plan.ataques;
  };
  it('lleva su objetivo y cuenta cómo está', () => {
    const [a] = lanzar(mesa(6, ['Paralizado']), 'Fire Bolt');
    expect(a.objetivos).toEqual(['i:0']);
    expect(a.tirada.modo).toBe('ventaja');
    expect(a.tirada.dados.filter((d) => d.tipo === 'd20')).toHaveLength(2);
    expect(a.criticoSiImpacta).toBeUndefined();
  });
  it('a distancia con el enemigo encima, desventaja; uno de toque, no', () => {
    expect(lanzar(mesa(1), 'Fire Bolt')[0].tirada.modo).toBe('desventaja');
    expect(lanzar(mesa(1), 'Shocking Grasp')[0].tirada.modo).toBeUndefined();
    expect(lanzar(mesa(1, ['Paralizado']), 'Shocking Grasp')[0].criticoSiImpacta).toBe(true);
  });
  it('sin decir a quién, se tira como siempre', () => {
    expect(lanzar(mesa(6, ['Paralizado']), 'Fire Bolt', [])[0].tirada.modo).toBeUndefined();
  });
});

it('tras un conjuro de ataque siguen sus pasos, y el crítico automático dobla', () => {
  const ataque = { id: 'a', fecha: 1, autor: 'R', quien: pj, tipo: 'tirada', tirada: { id: 't', dados: [{ tipo: 'd20', valor: 12 }], modificador: 5 }, siguiente: { formula: '1d10', motivo: 'Fire Bolt · daño fuego' }, criticoSiImpacta: true };
  const pasos = (r: unknown[]) => pasosPendientes({ ...base, registro: r as EntradaRegistro[] }, () => true, 1);
  expect(pasos([ataque]).map((x) => x.paso)).toEqual(['impacto']);
  expect(pasos([{ id: 'i', fecha: 1, autor: 'R', quien: pj, tipo: 'impacto', respondeA: 'a', impacta: true }, ataque])[0]).toMatchObject({ paso: 'dano', critico: true });
});
