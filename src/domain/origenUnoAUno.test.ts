// Las razas, dotes y opciones que solo se gastaban (punto 3 de la hoja de ruta), una a una, con el texto de cada edición.

import { describe, expect, it } from 'vitest';
import dotes from '../data/compendio/dotes.json';
import opciones from '../data/compendio/opciones.json';
import razas from '../data/compendio/razas.json';
import { accion, aplicarAccion } from './acciones';
import { adicionalDe } from './accionesComunes';
import { contraObjetivo, caCuerpoACuerpo } from './apuntar';
import { ajustarTirada } from './ajustesTirada';
import { atajosPara, gastarAtajo } from './atajosTirada';
import { cambiarAutomatismo } from './automatismos';
import { recibirDano } from './automatizacion';
import { crearTirada, total } from './dados';
import { aplicarDescanso, prepararDescanso } from './descanso';
import { economiaDe, gastarPorHabilidad, gastarAtaque } from './economia';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { efectoHeroica, heroicaDe } from './inspiracionHeroica';
import { aplicarMejora, mejorasAtaque } from './mejorasAtaque';
import { ajustarUsosPorNivel, aplicarRasgo, prepararRasgo, recetaDe } from './rasgosAuto';
import type { EntradaRegistro, Estado, HabilidadPj, Instancia, Objeto, Personaje } from './tipos';
import { alCambiarTurno } from './turnos';
import { aplicarEfecto } from './uso';

type Ed = '2014' | '2024';
interface Entrada { id: string; nombre: string; version: Ed; descripcion: string; tiradas?: HabilidadPj['tiradas'] }
const FUENTE = { raza: razas, dote: dotes, clase: opciones } as unknown as Record<'raza' | 'dote' | 'clase', Entrada[]>;
const yo = (e: Estado) => e.personajes[0];
const otro = (e: Estado) => e.personajes[1];
const con = (e: Estado, c: Partial<Personaje>): Estado => ({ ...e, personajes: e.personajes.map((p, i) => (i ? p : { ...p, ...c })) });
const dar = (e: Estado, tipo: 'raza' | 'dote' | 'clase', ed: Ed, nombre: string): Estado => {
  const x = FUENTE[tipo].find((y) => y.nombre === nombre && y.version === ed);
  if (!x) throw new Error(`No está ${nombre} (${ed})`);
  const h: HabilidadPj = { id: 'nuevo', nombre: x.nombre, tipo, descripcion: x.descripcion, compendioId: x.id, ...(x.tiradas ? { tiradas: x.tiradas, mecanica: 'tirada' } : {}) };
  return ajustarUsosPorNivel(con(e, { ...(tipo === 'raza' ? { raza: x.nombre } : {}), habilidades: [...(yo(e).habilidades ?? []), h] }), yo(e).id);
};
const guerrero = (ed: Ed, nivel = 5, clase = 'fighter') => heroe(`clase:${clase}${ed === '2024' ? '-2024' : ''}`, nivel);
const conLobo = (e0: Estado): Estado => {
  const e = cambiarAutomatismo(e0, 'cadaUnoSuSalvacion', false);
  return {
    ...e,
    bestiario: [{ id: 'c1', nombre: 'Lobo', tipo: 'Bestia', fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10, ca: 12, pv: 60, habilidades: [] }] as unknown as Estado['bestiario'],
    instancias: [{ id: 'i1', criaturaId: 'c1', nombre: 'Lobo', pvActual: 60, pvMax: 60, condiciones: [], ca: 12 }] as unknown as Instancia[],
  };
};
const enCombate = (e: Estado): Estado => {
  const c = conLobo(e);
  return { ...c, encuentro: { activo: true, ronda: 1, turno: yo(c).id, turnoDesde: 1, orden: [{ id: yo(c).id, iniciativa: 20 }, { id: 'i1', iniciativa: 1 }] } as unknown as Estado['encuentro'] };
};
const suyo = (e: Estado, nombre: string) => yo(e).habilidades!.find((x) => x.nombre === nombre)!;
const preparar = (e: Estado, nombre: string, extra = {}, dado = 3) => prepararRasgo(e, { personajeId: yo(e).id, habilidadId: suyo(e, nombre).id, ...extra }, {}, () => dado);
const usar = (e: Estado, nombre: string, extra = {}, dado = 3): Estado => {
  const r = preparar(e, nombre, extra, dado);
  if (!r.ok) throw new Error(`${nombre}: ${r.motivo}`);
  return aplicarRasgo(e, r.plan);
};
const tirada = (p: Personaje, valores: number[], modo?: 'ventaja' | 'desventaja', motivo = 'Prueba') => {
  let i = 0;
  return crearTirada({ quien: p.id, nombre: p.nombre, estilo: {} as never, seleccion: { d20: modo ? 2 : 1 }, modificador: 0, motivo, ...(modo ? { modo } : {}) }, () => valores[i++ % valores.length]);
};
const inspirado = (e: Estado) => aplicarEfecto(e, [yo(e).id], { ...efectoHeroica(), id: 'ih' });

