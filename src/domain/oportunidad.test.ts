import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type Quien } from './acciones';
import { prepararAtaqueCriatura } from './ataqueCriatura';
import { sinEnemigos } from './combateMesa';
import { agotadoRecurso, economiaDe, gastar } from './economia';
import { prepararInstancias } from './encuentro';
import { migrar } from './objetos';
import { armasOportunidad, ataquesOportunidad, oportunidadesPendientes, VIGENCIA_OPORTUNIDAD } from './oportunidad';
import { fotoTurno, resumenTurno } from './resumenTurno';
import type { Criatura, EntradaRegistro, Estado } from './tipos';

const AHORA = 5_000_000;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const lobo = {
  id: 'lobo', nombre: 'Lobo', actitud: 'agresiva', pv: 11, ca: 13, botin: [], creada: 0, actualizada: 0,
  habilidades: [
    { id: 'mord', tipo: 'accion', nombre: 'Mordisco', descripcion: 'Melee Weapon Attack: +4 to hit, reach 5 ft., one target. Hit: 7 (2d4 + 2) piercing damage.' },
    { id: 'escupe', tipo: 'accion', nombre: 'Escupitajo', descripcion: 'Ranged Weapon Attack: +4 to hit, range 30/60 ft., one target. Hit: 3 (1d6) acid damage.' },
    { id: 'rugir', tipo: 'accion', nombre: 'Rugir', descripcion: 'Ruge.' },
  ],
} as unknown as Criatura;
const base: Estado = { ...migrar(estadoInicial()), bestiario: [lobo] };
const [pj, pj2] = base.personajes;

function pelea(turno: string): Estado {
  const p = prepararInstancias(base, 'lobo', 2, { idBase: 'i', ahora: 0 });
  if (!p.ok) throw new Error(p.motivo);
  const e = aplicarAccion(base, accion({ tipo: 'crear-instancias', instancias: p.instancias }, dm));
  const orden = [pj.id, pj2.id, 'i:0', 'i:1'].map((id, i) => ({ id, tipo: id.startsWith('i:') ? 'criatura' as const : 'personaje' as const, iniciativa: 20 - i, desempate: 0 }));
  return { ...e, encuentro: { activo: true, ronda: 1, turno, orden } } as Estado;
}
const aviso = (atacante: string, objetivo: string, fecha = AHORA, id = `${atacante}${fecha}`) => ({ id, fecha, autor: 'x', tipo: 'mensaje', texto: '…', oportunidad: { atacante, objetivo } }) as EntradaRegistro;
const con = (e: Estado, ...registro: EntradaRegistro[]): Estado => ({ ...e, registro });

describe('el ataque de oportunidad, listo para pulsar', () => {
  const jugador = { esDm: false, personajes: [pj.id] }, master = { esDm: true, personajes: [] };

  it('a cada uno lo suyo: al jugador, su personaje; al Máster, las criaturas', () => {
    const e = con(pelea('i:0'), aviso(pj.id, 'i:0'), aviso('i:1', pj2.id));
    expect(oportunidadesPendientes(e, jugador, AHORA).map((x) => x.objetivo)).toEqual(['i:0']);
    expect(oportunidadesPendientes(e, master, AHORA).map((x) => x.atacante)).toEqual(['i:1']);
  });

  it('se va al gastar la reacción, al llegar su turno, con el tiempo, si cae o sin combate', () => {
    const e = con(pelea('i:0'), aviso(pj.id, 'i:0'));
    const hay = (x: Estado, ahora = AHORA) => oportunidadesPendientes(x, jugador, ahora).length;
    expect(hay(e)).toBe(1);
    expect(hay(gastar(e, pj.id, 'reaccion'))).toBe(0);
    expect(hay({ ...e, encuentro: { ...e.encuentro!, turno: pj.id } })).toBe(0);
    expect(hay(e, AHORA + VIGENCIA_OPORTUNIDAD + 1)).toBe(0);
    expect(hay({ ...e, instancias: e.instancias!.map((i) => ({ ...i, pvActual: 0 })) })).toBe(0);
    expect(hay({ ...e, encuentro: { ...e.encuentro!, activo: false } })).toBe(0);
  });

  it('si se le escapa dos veces, una sola tarjeta', () => {
    const e = con(pelea('i:0'), aviso(pj.id, 'i:0', AHORA, 'b'), aviso(pj.id, 'i:0', AHORA - 5, 'a'));
    expect(oportunidadesPendientes(e, jugador, AHORA).map((x) => x.id)).toEqual(['b']);
  });

  it('la criatura: solo lo cuerpo a cuerpo, también con la acción gastada, y gasta la reacción', () => {
    const e = gastar(pelea(pj.id), 'i:0', 'accion');
    expect(ataquesOportunidad(e, 'i:0').map((h) => h.id)).toEqual(['mord']);
    const r = prepararAtaqueCriatura(e, { instanciaId: 'i:0', habilidadId: 'mord', objetivos: [pj.id], reaccion: true }, () => 2);
    if (!r.ok) throw new Error(r.motivo);
    const entrada = { id: 'e', fecha: 1, autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta } as EntradaRegistro;
    const d = aplicarAccion(e, accion({ tipo: 'ataque-criatura', plan: r.plan, entrada }, dm));
    expect(agotadoRecurso(d, 'i:0', 'reaccion')).toBe(true);
    expect(economiaDe(d, 'i:0').accion).toEqual(economiaDe(e, 'i:0').accion);
    expect(ataquesOportunidad(d, 'i:0')).toEqual([]);
    expect(prepararAtaqueCriatura(e, { instanciaId: 'i:0', habilidadId: 'mord', objetivos: [pj.id] }).ok).toBe(false);
  });

  it('un personaje siempre tiene con qué: sus armas cuerpo a cuerpo o los puños', () => {
    for (const p of base.personajes) {
      const l = armasOportunidad(base, p);
      expect(l.length).toBeGreaterThan(0);
      expect(l.every((a) => !a.alcancePies || a.alcancePies.cuerpo !== undefined)).toBe(true);
    }
  });
});

