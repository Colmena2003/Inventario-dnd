import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { cambiarEdicion, type Edicion } from './ediciones';
import { hoja } from './hoja';
import type { Estado, Objeto, Personaje } from './tipos';

// Polearm Master. [2014] «attack with only a glaive, halberd, quarterstaff, or spear… a melee attack with the opposite end
// of the weapon… The weapon's damage die for this attack is a d4, and the attack deals bludgeoning damage». [2024] Pole
// Strike: «a Quarterstaff, a Spear, or a weapon that has the Heavy and Reach properties… The weapon deals Bludgeoning
// damage, and the weapon's damage die for this attack is a d4». Sale como un ataque más, con el modificador y la magia del arma.
const e0 = estadoInicial();
const arma = (id: string, nombre: string, extra: Partial<Objeto>): Objeto => ({
  id, nombre, rareza: 'común', cantidad: 1, icono: 'sword', categoria: 'Armas', tipo: 'arma', pesoKg: 1, valorPo: 1,
  propietario: { tipo: 'personaje', id: 'pj-a' }, equipadoEn: { ranura: 'cuerpoACuerpo', indice: 0 }, ranuraEquipo: 'cuerpoACuerpo', ...extra,
} as Objeto);
const GUJA = arma('o-guja', 'Glaive', { tipoArma: 'marcial', dado: '1d10', tipoDano: 'cortante', propiedades: ['pesada', 'alcance', 'dosManos'], bonoMagico: 1 });
const BASTON = arma('o-baston', 'Quarterstaff', { tipoArma: 'sencilla', dado: '1d6', tipoDano: 'contundente', propiedades: ['versatil'], dadoVersatil: '1d8' });
const PICA = arma('o-pica', 'Pike', { tipoArma: 'marcial', dado: '1d10', tipoDano: 'perforante', propiedades: ['pesada', 'alcance', 'dosManos'] });
const ESPADA = arma('o-esp', 'Longsword', { tipoArma: 'marcial', dado: '1d8', tipoDano: 'cortante', propiedades: ['versatil'], dadoVersatil: '1d10' });

function ataques(ed: Edicion, objs: Objeto[], conDote = true) {
  const p: Personaje = { ...e0.personajes[0], id: 'pj-a', edicion: ed, fue: 16, habilidades: conDote ? [{ id: 'd', nombre: 'Polearm Master', tipo: 'dote' }] : [], efectos: [] };
  const e: Estado = cambiarEdicion({ ...e0, personajes: [p], objetos: objs }, ed);
  return hoja(e, e.personajes[0]).ataques;
}
const extremo = (xs: ReturnType<typeof ataques>) => xs.find((a) => a.objeto.nombre.includes('otro extremo'));

describe('Polearm Master: el golpe con el otro extremo', () => {
  it('con la guja +1: 1d4 contundente, más FUE y la magia del arma (2014 y 2024)', () => {
    for (const ed of ['2014', '2024'] as const) {
      const xs = ataques(ed, [GUJA]);
      const normal = xs.find((a) => a.objeto.id === GUJA.id)!, x = extremo(xs)!;
      expect(x.dado).toBe('1d4');
      expect(x.tipo?.toLowerCase()).toBe('contundente');
      expect(x.danoMod.total).toBe(normal.danoMod.total);
      expect(x.bono.total).toBe(normal.bono.total);
      expect(normal.dado).toBe('1d10');
    }
  });

  it('el bastón también (sin su dado versátil)', () => {
    expect(extremo(ataques('2024', [BASTON]))!.dado).toBe('1d4');
  });

  it('la pica: en 2024 sí (pesada y con alcance); en 2014 no está en la lista', () => {
    expect(extremo(ataques('2024', [PICA]))).toBeDefined();
    expect(extremo(ataques('2014', [PICA]))).toBeUndefined();
  });

  it('sin la dote o con una espada, no hay otro extremo', () => {
    expect(extremo(ataques('2024', [GUJA], false))).toBeUndefined();
    expect(extremo(ataques('2024', [ESPADA]))).toBeUndefined();
  });
});
