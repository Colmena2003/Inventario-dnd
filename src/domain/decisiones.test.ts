import { describe, expect, it } from 'vitest';
import clases from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import objetos from '../data/compendio/objetos.json';
import opciones from '../data/compendio/opciones.json';
import razas from '../data/compendio/razas.json';
import trasfondos from '../data/compendio/trasfondos.json';
import { estadoInicial } from '../data/semilla';
import type { EntradaCompendio } from './compendio';
import { baseDeMetodo, borradorVacio, pendientes, recorrido, vistaPrevia, type Borrador } from './creador';
import { HERRAMIENTAS_LADRON, REGLAS_TEXTO, textoDeOpcion, subDeClase } from './decisiones';
import { hoja } from './hoja';
import { aplicarNivel, catalogoDe, faltaEnNivel, gananciaDeNivel } from './progresion';
import type { Personaje } from './tipos';

const todo = [clases, dotes, hechizos, objetos, opciones, razas, trasfondos].flatMap((x) => x as unknown as EntradaCompendio[]);
const c14 = catalogoDe(todo, '2014');
const c24 = catalogoDe(todo, '2024');
const e0 = estadoInicial();
let n = 0;
const ids = () => `d${n++}`;
const clase = (id: string) => [...c14.clases, ...c24.clases].find((c) => c.id === id)!;
const nadie = (): Personaje => ({ ...e0.personajes[0], id: 'pj-x', nombre: 'X', clases: [], habilidades: [], competencias: { habilidades: [] }, con: 14, pvMax: 1, pvActual: 1 });
const b0 = (extra: Partial<Borrador>): Borrador => ({ ...borradorVacio(e0), edicion: '2014', metodo: 'estandar', base: baseDeMetodo('estandar'), equipoListo: true, ...extra });

describe('reglas de texto de subclase', () => {
  it('cada opción registrada existe en el texto del compendio', () => {
    for (const r of REGLAS_TEXTO) {
      const cat = r.version === '2014' ? c14 : c24;
      // Una regla de clase lleva el id de la clase (subDeClase)
      const deClase = cat.clases.find((c) => c.id === r.sub);
      const sub = deClase ? subDeClase(deClase) : cat.clases.flatMap((c) => c.subclases ?? []).find((s) => s.id === r.sub)!;
      expect(sub, r.sub).toBeTruthy();
      const rasgo = sub.rasgos.find((x) => x.nombre === r.rasgo && x.nivel === (r.nivelRasgo ?? r.nivel))!;
      expect(rasgo, `${r.sub} ${r.rasgo}`).toBeTruthy();
      // Las opciones escritas en la regla no salen del texto del rasgo
      if (!r.fijas) for (const o of r.opciones) expect(textoDeOpcion(rasgo.descripcion, o), `${r.rasgo}: ${o}`).toBeTruthy();
    }
  });
});

