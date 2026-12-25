// Lo que se junta en un turno con ataques: la mano secundaria, los trucos con arma y lanzar y atacar, en las dos ediciones.
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { crearTirada } from './dados';
import { conArma, costesArma, costesHabilidad, sinPagar } from './costesBarra';
import { economiaDe } from './economia';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { prepararLanzamiento } from './lanzamiento';
import { crearObjeto } from './objetos';
import { moverObjeto } from './reglas';
import type { Estado, HabilidadPj, Objeto } from './tipos';

const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm));
const conjuro = (nombre: string, ed: '2014' | '2024') => rasgoDeEntrada((hechizos as unknown as EntradaConjuro[]).find((x) => x.nombre === nombre && x.version === ed)!, `h-${nombre}`);

function turno(clase: string, nivel: number, sub: string | undefined, conjuros: HabilidadPj[] = [], mas: Partial<HabilidadPj>[] = []) {
  let e: Estado = heroe(clase, nivel, sub, { espaciosUsados: [] });
  const id = e.personajes[0].id;
  e = { ...e, objetos: [], personajes: e.personajes.map((p, i) => (i ? p : { ...p, habilidades: [...p.habilidades!, ...conjuros, ...(mas as HabilidadPj[])] })) };
  for (const [indice, nombre] of ['Espada corta', 'Daga'].entries()) {
    const o = { id: '', nombre, icono: 'sword', categoria: 'Armas', rareza: 'comun', cantidad: 1, pesoKg: 1, valorPo: 1, equipadoEn: null, propietario: { tipo: 'personaje', id }, tipo: 'arma', tipoArma: 'marcial',
      ranuraEquipo: 'cuerpoACuerpo', dado: '1d6', tipoDano: 'perforante', propiedades: ['ligera', 'sutil'] } as unknown as Objeto;
    e = crearObjeto(e, o, 'Test');
    e = moverObjeto(e, e.objetos[e.objetos.length - 1].id, { propietario: { tipo: 'personaje', id }, equipar: { ranura: 'cuerpoACuerpo', indice } }, 'Test');
  }
  e = hacer(hacer(e, { tipo: 'iniciativa', puestos: [{ id, tipo: 'personaje', iniciativa: 20, desempate: 0 }] }), { tipo: 'empezar-combate' });
  // Lo que gasta; los conjuros que lleva lanzados en el turno (`conjuros`) se prueban en reglasConjuros.test.ts
  const eco = () => { const { conjuros: _c, ...x } = economiaDe(e, id); return x; };
  return {
    id, eco, e: () => e,
    atacar: (con: Parameters<typeof costesArma>[2] = { arma: true }) => { e = hacer(e, { tipo: 'atacar-arma', personajeId: id, nombre: 'Espada', con }); return eco(); },
    coste: (con: Parameters<typeof costesArma>[2] = { arma: true }) => costesArma(e, id, con),
    costeDe: (h: HabilidadPj) => costesHabilidad(e, id, h),
    lanzar: (h: HabilidadPj) => {
      const r = prepararLanzamiento(e, { lanzadorId: id, hechizo: h, nivel: h.conjuro!.nivel, objetivos: h.conjuro!.nivel ? [id] : [] }, () => 3);
      if (!r.ok) throw new Error(r.motivo);
      e = hacer(e, { tipo: 'lanzar-hechizo', plan: r.plan } as CuerpoAccion);
      return eco();
    },
    hoja: () => hoja(e, e.personajes[0]),
    /** Tira el ataque con la primera arma y dice si da; con `dano`, tira también su daño. */
    golpear: (da: boolean, dano = false) => {
      const quien = { quien: id, nombre: 'x', estilo: {} as never }, a = hoja(e, e.personajes[0]).ataques[0];
      const tirada = crearTirada({ ...quien, seleccion: { d20: 1 }, modificador: 5, motivo: 'Ataque' }, () => 12);
      e = hacer(e, { tipo: 'anotar-tirada', entrada: { id: 'atq', fecha: 5, autor: 'x', quien: id, tipo: 'tirada', tirada, ataque: { personajeId: id, ranura: a.ranura, indice: 0, objetoId: a.objeto.id } }, tirada } as unknown as CuerpoAccion);
      e = hacer(e, { tipo: 'confirmar-impacto', entrada: { id: 'imp', fecha: 6, autor: 'DM', tipo: 'impacto', respondeA: 'atq', impacta: da } } as unknown as CuerpoAccion);
      if (!dano) return;
      const d = crearTirada({ ...quien, seleccion: { d6: 1 }, modificador: 0, motivo: 'Daño' }, () => 3);
      e = hacer(e, { tipo: 'anotar-tirada', entrada: { id: 'dan', fecha: 7, autor: 'x', quien: id, tipo: 'tirada', tirada: d, respondeA: 'atq' }, tirada: d } as unknown as CuerpoAccion);
    },
    efecto: (nombre: string) => e.personajes[0].efectos?.find((x) => x.nombre === nombre),
  };
}

