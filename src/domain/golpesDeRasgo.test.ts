import { describe, expect, it } from 'vitest';
import { tiradaDano } from './ataques';
import { alternarExtra, extrasOfrecidos, marcasDeExtras } from './furtivo';
import { clases, heroe } from './heroePrueba';
import { hoja } from './hoja';
import { conMarcas } from './marcas';
import { recetaDe } from './rasgosAuto';
import { ATAQUE_TEMERARIO, FURIA } from './reglas';
import type { EfectoTemporal, Estado, Personaje } from './tipos';
import { aplicarEfecto } from './uso';

const yo = (e: Estado) => e.personajes[0];
const ef = (nombre: string): EfectoTemporal => ({ id: nombre, nombre, modificadores: [], duracion: { tipo: 'indefinida' } });
const con = (e: Estado, cambios: Partial<Personaje>): Estado => ({ ...e, personajes: [{ ...yo(e), ...cambios }, ...e.personajes.slice(1)] });
/** Lo que ofrece un golpe sin armas (o con el arma `i` de la hoja), por su dado y su tipo. */
const suma = (e: Estado, origen: RegExp, a = hoja(e, yo(e)).desarmado) => a.extras.filter((x) => origen.test(x.origen)).map((x) => `${x.dado}${x.tipo ? ` ${x.tipo}` : ''}`);
const arma = (e: Estado) => hoja(e, yo(e)).ataques.find((a) => a.ranura === 'cuerpoACuerpo')!;
/** En combate, le toca a él; el enemigo es otro personaje. */
const enCombate = (e: Estado, ronda = 1, turno = yo(e).id): Estado => ({ ...e, encuentro: { activo: true, ronda, turno, turnoDesde: 1, orden: e.personajes.slice(0, 2).map((p, i) => ({ id: p.id, iniciativa: 20 - i })) } as unknown as Estado['encuentro'] });
const rasgo = (nombre: string) => ({ id: nombre, nombre, tipo: 'clase' as const, mecanica: 'texto' as const });

