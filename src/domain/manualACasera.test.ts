import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import opciones from '../data/compendio/opciones.json';
import razas from '../data/compendio/razas.json';
import { estadoInicial } from '../data/semilla';
import { aplicarAccion, type Accion, type CuerpoAccion } from './acciones';
import { claseCaseraVacia, conCaseras, exportarCasera, faltaEnCasera, importarCasera, subclaseCaseraVacia } from './clasesCaseras';
import type { EntradaClase, EntradaCompendio } from './compendio';
import { espaciosMax, preparadosMax } from './conjuros';
import type { Edicion } from './ediciones';
import { modsHabilidades } from './efectos';
import { hoja } from './hoja';
import { claseDesdeManual, rasgoDelManual, subclaseDesdeManual } from './manualACasera';
import { catalogoDe, gananciaDeNivel, type Catalogo } from './progresion';
import { ajustarUsosPorNivel, recetaDe } from './rasgosAuto';
import type { Rol } from './roles';
import { subirHasta } from './subirPrueba';
import type { Estado, Personaje } from './tipos';
import type { ClaseCasera, RecursoCasero } from './tiposCasero';

const todo = [clases, dotes, hechizos, opciones, razas].flatMap((x) => x as unknown as EntradaCompendio[]);
const CAT: Record<Edicion, Catalogo> = { '2014': catalogoDe(todo, '2014'), '2024': catalogoDe(todo, '2024') };
const e0 = estadoInicial();
let k = 0;
const id = () => `m${k++}`;
const nadie = (ed: Edicion, c?: ClaseCasera): Personaje => ({ ...e0.personajes[0], id: 'pj-x', nombre: 'Vesna', edicion: ed, raza: 'Humano', clases: [], habilidades: [], niveles: undefined, efectos: [], condiciones: [], agotamiento: 0, fue: 14, des: 14, con: 16, int: 14, sab: 14, car: 14, pvMax: 1, pvActual: 1, caracteristicaConjuros: undefined, competencias: { habilidades: ['atletismo', 'sigilo', 'percepcion', 'arcanos'] }, ...(c ? { clasesCaseras: [c] } : {}) });
const con = (p: Personaje): Estado => ({ ...e0, objetos: [], personajes: [p, ...e0.personajes.slice(1)] });

/** Todo lo que la app hace con esa ficha, sin los ids. */
function foto(cat: Catalogo, p0: Personaje, clase: EntradaClase, sub: string, n: number) {
  const r = subirHasta(cat, p0, clase, sub, n);
  if (r.parado) throw new Error(`${clase.nombre}: ${r.parado}`);
  const e = ajustarUsosPorNivel(con(r.p), 'pj-x'), p = e.personajes[0], h = hoja(e, p);
  const limpio = (x: unknown) => JSON.stringify(x).replace(/"(habilidadId|id|objetoId|compendioId|origen)":"[^"]*",?/g, '');
  return {
    rasgos: Object.fromEntries(p.habilidades!.filter((q) => !q.conjuro).map((q) => [q.nombre, limpio([q.usosMax, q.recarga, q.mecanicas, recetaDe(e, p, q)])])),
    pv: p.pvMax, ca: h.ca.total, espacios: espaciosMax(p, p.edicion!), preparados: preparadosMax(p, p.edicion!, 2), conjuros: p.habilidades!.filter((q) => q.conjuro).length,
    mods: [...new Set(modsHabilidades(p).filter((m) => m.objetivo !== 'caBase').map((m) => `${m.objetivo}|${m.valor ?? ''}|${m.texto ?? ''}|${m.origen}`))].sort(),
  };
}

describe.each(['2014', '2024'] as const)('partir de una clase del manual, %s', (ed) => {
  it.each(CAT[ed].clases.map((x) => [x.nombre, x] as const))('%s copiada hace lo mismo que la suya, con una subclase del manual', (_n, x) => {
    const c = { ...claseDesdeManual(x, id), nombre: 'Variante' };
    expect(faltaEnCasera(c)).toEqual([]);
    const cat = conCaseras(CAT[ed], { clasesCaseras: [c] }), suya = cat.clases.find((q) => q.id === c.id)!;
    for (const s of x.subclases!.slice(0, 2)) expect(foto(cat, nadie(ed, c), suya, s.id, 20)).toEqual(foto(CAT[ed], nadie(ed), x, s.id, 20));
  }, 30_000);
  it('una subclase copiada conserva lo que el manual hace solo', () => {
    const x = CAT[ed].clases.find((q) => q.subclases!.some((s) => s.rasgos.some((r) => r.modificadores?.length)))!, s = x.subclases!.find((q) => q.rasgos.some((r) => r.modificadores?.length))!;
    const copia = { ...subclaseDesdeManual(s, x, id), nombre: 'La mía' }, p0 = { ...nadie(ed), subclasesCaseras: [copia] };
    const cat = conCaseras(CAT[ed], p0), a = subirHasta(cat, p0, cat.clases.find((q) => q.id === x.id)!, copia.id, 20), b = subirHasta(CAT[ed], nadie(ed), x, s.id, 20);
    expect([a.parado, b.parado]).toEqual([undefined, undefined]);
    const mods = (p: Personaje) => modsHabilidades(p).map((m) => `${m.objetivo}|${m.valor ?? ''}|${m.texto ?? ''}`).sort();
    expect(mods(a.p)).toEqual(mods(b.p));
  });
});