const OTRA = { arma: true, secundaria: true } as const;

describe('La mano secundaria', () => {
  it.each([['clase:rogue'], ['clase:rogue-2024']])('%s: tras atacar, gasta la acción adicional y no otra acción', (clase) => {
    const t = turno(clase, 3, undefined);
    expect(t.coste(OTRA)).toEqual([{ tipo: 'accion', falta: false }]);
    t.atacar();
    expect(sinPagar(t.coste())).toBe(true);
    expect(t.coste(OTRA)).toEqual([{ tipo: 'adicional', falta: false }]);
    expect(t.atacar(OTRA)).toEqual({ accion: true, ataques: 1, adicional: true });
    expect(sinPagar(t.coste(OTRA))).toBe(true);
  });

  it('con Ataque extra no le quita uno de los suyos', () => {
    const t = turno('clase:fighter', 5, undefined);
    t.atacar(); t.atacar(OTRA);
    expect(sinPagar(t.coste())).toBe(false);
    expect(t.atacar()).toEqual({ accion: true, ataques: 2, adicional: true });
  });

  it('con la maestría Nick va dentro de la acción de Atacar, una vez por turno', () => {
    const t = turno('clase:fighter-2024', 1, undefined), nick = { ...OTRA, nick: true } as const;
    t.atacar();
    expect(t.coste(nick)).toEqual([]);
    expect(t.atacar(nick)).toEqual({ accion: true, ataques: 1, nick: true });
    expect(t.coste(nick)).toEqual([{ tipo: 'adicional', falta: false }]);
  });

  it('solo cuenta como secundaria la que vale para luchar con dos armas', () => {
    expect(conArma({ indice: 1, valido: false })).toEqual({ arma: true });
    expect(conArma({ indice: 1, valido: true, efectos: [{ id: 'maestria-nick', nombre: 'x', disparo: 'ataque', tipo: 'otro' }] })).toEqual({ arma: true, secundaria: true, nick: true });
  });
});

describe('Un truco en lugar de un ataque', () => {
  const casos: [string, string, string, number, '2014' | '2024'][] = [
    ['Bladesinging', 'clase:wizard', 'subclase:wizard-bladesinging-tce', 6, '2014'], ['Bladesinger 2024', 'clase:wizard-2024', 'subclase:wizard-bladesinger-2024-frhof', 6, '2024'],
    ['College of Valor 2024', 'clase:bard-2024', 'subclase:bard-valor-2024', 6, '2024'], ['Eldritch Knight 2024', 'clase:fighter-2024', 'subclase:fighter-eldritch-knight-2024', 7, '2024'],
    ['Mystic Arts', 'clase:monk-2024', 'subclase:monk-mystic-arts-2024-au', 6, '2024'],
  ];
  it.each(casos)('%s: el otro ataque sigue en la misma acción, y solo un truco en cada una', (_n, clase, sub, nivel, ed) => {
    const luz = conjuro('Light', ed), t = turno(clase, nivel, sub, [luz]);
    expect(t.lanzar(luz)).toEqual({ accion: true, ataques: 1, conjuroEnAtaque: 1 });
    expect(sinPagar(t.coste())).toBe(false);
    expect(sinPagar(t.costeDe(luz))).toBe(true);
    t.atacar();
    expect(sinPagar(t.coste())).toBe(true);
    // Al revés: primero ataca y luego lanza
    const u = turno(clase, nivel, sub, [luz]);
    u.atacar();
    expect(u.costeDe(luz)).toEqual([{ tipo: 'accion', falta: false }]);
    expect(u.lanzar(luz)).toEqual({ accion: true, ataques: 2, conjuroEnAtaque: 1 });
  });

  it('sin el rasgo, o con un conjuro de nivel, gasta la acción entera', () => {
    const luz = conjuro('Light', '2014'), escudo = conjuro('Mage Armor', '2014');
    expect(turno('clase:fighter', 5, undefined, [luz]).lanzar(luz)).toEqual({ accion: true });
    expect(turno('clase:wizard', 6, 'subclase:wizard-bladesinging-tce', [escudo]).lanzar(escudo)).toEqual({ accion: true });
  });

  it('Improved War Magic 2024: un conjuro de nivel 1 o 2 en lugar de dos de sus tres ataques', () => {
    const armadura = conjuro('Mage Armor', '2024'), t = turno('clase:fighter-2024', 18, 'subclase:fighter-eldritch-knight-2024', [armadura]);
    expect(t.lanzar(armadura)).toEqual({ accion: true, ataques: 2, conjuroEnAtaque: 1 });
    t.atacar();
    expect(sinPagar(t.coste())).toBe(true);
  });
});

