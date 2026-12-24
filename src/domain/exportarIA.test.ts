import { describe, expect, it } from 'vitest';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import type { EntradaCompendio } from './compendio';
import { exportarGrupo, exportarPersonaje, indiceTextos, nombreArchivoIA } from './exportarIA';
import { clases, heroe } from './heroePrueba';
import { hoja } from './hoja';
import { mediaFormula, poderDe, poderGrupo } from './poderGrupo';
import { DESCRIPCION_MAX } from './registro';
import type { Estado, HabilidadPj, Objeto, Personaje } from './tipos';

const TEXTOS = indiceTextos([...hechizos, ...dotes, ...clases] as unknown as EntradaCompendio[]);
const DM = { actor: 'DM', esDm: true, textos: TEXTOS, ahora: new Date(2026, 11, 24, 12).getTime() };
const con = (e: Estado, cambios: Partial<Personaje>): Estado => ({ ...e, personajes: [{ ...e.personajes[0], ...cambios }, ...e.personajes.slice(1)] });
const conHabilidades = (e: Estado, ...hs: HabilidadPj[]) => con(e, { habilidades: [...(e.personajes[0].habilidades ?? []), ...hs] });
const conObjetos = (e: Estado, ...os: (Partial<Objeto> & { id: string })[]): Estado =>
  ({ ...e, objetos: [...e.objetos, ...os.map((o) => ({ ...e.objetos[0], equipadoEn: null, dentroDe: undefined, propietario: { tipo: 'personaje' as const, id: e.personajes[0].id }, ...o }))] });
const uno = (e: Estado, op: Partial<typeof DM> = {}) => exportarPersonaje(e, e.personajes[0], { ...DM, ...op });
/** El trozo de un título hasta el siguiente de su mismo nivel. */
const parte = (t: string, titulo: string) => t.split(`\n## ${titulo}`)[1]?.split('\n## ')[0] ?? '';

const CASOS = [['2014', 'clase:cleric'], ['2024', 'clase:cleric-2024']] as const;