describe('Inspiración heroica', () => {
  it('2024: «you can expend it to reroll any die… you must use the new roll»; se gasta', () => {
    const e = inspirado(guerrero('2024')), t = tirada(yo(e), [15]);
    const a = atajosPara(e, yo(e).id, { t, de: yo(e).id }).find((x) => x.id === 'heroica')!;
    expect(total(ajustarTirada(t, a.ajuste(4)))).toBe(4);
    expect(heroicaDe(yo(gastarAtajo(e, a.uso)))).toBeUndefined();
    // Con ventaja se repite el dado bajo
    const v = tirada(yo(e), [15, 3], 'ventaja');
    expect(total(ajustarTirada(v, atajosPara(e, yo(e).id, { t: v, de: yo(e).id }).find((x) => x.id === 'heroica')!.ajuste(9)))).toBe(15);
  });
  it('2014: da ventaja, quita la desventaja, y no sale si ya la tenía', () => {
    const e = inspirado(guerrero('2014')), t = tirada(yo(e), [6]);
    const con2014 = (x: typeof t) => atajosPara(e, yo(e).id, { t: x, de: yo(e).id }).find((y) => y.id === 'heroica');
    expect(total(ajustarTirada(t, con2014(t)!.ajuste(4)))).toBe(6);
    expect(total(ajustarTirada(t, con2014(t)!.ajuste(18)))).toBe(18);
    expect(con2014(tirada(yo(e), [6, 7], 'ventaja'))).toBeUndefined();
  });
  it('no sale en la tirada de otro', () => {
    const e = inspirado(guerrero('2024'));
    expect(atajosPara(e, yo(e).id, { t: tirada(otro(e), [3]), de: otro(e).id }).some((x) => x.id === 'heroica')).toBe(false);
  });
  it('un ataque que falla, también con un 1 natural, se repite con ella', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e0 = inspirado(guerrero(ed)), t = tirada(yo(e0), [1], undefined, 'Espada · ataque');
      const e = { ...e0, registro: [{ id: 'r1', tipo: 'tirada', fecha: '', quien: yo(e0).id, tirada: t } as unknown as EntradaRegistro] };
      expect(mejorasAtaque(e, yo(e).id).some((m) => m.id === 'heroica')).toBe(true);
      const r = aplicarMejora(e, 'r1', yo(e).id, 'heroica', tirada(yo(e), [17]));
      expect(total((r.registro![0] as { tirada: typeof t }).tirada)).toBe(17);
      expect(heroicaDe(yo(r))).toBeUndefined();
    }
  });
  it('humano de 2024 (Resourceful): al acabar un descanso largo, no uno corto; el de 2014 no', () => {
    const tras = (ed: Ed, tipo: 'largo' | 'corto') => {
      const e = dar(guerrero(ed), 'raza', ed, 'Human');
      return !!heroicaDe(yo(aplicarDescanso(e, prepararDescanso(e, [yo(e).id], tipo))));
    };
    expect(tras('2024', 'largo')).toBe(true);
    expect(tras('2024', 'corto')).toBe(false);
    expect(tras('2014', 'largo')).toBe(false);
  });
  it('Heroic Warrior (Champion 2024): al empezar su turno en combate, si no la tiene', () => {
    const e = enCombate(heroe('clase:fighter-2024', 10, 'subclase:fighter-champion-2024'));
    expect(suyo(e, 'Heroic Warrior')).toBeTruthy();
    const pasar = (x: Estado) => alCambiarTurno({ ...x }, { ...x.encuentro!, turno: 'i1' }, { turno: yo(x).id, ronda: 2 }, 5);
    const r = pasar(e);
    expect(heroicaDe(yo(r))).toBeTruthy();
    expect(yo(pasar(r)).efectos!.filter((x) => x.nombre === 'Inspiración heroica')).toHaveLength(1);
  });
  it('Musician y Purple Dragon Rook la dan a varios a la vez; quien ya la tiene se queda con una', () => {
    for (const n of ['Musician', 'Purple Dragon Rook']) {
      const e = dar(guerrero('2024'), 'dote', '2024', n);
      const r = usar(e, n, { objetivoId: otro(e).id, tambien: [e.personajes[2].id] });
      expect(heroicaDe(otro(r)), n).toBeTruthy();
      expect(heroicaDe(r.personajes[2]), n).toBeTruthy();
    }
  });
  it('Cult of the Dragon Initiate: asustar no gasta uso y la inspiración sí', () => {
    const e = conLobo(dar(guerrero('2024'), 'dote', '2024', 'Cult of the Dragon Initiate'));
    const r = usar(e, 'Cult of the Dragon Initiate', { opcion: 'terror', criaturas: ['i1'] }, 1);
    expect(r.instancias![0].condiciones).toContain('Asustado');
    const s = usar(r, 'Cult of the Dragon Initiate', { opcion: 'inspirado' });
    expect(heroicaDe(yo(s))).toBeTruthy();
    expect(suyo(s, 'Cult of the Dragon Initiate').usos).toBe(0);
    expect(preparar(s, 'Cult of the Dragon Initiate', { opcion: 'terror', criaturas: ['i1'] }).ok).toBe(true);
  });
});

