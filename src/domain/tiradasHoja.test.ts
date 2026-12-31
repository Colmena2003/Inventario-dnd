import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { total } from './dados';
import type { Edicion } from './ediciones';
import { hoja } from './hoja';
import { migrar } from './objetos';
import { avisosComunes, conEleccion, motivoAbrirHoja, ordenarHabilidades, prepararTiradaDeHoja, tiradasDeHoja, type ClaveTirada, type EleccionModo } from './tiradasHoja';
import type { Rol } from './roles';
import type { Estado, Personaje } from './tipos';

const e0: Estado = migrar(estadoInicial());
const DM: Rol = { tipo: 'dm' };
const conEdicion = (edicion: Edicion, cambio: Partial<Personaje> = {}): [Estado, Personaje] => {
  const p = { ...e0.personajes[0], edicion, condiciones: [], agotamiento: 0, ...cambio };
  return [{ ...e0, party: { ...e0.party, reglas: { ...e0.party.reglas, edicion } }, personajes: [p, ...e0.personajes.slice(1)] }, p];
};
const fila = (e: Estado, p: Personaje, clave: ClaveTirada) => tiradasDeHoja(e, p).find((f) => f.clave === clave)!;
/** Tira con esos resultados del d20, en orden. */
const tirar = (e: Estado, p: Personaje, clave: ClaveTirada, modo: EleccionModo, d20: number[], rol: Rol = { tipo: 'jugador', personajeId: p.id }) => {
  const cola = [...d20];
  return prepararTiradaDeHoja(e, p, fila(e, p, clave), modo, rol, (caras) => (caras === 20 ? cola.shift()! : 1));
};

