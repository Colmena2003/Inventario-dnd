import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { PASOS_MAX, pasosPendientes, propuestasPendientes, VIGENCIA_ESPERA, VIGENCIA_PASO } from './siguePaso';
import type { EntradaRegistro, Estado } from './tipos';

const AHORA = 1_000_000_000;
const e0 = estadoInicial();
const pj = e0.personajes[0].id;
const con = (registro: unknown[]): Estado => ({ ...e0, registro: registro as EntradaRegistro[] });
const mio = (x: EntradaRegistro) => x.quien === pj;

const d20 = (valor: number) => ({ id: `t${valor}`, dados: [{ tipo: 'd20', valor }], modificador: 5, motivo: 'Espada · ataque' });
const ataque = (extra: object = {}) => ({
  id: 'a1', fecha: AHORA, autor: 'R', quien: pj, tipo: 'tirada', tirada: d20(12), ataque: { personajeId: pj, objetoId: 'o', ranura: 'cuerpoACuerpo', indice: 0 }, objetivos: ['lobo'], ...extra,
});
const impacto = (impacta: boolean) => ({ id: 'i1', fecha: AHORA, autor: 'R', quien: pj, tipo: 'impacto', respondeA: 'a1', impacta });
const dano = { id: 'd1', fecha: AHORA, autor: 'R', quien: pj, tipo: 'tirada', respondeA: 'a1', tirada: { id: 'td', dados: [{ tipo: 'd8', valor: 4 }], modificador: 3 } };
const aplicacion = (estado: string) => ({ id: 'ap', fecha: AHORA, autor: 'R', quien: pj, tipo: 'aplicacion', estado, tiradaId: 'td', objetivos: [{ id: 'lobo', nombre: 'Lobo', cantidad: 7 }] });
const pasos = (r: unknown[], ahora = AHORA) => pasosPendientes(con(r), mio, ahora).map((x) => x.paso);

describe('el paso que sigue a un ataque', () => {
  it('va de impactar al daño y del daño a aplicarlo, y al aplicarlo no queda nada', () => {
    expect(pasos([ataque()])).toEqual(['impacto']);
    expect(pasos([impacto(true), ataque()])).toEqual(['dano']);
    expect(pasos([dano, impacto(true), ataque()])).toEqual(['aplicar']);
    expect(pasos([aplicacion('propuesta'), dano, impacto(true), ataque()])).toEqual([]);
    expect(pasos([aplicacion('hecha'), dano, impacto(true), ataque()])).toEqual([]);
    // Descartado o deshecho: vuelve a faltar
    expect(pasos([aplicacion('descartada'), dano, impacto(true), ataque()])).toEqual(['aplicar']);
  });

  it('un crítico pasa directo al daño (doblado); una pifia o un fallo no dejan nada', () => {
    const [x] = pasosPendientes(con([ataque({ tirada: d20(20) })]), mio, AHORA);
    expect(x).toMatchObject({ paso: 'dano', critico: true });
    expect(pasos([ataque({ tirada: d20(1) })])).toEqual([]);
    expect(pasos([impacto(false), ataque()])).toEqual([]);
  });

  it('un fallo que hace daño igual (Graze, Potent Cantrip) lo ofrece, y luego aplicarlo', () => {
    const efectos = [{ id: 'g', nombre: 'Maestría: Graze', disparo: 'fallo', tipo: 'dano', formula: '3' }];
    const suyo = { ...dano, efectoId: 'g' };
    expect(pasos([impacto(false), ataque({ efectos })])).toEqual(['fallo']);
    expect(pasos([ataque({ efectos, tirada: d20(1) })])).toEqual(['fallo']);
    expect(pasos([suyo, impacto(false), ataque({ efectos })])).toEqual(['aplicar']);
    expect(pasos([aplicacion('hecha'), suyo, impacto(false), ataque({ efectos })])).toEqual([]);
    expect(pasos([impacto(true), ataque({ efectos })])).toEqual(['dano']);
  });

  it('solo lo mío, reciente y como mucho los últimos', () => {
    expect(pasos([ataque({ quien: 'otro' })])).toEqual([]);
    expect(pasos([ataque()], AHORA + VIGENCIA_PASO + 1)).toEqual([]);
    expect(pasos(Array.from({ length: 6 }, (_, i) => ataque({ id: `x${i}` })))).toHaveLength(PASOS_MAX);
    // Una tirada suelta (sin arma) no pide nada
    expect(pasos([ataque({ ataque: undefined })])).toEqual([]);
  });

  it('un conjuro espera a que todos hayan tirado su salvación', () => {
    const lanz = (pendiente: boolean) => ({
      id: 'l1', fecha: AHORA, autor: 'R', quien: pj, tipo: 'lanzamiento',
      lanzamiento: { nombre: 'Bola de fuego', tiradas: [], objetivos: [], danoPendiente: { atrapados: [{ id: 'lobo', ...(pendiente ? { pendiente: { tipo: 'salvacion' } } : {}) }] } },
    });
    expect(pasos([lanz(true)])).toEqual([]);
    expect(pasos([lanz(false)])).toEqual(['conjuro']);
    expect(pasos([{ ...dano, respondeA: 'l1' }, lanz(false)])).toEqual([]);
  });

  it('si alguien tarda en salvar, el daño se sigue ofreciendo; sin salvaciones caduca antes', () => {
    const lanz = (objetivos: object[]) => ({
      id: 'l1', fecha: AHORA, autor: 'R', quien: pj, tipo: 'lanzamiento',
      lanzamiento: { nombre: 'Bola de fuego', tiradas: [], objetivos, danoPendiente: { atrapados: [{ id: 'lobo' }] } },
    });
    const salvo = { personajeId: 'lobo', nombre: 'Lobo', cambios: [], salvacion: { car: 'des', cd: 14, total: 9, supera: false } };
    expect(pasos([lanz([salvo])], AHORA + VIGENCIA_PASO + 1)).toEqual(['conjuro']);
    expect(pasos([lanz([salvo])], AHORA + VIGENCIA_ESPERA + 1)).toEqual([]);
    expect(pasos([lanz([])], AHORA + VIGENCIA_PASO + 1)).toEqual([]);
  });

  it('al Máster le llegan las propuestas sin resolver, la más antigua primero', () => {
    const p = (id: string, estado = 'propuesta') => ({ ...aplicacion(estado), id });
    expect(propuestasPendientes(con([p('nueva'), p('hecha', 'hecha'), p('vieja')])).map((x) => x.id)).toEqual(['vieja', 'nueva']);
  });
});