describe('no caer a 0 PV', () => {
  it('Death Ward: se queda con 1 y el conjuro se acaba; un segundo golpe sí le tumba. En las dos ediciones', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e = aplicarEfecto(guerrero(ed), [yo(guerrero(ed)).id], { id: 'dw', nombre: 'Death Ward', duracion: { tipo: 'tiempo', segundos: 28800 }, modificadores: [{ objetivo: 'nota', texto: 'x' }] });
      const r = recibirDano(e, yo(e).id, yo(e).pvActual + 3);
      expect(yo(r).pvActual).toBe(1);
      expect(yo(r).efectos?.some((x) => x.nombre === 'Death Ward')).toBeFalsy();
      expect(yo(recibirDano(r, yo(r).id, 1)).pvActual).toBe(0);
    }
  });
  it('Gift of the Protectors: el primero que cae se queda con 1, y nadie más hasta el descanso largo del brujo', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e0 = dar(con(guerrero(ed, 9, 'warlock'), { car: 18 }), 'clase', ed, 'Gift of the Protectors');
      const a = e0.personajes[1].id, b = e0.personajes[2].id;
      const e = usar(e0, 'Gift of the Protectors', { objetivoId: a, tambien: [b] });
      const pv = (x: Estado, id: string) => x.personajes.find((p) => p.id === id)!.pvActual;
      const uno = recibirDano(e, a, pv(e, a) + 1);
      expect(pv(uno, a)).toBe(1);
      expect(pv(recibirDano(uno, b, pv(uno, b) + 1), b)).toBe(0);
      const despues = aplicarDescanso(uno, prepararDescanso(uno, [yo(uno).id], 'largo'));
      expect(pv(recibirDano(despues, b, pv(despues, b) + 1), b), ed).toBe(1);
    }
  });
  it('Boon of Misty Escape: 1 PV y forma gaseosa que vuela a 20 pies y cura 10 por turno, una vez por descanso largo', () => {
    const e = con(dar(guerrero('2024', 19), 'dote', '2024', 'Boon of Misty Escape'), { agotamiento: 0 });
    const r = recibirDano(e, yo(e).id, yo(e).pvActual);
    expect(yo(r).pvActual).toBe(1);
    expect(hoja(r, yo(r)).velocidad.volar.total).toBe(20);
    expect(yo(r).efectos!.find((x) => x.nombre === 'Forma gaseosa')!.porTurno).toMatchObject({ formula: '10', cura: true });
    expect(yo(recibirDano(r, yo(r).id, 1)).pvActual).toBe(0);
  });
});