describe('subclases sí o no', () => {
  const base = (): ClaseCasera => ({ ...claseCaseraVacia(id), nombre: 'Augur', rasgos: [{ id: 'r', nivel: 1, nombre: 'Presagio', sabor: 'El humo dibuja tu nombre.', descripcion: 'Ves un poco más allá.' }], subclases: [{ ...subclaseCaseraVacia(id), nombre: 'Del humo', lema: 'Todo arde.', icono: 'bg3:rage', rasgos: [{ id: 's', nivel: 3, nombre: 'Humo', descripcion: 'x' }] }] });
  it('sin subclases no pide elegir ninguna y las escritas se guardan', () => {
    const c = base(), sin = { ...c, sinSubclases: true as const };
    const clase = (x: ClaseCasera) => conCaseras(CAT['2024'], { clasesCaseras: [x] }).clases.find((y) => y.id === x.id)!;
    expect(gananciaDeNivel(clase(c), 3).eligeSubclase).toBe(true);
    expect(gananciaDeNivel(clase(sin), 3).eligeSubclase).toBe(false);
    expect(clase(sin).nivelSubclase).toBeUndefined();
    expect(sin.subclases).toHaveLength(1);
    expect(clase(c).subclases![0]).toMatchObject({ icono: 'bg3:rage', ambiente: { lema: 'Todo arde.' } });
  });
  it('la ambientación del rasgo llega a la ficha delante de su regla', () => {
    const c = base(), cat = conCaseras(CAT['2014'], { clasesCaseras: [c] }), { p } = subirHasta(cat, nadie('2014', c), cat.clases.find((y) => y.id === c.id)!, undefined, 1);
    expect(p.habilidades!.find((h) => h.nombre === 'Presagio')!.descripcion).toBe('«El humo dibuja tu nombre.»\n\nVes un poco más allá.');
  });
  it.each(['2014', '2024'] as Edicion[])('los espacios de su tabla son los del manual (%s)', (ed) => {
    const espacios = (c: EntradaClase) => (c.columnas ?? []).flatMap((t, i) => (/^(Espacios|Nivel de espacio)/.test(t) ? [[t, ...c.tabla!.map((f) => (f.valores[i] ?? '0').replace(/\D/g, '') || '0')]] : []));
    for (const c of CAT[ed].clases.filter((x) => x.conjuros)) {
      const mia = conCaseras(CAT[ed], { clasesCaseras: [claseDesdeManual(c, id)] }).clases.at(-1)!;
      expect(espacios(mia), c.nombre).toEqual(espacios(c));
    }
  });
  it('un medio lanzador elige sus conjuros de nivel 1 en el primero con las reglas de 2024, y en el segundo con las de 2014', () => {
    const c: ClaseCasera = { ...claseCaseraVacia(id), nombre: 'Media', magia: { car: 'con', progresion: 'medio', modo: 'conocidos', conjuros: '2', listas: ['Brujo'] } };
    const maximo = (ed: Edicion, n: number) => gananciaDeNivel(conCaseras(CAT[ed], { clasesCaseras: [c] }).clases.at(-1)!, n).conjuros?.nivelMax ?? 0;
    expect([maximo('2014', 1), maximo('2014', 2), maximo('2024', 1), maximo('2024', 5)]).toEqual([0, 1, 1, 2]);
  });
  it('la tabla lleva sus recursos y sus columnas', () => {
    const c: ClaseCasera = { ...base(), escalas: [{ id: 'e', nombre: 'Dado', clave: 'dado', valor: '1d6|5:1d8' }], recursos: [{ id: 'q', nombre: 'Humo', max: 'nivel', recarga: 'Descanso corto', desde: 2 }, { id: 'w', nombre: 'Fe', max: 'sab', recarga: 'Descanso largo' }] };
    const t = conCaseras(CAT['2024'], { clasesCaseras: [c] }).clases.find((y) => y.id === c.id)!;
    expect(t.columnas).toEqual(['Dado', 'Humo']); // lo que depende de una característica no cabe
    expect([1, 5].map((n) => t.tabla![n - 1].valores)).toEqual([['1d6', '—'], ['1d8', '5']]);
  });
  it('lo que se cuenta de ella viaja al copiarla', () => {
    const c: ClaseCasera = { ...base(), lema: 'Lo veo venir.', historia: 'Nacieron del humo.', preguntas: ['¿Qué viste?'], papeles: ['apoya'], dificultad: 2 };
    expect(importarCasera(exportarCasera(c), id)).toMatchObject({ lema: 'Lo veo venir.', historia: 'Nacieron del humo.', preguntas: ['¿Qué viste?'], papeles: ['apoya'], dificultad: 2 });
    expect(() => importarCasera(exportarCasera({ ...c, lema: 3 as unknown as string }), id)).toThrow(/rota/);
  });
  it('un rasgo suelto del manual hace lo suyo en otra clase', () => {
    const picaro = CAT['2024'].clases.find((x) => x.ingles === 'Rogue')!, r = rasgoDelManual(picaro.rasgos!.find((x) => x.nombre === 'Cunning Action')!, 'Pícaro', id);
    const c: ClaseCasera = { ...base(), cuentaComo: 'Pícaro', rasgos: [r] }, cat = conCaseras(CAT['2024'], { clasesCaseras: [c] }), { p } = subirHasta(cat, nadie('2024', c), cat.clases.find((y) => y.id === c.id)!, undefined, 2);
    expect(recetaDe(con(p), p, p.habilidades!.find((h) => h.nombre === 'Cunning Action')!)).not.toBeNull();
  });
});

