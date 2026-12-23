// Lo que la raza da con el nivel: conjuros y rasgos, con la característica elegida, al subir, al bajar y en fichas de antes.
import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import opciones from '../data/compendio/opciones.json';
import razas from '../data/compendio/razas.json';
import trasfondos from '../data/compendio/trasfondos.json';
import { estadoInicial } from '../data/semilla';
import { pasosDeNivel } from './avanceNivel';
import { avancesDeOrigen } from './avanceRaza';
import { anadirEntrada, rasgoDeEntrada, type EntradaCompendio, type EntradaRaza } from './compendio';
import { opcionesDe, lanzarConjuro } from './conjuros';
import { cambiarTrucoRaza, cambiaSuTruco, conjurosAlDia, faltaCarConjuros, rasgosDeConjuros, sinConjurosDeMasNivel } from './conjurosOtorgados';
import { catalogoDe, conCarOrigen, gananciaDeNivel, type Catalogo } from './progresion';
import { pagoDeConjuro, reaccionesDe } from './reacciones';
import type { Caracteristica, Personaje } from './tipos';
import { conTamanoDeNivel, rasgosPorNivel, separarUsosRaza } from './usosRaza';

const todo = [clases, dotes, hechizos, opciones, razas, trasfondos].flatMap((x) => x as unknown as EntradaCompendio[]);
const cat = { '2014': catalogoDe(todo, '2014'), '2024': catalogoDe(todo, '2024') };
let n = 0;
const ids = () => `x${n++}`;
const e0 = estadoInicial();
const raza = (c: Catalogo, nombre: string) => c.razas.find((r) => r.nombre === nombre)!;
const entradas = (c: Catalogo) => [...c.razas, ...c.dotes, ...c.opciones];
const reparto = (x: EntradaRaza) => (x.eleccion ? { reparto: Object.fromEntries(x.eleccion.opciones.slice(0, x.eleccion.maxCada ? x.eleccion.puntos : 1).map((c) => [c, x.eleccion!.maxCada ?? x.eleccion!.puntos])) } : {});

/** Un guerrero de esa raza y nivel, creado con esa característica para sus conjuros. */
function pj(c: Catalogo, nombre: string, nivel: number, car?: Caracteristica): Personaje {
  const x = raza(c, nombre), el = { ...reparto(x), ...(car ? { conjuros: { car } } : {}) };
  const { eligeHabilidades: _h, eligeResistencia: _r, ...sin } = x;
  const r = rasgoDeEntrada(sin as EntradaRaza, ids(), el);
  return { ...e0.personajes[0], id: 'pj', raza: nombre, edicion: c.edicion, clases: [{ clase: c.clases.find((y) => /^(Guerrero|Fighter)$/.test(y.nombre))!.nombre, nivel }], fue: 15, des: 12, con: 14, int: 8, sab: 10, car: 16, pvMax: 30, pvActual: 30, efectos: [], condiciones: [], espaciosUsados: [], habilidades: [r, ...rasgosDeConjuros(x, el, nivel, c.conjuros, ids)] };
}
const deRaza = (p: Personaje) => p.habilidades!.filter((h) => h.origen).map((h) => h.nombre);
const alNivel = (c: Catalogo, p: Personaje, nivel: number) => conjurosAlDia({ ...p, clases: [{ ...p.clases[0], nivel }] }, entradas(c), c.conjuros, ids);

