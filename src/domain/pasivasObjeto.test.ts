// Lo que hacen siempre los objetos mágicos oficiales, con los datos reales de las dos ediciones.
import { describe, expect, it } from 'vitest';
import magicos from '../data/compendio/magicos.json';
import { accion, aplicarAccion } from './acciones';
import { danarActor } from './actor';
import { prepararSalvacionMuerte } from './automatizacion';
import { tirarDadosGolpe } from './descanso';
import { contraObjetivo } from './apuntar';
import type { Edicion } from './ediciones';
import { validarEfectos } from './efectosAtaque';
import { extrasOfrecidos } from './furtivo';
import { idCargasGolpe } from './habilidadesObjeto';
import { heroe } from './heroePrueba';
import { ataqueDeObjeto, hoja } from './hoja';
import { conPasivas, modsDeObjeto, NOMBRES, quitaCriticos } from './pasivasObjeto';
import { resumenObjeto } from './resumenObjeto';
import type { Estado, Objeto } from './tipos';

type Fila = { nombre: string; version: Edicion; descripcion: string; objeto: Partial<Objeto> };
const TODO = magicos as unknown as Fila[];
const ARMA = { tipo: 'arma', tipoArma: 'cuerpo a cuerpo', dado: '1d8', tipoDano: 'cortante', ranuraEquipo: 'cuerpoACuerpo' } as unknown as Partial<Objeto>;

function mesa(nombre: string, ed: Edicion, mas: Partial<Objeto> = {}) {
  const e0 = heroe(ed === '2024' ? 'clase:fighter-2024' : 'clase:fighter', 5), p = e0.personajes[0];
  const f = TODO.find((x) => x.nombre === nombre && x.version === ed)!;
  expect(f, `${nombre} ${ed}`).toBeTruthy();
  const o = { id: 'o1', cantidad: 1, ...f.objeto, ...mas, nombre, edicion: ed, sintonizado: true, funcionaSinEquipar: true, propietario: { tipo: 'personaje', id: p.id } } as unknown as Objeto;
  const e = { ...e0, objetos: [o] } as Estado;
  return { e, p, o, h: hoja(e, p), sin: hoja(e0, p) };
}
const ED = ['2014', '2024'] as const;

