// Lo que faltaba de las razas: elegir al crear y al subir de nivel, el aumento de más de los personajes de antes, el cambio de
// cada descanso largo, Feather Fall al caer y mover la ficha sin provocar.
import { describe, expect, it } from 'vitest';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import opciones from '../data/compendio/opciones.json';
import razasJson from '../data/compendio/razas.json';
import { aumentoDeMas, corregirAumento, RAZAS_CON_AUMENTO_DE_MAS } from './aumentosDeAntes';
import { avancesDeOrigen, faltaOrigen } from './avanceRaza';
import { opcionesCaida, prepararCaida, aplicarCaida } from './caida';
import { rasgoDeEntrada, type EntradaConjuro, type EntradaRaza } from './compendio';
import { conjurosAlDia } from './conjurosOtorgados';
import { espaciosDe } from './conjuros';
import { aplicarDescanso, prepararDescanso } from './descanso';
import { economiaDe } from './economia';
import { alternarDeOrigen, apuntarCambio, conEleccionDeOrigen, eleccionDeOrigen, elegirDeRaza, esDelDescanso, motivoTrasDescanso, razaConVariante, soloConRaza } from './elegirRaza';
import { clases, heroe } from './heroePrueba';
import { hoja } from './hoja';
import { aplicarNivel, type Catalogo } from './progresion';
import { recetaDe } from './rasgosAuto';
import { avanzarReloj } from './reloj';
import { teletransporteDe } from './teletransporte';
import type { Estado, HabilidadPj, Personaje } from './tipos';
import { separarUsosRaza } from './usosRaza';

const razas = razasJson as unknown as EntradaRaza[];
const raza = (id: string) => razas.find((r) => r.id === id)!;
const SIMIC = raza('raza:simic-hybrid-ggr');
const cat = (ed: '2014' | '2024'): Catalogo => {
  const de = <T extends { version?: string }>(l: unknown) => (l as T[]).filter((x) => x.version === ed);
  return { edicion: ed, clases: de(clases), razas: de(razas), dotes: de(dotes), opciones: de(opciones), conjuros: de(hechizos), trasfondos: [], objetos: [] } as unknown as Catalogo;
};
const con = (r: EntradaRaza, nivel: number): Estado => {
  const e = heroe('clase:fighter', nivel, clases.find((x) => x.id === 'clase:fighter')!.subclases![0].id), p = e.personajes[0];
  const h = { id: 'raza', nombre: r.nombre, tipo: 'raza', compendioId: r.id, descripcion: r.descripcion, modificadores: r.modificadores } as HabilidadPj;
  return { ...e, objetos: [], personajes: [separarUsosRaza({ ...p, raza: r.nombre, habilidades: [...p.habilidades!, h] })] };
};
const elegidas = (p: Personaje) => eleccionDeOrigen(p)?.x.elegidas;

