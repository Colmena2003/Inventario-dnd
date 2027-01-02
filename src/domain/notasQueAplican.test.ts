// Conjuros que solo dejaban una nota y ahora hacen su número (XPHB/PHB, XGE, TCE): Glibness, Beacon of Hope, Enlarge/Reduce,
// Ray of Enfeeblement, Grave Ground, Draconic Transformation, Investiture of Wind, Warding Wind y los de vuelo o trepar.
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { prepararAtaqueCriatura } from './ataqueCriatura';
import { contraObjetivo } from './apuntar';
import { danoConResta, tiradaDano } from './ataques';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { crearTirada, partesValidas, queResta, rango, total } from './dados';
import { conReglaConjuro, dejaAlFallar, reglaDeConjuro } from './efectosConjuro';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { aplicarLanzamiento, prepararLanzamiento } from './lanzamiento';
import { conModo } from './modosConjuro';
import { pocionDe } from './pociones';
import { prepararUso } from './uso';
import { actorDe } from './actor';
import type { Criatura, EfectoTemporal, Estado, Modificador, Objeto } from './tipos';

type Ed = '2014' | '2024';
const EDS: Ed[] = ['2014', '2024'];
const hechizo = (nombre: string, ed: Ed) => rasgoDeEntrada((hechizos as unknown as EntradaConjuro[]).find((x) => x.nombre === nombre && x.version === ed)!, 'h');
const LOBO = { id: 'c1', nombre: 'Lobo', habilidades: [{ id: 'm', nombre: 'Mordisco', tipo: 'accion', ataque: { tirada: { clase: 'arma', alcance: 'cac', bono: 30 }, danos: [{ cantidad: 2, caras: 6, bono: 3, tipo: 'perforante' }] } }], creada: 1, actualizada: 1 } as unknown as Criatura;
const mesa = (ed: Ed): Estado => {
  const e0 = heroe(ed === '2024' ? 'clase:cleric-2024' : 'clase:cleric', 17, undefined, { car: 16, fue: 16 }), p = e0.personajes[0];
  return { ...e0, party: { ...e0.party, reglas: { ...e0.party?.reglas, edicion: ed } }, objetos: [], bestiario: [LOBO],
    personajes: [{ ...p, agotamiento: 0, espaciosUsados: [], efectos: [], condiciones: [], pvActual: 5 }],
    instancias: [{ id: 'a', nombre: 'Lobo', criaturaId: 'c1', pvActual: 50, pvMax: 50, ca: 5, condiciones: [], creada: 0 }] } as unknown as Estado;
};
/** Lo lanza sobre sí mismo. */
const lanzado = (ed: Ed, nombre: string, x: { nivel?: number; elegido?: string; e?: Estado } = {}) => {
  const e = x.e ?? mesa(ed), h = hechizo(nombre, ed), id = e.personajes[0].id;
  const sabe = { ...e, personajes: e.personajes.map((p) => ({ ...p, habilidades: [h] })) };
  const r = prepararLanzamiento(sabe, { lanzadorId: id, hechizo: h, nivel: x.nivel ?? h.conjuro!.nivel, objetivos: [id], ...(x.elegido ? { elegido: x.elegido } : {}) }, () => 1);
  if (!r.ok) throw new Error(r.motivo);
  return aplicarLanzamiento(sabe, r.plan);
};
const conEfecto = (e: Estado, nombre: string, modificadores: Modificador[]): Estado => ({ ...e, instancias: e.instancias!.map((i) => ({ ...i, efectos: [{ id: 'ef', nombre, modificadores, duracion: { tipo: 'indefinida' } } as EfectoTemporal] })) });
const muerde = (e: Estado, dado: (caras: number) => number, critico = false) => {
  const r = prepararAtaqueCriatura(e, { instanciaId: 'a', habilidadId: 'm', objetivos: [e.personajes[0].id] }, (c) => (c === 20 ? (critico ? 20 : 10) : dado(c)));
  if (!r.ok) throw new Error(r.motivo);
  return r.plan;
};
const modsDe = (nombre: string, ed: Ed, modo?: string) => conReglaConjuro(conModo(hechizo(nombre, ed), modo), reglaDeConjuro(nombre, ed)).conjuro!.efecto!.modificadores as Modificador[];

