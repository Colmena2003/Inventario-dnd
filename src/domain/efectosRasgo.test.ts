// Lo que hacen los rasgos de nivel 1 a 6 al usarlos, con el texto y los números de cada edición (efectosRasgo.ts).

import { describe, expect, it } from 'vitest';
import { actorDe } from './actor';
import { aplicarAccion } from './acciones';
import { contraObjetivo } from './apuntar';
import { combinacionesEspacios } from './efectosRasgo';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { criticoContra, danoDeMarcas } from './marcas';
import { mejorasAtaque } from './mejorasAtaque';
import { aplicarRasgo, prepararRasgo, recetaDe } from './rasgosAuto';
import { usoDirecto } from './recetaTexto';
import type { Estado, Instancia, Personaje } from './tipos';

const yo = (e: Estado) => e.personajes[0];
const rasgo = (e: Estado, nombre: string) => yo(e).habilidades!.find((h) => h.nombre === nombre)!;
const receta = (e: Estado, nombre: string) => recetaDe(e, yo(e), rasgo(e, nombre))!;
const preparar = (e: Estado, nombre: string, extra = {}, dado = 3) => prepararRasgo(e, { personajeId: yo(e).id, habilidadId: rasgo(e, nombre).id, ...extra }, {}, () => dado);
const usar = (e: Estado, nombre: string, extra = {}, dado = 3) => {
  const r = preparar(e, nombre, extra, dado);
  if (!r.ok) throw new Error(`${nombre}: ${r.motivo}`);
  return aplicarRasgo(e, r.plan);
};
const con = (e: Estado, cambios: Partial<Personaje>): Estado => ({ ...e, personajes: e.personajes.map((p, i) => (i ? p : { ...p, ...cambios })) });
/** Dos criaturas en juego, un infernal y una bestia. */
const conBichos = (e: Estado): Estado => {
  const bicho = (id: string, nombre: string, criaturaId: string) => ({ id, criaturaId, nombre, pvActual: 30, pvMax: 30, condiciones: [], ca: 12 }) as unknown as Instancia;
  const ficha = (id: string, nombre: string, tipo: string) => ({ id, nombre, tipo, fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10, ca: 12, pv: 30, habilidades: [] });
  return { ...e, bestiario: [ficha('c1', 'Diablo', 'Infernal'), ficha('c2', 'Lobo', 'Bestia')] as unknown as Estado['bestiario'], instancias: [bicho('i1', 'Diablo', 'c1'), bicho('i2', 'Lobo', 'c2')] };
};