describe('recursos que se llenan jugando', () => {
  const recurso: RecursoCasero = { id: 'ecos', nombre: 'Ecos', max: '5', recarga: '', vacio: true, gana: [{ cuando: 'turno', cuanto: '1' }, { cuando: 'dano', cuanto: '2' }, { cuando: 'caida', cuanto: 'pb' }] };
  const c: ClaseCasera = { ...claseCaseraVacia(id), nombre: 'Resonante', recursos: [recurso], rasgos: [{ id: 'r', nivel: 1, nombre: 'Oír', descripcion: 'x' }] };
  const cat = conCaseras(CAT['2024'], { clasesCaseras: [c] }), { p } = subirHasta(cat, nadie('2024', c), cat.clases.find((y) => y.id === c.id)!, undefined, 3);
  const otro = e0.personajes[1].id, DM: Rol = { tipo: 'dm' } as Rol;
  const hacer = (e: Estado, cuerpo: CuerpoAccion, rol: Rol = DM) => aplicarAccion(e, { ...cuerpo, id: `a${k++}`, fecha: 1000 + k, quien: { rol, actor: 'DM' } } as Accion);
  const ecos = (e: Estado) => e.personajes[0].habilidades!.find((h) => h.nombre === 'Ecos')!.usos;
  const enCombate = (turno: string): Estado => ({ ...con(p), instancias: [{ id: 'gob', nombre: 'Goblin', pvActual: 7, pvMax: 7, condiciones: [] }], encuentro: { activo: true, ronda: 1, turno, turnoDesde: 1, orden: [{ id: otro, tipo: 'personaje', valor: 15 }, { id: 'pj-x', tipo: 'personaje', valor: 10 }] } } as unknown as Estado);
  it('empieza vacío y gana al empezar su turno, también si el turno lo pasa otro jugador', () => {
    expect(ecos(con(p))).toBe(0);
    const e = hacer(enCombate(otro), { tipo: 'terminar-turno', actorId: otro }, { tipo: 'jugador', personajeId: otro } as Rol);
    expect(e.encuentro!.turno).toBe('pj-x');
    expect(ecos(e)).toBe(1);
    expect((e.registro![0] as { texto?: string }).texto).toContain('gana 1 Ecos (1 de 5)');
  });
  it('gana al recibir daño, sin pasar del máximo, y la misma acción da siempre lo mismo', () => {
    let e = enCombate(otro);
    const golpe = { tipo: 'cambiar-pv', id: 'fijo', personajeId: 'pj-x', delta: -1, fecha: 5000, quien: { rol: DM, actor: 'DM' } } as unknown as Accion;
    expect(aplicarAccion(e, golpe)).toEqual(aplicarAccion(e, golpe));
    for (const n of [2, 4, 5, 5]) { e = hacer(e, { tipo: 'cambiar-pv', personajeId: 'pj-x', delta: -1 } as unknown as CuerpoAccion); expect(ecos(e)).toBe(n); }
    expect(ecos(hacer(e, { tipo: 'cambiar-pv', personajeId: 'pj-x', delta: 3 } as unknown as CuerpoAccion))).toBe(5);
  });
  it('gana al caer un enemigo en su turno, no en el de otro ni con lo que ha invocado, y se vacía al acabar el combate', () => {
    const matar = (e: Estado) => hacer(e, { tipo: 'cambiar-pv', personajeId: 'gob', delta: -9 });
    const e = matar(enCombate('pj-x'));
    expect(e.instancias![0].pvActual).toBe(0);
    expect(ecos(e)).toBe(2);
    expect(ecos(matar(enCombate(otro)))).toBe(0);
    const suya = enCombate('pj-x');
    expect(ecos(matar({ ...suya, instancias: suya.instancias!.map((i) => ({ ...i, invocada: { personajeId: 'pj-x', efectoId: 'x' } })) }))).toBe(0);
    expect(ecos(hacer(e, { tipo: 'terminar-combate' }))).toBe(0);
  });
  it('faltaEnCasera avisa de uno que nada llena', () => {
    expect(faltaEnCasera({ ...c, recursos: [{ ...recurso, gana: undefined }] })[0]).toContain('nada lo llena');
  });
});
