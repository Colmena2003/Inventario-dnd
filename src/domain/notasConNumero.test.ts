// Rasgos, pociones y objetos que solo dejaban una nota y ahora hacen su número: alcance, Bladesong, carga, competencias que da un
// objeto, guanteletes y anillos. Textos del PHB, el XPHB, el TCE, el WBtW, el DMG y el XDMG.
import { describe, expect, it } from 'vitest';
import magicos from '../data/compendio/magicos.json';
import opciones from '../data/compendio/opciones.json';
import { contraObjetivo } from './apuntar';
import { heroe } from './heroePrueba';
import { hoja, salvacionConcentracion } from './hoja';
import { prepararForzar } from './pedidas';
import { pocionDe } from './pociones';
import { ajustarUsosPorNivel, aplicarRasgo, prepararRasgo, recetaDe } from './rasgosAuto';
import { cargaMaxDe } from './reglas';
import type { EfectoTemporal, Estado, Objeto, Personaje } from './tipos';

const yo = (e: Estado) => e.personajes[0];
const con = (e: Estado, cambios: Partial<Personaje>): Estado => ({ ...e, objetos: [], personajes: e.personajes.map((p) => ({ ...p, agotamiento: 0, ...cambios })) });
const cars = (x: Partial<Personaje>): Partial<Personaje> => ({ fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10, ...x });
const opcion = (e: Estado, nombre: string): Estado => {
  const x = (opciones as unknown as { id: string; nombre: string; version: string; descripcion: string }[]).find((y) => y.nombre === nombre && y.version === '2014')!;
  return ajustarUsosPorNivel(con(e, { habilidades: [...yo(e).habilidades!, { id: 'op', nombre: x.nombre, tipo: 'clase', descripcion: x.descripcion, compendioId: x.id }] }), yo(e).id);
};
const usar = (e: Estado, nombre: string, op?: string): Estado => {
  const h = yo(e).habilidades!.find((x) => x.nombre === nombre)!;
  const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: h.id, ...(op ? { opcion: op } : {}) }, {}, () => 3);
  if (!r.ok) throw new Error(`${nombre}: ${r.motivo}`);
  return aplicarRasgo(e, r.plan);
};
/** Con esos objetos mágicos del compendio puestos y sintonizados. */
const lleva = (e: Estado, ...ids: string[]): Estado => ({
  ...e, objetos: ids.map((id, i) => {
    const o = (magicos as unknown as { id: string; objeto: Objeto }[]).find((x) => x.id === `magico:${id}`)!.objeto;
    return { ...o, edicion: id.endsWith('-2024') ? '2024' : '2014', id: `o${i}`, cantidad: 1, propietario: { tipo: 'personaje', id: yo(e).id }, equipadoEn: { ranura: o.ranuraEquipo ?? 'cuello', indice: 0 }, sintonizado: true } as unknown as Objeto;
  }),
});
const arma = (e: Estado, cambios: Partial<Objeto>): Estado => ({ ...e, objetos: [...(e.objetos ?? []), { id: 'arma', nombre: 'Arma', cantidad: 1, categoria: 'Armas', propietario: { tipo: 'personaje', id: yo(e).id }, equipadoEn: { ranura: 'cuerpoACuerpo', indice: 0 }, dado: '1d8', tipoDano: 'cortante', ...cambios } as unknown as Objeto] });
const LONGSWORD = { nombre: 'Longsword', armaBase: 'Longsword', tipoArma: 'marcial', propiedades: ['versatil'] } as unknown as Partial<Objeto>;
const ataque = (e: Estado) => hoja(e, yo(e)).ataques[0];
const puno = (e: Estado) => hoja(e, yo(e)).desarmado;

