import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import hechizos from '../data/compendio/hechizos.json';
import type { EntradaClase, EntradaConjuro } from './compendio';
import { conConjurosDeSubclase, conjuroPorNombre, conjurosDeFrase, listaAmpliada, siemprePreparados, tablasDeConjuros } from './conjurosSubclase';
import { REGLAS_TEXTO, rasgoDeOpcionTexto } from './decisiones';
import type { HabilidadPj, Personaje } from './tipos';

const lista = clases as unknown as EntradaClase[];
const conjuros14 = (hechizos as unknown as EntradaConjuro[]).filter((x) => x.version === '2014');
const sub = (clase: string, nombre: RegExp) => lista.find((c) => c.id === clase)!.subclases!.find((s) => nombre.test(s.nombre))!;
const nombres = (l: EntradaConjuro[]) => l.map((x) => x.nombre);

describe('tablas de conjuros de las subclases', () => {
  it('lee la tabla con su título, sus filas y las líneas que ocupa', () => {
    const t = tablasDeConjuros('Texto.\n\nFiend Expanded Spells\nSpell Level | Spells\n1st | burning hands, command\n2nd | blindness/deafness, scorching ray\n\nOtro párrafo.');
    expect(t).toEqual([{ titulo: 'Fiend Expanded Spells', ampliada: true, columna: 'Spell', filas: [{ nivel: 1, nombres: ['burning hands', 'command'] }, { nivel: 2, nombres: ['blindness/deafness', 'scorching ray'] }], desde: 2, hasta: 5 }]);
    expect(tablasDeConjuros('Life Domain Spells\nCleric Level | Spells\n1st | bless, cure wounds')[0].ampliada).toBe(false);
  });

  it('el Fiend de 2014 amplía la lista del brujo hasta el nivel de conjuro que alcanza', () => {
    const l = nombres(listaAmpliada(conjuros14, sub('clase:warlock', /Fiend/), 5, 3));
    expect(l).toEqual(expect.arrayContaining(['Burning Hands', 'Command', 'Blindness/Deafness', 'Scorching Ray', 'Fireball', 'Stinking Cloud']));
    expect(l).not.toContain('Fire Shield');
    expect(siemprePreparados(conjuros14, sub('clase:warlock', /Fiend/), 5)).toEqual([]);
  });

  it('el dominio de la Vida da sus conjuros siempre preparados según el nivel de clérigo', () => {
    const l = nombres(siemprePreparados(conjuros14, sub('clase:cleric', /Life/), 3));
    expect(l).toEqual(expect.arrayContaining(['Bless', 'Cure Wounds', 'Lesser Restoration', 'Spiritual Weapon']));
    expect(l).not.toContain('Revivify');
    expect(listaAmpliada(conjuros14, sub('clase:cleric', /Life/), 3, 2)).toEqual([]);
  });

  it('encuentra el conjuro sin importar mayúsculas ni barras', () => {
    expect(conjuroPorNombre(conjuros14, 'blindness/deafness')?.nombre).toBe('Blindness/Deafness');
  });
});