describe('Experto del pícaro [2014]', () => {
  const rogue = clase('clase:rogue');
  const base = (habilidades: string[]): Personaje => ({ ...nadie(), clases: [], competencias: { habilidades: habilidades as never[] } });

  it('solo se puede elegir entre competencias que se tienen, sin repetir y sin pasarse', () => {
    const p = base(['sigilo', 'juegoDeManos', 'percepcion', 'engano']);
    const g = gananciaDeNivel(rogue, 1, p);
    expect(g.experto).toEqual({ cuantas: 2, herramientas: true });
    const falta = (experto?: string[]) => faltaEnNivel(c14, g, { habilidades: [], experto }, p);
    expect(falta(undefined).join()).toMatch(/Experto/);
    expect(falta(['sigilo']).join()).toMatch(/elige 2/);
    expect(falta(['sigilo', 'sigilo']).join()).toMatch(/elige 2/);
    expect(falta(['sigilo', 'atletismo']).join()).toMatch(/atletismo|Atletismo/);
    expect(falta(['sigilo', 'juegoDeManos'])).toEqual([]);
    expect(falta(['sigilo', HERRAMIENTAS_LADRON])).toEqual([]);
    expect(falta(['sigilo', 'juegoDeManos', 'percepcion'])).not.toEqual([]);
  });

  it('antes de elegir las competencias, Experto está bloqueado', () => {
    const g = gananciaDeNivel(rogue, 1, base([]));
    expect(faltaEnNivel(c14, g, { experto: ['sigilo', HERRAMIENTAS_LADRON] }, base([])).join()).toMatch(/primero elige tus competencias/);
  });

  it('[5e][5.5e] quien se queda sin competencias elige las que le queden: no se queda sin poder subir', () => {
    const de = (ed: '2014' | '2024', id: string, nivel: number, con: string[], sin: string[]) => {
      const cat = ed === '2014' ? c14 : c24, c = cat.clases.find((x) => x.id === id)!;
      const p = { ...base([...con, ...sin]), edicion: ed, clases: [{ clase: c.nombre, nivel: nivel - 1 }], habilidades: [{ id: 'x', nombre: 'Experto', tipo: 'clase', mecanica: 'texto', origen: `${id}:expertise`, modificadores: con.map((texto) => ({ objetivo: 'pericia', texto })) }] } as unknown as Personaje;
      const g = gananciaDeNivel(c, nivel, p);
      return (experto?: string[], deAntes?: true) => faltaEnNivel(cat, { ...g, mejora: false, eligeSubclase: false, conjuros: null, elecciones: [], conjurosRasgo: [] }, { experto, deAntes }, p);
    };
    for (const falta of [de('2014', 'clase:bard', 10, ['sigilo', 'engano'], ['percepcion']), de('2024', 'clase:bard-2024', 9, ['sigilo', 'engano'], ['percepcion'])]) {
      expect(falta()).toEqual(['Experto: elige 1 competencia']);
      expect(falta(['percepcion'])).toEqual([]);
      expect(falta(['sigilo'])).toHaveLength(1);
    }
    expect(de('2024', 'clase:rogue-2024', 6, ['sigilo', 'engano'], [])()).toEqual([]);
    // Un nivel guardado con menos de las que hoy podría elegir se rehace tal cual
    const ahora = de('2024', 'clase:bard-2024', 9, ['sigilo', 'engano'], ['percepcion', 'arcanos']);
    expect(ahora(['percepcion'])).toEqual(['Experto: elige 2 competencias']);
    expect(ahora(['percepcion'], true)).toEqual([]);
  });

  it('el Experto elegido sube la pericia en la hoja; el nivel 6 ofrece otras dos', () => {
    const p0 = base(['sigilo', 'juegoDeManos', 'percepcion', 'engano']);
    const p1 = aplicarNivel(p0, c14, rogue, 1, { habilidades: [], experto: ['sigilo', HERRAMIENTAS_LADRON] }, ids);
    expect(hoja(e0, p1).habilidades.sigilo.pericia).toBe(true);
    expect(hoja(e0, p1).habilidades.percepcion.pericia).toBe(false);
    expect(p1.habilidades!.some((h) => h.nombre.startsWith('Experto') && h.descripcion!.includes('herramientas de ladrón'))).toBe(true);
    // Nivel 6: ya no se puede repetir lo que ya es Experto, ni volver a elegir las herramientas
    let p = p1;
    for (let lv = 2; lv <= 5; lv++) p = aplicarNivel(p, c14, rogue, lv, lv === 3 ? { subclaseId: rogue.subclases!.find((s) => s.id === 'subclase:rogue-thief')!.id } : lv === 4 ? { mejora: { doteId: 'dote:ability-improvement', reparto: { des: 2 } } } : {}, ids);
    const g6 = gananciaDeNivel(rogue, 6, p);
    expect(g6.experto?.cuantas).toBe(2);
    expect(faltaEnNivel(c14, g6, { experto: ['sigilo', 'percepcion'] }, p).join()).toMatch(/sigilo/i);
    expect(faltaEnNivel(c14, g6, { experto: [HERRAMIENTAS_LADRON, 'percepcion'] }, p).join()).toMatch(/herramientas/);
    expect(faltaEnNivel(c14, g6, { experto: ['juegoDeManos', 'percepcion'] }, p)).toEqual([]);
  });

  it('si el jugador cambia una habilidad de clase, el Experto que dependía de ella deja de valer', () => {
    const base14: Borrador = b0({ claseId: 'clase:rogue', nivel: 1, niveles: [{ habilidades: ['sigilo', 'juegoDeManos', 'percepcion', 'engano'], experto: ['sigilo', 'juegoDeManos'] }] });
    const ok = recorrido(e0, base14, c14)[0].falta;
    expect(ok.filter((t) => /Experto/.test(t))).toEqual([]);
    const cambiado = { ...base14, niveles: [{ habilidades: ['atletismo', 'juegoDeManos', 'percepcion', 'engano'] as never[], experto: ['sigilo', 'juegoDeManos'] }] };
    expect(recorrido(e0, cambiado, c14)[0].falta.join()).toMatch(/Experto/);
  });
});

