import { describe, expect, it } from 'vitest';
import razas from '../data/compendio/razas.json';
import listaDotes from '../data/compendio/dotes.json';
import listaOpciones from '../data/compendio/opciones.json';
import { estadoInicial } from '../data/semilla';
import { rasgoDeEntrada } from './compendio';
import { hoja } from './hoja';
import { ajustarUsosPorNivel, prepararRasgo, aplicarRasgo, recetaDe } from './rasgosAuto';
import type { EntradaDote, EntradaOpcion, EntradaRaza } from './compendio';
import type { Estado, HabilidadPj, Personaje } from './tipos';
import { modsCaDeTexto, separarUsosRaza, usosDeRaza } from './usosRaza';

const LISTA = razas as unknown as EntradaRaza[];
const raza = (id: string) => LISTA.find((x) => x.id === id)!;
const base = estadoInicial();
const otro = base.personajes[0];

/** Un monje de nivel `nivel` (DES 14, SAB 14) de esa raza, sin nada equipado. */
function conRaza(id: string, nivel = 2, extra: HabilidadPj[] = []): Estado {
  // Sin las elecciones del creador (habilidades, tamaño…): aquí solo cuenta el texto
  const r = rasgoDeEntrada({ ...raza(id), eligeHabilidades: undefined, eleccion: undefined, eligeResistencia: undefined }, 'raza');
  const p: Personaje = {
    ...otro, clases: [{ clase: 'Monje', nivel }], efectos: [], caSinArmadura: undefined, caExtra: 0,
    fue: 10, des: 14, con: 14, int: 11, sab: 14, car: 12, habilidades: [r, ...extra],
  };
  return { ...base, objetos: base.objetos.filter((o) => !(o.propietario.tipo === 'personaje' && o.propietario.id === otro.id)), personajes: base.personajes.map((x) => (x.id === otro.id ? p : x)) };
}
const pj = (e: Estado) => e.personajes.find((p) => p.id === otro.id)!;
const ca = (e: Estado) => hoja(e, pj(e)).ca.total;

describe('Armadura natural de la raza (bug de Discord: el Tortle salía con CA 14)', () => {
  it('Tortle: CA base 17 sin DES, mejor que la Defensa sin armadura del monje (14)', () => {
    expect(ca(conRaza('raza:tortle-mpmm'))).toBe(17);
  });

  it('Lizardfolk, Autognome y Thri-kreen: 13 + DES; Loxodon: 12 + CON', () => {
    expect(modsCaDeTexto(raza('raza:lizardfolk-mpmm').descripcion)).toEqual([{ objetivo: 'caBase', valor: 13, sumaCar: 'des' }]);
    expect(modsCaDeTexto(raza('raza:autognome-aag').descripcion)).toEqual([{ objetivo: 'caBase', valor: 13, sumaCar: 'des' }]);
    expect(modsCaDeTexto(raza('raza:thri-kreen-aag').descripcion)).toEqual([{ objetivo: 'caBase', valor: 13, sumaCar: 'des' }]);
    expect(modsCaDeTexto(raza('raza:loxodon-ggr').descripcion)).toEqual([{ objetivo: 'caBase', valor: 12, sumaCar: 'con' }]);
  });

  it('Warforged (2014 y 2024): +1 a la CA siempre; los +N «mientras…» (Shell Defense, Beasthide) no cuentan', () => {
    expect(modsCaDeTexto(raza('raza:warforged-erlw').descripcion)).toEqual([{ objetivo: 'ca', valor: 1 }]);
    expect(modsCaDeTexto(raza('raza:warforged-2024-efa').descripcion)).toEqual([{ objetivo: 'ca', valor: 1 }]);
    expect(modsCaDeTexto(raza('raza:shifter-beasthide-mpmm').descripcion)).toEqual([]);
    expect(ca(conRaza('raza:warforged-erlw'))).toBe(ca(conRaza('raza:human')) + 1);
  });

  it('solo estas razas cambian la CA desde su texto (ninguna otra se cuela)', () => {
    expect(LISTA.filter((x) => modsCaDeTexto(x.descripcion).length).map((x) => x.id).sort()).toEqual([
      'raza:autognome-aag', 'raza:lizardfolk-mpmm', 'raza:loxodon-ggr', 'raza:thri-kreen-aag', 'raza:tortle-mpmm', 'raza:warforged-2024-efa', 'raza:warforged-erlw',
    ].sort());
  });
});

