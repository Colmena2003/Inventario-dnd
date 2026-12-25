// Las reacciones que faltaban, con los rasgos reales del compendio de cada edición: Soul of Vengeance, Mage Slayer, Armor of
// Hexes, Instinctive Charm, Cutting Words sobre el daño y Sentinel at Death's Door de 2014. De punta a punta, como en la mesa.

import { describe, expect, it } from 'vitest';
import dotes from '../data/compendio/dotes.json';
import { accion, aplicarAccion, type CuerpoAccion } from './acciones';
import { actorDe } from './actor';
import { prepararAtaqueCriatura } from './ataqueCriatura';
import { armasContra, contraataquesPendientes } from './contraataque';
import { lanzarConjuro } from './conjuros';
import { economiaDe } from './economia';
import { autorDelDano, rompeConcentracion } from './golpesDeClase';
import { heroe } from './heroePrueba';
import { misReacciones } from './misReacciones';
import { proteccionesDe, valorProteccion, type Proteccion } from './proteger';
import { ajustarUsosPorNivel, recetaDe } from './rasgosAuto';
import { crearEntrada } from './registro';
import { ventajaContraConjuros } from './resistenciaMagica';
import type { Estado, HabilidadPj, Personaje, TarjetaLanzamiento } from './tipos';
import { atajosContraGolpe, automaticaDe, ESPERA_MS, quienesPueden, recibe } from './ventanaRespuesta';

