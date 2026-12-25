// Los usos de los rasgos de clase contra la tabla de su libro: en 2014 lo que sube un rasgo es otro rasgo con su nombre
// («Bardic Inspiration (d8)») y no puede llevar otra cuenta, y ningún rasgo con usos se queda sin límite.
import { describe, expect, it } from 'vitest';
import { contenidoBarra } from './barraMano';
import { espaciosMax, lanzarConjuro, preparadosMax } from './conjuros';
import { clases, heroe } from './heroePrueba';
import { prepararRecarga } from './uso';
import { ajustarUsosPorNivel, recetaDe } from './rasgosAuto';
import type { Estado, HabilidadPj } from './tipos';

const alDia = (clase: string, nivel: number, sub?: string): Estado => { const e = heroe(clase, nivel, sub); return ajustarUsosPorNivel(e, e.personajes[0].id); };
const barra = (e: Estado) => contenidoBarra(e.personajes[0].habilidades!, [], [], e.personajes[0].id, (h) => !!recetaDe(e, e.personajes[0], h)).acciones.map((h) => h.nombre);
const rasgo = (e: Estado, nombre: string) => e.personajes[0].habilidades!.find((h) => h.nombre === nombre)!;

describe('cada clase, nivel a nivel, como la tabla de su libro', () => {
  it.each(clases.map((c) => [c.id, c] as const))('%s', (_id, c) => {
    const col = c.columnas ?? [];
    for (let n = 1; n <= 20; n++) {
      const e = alDia(c.id, n), p = e.personajes[0], fila = c.tabla![n - 1].valores as string[];
      const de = (nombre: string) => (col.includes(nombre) ? fila[col.indexOf(nombre)] : undefined);
      const espacios = col.flatMap((x, i) => (/^Espacios de nivel/.test(x) ? [Number(fila[i])] : []));
      if (espacios.length) expect(espacios.map((_, i) => espaciosMax(p, c.version)[i] ?? 0), `nivel ${n}`).toEqual(espacios);
      if (de('Conjuros preparados')) expect(preparadosMax(p, c.version, 3), `nivel ${n}`).toBe(Number(de('Conjuros preparados')));
      const usos: [string, string][] = [['Furias', 'Rage'], ['Canalizar divinidad', 'Channel Divinity'], ['Forma salvaje', 'Wild Shape'], ['Nuevas energías', 'Second Wind'], ['Puntos de hechicería', 'Font of Magic'], ['Puntos de ki', 'Ki'], ['Puntos de concentración', "Monk's Focus"]];
      for (const [columna, nombre] of usos) if (Number(de(columna))) expect(rasgo(e, nombre).usosMax, `${nombre}, nivel ${n}`).toBe(Number(de(columna)));
    }
  });
});

describe('lo que sube un rasgo no es otro rasgo', () => {
  it('[2014] un bardo de nivel 15 tiene una sola Inspiración bárdica, con sus 3 usos', () => {
    const e = alDia('clase:bard', 15), suyas = e.personajes[0].habilidades!.filter((h) => /^Bardic Inspiration/.test(h.nombre));
    expect(suyas).toHaveLength(4);
    expect(suyas.map((h) => h.usosMax)).toEqual([3, undefined, undefined, undefined]);
    expect(barra(e).filter((n) => /^Bardic Inspiration/.test(n))).toEqual(['Bardic Inspiration']);
    expect(recetaDe(e, e.personajes[0], suyas[0])!.lema).toContain('1d12');
  });
  it('[2014] un guerrero de nivel 17, una sola Oleada de acción con sus 2 usos', () => {
    const e = alDia('clase:fighter', 17);
    expect(rasgo(e, 'Action Surge').usosMax).toBe(2);
    expect(barra(e).filter((n) => /^(?:Action Surge|Indomitable)/.test(n))).toEqual(['Action Surge', 'Indomitable']);
  });
  it('a un bardo guardado de antes se le quita la cuenta de más, sin tocar los usos que le quedan', () => {
    const e = alDia('clase:bard', 5), p = e.personajes[0];
    const viejo: Estado = { ...e, personajes: [{ ...p, habilidades: p.habilidades!.map((h): HabilidadPj => (h.nombre === 'Bardic Inspiration (d8)' ? { ...h, usosMax: 3, usos: 2, recarga: 'Descanso corto' } : h.nombre === 'Bardic Inspiration' ? { ...h, usos: 1 } : h)) }, ...e.personajes.slice(1)] };
    expect(barra(viejo)).not.toContain('Bardic Inspiration (d8)');
    const r = ajustarUsosPorNivel(viejo, p.id);
    expect(rasgo(r, 'Bardic Inspiration (d8)').usosMax).toBeUndefined();
    expect(rasgo(r, 'Bardic Inspiration')).toMatchObject({ usos: 1, usosMax: 3 });
  });
});

