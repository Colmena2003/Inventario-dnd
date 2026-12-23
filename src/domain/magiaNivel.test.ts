import { describe, expect, it } from 'vitest';
import { cargarCompendio } from '../data/compendio';
import { estadoInicial } from '../data/semilla';
import { claveDe } from './cambiosNivel';
import { aprender, casar, magiaDeNivel, motivoAprender, olvidar, pideDe, soltar } from './magiaNivel';
import { aplicarNivel, catalogoDe, faltaEnNivel, gananciaDeNivel, type Catalogo, type DecisionesNivel } from './progresion';
import { alAzar, subirHasta } from './subirPrueba';
import type { Personaje } from './tipos';

const todo = await cargarCompendio();
const CAT = { '2014': catalogoDe(todo, '2014'), '2024': catalogoDe(todo, '2024') };
let n = 0;
const ids = () => `m${++n}`;

/** Un personaje de verdad a `nivel - 1`, con conjuros de su lista, y lo que gana en `nivel`. */
function sube(id: string, nivel: number, sub?: string) {
  const cat: Catalogo = id.endsWith('2024') ? CAT['2024'] : CAT['2014'], clase = cat.clases.find((c) => c.id === id)!;
  const suyos = { ...cat, conjuros: cat.conjuros.filter((x) => x.clases.includes(clase.conjuros ? clase.nombre : 'Mago')) };
  const base = { ...estadoInicial().personajes[0], edicion: cat.edicion, clases: [], habilidades: [], niveles: [], fue: 14, des: 14, con: 14, int: 16, sab: 16, car: 16, pvMax: 1, pvActual: 1, efectos: [] } as unknown as Personaje;
  const { p, parado } = subirHasta(suyos, base, clase, sub ?? clase.subclases![0].id, nivel - 1);
  expect(parado).toBeFalsy();
  return { cat, clase, p, g: gananciaDeNivel(clase, nivel, p), de: (nombre: string) => cat.conjuros.find((x) => x.nombre === nombre)! };
}
const nuevos = (m: ReturnType<typeof magiaDeNivel>) => m.huecos.filter((h) => h.tipo !== 'cambio').length;

describe('casar', () => {
  it('mueve lo ya puesto para que quepa el siguiente', () => {
    const [a, b] = CAT['2014'].conjuros;
    const h = [{ id: '1', acepta: () => true }, { id: '2', acepta: (x: typeof a) => x === a }];
    expect([...casar(h, [a, b])!.entries()].sort()).toEqual([['1', b], ['2', a]]);
    expect(casar(h, [b, CAT['2014'].conjuros[2]])).toBeNull();
  });
});

