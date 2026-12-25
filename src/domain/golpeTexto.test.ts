// El daño que una criatura hace según cómo pegue, con el texto de los JSON de los dos libros: el lector y el golpe entero en el mapa.
import { describe, expect, it } from 'vitest';
import bestias from '../data/criaturas/bestias.json';
import companeros from '../data/criaturas/companeros.json';
import conjuradas from '../data/criaturas/conjuradas.json';
import manual from '../data/criaturas/manual.json';
import { aplicarAccion } from './acciones';
import { instancia } from './actor';
import { aplicarAtaqueCriatura, datosAccionCriatura, prepararAtaqueCriatura } from './ataqueCriatura';
import { cambiarAutomatismo } from './automatismos';
import { origenRecto, piesDeEmbestida } from './embestida';
import { danoDelGolpe, danosDeRasgo, embestidaDe } from './golpeTexto';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { crearEntrada } from './registro';
import type { Criatura, Estado, HabilidadCriatura } from './tipos';

type Ed = '2014' | '2024';
interface Libro { edicion: Ed; ficha: Omit<Criatura, 'id'> & { habilidades: HabilidadCriatura[] } }
const todas = [manual, bestias, companeros, conjuradas].flat() as unknown as Libro[];
const libro = (nombre: string, ed: Ed) => {
  const x = todas.find((y) => y.ficha.nombre === nombre && y.edicion === ed);
  if (!x) throw new Error(`No está ${nombre} ${ed}`);
  return x.ficha;
};
const hab = (nombre: string, ed: Ed, h: string) => libro(nombre, ed).habilidades.find((x) => x.nombre === h)!;
const danos = (nombre: string, ed: Ed, h: string) => {
  const c = { ...libro(nombre, ed), id: 'c' } as Criatura;
  return datosAccionCriatura(c, hab(nombre, ed, h)).danos.map((d) => `${d.formula.replace(/\s/g, '')} ${d.tipo}`);
};

/** El héroe en (0, 0), en combate y con el turno de «a»; las criaturas donde se diga. */
function mesa(ed: Ed, cs: { de: string; x: number; y?: number; pv?: number }[]): Estado {
  const ids = cs.map((_, k) => 'abc'[k]);
  const h = heroe(ed === '2024' ? 'clase:fighter-2024' : 'clase:fighter', 5), p = h.personajes[0];
  return cambiarAutomatismo({
    ...h, registro: [], party: { ...h.party, reglas: { ...h.party?.reglas, edicion: ed } }, mesa: { activa: 's' },
    personajes: [{ ...p, id: 'pj', pvActual: hoja(h, p).pvMax.total, agotamiento: 0, condiciones: [], efectos: [] }],
    bestiario: cs.map((c, k) => ({ ...libro(c.de, ed), id: `c${k}`, actitud: 'hostil', botin: [], creada: 1, actualizada: 1 })),
    instancias: cs.map((c, k) => ({ id: ids[k], nombre: `${c.de} ${k}`, criaturaId: `c${k}`, pvActual: c.pv ?? 100, pvMax: 100, condiciones: [], creada: 1 })),
    escenas: [{ id: 's', nombre: 's', ancho: 50, alto: 50 }],
    fichas: [{ id: 'f-pj', escenaId: 's', actorId: 'pj', x: 0, y: 0 }, ...cs.map((c, k) => ({ id: `f-${ids[k]}`, escenaId: 's', actorId: ids[k], x: c.x, y: c.y ?? 0 }))],
    encuentro: { activo: true, ronda: 1, turno: 'a', turnoDesde: 7, orden: [{ id: 'a', iniciativa: 10 }, { id: 'pj', iniciativa: 5 }] },
  } as unknown as Estado, 'cadaUnoSuSalvacion', false);
}
let fecha = 100;
const mover = (e: Estado, x: number, y = 0, ruta?: { x: number; y: number }[], o: object = {}) => aplicarAccion(e, {
  tipo: 'mover-fichas', movs: [{ fichaId: 'f-a', x, y, ...(ruta ? { ruta } : {}) }], ...o, id: `m${++fecha}`, fecha, quien: { rol: { tipo: 'dm' }, actor: 'DM' },
} as never);
/** d20: 19; los demás dados, 3 (el suyo, si es menor). */
const pega = (e: Estado, h: string, modo?: 'ventaja' | 'desventaja', d20 = 19) => {
  const c = e.bestiario!.find((x) => x.id === instancia(e, 'a')!.criaturaId)!;
  const r = prepararAtaqueCriatura(e, { instanciaId: 'a', habilidadId: c.habilidades.find((x) => x.nombre === h)!.id, objetivos: ['pj'], ...(modo ? { modo } : {}) }, (caras) => (caras === 20 ? d20 : Math.min(3, caras)));
  if (!r.ok) throw new Error(r.motivo);
  return r.plan;
};
const cambios = (p: ReturnType<typeof pega>) => p.tarjeta.objetivos[0].cambios.join(' | ');
const dano = (p: ReturnType<typeof pega>) => p.danos.reduce((s, d) => s + d.n, 0);

