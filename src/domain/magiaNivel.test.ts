import { describe, expect, it } from 'vitest';
import { cargarCompendio } from '../data/compendio';
import { estadoInicial } from '../data/semilla';
import { claveDe } from './cambiosNivel';
import { aprender, casar, magiaDeNivel, marcaDeRasgo, motivoAprender, olvidar, pideDe, soltar, vaConLosConjuros } from './magiaNivel';
import { aplicarNivel, catalogoDe, faltaEnNivel, gananciaDeNivel, type Catalogo, type DecisionesNivel } from './progresion';
import { alAzar, subirHasta } from './subirPrueba';
import { antesDeNivel, rehacerNivel } from './rehacerNivel';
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
    expect(motivoAprender(lleno, otro)).toBe('Olvida antes un conjuro de los tuyos');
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
    const { cat, clase, g, p } = sube('clase:wizard-2024', 6);
    expect(nuevos(magiaDeNivel(cat, g, p, {}))).toBe(2);
    expect(gananciaDeNivel(clase, 1).conjuros?.conjuros).toBe(6);
  });
});

describe('los de la subclase que se aprenden como los demás', () => {
  it('[5.5e] Abjuration Savant: uno más de abjuración con cada nivel nuevo de espacios, al libro y sin preparar de más', () => {
    const { cat, clase, g, p, de } = sube('clase:wizard-2024', 5, 'subclase:wizard-abjurer-2024');
    expect(g.conjurosRasgo.map((x) => x.nombre)).toEqual(['Erudito de abjuración']);
    expect(gananciaDeNivel(clase, 6, p).conjurosRasgo).toEqual([]);
    let d: DecisionesNivel = {};
    for (const x of ['Counterspell', 'Fireball', 'Fly']) d = aprender(magiaDeNivel(cat, g, p, d), d, de(x));
    expect(faltaEnNivel(cat, g, d, p)).toEqual([]);
    const q = aplicarNivel(p, cat, clase, 5, d, ids);
    // La tabla de 2024 da 9 preparados a nivel 5
    expect(q.habilidades!.filter((h) => h.conjuro && h.conjuro.nivel > 0 && h.preparado)).toHaveLength(9);
  });

  it('[5.5e] Evocation Savant: con los dos del nivel ya elegidos, uno que no es de evocación dice qué queda (auditoría 2026-12-31)', () => {
    // «choose two Wizard spells from the Evocation school, each of which must be no higher than level 2, and add them to your spellbook for free»
    const { cat, clase, p, de } = sube('clase:wizard-2024', 3, 'subclase:wizard-evoker-2024');
    const g = gananciaDeNivel(clase, 3, p, 'subclase:wizard-evoker-2024');
    expect(cat.clases.find((c) => c.id === 'clase:wizard-2024')!.subclases!.find((s) => s.id === 'subclase:wizard-evoker-2024')!.rasgos!.find((r) => r.nombre === 'Evocation Savant')!.descripcion).toMatch(/from the Evocation school/);
    let d: DecisionesNivel = {};
    for (const x of ['Misty Step', 'Alter Self']) d = aprender(magiaDeNivel(cat, g, p, d), d, de(x));
    const m = magiaDeNivel(cat, g, p, d);
    expect(motivoAprender(m, de('Hold Person'))).toMatch(/^Te queda por aprender: de evocación/);
    expect(motivoAprender(m, de('Shatter'))).toBeNull();
  });

  it('[5e] Additional Magical Secrets: dos de cualquier lista, junto al conjuro del nivel', () => {
    const { cat, g, p, de } = sube('clase:bard', 6, 'subclase:bard-lore');
    let d: DecisionesNivel = {};
    for (const x of ['Fireball', 'Counterspell', 'Fear']) d = aprender(magiaDeNivel(cat, g, p, d), d, de(x));
    expect(faltaEnNivel(cat, g, d, p)).toEqual([]);
    expect(d.conjuros).toEqual([de('Fear').id]);
  });
});

