// Las opciones que se eligen en un rasgo de subclase (cazador, guerrero totémico, corazón salvaje, heraldo de la tormenta) con
// el texto de su edición: opcionesSubclase.ts, opcionesMapa.ts y pasivasNivel.ts.

import { describe, expect, it } from 'vitest';
import { accion, aplicarAccion } from './acciones';
import { actorDe, ajustarDano } from './actor';
import { contraObjetivo } from './apuntar';
import { REGLAS_TEXTO, rasgoDeOpcionTexto } from './decisiones';
import { reglaEfecto } from './efectosRasgo';
import { extrasOfrecidos } from './furtivo';
import { clases, heroe } from './heroePrueba';
import { hoja } from './hoja';
import type { Ficha } from './fichas';
import { evasionDe } from './lanzamiento';
import { defensaMultiple, porLaFuria } from './opcionesMapa';
import { esquivaAlIrse, REGLAS_OPCION } from './opcionesSubclase';
import { ajustarUsosPorNivel, aplicarRasgo, prepararRasgo, recetaDe } from './rasgosAuto';
import { cargaMaxDe, FURIA } from './reglas';
import type { EntradaRegistro, Estado, Instancia, Personaje } from './tipos';

const TOTEM = 'subclase:barbarian-totem-warrior', SALVAJE = 'subclase:barbarian-wild-heart-2024', TORMENTA = 'subclase:barbarian-storm-herald-xge';
const yo = (e: Estado) => e.personajes[0];
const quienPorNombre = (p: Personaje, nombre: string) => p.habilidades!.find((x) => x.nombre === nombre)!;
const con = (e: Estado, cambios: Partial<Personaje>): Estado => ({ ...e, personajes: e.personajes.map((p, i) => (i ? p : { ...p, ...cambios })) });
const h = (e: Estado) => hoja(e, yo(e));
const furia = { id: 'furia', nombre: FURIA, modificadores: [], duracion: { tipo: 'manual' } } as unknown as NonNullable<Personaje['efectos']>[number];
const enFuria = (e: Estado) => con(e, { efectos: [furia] });

/** Un personaje de esa subclase que eligió esas opciones, con el nombre que les pone el creador. */
function elegido(sub: string, nivel: number, ...opciones: [rasgo: string, opcion: string][]): Estado {
  const c = clases.find((x) => x.subclases?.some((s) => s.id === sub))!, s = c.subclases!.find((x) => x.id === sub)!;
  const e = { ...heroe(c.id, nivel, sub), objetos: [] };
  const suyas = opciones.map(([rasgo, opcion], i) => rasgoDeOpcionTexto(s, REGLAS_TEXTO.find((r) => r.sub === sub && r.rasgo === rasgo)!, opcion, `op${i}`)!);
  return ajustarUsosPorNivel(con(e, { habilidades: [...yo(e).habilidades!, ...suyas], armaduraNatural: undefined } as Partial<Personaje>), yo(e).id);
}
/** Dos criaturas en el mapa, en la casilla que se diga, y la segunda de la party. El bárbaro está en la 0. */
function enMapa(e0: Estado, casillas: Record<string, number>): Estado {
  const bicho = (id: string) => ({ id, criaturaId: 'c1', nombre: id, pvActual: 90, pvMax: 90, condiciones: [], ca: 12 }) as unknown as Instancia;
  const ficha = (actorId: string, x: number) => ({ id: `f-${actorId}`, actorId, escenaId: 's', x, y: 0 }) as unknown as Ficha;
  return {
    ...e0, party: { ...e0.party, reglas: { ...e0.party.reglas, automatismos: { cadaUnoSuSalvacion: false } } },
    escenas: [{ id: 's', nombre: 's', ancho: 40, alto: 10 }] as unknown as Estado['escenas'], mesa: { activa: 's' } as Estado['mesa'],
    bestiario: [{ id: 'c1', nombre: 'c1', tipo: 'Humanoide', desafio: '1', fue: 10, des: 10, con: 10, int: 10, sab: 10, car: 10, ca: 12, pv: 90, habilidades: [] }] as unknown as Estado['bestiario'],
    instancias: [bicho('i1'), bicho('i2')], fichas: [ficha(yo(e0).id, 0), ...Object.entries(casillas).map(([k, x]) => ficha(k === 'amigo' ? e0.personajes[1].id : k, x))],
  } as Estado;
}
const usar = (e: Estado, nombre: string, opcion?: string, extra = {}) => {
  const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: quienPorNombre(yo(e), nombre).id, ...(opcion ? { opcion } : {}), ...extra }, {}, () => 3);
  if (!r.ok) throw new Error(`${nombre}: ${r.motivo}`);
  return aplicarRasgo(e, r.plan);
};
const receta = (e: Estado, nombre: string) => recetaDe(e, yo(e), quienPorNombre(yo(e), nombre))!;
const dano = (e: Estado, tipo: string, id = yo(e).id) => ajustarDano(actorDe(e, id)!, 20, tipo).dano;