describe('Atacar con la adicional tras lanzar', () => {
  it('War Magic 2014: tras un truco sí, tras un conjuro no; Improved War Magic, tras cualquiera', () => {
    const luz = conjuro('Light', '2014'), armadura = conjuro('Mage Armor', '2014'), ek = 'subclase:fighter-eldritch-knight';
    const t = turno('clase:fighter', 7, ek, [luz, armadura]);
    expect(t.lanzar(luz)).toEqual({ accion: true, trasConjuro: true });
    expect(t.coste()).toEqual([{ tipo: 'adicional', falta: false }]);
    expect(t.atacar()).toEqual({ accion: true, adicional: true });
    expect(sinPagar(t.coste())).toBe(true);
    expect(turno('clase:fighter', 7, ek, [armadura]).lanzar(armadura)).toEqual({ accion: true });
    expect(turno('clase:fighter', 18, ek, [armadura]).lanzar(armadura)).toEqual({ accion: true, trasConjuro: true });
  });

  it('Battle Magic (2014 y 2024) y Song of Victory 2024; Empujar no vale', () => {
    for (const [c, s, ed] of [['clase:bard', 'subclase:bard-valor', '2014'], ['clase:bard-2024', 'subclase:bard-valor-2024', '2024'], ['clase:wizard-2024', 'subclase:wizard-bladesinger-2024-frhof', '2024']] as const) {
      const x = conjuro('Mage Armor', ed), t = turno(c, 14, s, [x]);
      expect(t.lanzar(x)).toEqual({ accion: true, trasConjuro: true });
      expect(sinPagar(t.coste({}))).toBe(true);
      expect(t.coste()).toEqual([{ tipo: 'adicional', falta: false }]);
    }
  });
});

describe('Los trucos que atacan con el arma', () => {
  it.each([[4, 0], [5, 1], [11, 2], [17, 3]])('Booming Blade y Green-Flame Blade a nivel %i: el ataque va incluido, con %id8 más', (nivel, n) => {
    for (const [nombre, tipo] of [['Booming Blade', 'trueno'], ['Green-Flame Blade', 'fuego']]) {
      const h = conjuro(nombre, '2014'), t = turno('clase:wizard', nivel, undefined, [h]);
      expect(t.lanzar(h)).toEqual({ accion: true, sueltos: 1 });
      const ef = t.e().personajes[0].efectos!.find((x) => x.nombre === nombre)!;
      expect(ef.modificadores[0]).toMatchObject(n ? { objetivo: 'danoExtra', texto: `${n}d8 ${tipo}`, aplicaA: ['dano:cac'] } : { objetivo: 'nota' });
      expect(ef.golpe).toMatchObject({ con: 'cac', unAtaque: true });
      expect(t.atacar()).toEqual({ accion: true });
      if (nombre === 'Booming Blade') expect(JSON.stringify(ef.golpe!.deja)).toContain(`${n + 1}d8 de trueno`);
    }
  });

  it('True Strike: en 2024 ataca con la característica de lanzar y suma radiante; en 2014 solo da ventaja', () => {
    const h = conjuro('True Strike', '2024'), t = turno('clase:wizard-2024', 5, undefined, [h]);
    expect(t.lanzar(h)).toEqual({ accion: true, sueltos: 1 });
    const ef = t.e().personajes[0].efectos!.find((x) => x.nombre === 'True Strike')!;
    expect(ef.golpe).toMatchObject({ unAtaque: true, conCar: 'int' });
    expect(ef.modificadores[0]).toEqual({ objetivo: 'danoExtra', texto: '1d6 radiante' });
    const con = t.hoja().ataques[0], sin = turno('clase:wizard-2024', 5, undefined).hoja();
    expect(con.car).toBe('int');
    expect(con.danoMod.total).toBe(sin.mod.int);
    expect(con.extras.map((x) => `${x.dado} ${x.tipo}`)).toEqual(['1d6 radiante']);
    const v = conjuro('True Strike', '2014');
    expect(turno('clase:wizard', 5, undefined, [v]).lanzar(v)).toEqual({ accion: true });
  });

  it('el truco se gasta con ese ataque: al fallar, o al tirar su daño', () => {
    for (const da of [true, false]) {
      const h = conjuro('Green-Flame Blade', '2014'), t = turno('clase:wizard', 5, undefined, [h]);
      t.lanzar(h);
      const [arma, otra] = t.hoja().ataques, mod = t.hoja().mod.int;
      expect(arma.extras.map((x) => `${x.dado} ${x.tipo}`)).toEqual(['1d8 fuego']);
      expect(arma.efectos).toMatchObject([{ id: 'green-flame-blade', tipo: 'otro', formula: `1d8+${mod}` }]);
      expect(otra.indice).toBe(1);
      t.golpear(da);
      expect(!!t.efecto('Green-Flame Blade')).toBe(da);
      if (da) { t.golpear(true, true); expect(t.efecto('Green-Flame Blade')).toBeUndefined(); }
      expect(t.hoja().ataques[0].extras).toEqual([]);
    }
  });
});