describe('elegir lo de la raza al crear y al subir', () => {
  it('piden elegir para siempre las mismas siete razas de 2014', () => {
    const l = razas.filter((r) => eleccionDeOrigen(soloConRaza(r, 1))).map((r) => r.id).sort();
    expect(l).toEqual([
      'raza:dragonborn-draconblood-egw', 'raza:dragonborn-ravenite-egw', 'raza:half-elf-variant-aquatic-elf-descent-scag', 'raza:half-elf-variant-drow-descent-scag',
      'raza:half-elf-variant-moon-elf-or-sun-elf-descent-scag', 'raza:half-elf-variant-wood-elf-descent-scag', 'raza:simic-hybrid-ggr',
    ]);
  });

  it('Simic: una a nivel 1; a nivel 5, dos, y la primera de las de nivel 1', () => {
    const p1 = soloConRaza(SIMIC, 1), p5 = soloConRaza(SIMIC, 5);
    expect(alternarDeOrigen(p1, undefined, 'Carapace')).toEqual([]);
    expect(alternarDeOrigen(p1, ['Manta Glide'], 'Nimble Climber')).toEqual(['Nimble Climber']);
    const dos = alternarDeOrigen(p5, alternarDeOrigen(p5, undefined, 'Manta Glide'), 'Carapace');
    expect(dos).toEqual(['Manta Glide', 'Carapace']);
    expect(elegidas(conEleccionDeOrigen(p5, dos))).toEqual(dos);
    // Si después se baja el nivel del borrador, solo cuenta la primera
    expect(elegidas(conEleccionDeOrigen(p1, dos))).toEqual(['Manta Glide']);
  });

  it('Simic al subir a 5: el paso la pide y el nivel la guarda; al 4 y al 6, no', () => {
    const c = cat('2014'), f = clases.find((x) => x.id === 'clase:fighter')!;
    const e4 = con(SIMIC, 4).personajes[0], p4 = conEleccionDeOrigen(e4, ['Manta Glide']);
    expect(avancesDeOrigen(c, conEleccionDeOrigen(con(SIMIC, 3).personajes[0], ['Manta Glide']), 4).some((x) => x.elige)).toBe(false);
    const l = avancesDeOrigen(c, p4, 5);
    expect(faltaOrigen(l, {})).toEqual(['Simic Hybrid: elige tus dos mejoras']);
    expect(alternarDeOrigen(l[0].elige!, undefined, 'Manta Glide')).toEqual([]);
    const d = { deRaza: alternarDeOrigen(l[0].elige!, undefined, 'Carapace') };
    expect(faltaOrigen(l, d)).toEqual([]);
    let n = 0;
    const p5 = aplicarNivel(p4, c, f, 5, d, () => `n${n++}`);
    expect(elegidas(p5)).toEqual(['Manta Glide', 'Carapace']);
    expect(avancesDeOrigen(c, p5, 6).some((x) => x.elige)).toBe(false);
    // Al rehacer el nivel 5 se vuelve a elegir
    const vuelta = { ...p5, clases: p4.clases };
    expect(elegidas(aplicarNivel(vuelta, c, f, 5, { deRaza: ['Acid Spit'] }, () => `n${n++}`))).toEqual(['Manta Glide', 'Acid Spit']);
  });

  it('semielfo de un linaje: solo Skill Versatility da habilidades y solo dos dan conjuros', () => {
    const drow = raza('raza:half-elf-variant-drow-descent-scag');
    expect([razaConVariante(drow, ['Skill Versatility']).eligeHabilidades, razaConVariante(drow, ['Skill Versatility']).conjuros]).toEqual([2, undefined]);
    expect([razaConVariante(drow, ['Drow Magic']).eligeHabilidades, !!razaConVariante(drow, ['Drow Magic']).conjuros]).toEqual([undefined, true]);
    expect(razaConVariante(SIMIC, undefined)).toBe(SIMIC);
    const p = con(drow, 5).personajes[0], c = cat('2014');
    let n = 0;
    const alDia = (q: Personaje) => conjurosAlDia(q, c.razas, c.conjuros, () => `c${n++}`);
    const de = (q: Personaje) => q.habilidades!.filter((h) => h.origen === drow.id && h.conjuro).map((h) => h.nombre).sort();
    const antes = alDia(p);
    // Sin elegir (los de antes) se queda como estaba; con Skill Versatility, sin conjuros; de vuelta a Drow Magic, los tres
    expect(de(antes)).toEqual(['Dancing Lights', 'Darkness', 'Faerie Fire']);
    const versatil = alDia(conEleccionDeOrigen(antes, ['Skill Versatility']));
    expect(de(versatil)).toEqual([]);
    expect(de(alDia({ ...versatil, habilidades: versatil.habilidades!.map((h) => (h.id === 'raza' ? { ...h, opcionElegida: 'Drow Magic' } : h)) }))).toHaveLength(3);
  });
});

