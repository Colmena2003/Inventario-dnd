// Los rasgos que se usan, leídos del texto real del compendio de cada edición (usoTexto.ts, recetaTexto.ts).

import { describe, expect, it } from 'vitest';
import clasesJson from '../data/compendio/clases.json';
import { estadoInicial } from '../data/semilla';
import { esAccionDeBarra } from './barraMano';
import { costeDeRasgo } from './circulosDruida';
import type { EntradaClase } from './compendio';
import { migrar } from './objetos';
import { idRasgoClase } from './progresion';
import { agotado, ajustarUsosPorNivel, aplicarRasgo, prepararRasgo, quedanDe, recetaDe } from './rasgosAuto';
import { usoDirecto } from './recetaTexto';
import { conSubclase } from './subclases';
import type { Estado, HabilidadPj, Personaje } from './tipos';
import { usoDe } from './usoTexto';

const clases = clasesJson as unknown as EntradaClase[];

/** Un personaje de esa clase y subclase con todos sus rasgos, como los deja el creador (sin usos, sin coste). */
function heroe(claseId: string, nivel: number, subId?: string, cambios: Partial<Personaje> = {}): Estado {
  const c = clases.find((x) => x.id === claseId)!;
  const e = migrar(estadoInicial());
  let i = 0;
  const ids = () => `t${i++}`;
  const p0: Personaje = {
    ...e.personajes[0], edicion: c.version, clases: [{ clase: c.nombre, nivel }], fue: 16, des: 14, con: 14, int: 16, sab: 16, car: 16, pvMax: 100, pvActual: 50, pvTemporales: 0,
    efectos: [], condiciones: [], espaciosUsados: undefined,
    habilidades: c.rasgos!.filter((r) => r.nivel <= nivel && !r.deSubclase).map((r) => ({ id: ids(), nombre: r.nombre, tipo: 'clase', compendioId: idRasgoClase(c, r.nombre), mecanica: 'texto', descripcion: r.descripcion })),
    ...cambios,
  };
  const s = subId && c.subclases!.find((x) => x.id === subId)!;
  return { ...e, personajes: [s ? conSubclase(p0, 0, s, ids) : p0, ...e.personajes.slice(1)] };
}
const rasgo = (e: Estado, nombre: string) => e.personajes[0].habilidades!.find((h) => h.nombre === nombre)!;
const receta = (e: Estado, nombre: string) => recetaDe(e, e.personajes[0], rasgo(e, nombre))!;
const usar = (e: Estado, nombre: string, extra = {}, dado = 3) => {
  const r = prepararRasgo(e, { personajeId: e.personajes[0].id, habilidadId: rasgo(e, nombre).id, ...extra }, {}, () => dado);
  if (!r.ok) throw new Error(r.motivo);
  return { plan: r.plan, e: aplicarRasgo(e, r.plan) };
};