const yo = (e: Estado) => e.personajes[0];
const otro = (e: Estado) => e.personajes[1];
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, { rol: { tipo: 'dm' }, actor: 'DM' }));
const garra = {
  id: 'garra', tipo: 'accion', nombre: 'Garra', gasto: 'accion',
  ataque: { tirada: { alcance: 'cac', clase: 'arma', car: 'fue', competente: true }, alcancePies: 5, objetivos: 1, danos: [{ cantidad: 2, caras: 6, car: 'fue', tipo: 'cortante' }] },
};
/** El orco (+4 de FUE), el héroe a su lado, otro personaje también a 5 pies y un lobo a 5 pies del orco. `lejos`: el lobo se va. */
function mesa(clase: string, nivel: number, sub: string | undefined, cambios: Partial<Personaje> = {}, o: { mapa?: false; inmune?: true; lobo?: number; amigo?: number } = {}): Estado {
  const e0 = heroe(`clase:${clase}`, nivel, sub && `subclase:${sub}`, { pvActual: 100, ...cambios });
  const e = ajustarUsosPorNivel(e0, yo(e0).id);
  const criatura = (id: string, nombre: string, ca: number, mas = {}) => ({ id, nombre, actitud: 'agresiva', tamano: 'Mediano', ca, pv: 90, desafio: '5', caracteristicas: { fue: 18, des: 10, con: 10, int: 10, sab: 10, car: 10 }, habilidades: [garra], botin: [], creada: 1, actualizada: 1, ...mas });
  const i = (id: string, criaturaId: string, nombre: string) => ({ id, criaturaId, nombre, numero: 1, pvActual: 90, pvMax: 90, condiciones: [], creada: 1 });
  const f = (actorId: string, x: number, y: number) => ({ id: `f-${actorId}`, escenaId: 'esc', actorId, x, y, creada: 1, actualizada: 1 });
  return {
    ...e, registro: [], personajes: e.personajes.slice(0, 2).map((p) => ({ ...p, condiciones: [], efectos: p.efectos ?? [], pvActual: 100, pvMax: 100, resistencias: [], ...(p.id === yo(e).id ? {} : { habilidades: [], efectos: [] }) })),
    bestiario: [criatura('c-orco', 'Orco', 15, o.inmune ? { inmuneCondiciones: ['hechizado'] } : {}), criatura('c-lobo', 'Lobo', 5)] as never,
    instancias: [i('orco', 'c-orco', 'Orco'), i('lobo', 'c-lobo', 'Lobo')] as never,
    ...(o.mapa === false ? { escenas: [], fichas: [] } : {
      escenas: [{ id: 'esc', nombre: 'Prado', visible: true, cuadricula: { px: 50 }, creada: 1, actualizada: 1 }] as never, mesa: { activa: 'esc' },
      fichas: [f('orco', 10, 10), f(yo(e).id, 9, 10), f(otro(e).id, 10, o.amigo ?? 20), f('lobo', o.lobo ?? 11, 10)] as never,
    }),
  };
}
const dados = (d20: number, salva = 3, resto = 3) => { let n = 0; return (c: number) => (c === 20 ? (n++ ? salva : d20) : resto); };
/** El orco ataca: la tarjeta queda esperando si alguien puede responder. */
function ataca(e: Estado, aQuien: string, generar: (c: number) => number) {
  const r = prepararAtaqueCriatura(e, { instanciaId: 'orco', habilidadId: 'garra', objetivos: [aQuien] }, generar);
  if (!r.ok) throw new Error(r.motivo);
  const entrada = crearEntrada({ autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta });
  const quienes = quienesPueden(e, r.plan.detalle);
  return { id: entrada.id, d: r.plan.detalle[0], quienes, e: hacer(e, { tipo: 'ataque-criatura', plan: r.plan, entrada, ...(quienes.length ? { espera: { hasta: 1000 + ESPERA_MS, quienes } } : {}) }) };
}
const tarjeta = (e: Estado, id: string): TarjetaLanzamiento => (e.registro!.find((y) => y.id === id) as { lanzamiento: TarjetaLanzamiento }).lanzamiento;
const responde = (x: { e: Estado; id: string }, pr: Proteccion, valor?: number) => ({ id: x.id, e: hacer(x.e, {
  tipo: 'responder-ventana', entradaId: x.id, actorId: pr.uso.personajeId, reaccion: 'protege', protege: { id: pr.id, sobre: pr.sobre, ...(pr.destino ? { destino: pr.destino } : {}) },
  ...(valor !== undefined ? { valor } : {}), entrada: crearEntrada({ autor: 'x', quien: pr.uso.personajeId, tipo: 'mensaje', texto: 'usa' }),
}) });
const resuelve = (x: { e: Estado; id: string }) => hacer(x.e, { tipo: 'resolver-ventana', entradaId: x.id });
const de = (e: Estado, d: Parameters<typeof proteccionesDe>[2], id: string) => proteccionesDe(e, yo(e).id, d).filter((x) => x.id === id);
const pv = (e: Estado, id: string) => (e.personajes.find((p) => p.id === id) ?? e.instancias!.find((i) => i.id === id))!.pvActual;
const marca = (e: Estado, nombre: string): Estado => ({ ...e, instancias: e.instancias!.map((i) => (i.id === 'orco' ? { ...i, efectos: [{ id: 'm', nombre, lanzadorId: yo(e).id, duracion: { tipo: 'indefinida' }, modificadores: [] }] } : i)) });
const dote = (version: string): HabilidadPj => { const x = (dotes as unknown as (HabilidadPj & { version: string })[]).find((y) => y.nombre === 'Mage Slayer' && y.version === version)!; return { ...x, id: 'ms', tipo: 'dote' }; };

// [TCE] «When a creature affected by your Emboldening Bond is about to take damage, a second bonded creature within 30 feet of the
// first can use its reaction to teleport … The second creature then takes all the damage instead»; con Expansive Bond, 60 pies
describe('Protective Bond: recibe el daño por otro vinculado', () => {
  const vinculo = { id: 'v', nombre: 'Vínculo alentador', modificadores: [], duracion: { tipo: 'indefinida' } } as never;
  const unidos = (e: Estado): Estado => ({ ...e, personajes: e.personajes.map((p) => ({ ...p, efectos: [vinculo] })) });
  const puede = (nivel: number, amigo: number, atados = true) => {
    const e0 = mesa('cleric', nivel, 'cleric-peace-tce', {}, { amigo }), e = atados ? unidos(e0) : e0;
    return { x: ataca(e, otro(e).id, dados(15)), e };
  };
  it('a 30 pies y los dos vinculados: el daño entero pasa al clérigo', () => {
    const { x } = puede(6, 11), [pr] = de(x.e, x.d, 'vinculados');
    expect(pr.hace).toBe('asume');
    const r = resuelve(responde(x, pr));
    expect(pv(r, otro(r).id)).toBe(100);
    expect(pv(r, yo(r).id)).toBe(100 - recibe(x.d));
  });
  it('sin vínculo o a más de 30 pies, no; con Expansive Bond, hasta 60', () => {
    const cuantas = (n: number, amigo: number, atados?: boolean) => { const { x } = puede(n, amigo, atados); return de(x.e, x.d, 'vinculados').length; };
    expect(cuantas(6, 11, false)).toBe(0);
    expect(cuantas(6, 20)).toBe(0);
    expect(cuantas(17, 20)).toBe(1);
  });
});