describe('alcance', () => {
  it('[2024] Elemental Attunement: «When you make an Unarmed Strike, your reach is 10 feet greater», solo el desarmado', () => {
    const e = usar(arma(con(heroe('clase:monk-2024', 5, 'subclase:monk-elements-2024'), {}), LONGSWORD), 'Elemental Attunement');
    expect([puno(e).alcancePies?.cuerpo, ataque(e).alcancePies?.cuerpo]).toEqual([15, 5]);
  });
  it('[2014] Fangs of the Fire Snake: 10 pies más y fuego por 1 de ki; el 1d10 al impactar es otro gasto', () => {
    const e = opcion(con(heroe('clase:monk', 5), {}), 'Fangs of the Fire Snake');
    const r = recetaDe(e, yo(e), yo(e).habilidades!.find((x) => x.id === 'op')!)!;
    expect(r.opciones!.map((o) => [o.id, o.coste, o.dados])).toEqual([['colmillos', 1, undefined], ['usar', 1, '1d10']]);
    // Sin usarlos, su golpe de siempre (1d6 de monje de nivel 5): los «fangs» del nombre no son un arma natural de 1d10
    expect([puno(e).dado, puno(e).tipo]).toEqual(['1d6', 'contundente']);
    const d = usar(e, 'Fangs of the Fire Snake', 'colmillos');
    expect([puno(d).alcancePies?.cuerpo, puno(d).alcance, puno(d).dado, puno(d).tipo]).toEqual([15, '15 pies', '1d6', 'fuego']);
  });
  it('[2014] Lunging Attack: «increase your reach for that attack by 5 feet»', () => {
    const e = usar(arma(opcion(heroe('clase:fighter', 5, 'subclase:fighter-battle-master'), 'Lunging Attack'), LONGSWORD), 'Lunging Attack');
    expect(ataque(e).alcancePies?.cuerpo).toBe(10);
  });
  it('[2014] Potion of Giant Size: «your reach increases by 5 feet»', () => {
    const o = (magicos as unknown as { nombre: string; objeto: Objeto }[]).find((x) => x.nombre === 'Potion of Giant Size')!.objeto;
    const ef = { ...pocionDe(o, '2014')!.efecto!, id: 'g' } as unknown as EfectoTemporal;
    expect(ataque(arma(con(heroe('clase:fighter', 5), { efectos: [ef] }), LONGSWORD)).alcancePies?.cuerpo).toBe(10);
  });
});

describe('golpe desarmado', () => {
  it('[2014] Bond of Fang and Scale: los colmillos son del draco, no del explorador', () => {
    const e = con(heroe('clase:ranger', 7, 'subclase:ranger-drakewarden-ftd'), {});
    expect(yo(e).habilidades!.some((h) => h.nombre === 'Bond of Fang and Scale')).toBe(true);
    expect([puno(e).dado, puno(e).tipo]).toEqual(['1', 'contundente']);
  });
});

describe('Bladesong', () => {
  const mago = (ed: string, int: number) => con(heroe(`clase:wizard${ed}`, 5, `subclase:wizard-blade${ed ? 'singer-2024-frhof' : 'singing-tce'}`), cars({ int }));
  const conc = (e: Estado) => salvacionConcentracion(yo(e), hoja(e, yo(e))).total;
  it('suma INT a la concentración en las dos ediciones; en 2014, al menos 1', () => {
    for (const [ed, int, mas] of [['', 18, 4], ['-2024', 18, 4], ['', 8, 1], ['-2024', 8, 0]] as const) {
      const e = mago(ed, int);
      expect([ed, int, conc(usar(e, 'Bladesong')) - conc(e)]).toEqual([ed, int, mas]);
    }
  });
  it('[2024] con un arma con la que es competente, ataca y hace daño con INT; en 2014, no', () => {
    const daga = { nombre: 'Dagger', armaBase: 'Dagger', tipoArma: 'sencilla', propiedades: ['sutil'] } as unknown as Partial<Objeto>;
    const con2024 = usar(arma(mago('-2024', 18), daga), 'Bladesong'), con2014 = usar(arma(mago('', 18), daga), 'Bladesong');
    expect([ataque(con2024).car, ataque(con2024).danoMod.total]).toEqual(['int', 4]);
    expect(ataque(arma(mago('-2024', 18), daga)).car).not.toBe('int');
    expect(ataque(con2014).car).not.toBe('int');
  });
});

describe('carga', () => {
  it('[2014] Peerless Athlete: «you can carry, push, drag, and lift twice as much weight»; en 2024 ya no lo dice', () => {
    for (const [ed, veces] of [['', 2], ['-2024', 1]] as const) {
      const e = con(heroe(`clase:paladin${ed}`, 5, `subclase:paladin-glory${ed || '-tce'}`), {});
      const u = usar(e, 'Peerless Athlete');
      expect([ed, cargaMaxDe(u, yo(u)) / cargaMaxDe(e, yo(e))]).toEqual([ed, veces]);
    }
  });
});