describe('guerrero totémico (2014)', () => {
  it('el oso, en Furia, resiste todo menos el psíquico', () => {
    const e = elegido(TOTEM, 3, ['Totem Spirit', 'Bear']);
    expect(dano(e, 'fuego')).toBe(20);
    expect(dano(enFuria(e), 'fuego')).toBe(10);
    expect(dano(enFuria(e), 'fuerza')).toBe(10);
    expect(dano(enFuria(e), 'psíquico')).toBe(20);
  });
  it('el alce corre 15 pies más, el águila de nivel 14 vuela y se le escapa a los ataques de oportunidad', () => {
    const alce = elegido(TOTEM, 3, ['Totem Spirit', 'Elk']);
    expect(h(enFuria(alce)).velocidad.caminar.total - h(alce).velocidad.caminar.total).toBe(15);
    const aguila = elegido(TOTEM, 14, ['Totem Spirit', 'Eagle'], ['Totemic Attunement', 'Eagle']);
    expect(h(aguila).velocidad.volar.total).toBe(0);
    expect(h(enFuria(aguila)).velocidad.volar.total).toBe(h(aguila).velocidad.caminar.total);
    expect(esquivaAlIrse(aguila, yo(aguila))).toBeNull();
    expect(esquivaAlIrse(enFuria(aguila), yo(enFuria(aguila)))).toBe('Águila totémica');
    expect(receta(aguila, 'Espíritu totémico: Eagle').opciones![0]).toMatchObject({ recurso: 'adicional', comunes: ['correr'], bloqueo: 'Solo en Furia' });
  });
  it('el oso de nivel 6 carga el doble', () => {
    const sin = elegido(TOTEM, 6), oso = elegido(TOTEM, 6, ['Aspect of the Beast', 'Bear']);
    expect(cargaMaxDe(oso, yo(oso))).toBe(2 * cargaMaxDe(sin, yo(sin)));
  });
  it('el lobo da ventaja cuerpo a cuerpo a sus amigos contra quien tenga a 5 pies, no a él ni a distancia', () => {
    const e = enMapa(enFuria(elegido(TOTEM, 3, ['Totem Spirit', 'Wolf'])), { i1: 1, i2: 6, amigo: 2 });
    const amigo = e.personajes[1].id;
    expect(contraObjetivo(e, 'i1', { cac: true, atacante: amigo }).vent.join()).toMatch(/lobo/);
    expect(contraObjetivo(e, 'i1', { cac: false, atacante: amigo }).vent.join()).not.toMatch(/lobo/);
    expect(contraObjetivo(e, 'i2', { cac: true, atacante: amigo }).vent.join()).not.toMatch(/lobo/);
    expect(contraObjetivo(e, 'i1', { cac: true, atacante: yo(e).id }).vent.join()).not.toMatch(/lobo/);
    expect(porLaFuria(con(e, { efectos: [] }), amigo, 'i1', { cac: true }).vent).toEqual([]);
  });
  it('el oso de nivel 14 estorba a quien tenga al lado si ataca a otro; el alce y el lobo derriban', () => {
    const e = enMapa(enFuria(elegido(TOTEM, 14, ['Totemic Attunement', 'Bear'])), { i1: 1, i2: 6, amigo: 2 });
    const amigo = e.personajes[1].id;
    expect(contraObjetivo(e, amigo, { cac: true, atacante: 'i1' }).desv.join()).toMatch(/oso/);
    expect(contraObjetivo(e, amigo, { cac: true, atacante: 'i2' }).desv.join()).not.toMatch(/oso/);
    expect(contraObjetivo(e, yo(e).id, { cac: true, atacante: 'i1' }).desv.join()).not.toMatch(/oso/);
    const lobo = usar(enMapa(enFuria(elegido(TOTEM, 14, ['Totemic Attunement', 'Wolf'])), { i1: 1 }), 'Vínculo totémico: Wolf', undefined, { criaturas: ['i1'] });
    expect(lobo.instancias!.find((i) => i.id === 'i1')!.condiciones).toContain('Derribado');
    const alce = usar(enMapa(enFuria(elegido(TOTEM, 14, ['Totemic Attunement', 'Elk'])), { i1: 1 }), 'Vínculo totémico: Elk', undefined, { criaturas: ['i1'] });
    const i1 = alce.instancias!.find((i) => i.id === 'i1')!;
    expect(i1.condiciones).toContain('Derribado');
    expect(i1.pvActual).toBe(84);
  });
});

