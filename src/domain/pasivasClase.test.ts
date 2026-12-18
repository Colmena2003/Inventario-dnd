import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { hoja } from './hoja';
import { tiradaDano, tiradaDeValor } from './ataques';
import { crearTirada } from './dados';
import { crearObjeto } from './objetos';
import { moverObjeto } from './reglas';
import type { Ficha } from './fichas';
import type { Edicion } from './ediciones';
import type { Estado, HabilidadPj, Objeto, Personaje } from './tipos';

const e0 = estadoInicial();
const base = e0.personajes[0];
const rasgo = (nombre: string): HabilidadPj => ({ id: nombre, nombre, tipo: 'clase', compendioId: `clase:x:${nombre.toLowerCase().replace(/[^a-z]+/g, '-')}` });

/** Personajes sin objetos (ni armadura), nivel 5 (competencia +3) salvo que se diga. */
function estado(pjs: Partial<Personaje>[], edicion?: Edicion, fichas: Partial<Ficha>[] = []): Estado {
  const personajes = pjs.map((x, i) => ({ ...base, id: `p${i}`, nombre: `Pj${i} Apellido`, fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10, pvActual: 20, agotamiento: 0, condiciones: [], efectos: [], competencias: { habilidades: [], salvaciones: [] }, clases: [{ clase: 'Guerrero', nivel: 5 }], ...(edicion ? { edicion } : {}), ...x }) as Personaje);
  return {
    ...e0, objetos: [], personajes,
    fichas: fichas.map((f, i) => ({ id: `f${i}`, escenaId: 'esc', actorId: 'p0', x: 0, y: 0, creada: 0, actualizada: 0, ...f }) as Ficha),
  };
}
const h = (e: Estado, i = 0) => hoja(e, e.personajes[i]);

