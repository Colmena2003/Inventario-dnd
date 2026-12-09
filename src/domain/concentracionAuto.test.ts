// La concentración que la app tira sola tras cualquier daño (también de conjuros y criaturas) y la de las criaturas.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { danosConcentracion, reaccionarPv } from './automatizacion';
import { migrar } from './objetos';
import type { EfectoTemporal, Estado, Instancia } from './tipos';
import { concentracionDe } from './uso';

const e0: Estado = migrar(estadoInicial());
const [pj1] = e0.personajes;
const bendecir = (lanzadorId?: string): EfectoTemporal => ({ id: `c-${lanzadorId ?? 'x'}`, nombre: 'Bendecir', concentracion: true, modificadores: [], duracion: { tipo: 'indefinida' }, ...(lanzadorId ? { lanzadorId } : {}) } as EfectoTemporal);
const goblin = (pv: number, extra: Partial<Instancia> = {}): Instancia => ({ id: 'i-gob', nombre: 'Chamán goblin', pvActual: pv, pvMax: 12, condiciones: [], efectos: [bendecir()], ...extra } as Instancia);

const conPj = (pv: number, temp = 0): Estado => ({ ...e0, personajes: e0.personajes.map((p) => (p.id === pj1.id ? { ...p, pvActual: pv, pvTemporales: temp, efectos: [bendecir()] } : p)) });

describe('concentración automática', () => {
  it('quien se concentra y recibe daño sin caer: le toca la salvación, con el daño de los PV temporales incluido', () => {
    const antes = conPj(30, 5);
    const despues = conPj(27, 0);
    expect(danosConcentracion(antes, despues)).toEqual([{ id: pj1.id, conjuro: 'Bendecir', dano: 8 }]);
  });

  it('si cae a 0 no hay salvación (ya la ha perdido); sin daño, tampoco', () => {
    expect(danosConcentracion(conPj(30), conPj(0))).toEqual([]);
    expect(danosConcentracion(conPj(30), conPj(30))).toEqual([]);
  });

  it('las criaturas también; y con `soloCriaturas`, los personajes no (ya la piden sus botones)', () => {
    const antes = { ...conPj(30), instancias: [goblin(12)] };
    const despues = { ...conPj(20), instancias: [goblin(5)] };
    expect(danosConcentracion(antes, despues).map((d) => d.id)).toEqual([pj1.id, 'i-gob']);
    expect(danosConcentracion(antes, despues, true)).toEqual([{ id: 'i-gob', conjuro: 'Bendecir', dano: 7 }]);
  });

  it('una criatura a 0 PV o incapacitada pierde la concentración', () => {
    const antes = { ...e0, instancias: [goblin(12)] };
    expect(concentracionDe(reaccionarPv(antes, { ...antes, instancias: [goblin(0)] }), 'i-gob')).toBeNull();
    expect(concentracionDe(reaccionarPv(antes, { ...antes, instancias: [goblin(12, { condiciones: ['Aturdido'] })] }), 'i-gob')).toBeNull();
    expect(concentracionDe(reaccionarPv(antes, { ...antes, instancias: [goblin(6)] }), 'i-gob')).toBe('Bendecir');
  });
});