describe('el aumento de más de los personajes de antes', () => {
  const vieja = (id: string, cars: Record<string, number>, reparto: Record<string, number> = {}, mas: HabilidadPj['modificadores'] = []): Estado => {
    const e = con(raza(id), 5);
    const m = (o: Record<string, number>) => Object.entries(o).map(([c, valor]) => ({ objetivo: `car:${c}`, valor, hasta: 20 }));
    return { ...e, personajes: [{ ...e.personajes[0], habilidades: e.personajes[0].habilidades!.map((h) => (h.id === 'raza' ? { ...h, modificadores: [...m(cars), ...h.modificadores!.filter((x) => !x.objetivo.startsWith('car:')), ...m(reparto), ...mas] as HabilidadPj['modificadores'] } : h)) }] };
  };
  it('las catorce existen y ninguna hecha ahora sale', () => {
    expect(RAZAS_CON_AUMENTO_DE_MAS).toHaveLength(14);
    for (const id of RAZAS_CON_AUMENTO_DE_MAS) {
      const r = raza(id), reparto = r.eleccion ? { [r.eleccion.opciones[0]]: r.eleccion.puntos } : undefined;
      expect(aumentoDeMas({ habilidades: [rasgoDeEntrada(r, 'x', { reparto })] }, razas), id).toBeNull();
    }
  });
  it('Zariel: de +4 CAR, +1 INT y +1 FUE a +2 y +1; conserva lo demás', () => {
    const e = vieja('raza:zariel-tiefling', { int: 1, car: 4, fue: 1 }), p = e.personajes[0], x = aumentoDeMas(p, razas)!;
    expect(x.ahora).toEqual({ car: 2, fue: 1 });
    const q = corregirAumento(e, p, x);
    expect([hoja(e, p).car.car.total - hoja(e, q).car.car.total]).toEqual([2]);
    expect(x.h.modificadores!.some((m) => m.objetivo === 'resistencia')).toBe(true);
    expect(aumentoDeMas(q, razas)).toBeNull();
  });
  it('conserva lo repartido, quita las habilidades que no son suyas y respeta lo tocado a mano', () => {
    const alado = aumentoDeMas(vieja('raza:tiefling-variant-winged-scag', { int: 2, car: 2 }, { des: 2 }).personajes[0], razas)!;
    expect(alado.ahora).toEqual({ int: 1, des: 2 });
    const marca = vieja('raza:half-elf-variant-mark-of-storm-erlw', { car: 4, des: 1 }, { con: 1, sab: 1 }, [{ objetivo: 'compHab', texto: 'sigilo' }]).personajes[0];
    const m = aumentoDeMas(marca, razas)!;
    expect([m.ahora, m.h.modificadores!.some((x) => x.objetivo === 'compHab')]).toEqual([{ car: 2, des: 1 }, false]);
    expect(aumentoDeMas(vieja('raza:zariel-tiefling', { int: 1, car: 3, fue: 1 }).personajes[0], razas)).toBeNull();
  });
});

describe('lo que se cambia tras un descanso largo', () => {
  it('kalashtar de 2024: se corrige mientras no pase el tiempo, después no, y el descanso largo lo devuelve', () => {
    const r = razas.find((x) => /when(?:ever)? you finish a long rest, you can replace it with another skill/i.test(x.descripcion))!;
    let e = con(r, 5);
    const p = e.personajes[0], h = p.habilidades!.find((x) => esDelDescanso(x))!;
    const poner = (y: HabilidadPj) => { e = { ...e, personajes: [{ ...e.personajes[0], habilidades: e.personajes[0].habilidades!.map((z) => (z.id === y.id ? y : z)) }] }; };
    const suyo = () => e.personajes[0].habilidades!.find((x) => x.id === h.id)!;
    poner(apuntarCambio(e, elegirDeRaza(p, h, 'Sigilo'), false));
    expect(motivoTrasDescanso(e, suyo(), false)).toBeNull();
    e = avanzarReloj(e, 600);
    expect(motivoTrasDescanso(e, suyo(), false)).toMatch(/descanso largo/);
    expect(motivoTrasDescanso(e, suyo(), true)).toBeNull();
    const descansa = (tipo: 'corto' | 'largo') => aplicarDescanso(e, prepararDescanso(e, [p.id], tipo));
    expect(descansa('corto').personajes[0].habilidades!.find((x) => x.id === h.id)!.elegidaEn).toBeDefined();
    const tras = descansa('largo').personajes[0].habilidades!.find((x) => x.id === h.id)!;
    expect([tras.elegidaEn, tras.opcionElegida]).toEqual([undefined, 'Sigilo']);
  });
});