describe('conjuros de otros rasgos del mismo nivel', () => {
  it('el Arcano místico no repite lo que ya tiene ni lo que aprende', () => {
    const { cat, g, p } = sube('clase:warlock', 11);
    const x = g.conjurosRasgo[0], m = magiaDeNivel(cat, g, p, {});
    const suyo = m.tiene.find((y) => y.x)!.x!, otro = m.lista.find((y) => y.conjuro.nivel === 5 && !motivoAprender(m, y))!;
    expect(marcaDeRasgo(cat, x, suyo, p, {}).bloqueado).toBe('Ya lo tienes');
    expect(marcaDeRasgo(cat, x, otro, p, { conjuros: [otro.id] }).bloqueado).toBeTruthy();
    const d = { conjurosRasgo: { [x.id]: { elegidos: { 0: [otro.id] } } } };
    expect(motivoAprender(magiaDeNivel(cat, g, p, d), otro)).toBe('Lo eliges en otro paso');
  });

  it('el Dominio de conjuros sale del libro del mago; en 2024, solo los que se lanzan con una acción', () => {
    for (const id of ['clase:wizard', 'clase:wizard-2024']) {
      const { cat, clase, p, de } = sube(id, 6), g = gananciaDeNivel(clase, 18, p);
      const x = g.conjurosRasgo.find((r) => r.id.endsWith(':spell-mastery'))!, mio = magiaDeNivel(cat, g, p, {}).tiene.find((y) => y.nivel === 1 && y.x!.coste.startsWith('Acción') && !y.x!.coste.startsWith('Acción adicional'))!.x!;
      expect(marcaDeRasgo(cat, x, mio, p, {})).toEqual({ extra: 'En tu libro' });
      expect(!!marcaDeRasgo(cat, x, de('Shield'), p, {}).bloqueado).toBe(id.endsWith('2024'));
    }
  });
});

describe('el menú basta para completar cualquier nivel', () => {
  it.each(['2014', '2024'] as const)('en todas las clases y subclases de %s, también olvidando uno', (ed) => {
    const cat = CAT[ed], malos: string[] = [];
    let vistos = 0, cambiados = 0;
    for (const clase of cat.clases.filter((c) => c.version === ed)) for (const sub of clase.subclases ?? []) {
      const base = { ...estadoInicial().personajes[0], edicion: ed, clases: [], habilidades: [], niveles: [], fue: 14, des: 14, con: 14, int: 16, sab: 16, car: 16, pvMax: 1, pvActual: 1, efectos: [] } as unknown as Personaje;
      const { fotos } = subirHasta(cat, base, clase, sub.id, sub === clase.subclases![0] ? 19 : 13);
      fotos.forEach((p, i) => {
        const nivel = i + 1;
        // Todos los niveles con una subclase por clase; con las demás, los que cambian algo suyo
        if (sub !== clase.subclases![0] && ![1, 3, 7, 8, 14].includes(nivel)) return;
        const g0 = gananciaDeNivel(clase, nivel, p), subId = g0.eligeSubclase ? sub.id : undefined, g = gananciaDeNivel(clase, nivel, p, subId);
        const limpio = { ...alAzar(cat, clase, nivel, p, subId), conjuros: undefined };
        limpio.conjurosRasgo = Object.fromEntries(Object.entries(limpio.conjurosRasgo ?? {}).filter(([id]) => !vaConLosConjuros({ id })));
        const llenar = (d: DecisionesNivel) => {
          for (;;) {
            const m = magiaDeNivel(cat, g, p, d), h = m.huecos.find((y) => !y.puesto);
            const x = h && m.lista.find((y) => h.acepta(y) && !m.huecos.some((k) => k.puesto === y) && !motivoAprender(m, y));
            if (!x) return d;
            d = aprender(m, d, x);
          }
        };
        const m = magiaDeNivel(cat, g, p, limpio);
        if (!m.huecos.length && !m.tiene.some((y) => y.cambio)) return;
        vistos++;
        const d = llenar(limpio), falta = faltaEnNivel(cat, g, d, p);
        if (falta.length) malos.push(`${sub.id} ${nivel}: ${falta[0]}`);
        const fuera = m.tiene.find((y) => y.cambio && !y.motivo);
        if (!fuera) return;
        cambiados++;
        const con = llenar(olvidar(cat, g, p, d, fuera)), otra = faltaEnNivel(cat, g, con, p);
        if (otra.length) malos.push(`${sub.id} ${nivel} olvidando ${fuera.h.nombre}: ${otra[0]}`);
      });
    }
    expect(malos).toEqual([]);
    expect(vistos).toBeGreaterThan(200);
    expect(cambiados).toBeGreaterThan(100);
  }, 60_000);
});