describe('el aliento del dracónido', () => {
  const aliento = (ed: Ed, raza: string, nivel: number) => { const e = dar(guerrero(ed, nivel), 'raza', ed, raza); return recetaDe(e, yo(e), suyo(e, 'Breath Weapon'))!.opciones![0]; };
  it('dados, tipo y salvación de cada libro', () => {
    expect(aliento('2014', 'Dragonborn (Green)', 6)).toMatchObject({ dados: '3d6', etiqueta: 'veneno', salvacion: { car: 'con' } });
    expect(aliento('2014', 'Dragonborn (Black)', 16)).toMatchObject({ dados: '5d6', etiqueta: 'ácido', salvacion: { car: 'des' } });
    expect(aliento('2024', 'Dragonborn (Green)', 11)).toMatchObject({ dados: '3d10', salvacion: { car: 'des' } });
    expect(aliento('2014', 'Dragonborn (Gem (Topaz))', 5)).toMatchObject({ dados: '2d10', etiqueta: 'necrótico', salvacion: { car: 'des' } });
  });
  it('quien falla recibe todo y quien supera, la mitad', () => {
    const e = conLobo(dar(guerrero('2024'), 'raza', '2024', 'Dragonborn (Red)'));
    expect(60 - usar(e, 'Breath Weapon', { criaturas: ['i1'] }, 6).instancias![0].pvActual).toBe(12);
    expect(60 - usar(e, 'Breath Weapon', { criaturas: ['i1'] }, 20).instancias![0].pvActual).toBe(20);
  });
  it('2024: va en lugar de un ataque, y con Ataque extra queda otro; PHB 2014: gasta la acción', () => {
    const nuevo = enCombate(dar(guerrero('2024'), 'raza', '2024', 'Dragonborn (Red)'));
    const r = gastarPorHabilidad(nuevo, yo(nuevo).id, suyo(nuevo, 'Breath Weapon').id);
    expect(economiaDe(r, yo(r).id)).toMatchObject({ accion: true, ataques: 1 });
    expect(economiaDe(gastarAtaque(r, yo(r).id), yo(r).id)).toMatchObject({ accion: true, ataques: 2 });
    const viejo = enCombate(dar(guerrero('2014'), 'raza', '2014', 'Dragonborn (Red)'));
    const v = economiaDe(gastarPorHabilidad(viejo, yo(viejo).id, suyo(viejo, 'Breath Weapon').id), yo(viejo).id);
    expect(v.accion).toBe(true);
    expect(v.ataques).toBeUndefined();
  });
});

describe('razas', () => {
  it('Vampiric Bite: muerde con CON y se cura lo que ha hecho el último mordisco', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e0 = dar(guerrero(ed), 'raza', ed, 'Dhampir');
      const m = hoja(e0, yo(e0)).naturales.find((a) => a.objeto.nombre === 'Mordisco')!;
      expect(m.car).toBe('con');
      expect(preparar(e0, 'Vampiric Bite', { opcion: 'drenar' }).ok).toBe(false);
      const t = crearTirada({ quien: yo(e0).id, nombre: '', estilo: {} as never, seleccion: { d4: 1 }, modificador: 2, motivo: 'Mordisco · daño perforante' }, () => 3);
      const e = { ...con(e0, { pvActual: 10 }), registro: [{ id: 'r', tipo: 'tirada', fecha: '', quien: yo(e0).id, tirada: t } as unknown as EntradaRegistro] };
      expect(yo(usar(e, 'Vampiric Bite', { opcion: 'drenar' })).pvActual).toBe(15);
      const f = usar(e, 'Vampiric Bite', { opcion: 'fortalecer' });
      expect(yo(f).efectos!.at(-1)!.modificadores).toContainEqual({ objetivo: 'ataque', valor: 5 });
      expect(suyo(f, 'Vampiric Bite').usos).toBe(2);
    }
  });
  it('Eerie Token: sin prenda no hay visión; mirar cuesta la acción, y en 2014 ciega', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e = enCombate(dar(guerrero(ed), 'raza', ed, 'Hexblood'));
      expect(preparar(e, 'Eerie Token', { opcion: 'vision' }).ok).toBe(false);
      const r = usar(e, 'Eerie Token', { opcion: 'crear' });
      const p = preparar(r, 'Eerie Token', { opcion: 'vision' });
      if (!p.ok) throw new Error(p.motivo);
      expect(p.plan.recurso).toBe('accion');
      const v = aplicarRasgo(r, p.plan);
      expect(yo(v).efectos!.map((x) => x.nombre)).toEqual(['Visión remota']);
      expect(yo(v).condiciones.includes('Cegado')).toBe(ed === '2014');
    }
  });
});

