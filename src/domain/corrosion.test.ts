// Lo que corroe el equipo, con las fichas de los libros.
import { describe, expect, it } from 'vitest';
import bestias from '../data/criaturas/bestias.json';
import companeros from '../data/criaturas/companeros.json';
import conjuradas from '../data/criaturas/conjuradas.json';
import invocaciones from '../data/criaturas/invocaciones.json';
import manual from '../data/criaturas/manual.json';
import { aplicarAtaqueCriatura, prepararAtaqueCriatura } from './ataqueCriatura';
import { cambiarAutomatismo } from './automatismos';
import { conCorrosion, corroeDe, lemaCorrosion } from './corrosion';
import { crearTirada, ESTILO_DM } from './dados';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { recetaMultiataque } from './multiataque';
import { apilables, destruido, validarMovimiento } from './reglas';
import { crearEntrada } from './registro';
import { aplicarAlImpactar } from './trasGolpe';
import type { Criatura, EntradaRegistro, Estado, Objeto } from './tipos';

const todas = ([manual, bestias, conjuradas, invocaciones, companeros] as unknown as { edicion: string; ficha: Criatura }[][]).flat();
type Ed = '2014' | '2024';
const base = { categoria: 'Armaduras', rareza: 'común', cantidad: 1, pesoKg: 1, valorPo: 1, icono: 'armor' };
const COTA = { ...base, id: 'cota', nombre: 'Cota de mallas', tipo: 'armadura', ranuraEquipo: 'armadura', equipadoEn: { ranura: 'armadura', indice: 0 }, armadura: { tipo: 'pesada', caBase: 16 } };
const CUERO = { ...COTA, nombre: 'Cuero', armadura: { tipo: 'ligera', caBase: 11 } };
const ESPADA = { ...base, id: 'espada', nombre: 'Espada larga', armaBase: 'Longsword', tipo: 'arma', dado: '1d8', tipoDano: 'cortante', tipoArma: 'marcial', ranuraEquipo: 'cuerpoACuerpo', equipadoEn: { ranura: 'cuerpoACuerpo', indice: 0 } };
const GARROTE = { ...ESPADA, nombre: 'Garrote', armaBase: 'Club' };

function mesa(n: string, ed: Ed, objetos: object[], cadaUno = false) {
  const ficha = todas.find((x) => x.ficha.nombre === n && x.edicion === ed)!.ficha, h = heroe('clase:fighter', 5, undefined, { agotamiento: 0, edicion: ed }), yo = h.personajes[0].id;
  const e = {
    ...h, objetos: objetos.map((o) => ({ ...o, propietario: { tipo: 'personaje', id: yo } })), bestiario: [{ ...ficha, id: 'c' }], registro: [],
    instancias: [{ id: 'i', criaturaId: 'c', nombre: n, pvActual: 100, pvMax: 100, condiciones: [], creada: 1 }],
  } as unknown as Estado;
  return { e: cambiarAutomatismo(e, 'cadaUnoSuSalvacion', cadaUno), yo };
}
const plan = (e: Estado, yo: string, nombre: string, cara: number) => {
  const r = prepararAtaqueCriatura(e, { instanciaId: 'i', habilidadId: e.bestiario![0].habilidades.find((x) => x.nombre === nombre)!.id, objetivos: [yo] }, (c) => (c === 20 ? cara : 1));
  if (!r.ok) throw new Error(r.motivo);
  return r.plan;
};
const usa = (e: Estado, yo: string, nombre: string, cara: number) => { const p = plan(e, yo, nombre, cara); return aplicarAtaqueCriatura(e, p, { id: `r${(e.registro ?? []).length}`, fecha: 5, autor: 'DM', tipo: 'lanzamiento', lanzamiento: p.tarjeta } as EntradaRegistro); };
const ca = (e: Estado) => hoja(e, e.personajes[0]).ca.total;
const corrosion = (e: Estado, id = 'cota') => e.objetos.find((o) => o.id === id)!.corrosion;