describe('El daño que un rasgo suma a un golpe', () => {
  it('Divine Fury: en Furia, 1d6 más la mitad de su nivel de bárbaro, necrótico o radiante', () => {
    // «While you're raging, the first creature you hit on each of your turns with a weapon attack takes extra damage equal to 1d6 + half your barbarian level»
    for (const [clase, sub] of [['clase:barbarian', 'subclase:barbarian-zealot-xge'], ['clase:barbarian-2024', 'subclase:barbarian-zealot-2024']]) {
      const e = heroe(clase, 7, sub);
      expect(suma(e, /divine fury/i)).toEqual([]);
      expect(suma(con(e, { efectos: [ef(FURIA)] }), /divine fury/i)).toEqual(['1d6+3 radiante', '1d6+3 necrótico']);
    }
  });

  it('Frenzy de 2024: tantos d6 como el bono de Furia, con Ataque temerario; el de 2014 no suma daño', () => {
    const e = heroe('clase:barbarian-2024', 9, 'subclase:barbarian-berserker-2024');
    expect(suma(con(e, { efectos: [ef(FURIA)] }), /frenzy/i)).toEqual([]);
    expect(suma(con(e, { efectos: [ef(FURIA), ef(ATAQUE_TEMERARIO)] }), /frenzy/i)).toEqual(['3d6']);
    const viejo = heroe('clase:barbarian', 9, 'subclase:barbarian-berserker');
    expect(suma(con(viejo, { efectos: [ef(FURIA), ef(ATAQUE_TEMERARIO)] }), /frenzy/i)).toEqual([]);
  });

  it('Divine Strike de 2014: cada dominio que lo tiene, con su tipo, y 2d8 desde el nivel 14', () => {
    const clerigo = clases.find((c) => c.id === 'clase:cleric')!;
    const tienen = clerigo.subclases!.filter((s) => s.rasgos!.some((r) => r.nombre === 'Divine Strike'));
    expect(tienen.length).toBeGreaterThanOrEqual(9);
    for (const s of tienen) {
      const texto = s.rasgos!.find((r) => r.nombre === 'Divine Strike')!.descripcion!;
      const tipos = suma(heroe('clase:cleric', 8, s.id), /divine strike/i);
      const ingles: Record<string, string> = { necrotic: 'necrótico', fire: 'fuego', radiant: 'radiante', psychic: 'psíquico', thunder: 'trueno', poison: 'veneno' };
      const suyo = /extra 1d8 (\w+) damage to|extra 1d8 (radiant) damage\./.exec(texto);
      if (suyo) expect(tipos, s.id).toEqual([`1d8 ${ingles[suyo[1] ?? suyo[2]]}`]);
      else expect(tipos, s.id).toEqual(/nature/.test(s.id) ? ['1d8 frío', '1d8 fuego', '1d8 relámpago'] : ['1d8']);
    }
    expect(suma(heroe('clase:cleric', 14, 'subclase:cleric-life'), /divine strike/i)).toEqual(['2d8 radiante']);
  });

  it('Blessed Strikes: el de Tasha comparte turno con Divine Strike; el de 2024, solo con arma y si no eligió Potent Spellcasting', () => {
    const e = heroe('clase:cleric', 8, 'subclase:cleric-life');
    const grupos = hoja(e, yo(e)).desarmado.extras.filter((x) => /strike/i.test(x.origen)).map((x) => x.grupo);
    expect(new Set(grupos)).toEqual(new Set(['golpe-divino']));
    const n = heroe('clase:cleric-2024', 7);
    expect(suma(n, /blessed/i)).toEqual([]);
    expect(suma(n, /blessed/i, arma(n))).toEqual(['1d8 radiante', '1d8 necrótico']);
    expect(suma(heroe('clase:cleric-2024', 14), /blessed strikes$/i, arma(heroe('clase:cleric-2024', 14)))).toEqual(['2d8 radiante', '2d8 necrótico']);
    const potente = con(n, { habilidades: [...yo(n).habilidades!, rasgo('Golpes benditos: Potent Spellcasting')] });
    expect(suma(potente, /blessed/i, arma(potente))).toEqual([]);
  });

  it('Elemental Fury, Dreadful Strikes y Frigid Explorer: solo con armas, y crecen con el nivel', () => {
    const d = heroe('clase:druid-2024', 15);
    expect(suma(d, /elemental fury$/i, arma(d))).toEqual(['2d8 frío', '2d8 fuego', '2d8 relámpago', '2d8 trueno']);
    for (const [clase, sub] of [['clase:ranger', 'subclase:ranger-fey-wanderer-tce'], ['clase:ranger-2024', 'subclase:ranger-fey-wanderer-2024']]) {
      const e = heroe(clase, 3, sub);
      expect(suma(e, /dreadful/i)).toEqual([]);
      expect(suma(e, /dreadful/i, arma(e))).toEqual(['1d4 psíquico']);
    }
    const w = heroe('clase:ranger-2024', 11, 'subclase:ranger-winter-walker-2024-frhof');
    expect(suma(w, /frigid/i, arma(w))).toEqual(['1d6 frío']);
  });

  it("Genie's Wrath: su bonificador por competencia, del tipo de su genio", () => {
    const e = heroe('clase:warlock', 5, 'subclase:warlock-genie-tce');
    expect(suma(e, /genie/i)).toHaveLength(4);
    expect(suma(con(e, { habilidades: [...yo(e).habilidades!, rasgo('Tipo de genio: Efreeti')] }), /genie/i)).toEqual(['3 fuego']);
  });

  it('Monje: Empowered Arms con los brazos astrales y Empowered Strikes con la Sintonía elemental', () => {
    const a = heroe('clase:monk', 11, 'subclase:monk-astral-self-tce');
    expect(suma(a, /astral self/i)).toEqual([]);
    expect(suma(a, /astral self/i, hoja(a, yo(a)).naturales.find((x) => x.objeto.nombre === 'Brazos astrales'))).toEqual(['1d8']);
    const m = heroe('clase:monk-2024', 17, 'subclase:monk-elements-2024');
    expect(suma(con(m, { efectos: [ef('Sintonía elemental')] }), /epitome/i)).toEqual(['1d12']);
  });

  it('Lifedrinker de 2014: CAR necrótico siempre, con el arma del pacto', () => {
    const e = con(heroe('clase:warlock', 12), { car: 18 });
    const suyo = con(e, { habilidades: [...yo(e).habilidades!, rasgo('Lifedrinker')] });
    expect(suma(suyo, /lifedrinker/i, arma(suyo))).toEqual([]);
    const pacto = con(suyo, { efectos: [{ ...ef('Arma del pacto'), modificadores: [{ objetivo: 'armaPacto' }] }] });
    expect(suma(pacto, /lifedrinker/i, arma(pacto))).toEqual(['4 necrótico']);
  });
});