describe('estados que se encienden con un clic', () => {
  it('Canto de la hoja, en 2014 y 2024: CA, velocidad y Acrobacias, y se termina desde la misma ventana', () => {
    for (const [c, s] of [['clase:wizard', 'subclase:wizard-bladesinging-tce'], ['clase:wizard-2024', 'subclase:wizard-bladesinger-2024-frhof']]) {
      const con0 = heroe(c, 6, s), e = { ...con0, objetos: con0.objetos.filter((o) => !(o.propietario.tipo === 'personaje' && o.propietario.id === yo(con0).id)) };
      expect(usoDirecto(receta(e, 'Bladesong'))).toBe(true);
      const r = usar(e, 'Bladesong');
      const antes = hoja(e, yo(e)), h = hoja(r, yo(r));
      expect(h.velocidad.caminar.total - antes.velocidad.caminar.total).toBe(10);
      expect(h.ca.total - antes.ca.total).toBe(3);
      expect(h.habilidades.acrobacias.vent).toContain('Canto de la hoja');
      expect(receta(r, 'Bladesong').activo?.nombre).toBe('Canto de la hoja');
      expect(usoDirecto(receta(r, 'Bladesong'))).toBe(false);
    }
  });

  it('Hechicería innata: +1 a la CD y ventaja en los ataques de conjuro', () => {
    const e = heroe('clase:sorcerer-2024', 3), r = usar(e, 'Innate Sorcery');
    expect(hoja(r, yo(r)).conjuros!.cd.total).toBe(hoja(e, yo(e)).conjuros!.cd.total + 1);
    expect(hoja(r, yo(r)).conjuros!.ataque.vent).toContain('Hechicería innata');
  });

  it('Arma sagrada dura 1 minuto en 2014 y 10 en 2024, y se paga con Canalizar divinidad', () => {
    const e14 = usar(heroe('clase:paladin', 5, 'subclase:paladin-devotion'), 'Sacred Weapon'), e24 = usar(heroe('clase:paladin-2024', 5, 'subclase:paladin-devotion-2024'), 'Sacred Weapon');
    expect(yo(e14).efectos![0]).toMatchObject({ nombre: 'Arma sagrada', duracion: { segundos: 60 } });
    expect(yo(e24).efectos![0].duracion).toEqual({ tipo: 'tiempo', segundos: 600 });
    expect(rasgo(e24, 'Channel Divinity').usos).toBe(1);
  });

  it('Forma de pavor: PV temporales e inmune a Asustado', () => {
    const r = usar(heroe('clase:warlock', 5, 'subclase:warlock-undead-vrgr'), 'Form of Dread', {}, 7);
    expect(yo(r).pvTemporales).toBe(12);
    expect(yo(r).efectos![0].modificadores).toContainEqual({ objetivo: 'inmuneCondicion', texto: 'asustado' });
  });

  it('Puntería firme acaba al atacar; invisible, también, y la condición se va con el efecto', () => {
    const quien = { rol: { tipo: 'dm' as const }, nombre: 'DM' };
    const atacar = (e: Estado) => aplicarAccion(e, {
      tipo: 'anotar-tirada', id: 'a1', fecha: 1, quien, tirada: { id: 't', quien: yo(e).id, nombre: 'X', dados: [{ tipo: 'd20', valor: 10 }], modificador: 5, motivo: 'Espada · ataque', fecha: 1 },
      entrada: { id: 'en1', fecha: 1, autor: 'X', quien: yo(e).id, tipo: 'tirada', ataque: { personajeId: yo(e).id, objetoId: 'x', indice: 0 }, tirada: { id: 't', quien: yo(e).id, nombre: 'X', dados: [{ tipo: 'd20', valor: 10 }], modificador: 5, motivo: 'Espada · ataque', fecha: 1 } },
    } as unknown as Parameters<typeof aplicarAccion>[1]);
    for (const c of ['clase:rogue', 'clase:rogue-2024']) {
      const r = usar(heroe(c, 3), 'Steady Aim');
      expect(yo(r).efectos).toHaveLength(1);
      expect(yo(atacar(r)).efectos).toHaveLength(0);
    }
    const inv = usar(heroe('clase:warlock', 6, 'subclase:warlock-archfey'), 'Misty Escape');
    expect(yo(inv).condiciones).toContain('Invisible');
    expect(yo(atacar(inv)).condiciones).not.toContain('Invisible');
  });
});

describe('aliados', () => {
  it('Manto de inspiración: 8 PV temporales a cada uno en 2014 y el doble del dado en 2024, hasta CAR aliados', () => {
    const e14 = heroe('clase:bard', 5, 'subclase:bard-glamour-xge'), e24 = heroe('clase:bard-2024', 5, 'subclase:bard-glamour-2024');
    const otros = e14.personajes.slice(1, 3).map((p) => p.id);
    const sinTemp = (e: Estado): Estado => ({ ...e, personajes: e.personajes.map((p) => ({ ...p, pvTemporales: 0 })) });
    const r14 = usar(sinTemp(e14), 'Mantle of Inspiration', { objetivoId: yo(e14).id, tambien: otros });
    expect(r14.personajes.slice(0, 3).map((p) => p.pvTemporales)).toEqual([8, 8, 8]);
    const r24 = usar(sinTemp(e24), 'Mantle of Inspiration', { objetivoId: otros[0], tambien: [otros[1]] }, 6);
    // 2024: «other creatures»
    expect(r24.personajes.slice(0, 3).map((p) => p.pvTemporales)).toEqual([0, 12, 12]);
    expect(preparar(e24, 'Mantle of Inspiration', { objetivoId: yo(e24).id }).ok).toBe(false);
    expect(preparar(e14, 'Mantle of Inspiration', { objetivoId: yo(e14).id, tambien: [...otros, e14.personajes[3]?.id ?? '', ...e14.personajes.slice(4).map((p) => p.id)] }).ok).toBe(e14.personajes.length <= 3);
  });

  it('Bendición del embaucador: 2014 solo a otro; al repetirla, la anterior acaba', () => {
    const e = heroe('clase:cleric', 3, 'subclase:cleric-trickery');
    const [a, b] = e.personajes.slice(1, 3);
    const r = usar(usar(e, 'Blessing of the Trickster', { objetivoId: a.id }), 'Blessing of the Trickster', { objetivoId: b.id });
    expect(r.personajes.map((p) => (p.efectos ?? []).filter((x) => x.nombre === 'Bendición del embaucador').length).slice(0, 3)).toEqual([0, 0, 1]);
    expect(preparar(e, 'Blessing of the Trickster', { objetivoId: yo(e).id }).ok).toBe(false);
    expect(preparar(heroe('clase:cleric-2024', 3, 'subclase:cleric-trickery-2024'), 'Blessing of the Trickster').ok).toBe(true);
  });
});