describe('objetos', () => {
  const PICARO = { '2014': 'clase:rogue', '2024': 'clase:rogue-2024' } as const;
  it('Bracers of Archery: «you have proficiency with the longbow and shortbow»', () => {
    const arco = { nombre: 'Longbow', armaBase: 'Longbow', tipoArma: 'marcial', propiedades: ['municion', 'pesada', 'dosManos'], equipadoEn: { ranura: 'distancia', indice: 0 } } as unknown as Partial<Objeto>;
    for (const [clase, id] of [['clase:wizard', 'bracers-of-archery'], ['clase:wizard-2024', 'bracers-of-archery-2024']]) {
      const e = con(heroe(clase, 5), cars({ fue: 14, des: 14 }));
      expect(ataque(arma(lleva(e, id), arco)).bono.total - ataque(arma(e, arco)).bono.total).toBe(3);
    }
  });
  it('Sun Blade: «If you are proficient with shortswords or longswords, you are proficient with the sun blade»', () => {
    for (const [clase, id] of [['clase:monk', 'sun-blade'], ['clase:monk-2024', 'sun-blade-2024']]) expect(ataque(lleva(con(heroe(clase, 5), {}), id)).notas.join()).not.toMatch(/Sin competencia/);
    expect(ataque(lleva(con(heroe('clase:wizard', 5), {}), 'sun-blade')).notas.join()).toMatch(/Sin competencia/);
  });
  it('[2014] Snicker-Snack: competencia con espadones y Carisma en vez de Fuerza', () => {
    const a = ataque(lleva(con(heroe('clase:warlock', 5), cars({ car: 18 })), 'snicker-snack'));
    expect([a.car, a.bono.total, a.danoMod.total]).toEqual(['car', 10, 7]);
  });
  it('Demon Armor: los golpes desarmados hacen 1d8 cortante', () => {
    for (const [clase, id] of [['clase:fighter', 'demon-armor'], ['clase:fighter-2024', 'demon-armor-2024']]) {
      const p = puno(lleva(con(heroe(clase, 5), {}), id));
      expect([p.dado, p.tipo]).toEqual(['1d8', 'cortante']);
    }
  });
  it('Gloves of Thievery: +5 al forzar una cerradura; en 2024, con herramienta y Juego de manos, ventaja', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e = con(heroe(PICARO[ed], 1), { competencias: { salvaciones: [], habilidades: ['juegoDeManos'] } as unknown as Personaje['competencias'] });
      const t = prepararForzar(e, yo(e).id, 'herramientas', 'Cofre')!, g = prepararForzar(lleva(e, `gloves-of-thievery${ed === '2024' ? '-2024' : ''}`), yo(e).id, 'herramientas', 'Cofre')!;
      expect([ed, g.modificador - t.modificador, t.modo ?? null]).toEqual([ed, 5, ed === '2024' ? 'ventaja' : null]);
    }
  });
  it('[2024] Ring of Elemental Command: los elementales le atacan con desventaja; los demás, no. El de 2014 habla solo de los de su plano', () => {
    const e = { ...lleva(con(heroe('clase:fighter-2024', 5), {}), 'ring-of-elemental-command-air-2024'),
      bestiario: [{ id: 'c1', nombre: 'Fire Elemental', tipo: 'Elemental' }, { id: 'c2', nombre: 'Lobo', tipo: 'Bestia' }].map((c) => ({ ca: 12, pv: 30, habilidades: [], ...c })),
      instancias: ['c1', 'c2'].map((criaturaId, i) => ({ id: `i${i + 1}`, criaturaId, nombre: criaturaId, pvActual: 30, pvMax: 30, condiciones: [], ca: 12 })) } as unknown as Estado;
    const desv = (x: Estado, atacante: string) => contraObjetivo(x, yo(x).id, { cac: true, atacante }).desv;
    expect(desv(e, 'i1')).toHaveLength(1);
    expect(desv(e, 'i2')).toEqual([]);
    expect(desv({ ...e, objetos: lleva(e, 'ring-of-air-elemental-command').objetos }, 'i1')).toEqual([]);
  });
});