describe('Guerrero Totémico [2014]', () => {
  const bar = clase('clase:barbarian');
  const sub = bar.subclases!.find((s) => s.id === 'subclase:barbarian-totem-warrior')!;
  const subir = (p: Personaje, hasta: number, d: Record<number, object>) => {
    let q = p;
    for (let lv = 1; lv <= hasta; lv++) q = aplicarNivel(q, c14, bar, lv, d[lv] ?? {}, ids);
    return q;
  };

  it('en el nivel 3 hay que elegir un espíritu y a la ficha solo va ese', () => {
    const p2 = subir(nadie(), 2, {});
    const g = gananciaDeNivel(bar, 3, p2, sub.id);
    const eleccion = g.elecciones.find((x) => x.eleccion.nombre === 'Espíritu totémico')!;
    expect(eleccion.eleccion.opciones!.map((o) => o.nombre)).toEqual(['Bear', 'Eagle', 'Elk', 'Tiger', 'Wolf']);
    expect(faltaEnNivel(c14, g, { subclaseId: sub.id }, p2).join()).toMatch(/Espíritu totémico: elige 1/);
    const p3 = aplicarNivel(p2, c14, bar, 3, { subclaseId: sub.id, elecciones: { 'Espíritu totémico': [{ nombre: 'Bear' }] } }, ids);
    const nombres = p3.habilidades!.map((h) => h.nombre);
    expect(nombres).toContain('Espíritu totémico: Bear');
    expect(nombres.filter((x) => /Eagle|Wolf|Elk|Tiger/.test(x))).toEqual([]);
    const oso = p3.habilidades!.find((h) => h.nombre === 'Espíritu totémico: Bear')!;
    expect(oso.origen).toBe('subclase:barbarian-totem-warrior:totem-spirit');
    // El rasgo general ya no trae el menú entero de espíritus
    const general = p3.habilidades!.find((h) => h.compendioId === 'subclase:barbarian-totem-warrior:totem-spirit')!;
    expect(general.descripcion).not.toMatch(/The spirit of the eagle/);
  });

  it('el nivel 6 y el 14 piden su elección propia, por separado', () => {
    const p = subir(nadie(), 3, { 3: { subclaseId: sub.id, elecciones: { 'Espíritu totémico': [{ nombre: 'Bear' }] } } });
    const nivel = (lv: number) => gananciaDeNivel(bar, lv, p, undefined);
    expect(nivel(5).elecciones.length).toBe(0);
    expect(nivel(6).elecciones.map((x) => x.eleccion.nombre)).toEqual(['Aspecto de la bestia']);
    expect(nivel(14).elecciones.map((x) => x.eleccion.nombre)).toEqual(['Vínculo totémico']);
  });
});

describe('Heraldo de la tormenta [2014]: decisiones encadenadas', () => {
  it('el alma de la tormenta (nivel 6) sigue al entorno elegido en el 3, sin preguntar', () => {
    const bar = clase('clase:barbarian');
    const sub = bar.subclases!.find((s) => s.id === 'subclase:barbarian-storm-herald-xge')!;
    let p: Personaje = nadie();
    for (let lv = 1; lv <= 2; lv++) p = aplicarNivel(p, c14, bar, lv, {}, ids);
    p = aplicarNivel(p, c14, bar, 3, { subclaseId: sub.id, elecciones: { 'Entorno de la tormenta': [{ nombre: 'Sea' }] } }, ids);
    p = aplicarNivel(p, c14, bar, 4, { mejora: { doteId: 'dote:ability-improvement', reparto: { fue: 2 } } }, ids);
    p = aplicarNivel(p, c14, bar, 5, {}, ids);
    expect(gananciaDeNivel(bar, 6, p).elecciones).toEqual([]);
    p = aplicarNivel(p, c14, bar, 6, {}, ids);
    const nombres = p.habilidades!.map((h) => h.nombre);
    expect(nombres).toContain('Entorno de la tormenta: Sea');
    expect(nombres).toContain('Alma de la tormenta: Sea');
    expect(nombres.filter((x) => /Desert|Tundra/.test(x))).toEqual([]);
  });
});

describe('integración con el borrador', () => {
  it('vistaPrevia y pendientes avisan de la elección de subclase y de su espíritu', () => {
    const b = b0({
      claseId: 'clase:barbarian', nivel: 3, razaId: 'raza:human', trasfondoId: 'trasfondo:soldier',
      niveles: [{ habilidades: ['percepcion', 'supervivencia'] }, {}, { subclaseId: 'subclase:barbarian-totem-warrior' }],
    });
    expect(pendientes(e0, b, c14).clase.join()).toMatch(/Espíritu totémico/);
    const elegido = { ...b, niveles: [b.niveles[0], {}, { subclaseId: 'subclase:barbarian-totem-warrior', elecciones: { 'Espíritu totémico': [{ nombre: 'Wolf' }] } }] };
    expect(pendientes(e0, elegido, c14).clase).toEqual([]);
    expect(vistaPrevia(e0, elegido, c14).habilidades!.map((h) => h.nombre)).toContain('Espíritu totémico: Wolf');
  });
});