describe('marcas en un enemigo', () => {
  it('Maldición del filo: crítico con 19 y +competencia de daño, solo contra él y solo quien la puso', () => {
    const e = conBichos(heroe('clase:warlock', 5, 'subclase:warlock-hexblade-xge'));
    expect(preparar(e, "Hexblade's Curse").ok).toBe(false);
    const r = usar(e, "Hexblade's Curse", { criaturas: ['i1'] });
    expect(actorDe(r, 'i1')!.efectos[0].nombre).toBe('Maldición del filo');
    expect(criticoContra(r, yo(r).id, 'i1')).toBe(19);
    expect(criticoContra(r, yo(r).id, 'i2')).toBe(20);
    expect(danoDeMarcas(r, yo(r).id, 'i1', false)).toEqual([{ dado: '3', origen: 'Maldición del filo' }]);
    expect(danoDeMarcas(r, r.personajes[1].id, 'i1', true)).toEqual([]);
  });

  it('Voto de enemistad: ventaja contra él, en las dos ediciones, y pasa a otro al repetirlo', () => {
    for (const [c, s] of [['clase:paladin', 'subclase:paladin-vengeance'], ['clase:paladin-2024', 'subclase:paladin-vengeance-2024']]) {
      const e = conBichos(heroe(c, 11, s));
      const r = usar(e, 'Vow of Enmity', { criaturas: ['i1'] });
      expect(contraObjetivo(r, 'i1', { cac: true, atacante: yo(r).id }).vent).toContain('Voto de enemistad');
      expect(contraObjetivo(r, 'i1', { cac: true, atacante: r.personajes[1].id }).vent).toEqual([]);
      if (c === 'clase:paladin-2024') {
        const r2 = usar(r, 'Vow of Enmity', { criaturas: ['i2'] });
        expect([actorDe(r2, 'i1')!.efectos.length, actorDe(r2, 'i2')!.efectos.length]).toEqual([0, 1]);
      }
    }
  });

  it('Palabras inquietantes: lo que sale en el dado, menos en su salvación', () => {
    const r = usar(conBichos(heroe('clase:bard', 5, 'subclase:bard-eloquence-tce')), 'Unsettling Words', { criaturas: ['i1'] }, 6);
    expect(actorDe(r, 'i1')!.efectos[0].modificadores[0]).toEqual({ objetivo: 'salv:todas', valor: -6 });
  });

  it('Enemigo predilecto (Tasha) pide concentración y su dado sube con el nivel', () => {
    const r = usar(conBichos(heroe('clase:ranger', 6)), 'Favored Foe', { criaturas: ['i1'] });
    expect(actorDe(r, 'i1')!.efectos[0]).toMatchObject({ concentracion: true, lanzadorId: yo(r).id });
    expect(danoDeMarcas(r, yo(r).id, 'i1', true)).toEqual([{ dado: '1d6', condicion: 'una vez por turno', origen: 'Enemigo predilecto' }]);
  });
});

