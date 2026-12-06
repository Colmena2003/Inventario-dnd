// Las reglas de mesa que aplica el Cofre (reglasMesa.ts): el daño de los críticos y la duración de los descansos. Y el
// rango de crítico, que se puede bajar del 20 al 1 (la dueña, 2026-12-06).
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { tiradaAtaque, tiradaDano } from './ataques';
import { criticoDe, crearTirada, dadosCriticos, esTirada, ESTILO_DM, formulaCritica, RANGOS_CRITICO, textoCritico } from './dados';
import { prepararDescanso } from './descanso';
import { cambiarHerramientas } from './herramientas';
import { hoja } from './hoja';
import { REGLAS_SIN_APLICAR, segundosDescanso, textoDescanso, type ReglasMesa } from './reglasMesa';
import { segundosDe } from './reloj';
import type { Estado } from './tipos';

const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm));
const conReglas = (e: Estado, mesa: ReglasMesa): Estado => ({ ...e, party: { ...e.party, reglas: { ...e.party.reglas, mesa } } });
const e0 = cambiarHerramientas(estadoInicial(), { hambre: false });

describe('regla de mesa: el daño de los críticos', () => {
  it('«Doblar los dados» (por defecto) dobla los dados y no el número fijo', () => {
    expect(formulaCritica('2d6+3')).toBe('4d6+3');
    expect(formulaCritica('2d6+3', undefined, 'doblar')).toBe('4d6+3');
  });

  it('«Máximo + tirada»: una tanda vale su máximo y la otra se tira', () => {
    expect(dadosCriticos({ seleccion: { d6: 2 }, modificador: 3 }, undefined, 'maximo')).toEqual({ seleccion: { d6: 2 }, modificador: 15 });
    expect(formulaCritica('1d8+3', undefined, 'maximo')).toBe('1d8+11');
  });

  it('el crítico propio del arma manda sobre la regla de la mesa', () => {
    expect(formulaCritica('2d4', { modo: 'extra', formula: '3d4' }, 'maximo')).toBe('5d4');
    expect(textoCritico({ modo: 'extra', formula: '1d4' }, 'maximo')).toBe('dados de más');
    expect(textoCritico(undefined, 'maximo')).toBe('máximo + tirada');
    expect(textoCritico()).toBe('dados dobles');
  });

  it('el daño de un arma de la hoja sigue la regla de la mesa', () => {
    const p = e0.personajes.find((x) => hoja(e0, x).ataques.some((a) => /^\d+d\d+$/.test(a.dado)))!;
    const a = hoja(e0, p).ataques.find((x) => /^\d+d\d+$/.test(x.dado))!;
    const normal = tiradaDano(a, { critico: true })!;
    const maximo = tiradaDano(a, { critico: true, mesa: 'maximo' })!;
    const dados = (s: Record<string, number | undefined>) => Object.values(s).reduce<number>((n, x) => n + (x ?? 0), 0);
    expect(dados(maximo.seleccion)).toBe(dados(normal.seleccion) / 2);
    expect(maximo.modificador).toBeGreaterThan(normal.modificador);
    expect(maximo.danoCritico).toBe(true);
  });

  it('ya no sale el aviso de «la app aún no la aplica» en críticos ni descansos', () => {
    expect(REGLAS_SIN_APLICAR.has('critico')).toBe(false);
    expect(REGLAS_SIN_APLICAR.has('descansos')).toBe(false);
  });
});

describe('rango de crítico del 20 al 1', () => {
  it('se puede elegir cualquier número del 20 al 1', () => {
    expect(RANGOS_CRITICO).toEqual(Array.from({ length: 20 }, (_, i) => 20 - i));
  });

  it('una tirada con crítico desde el 1 es válida y cualquier d20 es crítico', () => {
    const t = crearTirada({ quien: 'dm', nombre: 'DM', estilo: ESTILO_DM, seleccion: { d20: 1 }, modificador: 0, critMin: 1 }, () => 1);
    expect(esTirada(t)).toBe(true);
    expect(criticoDe(t)).toBe('exito');
  });

  it('un arma puede bajar el crítico por debajo de 15', () => {
    const p = e0.personajes.find((x) => hoja(e0, x).ataques.some((a) => e0.objetos.some((o) => o.id === a.objeto.id)))!;
    const a0 = hoja(e0, p).ataques.find((x) => e0.objetos.some((o) => o.id === x.objeto.id))!;
    const e1: Estado = { ...e0, objetos: e0.objetos.map((o) => (o.id === a0.objeto.id ? { ...o, critico: 10, requiereSintonizacion: false } : o)) };
    const a1 = hoja(e1, p).ataques.find((x) => x.objeto.id === a0.objeto.id)!;
    expect(a1.critico).toBe(10);
    expect(tiradaAtaque(a1).critMin).toBe(10);
  });
});

describe('regla de mesa: la duración de los descansos', () => {
  it('normales, heroicos y realistas (Guía del Máster)', () => {
    expect(segundosDescanso('normal', 'corto')).toBe(3600);
    expect(segundosDescanso('heroico', 'corto')).toBe(300);
    expect(segundosDescanso('heroico', 'largo')).toBe(3600);
    expect(segundosDescanso('realista', 'corto')).toBe(8 * 3600);
    expect(segundosDescanso('realista', 'largo')).toBe(7 * 24 * 3600);
    expect(textoDescanso('heroico', 'corto')).toBe('Cinco minutos de pausa.');
    expect(textoDescanso('realista', 'largo')).toBe('Siete días.');
  });

  for (const [regla, tipo, segundos] of [['normal', 'largo', 8 * 3600], ['heroico', 'corto', 300], ['realista', 'largo', 7 * 24 * 3600]] as const) {
    it(`un descanso ${tipo} ${regla} hace avanzar el reloj ${segundos / 60} minutos`, () => {
      const e1 = conReglas(e0, { descansos: regla });
      const ids = e1.personajes.map((p) => p.id);
      const plan = prepararDescanso(e1, ids, tipo);
      const e2 = hacer(e1, { tipo: 'descansar', plan });
      expect(segundosDe(e2) - segundosDe(e1)).toBe(segundos);
    });
  }

  it('los efectos con duración gastan lo que dura el descanso', () => {
    const p = e0.personajes[0];
    const conEfecto = hacer(e0, { tipo: 'aplicar-efecto', ids: [p.id], efecto: { id: 'ef', nombre: 'Armadura de mago', duracion: { tipo: 'tiempo', segundos: 2 * 3600 }, modificadores: [] } });
    const sigue = (e: Estado) => !!e.personajes.find((x) => x.id === p.id)?.efectos?.some((x) => x.nombre === 'Armadura de mago');
    // Un descanso corto heroico (5 minutos) no se la quita; uno corto realista (8 horas), sí
    const heroico = conReglas(conEfecto, { descansos: 'heroico' });
    expect(sigue(hacer(heroico, { tipo: 'descansar', plan: prepararDescanso(heroico, [p.id], 'corto') }))).toBe(true);
    const realista = conReglas(conEfecto, { descansos: 'realista' });
    expect(sigue(hacer(realista, { tipo: 'descansar', plan: prepararDescanso(realista, [p.id], 'corto') }))).toBe(false);
  });
});
