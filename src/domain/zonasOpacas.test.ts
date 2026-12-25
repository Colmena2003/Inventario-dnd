// Las zonas de conjuro en las que no se ve, lanzadas por el reductor con el texto de cada edición: quién ve a quién, con qué se
// salva, el área que crece con el espacio y las sombras de quien ve a través de su propia oscuridad.
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import opciones from '../data/compendio/opciones.json';
import { aplicarAccion } from './acciones';
import { alcanceDe } from './alcances';
import { contraObjetivo } from './apuntar';
import type { Plantilla } from './areasMesa';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { CONJUROS_PAGADOS, comoPagado, veSuOscuridad } from './conjurosPagados';
import { conAreaDeEspacio } from './espacioMayor';
import { heroe } from './heroePrueba';
import { prepararLanzamiento } from './lanzamiento';
import type { Criatura, Estado, HabilidadPj } from './tipos';
import { leVe } from './visionMesa';
import { zonaOpaca } from './zonasOpacas';

type Ed = '2014' | '2024';
const EDS: Ed[] = ['2014', '2024'];
const todos = hechizos as unknown as EntradaConjuro[];
const de = (nombre: string, ed: Ed) => todos.find((x) => x.nombre === nombre && x.version === ed)!;
const conjuro = (nombre: string, ed: Ed) => rasgoDeEntrada(de(nombre, ed), nombre);
const NIEBLA: Plantilla = { forma: 'circulo', c: { x: 10.5, y: 0.5 }, r: 3 };

/** Quien lanza en x=0; el lobo «a» en x=10 (dentro de la zona) y «b» en x=20 (al otro lado). */
function mesa(ed: Ed, sabe: HabilidadPj[], sentidos = '', rasgo?: string): Estado {
  const e0 = heroe(ed === '2024' ? 'clase:wizard-2024' : 'clase:wizard', 20);
  const c = { id: 'c1', nombre: 'Bicho', sentidos, habilidades: rasgo ? [{ id: 'h', nombre: "Devil's Sight", tipo: 'pasiva', descripcion: rasgo }] : [], creada: 1, actualizada: 1 } as unknown as Criatura;
  return {
    ...e0, party: { ...e0.party, reglas: { ...e0.party?.reglas, edicion: ed } }, registro: [], bestiario: [c],
    personajes: e0.personajes.slice(0, 1).map((p) => ({ ...p, agotamiento: 0, espaciosUsados: [], efectos: [], condiciones: [], habilidades: sabe })),
    instancias: ['a', 'b'].map((id) => ({ id, nombre: id, criaturaId: 'c1', pvActual: 50, pvMax: 50, condiciones: [], creada: 0 })),
    escenas: [{ id: 's', nombre: 's' }],
    fichas: [[e0.personajes[0].id, 0], ['a', 10], ['b', 20]].map(([actorId, x]) => ({ id: `f-${actorId}`, escenaId: 's', actorId, x, y: 0 })),
  } as unknown as Estado;
}
function lanza(e: Estado, nombre: string, nivel: number, plantilla: Plantilla = NIEBLA): Estado {
  const p = e.personajes[0], h = p.habilidades!.find((y) => y.nombre === nombre) as HabilidadPj;
  const r = prepararLanzamiento(e, { lanzadorId: p.id, hechizo: h, nivel, objetivos: [], area: { escenaId: 's', plantilla, color: '#fff' } }, () => 1);
  if (!r.ok) throw new Error(r.motivo);
  return aplicarAccion(e, { tipo: 'lanzar-hechizo', plan: r.plan, id: r.plan.id, fecha: 1, quien: { rol: { tipo: 'dm' }, actor: 'DM' } } as never);
}
const yo = (e: Estado) => e.personajes[0].id;
const contra = (e: Estado, quien: string, a: string) => contraObjetivo(e, a, { cac: false, atacante: quien, escenaId: 's' });