describe('corazón salvaje (2024)', () => {
  const base = () => enMapa(elegido(SALVAJE, 14), { i1: 1, i2: 6, amigo: 2 });
  it('la Furia salvaje no es otra Furia: no gasta usos y solo vale en Furia', () => {
    const e = base();
    expect(quienPorNombre(yo(e), 'Rage of the Wilds').usosMax).toBeUndefined();
    expect(receta(e, 'Rage of the Wilds').bloqueo).toBe('Solo en Furia');
    // Una ficha de antes, con los usos de la Furia puestos en ella
    const vieja = con(e, { habilidades: yo(e).habilidades!.map((x) => (x.nombre === 'Rage of the Wilds' ? { ...x, usosMax: 5, usos: 5, recarga: 'Descanso largo' } : x)) });
    expect(quienPorNombre(yo(ajustarUsosPorNivel(vieja, yo(vieja).id)), 'Rage of the Wilds').usosMax).toBeUndefined();
    expect(quienPorNombre(yo(ajustarUsosPorNivel(vieja, yo(vieja).id)), 'Rage').usosMax).toBe(5);
  });
  it('el oso resiste todo salvo fuerza, necrótico, psíquico y radiante; elegir otro lo cambia y al acabar la Furia se va', () => {
    const oso = usar(enFuria(base()), 'Rage of the Wilds', 'oso');
    expect([dano(oso, 'fuego'), dano(oso, 'veneno'), dano(oso, 'fuerza'), dano(oso, 'radiante')]).toEqual([10, 10, 20, 20]);
    const lobo = usar(oso, 'Rage of the Wilds', 'lobo');
    expect(yo(lobo).efectos!.map((x) => x.nombre)).toEqual([FURIA, 'Furia salvaje: lobo']);
    expect(contraObjetivo(lobo, 'i1', { cac: false, atacante: lobo.personajes[1].id }).vent.join()).toMatch(/lobo/);
    const fin = aplicarAccion(lobo, accion({ tipo: 'quitar-efecto', personajeId: yo(lobo).id, efectoId: 'furia' }, { rol: { tipo: 'dm' }, actor: 'DM' }));
    expect(yo(fin).efectos).toEqual([]);
  });
  it('el poder salvaje: el halcón vuela y el león estorba a los de al lado', () => {
    const halcon = usar(enFuria(base()), 'Power of the Wilds', 'halcon');
    expect(h(halcon).velocidad.volar.total).toBe(h(halcon).velocidad.caminar.total);
    const leon = usar(halcon, 'Power of the Wilds', 'leon');
    expect(h(leon).velocidad.volar.total).toBe(0);
    expect(contraObjetivo(leon, leon.personajes[1].id, { cac: true, atacante: 'i1' }).desv.join()).toMatch(/león/);
  });
  it('el búho ve en la oscuridad, la pantera trepa y el salmón nada', () => {
    const de = (o: string) => h(elegido(SALVAJE, 6, ['Aspect of the Wilds', o])), sin = h(elegido(SALVAJE, 6));
    const ve = (x: typeof sin) => x.sentidos.find((s) => /oscuridad/i.test(s.nombre))?.pies ?? 0;
    expect(ve(de('Owl')) - ve(sin)).toBe(60);
    // Con la visión de su raza, 60 pies más
    const drow = elegido(SALVAJE, 6, ['Aspect of the Wilds', 'Owl']);
    expect(ve(h(con(drow, { habilidades: [...yo(drow).habilidades!, { id: 'r', nombre: 'Darkvision', tipo: 'raza', compendioId: 'raza:x', modificadores: [{ objetivo: 'sentido:oscuridad', valor: 60, fijar: true }] } as never] })))).toBe(120);
    expect(de('Panther').velocidad.trepar.total).toBe(sin.velocidad.caminar.total);
    expect(de('Salmon').velocidad.nadar.total).toBe(sin.velocidad.caminar.total);
  });
  it('la Furia de los dioses del fanático tiene su uso y sus resistencias', () => {
    const e = enFuria(elegido('subclase:barbarian-zealot-2024', 14));
    expect(quienPorNombre(yo(e), 'Rage of the Gods')).toMatchObject({ usosMax: 1, recarga: 'Descanso largo' });
    const tras = usar(e, 'Rage of the Gods');
    expect(dano(tras, 'radiante')).toBe(10);
    expect(h(tras).velocidad.volar.total).toBe(h(tras).velocidad.caminar.total);
  });
});