describe('el uso de un rasgo, leído de su texto', () => {
  it('la acción que gasta', () => {
    const e = heroe('clase:rogue-2024', 5);
    expect(costeDeRasgo(rasgo(e, 'Cunning Action'))).toBe('Acción adicional');
    expect(costeDeRasgo(rasgo(e, 'Uncanny Dodge'))).toBe('Reacción');
    // Ni un rasgo pasivo ni uno que habla de la acción de otro
    expect(usoDe({ nombre: 'X', tipo: 'subclase', descripcion: 'It can take a Reaction to attack.' })).toBeNull();
    expect(costeDeRasgo(rasgo(heroe('clase:rogue', 7), 'Evasion'))).toBeUndefined();
    expect(costeDeRasgo(rasgo(heroe('clase:fighter', 7, 'subclase:fighter-eldritch-knight'), 'War Magic'))).toBe('Acción adicional');
  });

  it('los usos y su recarga, con los números del personaje, en 2014 y 2024', () => {
    const c14 = heroe('clase:cleric', 6, 'subclase:cleric-light'), c24 = heroe('clase:cleric-2024', 6, 'subclase:cleric-light-2024');
    for (const e of [c14, c24]) expect(receta(e, 'Warding Flare').usos).toEqual({ max: 3, recarga: 'Descanso largo' });
    expect(receta(heroe('clase:fighter', 13), 'Indomitable').usos?.max).toBe(2);
    expect(receta(heroe('clase:fighter-2024', 17), 'Indomitable').usos?.max).toBe(3);
    expect(receta(heroe('clase:warlock', 6, 'subclase:warlock-great-old-one'), 'Entropic Ward').usos).toEqual({ max: 1, recarga: 'Descanso corto' });
  });

  it('un personaje ya hecho gasta su uso y deja su texto en la tarjeta', () => {
    const e = heroe('clase:rogue-2024', 20);
    const { e: r, plan } = usar(e, 'Stroke of Luck');
    expect(rasgo(r, 'Stroke of Luck')).toMatchObject({ usosMax: 1, usos: 0, recarga: 'Descanso corto', usosTexto: true });
    expect(plan.tarjeta.descripcion).toMatch(/Stroke|roll|20/i);
    expect(agotado(rasgo(r, 'Stroke of Luck'), receta(r, 'Stroke of Luck'))).toBe(true);
    expect(() => usar(r, 'Stroke of Luck')).toThrow(/no quedan usos/);
  });

  it('lo que se paga con Canalizar divinidad baja de esa reserva, no de una suya', () => {
    for (const [c, s, n] of [['clase:cleric', 'subclase:cleric-light', 'Channel Divinity: Radiance of the Dawn'], ['clase:cleric-2024', 'subclase:cleric-light-2024', 'Radiance of the Dawn']]) {
      const e = heroe(c, 6, s);
      expect(receta(e, n).paga?.coste).toBe(1);
      expect(receta(e, n).opciones![0]).toMatchObject({ salvacion: { car: 'con', cd: 14, exito: 'mitad de daño' }, varias: true });
      const { e: r, plan } = usar(e, n);
      expect(plan.formula).toBe('2d10+6 radiante');
      expect(rasgo(r, 'Channel Divinity').usos).toBe(quedanDe(rasgo(e, 'Channel Divinity'), receta(e, 'Channel Divinity'))! - 1);
      expect(rasgo(r, n).usosMax).toBeUndefined();
    }
  });

  it('«…a no ser que gastes 5 puntos de hechicería»: solo cuando ya no le quedan usos', () => {
    const e = heroe('clase:sorcerer-2024', 14, 'subclase:sorcerer-clockwork-2024');
    expect(receta(e, 'Trance of Order').paga).toBeUndefined();
    const { e: r } = usar(e, 'Trance of Order');
    expect(receta(r, 'Trance of Order').paga).toMatchObject({ coste: 5, quedan: 14 });
    const { e: r2 } = usar(r, 'Trance of Order');
    expect(rasgo(r2, 'Font of Magic').usos).toBe(9);
    expect(rasgo(r2, 'Trance of Order').usos).toBe(0);
  });

  it('PV temporales, que no se suman, y los que suben con el nivel', () => {
    const e = heroe('clase:fighter', 10, 'subclase:fighter-samurai-xge');
    const { e: r } = usar(e, 'Fighting Spirit');
    expect(r.personajes[0].pvTemporales).toBe(10);
    expect(usar(r, 'Fighting Spirit').e.personajes[0].pvTemporales).toBe(10);
  });

  it('la salvación, con su CD y su condición, contra las criaturas que alcanza', () => {
    const e = heroe('clase:paladin', 3, 'subclase:paladin-conquest-xge');
    const op = receta(e, 'Conquering Presence').opciones![0];
    expect(op).toMatchObject({ objetivos: 'enemigo', salvacion: { car: 'sab', cd: 13 }, condicion: 'Asustado', varias: true, coste: 1 });
    // Monje y bárbaro no lanzan conjuros: su CD sale de SAB y de CON
    expect(receta(heroe('clase:monk-2024', 6), 'Stunning Strike').opciones![0].salvacion).toMatchObject({ car: 'con', cd: 14 });
  });

  it('los dados de su reserva: Luz sanadora y los psiónicos', () => {
    const b = heroe('clase:warlock-2024', 5, 'subclase:warlock-celestial-2024');
    const { e: r, plan } = usar(b, 'Healing Light', { puntos: 2 }, 4);
    expect(plan.cura).toBe(8);
    expect(rasgo(r, 'Healing Light')).toMatchObject({ usosMax: 6, usos: 4 });
    expect(() => usar(b, 'Healing Light', { puntos: 4 })).toThrow(/Como mucho, 3/);
    const g14 = heroe('clase:fighter', 5, 'subclase:fighter-psi-warrior-tce');
    expect(receta(g14, 'Psionic Power').usos).toEqual({ max: 6, recarga: 'Descanso largo' });
    expect(receta(g14, 'Psionic Power').opciones!.map((o) => o.texto)).toEqual(expect.arrayContaining(['Protective Field', 'Psionic Strike']));
    const g24 = heroe('clase:fighter-2024', 9, 'subclase:fighter-psi-warrior-2024');
    expect(receta(g24, 'Psionic Power').usos).toEqual({ max: 8, recarga: 'Descanso corto (recupera 1)' });
    expect(rasgo(usar(g24, 'Protective Field').e, 'Psionic Power').usos).toBe(7);
  });

  it('no pisa lo que alguien ha puesto a mano', () => {
    const e = heroe('clase:cleric-2024', 6, 'subclase:cleric-light-2024');
    const id = rasgo(e, 'Warding Flare').id;
    const con = (c: Partial<HabilidadPj>): Estado => ({ ...e, personajes: e.personajes.map((p, i) => (i ? p : { ...p, habilidades: p.habilidades!.map((h) => (h.id === id ? { ...h, ...c } : h)) })) });
    const a = con({ usosMax: 7, usos: 5, recarga: 'Descanso corto', coste: 'Acción' });
    expect(rasgo(ajustarUsosPorNivel(a, a.personajes[0].id), 'Warding Flare')).toMatchObject({ usosMax: 7, usos: 5, recarga: 'Descanso corto' });
    expect(costeDeRasgo(rasgo(a, 'Warding Flare'))).toBe('Acción');
    const d = con({ mecanica: 'tirada', tiradas: [{ tipo: 'dano', formula: '1d6' }] });
    expect(recetaDe(d, d.personajes[0], rasgo(d, 'Warding Flare'))).toBeNull();
    // Los que puso la app suben con el nivel
    const auto = ajustarUsosPorNivel(e, e.personajes[0].id);
    const mas = { ...auto, personajes: auto.personajes.map((p, i) => (i ? p : { ...p, sab: 20 })) };
    expect(rasgo(ajustarUsosPorNivel(mas, mas.personajes[0].id), 'Warding Flare').usosMax).toBe(5);
  });

  it('sin nada que elegir, un clic basta; con criaturas o dados que repartir, no', () => {
    expect(usoDirecto(receta(heroe('clase:rogue', 2), 'Cunning Action'))).toBe(true);
    expect(usoDirecto(receta(heroe('clase:paladin', 3, 'subclase:paladin-conquest-xge'), 'Conquering Presence'))).toBe(false);
    expect(usoDirecto(receta(heroe('clase:warlock', 1, 'subclase:warlock-celestial-xge'), 'Healing Light'))).toBe(false);
  });
});

