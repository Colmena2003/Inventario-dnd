import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import clases from '../data/compendio/clases.json';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { constelacionDe, costeDeRasgo, EFECTO_MAR, EFECTO_SIMBIOTICA, ID_FLECHA, rasgoCirculo } from './circulosDruida';
import { conjurosDeObjetos, rasgoDe } from './conjurosObjeto';
import type { Edicion } from './ediciones';
import { usosFormaDe } from './formasDruida';
import { hoja, salvacionConcentracion } from './hoja';
import { migrar } from './objetos';
import { agotado, prepararRasgo, recetaDe, type EleccionRasgo } from './rasgosAuto';
import { crearEntrada } from './registro';
import type { Estado, HabilidadPj, Personaje } from './tipos';
import { esAccionDeBarra } from './barraMano';
import { lucesDeActor } from './vision';

const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const PJ = migrar(estadoInicial()).personajes[0].id;
const WS: HabilidadPj = { id: 'ws', nombre: 'Wild Shape' };

/** Un druida de ese círculo con el rasgo tal cual sale del compendio (sin coste ni usos). */
function druida(ed: Edicion, nivel: number, subclase: string, rasgos: string[], extra: Partial<Personaje> = {}): Estado {
  const e = migrar(estadoInicial());
  const p = { ...e.personajes[0], edicion: ed, clases: [{ clase: 'Druida', nivel, subclase }], fue: 10, des: 10, con: 10, int: 10, sab: 16, car: 10, pvMax: 40, pvActual: 40, condiciones: [], agotamiento: 0, efectos: [], habilidades: [WS, ...rasgos.map((nombre) => ({ id: nombre, nombre }))], ...extra } as Personaje;
  return { ...e, encuentro: undefined, objetos: [], personajes: [p, ...e.personajes.slice(1)] };
}
const yo = (e: Estado) => e.personajes.find((p) => p.id === PJ)!;
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm));
const receta = (e: Estado, id: string) => recetaDe(e, yo(e), yo(e).habilidades!.find((h) => h.id === id)!)!;
function usar(e: Estado, id: string, el: Partial<EleccionRasgo> = {}, cara = 3) {
  const r = prepararRasgo(e, { personajeId: PJ, habilidadId: id, ...el }, {}, () => cara);
  if (!r.ok) throw new Error(r.motivo);
  return { plan: r.plan, e: hacer(e, { tipo: 'usar-rasgo', plan: r.plan, entrada: crearEntrada({ autor: 'x', quien: PJ, tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta }) }) };
}

describe('rasgos de círculo que gastan Forma salvaje', () => {
  it('reconoce los del compendio, cada uno con su acción, y van en la barra', () => {
    const nombres = new Set<string>();
    (function mira(o: unknown) {
      if (Array.isArray(o)) { o.forEach(mira); return; }
      if (!o || typeof o !== 'object') return;
      const x = o as HabilidadPj;
      if (typeof x.nombre === 'string' && /(expend|spend)[^.]*\b(use|uses) of (your|the) Wild Shape/i.test(x.descripcion ?? '')) nombres.add(x.nombre);
      Object.values(o).forEach(mira);
    })(clases);
    for (const n of ['Starry Form', 'Symbiotic Entity', 'Wrath of the Sea', 'Summon Wildfire Spirit', "Land's Aid", "Nature's Sanctuary", 'Wild Companion']) {
      expect(nombres, n).toContain(n);
      const h = { id: n, nombre: n, descripcion: 'expend a use of your Wild Shape' };
      expect(rasgoCirculo(h), n).not.toBeNull();
      expect(costeDeRasgo(h), n).toMatch(/acción/i);
      expect(esAccionDeBarra(h), n).toBe(true);
    }
    expect(rasgoCirculo({ nombre: "Nature's Sanctuary", descripcion: 'creatures of the natural world sense your connection' })).toBeNull();
  });
});