describe('dotes', () => {
  it('Keen Mind y Observant de 2024 dan Estudiar y Buscar con la adicional; las de 2014, no', () => {
    for (const [n, id] of [['Keen Mind', 'estudiar'], ['Observant', 'buscar']] as const) {
      const de = (ed: Ed) => { const e = dar(guerrero(ed), 'dote', ed, n); return adicionalDe(e, yo(e).id, id); };
      expect(de('2024'), n).toBe(true);
      expect(de('2014'), n).toBe(false);
    }
  });
  it('Crossbow Expert y Tavern Brawler (2014): un ataque pagado con la adicional', () => {
    for (const n of ['Crossbow Expert', 'Tavern Brawler']) {
      const e = enCombate(dar(guerrero('2014'), 'dote', '2014', n));
      expect(economiaDe(usar(e, n), yo(e).id).sueltos, n).toBe(1);
    }
  });
  it('Grappler: ventaja contra quien tiene agarrado, y en 2014 inmoviliza', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e0 = conLobo(dar(guerrero(ed), 'dote', ed, 'Grappler'));
      const e = { ...e0, instancias: e0.instancias!.map((i) => ({ ...i, condiciones: ['Agarrado'], detalleCondiciones: { agarrado: { origen: yo(e0).id, desde: 0 } } })) } as Estado;
      expect(contraObjetivo(e, 'i1', { cac: true, pies: 5, atacante: yo(e).id }).vent).toContain('Grappler');
      expect(contraObjetivo(e, 'i1', { cac: true, pies: 5, atacante: otro(e).id }).vent).not.toContain('Grappler');
      if (ed === '2014') {
        const r = usar(e, 'Grappler', { criaturas: ['i1'] });
        expect(r.instancias![0].condiciones).toContain('Apresado');
      }
    }
  });
  it('Defensive Duelist y Protection: en 2024 duran hasta su próximo turno; en 2014, solo ese ataque', () => {
    for (const ed of ['2014', '2024'] as const) {
      const t = (e: Estado) => ({ t: tirada(otro(e), [12]), de: 'dm', cac: true });
      const e = dar(guerrero(ed), 'dote', ed, 'Defensive Duelist');
      const a = atajosPara(e, yo(e).id, { ...t(e), contra: [yo(e).id] }).find((x) => x.id === 'duelista')!;
      expect(caCuerpoACuerpo({ efectos: yo(gastarAtajo(e, a.uso)).efectos ?? [] })).toBe(ed === '2024' ? 3 : 0);
      const f = conLobo(dar(guerrero(ed), ed === '2024' ? 'dote' : 'clase', ed, 'Protection'));
      const b = atajosPara(f, yo(f).id, { ...t(f), contra: [otro(f).id] }).find((x) => x.id === 'proteccion')!;
      const r = gastarAtajo(f, b.uso);
      expect(contraObjetivo(r, otro(r).id, { cac: true, atacante: 'i1' }).desv.includes('Protección')).toBe(ed === '2024');
    }
  });
  it('War Caster: la reacción paga la acción del conjuro', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e = enCombate(dar(guerrero(ed), 'dote', ed, 'War Caster'));
      const r = usar(e, 'War Caster');
      expect(yo(r).efectos!.at(-1)!.modificadores).toContainEqual({ objetivo: 'acciones', valor: 1 });
    }
  });
});