describe('conjuros de raza por nivel', () => {
  it('el drow de 2014 y el de 2024 reciben Faerie Fire al 3 y Darkness al 5', () => {
    for (const [c, nombre, car] of [[cat['2014'], 'Elf (Drow)', undefined], [cat['2024'], 'Elf (Drow Lineage)', 'sab']] as const) {
      let p = pj(c, nombre, 1, car);
      expect(deRaza(p)).toEqual(['Dancing Lights']);
      p = alNivel(c, p, 3);
      expect(deRaza(p)).toEqual(['Dancing Lights', 'Faerie Fire']);
      p = alNivel(c, p, 5);
      expect(deRaza(p)).toEqual(['Dancing Lights', 'Faerie Fire', 'Darkness']);
      expect(p.habilidades!.filter((h) => h.origen).map((h) => h.conjuro!.caracteristica)).toEqual(Array(3).fill(car ?? 'car'));
      expect(alNivel(c, p, 5).habilidades).toBe(p.habilidades);
      // Al bajar a 4 se va el del 5
      expect(deRaza(sinConjurosDeMasNivel({ ...p, clases: [{ ...p.clases[0], nivel: 4 }] }, entradas(c), c.conjuros))).toEqual(['Dancing Lights', 'Faerie Fire']);
    }
  });

  it('en todas las razas, cada conjuro desbloqueado sale en el paso de su nivel y llega a la ficha con la característica elegida', () => {
    let vistos = 0;
    for (const c of Object.values(cat)) for (const x of c.razas) {
      const l = x.conjuros?.[0];
      if (!l) continue;
      const cars = Array.isArray(l.car) ? l.car : [];
      const elegida = cars.length > 1 ? cars[1] : cars[0];
      const el = { car: cars.length > 1 ? elegida : undefined };
      let p = pj(c, x.nombre, 1, el.car);
      if (raza(c, x.nombre) !== x) continue;
      if (x.conjuros!.length > 1) continue;
      for (const nivel of [2, 3, 4, 5]) {
        const llegan = l.conjuros.filter((y) => y.nombre && y.desde === nivel);
        const paso = avancesDeOrigen(c, p, nivel).find((a) => a.id === x.id);
        expect(paso?.conjuros.length ?? 0, `${x.nombre} ${c.edicion} al ${nivel}`).toBe(llegan.length);
        expect(paso?.car, x.nombre).toBeUndefined();
        const antes = deRaza(p).length;
        p = alNivel(c, p, nivel);
        expect(deRaza(p).length - antes, `${x.nombre} ${c.edicion} al ${nivel}`).toBe(llegan.length);
        vistos += llegan.length;
      }
      for (const h of p.habilidades!.filter((y) => y.origen)) expect(h.conjuro!.caracteristica, `${x.nombre}: ${h.nombre}`).toBe(elegida);
    }
    expect(vistos).toBeGreaterThan(80);
  });

  it('el duergar guarda al crearse la característica aunque no tenga conjuros hasta el nivel 3', () => {
    const c = cat['2014'];
    const p = pj(c, 'Duergar', 1, 'sab');
    expect(p.habilidades![0].carConjuros).toEqual({ de: ['int', 'sab', 'car'], elegida: 'sab' });
    expect(alNivel(c, p, 3).habilidades!.find((h) => h.nombre === 'Enlarge/Reduce')!.conjuro!.caracteristica).toBe('sab');
  });

  it('uno de antes que nunca lo dijo: va con la mejor, y la subida lo pide una vez y la pone en todos', () => {
    const c = cat['2014'], x = raza(c, 'Duergar');
    const viejo = pj(c, 'Duergar', 2);
    viejo.habilidades = viejo.habilidades!.map(({ carConjuros: _c, ...h }) => h);
    expect(alNivel(c, viejo, 3).habilidades!.find((h) => h.origen)!.conjuro!.caracteristica).toBe('car');
    const g = gananciaDeNivel(c.clases.find((y) => y.nombre === viejo.clases[0].clase)!, 3, viejo);
    const paso = (d: Parameters<typeof pasosDeNivel>[2]) => pasosDeNivel(c, g, d, viejo).find((y) => y.tipo === 'origen')!;
    expect(paso({})).toMatchObject({ titulo: 'Tu raza', falta: ['Duergar: elige la característica para lanzar sus conjuros'] });
    expect(paso({ carOrigen: { [x.id]: 'sab' } }).falta).toEqual([]);
    const p = alNivel(c, conCarOrigen(c, viejo, { [x.id]: 'sab' }), 5);
    expect(p.habilidades!.filter((h) => h.origen).map((h) => h.conjuro!.caracteristica)).toEqual(['sab', 'sab']);
    expect(faltaCarConjuros(p, x, 6, c.conjuros)).toBeNull();
  });

  it('el Hellish Rebuke del tiefling de 2014 sale a nivel 2, y el de 2024 deja gastar espacios', () => {
    const p14 = pj(cat['2014'], 'Tiefling', 3), h14 = p14.habilidades!.find((h) => h.nombre === 'Hellish Rebuke')!;
    expect(opcionesDe(p14, h14, [], '2014')).toMatchObject([{ nivel: 2, innato: true }]);
    const p24 = pj(cat['2024'], 'Tiefling (Infernal Legacy)', 3, 'car'), h24 = p24.habilidades!.find((h) => h.nombre === 'Hellish Rebuke')!;
    expect(h24).toMatchObject({ usosGratis: true, usosMax: 1, preparado: true });
    expect(opcionesDe(p24, h24, [], '2024').map((o) => !!o.gratis)).toEqual([true]);
    expect(opcionesDe(p24, h24, [2], '2024').map((o) => !!o.gratis)).toEqual([true, false]);
  });

  it('el githzerai sin espacios usa su Shield gratis una vez como reacción', () => {
    const c = cat['2014'], p = pj(c, 'Githzerai', 3, 'int'), e = { ...e0, personajes: [p] };
    const h = p.habilidades!.find((x) => x.nombre === 'Shield')!;
    expect(pagoDeConjuro(p, h)).toEqual({ nivel: 1, gratis: true });
    expect(reaccionesDe(e, 'pj', 'te-atacan').map((r) => r.habilidad.id)).toContain(h.id);
    const r = lanzarConjuro(e, 'pj', h.id, pagoDeConjuro(p, h)!);
    expect(pagoDeConjuro(r.personajes[0], r.personajes[0].habilidades!.find((x) => x.id === h.id)!)).toBeNull();
  });

  it('repara lo que puso una versión anterior, sin borrar conjuros ni tocar lo editado', () => {
    const c = cat['2014'], x = raza(c, 'Firbolg');
    const p = pj(c, 'Firbolg', 4, 'sab');
    const viejo = { ...p, habilidades: p.habilidades!.map(({ carConjuros: _c, ...h }) => {
      if (!h.origen) return h;
      const { usosMax: _m, usos: _u, recarga: _r, usosGratis: _g, preparado: _p, ...sin } = h;
      return { ...sin, conjuro: { ...h.conjuro!, innato: true }, descripcion: h.descripcion!.replace(/^[^\n]*/, h.nombre === 'Detect Magic' ? `${x.nombre}: a voluntad.` : 'A mi manera.') };
    }) };
    const r = alNivel(c, viejo, 4);
    const magia = r.habilidades!.find((h) => h.nombre === 'Detect Magic')!;
    expect(magia).toMatchObject({ usosMax: 1, usos: 1, usosGratis: true, conjuro: { caracteristica: 'sab' } });
    expect(magia.conjuro!.innato).toBeUndefined();
    expect(r.habilidades!.find((h) => h.nombre === 'Disguise Self')).toEqual(viejo.habilidades.find((h) => h.nombre === 'Disguise Self'));
    expect(r.habilidades![0].carConjuros).toEqual({ de: ['int', 'sab', 'car'], elegida: 'sab' });
    expect(alNivel(c, r, 4).habilidades).toBe(r.habilidades);
  });

  it('el Blade Ward del genasi de tierra: el truco y, aparte, como acción adicional tantas veces como su competencia', () => {
    const c = cat['2014'], p = alNivel(c, pj(c, 'Genasi (Earth)', 1, 'sab'), 5);
    const l = p.habilidades!.filter((h) => h.nombre === 'Blade Ward');
    expect(l.map((h) => h.usosMax)).toEqual([undefined, 3]);
    expect(l[1].coste).toMatch(/^Acción adicional/);
  });

  it('desde el compendio, cambiar de raza pone los conjuros de la nueva y se lleva los de la anterior', () => {
    const c = cat['2014'], p = separarUsosRaza(pj(c, 'Githzerai', 3, 'int')), e = { ...e0, personajes: [p] };
    const x = raza(c, 'Tiefling');
    const r = anadirEntrada(e, 'pj', x, { id: 'nuevo', actor: 'dm', conjurosPropios: (i) => rasgosDeConjuros(x, {}, 3, c.conjuros, i) }).personajes[0];
    expect(r.habilidades!.map((h) => h.nombre)).toEqual(['Tiefling', 'Thaumaturgy', 'Hellish Rebuke']);
    expect(new Set(r.habilidades!.map((h) => h.id)).size).toBe(3);
  });
});

