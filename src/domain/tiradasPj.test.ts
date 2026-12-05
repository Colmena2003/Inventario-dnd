// Afortunado (mediano, con las razas reales del compendio) y Talento fiable del pícaro: tiradasPj.ts.
import { describe, expect, it } from 'vitest';
import razas from '../data/compendio/razas.json';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type Quien } from './acciones';
import { rasgoDeEntrada, type EntradaCompendio } from './compendio';
import { crearTirada, ESTILO_DM, total, type Tirada } from './dados';
import { migrar } from './objetos';
import { prepararRespuesta } from './pedidas';
import { esAfortunado } from './rasgosRaza';
import { ajustarD20, habilidadDeMotivo } from './tiradasPj';
import type { Estado, HabilidadPj, Personaje } from './tipos';

const RAZAS = razas as unknown as EntradaCompendio[];
const base: Estado = migrar(estadoInicial());
const pjId = base.personajes[0].id;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };

function de(idRaza: string | null, datos: Partial<Personaje> = {}): Estado {
  const hs: HabilidadPj[] = idRaza ? [{ ...rasgoDeEntrada(RAZAS.find((r) => r.id === idRaza)! as never, 'r'), id: 'r' }] : [];
  return { ...base, personajes: base.personajes.map((p) => (p.id === pjId ? { ...p, clases: [{ clase: 'Guerrero', nivel: 5 }], habilidades: hs, efectos: [], ...datos } : p)) };
}
/** Un generador que saca esos números, en orden. */
const salen = (...n: number[]) => () => n.shift() ?? 10;
const d20 = (valores: number[], motivo: string, extra: Partial<Tirada> = {}): Tirada => ({
  id: 't', fecha: 1, quien: pjId, nombre: 'X', estilo: ESTILO_DM, dados: valores.map((valor) => ({ tipo: 'd20' as const, valor })), modificador: 3, motivo, ...extra,
});

describe('Afortunado', () => {
  it('lo tienen los seis medianos de 2014, el de 2024 y los dos kithkin de Lorwyn, y no la dote', () => {
    const con = RAZAS.filter((r) => r.categoria === 'raza' && esAfortunado({ compendioId: r.id, nombre: r.nombre, descripcion: r.descripcion }));
    expect(con.map((r) => r.id).sort()).toEqual([
      'raza:halfling-2024', 'raza:halfling-ghostwise-scag', 'raza:halfling-lotusden-egw', 'raza:halfling-mark-of-healing-erlw',
      'raza:halfling-mark-of-hospitality-erlw', 'raza:kithkin-lorwyn-2024-lfl', 'raza:kithkin-shadowmoor-2024-lfl', 'raza:lightfoot-halfling',
      'raza:strongheart-halfling',
    ]);
    expect(esAfortunado({ nombre: 'Afortunado', tipo: 'dote' })).toBe(false);
  });

  it('vuelve a tirar el 1 natural de ataques, pruebas y salvaciones, una vez, y lo dice', () => {
    const e = de('raza:lightfoot-halfling');
    for (const motivo of ['Daga · ataque', 'Sigilo', 'Salvación de SAB']) {
      const t = ajustarD20(e, d20([1], motivo), salen(14));
      expect(t.dados[0].valor, motivo).toBe(14);
      expect(t.motivo, motivo).toMatch(/Afortunado \(1 → 14\)$/);
      // Si vuelve a salir 1, se queda
      const dos = ajustarD20(e, d20([1], motivo), salen(1));
      expect(ajustarD20(e, dos, salen(20)).dados[0].valor, motivo).toBe(1);
    }
  });

  it('con desventaja, el 1 que cuenta; con ventaja y un 1 que no cuenta, nada', () => {
    const e = de('raza:halfling-2024');
    const desv = ajustarD20(e, d20([12, 1], 'Atletismo', { modo: 'desventaja' }), salen(17));
    expect(desv.dados.map((d) => d.valor)).toEqual([12, 17]);
    expect(total(desv)).toBe(15);
    const vent = d20([12, 1], 'Atletismo', { modo: 'ventaja' });
    expect(ajustarD20(e, vent, salen(17))).toBe(vent);
  });

  it('no toca el daño, un d20 suelto sin motivo, a quien no es mediano ni si la campaña lo apaga', () => {
    const e = de('raza:lightfoot-halfling');
    const suelto = d20([1], '');
    expect(ajustarD20(e, { ...suelto, motivo: undefined }, salen(14))).toEqual({ ...suelto, motivo: undefined });
    const dano = { ...d20([1], 'Daga · daño') };
    expect(ajustarD20(e, dano, salen(14))).toBe(dano);
    const humano = d20([1], 'Sigilo');
    expect(ajustarD20(de('raza:goliath-mpmm'), humano, salen(14))).toBe(humano);
    const apagado = aplicarAccion(e, accion({ tipo: 'automatismo', cual: 'd20', si: false }, dm));
    expect(ajustarD20(apagado, humano, salen(14))).toBe(humano);
  });

  it('vale en las tiradas que resuelve la app: una prueba pedida por el DM', () => {
    const e = de('raza:strongheart-halfling');
    const pedida = { id: 'pd', fecha: 1, autor: 'DM', tipo: 'pedida', que: { tipo: 'salvacion', car: 'des' }, a: [pjId] } as never;
    const t = prepararRespuesta(e, pedida, pjId, salen(1, 9))!;
    expect(t.dados[0].valor).toBe(9);
    expect(t.motivo).toMatch(/Afortunado/);
  });
});