describe('el daño de la ficha, sin lo que es con condición y con lo que se dejaba', () => {
  it('[2014] pone lo que faltaba detrás de «if used with two hands, plus»', () => {
    // «9 (1d8 + 5) slashing damage, or 10 (1d10 + 5) … if used with two hands, plus 18 (4d8) necrotic damage»
    expect(danos('Death Knight', '2014', 'Longsword')).toEqual(['1d8+5 cortante', '4d8 necrotico']);
    // «Hit: 15 (1d12 + 4 plus 1d8) slashing damage»: su ficha no tenía ninguno
    expect(danos('Orc War Chief', '2014', 'Greataxe')).toEqual(['1d12+4 cortante', '1d8 cortante']);
  });
  it('[2024] quita el dado que solo es con ventaja', () => {
    expect(danos('Goblin Warrior', '2024', 'Scimitar')).toEqual(['1d6+2 cortante']);
    expect(danoDelGolpe(hab('Goblin Warrior', '2024', 'Scimitar')).condicional).toEqual([{ cuando: 'ventaja', formula: '1d4', tipo: 'cortante' }]);
  });
  it('lo que alguien ha cambiado o añadido a mano no se toca', () => {
    const h = hab('Goblin Warrior', '2024', 'Scimitar');
    const mia = [{ cantidad: 2, caras: 10, tipo: 'fuego' }];
    expect(danoDelGolpe({ ...h, ataque: { ...h.ataque!, danos: mia } })).toEqual({ danos: mia, condicional: [] });
    const extra = { cantidad: 1, caras: 8, tipo: 'radiante' };
    expect(danoDelGolpe({ ...h, ataque: { ...h.ataque!, danos: [...h.ataque!.danos, extra] } }).danos).toEqual([h.ataque!.danos[0], extra]);
  });
});

describe('el lector reconoce todas las embestidas y daños de rasgo', () => {
  it('cada Charge, Pounce, Trampling Charge y Dive Attack vale para algún ataque suyo', () => {
    const sin = todas.filter((x) => {
      const suyos = x.ficha.habilidades.filter((h) => h.tipo === 'rasgo' && /^(charge|pounce|trampling charge|dive attack|diving)/i.test(h.nombre ?? '') && /feet straight/i.test(h.descripcion ?? ''));
      return suyos.length && !x.ficha.habilidades.some((h) => h.ataque?.tirada && embestidaDe(h, suyos));
    }).map((x) => `${x.ficha.nombre} ${x.edicion}`);
    // Su Charge pide un «gore» que no tiene: solo muerde
    expect(sin).toEqual(['Young Bulette 2014']);
  });
  it.each<[RegExp]>([[/^martial advantage$/i], [/^sneak attack/i]])('%s', (nombre) => {
    const hs = todas.flatMap((x) => x.ficha.habilidades.filter((h) => h.tipo === 'rasgo' && nombre.test(h.nombre ?? '') && /extra/.test(h.descripcion ?? '')).map((h) => ({ n: `${x.ficha.nombre} ${x.edicion}`, h })));
    expect(hs.length).toBeGreaterThan(1);
    expect(hs.filter(({ h }) => !danosDeRasgo([h]).length).map((x) => x.n)).toEqual([]);
  });
});