describe('Forma estelar', () => {
  const est = (nivel: number, ed: Edicion = '2024') => druida(ed, nivel, 'Circle of the Stars', ['Starry Form']);

  it('elige constelación, gasta un uso de Forma salvaje, da luz y dura 10 minutos', () => {
    const e0 = est(3);
    expect(receta(e0, 'Starry Form').opciones!.map((o) => o.id)).toEqual(['arquero', 'caliz', 'dragon']);
    const { e } = usar(e0, 'Starry Form', { opcion: 'arquero' });
    expect(usosFormaDe(e, yo(e))).toBe(1);
    expect(constelacionDe(yo(e))).toMatchObject({ id: 'arquero', efecto: { duracion: { segundos: 600 } } });
    expect(lucesDeActor(e, PJ)).toContainEqual(expect.objectContaining({ brillante: 10, tenue: 20 }));
  });

  it('Arquero: da la Flecha luminosa mientras dura', () => {
    const { e } = usar(est(3), 'Starry Form', { opcion: 'arquero' });
    expect(conjurosDeObjetos(e, yo(e)).map((h) => h.id)).toContain(ID_FLECHA);
    expect(rasgoDe(e, yo(e), ID_FLECHA)?.tiradas?.[1]).toMatchObject({ formula: '1d8', etiqueta: 'radiante' });
    const fin = hacer(e, { tipo: 'quitar-efecto', personajeId: PJ, efectoId: constelacionDe(yo(e))!.efecto.id });
    expect(conjurosDeObjetos(fin, yo(fin))).toEqual([]);
  });

  it('Cáliz: cura 1d8 + SAB sin gastar uso ni acción, aunque no queden usos', () => {
    let { e } = usar(est(3), 'Starry Form', { opcion: 'caliz' });
    e = { ...e, personajes: e.personajes.map((p) => (p.id === PJ ? { ...p, pvActual: 20, habilidades: p.habilidades!.map((h) => (h.id === 'ws' ? { ...h, usos: 0 } : h)) } : p)) };
    const r = receta(e, 'Starry Form');
    expect(agotado(yo(e).habilidades![1], r)).toBe(false);
    const c = usar(e, 'Starry Form', { opcion: 'caliz-cura', objetivoId: PJ }, 5);
    expect(yo(c.e).pvActual).toBe(28);
    expect(c.plan.sinAccion).toBe(true);
    expect(() => usar(e, 'Starry Form', { opcion: 'dragon' })).toThrow();
  });

  it('Dragón: el d20 no baja de 10 en INT, SAB y concentración, y no en lo demás', () => {
    const { e } = usar(est(3), 'Starry Form', { opcion: 'dragon' });
    const h = hoja(e, yo(e));
    expect(h.pruebas.sab.ajusteD20?.minimo).toBe(10);
    expect(h.habilidades.arcanos.ajusteD20?.minimo).toBe(10);
    expect(h.pruebas.fue.ajusteD20?.minimo).toBeUndefined();
    expect(h.salvaciones.con.ajusteD20?.minimo).toBeUndefined();
    expect(salvacionConcentracion(yo(e), h).ajusteD20?.minimo).toBe(10);
    expect(h.velocidad.volar.total).toBe(0);
  });

  it('nivel 10: 2d8, el Dragón vuela y se cambia gratis conservando el tiempo; nivel 14: resiste los golpes', () => {
    let { e } = usar(est(14), 'Starry Form', { opcion: 'arquero' });
    expect(rasgoDe(e, yo(e), ID_FLECHA)?.tiradas?.[1].formula).toBe('2d8');
    e = { ...e, personajes: e.personajes.map((p) => (p.id === PJ ? { ...p, efectos: p.efectos!.map((x) => ({ ...x, duracion: { tipo: 'tiempo' as const, segundos: 90 } })) } : p)) };
    const quedan = usosFormaDe(e, yo(e));
    e = usar(e, 'Starry Form', { opcion: 'dragon' }).e;
    expect(usosFormaDe(e, yo(e))).toBe(quedan);
    expect(yo(e).efectos).toHaveLength(1);
    expect(constelacionDe(yo(e))).toMatchObject({ id: 'dragon', efecto: { duracion: { segundos: 90 } } });
    expect(hoja(e, yo(e)).velocidad.volar.total).toBe(20);
    expect(JSON.stringify(hoja(e, yo(e)).resistencias)).toMatch(/contundente/);
  });

  it('acaba al quedar incapacitado', () => {
    const { e } = usar(est(3, '2014'), 'Starry Form', { opcion: 'arquero' });
    expect(constelacionDe(yo(hacer(e, { tipo: 'condiciones', personajeId: PJ, anadir: ['Aturdido'] })))).toBeNull();
  });
});