describe("Sentinel at Death's Door (2014): el crítico pasa a golpe normal", () => {
  const e = mesa('cleric', 6, 'cleric-grave-xge');
  it('quita los dados del crítico y gasta un uso', () => {
    // 4d6 (3 cada uno) + 4 = 16; sin el crítico, 2d6 + 4 = 10
    const x = ataca(e, yo(e).id, dados(20));
    expect(recibe(x.d)).toBe(16);
    const [pr] = de(x.e, x.d, 'umbral');
    expect(pr.hace).toBe('normal');
    const r = resuelve(responde(x, pr));
    expect(pv(r, yo(e).id)).toBe(90);
    expect(yo(r).habilidades!.find((h) => /Sentinel/.test(h.nombre))!.usos).toBe(2);
  });
  it('vale para otro a 30 pies y no para un golpe normal ni más lejos', () => {
    const c = mesa('cleric', 6, 'cleric-grave-xge', {}, { amigo: 11 });
    expect(de(c, ataca(c, otro(c).id, dados(20)).d, 'umbral')).toHaveLength(1);
    expect(de(e, ataca(e, yo(e).id, dados(19)).d, 'umbral')).toHaveLength(0);
    const lejos = { ...c, fichas: c.fichas!.map((f) => (f.actorId === yo(c).id ? { ...f, x: 30 } : f)) };
    expect(de(lejos, ataca(c, otro(c).id, dados(20)).d, 'umbral')).toHaveLength(0);
  });
  it('el de 2024 sigue siendo la mitad del daño', () => {
    const n = mesa('cleric-2024', 6, 'cleric-grave-2024-rhw');
    expect(de(n, ataca(n, yo(n).id, dados(20)).d, 'umbral')[0].hace).toBe('mitad');
  });
  it('un crítico que deja de serlo al cambiar la tirada hace daño normal', () => {
    const b = mesa('bard', 6, 'bard-lore');
    const x = ataca(b, yo(b).id, dados(20));
    const t = tarjeta(x.e, x.id).tiradas[0].tirada;
    const y = hacer(x.e, { tipo: 'ajustar-tirada', entradaId: x.id, tiradaId: t.id, ajuste: { tipo: 'valor', valor: 19 }, origen: 'x', autor: 'x' });
    expect(pv(resuelve({ e: y, id: x.id }), yo(b).id)).toBe(90);
  });
});