it('cuáles corroen', () => {
  expect(todas.flatMap(({ edicion, ficha }) => ficha.habilidades.flatMap((h) => { const c = corroeDe(h); return c ? [`${ficha.nombre} ${edicion} · ${h.nombre}: ${Object.entries(c).map(([k, v]) => `${k} ${v}`).join(', ')}`] : []; }))).toEqual([
    'Black Pudding 2014 · Pseudopod: que armadura, arma dano',
    'Black Pudding 2024 · Dissolving Pseudopod: que armadura, arma ataque',
    'Gray Ooze 2014 · Pseudopod: que armadura, arma dano, de metal',
    'Gray Ooze 2024 · Pseudopod: que armadura, arma ataque',
    'Gray Ooze (Psychic) 2014 · Pseudopod: que armadura, arma dano, de metal',
    'Rust Monster 2014 · Antennae: Armor: que armadura, de metal, arma dano, siFalla true, escudo true',
    'Rust Monster 2014 · Antennae: Weapon: que arma, de metal, arma dano, siFalla true, escudo true',
    'Rust Monster 2024 · Antennae: Armor: que armadura, de metal, arma ataque, siFalla true',
    'Rust Monster 2024 · Antennae: Weapon: que arma, de metal, arma ataque, siFalla true',
    'Noggle Ransacker 2024 · Sabotaging Swipe: que armadura, arma ataque, siFalla true, magica true',
  ]);
});

describe('la armadura', () => {
  it.each(['2014', '2024'] as const)('pierde 1 de CA con cada golpe que da y a los 10 se destruye (%s)', (ed) => {
    const { e, yo } = mesa('Gray Ooze', ed, [COTA]);
    expect(corrosion(usa(e, yo, 'Pseudopod', 2))).toBeUndefined();
    let r = usa(e, yo, 'Pseudopod', 19);
    expect([corrosion(r), ca(r)]).toEqual([{ ca: 1 }, ca(e) - 1]);
    for (let k = 0; k < 5; k++) r = usa(r, yo, 'Pseudopod', 19);
    const cota = r.objetos[0];
    expect([cota.corrosion, destruido(cota), cota.equipadoEn]).toEqual([{ ca: 6 }, true, null]);
    expect(validarMovimiento(r, 'cota', { propietario: cota.propietario, equipar: { ranura: 'armadura', indice: 0 } })).toMatchObject({ ok: false });
    expect(JSON.stringify(r.registro)).toContain('Cota de mallas: destruida por la corrosión');
  });
  it('el cuero: al cieno gris de 2014 no le sirve; en 2024 basta un golpe. La mágica, nunca', () => {
    const viejo = mesa('Gray Ooze', '2014', [CUERO]), nuevo = mesa('Gray Ooze', '2024', [CUERO]), magica = mesa('Gray Ooze', '2024', [{ ...COTA, bonoMagico: 1 }]);
    expect(corrosion(usa(viejo.e, viejo.yo, 'Pseudopod', 19))).toBeUndefined();
    expect(destruido(usa(nuevo.e, nuevo.yo, 'Pseudopod', 19).objetos[0])).toBe(true);
    expect(corrosion(usa(magica.e, magica.yo, 'Pseudopod', 19))).toBeUndefined();
  });
  it('Antennae: lo que elija el Máster, si falla la salvación', () => {
    for (const [ed, que] of [['2014', 'dano'], ['2024', 'ataque']] as const) {
      const { e, yo } = mesa('Rust Monster', ed, [COTA, ESPADA]);
      expect(corrosion(usa(e, yo, 'Antennae: Armor', 20))).toBeUndefined();
      const a = usa(e, yo, 'Antennae: Armor', 1), b = usa(e, yo, 'Antennae: Weapon', 1);
      expect([corrosion(a), corrosion(a, 'espada'), corrosion(b), corrosion(b, 'espada')]).toEqual([{ ca: 1 }, undefined, undefined, { [que]: 1 }]);
    }
    const suya = mesa('Rust Monster', '2024', [COTA], true), p = plan(suya.e, suya.yo, 'Antennae: Armor', 1).tarjeta.objetivos[0].pendiente as unknown as { falla: { corroe?: object } };
    expect(p.falla.corroe).toMatchObject({ objetoId: 'cota', que: 'ca' });
  });
  it('las dos antenas entran en su Ataque múltiple', () => {
    const f = todas.find((x) => x.ficha.nombre === 'Rust Monster' && x.edicion === '2024')!.ficha;
    expect(recetaMultiataque(f)).toMatchObject({ total: 3 });
    expect(recetaMultiataque(f)!.variantes[0].map((x) => x.ids.length)).toEqual([1, 2, 2]);
  });
});