describe('Defensa del caparazón', () => {
  it('con su nombre en inglés o en español, pone +4 a la CA hasta quitar el efecto', () => {
    for (const nombre of ['Shell Defense', 'Defensa del caparazón']) {
      const e = conRaza('raza:tortle-mpmm', 2, [{ id: 'cap', nombre, tipo: 'raza', coste: 'Acción' }]);
      expect(recetaDe(e, pj(e), pj(e).habilidades![1])?.id).toBe('caparazon');
      const r = prepararRasgo(e, { personajeId: otro.id, habilidadId: 'cap' });
      if (!r.ok) throw new Error(r.motivo);
      expect(ca(aplicarRasgo(e, r.plan))).toBe(21);
    }
  });
});

describe('Rasgos raciales de usos limitados (bug de Discord: el Shifter no decía cuántas veces)', () => {
  it('Shifter de 2014 y 2024: Shifting, tantas veces como el bonificador de competencia, acción adicional', () => {
    for (const id of ['raza:shifter-wildhunt-mpmm', 'raza:shifter-beasthide-mpmm', 'raza:shifter-wildhunt-2024-efa']) {
      expect(usosDeRaza(raza(id).descripcion)).toMatchObject([{ porCompetencia: true, recarga: 'Descanso largo', coste: 'Acción adicional' }]);
    }
  });

  it('el orco de MPMM tiene dos contadores: Adrenaline Rush (competencia) y Relentless Endurance (1 por descanso largo)', () => {
    expect(usosDeRaza(raza('raza:orc-mpmm').descripcion).map((u) => [u.nombre, u.porCompetencia, u.recarga])).toEqual([
      ['Adrenaline Rush', true, 'Descanso largo'], ['Relentless Endurance', false, 'Descanso largo'],
    ]);
  });

  it('cada raza que habla de usos (por competencia o una vez por descanso) sale con al menos un contador', () => {
    // Los párrafos de conjuros no cuentan: sus usos los lleva cada conjuro (conjurosOtorgados.ts)
    const conUsos = LISTA.filter((x) => x.descripcion.split(/\n\n/).some((p: string) => !/\bcast\b/i.test(p) && /number of times equal to your proficiency bonus|until you (finish|complete) a (short or long|long|short) rest/i.test(p)));
    const sin = conUsos.filter((x) => !usosDeRaza(x.descripcion).length).map((x) => x.id);
    expect(sin).toEqual([]);
    expect(conUsos.length).toBeGreaterThan(55);
  });

  it('al crear, se separan en rasgos con su contador y la explicación; los de competencia suben con el nivel', () => {
    const e = ajustarUsosPorNivel(conRaza('raza:shifter-wildhunt-mpmm'), otro.id);
    const shifting = pj(e).habilidades!.find((h) => h.nombre === 'Shifting (Wildhunt)')!;
    expect(shifting).toMatchObject({ usosMax: 2, usos: 2, recarga: 'Descanso largo', coste: 'Acción adicional', tipo: 'raza' });
    expect(shifting.descripcion).toContain('tu bonificador de competencia (+2)');
    // El rasgo de la raza ya no cuenta usos
    expect(pj(e).habilidades!.find((h) => h.id === 'raza')!.usosMax).toBeUndefined();
    // Nivel 5: competencia +3
    const e5 = ajustarUsosPorNivel({ ...e, personajes: e.personajes.map((p) => (p.id === otro.id ? { ...p, clases: [{ clase: 'Monje', nivel: 5 }] } : p)) }, otro.id);
    expect(pj(e5).habilidades!.find((h) => h.id === shifting.id)).toMatchObject({ usosMax: 3, usos: 3 });
  });

  it('el aliento del dracónido se lleva sus dados al rasgo separado (1 por descanso corto en 2014)', () => {
    const p = separarUsosRaza(pj(conRaza('raza:black-dragonborn')));
    const aliento = p.habilidades!.find((h) => h.nombre === 'Breath Weapon')!;
    expect(aliento).toMatchObject({ usosMax: 1, recarga: 'Descanso corto', tiradas: [{ tipo: 'dano', formula: '2d6' }] });
    expect(p.habilidades!.find((h) => h.id === 'raza')!.tiradas).toBeUndefined();
  });

  it('separar dos veces no duplica nada', () => {
    const p = separarUsosRaza(pj(conRaza('raza:orc-mpmm')));
    expect(separarUsosRaza(p)).toBe(p);
    expect(p.habilidades!.length).toBe(3);
  });
});