describe('quien falla la salvación', () => {
  it('Expulsar a los impíos: solo infernales y muertos vivientes', () => {
    const e = conBichos(heroe('clase:paladin', 5, 'subclase:paladin-devotion'));
    const r = preparar(e, 'Turn the Unholy', { criaturas: ['i1', 'i2'] }, 1);
    if (!r.ok) throw new Error(r.motivo);
    expect(r.plan.tarjeta.objetivos.find((o) => o.personajeId === 'i2')!.cambios[0]).toMatch(/No le afecta: es bestia/);
    expect(JSON.stringify(r.plan)).toContain('Expulsado');
  });

  it('Presencia feérica: Hechizado o Asustado a elegir, hasta el final de su próximo turno', () => {
    expect(receta(heroe('clase:warlock', 3, 'subclase:warlock-archfey'), 'Fey Presence').opciones!.map((o) => o.condicion)).toEqual(['Hechizado', 'Asustado']);
  });

  it('Ira de la naturaleza: en 2014, FUE o DES y a una; en 2024, FUE y a varias', () => {
    const o14 = receta(heroe('clase:paladin', 5, 'subclase:paladin-ancients'), "Nature's Wrath").opciones!, o24 = receta(heroe('clase:paladin-2024', 5, 'subclase:paladin-ancients-2024'), "Nature's Wrath").opciones!;
    expect(o14.map((o) => [o.salvacion!.car, !!o.varias])).toEqual([['fue', false], ['des', false]]);
    expect(o24.map((o) => [o.salvacion!.car, !!o.varias])).toEqual([['fue', true]]);
  });

  it('Aliento del dragón y Estallido elemental: su dado marcial y el tipo a elegir', () => {
    expect(receta(heroe('clase:monk', 5, 'subclase:monk-ascendant-dragon-ftd'), 'Breath of the Dragon').opciones!.map((o) => `${o.dados} ${o.etiqueta}`)).toContain('2d6 fuego');
    expect(receta(heroe('clase:monk-2024', 6, 'subclase:monk-elements-2024'), 'Elemental Burst').opciones![0].dados).toBe('3d8');
  });
});

describe('recuperar', () => {
  it('combinaciones de espacios que caben, sin dejar hueco para otro', () => {
    expect(combinacionesEspacios([2, 1, 0], 2)).toEqual([[2], [1, 1]]);
    expect(combinacionesEspacios([4, 3, 1], 3)).toEqual([[3], [2, 1], [1, 1, 1]]);
    expect(combinacionesEspacios([0, 0, 2], 2)).toEqual([]);
    expect(combinacionesEspacios([1], 5)).toEqual([[1]]);
  });

  it('Recuperación arcana, una vez al día en las dos ediciones; sin nada gastado no se puede', () => {
    for (const c of ['clase:wizard', 'clase:wizard-2024']) {
      const e = heroe(c, 4);
      expect(preparar(e, 'Arcane Recovery')).toMatchObject({ ok: false, motivo: expect.stringMatching(/No ha gastado/) });
      const g = con(e, { espaciosUsados: [2, 1] });
      expect(receta(g, 'Arcane Recovery').opciones!.map((o) => o.texto)).toEqual(['1 de nivel 2', '2 de nivel 1']);
      const r = usar(g, 'Arcane Recovery', { opcion: 'espacios-1-1' });
      expect(yo(r).espaciosUsados).toEqual([0, 1]);
      expect(preparar(r, 'Arcane Recovery', { opcion: 'espacios-2' }).ok).toBe(false);
    }
  });

  it('Astucia mágica devuelve la mitad de los espacios de pacto', () => {
    const r = usar(con(heroe('clase:warlock-2024', 5), { pactoUsados: 2 }), 'Magical Cunning');
    expect(yo(r).pactoUsados).toBe(1);
  });

  it('Metabolismo asombroso: todo el ki y su curación', () => {
    const e = heroe('clase:monk-2024', 5);
    const foco = yo(e).habilidades!.find((h) => /focus/i.test(h.nombre) && recetaDe(e, yo(e), h)?.usos)!;
    const g = con(e, { pvActual: 20, habilidades: yo(e).habilidades!.map((h) => (h.id === foco.id ? { ...h, usosMax: 5, usos: 1 } : h)) });
    const r = usar(g, 'Uncanny Metabolism', {}, 4);
    expect(rasgo(r, foco.nombre).usos).toBe(5);
    expect(yo(r).pvActual).toBe(29);
  });
});

describe('sumar al ataque tras verlo', () => {
  it('Golpe guiado del compendio de 2014 y Favorecido por los dioses', () => {
    const g = heroe('clase:cleric', 3, 'subclase:cleric-war');
    expect(mejorasAtaque(g, yo(g).id).map((m) => m.id)).toContain('guiado');
    const f = heroe('clase:sorcerer', 3, 'subclase:sorcerer-divine-soul-xge');
    expect(mejorasAtaque(f, yo(f).id).map((m) => m.formula)).toContain('2d4');
  });
});