describe('Entidad simbiótica, Ira del mar, Tierra y Fuego salvaje', () => {
  it('Entidad simbiótica: 4 PV temporales por nivel, 1d6 solo cuerpo a cuerpo y Halo doble; acaba sin esos PV', () => {
    const e0 = druida('2014', 6, 'Circle of Spores', ['Symbiotic Entity', 'Halo of Spores', 'Spreading Spores']);
    expect(receta(e0, 'Halo of Spores').opciones![0].dados).toBe('1d6');
    expect(() => usar(e0, 'Spreading Spores')).toThrow(/simbiótica/);
    const { e } = usar(e0, 'Symbiotic Entity');
    expect(yo(e).pvTemporales).toBe(24);
    expect(receta(e, 'Halo of Spores').opciones![0].dados).toBe('2d6');
    expect(hoja(e, yo(e)).desarmado.extras).toContainEqual(expect.objectContaining({ dado: '1d6', tipo: 'necrótico' }));
    const sin = hacer(e, { tipo: 'cambiar-pv', personajeId: PJ, delta: -24 });
    expect(yo(sin).efectos?.some((x) => x.nombre === EFECTO_SIMBIOTICA)).toBe(false);
  });

  it('Ira del mar: al activarla gasta un uso; después rocía sin gastar. Nivel 10: vuela y resiste solo mientras dura', () => {
    const e0 = druida('2024', 10, 'Circle of the Sea', ['Wrath of the Sea']);
    expect(JSON.stringify(hoja(e0, yo(e0)).resistencias)).not.toMatch(/relámpago/);
    const { e, plan } = usar(e0, 'Wrath of the Sea');
    expect(plan.formula).toBe('3d6 frío');
    expect(yo(e).efectos?.[0].nombre).toBe(EFECTO_MAR);
    expect(hoja(e, yo(e)).velocidad.volar.total).toBe(hoja(e, yo(e)).velocidad.caminar.total);
    expect(JSON.stringify(hoja(e, yo(e)).resistencias)).toMatch(/relámpago/);
    const r = receta(e, 'Wrath of the Sea');
    expect(r.opciones!.map((o) => [o.id, o.coste])).toEqual([['rociar', 0]]);
    const quedan = usosFormaDe(e, yo(e));
    expect(usosFormaDe(usar(e, 'Wrath of the Sea').e, yo(usar(e, 'Wrath of the Sea').e))).toBe(quedan);
  });

  it('Ira del mar, nivel 14: a los dos gasta dos usos', () => {
    const e0 = druida('2024', 14, 'Circle of the Sea', ['Wrath of the Sea']);
    const otro = e0.personajes[1].id;
    const { e } = usar(e0, 'Wrath of the Sea', { opcion: 'mar-dos', objetivoId: otro });
    expect(usosFormaDe(e, yo(e))).toBe(usosFormaDe(e0, yo(e0)) - 2);
    for (const id of [PJ, otro]) expect(e.personajes.find((p) => p.id === id)!.efectos?.some((x) => x.nombre === EFECTO_MAR)).toBe(true);
  });

  it('Ayuda de la tierra: 3d6 de daño a nivel 10 y cura a quien se elija', () => {
    const e0 = druida('2024', 10, 'Circle of the Land', ["Land's Aid"], { pvActual: 10 });
    const { e, plan } = usar(e0, "Land's Aid", { objetivoId: PJ }, 4);
    expect(plan.formula).toBe('3d6 necrótico');
    expect(yo(e).pvActual).toBe(22);
  });

  it('Compañero salvaje de 2024: con un uso de Forma salvaje o con un espacio', () => {
    const e0 = druida('2024', 5, 'Circle of the Land', ['Wild Companion']);
    const { e, plan } = usar(e0, 'Wild Companion', { opcion: 'companero-espacio', invoca: { clave: 'owl|xmm', cuantas: 1, ficha: { nombre: 'Owl', habilidades: [] } } as never });
    expect(plan.espacio?.nivel).toBe(1);
    expect(usosFormaDe(e, yo(e))).toBe(usosFormaDe(e0, yo(e0)));
    expect(receta(druida('2014', 5, 'x', ['Wild Companion']), 'Wild Companion').opciones).toHaveLength(1);
  });
});