describe('Dados de raza que suben con el nivel (aliento del dracónido, Manos sanadoras del aasimar)', () => {
  const formula = (e: Estado, re: RegExp) => pj(e).habilidades!.find((h) => re.test(h.nombre) && h.tiradas?.length)?.tiradas![0].formula;
  const subir = (id: string, nivel: number) => { const e = conRaza(id, nivel); return ajustarUsosPorNivel(e, otro.id); };

  it('dracónido 2014: 2d6, 3d6 a nivel 6, 4d6 a 11 y 5d6 a 16', () => {
    expect(formula(subir('raza:red-dragonborn', 1), /Breath/)).toBe('2d6');
    expect(formula(subir('raza:red-dragonborn', 6), /Breath/)).toBe('3d6');
    expect(formula(subir('raza:red-dragonborn', 11), /Breath/)).toBe('4d6');
    expect(formula(subir('raza:red-dragonborn', 16), /Breath/)).toBe('5d6');
  });

  it('dracónido 2024 y de Fizban: 1d10, 2d10 a nivel 5, 3d10 a 11 y 4d10 a 17', () => {
    for (const id of ['raza:dragonborn-red-2024', 'raza:dragonborn-chromatic-red-ftd', 'raza:dragonborn-gem-topaz-ftd']) {
      expect(formula(subir(id, 4), /Breath/)).toBe('1d10');
      expect(formula(subir(id, 5), /Breath/)).toBe('2d10');
      expect(formula(subir(id, 17), /Breath/)).toBe('4d10');
    }
  });

  it('todos los dracónidos con aliento suben (ninguno se queda en su dado de nivel 1)', () => {
    const conAliento = LISTA.filter((x) => /dragonborn/.test(x.id) && x.tiradas?.length);
    expect(conAliento.length).toBeGreaterThanOrEqual(30);
    for (const x of conAliento) expect(formula(subir(x.id, 17), /Breath/), x.id).not.toBe(x.tiradas![0].formula);
  });

  it('aasimar 2024: tantos d4 como la competencia (2d4 a nivel 1, 4d4 a nivel 9)', () => {
    expect(formula(subir('raza:aasimar-2024', 1), /Healing Hands/)).toBe('2d4');
    expect(formula(subir('raza:aasimar-2024', 9), /Healing Hands/)).toBe('4d4');
  });

  it('aasimar de MPMM (las tres): las Manos sanadoras pasan a curar con sus dados', () => {
    for (const id of ['raza:aasimar-radiant-soul-mpmm', 'raza:aasimar-necrotic-shroud-mpmm', 'raza:aasimar-radiant-consumption-mpmm']) {
      const h = pj(subir(id, 5)).habilidades!.find((x) => /Healing Hands/.test(x.nombre))!;
      expect(h.tiradas, id).toEqual([{ tipo: 'curacion', formula: '3d4' }]);
      expect(h.usosMax).toBe(1);
    }
  });
});