describe('Cuándo se ofrece', () => {
  const golpe = (e: Estado) => ({ atacanteId: yo(e).id, objetivoId: e.personajes[1].id });
  const ofrece = (e: Estado, a = hoja(e, yo(e)).desarmado) => extrasOfrecidos(e, a, golpe(e));

  it('Una vez por turno: al sumarlo en combate deja su marca y no se vuelve a ofrecer', () => {
    const e = enCombate(heroe('clase:cleric', 8, 'subclase:cleric-life'));
    const suyos = ofrece(e).filter((x) => x.grupo === 'golpe-divino');
    expect(suyos.length).toBeGreaterThan(0);
    const marcas = marcasDeExtras(e, yo(e).id, hoja(e, yo(e)).desarmado, [suyos[0].i]);
    expect(marcas).toHaveLength(1);
    const r = aplicarEfecto(e, [yo(e).id], { ...marcas[0], id: 'm' });
    expect(ofrece(r).filter((x) => x.grupo === 'golpe-divino')).toEqual([]);
    // Fuera de combate no hay turnos que contar
    expect(marcasDeExtras({ ...e, encuentro: undefined }, yo(e).id, hoja(e, yo(e)).desarmado, [suyos[0].i])).toEqual([]);
  });

  it('«Once on each of your turns»: fuera de su turno (un ataque de oportunidad) no sale', () => {
    const e = heroe('clase:cleric', 8, 'subclase:cleric-life');
    expect(ofrece(enCombate(e)).some((x) => /divine strike/i.test(x.origen))).toBe(true);
    expect(ofrece(enCombate(e, 1, e.personajes[1].id)).some((x) => /divine strike/i.test(x.origen))).toBe(false);
  });

  it('De un tipo a elegir solo se suma uno', () => {
    const e = con(heroe('clase:barbarian-2024', 3, 'subclase:barbarian-zealot-2024'), { efectos: [ef(FURIA)] });
    const l = ofrece(e).filter((x) => /divine fury/i.test(x.origen));
    const uno = alternarExtra([], l, l[0].i), otro = alternarExtra(uno, l, l[1].i);
    expect(uno).toEqual([l[0].i]);
    expect(otro).toEqual([l[1].i]);
    expect(alternarExtra(otro, l, l[1].i)).toEqual([]);
  });

  it('Circle of Mortality (2024) pide que le falten PV, y Dread Ambusher (2014) y Assassinate (2024) la primera ronda', () => {
    const poner = (e: Estado, pv: number): Estado => ({ ...e, personajes: e.personajes.map((p, i) => (i === 1 ? { ...p, pvActual: pv, pvMax: 20 } : p)) });
    const g = heroe('clase:cleric-2024', 3, 'subclase:cleric-grave-2024-rhw'), sale = (e: Estado) => ofrece(e).filter((x) => /mortality/i.test(x.origen)).map((x) => x.texto);
    const lleno = (e: Estado) => hoja(e, e.personajes[1]).pvMax.total;
    expect(sale(poner(g, 5))).toEqual(['1d4 necrótico']);
    expect(sale(poner(g, lleno(poner(g, 5))))).toEqual([]);
    const r = heroe('clase:ranger', 3, 'subclase:ranger-gloom-stalker-xge');
    expect(ofrece(enCombate(r, 1), arma(r)).some((x) => /ambusher/i.test(x.origen))).toBe(true);
    expect(ofrece(enCombate(r, 2), arma(r)).some((x) => /ambusher/i.test(x.origen))).toBe(false);
  });

  it("Las marcas que se eligen (Favored Foe, Slayer's Prey, Planar Warrior) salen en la tarjeta del golpe", () => {
    // Antes no se ofrecían: la tarjeta miraba el arma sin las marcas del objetivo
    for (const [sub, nombre, texto] of [['subclase:ranger-monster-slayer-xge', "Slayer's Prey", '1d6'], ['subclase:ranger-horizon-walker-xge', 'Planar Warrior', '1d8 fuerza'], ['subclase:ranger-hunter', 'Favored Foe', '1d4']]) {
      const e = heroe('clase:ranger', 3, sub), p = yo(e);
      const h = p.habilidades!.find((x) => x.nombre === nombre) ?? { ...rasgo(nombre), compendioId: 'clase:ranger:favored-foe' };
      const plantilla = recetaDe(e, p, h)!.opciones![0].efecto!;
      const marcado: Estado = { ...e, personajes: e.personajes.map((q, i) => (i === 1 ? { ...q, efectos: [{ ...plantilla, id: 'm' }] } : q)) };
      const a = arma(marcado), salen = extrasOfrecidos(marcado, a, golpe(marcado)).filter((x) => x.origen === plantilla.nombre);
      expect(salen.map((x) => x.texto), nombre).toEqual([texto]);
      const sin = tiradaDano(a)!, mas = tiradaDano(conMarcas(marcado, p.id, a, golpe(marcado).objetivoId), { condicionales: [salen[0].i] })!;
      expect(mas.seleccion).not.toEqual(sin.seleccion);
    }
  });
});