describe('olvidar un conjuro para aprender otro', () => {
  it.each(['clase:warlock', 'clase:warlock-2024', 'clase:sorcerer', 'clase:sorcerer-2024', 'clase:bard', 'clase:bard-2024'])('%s: aprende el nuevo, olvida uno y entra otro', (id) => {
    const { cat, clase, p, g } = sube(id, 5);
    let d: DecisionesNivel = { ...alAzar(cat, clase, 5, p), conjuros: undefined };
    const ver = () => magiaDeNivel(cat, g, p, d);
    const libre = (nivel: number) => ver().lista.find((x) => x.conjuro.nivel === nivel && !ver().huecos.some((h) => h.puesto === x) && !motivoAprender(ver(), x))!;
    expect(ver().estrena).toBe(3);
    // Los nuevos de este nivel
    for (let i = nuevos(ver()); i > 0; i--) d = aprender(ver(), d, libre(ver().huecos.find((h) => !h.puesto)!.truco ? 0 : 3));
    const lleno = ver();
    const otro = lleno.lista.find((x) => x.conjuro.nivel === 3 && motivoAprender(lleno, x))!;
    expect(motivoAprender(lleno, otro)).toBe('Para aprenderlo, olvida antes un conjuro de los tuyos');
    expect(aprender(lleno, d, otro)).toBe(d);
    // Olvida uno y ya cabe
    const fuera = lleno.tiene.find((y) => y.nivel > 0 && y.cambio && !y.motivo)!;
    d = olvidar(cat, g, p, d, fuera);
    expect(motivoAprender(ver(), otro)).toBeNull();
    expect(faltaEnNivel(cat, g, d, p)).toHaveLength(1);
    d = aprender(ver(), d, otro);
    expect(ver().huecos.every((h) => h.puesto)).toBe(true);
    const q = aplicarNivel(p, cat, clase, 5, d, ids);
    expect(q.habilidades!.some((h) => claveDe(h) === claveDe(fuera.h))).toBe(false);
    expect(q.habilidades!.some((h) => h.compendioId === otro.id)).toBe(true);
    // Echarse atrás suelta el que ya no cabe
    const vuelta = olvidar(cat, g, p, d, ver().tiene.find((y) => y.olvidado)!);
    expect(vuelta.cambios).toBeUndefined();
    expect(vuelta.conjuros).toHaveLength(nuevos(lleno));
  });

  it('en 2014 el brujo solo cambia un truco en los niveles de mejora (Eldritch Versatility)', () => {
    const truco = (nivel: number) => { const { cat, g, p } = sube('clase:warlock', nivel); return magiaDeNivel(cat, g, p, {}).tiene.some((y) => y.nivel === 0 && y.cambio); };
    expect(truco(5)).toBe(false);
    expect(truco(8)).toBe(true);
  });

  it('el clérigo de 2024 cambia un truco al subir, no los conjuros: esos, al descansar', () => {
    const { cat, g, p } = sube('clase:cleric-2024', 5, 'subclase:cleric-life-2024');
    const m = magiaDeNivel(cat, g, p, {});
    expect(m.tiene.filter((y) => y.cambio).every((y) => y.nivel === 0)).toBe(true);
    expect(m.tiene.some((y) => y.cambio)).toBe(true);
  });
});

describe('lo que se aprende', () => {
  it('el caballero sobrenatural de 2014 elige por escuelas, y el de cualquiera queda libre', () => {
    const { cat, g, p, de } = sube('clase:fighter', 3, 'subclase:fighter-eldritch-knight');
    let d: DecisionesNivel = { subclaseId: 'subclase:fighter-eldritch-knight' };
    const g3 = gananciaDeNivel(cat.clases.find((c) => c.id === 'clase:fighter')!, 3, p, d.subclaseId);
    expect(g.nivel).toBe(3);
    const ver = () => magiaDeNivel(cat, g3, p, d);
    expect(ver().huecos.filter((h) => !h.truco)).toHaveLength(3);
    // El de otra escuela entra primero y no estorba a los de abjuración y evocación
    for (const x of ['Find Familiar', 'Shield', 'Magic Missile']) d = aprender(ver(), d, de(x));
    expect(ver().huecos.filter((h) => !h.truco).map((h) => h.puesto?.nombre).sort()).toEqual(['Find Familiar', 'Magic Missile', 'Shield']);
    d = soltar(ver(), d, de('Shield'));
    expect(motivoAprender(ver(), de('Sleep'))).not.toBeNull();
    expect(motivoAprender(ver(), de('Alarm'))).toBeNull();
  });

  it('el clérigo de 2014 prepara de toda su lista, sin tope ni obligación', () => {
    const { cat, g, p } = sube('clase:cleric', 5);
    let d: DecisionesNivel = {};
    expect(magiaDeNivel(cat, g, p, d).libre).toBe(true);
    for (let i = 0; i < 4; i++) { const m = magiaDeNivel(cat, g, p, d); d = aprender(m, d, m.lista.find((x) => x.conjuro.nivel === 3 && !m.anadidos.includes(x) && !motivoAprender(m, x))!); }
    expect(magiaDeNivel(cat, g, p, d).anadidos).toHaveLength(4);
  });

  it('dice en qué niveles queda algo por elegir', () => {
    const { cat, g, p } = sube('clase:wizard', 4);
    const m = magiaDeNivel(cat, g, p, {});
    expect([0, 1, 2, 3].map((k) => pideDe(m, k))).toEqual([true, true, true, false]);
  });

  it('el mago de 2024 apunta 2 en el libro cada nivel, y 6 al empezar', () => {
    const { cat, clase, g, p } = sube('clase:wizard-2024', 5);
    expect(nuevos(magiaDeNivel(cat, g, p, {}))).toBe(2);
    expect(gananciaDeNivel(clase, 1).conjuros?.conjuros).toBe(6);
  });
});