describe.each(EDS)('en %s', (ed) => {
  it('Glibness: las pruebas de Carisma no bajan de 15 en el d20, y solo esas', () => {
    const e = lanzado(ed, 'Glibness'), h = hoja(e, e.personajes[0]);
    expect(h.pruebas.car.ajusteD20).toMatchObject({ minimo: 15, origen: 'Glibness' });
    expect(h.habilidades.engano.ajusteD20?.minimo).toBe(15);
    expect(h.pruebas.sab.ajusteD20).toBeUndefined();
    expect(h.salvaciones.car.ajusteD20).toBeUndefined();
  });
  it('Beacon of Hope: un conjuro y una poción curan el máximo', () => {
    const e = lanzado(ed, 'Beacon of Hope'), p = e.personajes[0], dados = ed === '2014' ? 8 : 16;
    const c = prepararLanzamiento(e, { lanzadorId: p.id, hechizo: hechizo('Cure Wounds', ed), nivel: 1, objetivos: [p.id] }, () => 1);
    expect(c.ok && c.plan.curas[0].n).toBe(dados + hoja(e, p).conjuros!.cd.total - 8 - hoja(e, p).competencia.total);
    const o = { id: 'o', nombre: 'Poción', propietario: { tipo: 'personaje', id: p.id }, cantidad: 1, tiradaUso: { formula: '2d4+2', efecto: 'curacion' }, consumible: true } as unknown as Objeto;
    const u = prepararUso({ ...e, objetos: [o] }, 'o', p.id, () => 0);
    expect(u.ok && u.plan.cura).toBe(10);
  });
  it('Reducir: −1d4 al daño de las armas, que no baja de 1 ni se dobla en un crítico', () => {
    const mods = modsDe('Enlarge/Reduce', ed, 'Reducir');
    const e0 = mesa(ed), e: Estado = { ...e0, personajes: e0.personajes.map((p) => ({ ...p, efectos: [{ id: 'ef', nombre: 'Enlarge/Reduce: Reducir', modificadores: mods, duracion: { tipo: 'indefinida' } } as EfectoTemporal] })) };
    const puno = { ...hoja(e, e.personajes[0]).desarmado, dado: '1d6' };
    expect(danoConResta({ ...puno, dano: '1d6+3' })).toBe('1d6+3−1d4');
    const t = tiradaDano(puno)!;
    expect(t).toMatchObject({ seleccion: { d6: 1, '-d4': 1 }, minimo: 1 });
    expect(tiradaDano(puno, { critico: true })!.seleccion).toEqual({ d6: 2, '-d4': 1 });
    expect(hoja(e, e.personajes[0]).desarmado.notas).toContain('Enlarge/Reduce: Reducir: −1d4 al daño');
    // Y a una criatura: 2d6+3 con unos, menos el 1 del d4
    const b = conEfecto(e0, 'Enlarge/Reduce: Reducir', mods);
    expect(muerde(b, () => 1).detalle[0].impacto.map((x) => x.base)).toEqual([4]);
    const crit = muerde(b, () => 1, true).detalle[0];
    expect([crit.impacto[0].base, crit.normal![0].base]).toEqual([6, 4]);
  });
  it('Agrandar: una criatura también suma su 1d4', () => {
    const e = conEfecto(mesa(ed), 'Agrandar', modsDe('Enlarge/Reduce', ed, 'Agrandar'));
    expect(muerde(e, () => 2).detalle[0].impacto.map((x) => [x.tipo, x.base])).toEqual([['perforante', 7], ['perforante', 2]]);
  });
  it('la poción de reducir hace lo mismo', () => {
    const r = pocionDe({ nombre: 'Potion of Diminution' } as Objeto, ed);
    expect(r?.efecto?.modificadores).toContainEqual({ objetivo: 'dano:cac', dado: '-1d4' });
  });
});