describe('no quedan enemigos', () => {
  it('solo con todos caídos, en marcha y sin nadie por entrar', () => {
    const e = pelea(pj.id);
    const caidos = { ...e, instancias: e.instancias!.map((i) => ({ ...i, pvActual: 0 })) };
    expect(sinEnemigos(e)).toBe(false);
    expect(sinEnemigos({ ...caidos, instancias: caidos.instancias.map((i, n) => (n ? i : { ...i, pvActual: 3 })) })).toBe(false);
    expect(sinEnemigos(caidos)).toBe(true);
    // Los que ya tiraron siguen apuntados en la lista de espera: no cuentan
    expect(sinEnemigos({ ...caidos, encuentro: { ...caidos.encuentro!, esperando: [pj.id, 'i:0'] } })).toBe(true);
    expect(sinEnemigos({ ...caidos, encuentro: { ...caidos.encuentro!, esperando: [pj.id, 'i:1'], orden: caidos.encuentro!.orden.filter((p) => p.id !== 'i:1') } })).toBe(false);
    expect(sinEnemigos({ ...caidos, encuentro: { ...caidos.encuentro!, orden: caidos.encuentro!.orden.filter((p) => p.tipo === 'personaje') } })).toBe(false);
  });
});

describe('lo que ha pasado desde tu último turno', () => {
  const resumen = (a: Estado, b: Estado) => resumenTurno(fotoTurno(a, pj.id)!, fotoTurno(b, pj.id)!, b).map((x) => x.texto);

  it('la vida, las condiciones y quién ha caído; nada si nada ha cambiado', () => {
    const a = pelea('i:0');
    expect(resumen(a, a)).toEqual([]);
    const b: Estado = {
      ...a,
      personajes: a.personajes.map((p) => (p.id === pj.id ? { ...p, pvActual: p.pvActual - 5, condiciones: ['Derribado'] } : p)),
      instancias: a.instancias!.map((i) => (i.id === 'i:1' ? { ...i, pvActual: 0 } : i)),
    };
    const r = resumen(a, b);
    expect(r).toContain('−5 PV');
    expect(r).toContain('Derribado');
    expect(r.at(-1)).toMatch(/^ha caído Lobo/);
    expect(resumen(b, a)).toContain('ya no: Derribado');
  });

  it('una criatura escondida que cae no se dice', () => {
    const a0 = pelea('i:0');
    const a = { ...a0, instancias: a0.instancias!.map((i) => ({ ...i, oculta: true })) };
    expect(resumen(a, { ...a, instancias: a.instancias.map((i) => ({ ...i, pvActual: 0 })) })).toEqual([]);
  });
});