describe('heraldo de la tormenta (2014)', () => {
  it('su aura hace lo de su entorno, con los números de su nivel', () => {
    const e = enMapa(enFuria(elegido(TORMENTA, 14, ['Storm Aura', 'Desert'])), { i1: 1, i2: 2 });
    expect(receta(e, 'Storm Aura').opciones!.map((o) => o.id)).toEqual(['desert', 'desert-entrar']);
    const tras = usar(e, 'Storm Aura', 'desert', { criaturas: ['i1', 'i2'] });
    expect(tras.instancias!.map((i) => i.pvActual)).toEqual([86, 86]);
    expect(receta(e, 'Raging Storm').opciones!.map((o) => o.id)).toEqual(['desert']);
    const mar = enMapa(enFuria(elegido(TORMENTA, 14, ['Storm Aura', 'Sea'])), { i1: 1 });
    expect(receta(mar, 'Storm Aura').opciones![0]).toMatchObject({ dados: '2d6', etiqueta: 'relámpago', salvacion: { car: 'des' } });
    expect(usar(mar, 'Raging Storm', 'sea', { criaturas: ['i1'] }).instancias![0].condiciones).toContain('Derribado');
  });
  it('la tundra da PV temporales y deja a quien falle sin moverse', () => {
    const e = enMapa(enFuria(elegido(TORMENTA, 14, ['Storm Aura', 'Tundra'])), { i1: 1, amigo: 2 });
    const tras = usar(e, 'Storm Aura', 'tundra', { objetivoId: e.personajes[1].id });
    expect(tras.personajes[1].pvTemporales).toBe(4);
    const helado = usar(e, 'Raging Storm', 'tundra', { criaturas: ['i1'] });
    expect(actorDe(helado, 'i1')!.velocidad.caminar ?? 0).toBe(0);
  });
  it('desde el nivel 10, los aliados a 10 pies resisten lo mismo', () => {
    const e = enMapa(enFuria(elegido(TORMENTA, 10, ['Storm Aura', 'Desert'])), { amigo: 2 });
    const amigo = e.personajes[1].id;
    expect(dano(e, 'fuego', amigo)).toBe(10);
    expect(dano({ ...e, fichas: e.fichas!.map((f) => (f.actorId === amigo ? { ...f, x: 5 } : f)) }, 'fuego', amigo)).toBe(20);
  });
});