describe('línea recta', () => {
  it('sigue la dirección que traía, y empieza de nuevo si tuerce', () => {
    expect(origenRecto({ x: 8, y: 0 }, { x: 5, y: 0 }, [], { x: 1, y: 0 })).toEqual({ x: 8, y: 0 });
    expect(origenRecto({ x: 8, y: 6 }, { x: 8, y: 0 }, [], { x: 1, y: 0 })).toEqual({ x: 8, y: 0 });
    // El camino da un rodeo: solo cuenta el último tramo
    expect(origenRecto(undefined, { x: 5, y: 5 }, [{ x: 5, y: 0 }], { x: 1, y: 0 })).toEqual({ x: 5, y: 0 });
  });
  it('solo cuenta en su turno, y no al teletransportarse', () => {
    const e = mesa('2014', [{ de: 'Boar', x: 6 }]);
    expect(piesDeEmbestida(mover(e, 1), 'a', 'pj')).toBe(25);
    expect(piesDeEmbestida(mover(e, 1, 0, undefined, { teleporta: true }), 'a', 'pj')).toBe(0);
    expect(piesDeEmbestida(mover({ ...e, encuentro: { ...e.encuentro!, turno: 'pj' } }, 1), 'a', 'pj')).toBe(0);
    expect(piesDeEmbestida(mover(mover(e, 3), 1), 'a', 'pj')).toBe(25);
  });
});

describe('embestir en el mapa', () => {
  it('[2014] jabalí: 1d6 más y salvación de Fuerza CD 11 o cae derribado', () => {
    const quieto = pega(mesa('2014', [{ de: 'Boar', x: 1 }]), 'Tusk');
    const p = pega(mover(mesa('2014', [{ de: 'Boar', x: 6 }]), 1), 'Tusk', undefined, 19);
    expect(dano(p) - dano(quieto)).toBe(3);
    expect(cambios(p)).toContain('Charge: 20 pies en línea recta, +1d6');
    expect(p.tarjeta.salvacion).toMatchObject({ car: 'fue', cd: 11 });
    expect(quieto.tarjeta.salvacion).toBeUndefined();
  });
  it('[2024] jabalí: 1d6 más y al suelo, sin salvación', () => {
    const p = pega(mover(mesa('2024', [{ de: 'Boar', x: 6 }]), 1), 'Gore');
    expect(cambios(p)).toContain('+1d6');
    expect(p.estados.map((x) => x.condicion)).toEqual(['derribado']);
    expect(p.tarjeta.salvacion).toBeUndefined();
  });
  it('con menos carrera de la que pide, nada', () => {
    expect(cambios(pega(mover(mesa('2024', [{ de: 'Boar', x: 4 }]), 1), 'Gore'))).not.toContain('línea recta');
  });
});

describe('daño con condición en el mapa', () => {
  it('[2024] goblin: el dado de más, solo con ventaja', () => {
    const e = mesa('2024', [{ de: 'Goblin Warrior', x: 1 }]);
    expect(dano(pega(e, 'Scimitar'))).toBe(5);
    expect(dano(pega(e, 'Scimitar', 'ventaja'))).toBe(8);
  });
  it('[2014] enjambre de ratas: la mitad de dados a media vida', () => {
    expect(dano(pega(mesa('2014', [{ de: 'Swarm of Rats', x: 1 }]), 'Bites'))).toBe(6);
    expect(dano(pega(mesa('2014', [{ de: 'Swarm of Rats', x: 1, pv: 50 }]), 'Bites'))).toBe(3);
  });
  it('[2014] Martial Advantage: con un aliado al lado del objetivo, y una vez por turno', () => {
    expect(dano(pega(mesa('2014', [{ de: 'Hobgoblin', x: 1 }]), 'Longsword'))).toBe(4);
    const e = mesa('2014', [{ de: 'Hobgoblin', x: 1 }, { de: 'Hobgoblin', x: 0, y: 1 }]);
    const p = pega(e, 'Longsword');
    expect(dano(p)).toBe(10);
    const tras = aplicarAtaqueCriatura(e, p, crearEntrada({ id: 'x1', fecha: 1, ambito: 'dm', tipo: 'nota', texto: 'x' } as never));
    const otra = { ...tras, instancias: tras.instancias!.map((i) => ({ ...i, economia: undefined })) } as Estado;
    expect(dano(pega(otra, 'Longsword'))).toBe(4);
    expect(dano(pega({ ...otra, encuentro: { ...otra.encuentro!, turnoDesde: 8 } }, 'Longsword'))).toBe(10);
  });
  it('[2014] Sneak Attack del espía: con ventaja, y nunca con desventaja aunque haya un aliado', () => {
    expect(dano(pega(mesa('2014', [{ de: 'Spy', x: 1 }]), 'Shortsword'))).toBe(5);
    expect(dano(pega(mesa('2014', [{ de: 'Spy', x: 1 }]), 'Shortsword', 'ventaja'))).toBe(11);
    expect(dano(pega(mesa('2014', [{ de: 'Spy', x: 1 }, { de: 'Spy', x: 0, y: 1 }]), 'Shortsword', 'desventaja'))).toBe(5);
  });
});