describe('solo en una edición', () => {
  it('[2024] Ray of Enfeeblement y Grave Ground restan su dado a todo el daño', () => {
    const e = mesa('2024');
    for (const [nombre, dado] of [['Ray of Enfeeblement', '-1d8'], ['Grave Ground', '-1d6']] as const) {
      const d = dejaAlFallar(reglaDeConjuro(nombre, '2024'), { nivel: 2, base: 2, objetivo: actorDe(e, 'a')! })!;
      expect(d.mods).toContainEqual({ objetivo: 'dano', dado });
      expect(d.nota).toBeUndefined();
      // 2d6+3 con unos da 5; el dado que resta, con un 8 o un 6, lo deja en 0
      expect(muerde(conEfecto(e, nombre, d.mods!), (c) => (`-1d${c}` === dado && c !== 6 ? 8 : c === 6 && nombre === 'Grave Ground' ? 2 : 1)).detalle[0].impacto[0].base).toBe(nombre === 'Grave Ground' ? 5 : 0);
      expect(dejaAlFallar(reglaDeConjuro(nombre, '2024'), { nivel: 2, base: 2, objetivo: actorDe(e, e.personajes[0].id)! })!.nota).toMatch(/a mano/);
    }
  });
  it('[2014] Draconic Transformation e Investiture of Wind: 60 pies de vuelo que no se suman, y vista ciega', () => {
    const e = lanzado('2014', 'Draconic Transformation', { nivel: 7 }), h = hoja(e, e.personajes[0]);
    expect(h.velocidad.volar.total).toBe(60);
    expect(h.sentidos).toContainEqual(expect.objectContaining({ nombre: 'Vista ciega', pies: 30 }));
  });
  it('[2014] el viento molesta a las flechas, no a los conjuros ni al cuerpo a cuerpo', () => {
    const v = lanzado('2014', 'Investiture of Wind'), w = lanzado('2014', 'Warding Wind'), id = v.personajes[0].id;
    expect(contraObjetivo(v, id, { cac: false, pies: 5 }).desv).toContain('Investiture of Wind');
    expect(contraObjetivo(v, id, { cac: true, pies: 5 }).desv).toEqual([]);
    expect(contraObjetivo(v, id, { cac: false, conjuro: true }).desv).toEqual([]);
    expect(contraObjetivo(w, id, { cac: false, pies: 30 }).desv).toContain('Warding Wind');
    expect(contraObjetivo(w, id, { cac: false, pies: 10 }).desv).toEqual([]);
  });
  it("[2024] Songal's Elemental Suffusion vuela a 30, Syluné's Viper trepa a su velocidad y Jump salta 30 pies", () => {
    expect(modsDe("Songal's Elemental Suffusion", '2024')).toContainEqual({ objetivo: 'vel:volar', valor: 30, fijar: true });
    const e = lanzado('2024', "Syluné's Viper"), h = hoja(e, e.personajes[0]);
    expect(h.velocidad.trepar.total).toBe(h.velocidad.caminar.total);
    expect(modsDe('Jump', '2024')[0].texto).toMatch(/30 pies/);
    expect(modsDe('Jump', '2014')[0].texto).toMatch(/×3/);
  });
});

describe('un dado que resta dentro de un daño de varios tipos', () => {
  it('se reparte a su componente y la tirada sigue siendo válida', () => {
    const partes = [{ tipo: 'cortante', seleccion: { d4: 1, '-d4': 1 }, modificador: 2 }, { tipo: 'fuego', seleccion: { d4: 1 }, modificador: 0 }];
    const t = crearTirada({ quien: 'x', nombre: 'X', estilo: { color: '#000000', tinta: '#ffffff', acabado: 'mate' } as never, seleccion: { d4: 2, '-d4': 1 }, modificador: 2, minimo: 0, motivo: 'daño', partes } as never, () => 3);
    expect(partesValidas(t)).toBe(true);
    expect(total(t)).toBe(5);
    expect(rango({ d6: 1, [queResta('d4')]: 1 }, 2)).toEqual({ min: -1, max: 7, media: 3 });
  });
});