describe('Los que se usan después de golpear', () => {
  const opciones = (e: Estado, re: RegExp) => recetaDe(e, yo(e), yo(e).habilidades!.find((h) => re.test(h.nombre))!)!.opciones!;

  it('Brutal Strike: pide Ataque temerario, 1d10 (2d10 desde el 17) y cuatro efectos desde el 13', () => {
    const e = heroe('clase:barbarian-2024', 9), t = (n: number) => con(heroe('clase:barbarian-2024', n), { efectos: [ef(ATAQUE_TEMERARIO)] });
    expect(opciones(e, /^brutal strike$/i).every((o) => o.bloqueo)).toBe(true);
    expect(opciones(t(9), /^brutal strike$/i).map((o) => [o.id, o.dados, !!o.bloqueo])).toEqual([['empujar', '1d10', false], ['desjarretar', '1d10', false]]);
    expect(opciones(t(17), /^brutal strike$/i).map((o) => [o.id, o.dados])).toEqual([['empujar', '2d10'], ['desjarretar', '2d10'], ['aturullar', '2d10'], ['hender', '2d10']]);
  });

  it('Arcane Jolt, Gathered Swarm y Elemental Cleaver crecen con el rasgo que los mejora', () => {
    for (const [c, s] of [['clase:artificer', 'subclase:artificer-battle-smith-tce'], ['clase:artificer-2024', 'subclase:artificer-battle-smith-2024-efa']]) {
      expect(opciones(heroe(c, 9, s), /^arcane jolt$/i).map((o) => o.dados)).toEqual(['2d6', '2d6']);
      expect(opciones(heroe(c, 15, s), /^arcane jolt$/i).map((o) => o.dados)).toEqual(['4d6', '4d6']);
    }
    const enjambre = (n: number) => opciones(heroe('clase:ranger', n, 'subclase:ranger-swarmkeeper-tce'), /^gathered swarm$/i).map((o) => [o.id, o.dados, o.condicion]);
    expect(enjambre(3)).toEqual([['picar', '1d6', undefined], ['arrastrar', undefined, undefined], ['moverte', undefined, undefined]]);
    expect(enjambre(11)).toEqual([['picar', '1d8', undefined], ['arrastrar', undefined, 'Derribado'], ['moverte', undefined, undefined]]);
    const g = (n: number) => con(heroe('clase:barbarian', n, 'subclase:barbarian-giant-bgg'), { efectos: [ef(FURIA)] });
    expect(opciones(g(6), /^elemental cleaver$/i)[2].efecto!.modificadores[0]).toEqual({ objetivo: 'danoExtra', texto: '1d6 fuego' });
    expect(opciones(g(14), /^elemental cleaver$/i)[2].efecto!.modificadores[0].texto).toBe('2d6 fuego');
  });

  it('Arms of the Astral Self: invocarlos deja su estado, y el daño a quien esté cerca va aparte', () => {
    const [invocar, sacudir] = opciones(heroe('clase:monk', 3, 'subclase:monk-astral-self-tce'), /^arms of the astral self$/i);
    expect([invocar.efecto!.nombre, invocar.dados, invocar.salvacion]).toEqual(['Brazos astrales', undefined, undefined]);
    expect([sacudir.dados, sacudir.salvacion!.car, sacudir.varias, sacudir.coste]).toEqual(['2d4', 'des', true, 0]);
  });
});