describe('Feather Fall y moverse sin provocar', () => {
  const pluma = (ed: string) => rasgoDeEntrada((hechizos as unknown as EntradaConjuro[]).find((x) => x.nombre === 'Feather Fall' && x.version === ed)!, 'pluma');
  for (const [ed, clase] of [['2014', 'clase:wizard'], ['2024', 'clase:wizard-2024']] as const) {
    it(`${ed}: al caer lo lanza, gasta su reacción y un espacio, y no se hace daño`, () => {
      const h = heroe(clase, 3), p = { ...h.personajes[0], pvActual: 20, habilidades: [...h.personajes[0].habilidades!, pluma(ed)] };
      const f = { id: 'f', escenaId: 's', actorId: p.id, x: 1, y: 1, altura: 40, creada: 1, actualizada: 1 };
      const e = { ...h, objetos: [], personajes: [p], escenas: [{ id: 's', nombre: 'S', creada: 1, actualizada: 1 }], mesa: { activa: 's' }, fichas: [f], encuentro: { activo: true, ronda: 1, turno: p.id, turnoDesde: 1, orden: [{ id: p.id, tipo: 'personaje', iniciativa: 9 }] } } as unknown as Estado;
      expect(opcionesCaida(e, f).map((x) => x.id)).toEqual(['caer', 'pluma']);
      const r = prepararCaida(e, f, 'pluma', () => 6);
      if (!r.ok) throw new Error(r.motivo);
      const t = aplicarCaida(e, r.plan), q = t.personajes[0];
      const quedan = (x: Personaje) => espaciosDe(x, [], ed).niveles.find((y) => y.nivel === 1)!;
      expect([q.pvActual, q.condiciones, economiaDe(t, q.id).reaccion]).toEqual([20, [], true]);
      expect(JSON.stringify(quedan(q))).not.toBe(JSON.stringify(quedan(p)));
      // Ya puesto (se lo lanzó un aliado): cae sin daño y se le acaba al llegar
      const puesto = { ...e, personajes: [{ ...p, efectos: [{ id: 'x', nombre: 'Feather Fall', modificadores: [], duracion: { tipo: 'tiempo', segundos: 60 } }] }] } as unknown as Estado;
      const s = prepararCaida(puesto, f, 'caer', () => 6);
      if (!s.ok) throw new Error(s.motivo);
      const u = aplicarCaida(puesto, s.plan).personajes[0];
      expect([u.pvActual, u.efectos]).toEqual([20, []]);
    });
  }

  it('Rabbit Hop: tantos pies como dice, y lo demás se teletransporta como siempre', () => {
    const r = razas.find((x) => /Rabbit Hop\./.test(x.descripcion))!, e = con(r, 5), p = e.personajes[0];
    const h = p.habilidades!.find((x) => /^Rabbit Hop$/.test(x.nombre))!;
    expect(recetaDe(e, p, h)!.opciones?.[0].mueve).toBe(15);
    expect(teletransporteDe('Rabbit Hop', h.descripcion, 15)).toEqual({ pies: 15, andando: true });
    expect(teletransporteDe('Misty Step', 'you teleport up to 30 feet to an unoccupied space')).toEqual({ pies: 30 });
  });
});