describe('elecciones dracónicas de subclase', () => {
  it('linaje dracónico 2014: se elige el dragón a nivel 1 y la afinidad del nivel 6 lo sigue sola', () => {
    const hech = clase('clase:sorcerer');
    const sub = hech.subclases!.find((s) => s.id === 'subclase:sorcerer-draconic')!;
    const g = gananciaDeNivel(hech, 1, nadie(), sub.id);
    const el = g.elecciones.find((x) => x.eleccion.nombre === 'Antepasado dracónico')!;
    expect(el.eleccion.opciones!.length).toBe(10);
    expect(el.eleccion.opciones!.every((o) => o.color)).toBe(true);
    const rojo = 'Dragón rojo (fuego)';
    const trucos = c14.conjuros.filter((x) => x.clases.includes('Hechicero') && x.conjuro.nivel === 0).slice(0, 4).map((x) => x.id);
    const n1 = c14.conjuros.filter((x) => x.clases.includes('Hechicero') && x.conjuro.nivel === 1).slice(0, 2).map((x) => x.id);
    let p = aplicarNivel(nadie(), c14, hech, 1, { subclaseId: sub.id, habilidades: [], conjuros: [...trucos, ...n1], elecciones: { 'Antepasado dracónico': [{ nombre: rojo }] } }, ids);
    expect(p.habilidades!.map((h) => h.nombre)).toContain(`Antepasado dracónico: ${rojo}`);
    for (let lv = 2; lv <= 6; lv++) {
      const gl = gananciaDeNivel(hech, lv, p);
      const nuevos = gl.conjuros ? c14.conjuros.filter((x) => x.clases.includes('Hechicero') && x.conjuro.nivel <= gl.conjuros!.nivelMax && x.conjuro.nivel > 0 && !p.habilidades!.some((h) => h.compendioId === x.id)) : [];
      const tr = gl.conjuros?.trucos ? c14.conjuros.filter((x) => x.clases.includes('Hechicero') && x.conjuro.nivel === 0 && !p.habilidades!.some((h) => h.compendioId === x.id)).slice(0, gl.conjuros.trucos) : [];
      const extra = lv === 4 ? { mejora: { doteId: 'dote:ability-improvement', reparto: { car: 2 } } } : {};
      const elecciones = Object.fromEntries(gl.elecciones.map((x) => [x.eleccion.nombre, x.eleccion.opciones!.slice(0, x.nuevas).map((o) => ({ nombre: o.nombre }))]));
      p = aplicarNivel(p, c14, hech, lv, { ...extra, elecciones, conjuros: [...tr, ...nuevos.slice(0, gl.conjuros?.conjuros ?? 0)].map((x) => x.id) }, ids);
    }
    expect(p.habilidades!.map((h) => h.nombre)).toContain(`Afinidad elemental: ${rojo}`);
  });

  it('hechicería dracónica 2024: la afinidad elemental elegida da su resistencia', () => {
    const hech = clase('clase:sorcerer-2024');
    const sub = hech.subclases!.find((s) => s.id === 'subclase:sorcerer-draconic-2024')!;
    const p5 = { ...nadie(), clases: [{ clase: hech.nombre, nivel: 5, subclase: sub.nombre, subclaseId: sub.id }] };
    const g = gananciaDeNivel(hech, 6, p5);
    const el = g.elecciones.find((x) => x.eleccion.nombre === 'Afinidad elemental')!;
    expect(el.eleccion.opciones!.map((o) => o.nombre)).toEqual(['Ácido', 'Frío', 'Fuego', 'Relámpago', 'Veneno']);
    expect(faltaEnNivel(c24, { ...g, conjuros: null }, {}, p5).join()).toMatch(/Afinidad elemental: elige 1/);
    const p6 = aplicarNivel(p5, c24, hech, 6, { elecciones: { 'Afinidad elemental': [{ nombre: 'Frío' }] } }, ids, undefined, true);
    const e = { ...e0, personajes: [...e0.personajes, p6] };
    expect(hoja(e, p6).resistencias.map((r) => r.texto)).toContain('frío');
  });
});