describe.each(['2014', '2024'] as Edicion[])('tiradas de la hoja en el tablero, reglas de %s', (edicion) => {
  const [e, p] = conEdicion(edicion);
  const h = hoja(e, p);

  it('la hoja va con esa edición', () => expect(h.edicion).toBe(edicion));

  it('están la iniciativa, las 6 pruebas, las 6 salvaciones y las 18 habilidades, con los números de la hoja', () => {
    const l = tiradasDeHoja(e, p);
    expect(l.map((f) => f.grupo).filter((g) => g === 'habilidad')).toHaveLength(18);
    expect(l).toHaveLength(31);
    for (const f of l) {
      const [grupo, k] = f.clave.split(':') as [string, never];
      const v = grupo === 'iniciativa' ? h.iniciativa : grupo === 'prueba' ? h.pruebas[k] : grupo === 'salvacion' ? h.salvaciones[k] : h.habilidades[k];
      expect(f.valor.total, f.clave).toBe((v as { total: number }).total);
    }
  });

  it('normal: un d20 más el modificador', () => {
    const t = tirar(e, p, 'salvacion:sab', 'normal', [11, 3]);
    expect(t.dados.filter((d) => d.tipo === 'd20')).toHaveLength(1);
    expect(total(t)).toBe(11 + h.salvaciones.sab.total);
    expect(t).toMatchObject({ quien: p.id, motivo: 'Salvación de Sabiduría', sinCritico: true });
    expect(t.por).toBeUndefined();
  });

  it('ventaja: dos d20 y vale el mayor; desventaja: vale el menor', () => {
    const limpia = fila(e, p, 'salvacion:sab').valor;
    expect(limpia.vent ?? []).toEqual([]);
    expect(limpia.desv ?? []).toEqual([]);
    const v = tirar(e, p, 'salvacion:sab', 'ventaja', [4, 17]), d = tirar(e, p, 'salvacion:sab', 'desventaja', [4, 17]);
    expect([v.modo, total(v)]).toEqual(['ventaja', 17 + limpia.total]);
    expect([d.modo, total(d)]).toEqual(['desventaja', 4 + limpia.total]);
  });

  it('lo que afecta a todas las pruebas se avisa una vez, con sus causas juntas', () => {
    // «Poisoned: disadvantage on attack rolls and ability checks», igual en 2014 y 2024; las salvaciones, no
    const [en, pn] = conEdicion(edicion, { condiciones: ['Envenenado', 'Asustado'] });
    const l = avisosComunes(tiradasDeHoja(en, pn));
    expect(l).toHaveLength(1);
    expect(l[0].tipo).toBe('desv');
    expect(l[0].texto).toMatch(/^(Envenenado, Asustado|Asustado, Envenenado): las pruebas ya van con desventaja\.$/);
    expect(avisosComunes(tiradasDeHoja(e, p))).toEqual([]);
  });

  it('ventaja y desventaja a la vez se anulan, por muchas que haya de un lado', () => {
    const v = { ...fila(e, p, 'habilidad:sigilo').valor, vent: undefined, desv: ['Armadura', 'Envenenado'] };
    const t = prepararTiradaDeHoja(e, p, { ...fila(e, p, 'habilidad:sigilo'), valor: v }, 'ventaja', null, () => 10);
    expect(t.dados.filter((d) => d.tipo === 'd20')).toHaveLength(1);
    expect(t.modo ?? 'normal').toBe('normal');
    expect(conEleccion(v, 'normal')).toBe(v);
  });

  it('una condición cambia la tirada igual que la ficha: Envenenado da desventaja en las pruebas y no en las salvaciones', () => {
    const [e2, p2] = conEdicion(edicion, { condiciones: ['Envenenado'] });
    expect(tirar(e2, p2, 'habilidad:arcanos', 'normal', [15, 6]).modo).toBe('desventaja');
    expect(tirar(e2, p2, 'salvacion:sab', 'normal', [15, 6]).modo ?? 'normal').toBe('normal');
  });

  it(edicion === '2014' ? 'Agotamiento 1: desventaja en las pruebas y no en las salvaciones' : 'Agotamiento 1: −2 en pruebas y salvaciones, sin desventaja', () => {
    const [e2, p2] = conEdicion(edicion, { agotamiento: 1 });
    const con = hoja(e2, p2);
    const prueba = tirar(e2, p2, 'prueba:fue', 'normal', [15, 6]), salva = tirar(e2, p2, 'salvacion:sab', 'normal', [15, 6]);
    expect([prueba.modo ?? 'normal', salva.modo ?? 'normal']).toEqual([edicion === '2014' ? 'desventaja' : 'normal', 'normal']);
    expect(con.pruebas.fue.total - hoja(...conEdicion(edicion, { agotamiento: 0 })).pruebas.fue.total).toBe(edicion === '2014' ? 0 : -2);
    expect(total(salva)).toBe(15 + con.salvaciones.sab.total);
  });

  it('si la tira el Máster por él, consta; y según la regla de mesa, a la vista u oculta', () => {
    const t = tirar(e, p, 'habilidad:percepcion', 'normal', [10, 10], DM);
    expect(t).toMatchObject({ quien: p.id, por: 'dm' });
    expect(t.privada).toBeUndefined();
    const oculta: Estado = { ...e, party: { ...e.party, reglas: { ...e.party.reglas, mesa: { tiradasMaster: 'ocultas' } } } };
    expect(tirar(oculta, p, 'habilidad:percepcion', 'normal', [10, 10], DM).privada).toBe(true);
    // La regla es de las del Máster: la del jugador la ve la mesa
    expect(tirar(oculta, p, 'habilidad:percepcion', 'normal', [10, 10]).privada).toBeUndefined();
  });
});

it('las habilidades se ordenan por nombre, por característica o por la mejor', () => {
  const l = tiradasDeHoja(e0, e0.personajes[0]).filter((f) => f.grupo === 'habilidad');
  expect(ordenarHabilidades(l, 'nombre')[0].motivo).toBe('Acrobacias');
  expect(ordenarHabilidades(l, 'caracteristica')[0].motivo).toBe('Atletismo');
  const t = ordenarHabilidades(l, 'mejores').map((f) => f.valor.total);
  expect(t).toEqual([...t].sort((a, b) => b - a));
});

it('cada jugador abre su hoja, el Máster todas y el espectador ninguna', () => {
  const [a, b] = e0.personajes;
  expect(motivoAbrirHoja(e0, { tipo: 'jugador', personajeId: a.id }, a.id)).toBeNull();
  expect(motivoAbrirHoja(e0, { tipo: 'jugador', personajeId: a.id }, b.id)).toMatch(/solo puedes abrir tu hoja/);
  expect(motivoAbrirHoja(e0, DM, b.id)).toBeNull();
  expect(motivoAbrirHoja(e0, { tipo: 'espectador' }, a.id)).toMatch(/espectador/);
  expect(motivoAbrirHoja(e0, null, a.id)).not.toBeNull();
  expect(motivoAbrirHoja(e0, DM, 'nadie')).not.toBeNull();
});