describe('todo lo que se usa está en la barra (trinquete)', () => {
  // Los que nombran una acción y no se usan por sí mismos: mejoran otro rasgo, reparten opciones que van aparte o cambian
  // cómo se lanza un conjuro que ya está en la barra. Si aparece uno nuevo, léelo: o se lee mal, o se apunta aquí con motivo.
  const USA = /\bas an? (?:magic |utilize |bonus )?action\b|\b(?:use|take|using|taking) (?:your|an?) (?:magic |bonus )?(?:reaction|action)\b|\bas a reaction\b|\bexpend (?:one|a) use\b/i;
  it('como mucho, los que ya se han mirado', () => {
    const fuera = new Set<string>();
    let dentro = 0;
    for (const c of clases) for (const [tipo, rasgos] of [['clase', c.rasgos], ...(c.subclases ?? []).map((s) => ['subclase', s.rasgos] as const)] as const) for (const r of rasgos ?? []) {
      if (r.deSubclase || !USA.test(r.descripcion)) continue;
      const h = { id: 'x', nombre: r.nombre, tipo, descripcion: r.descripcion, compendioId: `${c.id}:x` } as HabilidadPj;
      if (esAccionDeBarra(h) || recetaDe(heroeVacio, heroeVacio.personajes[0], h)) dentro++; else fuera.add(`${c.version} ${r.nombre}`);
    }
    expect([...fuera].sort()).toMatchSnapshot();
    expect(dentro).toBeGreaterThan(440);
  });
  const heroeVacio = heroe('clase:rogue-2024', 1);
});