describe('opciones de clase', () => {
  const espada = (e: Estado, mas: Partial<Objeto> = {}): Estado => ({
    ...e, objetos: [...e.objetos.filter((o) => !(o.propietario.tipo === 'personaje' && o.propietario.id === yo(e).id)), {
      id: 'esp', nombre: 'Greatsword', rareza: 'común', cantidad: 1, icono: 'sword', categoria: 'Armas', tipo: 'arma', tipoArma: 'marcial', pesoKg: 1, valorPo: 1, dado: '2d6', tipoDano: 'cortante',
      propiedades: ['dosManos'], propietario: { tipo: 'personaje', id: yo(e).id }, equipadoEn: { ranura: 'cuerpoACuerpo', indice: 0 }, ...mas,
    } as unknown as Objeto],
  });
  const brujo = (ed: Ed) => { const e = guerrero(ed, 5, 'warlock'); return con(e, { car: 18, fue: 8, des: 10 }); };
  const arma = (e: Estado) => hoja(e, yo(e)).ataques.find((a) => a.objeto.id === 'esp')!;
  it('Pact of the Blade: competente en las dos; con CAR solo en 2024', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e = espada(dar(brujo(ed), 'clase', ed, 'Pact of the Blade'));
      expect(arma(e).car).toBe('fue');
      const antes = arma(e).bono.total, r = usar(e, 'Pact of the Blade');
      expect(arma(r).car).toBe(ed === '2024' ? 'car' : 'fue');
      expect(arma(r).bono.total).toBe(antes + 3 + (ed === '2024' ? 5 : 0));
    }
  });
  it('Hex Warrior (Hexblade, 2014): CAR con un arma de una mano, y con la del pacto aunque sea a dos', () => {
    const e = con(brujo('2014'), { habilidades: [{ id: 'hw', nombre: 'Hex Warrior', tipo: 'clase' } as HabilidadPj] });
    expect(arma(espada(e, { propiedades: [] })).car).toBe('car');
    expect(arma(espada(e)).car).toBe('fue');
    expect(arma(usar(espada(dar(e, 'clase', '2014', 'Pact of the Blade')), 'Pact of the Blade')).car).toBe('car');
  });
  it("Commander's Strike: uno de sus ataques (y en 2014 la adicional), y el aliado suma el dado", () => {
    for (const ed of ['2014', '2024'] as const) {
      const e = enCombate(dar(heroe(`clase:fighter${ed === '2024' ? '-2024' : ''}`, 5, `subclase:fighter-battle-master${ed === '2024' ? '-2024' : ''}`), 'clase', ed, "Commander's Strike"));
      const p = preparar(e, "Commander's Strike", { objetivoId: otro(e).id });
      if (!p.ok) throw new Error(p.motivo);
      const s = aplicarAccion(e, accion({ tipo: 'usar-rasgo', plan: p.plan, entrada: { id: 'x', tipo: 'texto', fecha: '', quien: yo(e).id, texto: '' } as unknown as EntradaRegistro }, { rol: { tipo: 'dm' }, actor: 'DM' }));
      expect(economiaDe(s, yo(s).id).ataques, ed).toBe(1);
      expect(!!economiaDe(s, yo(s).id).adicional, ed).toBe(ed === '2014');
      expect(otro(s).efectos!.at(-1)!.modificadores[0]).toMatchObject({ objetivo: 'danoExtra', texto: '1d8' });
    }
  });
  it('Gaze of Two Minds se puede mantener, y en 2014 ciega', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e = usar(dar(brujo(ed), 'clase', ed, 'Gaze of Two Minds'), 'Gaze of Two Minds');
      expect(yo(e).condiciones.includes('Cegado')).toBe(ed === '2014');
      expect(yo(usar(e, 'Gaze of Two Minds')).efectos!.filter((x) => x.nombre === 'Mirada de dos mentes')).toHaveLength(1);
    }
  });
});
