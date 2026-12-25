// Revelación celestial del aasimar (formasAasimar.ts), con el texto de cada edición: la forma que se elige, lo que da, a quién
// alcanza en el mapa y lo que hace al acabar cada turno. [2024, PHB] elige forma cada vez; [2014, MPMM] solo la de su linaje.
import { describe, expect, it } from 'vitest';
import razas from '../data/compendio/razas.json';
import { accion, aplicarAccion } from './acciones';
import { extrasCondicionales, tiradaDano } from './ataques';
import { cambiarAutomatismo } from './automatismos';
import { economiaDe } from './economia';
import { criaturasCerca } from './formasAasimar';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { ajustarUsosPorNivel, aplicarRasgo, prepararRasgo, recetaDe } from './rasgosAuto';
import { usoDirecto } from './recetaTexto';
import type { EntradaRaza } from './compendio';
import type { EntradaRegistro, Estado } from './tipos';
import { lucesDeActor } from './vision';

const RAZAS = razas as unknown as EntradaRaza[];
/** Un guerrero aasimar en (5,5), otro de la party a 5 pies, un trasgo a 10 pies y otro a 30; le toca a él. */
function mesa(razaId: string, nivel = 5): Estado {
  const r = RAZAS.find((x) => x.id === razaId)!;
  const h = heroe(r.version === '2024' ? 'clase:fighter-2024' : 'clase:fighter', nivel, undefined, { raza: r.nombre, car: 16, edicion: r.version });
  const [p, otro] = h.personajes;
  const e = {
    ...h, personajes: [{ ...p, habilidades: [...p.habilidades!, { id: 'raza', nombre: r.nombre, tipo: 'raza', descripcion: r.descripcion }] }, { ...otro, pvActual: 20, efectos: [], condiciones: [], habilidades: [] }],
    escenas: [{ id: 's', nombre: 'S', ancho: 20, alto: 20 }], mesa: { activa: 's' }, registro: [],
    fichas: [[p.id, 5, 5], [otro.id, 6, 5], ['i1', 7, 5], ['i2', 11, 5]].map(([id, x, y]) => ({ id: `f${id}`, escenaId: 's', actorId: id, x, y })),
    bestiario: [{ id: 'c', nombre: 'Trasgo', ca: 12, pv: 30, actitud: 'agresiva', caracteristicas: { fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10 }, habilidades: [] }],
    instancias: ['i1', 'i2'].map((id) => ({ id, criaturaId: 'c', nombre: `Trasgo ${id}`, ca: 12, pvActual: 30, pvMax: 30, condiciones: [] })),
    encuentro: { activo: true, ronda: 1, turno: p.id, turnoDesde: 1, orden: [{ id: p.id, tipo: 'personaje', iniciativa: 20 }, { id: 'i1', tipo: 'criatura', iniciativa: 5 }] },
  } as unknown as Estado;
  return ajustarUsosPorNivel(cambiarAutomatismo(e, 'cadaUnoSuSalvacion', false), p.id);
}
const ENTRADA = { id: 'r1', creada: 5, tipo: 'accion', texto: 'Usa un rasgo' } as unknown as EntradaRegistro;
const yo = (e: Estado) => e.personajes[0];
const rev = (e: Estado) => yo(e).habilidades!.find((h) => h.nombre.startsWith('Celestial Revelation'))!;
const receta = (e: Estado) => recetaDe(e, yo(e), rev(e))!;
function usar(e: Estado, extra: object, dado = 1): Estado {
  const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: rev(e).id, ...extra }, {}, () => dado);
  if (!r.ok) throw new Error(r.motivo);
  return aplicarAccion(e, accion({ tipo: 'usar-rasgo', plan: r.plan, entrada: ENTRADA }, { rol: { tipo: 'dm' }, actor: 'DM' }, 5));
}
const terminar = (e: Estado) => aplicarAccion(e, accion({ tipo: 'terminar-turno', actorId: yo(e).id }, { rol: { tipo: 'dm' }, actor: 'DM' }, 9));
const extras = (e: Estado) => extrasCondicionales(hoja(e, yo(e)).ataques[0]).filter((x) => x.origen.startsWith('Revelación')).map((x) => `${x.dado} ${x.tipo}`);