describe('usos por competencia de dotes y opciones de clase', () => {
  const dotes = listaDotes as unknown as EntradaDote[];
  const opciones = listaOpciones as unknown as EntradaOpcion[];
  const dote = (nombre: string, version = '2024') => dotes.find((x) => x.nombre === nombre && x.version === version)!;
  const conRasgo = (h: HabilidadPj, nivel: number): Estado => {
    const p: Personaje = { ...otro, clases: [{ clase: 'Guerrero', nivel }], habilidades: [h] };
    return { ...base, personajes: base.personajes.map((x) => (x.id === otro.id ? p : x)) };
  };
  const tras = (e: Estado) => ajustarUsosPorNivel(e, otro.id).personajes.find((x) => x.id === otro.id)!.habilidades![0];

  it('Sharp Eye: tantos usos como la competencia, que suben con el nivel; vuelven con un descanso largo', () => {
    const h = rasgoDeEntrada(dote('Sharp Eye'), 'se');
    expect(h.usosMax).toBeUndefined();
    const n1 = tras(conRasgo(h, 1));
    expect(n1).toMatchObject({ usosMax: 2, usos: 2, recarga: 'Descanso largo', usosPb: true });
    expect(tras(conRasgo({ ...n1, usos: 1 }, 5))).toMatchObject({ usosMax: 3, usos: 2 });
  });

  it('Tireless Reveler vuelve con un descanso corto; el Pact of the Talisman también cuenta', () => {
    expect(tras(conRasgo(rasgoDeEntrada(dote('Tireless Reveler'), 'tr'), 9))).toMatchObject({ usosMax: 4, recarga: 'Descanso corto' });
    const talisman = opciones.find((x) => x.nombre === 'Pact of the Talisman')!;
    expect(tras(conRasgo(rasgoDeEntrada(talisman, 'pt'), 1))).toMatchObject({ usosMax: 2, recarga: 'Descanso largo' });
  });

  it('no toca los usos de lanzar un conjuro; en una dote manda lo que dice su regla (efectosDotes.ts)', () => {
    const cromatico = dotes.find((x) => x.nombre === 'Gift of the Chromatic Dragon')!;
    expect(tras(conRasgo(rasgoDeEntrada(cromatico, 'gc'), 5))).toMatchObject({ usosMax: 3 });
    expect(tras(conRasgo({ id: 'x', nombre: 'X', tipo: 'dote', descripcion: 'You can cast Misty Step a number of times equal to your Proficiency Bonus.' }, 5)).usosMax).toBeUndefined();
    expect(tras(conRasgo({ id: 'x', nombre: 'X', tipo: 'raza', descripcion: 'You can use this a number of times equal to your proficiency bonus.' }, 5)).usosMax).toBeUndefined();
  });
});

describe('Enano de 2014 con armadura pesada', () => {
  // [PHB 2014] Dwarf, Speed: «Your speed is not reduced by wearing heavy armor.»
  const placas = { id: 'placas', nombre: 'Plate Armor', tipo: 'armadura', cantidad: 1, armadura: { tipo: 'pesada', caBase: 18, fueMin: 15, sigiloDesventaja: true }, equipadoEn: { ranura: 'armadura', indice: 0 }, propietario: { tipo: 'personaje', id: otro.id } };
  const conPlacas = (e: Estado) => ({ ...e, objetos: [...e.objetos, placas] } as unknown as Estado);
  it('no pierde los 10 pies aunque le falte Fuerza (colina, montaña y Marca de Protección)', () => {
    for (const id of ['raza:gold-dwarf', 'raza:shield-dwarf', 'raza:dwarf-mark-of-warding-erlw']) {
      const e = conPlacas(conRaza(id)), h = hoja(e, pj(e));
      const humano = conPlacas(conRaza('raza:human'));
      expect(h.velocidad.caminar.total - hoja(humano, pj(humano)).velocidad.caminar.total, id).toBe(10);
      expect(h.avisos.some((a) => /−10 pies/.test(a)), id).toBe(false);
    }
  });
  it('los demás (y el enano de 2024, que no tiene ese rasgo) sí lo pierden', () => {
    for (const id of ['raza:human', 'raza:dwarf-2024']) {
      const e = conPlacas(conRaza(id)), h = hoja(e, pj(e));
      expect(h.avisos.some((a) => /−10 pies/.test(a)), id).toBe(true);
    }
  });
});