describe('el arma que le da', () => {
  const ataca = (e: Estado, yo: string, ranura: 'cuerpoACuerpo' | 'distancia' = 'cuerpoACuerpo', d20 = 20) => {
    const t = crearTirada({ quien: yo, nombre: 'Yo', estilo: ESTILO_DM, seleccion: { d20: 1 }, modificador: 9, motivo: 'Ataque' }, () => d20);
    return conCorrosion(e, crearEntrada({ autor: 'Yo', quien: yo, tipo: 'tirada', tirada: t, objetivos: ['i'], ataque: { personajeId: yo, objetoId: 'espada', ranura, indice: 0 } }));
  };
  const tras = (e: Estado, x: EntradaRegistro) => aplicarAlImpactar({ ...e, registro: [x] }, x.id, 9);
  const arma = (e: Estado) => hoja(e, e.personajes[0]).ataques.find((x) => x.objeto.id === 'espada')!;
  it('pierde daño en 2014 y puntería en 2024, solo si le da', () => {
    const a = mesa('Gray Ooze', '2014', [ESPADA]), b = mesa('Gray Ooze', '2024', [ESPADA]);
    const ra = tras(a.e, ataca(a.e, a.yo)), rb = tras(b.e, ataca(b.e, b.yo));
    expect([corrosion(ra, 'espada'), corrosion(rb, 'espada')]).toEqual([{ dano: 1 }, { ataque: 1 }]);
    expect(arma(ra).danoMod.total - arma(a.e).danoMod.total).toBe(-1);
    expect(arma(rb).bono.total - arma(b.e).bono.total).toBe(-1);
    expect(JSON.stringify(ra.registro)).toContain('Espada larga se corroe: −1 al daño');
    expect(corrosion(tras(a.e, ataca(a.e, a.yo, 'cuerpoACuerpo', 1)), 'espada')).toBeUndefined();
  });
  it('un garrote: al cieno gris de 2014 no; al Black Pudding, sí («metal or wood»)', () => {
    const g = mesa('Gray Ooze', '2014', [GARROTE]), n = mesa('Black Pudding', '2014', [GARROTE]), otro = mesa('Ogre', '2014', [ESPADA]);
    expect('alImpactar' in ataca(g.e, g.yo)).toBe(false);
    expect('alImpactar' in ataca(n.e, n.yo)).toBe(true);
    expect('alImpactar' in ataca(otro.e, otro.yo)).toBe(false);
  });
  it('a la quinta se destruye', () => {
    const { e, yo } = mesa('Gray Ooze', '2024', [{ ...ESPADA, corrosion: { ataque: 4 } }]), r = tras(e, ataca(e, yo));
    expect([destruido(r.objetos[0]), r.objetos[0].equipadoEn]).toEqual([true, null]);
  });
});

it('no se apila con una sana, y dice lo que ha perdido', () => {
  const o = { ...ESPADA, equipadoEn: null, propietario: { tipo: 'alijo' } } as unknown as Objeto;
  expect([apilables(o, { ...o, id: 'b' }), apilables(o, { ...o, id: 'b', corrosion: { dano: 1 } })]).toEqual([true, false]);
  expect(lemaCorrosion({ corrosion: { ataque: 1, dano: 2 } })).toBe('−1 al ataque y −2 al daño');
});