it('cada zona de la tabla dice en su texto que no se ve', () => {
  for (const x of todos.filter((y) => zonaOpaca(y.nombre))) expect(x.descripcion, `${x.nombre} ${x.version}`).toMatch(/heavily obscured|can't see through|blinded|opaque|blocks line of sight/i);
  // Y no falta ninguna que lo diga de su área (Storm of Vengeance, desde el quinto asalto; Pyrotechnics, solo el humo)
  const faltan = todos.filter((y) => !zonaOpaca(y.nombre) && /area[^.]{0,30} is heavily obscured|(?:cloud|sphere) is heavily obscured|wall (?:is opaque|blocks line of sight)/i.test(y.descripcion ?? '')).map((y) => y.nombre);
  expect([...new Set(faltan)].sort().join()).toBe('Pyrotechnics,Storm of Vengeance');
});

describe.each(EDS)('Fog Cloud y Darkness (%s)', (ed) => {
  it('dentro no se ve ni se es visto, y a través tampoco: ventaja y desventaja a la vez', () => {
    for (const n of ['Fog Cloud', 'Darkness']) {
      const e = lanza(mesa(ed, [conjuro(n, ed)]), n, 2);
      for (const otro of ['a', 'b']) {
        const r = contra(e, yo(e), otro);
        expect(r.desv.join(), n).toContain('no ve a');
        expect(r.vent.join(), n).toContain('no le ve');
        expect(leVe(e, otro, yo(e))).toBe(false);
      }
    }
  });
  it('fuera de la niebla se ven como siempre, y al acabar el conjuro también', () => {
    const e = lanza(mesa(ed, [conjuro('Fog Cloud', ed)]), 'Fog Cloud', 1, { forma: 'circulo', c: { x: 10.5, y: 12 }, r: 4 });
    expect(contra(e, yo(e), 'b')).toMatchObject({ vent: [], desv: [] });
    const f = lanza(mesa(ed, [conjuro('Fog Cloud', ed)]), 'Fog Cloud', 1);
    expect(leVe({ ...f, personajes: f.personajes.map((p) => ({ ...p, efectos: [] })) }, 'a', yo(f))).toBe(true);
  });
  it('la vista ciega vale en las dos; la visión verdadera y la de los diablos, solo en la oscuridad mágica; la visión en la oscuridad, en ninguna', () => {
    const ve = (n: string, sentidos: string, rasgo?: string) => { const e = lanza(mesa(ed, [conjuro(n, ed)], sentidos, rasgo), n, 2); return leVe(e, 'a', yo(e)); };
    expect([ve('Fog Cloud', 'blindsight 60 ft.'), ve('Darkness', 'blindsight 60 ft.')]).toEqual([true, true]);
    expect([ve('Fog Cloud', 'truesight 120 ft.'), ve('Darkness', 'truesight 120 ft.')]).toEqual([false, true]);
    expect([ve('Fog Cloud', 'darkvision 120 ft.'), ve('Darkness', 'darkvision 120 ft.')]).toEqual([false, false]);
    const diablo = "Magical darkness doesn't impede the devil's darkvision.";
    expect([ve('Fog Cloud', 'darkvision 120 ft.', diablo), ve('Darkness', 'darkvision 120 ft.', diablo)]).toEqual([false, true]);
  });
  it("Devil's Sight del brujo: ve en la oscuridad mágica a 120 pies y ataca con ventaja", () => {
    const o = (opciones as unknown as { nombre: string; version: string; descripcion: string }[]).find((x) => x.nombre === "Devil's Sight" && x.version === ed)!;
    expect(o.descripcion).toMatch(/both magical and nonmagical/);
    const e = lanza(mesa(ed, [conjuro('Darkness', ed), { id: 'd', nombre: "Devil's Sight", descripcion: o.descripcion } as HabilidadPj]), 'Darkness', 2);
    expect(contra(e, yo(e), 'a')).toMatchObject({ desv: [] });
    expect(contra(e, yo(e), 'a').vent.join()).toContain('no le ve');
  });
  it('con más espacio, la niebla ocupa más: 20 pies por nivel', () => {
    const a = (nombre: string, n: number) => conAreaDeEspacio(nombre, alcanceDe(de(nombre, ed).conjuro, de(nombre, ed).descripcion), n).area?.pies;
    expect([a('Fog Cloud', 1), a('Fog Cloud', 3)]).toEqual([20, 60]);
    expect([a('Confusion', 4), a('Confusion', 6)]).toEqual([10, 20]);
    expect(a('Darkness', 5)).toBe(15);
  });
  it('el muro de fuego tapa a quien está al otro lado, no a quien está en el mismo', () => {
    const e = lanza(mesa(ed, [conjuro('Wall of Fire', ed)]), 'Wall of Fire', 4, { forma: 'linea', o: { x: 15, y: -5 }, d: { x: 0, y: 1 }, largo: 12, ancho: 1 });
    expect([leVe(e, yo(e), 'a'), leVe(e, yo(e), 'b')]).toEqual([true, false]);
  });
});

it('quien paga la oscuridad con sus sombras ve a través de ella; con un espacio, no', () => {
  const pagado = (ed: Ed, rasgo: string, clase: string) => comoPagado(conjuro('Darkness', ed), CONJUROS_PAGADOS.find((x) => x.rasgo === rasgo && x.de.includes(clase))!);
  const hechicero = pagado('2014', 'Eyes of the Dark', 'sorcerer'), monje24 = pagado('2024', 'Darkness', 'monk'), monje14 = pagado('2014', 'Shadow Arts', 'monk');
  expect([hechicero, monje24, monje14, conjuro('Darkness', '2014')].map(veSuOscuridad)).toEqual([true, true, false, false]);
});

it('[2014] Shadow of Moil: «heavily obscured to others», él sí ve; resiste el radiante y no tira daño al lanzarlo', () => {
  const e = lanza(mesa('2014', [conjuro('Shadow of Moil', '2014')]), 'Shadow of Moil', 4);
  expect(leVe(e, 'a', yo(e))).toBe(false);
  expect(leVe(e, yo(e), 'a')).toBe(true);
  expect(contra(e, 'a', yo(e)).desv.join()).toContain('no ve a');
  expect(e.personajes[0].efectos![0].modificadores).toContainEqual({ objetivo: 'resistencia', texto: 'radiante' });
});