describe('Exportar un personaje para una IA', () => {
  it.each(CASOS)('lleva todos sus rasgos con su texto entero y sus números ya hechos (%s)', (ed, id) => {
    const e = heroe(id, 7);
    const p = e.personajes[0], h = hoja(e, p), t = uno(e);
    expect(t).toContain(`(${ed})`);
    for (const r of p.habilidades!) {
      expect(t, r.nombre).toContain(`### ${r.nombre}`);
      expect(t, r.nombre).toContain(r.descripcion!.trim().split('\n')[0]);
    }
    expect(t).toContain(`- CA ${h.ca.total} (`);
    expect(t).toContain(`PV: ${h.pvActual} de ${h.pvMax.total}`);
    expect(t).not.toMatch(/undefined|NaN|\[object/);
  });

  it('un rasgo que la ficha guardó cortado sale entero; uno escrito a mano se respeta; sin texto, se dice', () => {
    const largo = 'x'.repeat(DESCRIPCION_MAX + 500);
    const textos = new Map([['r:1', { texto: largo }]]);
    const h = (d?: string) => conHabilidades(heroe('clase:fighter-2024', 1), { id: 'r', nombre: 'Rasgo largo', tipo: 'dote', compendioId: 'r:1', descripcion: d });
    expect(uno(h(largo.slice(0, DESCRIPCION_MAX)), { textos })).toContain(largo);
    expect(uno(h('A mi manera'), { textos })).not.toContain('xxxx');
    expect(uno(h(undefined), { textos })).toContain(largo);
    expect(parte(uno(conHabilidades(heroe('clase:fighter-2024', 1), { id: 'r', nombre: 'Rasgo mudo', tipo: 'dote' })), 'Dotes')).toContain('La ficha no guarda su texto');
  });

  it('un conjuro oficial va con sus datos y sin descripción; uno casero o con el texto cambiado, con ella', () => {
    const bola = (hechizos as unknown as EntradaCompendio[]).find((x) => x.nombre === 'Fireball')!;
    const base: HabilidadPj = { id: 'c1', nombre: 'Fireball', compendioId: bola.id, descripcion: bola.descripcion.slice(0, DESCRIPCION_MAX), conjuro: { nivel: 3 } as HabilidadPj['conjuro'], preparado: true };
    const e = (h: HabilidadPj) => parte(uno(conHabilidades(heroe('clase:wizard-2024', 5), h)), 'Conjuros');
    const frase = bola.descripcion.slice(0, 60);
    expect(e(base)).toContain('- Fireball: PREPARADO');
    expect(e(base)).not.toContain(frase);
    expect(e({ ...base, descripcion: 'En esta mesa, hiela.' })).toContain('Texto cambiado en esta campaña: En esta mesa, hiela.');
    expect(e({ ...base, id: 'c2', nombre: 'Rayo de queso', compendioId: undefined, descripcion: 'Un rayo de queso fundido.' })).toContain('Un rayo de queso fundido.');
  });

  it('salen todos los objetos, y solo los equipados con descripción', () => {
    const e = conObjetos(heroe('clase:fighter-2024', 3),
      { id: 'x1', nombre: 'Capa puesta', descripcion: 'Texto de la capa', equipadoEn: { ranura: 'capa', indice: 0 } },
      { id: 'x2', nombre: 'Vara guardada', descripcion: 'Texto de la vara', cantidad: 2 });
    const t = uno(e);
    expect(parte(t, 'Objetos equipados')).toContain('Texto de la capa');
    expect(parte(t, 'Lo demás que lleva')).toContain('- 2 × Vara guardada');
    expect(t).not.toContain('Texto de la vara');
  });

  it('un jugador no ve lo que no debe: sin identificar, y la bolsa privada de otro', () => {
    const e = conObjetos(heroe('clase:fighter-2024', 3), { id: 'x1', nombre: 'Anillo raro', acceso: 'limitado', rareza: 'legendario', efectos: 'Tres deseos', equipadoEn: { ranura: 'anillo', indice: 0 } });
    const t = uno(e, { actor: e.personajes[0].nombre, esDm: false });
    expect(t).toContain('Anillo raro (sin identificar)');
    expect(t).not.toContain('Tres deseos');
    expect(uno(e)).toContain('Tres deseos');
    const bolsa = conObjetos(heroe('clase:fighter-2024', 3),
      { id: 'b1', nombre: 'Zurrón', contenedor: {} as Objeto['contenedor'], privadaPara: e.personajes[1].id }, { id: 'b2', nombre: 'Carta secreta', dentroDe: 'b1' });
    expect(uno(bolsa)).toContain('bolsa privada, no se ve lo que hay dentro');
    expect(uno(bolsa)).not.toContain('Carta secreta');
  });

  it('un personaje de hace meses, sin rasgos ni edición, no lo rompe', () => {
    const e = con(heroe('clase:fighter', 2), { habilidades: undefined, edicion: undefined, px: undefined, efectos: undefined });
    expect(uno(e, { textos: undefined })).not.toMatch(/undefined|NaN/);
  });
});

describe('Exportar el grupo para el Máster', () => {
  it('va delante su poder y detrás la ficha de cada uno que juega', () => {
    const e = heroe('clase:cleric-2024', 7), van = e.personajes.slice(0, 2), t = exportarGrupo(e, van, DM);
    expect(t.indexOf('# PODER DEL GRUPO')).toBeLessThan(t.indexOf(`\n# ${van[0].nombre}`));
    for (const p of van) expect(t).toContain(`\n# ${p.nombre}`);
    expect(t).not.toContain(`\n# ${e.personajes[2].nombre}`);
    expect(t).not.toMatch(/undefined|NaN|\[object/);
  });

  it('las cuentas de dificultad son las de las dos ediciones', () => {
    const e = heroe('clase:cleric-2024', 5), cuatro = Array.from({ length: 4 }, (_, i) => ({ ...e.personajes[0], id: i ? `c${i}` : e.personajes[0].id }));
    const t = exportarGrupo({ ...e, personajes: cuatro }, cuatro, DM);
    // Cuatro de nivel 5. DMG 2014: 250, 500, 750 y 1100 cada uno. DMG 2024: 500, 750 y 1100
    expect(t).toMatch(/2014.*1000.*2000.*3000.*4400/);
    expect(t).toMatch(/2024.*2000.*3000.*4400/);
  });

  it.each([['clase:paladin', 'Lay on Hands'], ['clase:paladin-2024', 'Lay On Hands'], ['clase:cleric-2024', 'Channel Divinity'], ['clase:fighter', 'Second Wind']])('cuenta quién puede curar por sus rasgos: %s', (id, rasgo) => {
    const e = heroe(id, 3);
    expect(poderDe(e, e.personajes[0]).cura.map((x) => x.toLowerCase())).toContain(rasgo.toLowerCase());
  });

  it('un guerrero de 5 pega dos veces, y el poder del grupo suma el de todos', () => {
    expect(mediaFormula('2d6+3')).toBe(10);
    const e = heroe('clase:fighter-2024', 5), g = poderGrupo(e, e.personajes.slice(0, 2));
    expect(g.cada[0].ataques).toBe(2);
    expect(g.pvMax).toBe(g.cada[0].pvMax + g.cada[1].pvMax);
    expect(g.porTurno).toBeCloseTo(g.cada[0].porTurno + g.cada[1].porTurno);
  });
});

it('el nombre del archivo sirve en cualquier ordenador', () => {
  expect(nombreArchivoIA('Nerys Valtëa: «la Roja»', DM.ahora)).toBe('cofre-nerys-valtea-la-roja-2026-12-24.txt');
  expect(nombreArchivoIA('¿?', DM.ahora)).toBe('cofre-personaje-2026-12-24.txt');
});