describe('Pasivos de clase que la hoja aplica sola', () => {
  it('Movimiento rápido del bárbaro: +10 pies sin armadura pesada', () => {
    const e = estado([{ habilidades: [rasgo('Fast Movement')] }]);
    expect(h(e).velocidad.caminar.total).toBe(40);
  });

  it('Movimiento sin armadura del monje escala con su nivel de monje', () => {
    const e = estado([{ clases: [{ clase: 'Monje', nivel: 10 }], habilidades: [rasgo('Unarmored Movement')] }]);
    expect(h(e).velocidad.caminar.total).toBe(50);
  });

  it('Sentido del peligro: ventaja en las salvaciones de DES', () => {
    const e = estado([{ habilidades: [rasgo('Danger Sense')] }]);
    expect(h(e).salvaciones.des.vent).toContain('Danger Sense');
    expect(h(e).salvaciones.fue.vent ?? []).toHaveLength(0);
  });

  it('Alma de diamante: competencia en todas las salvaciones; Mente escurridiza: SAB (y CAR en 2024)', () => {
    const alma = estado([{ habilidades: [rasgo('Diamond Soul')] }]);
    expect(Object.values(h(alma).salvaciones).every((s) => s.competente)).toBe(true);
    expect(h(estado([{ habilidades: [rasgo('Slippery Mind')] }], '2014')).salvaciones.car.competente).toBe(false);
    expect(h(estado([{ habilidades: [rasgo('Slippery Mind')] }], '2024')).salvaciones.car.competente).toBe(true);
  });

  it('Campeón primigenio: +4 FUE y CON, hasta 24 en 2014 y 25 en 2024', () => {
    expect(h(estado([{ fue: 22, habilidades: [rasgo('Primal Champion')] }], '2014')).car.fue.total).toBe(24);
    expect(h(estado([{ fue: 22, habilidades: [rasgo('Primal Champion')] }], '2024')).car.fue.total).toBe(25);
  });

  it('Aprendiz de mucho: media competencia en lo que no domina (2014 también en pruebas de característica)', () => {
    const e14 = estado([{ competencias: { habilidades: ['sigilo'], salvaciones: [] }, habilidades: [rasgo('Jack of All Trades')] }], '2014');
    expect(h(e14).habilidades.arcanos.total).toBe(1);
    expect(h(e14).habilidades.sigilo.total).toBe(3);
    expect(h(e14).pruebas.fue.total).toBe(1);
    const e24 = estado([{ habilidades: [rasgo('Jack of All Trades')] }], '2024');
    expect(h(e24).habilidades.arcanos.total).toBe(1);
    expect(h(e24).pruebas.fue.total).toBe(0);
  });

  it('Atleta excepcional: media hacia arriba en FUE/DES/CON (2014) o ventaja en Atletismo (2024)', () => {
    expect(h(estado([{ habilidades: [rasgo('Remarkable Athlete')] }], '2014')).habilidades.atletismo.total).toBe(2);
    const e24 = h(estado([{ habilidades: [rasgo('Remarkable Athlete')] }], '2024'));
    expect(e24.habilidades.atletismo.total).toBe(0);
    expect(e24.habilidades.atletismo.vent).toContain('Remarkable Athlete');
  });

  it('Aura de protección: el CAR del paladín a las salvaciones de quien esté a 10 pies, y Aura de valor', () => {
    const paladin = { clases: [{ clase: 'Paladín', nivel: 10 }], car: 16, habilidades: [rasgo('Aura of Protection'), rasgo('Aura of Courage')] };
    const cerca = estado([paladin, {}], undefined, [{ actorId: 'p0', x: 0, y: 0 }, { actorId: 'p1', x: 2, y: 0 }]);
    expect(h(cerca).salvaciones.int.total).toBe(3);
    expect(h(cerca, 1).salvaciones.int.fuentes.some((f) => f.origen.startsWith('Aura of Protection'))).toBe(true);
    expect(h(cerca, 1).salvaciones.int.total).toBe(3);
    const lejos = estado([paladin, {}], undefined, [{ actorId: 'p0', x: 0, y: 0 }, { actorId: 'p1', x: 3, y: 0 }]);
    expect(h(lejos, 1).salvaciones.int.total).toBe(0);
    // Inconsciente, no da aura (ni a sí mismo)
    const caido = estado([{ ...paladin, pvActual: 0 }, {}], undefined, [{ actorId: 'p0', x: 0, y: 0 }, { actorId: 'p1', x: 1, y: 0 }]);
    expect(h(caido, 1).salvaciones.int.total).toBe(0);
  });

  it('Crítico brutal (2014): dados del arma de más en el crítico cuerpo a cuerpo, según el nivel de bárbaro', () => {
    const de = { tipo: 'personaje' as const, id: 'p0' };
    const conHacha = (x: Partial<Personaje>, ed: Edicion) => {
      const e = crearObjeto(estado([x], ed), { id: '', nombre: 'Gran hacha', icono: 'axe', categoria: 'Armas', rareza: 'común', cantidad: 1, pesoKg: 3, valorPo: 30, propietario: de, equipadoEn: null, tipo: 'arma', ranuraEquipo: 'cuerpoACuerpo', dado: '1d12', tipoDano: 'cortante', propiedades: ['pesada', 'dosManos'] } as Objeto, 'Test');
      const o = e.objetos[e.objetos.length - 1];
      const e2 = moverObjeto(e, o.id, { propietario: de, equipar: { ranura: 'cuerpoACuerpo', indice: 0 } }, 'Test');
      return hoja(e2, e2.personajes[0]).ataques.find((a) => a.objeto.nombre === 'Gran hacha')!;
    };
    const b13 = conHacha({ clases: [{ clase: 'Bárbaro', nivel: 13 }], habilidades: [rasgo('Brutal Critical (2 dice)')] }, '2014');
    expect(tiradaDano(b13, { critico: true })!.seleccion.d12).toBe(4);
    expect(tiradaDano(b13)!.seleccion.d12).toBe(1);
    // Semiorco bárbaro de nivel 9: 1 + 1 de más
    const so = conHacha({ clases: [{ clase: 'Bárbaro', nivel: 9 }], habilidades: [rasgo('Brutal Critical (1 die)'), { id: 'sa', nombre: 'Savage Attacks', tipo: 'raza' }] }, '2014');
    expect(tiradaDano(so, { critico: true })!.seleccion.d12).toBe(4);
    // En 2024 no existe (el bárbaro tiene Golpe brutal)
    expect(conHacha({ clases: [{ clase: 'Bárbaro', nivel: 13 }], habilidades: [rasgo('Brutal Critical (2 dice)')] }, '2024').critExtra).toBeUndefined();
    // Castigo divino mejorado en un arma cuerpo a cuerpo: 1d8 radiante aparte
    const ids = tiradaDano(conHacha({ clases: [{ clase: 'Paladín', nivel: 11 }], habilidades: [rasgo('Improved Divine Smite')] }, '2014'))!;
    expect(ids.partes?.find((x) => x.tipo === 'radiante')?.seleccion.d8).toBe(1);
  });

  it('Talento fiable: con competencia, el d20 de una prueba de habilidad no baja de 10', () => {
    const e = estado([{ competencias: { habilidades: ['sigilo'], salvaciones: [] }, habilidades: [rasgo('Reliable Talent')] }]);
    const hs = h(e).habilidades;
    expect(hs.sigilo.ajusteD20?.minimo).toBe(10);
    expect(hs.arcanos.ajusteD20).toBeUndefined();
    const prep = tiradaDeValor(hs.sigilo, 'Sigilo');
    const t = crearTirada({ quien: 'p0', nombre: 'x', estilo: base.dados!, ...prep }, () => 3);
    expect(t.dados[0].valor).toBe(10);
    expect('ajusteDados' in t).toBe(false);
  });

  it('Suerte del mediano: repite los 1 del d20 en salvaciones, pruebas y ataques (la dote Afortunado no)', () => {
    const e = estado([{ habilidades: [{ id: 'l', nombre: 'Lucky', tipo: 'raza' }] }]);
    const hm = h(e);
    expect(hm.salvaciones.sab.ajusteD20?.repetir).toBe(1);
    expect(hm.habilidades.arcanos.ajusteD20?.repetir).toBe(1);
    expect(hm.desarmado.bono.ajusteD20?.repetir).toBe(1);
    const t = crearTirada({ quien: 'p0', nombre: 'x', estilo: base.dados!, ...tiradaDeValor(hm.salvaciones.sab, 'Salvación') }, ((xs: number[]) => () => xs.shift()!)([1, 7]));
    expect(t.dados[0].valor).toBe(7);
    const dote = h(estado([{ habilidades: [{ id: 'l', nombre: 'Lucky', tipo: 'dote', compendioId: 'dote:lucky' }] }]));
    expect(dote.salvaciones.sab.ajusteD20).toBeUndefined();
  });

  it('Castigo divino mejorado: +1d8 radiante cuerpo a cuerpo; Pureza corporal; Aura de devoción', () => {
    const pal = h(estado([{ clases: [{ clase: 'Paladín', nivel: 11 }], habilidades: [rasgo('Improved Divine Smite')] }]));
    expect(pal.desarmado.extras.some((x) => x.origen === 'Improved Divine Smite')).toBe(false);
    const monje = h(estado([{ habilidades: [rasgo('Purity of Body')] }]));
    expect(monje.mods.some((m) => m.objetivo === 'inmuneCondicion' && m.texto === 'envenenado')).toBe(true);
    const dev = estado([{ clases: [{ clase: 'Paladín', nivel: 7 }], habilidades: [rasgo('Aura of Devotion')] }, {}], undefined, [{ actorId: 'p0', x: 0, y: 0 }, { actorId: 'p1', x: 1, y: 0 }]);
    expect(h(dev, 1).mods.some((m) => m.objetivo === 'inmuneCondicion' && m.texto === 'hechizado')).toBe(true);
  });
});