describe('Armor of Hexes: 1d6, y con 4 o más falla', () => {
  const e = marca(mesa('warlock', 10, 'warlock-hexblade-xge'), 'Maldición del filo');
  it('solo contra su maldito', () => {
    const sin = mesa('warlock', 10, 'warlock-hexblade-xge');
    expect(de(sin, ataca(sin, yo(sin).id, dados(19)).d, 'maleficios')).toHaveLength(0);
  });
  it('con 4 falla, también un crítico («regardless of its roll»); con 3 sigue y la reacción se gasta', () => {
    for (const [saca, vida] of [[4, 100], [3, 84]]) {
      const x = ataca(e, yo(e).id, dados(20)), [pr] = de(x.e, x.d, 'maleficios');
      const y = responde(x, pr, valorProteccion(pr, saca));
      expect(economiaDe(y.e, yo(e).id).reaccion).toBeTruthy();
      expect(pv(resuelve(y), yo(e).id)).toBe(vida);
    }
  });
  it('lo que ha hecho fallar no vuelve a impactar al cambiar la tirada', () => {
    const x = ataca(e, yo(e).id, dados(19)), [pr] = de(x.e, x.d, 'maleficios'), y = responde(x, pr, 6);
    const z = hacer(y.e, { tipo: 'ajustar-tirada', entradaId: x.id, tiradaId: tarjeta(y.e, x.id).tiradas[0].tirada.id, ajuste: { tipo: 'sumar', n: 5 }, origen: 'x', autor: 'x' });
    expect(pv(resuelve({ e: z, id: x.id }), yo(e).id)).toBe(100);
  });
});

describe('Cutting Words sobre el daño', () => {
  for (const [c, s] of [['bard', 'bard-lore'], ['bard-2024', 'bard-lore-2024']]) {
    it(`${c}: resta su dado y gasta una Inspiración`, () => {
      const e = mesa(c, 6, s, {}, { amigo: 11 });
      const x = ataca(e, otro(e).id, dados(19)), [pr] = de(x.e, x.d, 'cortantes');
      expect(pr.dados).toBe('1d8');
      const r = resuelve(responde(x, pr, 7));
      expect(pv(r, otro(e).id)).toBe(97);
      expect(yo(r).habilidades!.find((h) => /^Bardic Inspiration/.test(h.nombre))!.usos).toBe(2);
    });
    it(`${c}: a 60 pies de quien ataca, y una sola preferencia para el ataque y el daño`, () => {
      const e = mesa(c, 6, s, {}, { amigo: 11 }), x = ataca(e, otro(e).id, dados(12));
      expect(atajosContraGolpe(x.e, yo(e).id, x.d).some((a) => a.id === 'cortantes')).toBe(true);
      const lejos = { ...x.e, fichas: x.e.fichas!.map((f) => (f.actorId === yo(e).id ? { ...f, x: 40 } : f)) };
      expect(de(lejos, x.d, 'cortantes')).toHaveLength(0);
      expect(atajosContraGolpe(lejos, yo(e).id, x.d).some((a) => a.id === 'cortantes')).toBe(false);
      expect(misReacciones(e, yo(e)).filter((m) => m.id === 'cortantes')).toHaveLength(1);
    });
  }
  it('en 2014 no afecta a quien no puede quedar hechizado; en 2024, sí', () => {
    const a = mesa('bard', 6, 'bard-lore', {}, { inmune: true }), b = mesa('bard-2024', 6, 'bard-lore-2024', {}, { inmune: true });
    expect(de(a, ataca(a, yo(a).id, dados(19)).d, 'cortantes')).toHaveLength(0);
    expect(de(b, ataca(b, yo(b).id, dados(19)).d, 'cortantes')).toHaveLength(1);
  });
});