describe('el truco que se cambia tras un descanso largo', () => {
  it('alto elfo, elfo de Lorwyn y khoravar de 2024: otro de su lista, con la misma característica y el mismo sitio', () => {
    const c = cat['2024'], l = c.razas.filter((r) => cambiaSuTruco({ tipo: 'raza', descripcion: r.descripcion }));
    expect(l.map((r) => r.nombre).sort()).toEqual(['Elf (High Elf Lineage)', 'Elf (Lorwyn Lineage)', 'Khoravar']);
    for (const x of l) {
      const f = x.conjuros![0].conjuros.find((y) => y.elige)!.elige!;
      const [a, b] = c.conjuros.filter((s) => s.conjuro.nivel === 0 && (!f.clases || f.clases.some((k) => s.clases.includes(k))));
      const base = pj(c, x.nombre, 1, 'sab');
      const p = cambiarTrucoRaza(base, x, a.id, c.conjuros, ids), viejo = p.habilidades!.find((h) => h.compendioId === a.id)!;
      const r = cambiarTrucoRaza(p, x, b.id, c.conjuros, ids), nuevo = r.habilidades!.find((h) => h.compendioId === b.id)!;
      expect(nuevo).toMatchObject({ id: viejo.id, origen: x.id, conjuro: { caracteristica: 'sab' } });
      expect(r.habilidades!.some((h) => h.compendioId === a.id)).toBe(false);
      expect(() => cambiarTrucoRaza(p, x, c.conjuros.find((s) => s.conjuro.nivel === 1)!.id, c.conjuros, ids)).toThrow();
    }
  });
});