describe('Otros rasgos de la Furia', () => {
  it("Giant's Havoc: +5 pies de alcance en Furia, +10 con Demiurgic Colossus", () => {
    const e = heroe('clase:barbarian', 3, 'subclase:barbarian-giant-bgg'), g = heroe('clase:barbarian', 14, 'subclase:barbarian-giant-bgg');
    const pies = (x: Estado) => hoja(x, yo(x)).desarmado.alcance;
    expect(pies(e)).toBe('5 pies');
    expect(pies(con(e, { efectos: [ef(FURIA)] }))).toBe('10 pies');
    expect(pies(con(g, { efectos: [ef(FURIA)] }))).toBe('15 pies');
  });

  it('Mindless Rage: en Furia no puede quedar hechizado ni asustado, en las dos ediciones', () => {
    for (const [clase, sub] of [['clase:barbarian', 'subclase:barbarian-berserker'], ['clase:barbarian-2024', 'subclase:barbarian-berserker-2024']]) {
      const e = heroe(clase, 6, sub), inmune = (x: Estado) => hoja(x, yo(x)).mods.filter((m) => m.objetivo === 'inmuneCondicion').map((m) => m.texto);
      expect(inmune(e)).toEqual([]);
      expect(inmune(con(e, { efectos: [ef(FURIA)] }))).toEqual(['hechizado', 'asustado']);
    }
  });

  it('Vitality Surge y Reckless Abandon dan PV temporales; Chemical Mastery, sus resistencias', () => {
    const de = (e: Estado, re: RegExp) => { const r = recetaDe(e, yo(e), yo(e).habilidades!.find((h) => re.test(h.nombre))!)!; return r.temporales; };
    expect(de(heroe('clase:barbarian-2024', 5, 'subclase:barbarian-world-tree-2024'), /^rage$/i)).toBe(5);
    expect(de(heroe('clase:barbarian-2024', 5), /^rage$/i)).toBeUndefined();
    const b = heroe('clase:barbarian', 6, 'subclase:barbarian-battlerager-scag');
    expect(de(b, /^reckless attack$/i)).toBeUndefined();
    expect(de(con(b, { efectos: [ef(FURIA)] }), /^reckless attack$/i)).toBe(2);
    for (const [c, s] of [['clase:artificer', 'subclase:artificer-alchemist-tce'], ['clase:artificer-2024', 'subclase:artificer-alchemist-2024-efa']]) {
      const e = heroe(c, 15, s);
      expect(hoja(e, yo(e)).mods.filter((m) => m.objetivo === 'resistencia').map((m) => m.texto)).toEqual(expect.arrayContaining(['ácido', 'veneno']));
    }
  });
});