describe('Instinctive Charm', () => {
  const m14 = (o = {}) => mesa('wizard', 6, 'wizard-enchantment', {}, o), m24 = (o = {}) => mesa('wizard-2024', 10, 'wizard-enchanter-2024-au', {}, o);
  it('2014: se ofrece aunque falle, y el más cercano se lleva el golpe con la misma tirada', () => {
    const e = m14();
    // Un 2 contra la maga falla; contra el lobo (CA 5), acierta: 2d6 + 4 = 10
    const x = ataca(e, yo(e).id, dados(2)), [pr] = de(x.e, x.d, 'instintivo');
    expect(x.d.impacta).toBe(false);
    expect(pr).toMatchObject({ ciega: true, destino: 'lobo' });
    const r = resuelve(responde(x, pr));
    expect(pv(r, yo(e).id)).toBe(100);
    expect(pv(r, 'lobo')).toBe(80);
  });
  it('2014: sin otra criatura a su alcance, o si no puede quedar hechizado, no se ofrece', () => {
    for (const o of [{ lobo: 20 }, { inmune: true }]) { const e = m14(o); expect(de(e, ataca(e, yo(e).id, dados(19)).d, 'instintivo')).toHaveLength(0); }
  });
  it('2014: empatados, elige el Máster', () => {
    const e = m14({ amigo: 11 }), x = ataca(e, yo(e).id, dados(19)), [pr, ...mas] = de(x.e, x.d, 'instintivo');
    expect(mas).toHaveLength(0);
    expect(pr.destino).toBeUndefined();
    const y = responde(x, pr);
    expect(tarjeta(y.e, x.id).objetivos[0].cambios.join()).toMatch(/elige el Máster/);
    expect(pv(resuelve(y), yo(e).id)).toBe(100);
  });
  it('2014: si supera la salvación, el golpe sigue y no se le puede volver a usar; no gasta usos', () => {
    const e = m14(), x = ataca(e, yo(e).id, dados(19, 20)), [pr] = de(x.e, x.d, 'instintivo');
    const r = resuelve(responde(x, pr));
    expect(pv(r, yo(e).id)).toBe(90);
    const fresca = { ...r, personajes: r.personajes.map((p) => ({ ...p, economia: undefined })) } as Estado;
    expect(ataca(fresca, yo(e).id, dados(19)).d.desvio).toBeUndefined();
    expect(recetaDe(e, yo(e), yo(e).habilidades!.find((h) => h.nombre === 'Instinctive Charm')!)?.usos).toBeFalsy();
  });
  it('2024: solo si le da, elige a quién y es una vez; un encantamiento con espacio se lo devuelve', () => {
    const e = m24({ amigo: 11 });
    expect(de(e, ataca(e, yo(e).id, dados(2)).d, 'instintivo')).toHaveLength(0);
    const x = ataca(e, yo(e).id, dados(19)), l = de(x.e, x.d, 'instintivo');
    expect(l.map((y) => y.destino).sort()).toEqual([otro(e).id, 'lobo'].sort());
    const r = resuelve(responde(x, l.find((y) => y.destino === 'lobo')!));
    expect([pv(r, yo(e).id), pv(r, 'lobo')]).toEqual([100, 80]);
    const usos = (z: Estado) => yo(z).habilidades!.find((h) => h.nombre === 'Instinctive Charm')!.usos;
    expect(usos(r)).toBe(0);
    const con = (escuela: string): Estado => ({ ...r, personajes: r.personajes.map((p, i) => (i ? p : { ...p, habilidades: [...p.habilidades!, { id: 'cj', nombre: 'Sleep', tipo: 'conjuro', conjuro: { nivel: 1, escuela, ritual: true } } as HabilidadPj] })) });
    expect(usos(lanzarConjuro(con('Encantamiento'), yo(e).id, 'cj', { nivel: 1 }))).toBe(1);
    expect(usos(lanzarConjuro(con('Evocación'), yo(e).id, 'cj', { nivel: 1 }))).toBe(0);
    expect(usos(lanzarConjuro(con('Encantamiento'), yo(e).id, 'cj', { nivel: 1, ritual: true }))).toBe(0);
  });
  it('2024: si va contra un compañero con Escudo, la tarjeta le espera a él', () => {
    const e0 = m24({ amigo: 11 });
    const e = { ...e0, objetos: [], personajes: e0.personajes.map((p, i) => (i ? { ...p, espaciosMax: [2], espaciosUsados: [], habilidades: [{ id: 'esc', nombre: 'Shield', tipo: 'conjuro', coste: '1 reacción', conjuro: { nivel: 1 } }] } : p)) } as Estado;
    const x = ataca(e, yo(e).id, dados(Math.max(actorDe(e, otro(e).id)!.ca!, actorDe(e, yo(e).id)!.ca!) - 7)), pr = de(x.e, x.d, 'instintivo').find((y) => y.destino === otro(e).id)!;
    const w = tarjeta(responde(x, pr).e, x.id).espera!;
    expect(w.quienes.some((q) => q.actorId === otro(e).id && q.reacciones.includes('escudo'))).toBe(true);
  });
  it('sin mapa se ofrece y lo del otro queda dicho; nunca se usa sola', () => {
    const e = m24({ mapa: false }), x = ataca(e, yo(e).id, dados(19)), [pr] = de(x.e, x.d, 'instintivo');
    expect(tarjeta(responde(x, pr).e, x.id).objetivos[0].cambios.join()).toMatch(/a mano/);
    const sola = { ...x.e, personajes: x.e.personajes.map((p, i) => (i ? p : { ...p, reacciones: { instintivo: 'sola' as const } })) };
    expect(automaticaDe(sola, tarjeta(sola, x.id), yo(e).id)).toBeNull();
  });
});