describe('Objetos que se llevan puestos', () => {
  it('Mithral Armor: ni pide Fuerza ni estorba al Sigilo, en las dos ediciones', () => {
    for (const ed of ED) {
      const placas = { armadura: { tipo: 'pesada' as const, caBase: 18, fueMin: 25, sigiloDesventaja: true }, equipadoEn: { ranura: 'armadura' as const, indice: 0 } };
      const { e, p, o, h } = mesa('Mithral Armor', ed, placas);
      const normal = hoja({ ...e, objetos: [{ ...o, nombre: 'Plate Armor' }] }, p);
      expect(h.ca.total).toBe(normal.ca.total);
      expect(h.habilidades.sigilo.desv ?? []).not.toContain('Mithral Armor');
      expect(normal.habilidades.sigilo.desv).toContain('Plate Armor');
      expect(h.velocidad.caminar.total - normal.velocidad.caminar.total, ed).toBe(10);
      expect(resumenObjeto(o, null, { fue: 10 }).datos.some((d) => d.clave === 'fue' || d.clave === 'sigilo')).toBe(false);
    }
  });

  it('Periapt of Wound Closure: los dados de golpe curan el doble, y en 2024 no se falla una salvación de muerte', () => {
    for (const ed of ED) {
      const { e, p } = mesa('Periapt of Wound Closure', ed), con = hoja(e, p).mod.con;
      expect(tirarDadosGolpe(e, p, { 10: 2 }, () => 4)!.cura).toBe(2 * 2 * (4 + con));
      const caido = { ...e, personajes: [{ ...p, pvActual: 0 }] };
      const r = prepararSalvacionMuerte(caido, p.id, () => 1);
      expect(r.ok && r.plan.resultado).toBe(ed === '2024' ? 'exito' : 'dos-fallos');
    }
  });

  it('Scorpion Armor y Weapon of Warning (2024) cuentan en la iniciativa', () => {
    const { e, p, o, h } = mesa('Scorpion Armor', '2014');
    expect(h.iniciativa.total - hoja({ ...e, objetos: [{ ...o, nombre: 'Plate Armor' }] }, p).iniciativa.total).toBe(5);
    expect(mesa('Weapon of Warning', '2024', ARMA).h.iniciativa.vent).toContain('Weapon of Warning');
  });

  it('Elven Chain (2014) la lleva bien quien no sabe de armaduras medias', () => {
    const { o } = mesa('Elven Chain', '2014', { equipadoEn: { ranura: 'armadura', indice: 0 } });
    const e = heroe('clase:wizard', 5), mago = e.personajes[0];
    const con = (x: Objeto) => hoja({ ...e, objetos: [{ ...x, propietario: { tipo: 'personaje', id: mago.id } }] }, mago).armaduraSinComp;
    expect([con(o), con({ ...o, nombre: 'Chain Shirt' })]).toEqual([null, 'Chain Shirt']);
  });

  it('Badge of the Watch: +2 a la CA sin escudo («if you aren\'t using a shield»)', () => {
    const { e, p, o, h } = mesa('Badge of the Watch', '2014');
    expect(h.ca.total - hoja({ ...e, objetos: [] }, p).ca.total).toBe(2);
    const escudo = { ...o, id: 'esc', nombre: 'Shield', tipo: 'escudo', bonoCa: 2, equipadoEn: { ranura: 'escudo', indice: 0 } } as unknown as Objeto;
    const x = hoja({ ...e, objetos: [o, escudo] }, p);
    expect(x.ca.total).toBe(hoja({ ...e, objetos: [escudo] }, p).ca.total);
  });
  it('lo que suman, resisten o dejan volar los que se llevan puestos', () => {
    const baraja = mesa("+2 Fate Dealer's Deck", '2014');
    expect(modsDeObjeto(baraja.o)).toEqual([{ objetivo: 'ataque:conjuro', valor: 2 }, { objetivo: 'cdConjuros', valor: 2 }]);
    expect(modsDeObjeto(mesa('Calimemnon Crystal', '2024').o)).toContainEqual({ objetivo: 'vel:volar', valor: 30, fijar: true });
    // En 2014 su ficha trae una nota («Velocidad de nado igual a la de caminar») que no hacía nada
    for (const [n, ed] of [["Mariner's Armor", '2014'], ["Mariner's Armor", '2024'], ['Ruidium Weapon', '2014']] as const) { const { h } = mesa(n, ed); expect(h.velocidad.nadar.total, n).toBe(h.velocidad.caminar.total); }
    expect(mesa('Rod of Alertness', '2014').h.iniciativa.vent).toContain('Rod of Alertness');
    expect(mesa('Rod of Alertness', '2024').h.habilidades.percepcion.vent).toContain('Rod of Alertness');
    expect(mesa('Zephyr Armor', '2014').h.salvaciones.des.vent).toContain('Zephyr Armor');
  });
  it('el libro y la espada que no te dejan hechizar ni asustar: las dos condiciones, no solo una', () => {
    for (const n of ['Blackrazor', 'Book of Exalted Deeds']) expect(modsDeObjeto(mesa(n, '2024').o).filter((m) => m.objetivo === 'inmuneCondicion').map((m) => m.texto), n).toEqual(['hechizado', 'asustado']);
  });
  it('los que dan inmunidad, resistencia, ventaja o velocidad siempre la llevan', () => {
    // Lo que depende de otra cosa (una carga, una forma, una elección) no es suyo siempre
    const A_RATOS = /^(?:Blackrazor|Claw of the Wyrm Rune|Deck of|Demon Armor|Donjon's|Dread Helm|Dream Weaver|Elemental Essence|Amethyst Lodestone|Cape of Enlargement|Jester Card|Mythallar|Nimbus Coronet|Teeth of Dahlver-Nar|Ghost Step|Glimmering|Maddgoth's|Moon Card|Orb of the Stein|Perfume|Potion|Cloak of Billowing|Crown of Whirling|Medal of the Conch|Stonebreaker's|Stormgirdle|Ring of (?:Fire|Air|Earth|Water) Elemental|Ring of Red Fury|Shield of Missile|Wyrmreaver|Brooch of Shielding|Goggles of Object Reading)/;
    const REGLAS: [RegExp, RegExp][] = [
      [/(?:you have|you gain|grants? you) resistance to (?!nonmagical)[^.]*damage/i, /"resistencia"/], [/you (?:are immune|have immunity) to [^.]*(?:damage|condition)/i, /"inm/],
      [/you have advantage on [^.]*(?:checks|saving throws|saves|Initiative)/i, /"ventaja"|ventaja/i], [/you (?:have|gain) a (?:flying|swimming|climbing|fly|swim|climb) speed/i, /"vel:/], [/\+\d bonus to (?:the )?spell attack/i, /conjuro/],
    ];
    const faltan = TODO.filter((x) => !A_RATOS.test(x.nombre)).flatMap((x) => {
      const t = JSON.stringify(conPasivas({ ...x.objeto, nombre: x.nombre, edicion: x.version }));
      const suyo = JSON.stringify(JSON.parse(t).modificadores ?? []);
      return REGLAS.filter(([lee, tiene]) => lee.test(x.descripcion) && !tiene.test(suyo)).map(([lee]) => `${x.nombre} ${x.version}: ${lee.exec(x.descripcion)![0].slice(0, 90)}`);
    });
    expect(faltan).toEqual([]);
  });

  it('todos los de la tabla están en el compendio y sus efectos valen', () => {
    for (const n of NOMBRES) {
      const suyos = TODO.filter((x) => x.nombre.toLowerCase().replace(/’/g, "'") === n);
      expect(suyos.length, n).toBeGreaterThan(0);
      for (const x of suyos) expect(validarEfectos(conPasivas({ ...x.objeto, nombre: x.nombre, edicion: x.version, tipoDano: 'cortante' }).efectosAtaque), n).toBeNull();
    }
  });

  it.each(ED.flatMap((ed) => [['Boots of Elvenkind', ed], ['Cloak of Elvenkind', ed]] as const))('%s (%s): ventaja en Sigilo, una sola vez', (n, ed) => {
    expect(mesa(n, ed).h.ventajas.filter((v) => v.texto === 'Sigilo')).toHaveLength(1);
  });

  it.each(ED)('Gloves of Thievery (%s): +5 en Juego de manos', (ed) => {
    const { h, sin } = mesa('Gloves of Thievery', ed);
    expect(h.habilidades.juegoDeManos.total - sin.habilidades.juegoDeManos.total).toBe(5);
  });

  it.each(ED)('Slippers of Spider Climbing (%s): trepa como camina, también las que ya lo tenían de nota', (ed) => {
    const { h } = mesa('Slippers of Spider Climbing', ed);
    expect(h.velocidad.trepar.total).toBe(h.velocidad.caminar.total);
  });

  it.each(ED)('Berserker Axe (%s): 1 PV más por nivel', (ed) => {
    const { h, sin } = mesa('Berserker Axe', ed, ARMA);
    expect(h.pvMax.total - sin.pvMax.total).toBe(5);
  });

  it('con el hacha encima, otra arma ataca con desventaja y ella no', () => {
    const { e, p, o } = mesa('Berserker Axe', '2024', { ...ARMA, equipadoEn: { ranura: 'cuerpoACuerpo', indice: 0 } as never });
    const otra = { ...o, id: 'o2', nombre: 'Longsword' } as Objeto, x = { ...e, objetos: [o, otra] };
    expect(ataqueDeObjeto(x, p, otra)!.bono.desv?.join()).toContain('Berserker Axe');
    expect(ataqueDeObjeto(x, p, o)!.bono.desv ?? []).toEqual([]);
  });

  it('lo que el objeto ya lleva no se repite, y lo escrito a mano manda', () => {
    expect(modsDeObjeto({ nombre: 'Frost Brand', edicion: '2014', modificadores: [{ objetivo: 'resistencia', texto: 'fuego' }] })).toHaveLength(1);
    expect(modsDeObjeto({ nombre: 'Gloves of Thievery', edicion: '2024', modificadores: [{ objetivo: 'hab:juegoDeManos', valor: 2 }] })).toEqual([{ objetivo: 'hab:juegoDeManos', valor: 2 }]);
  });

  it.each(ED)('Cloak of Displacement (%s): le atacan con desventaja hasta que recibe daño', (ed) => {
    const { e, p } = mesa('Cloak of Displacement', ed);
    const x = { ...e, encuentro: { activo: true, ronda: 1, turno: p.id, orden: [{ id: p.id }] } } as unknown as Estado;
    expect(contraObjetivo(x, p.id, { cac: true }).desv).toContain('Cloak of Displacement');
    expect(contraObjetivo(danarActor(x, p.id, 3).estado, p.id, { cac: true }).desv).toEqual([]);
  });

  it('la armadura de adamantina quita los críticos; el arma, no', () => {
    expect([quitaCriticos({ nombre: 'Adamantine Armor', tipo: 'armadura' }), quitaCriticos({ nombre: 'Adamantine Weapon', tipo: 'arma' })]).toEqual([true, false]);
  });
});

describe('Armas', () => {
  it.each(ED)('Staff of Striking (%s): hasta tres cargas, las que le queden, y se restan', (ed) => {
    const con = (cargas: number) => { const { e, p, o } = mesa('Staff of Striking', ed, { cargas }); return { e, p, n: extrasOfrecidos(e, ataqueDeObjeto(e, p, o)!, {}).length }; };
    expect([con(10).n, con(2).n, con(0).n]).toEqual([3, 2, 0]);
    const { e, p } = con(4), gasta = (n: number) => aplicarAccion(e, accion({ tipo: 'usar-habilidad', personajeId: p.id, habilidadId: idCargasGolpe('o1'), delta: -n }, { rol: { tipo: 'jugador', personajeId: p.id }, actor: p.nombre }));
    expect(gasta(3).objetos[0].cargas).toBe(1);
    expect(() => gasta(5)).toThrow(/no le quedan cargas/);
  });
  it.each([
    ['Staff of Striking', '2014', '1d6'], ['Staff of Striking', '2024', '1d6'], ['Bloodaxe', '2014', '1d6'], ['Corpse Slayer', '2014', '1d8'], ['Lightbringer', '2014', '1d6'],
    ["Woodcutter's Axe", '2014', '2d6'], ['Waythe', '2014', '2d6'], ['Spear of Backbiting', '2014', '1d6'],
  ] as const)('%s (%s) ofrece su daño de más: %s', (n, ed, dado) => {
    const { o } = mesa(n, ed, ARMA);
    expect(conPasivas(o).danosExtra).toContainEqual(expect.objectContaining({ dado, condicion: expect.any(String) }));
  });

  const ataque = (n: string, ed: Edicion) => { const { e, p, o } = mesa(n, ed, ARMA); return ataqueDeObjeto(e, p, o)!; };

  it.each([
    ['Vicious Weapon', '2014', '7', 'cortante'], ['Sword of Sharpness', '2014', '14', 'cortante'], ['Sword of Sharpness', '2024', '14', 'cortante'], ['Sword of Life Stealing', '2014', '10', 'necrótico'],
    ['Sword of Life Stealing', '2024', '15', 'necrótico'], ['Mace of Smiting', '2014', '7', 'contundente'], ['Vorpal Sword', '2014', '6d8', 'cortante'], ['Vorpal Sword', '2024', '30', 'cortante'],
  ] as const)('%s (%s) hace %s %s más con un 20', (n, ed, formula, etiqueta) => {
    expect(ataque(n, ed).efectos).toContainEqual(expect.objectContaining({ disparo: 'critico', formula, etiqueta }));
  });

  it.each(ED)('Giant Slayer (%s): 2d6 contra gigantes y salvación de Fuerza CD 15', (ed) => {
    const a = ataque('Giant Slayer', ed);
    expect(a.extras).toContainEqual(expect.objectContaining({ dado: '2d6', condicion: 'contra gigantes' }));
    expect(a.efectos).toContainEqual(expect.objectContaining({ condicion: 'Derribado', salvacion: { car: 'fue', cd: 15 } }));
  });

  it.each([
    ['Sling of Giant Felling', 'Derribado', 'con', 18], ['Staff of the Rooted Hills', 'Apresado', 'fue', 12], ['Ruinous Flail', 'Envenenado', 'con', 15],
    ['Storm Boomerang', 'Aturdido', 'con', 10], ['Sword of Zariel', 'Cegado', 'con', 17], ['Stonemaker War Pick', 'Petrificado', 'con', 15],
  ] as const)('%s (2014): %s si falla la salvación', (n, condicion, car, cd) => {
    expect(ataque(n, '2014').efectos).toContainEqual(expect.objectContaining({ condicion, salvacion: { car, cd } }));
    expect(TODO.find((x) => x.nombre === n)!.descripcion).toMatch(new RegExp(`DC ${cd} (?:Strength|Constitution) saving throw`));
  });

  it('Baleful Talon: 6d6 necrótico o la mitad; Orcsplitter no hace inmune a incapacitado', () => {
    expect(ataque('Baleful Talon', '2014').efectos).toContainEqual(expect.objectContaining({ formula: '6d6', etiqueta: 'necrótico', salvacion: { car: 'con', cd: 15, mitad: true } }));
    const f = TODO.find((x) => x.nombre === 'Orcsplitter')!;
    expect(modsDeObjeto({ ...f.objeto, nombre: f.nombre, edicion: '2014' }).filter((m) => m.objetivo === 'inmuneCondicion').map((m) => m.texto)).toEqual(['asustado']);
  });

  it.each([
    ['Sword of Kas', '2014', '2d10', 'cortante'], ['Sword of Kas', '2024', '2d10', 'cortante'], ['Adze of Annam', '2014', '3d12', 'fuerza'], ['Flail of Tiamat', '2014', '5d4', 'ácido'],
    ['Grovelthrash (Dormant)', '2014', '2d6', 'contundente'], ["Gurt's Greataxe", '2014', '2d12', 'cortante'], ['Rakdos Riteknife', '2014', '1d4', 'necrótico'],
    ['Staff of the Forgotten One', '2014', '3d6', 'necrótico'], ['Thunderous Greatclub', '2024', '1d8', 'trueno'],
  ] as const)('%s (%s): %s %s de más, como dice su texto', (n, ed, dado, tipo) => {
    expect(conPasivas(mesa(n, ed).o).danosExtra).toContainEqual(expect.objectContaining({ dado, tipo }));
    expect(TODO.find((x) => x.nombre === n && x.version === ed)!.descripcion).toContain(dado);
  });

  it('defensas que faltaban o sobraban', () => {
    const m = (n: string, ed: Edicion) => modsDeObjeto(mesa(n, ed).o).map((x) => `${x.objetivo} ${x.texto ?? x.valor}`);
    for (const ed of ED) expect(m('Periapt of Proof against Poison', ed).filter((x) => x === 'inmuneCondicion envenenado')).toHaveLength(1);
    expect(m('Shield of the Hidden Lord', '2014')).toContain('resistencia fuego');
    expect(m("Stonebreaker's Breastplate", '2014')).toContain('inmuneCondicion derribado');
    expect(m('Mace of the Black Crown (Awakened)', '2014')).not.toContain('resistencia fuego');
    expect(m('Mace of the Black Crown (Exalted)', '2014')).toContain('resistencia fuego');
    for (const ed of ED) expect(m("Harkon's Bite", ed)).toContain('pruebas:todas 1');
  });

  it.each([['Chronolometer', 'int'], ['Dimensional Loop', 'fue'], ['Far Gear', 'car'], ['Rotor of Return', 'con'], ['Timepiece of Travel', 'des']] as const)('%s: +1 solo a la salvación de %s', (n, k) => {
    const { e, p, h } = mesa(n, '2014'), sin = hoja({ ...e, objetos: [] }, p);
    for (const c of ['fue', 'des', 'con', 'int', 'sab', 'car'] as const) expect(h.salvaciones[c].total - sin.salvaciones[c].total, c).toBe(c === k ? 1 : 0);
  });

  it('bonos que no sumaban: PV, habilidades y velocidad', () => {
    const a = mesa('Armor of Safeguarding', '2014');
    expect(a.h.pvMax.total - a.sin.pvMax.total).toBe(10 + 5);
    const engano = mesa('Eyes of Deceit', '2024'), candor = mesa('Ring of Candor', '2024'), botas = mesa("Wayfarer's Boots", '2014'), tortuga = mesa('Shield of the Tortoise', '2014');
    expect(engano.h.habilidades.engano.total - engano.sin.habilidades.engano.total).toBe(5);
    expect(candor.h.habilidades.perspicacia.total - candor.sin.habilidades.perspicacia.total).toBe(5);
    expect(botas.h.velocidad.caminar.total - botas.sin.velocidad.caminar.total).toBe(10);
    expect(tortuga.h.velocidad.caminar.total).toBe(Math.floor(tortuga.sin.velocidad.caminar.total / 2));
  });

  it('la ficha del objeto lo cuenta', () => {
    const f = TODO.find((x) => x.nombre === 'Vicious Weapon' && x.version === '2014')!;
    expect(JSON.stringify(resumenObjeto({ ...f.objeto, ...ARMA, nombre: f.nombre, edicion: '2014' }).alAtacar)).toContain('Al sacar un 20');
  });
});