describe('conConjurosDeSubclase: los siempre preparados llegan a la ficha', () => {
  const conjuros24 = (hechizos as unknown as EntradaConjuro[]).filter((x) => x.version === '2024');
  const cat14 = { edicion: '2014' as const, clases: lista, conjuros: conjuros14 };
  const cat24 = { edicion: '2024' as const, clases: lista, conjuros: conjuros24 };
  const ids = () => { let n = 0; return () => `h${++n}`; };
  const pj = (clases: Personaje['clases'], habilidades: HabilidadPj[] = []) => ({ id: 'p', nombre: 'X', clases, habilidades } as unknown as Personaje);
  const vida = sub('clase:cleric', /Life/);

  it('[5e] el clérigo de la Vida los tiene preparados y marcados por su dominio, sin ocupar cupo', () => {
    const p = conConjurosDeSubclase(cat14, pj([{ clase: 'Clérigo', nivel: 3, subclase: vida.nombre, subclaseId: vida.id }]), ids());
    const bless = p.habilidades!.find((h) => h.nombre === 'Bless')!;
    expect(bless).toMatchObject({ preparado: true, origen: vida.id, fuente: { tipo: 'subclase', nombre: vida.nombre } });
    expect(p.habilidades!.map((h) => h.nombre)).toEqual(expect.arrayContaining(['Cure Wounds', 'Lesser Restoration', 'Spiritual Weapon']));
    expect(p.habilidades!.some((h) => h.nombre === 'Revivify')).toBe(false);
  });

  it('si ya lo había elegido a mano, lo marca en vez de duplicarlo, y repetirlo no cambia nada', () => {
    const elegido = { id: 'b', nombre: 'Bless', tipo: 'conjuro', compendioId: conjuroPorNombre(conjuros14, 'bless')!.id, conjuro: { nivel: 1 } } as HabilidadPj;
    const p = conConjurosDeSubclase(cat14, pj([{ clase: 'Clérigo', nivel: 1, subclase: vida.nombre, subclaseId: vida.id }], [elegido]), ids());
    expect(p.habilidades!.filter((h) => h.nombre === 'Bless')).toHaveLength(1);
    expect(p.habilidades!.find((h) => h.id === 'b')).toMatchObject({ preparado: true, fuente: { tipo: 'subclase' } });
    expect(conConjurosDeSubclase(cat14, p, ids())).toBe(p);
  });

  it('al cambiar de subclase se van los de la anterior', () => {
    const p = conConjurosDeSubclase(cat14, pj([{ clase: 'Clérigo', nivel: 1, subclase: vida.nombre, subclaseId: vida.id }]), ids());
    const sin = conConjurosDeSubclase(cat14, { ...p, clases: [{ clase: 'Clérigo', nivel: 1 }] }, ids());
    expect(sin.habilidades!.some((h) => h.fuente)).toBe(false);
  });

  it('[5e] también el juramento del paladín', () => {
    const dev = sub('clase:paladin', /Devotion/);
    const p = conConjurosDeSubclase(cat14, pj([{ clase: 'Paladín', nivel: 3, subclase: dev.nombre, subclaseId: dev.id }]), ids());
    expect(p.habilidades!.map((h) => h.nombre)).toEqual(expect.arrayContaining(['Protection from Evil and Good', 'Sanctuary']));
  });

  it('[5.5e] los rasgos de clase que lo dicen en una frase, con sus lanzamientos gratis', () => {
    const p = conConjurosDeSubclase(cat24, pj([{ clase: 'Explorador', nivel: 1 }]), ids());
    expect(p.habilidades!.find((h) => h.nombre === "Hunter's Mark")).toMatchObject({
      preparado: true, fuente: { tipo: 'clase' }, usosGratis: true, usosMax: 2, usos: 2, recarga: 'Descanso largo',
    });
    const paladin = conConjurosDeSubclase(cat24, pj([{ clase: 'Paladín', nivel: 5 }]), ids());
    expect(paladin.habilidades!.map((h) => h.nombre)).toEqual(expect.arrayContaining(['Divine Smite', 'Find Steed']));
    expect(conjurosDeFrase(conjuros24, 'You have mastered it. You always have certain spells prepared.').fichas).toEqual([]);
  });

  it('[2024] Conjuros del vestigio: los del dominio elegido, por nivel de brujo; sin elegir, ninguno', () => {
    const vestigio = sub('clase:warlock-2024', /Vestige/);
    const regla = REGLAS_TEXTO.find((r) => r.sub === vestigio.id && r.rasgo === 'Vestige Spells')!;
    expect(regla.opciones).toEqual(['Life', 'Light', 'Trickery', 'War']);
    const brujo = (nivel: number, h: HabilidadPj[]) => conConjurosDeSubclase(cat24, pj([{ clase: 'Brujo', nivel, subclase: vestigio.nombre, subclaseId: vestigio.id }], h), ids());
    const guerra = rasgoDeOpcionTexto(vestigio, regla, 'War', 'v')!;
    const nombres = (p: Personaje) => p.habilidades!.filter((h) => h.origen === vestigio.id).map((h) => h.nombre).sort();
    expect(nombres(brujo(3, [guerra]))).toEqual(['Guiding Bolt', 'Magic Weapon', 'Shield of Faith', 'Spiritual Weapon']);
    expect(nombres(brujo(5, [guerra]))).toHaveLength(6);
    expect(nombres(brujo(3, [rasgoDeOpcionTexto(vestigio, regla, 'Life', 'v')!]))).toContain('Bless');
    expect(nombres(brujo(3, []))).toEqual([]);
  });
});