describe('cazador', () => {
  const arma = (e: Estado): Estado => ({ ...e, objetos: [{ id: 'arco', nombre: 'Arco', tipo: 'arma', dado: '1d8', tipoDano: 'perforante', ranuraEquipo: 'distancia', equipadoEn: { ranura: 'distancia', indice: 0 }, propietario: { tipo: 'personaje', id: yo(e).id }, categoria: 'arma', cantidad: 1, modificadores: [], habilidades: [], propiedades: ['municion'] }] as unknown as Estado['objetos'] });
  for (const [ed, sub] of [['2014', 'subclase:ranger-hunter'], ['2024', 'subclase:ranger-hunter-2024']] as const) {
    it(`Colossus Slayer (${ed}): 1d8 más, solo si ya le faltan PV`, () => {
      const e = arma(enMapa(elegido(sub, 5, ["Hunter's Prey", 'Colossus Slayer']), { i1: 1 }));
      const a = h(e).ataques.find((x) => x.objeto.id === 'arco')!;
      const ofrece = (x: Estado) => extrasOfrecidos(x, a, { atacanteId: yo(x).id, objetivoId: 'i1' }).map((y) => y.origen);
      expect(ofrece(e)).toEqual([]);
      expect(ofrece({ ...e, instancias: e.instancias!.map((i) => ({ ...i, pvActual: 40 })) })).toEqual(['Colossus Slayer']);
    });
    it(`tácticas defensivas (${ed})`, () => {
      const horda = elegido(sub, 7, ['Defensive Tactics', 'Escape the Horde']);
      expect(esquivaAlIrse(horda, yo(horda))).toBe('Escape the Horde');
      const e0 = enMapa(elegido(sub, 7, ['Defensive Tactics', 'Multiattack Defense']), { i1: 1 });
      const golpe = (fecha: number, impacta: boolean) => ({ id: `r${fecha}`, fecha, autor: 'DM', tipo: 'lanzamiento', lanzamiento: { criatura: 'i1', ataques: [{ actorId: yo(e0).id, impacta, cac: true }] } }) as unknown as EntradaRegistro;
      const e = (r: EntradaRegistro[]) => ({ ...e0, registro: r, encuentro: { activo: true, turno: 'i1', turnoDesde: 100, orden: [] } }) as unknown as Estado;
      expect(defensaMultiple(e([golpe(50, true), golpe(110, false)]), yo(e0).id, 'i1')).toBeNull();
      expect(defensaMultiple(e([golpe(110, true)]), yo(e0).id, 'i1')?.ed).toBe(ed);
      expect(defensaMultiple(e([golpe(110, true)]), yo(e0).id, 'i2')).toBeNull();
      expect(contraObjetivo(e([golpe(110, true)]), yo(e0).id, { cac: true, atacante: 'i1' }).desv.includes('Multiattack Defense')).toBe(ed === '2024');
    });
  }
  it('la Evasión que se elige a nivel 15 (2014) es la Evasión', () => {
    const e = elegido('subclase:ranger-hunter', 15, ["Superior Hunter's Defense", 'Evasion']);
    expect(evasionDe(e, yo(e).id)).toBe(true);
    expect(evasionDe(elegido('subclase:ranger-hunter', 15), yo(e).id)).toBe(false);
  });
});

it('cada regla tiene su rasgo o su opción en el compendio', () => {
  const nombres = new Set<string>();
  for (const c of clases) for (const s of c.subclases ?? []) for (const r of s.rasgos ?? []) nombres.add(`${c.version}|${r.nombre}`);
  for (const r of REGLAS_TEXTO) for (const o of r.opciones) nombres.add(`${r.version}|${r.titulo}: ${o}`);
  const vistas = new Set([...nombres].map((x) => { const [ed, n] = x.split('|'); return reglaEfecto(n, ed as '2014' | '2024'); }));
  expect(REGLAS_OPCION.filter((r) => !vistas.has(r)).map((r) => String(r.nombre))).toEqual([]);
});