describe('Revelación celestial del aasimar', () => {
  it('2024: se elige entre las tres formas; 2014: solo la de su linaje', () => {
    expect(receta(mesa('raza:aasimar-2024')).opciones!.map((o) => o.id)).toEqual(['alas', 'resplandor', 'sudario']);
    expect(['radiant-soul', 'radiant-consumption', 'necrotic-shroud'].map((x) => receta(mesa(`raza:aasimar-${x}-mpmm`)).opciones!.map((o) => o.id))).toEqual([['alas'], ['resplandor'], ['sudario']]);
    // Con una sola forma sobre sí, un clic la usa; las que se eligen abren su ventana
    expect(usoDirecto(receta(mesa('raza:aasimar-radiant-soul-mpmm')))).toBe(true);
    expect(usoDirecto(receta(mesa('raza:aasimar-2024')))).toBe(false);
  });

  it('antes de nivel 3 no se puede usar', () => {
    const e = mesa('raza:aasimar-2024', 2);
    const h = rev(e);
    // Otro cambio puede dejar el rasgo sin separar hasta su nivel; si está, dice por qué no
    if (h) expect(recetaDe(e, yo(e), h)!.bloqueo).toBeTruthy();
  });

  it('Alas: vuela lo que camina, y su daño de más es radiante y se elige al tirar', () => {
    for (const id of ['raza:aasimar-2024', 'raza:aasimar-radiant-soul-mpmm']) {
      const e = usar(mesa(id), { opcion: 'alas' });
      const h = hoja(e, yo(e));
      expect(h.velocidad.volar.total).toBe(h.velocidad.caminar.total);
      expect(extras(e)).toEqual(['3 radiante']);
      const a = h.ataques[0], i = extrasCondicionales(a).findIndex((x) => x.origen.startsWith('Revelación'));
      expect(tiradaDano(a, { condicionales: [i] })!.modificador - tiradaDano(a)!.modificador).toBe(3);
      // Es una acción adicional y gasta su uso del descanso largo
      expect(economiaDe(e, yo(e).id).adicional).toBeTruthy();
      expect(rev(e).usos).toBe(0);
    }
  });

  it('Resplandor: al acabar su turno, el daño a todos los que están a 10 pies (también a los suyos), y queda en el registro', () => {
    for (const id of ['raza:aasimar-2024', 'raza:aasimar-radiant-consumption-mpmm']) {
      let e = usar(mesa(id), { opcion: 'resplandor' });
      expect(lucesDeActor(e, yo(e).id)).toMatchObject([{ brillante: 10, tenue: 20 }]);
      const antes = yo(e).pvActual;
      e = terminar(e);
      expect(e.personajes[1].pvActual).toBe(17);
      expect(e.instancias!.map((i) => i.pvActual)).toEqual([27, 30]);
      expect(yo(e).pvActual).toBe(antes);
      expect(e.registro!.some((x) => x.tipo === 'mensaje' && /Resplandor interior: .*Trasgo i1 recibe 3 radiante/.test(x.texto))).toBe(true);
    }
  });

  it('las demás formas no hacen daño al acabar el turno, y una criatura escondida no sale en el registro', () => {
    expect(terminar(usar(mesa('raza:aasimar-2024'), { opcion: 'alas' })).instancias![0].pvActual).toBe(30);
    const m = mesa('raza:aasimar-2024');
    const e = terminar(usar({ ...m, instancias: m.instancias!.map((i) => ({ ...i, oculta: true })) }, { opcion: 'resplandor' }));
    expect(e.instancias![0].pvActual).toBe(27);
    expect(JSON.stringify(e.registro)).not.toContain('Trasgo i1');
  });

  it('Sudario: los que no son aliados a 10 pies salvan CAR (8 + CAR + competencia) o quedan asustados', () => {
    for (const id of ['raza:aasimar-2024', 'raza:aasimar-necrotic-shroud-mpmm']) {
      const m = mesa(id);
      expect(criaturasCerca(m, yo(m).id, 10, true)).toEqual(['i1']);
      expect(criaturasCerca(m, yo(m).id, 10)).toEqual([m.personajes[1].id, 'i1']);
      expect(receta(m).opciones!.find((o) => o.id === 'sudario')!.salvacion).toMatchObject({ car: 'car', cd: 14 });
      let e = usar(m, { opcion: 'sudario', criaturas: ['i1'] });
      expect(e.instancias![0].condiciones).toEqual(['Asustado']);
      expect(extras(e)).toEqual(['3 necrótico']);
      // Hasta el final de su próximo turno: no acaba con este
      e = terminar(e);
      expect(e.instancias![0].condiciones).toEqual(['Asustado']);
      expect(usar(m, { opcion: 'sudario', criaturas: ['i1'] }, 20).instancias![0].condiciones).toEqual([]);
    }
  });

  it('transformado: suma su daño a quien acaba de dañar con un conjuro y vuelve a su aspecto (2014, con la adicional)', () => {
    for (const [id, gasta] of [['raza:aasimar-2024', 1], ['raza:aasimar-radiant-soul-mpmm', 2]] as const) {
      const e = usar(mesa(id), { opcion: 'alas' });
      expect(usar(e, { opcion: 'danar', criaturas: ['i2'] }).instancias![1].pvActual).toBe(27);
      const fin = usar(e, { opcion: 'terminar' });
      expect(yo(fin).efectos).toEqual([]);
      expect(Number(economiaDe(fin, yo(fin).id).adicional)).toBe(gasta);
    }
  });

  it('el plan se aplica igual dos veces (repetible)', () => {
    const e = mesa('raza:aasimar-2024');
    const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: rev(e).id, opcion: 'resplandor' });
    if (!r.ok) throw new Error(r.motivo);
    const fin = terminar(aplicarRasgo(e, r.plan));
    const f2 = terminar(aplicarRasgo(e, r.plan));
    for (const k of ['personajes', 'instancias', 'encuentro', 'registro'] as const) expect(f2[k]).toEqual(fin[k]);
  });
});