describe('un conjuro que ya se había elegido y ahora da la clase', () => {
  // [5.5e] «choose additional spells until the number of spells on your list matches the number in the table»; los de Life
  // Domain Spells y Words of Creation están siempre preparados y no cuentan
  const conElegido = (id: string, sub: string, nivel: number, nombre: string) => {
    const r = sube(id, nivel, sub), x = r.de(nombre);
    const p: Personaje = { ...r.p, habilidades: [...r.p.habilidades!.filter((h) => h.compendioId !== x.id), { id: 'mio', nombre: x.nombre, tipo: 'conjuro', mecanica: 'texto', compendioId: x.id, conjuro: x.conjuro, preparado: true } as never] };
    return { ...r, x, p, g: gananciaDeNivel(r.clase, nivel, p) };
  };
  const conNivel = (m: ReturnType<typeof magiaDeNivel>) => m.huecos.filter((h) => h.tipo === 'nuevo' && !h.truco).length;
  it.each([['clase:cleric-2024', 'subclase:cleric-life-2024', 5, 'Revivify'], ['clase:bard-2024', 'subclase:bard-lore-2024', 20, 'Power Word Heal']])('%s: deja elegir otro en su lugar', (id, sub, nivel, nombre) => {
    const { cat, clase, g, p, x } = conElegido(id, sub, nivel, nombre);
    const base = g.conjuros!.conjuros, m = magiaDeNivel(cat, g, p, {});
    expect(conNivel(m)).toBe(base + 1);
    const d = { ...alAzar(cat, clase, nivel, p) };
    expect(d.conjuros!.filter((y) => cat.conjuros.find((z) => z.id === y)!.conjuro.nivel > 0)).toHaveLength(base + 1);
    const q = aplicarNivel(p, cat, clase, nivel, d, ids);
    expect(q.habilidades!.filter((h) => h.compendioId === x.id)).toHaveLength(1);
    expect(q.habilidades!.find((h) => h.compendioId === x.id)!.fuente).toBeDefined();
  });

  it('ese nivel se puede rehacer y bajar después, y quien perdió el hueco lo recupera al rehacerlo', () => {
    const { cat, clase, g, p, x } = conElegido('clase:cleric-2024', 'subclase:cleric-life-2024', 5, 'Revivify');
    const e = estadoInicial(), con = (q: Personaje) => ({ ...e, personajes: [q] });
    const d = alAzar(cat, clase, 5, p), q = aplicarNivel(p, cat, clase, 5, d, ids), i = q.niveles!.length - 1;
    // Antes de ese nivel, el conjuro vuelve a ser uno de los suyos
    expect(antesDeNivel(q, cat, i).habilidades!.find((h) => h.compendioId === x.id)?.fuente).toBeUndefined();
    const r = rehacerNivel(con(q), q.id, cat, i, q.niveles![i].d, ids).personajes[0];
    const nombres = (y: Personaje) => y.habilidades!.map((h) => h.nombre).sort();
    expect(nombres(r)).toEqual(nombres(q));
    expect(faltaEnNivel(cat, g, { ...d, conjuros: d.conjuros!.slice(0, -1) }, antesDeNivel(q, cat, i))).toHaveLength(1);
  });

  it('sin repetidos no cambia nada', () => {
    const { cat, g, p } = sube('clase:cleric-2024', 5, 'subclase:cleric-life-2024');
    const sin = { ...p, habilidades: p.habilidades!.filter((h) => !h.conjuro) };
    expect(conNivel(magiaDeNivel(cat, g, sin, {}))).toBe(g.conjuros!.conjuros);
  });

  it('[5.5e] el paladín no puede gastar un hueco en el Divine Smite que le llega en ese nivel', () => {
    const { cat, g, p, de } = sube('clase:paladin-2024', 2);
    const m = magiaDeNivel(cat, g, p, {});
    expect(m.llegan.map((x) => x.nombre)).toContain('Divine Smite');
    expect(motivoAprender(m, de('Divine Smite'))).toBe('Te lo da tu clase');
  });
});