describe('Soul of Vengeance', () => {
  for (const [c, s] of [['paladin', 'paladin-vengeance'], ['paladin-2024', 'paladin-vengeance-2024']]) {
    it(`${c}: ataca a quien lleva su voto, acierte o falle y sea contra quien sea`, () => {
      for (const d20 of [19, 2]) {
        const e = marca(mesa(c, 15, s, {}, { amigo: 11 }), 'Voto de enemistad');
        const r = ataca(e, otro(e).id, dados(d20)).e, ahora = r.registro![0].fecha + 1;
        const l = contraataquesPendientes(r, yo(e).id, ahora).filter((y) => y.id === 'soul-vengeance');
        expect(l).toHaveLength(1);
        expect(armasContra(r, yo(r), l[0]).length).toBeGreaterThan(0);
        const sin = ataca(mesa(c, 15, s, {}, { amigo: 11 }), otro(e).id, dados(d20)).e;
        expect(contraataquesPendientes(sin, yo(e).id, ahora)).toHaveLength(0);
      }
    });
  }
});

describe('Mage Slayer', () => {
  const con = (v: '2014' | '2024') => { const e = mesa(v === '2014' ? 'fighter' : 'fighter-2024', 5, undefined); return { ...e, personajes: e.personajes.map((p, i) => (i ? p : { ...p, habilidades: [...p.habilidades!, dote(v)] })) }; };
  const lanza = (e: Estado) => hacer(e, { tipo: 'anunciar-conjuro', instanciaId: 'orco', nombre: 'Hold Person', nivel: 2 });
  it('2014: un ataque a quien lanza un conjuro a 5 pies; la de 2024 no lo trae', () => {
    const cuantos = (e: Estado) => { const r = lanza(e); return contraataquesPendientes(r, yo(r).id, r.registro![0].fecha + 1).filter((y) => y.id === 'mage-slayer').length; };
    expect(cuantos(con('2014'))).toBe(1);
    expect(cuantos(con('2024'))).toBe(0);
    const e = con('2014');
    expect(cuantos({ ...e, fichas: e.fichas!.map((f) => (f.actorId === yo(e).id ? { ...f, x: 5 } : f)) })).toBe(0);
  });
  it('2014: ventaja al salvar contra los conjuros de quien está a 5 pies', () => {
    const e = con('2014');
    expect(ventajaContraConjuros(e, yo(e).id, 'sab', 'orco')).toBe('Mage Slayer');
    expect(ventajaContraConjuros(e, yo(e).id, 'sab', 'lobo')).toBeUndefined();
    expect(ventajaContraConjuros(con('2024'), yo(e).id, 'sab', 'orco')).toBeUndefined();
  });
  it('las dos: quien recibe su daño salva la concentración con desventaja', () => {
    for (const v of ['2014', '2024'] as const) {
      const e = con(v);
      expect(rompeConcentracion(e, yo(e).id, 'orco')).toBe('Mage Slayer');
      expect(rompeConcentracion(e, otro(e).id, 'orco')).toBeUndefined();
      const a = accion({ tipo: 'aplicar-dano', entradaId: 'z', peticion: { de: yo(e).id, objetivos: [{ id: 'orco', cantidad: 5 }] } }, { rol: { tipo: 'dm' }, actor: 'DM' });
      expect(autorDelDano(e, a)).toBe(yo(e).id);
    }
  });
});