describe('ningún uso limitado se queda sin límite', () => {
  it.each([
    // «you can't capture another one with it until you finish a short or long rest»
    ['clase:bard', 'subclase:bard-whispers-xge', 'Mantle of Whispers', 1, 'Descanso corto'],
    // «After activating the aura, the paladin can't do so again until he or she finishes a long rest»
    ['clase:paladin', 'subclase:paladin-oathbreaker-dmg', 'Dread Lord', 1, 'Descanso largo'],
    ['clase:wizard', 'subclase:wizard-conjuration', 'Benign Transposition', 1, 'Descanso largo'],
    // «a number of times equal to your Wisdom modifier (minimum of once)»
    ['clase:cleric', 'subclase:cleric-order-tce', 'Embodiment of the Law', 3, 'Descanso largo'],
    // «you can't do so again until you start a long rest»
    ['clase:bard', 'subclase:bard-spirits-vrgr', 'Spirit Session', 1, 'Descanso largo'],
  ])('%s, %s: %s', (clase, sub, nombre, usosMax, recarga) => {
    expect(rasgo(alDia(clase, 20, sub), nombre)).toMatchObject({ usosMax, recarga });
  });
  it('Limited Wish y Necrotic Husk de 2014 vuelven tras 1d4 descansos largos, no con el primero', () => {
    for (const [sub, nombre] of [['subclase:warlock-genie-tce', 'Limited Wish'], ['subclase:warlock-undead-vrgr', 'Necrotic Husk']]) {
      const e = alDia('clase:warlock', 20, sub), p = e.personajes[0];
      expect(rasgo(e, nombre).usosMax).toBe(1);
      const gastado = { ...e, personajes: [{ ...p, habilidades: p.habilidades!.map((h) => (h.nombre === nombre ? { ...h, usos: 0 } : h)) }, ...e.personajes.slice(1)] };
      const plan = prepararRecarga(gastado, [p.id], 'largo', () => 0.99);
      expect(plan.habilidades.some((x) => x.id === rasgo(e, nombre).id)).toBe(false);
      expect(plan.esperan).toEqual([expect.objectContaining({ id: rasgo(e, nombre).id })]);
    }
  });
  it('[2014] Benign Transposition vuelve al lanzar un conjuro de conjuración, y con otro no', () => {
    const e = alDia('clase:wizard', 6, 'subclase:wizard-conjuration'), p = e.personajes[0];
    const conjuro = (id: string, escuela: string): HabilidadPj => ({ id, nombre: id, tipo: 'conjuro', preparado: true, descripcion: '', conjuro: { nivel: 1, escuela } }) as unknown as HabilidadPj;
    const s: Estado = { ...e, personajes: [{ ...p, habilidades: [...p.habilidades!.map((h) => (h.nombre === 'Benign Transposition' ? { ...h, usos: 0 } : h)), conjuro('niebla', 'Conjuración'), conjuro('dardo', 'Evocación')] }, ...e.personajes.slice(1)] };
    expect(rasgo(lanzarConjuro(s, p.id, 'dardo', { nivel: 1 }), 'Benign Transposition').usos).toBe(0);
    expect(rasgo(lanzarConjuro(s, p.id, 'niebla', { nivel: 1 }), 'Benign Transposition').usos).toBe(1);
  });
});
