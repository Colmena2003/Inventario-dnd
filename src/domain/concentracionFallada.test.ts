// La concentración fallada espera si quien se concentra tiene con qué evitarlo, y los atajos salen en lo último del registro.
import { describe, expect, it } from 'vitest';
import magicos from '../data/compendio/magicos.json';
import { accion, aplicarAccion, type CuerpoAccion } from './acciones';
import { ajustarEnRegistro, esReciente } from './ajustesTirada';
import { objetoDeEntrada, type EntradaObjeto } from './compendio';
import { concentracionFallada, remediosConcentracion } from './concentracionFallada';
import { crearTirada, ESTILO_DM, type Tirada } from './dados';
import type { Edicion } from './ediciones';
import { heroe } from './heroePrueba';
import { crearEntrada } from './registro';
import type { Estado } from './tipos';
import { concentracionDe } from './uso';

const TODO = magicos as unknown as (EntradaObjeto & { version: Edicion })[];
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, { rol: { tipo: 'jugador', personajeId: e.personajes[0].id }, actor: 'X' }));
/** Un mago concentrado en Bless, con ese objeto, que falla la salvación con un 5. */
function mesa(nombre?: string, ed: Edicion = '2024') {
  const e0 = heroe(ed === '2024' ? 'clase:wizard-2024' : 'clase:wizard', 5), id = e0.personajes[0].id;
  const o = nombre ? [{ ...objetoDeEntrada(TODO.find((x) => x.nombre === nombre && x.version === ed)!, { tipo: 'personaje', id }), id: 'o1', sintonizado: true, funcionaSinEquipar: true }] : [];
  const bless = { id: 'b', nombre: 'Bless', lanzadorId: id, concentracion: true, modificadores: [], duracion: { tipo: 'indefinida' } };
  const e = { ...e0, registro: [], objetos: o, personajes: e0.personajes.map((p, i) => ({ ...p, inspiracion: false, efectos: i ? [] : [bless] })) } as unknown as Estado;
  const t: Tirada = { ...crearTirada({ quien: id, nombre: 'X', estilo: ESTILO_DM, seleccion: { d20: 1 }, modificador: 0, motivo: 'Concentración en Bless · salvación de CON' }), dados: [{ tipo: 'd20', valor: 5 }], modificador: 0 };
  const entrada = crearEntrada({ autor: 'X', quien: id, tipo: 'tirada', tirada: t, concentracion: { conjuro: 'Bless', cd: 10 } });
  return { id, t, e, entrada, falla: { ...e, registro: [entrada] } as Estado };
}

describe('Concentración fallada', () => {
  it.each([['Mind Sharpener', '2024'], ["Scholar's Anchoring Bangle", '2024']] as const)('%s: la supera, con su reacción y su uso', (n, ed) => {
    const { id, falla } = mesa(n, ed), f = concentracionFallada(falla, id)!;
    expect(f.remedios.map((a) => a.ajuste(0))).toEqual([{ tipo: 'sumar', n: 5 }]);
    expect(f.remedios[0].uso.reaccion).toBe(true);
    const r = hacer(falla, { tipo: 'ajustar-tirada', entradaId: f.entradaId, ajuste: f.remedios[0].ajuste(0), origen: n, autor: 'X', atajo: f.remedios[0].uso });
    expect(concentracionFallada(r, id)).toBeNull();
    expect(concentracionDe(r, id)).toBe('Bless');
    expect(r.objetos[0].cargas ?? r.objetos[0].habilidades![0].usos).toBe((falla.objetos[0].cargas ?? 1) - 1);
  });
  it('esos objetos no sirven en otra salvación, y sin nada no hay remedio', () => {
    const { e, id, t } = mesa('Mind Sharpener');
    expect(remediosConcentracion(e, id, t, 10)).toHaveLength(1);
    const s = mesa();
    expect(remediosConcentracion(s.e, s.id, s.t, 10)).toEqual([]);
  });
  it('perderla, o lanzar otro conjuro, la cierra', () => {
    const { id, falla } = mesa('Mind Sharpener');
    expect(concentracionFallada(hacer(falla, { tipo: 'terminar-concentracion', personajeId: id }), id)).toBeNull();
    const otra = crearEntrada({ autor: 'X', quien: id, tipo: 'lanzamiento', lanzamiento: { nombre: 'Bless', concentracion: true } as never });
    expect(concentracionFallada({ ...falla, registro: [otra, ...falla.registro!] }, id)).toBeNull();
  });
  it('también la que se le pidió a su jugador', () => {
    const { id, e, t } = mesa('Mind Sharpener');
    const pedida = crearEntrada({ autor: 'DM', quien: 'dm', tipo: 'pedida', que: { tipo: 'salvacion', car: 'con' }, cd: 10, a: [id], concentracion: 'Bless', respuestas: { [id]: { tirada: t, total: 5 } } });
    const x = { ...e, registro: [pedida] } as Estado, f = concentracionFallada(x, id)!;
    const r = ajustarEnRegistro(x, { entradaId: f.entradaId, ajuste: { tipo: 'sumar', n: 5 }, origen: 'Mind Sharpener', autor: 'X' });
    expect(concentracionFallada(r, id)).toBeNull();
    expect(r.registro![0]).toMatchObject({ respuestas: { [id]: { total: 10 } } });
  });
});

it('los atajos salen en las 15 últimas entradas del registro, por largo que sea', () => {
  const registro = Array.from({ length: 60 }, (_, i) => ({ id: `r${i}` })) as never;
  expect([0, 14, 15, 59].map((i) => esReciente({ registro }, `r${i}`))).toEqual([true, true, false, false]);
  expect(esReciente({ registro }, 'nada')).toBe(false);
});