describe('rasgos de raza por nivel', () => {
  it('el verdan es pequeño hasta el nivel 5', () => {
    const p = pj(cat['2014'], 'Verdan', 4);
    expect(conTamanoDeNivel({ ...p, tamano: 'mediano' }).tamano).toBe('pequeño');
    expect(conTamanoDeNivel({ ...p, tamano: 'pequeño', clases: [{ ...p.clases[0], nivel: 5 }] }).tamano).toBe('mediano');
  });

  it('los que llegan a un nivel no están antes, están al llegar y se van al bajar', () => {
    const casos: [Catalogo, RegExp, string, number][] = [
      [cat['2024'], /^Aasimar$/, 'Celestial Revelation', 3], [cat['2014'], /^Aasimar \(/, 'Celestial Revelation', 3],
      [cat['2024'], /^Dragonborn/, 'Draconic Flight', 5], [cat['2024'], /^Goliath/, 'Large Form', 5],
      [cat['2014'], /\(Chromatic/, 'Chromatic Warding', 5], [cat['2014'], /\(Gem/, 'Gem Flight', 5], [cat['2014'], /\(Metallic/, 'Metallic Breath Weapon', 5],
    ];
    for (const [c, que, rasgo, desde] of casos) {
      const l = c.razas.filter((r) => que.test(r.nombre));
      expect(l.length, rasgo).toBeGreaterThan(0);
      for (const x of l) {
        const tiene = (p: Personaje) => separarUsosRaza(p).habilidades!.some((h) => h.id.includes('~') && h.nombre.startsWith(rasgo));
        const p = pj(c, x.nombre, desde - 1);
        expect(tiene(p), `${x.nombre} antes`).toBe(false);
        expect(avancesDeOrigen(c, p, desde).flatMap((a) => a.rasgos).filter((r) => r.nuevo).map((r) => r.nombre.replace(/ \(.*/, '')), x.nombre).toContain(rasgo);
        const con = separarUsosRaza({ ...p, clases: [{ ...p.clases[0], nivel: desde }] });
        expect(tiene(con), x.nombre).toBe(true);
        expect(tiene({ ...con, clases: p.clases }), `${x.nombre} al bajar`).toBe(false);
      }
    }
  });

  it('las mejoras y los dados que suben se anuncian', () => {
    const mejora = (c: Catalogo, nombre: string) => rasgosPorNivel(raza(c, nombre).descripcion).map((r) => `${r.nombre} ${r.desde}`);
    expect(mejora(cat['2014'], 'Shadar-Kai').join()).toContain('3');
    expect(mejora(cat['2024'], 'Dhampir')).toEqual(['Spider Climb 3']);
    const p = separarUsosRaza(pj(cat['2024'], 'Dragonborn (Black)', 4));
    expect(avancesDeOrigen(cat['2024'], p, 5)[0].dados).toEqual([{ nombre: 'Breath Weapon', antes: '1d10', ahora: '2d10' }]);
  });
});