describe('Talento fiable', () => {
  const picaro = (nivel: number, competencias: Personaje['competencias'] = { habilidades: ['sigilo'] }) =>
    de(null, { clases: [{ clase: 'Pícaro', nivel }], competencias });

  it('reconoce la habilidad por el motivo', () => {
    expect(habilidadDeMotivo('Sigilo')).toBe('sigilo');
    expect(habilidadDeMotivo('Juego de manos · bolsillo')).toBe('juegoDeManos');
    expect(habilidadDeMotivo('Salvación de DES')).toBeNull();
  });

  it('a nivel 11, un d20 de 9 o menos cuenta como 10 en las habilidades en que es competente', () => {
    const e = picaro(11);
    const t = ajustarD20(e, crearTirada({ quien: pjId, nombre: 'X', estilo: ESTILO_DM, seleccion: { d20: 1 }, modificador: 7, motivo: 'Sigilo' }, salen(3)));
    expect(t.dados[0].valor).toBe(3);
    expect(total(t)).toBe(17);
    expect(t.motivo).toBe('Sigilo · Talento fiable (3 → 10)');
    // Con Guía (1d4), el dado extra sigue sumando
    const guia = ajustarD20(e, crearTirada({ quien: pjId, nombre: 'X', estilo: ESTILO_DM, seleccion: { d20: 1, d4: 1 }, modificador: 7, motivo: 'Sigilo' }, salen(2, 3)));
    // (el d4 sale antes que el d20: van de menos a más caras)
    expect(total(guia)).toBe(19);
    // Un 12 no cambia
    const alto = crearTirada({ quien: pjId, nombre: 'X', estilo: ESTILO_DM, seleccion: { d20: 1 }, modificador: 7, motivo: 'Sigilo' }, salen(12));
    expect(ajustarD20(e, alto)).toBe(alto);
  });

  it('no sin competencia, ni en salvaciones, ni antes del nivel 11', () => {
    const sinComp = crearTirada({ quien: pjId, nombre: 'X', estilo: ESTILO_DM, seleccion: { d20: 1 }, modificador: 1, motivo: 'Arcanos' }, salen(3));
    expect(ajustarD20(picaro(11), sinComp)).toBe(sinComp);
    const salv = crearTirada({ quien: pjId, nombre: 'X', estilo: ESTILO_DM, seleccion: { d20: 1 }, modificador: 1, motivo: 'Salvación de DES' }, salen(3));
    expect(ajustarD20(picaro(11), salv)).toBe(salv);
    const sigilo = crearTirada({ quien: pjId, nombre: 'X', estilo: ESTILO_DM, seleccion: { d20: 1 }, modificador: 1, motivo: 'Sigilo' }, salen(3));
    expect(ajustarD20(picaro(10), sigilo)).toBe(sigilo);
  });
});
