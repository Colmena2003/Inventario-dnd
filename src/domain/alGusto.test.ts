// Fase 4: interruptores, golpe no letal, reacciones que protegen o contraatacan y lo que cada uno deja decidido, en las dos
// ediciones y con el compendio de verdad.

import { describe, expect, it } from 'vitest';
import { aplicarAccion, motivoAccion, type Quien } from './acciones';
import { armasContra, contraataquesDe, gastoContra } from './contraataque';
import { colchon, guardaDe, pvGuarda } from './guardas';
import { heroe } from './heroePrueba';
import { hoja } from './hoja';
import { lanzarConjuro } from './conjuros';
import { misReacciones } from './misReacciones';
import { pasivasDe } from './pasivas';
import { modoReaccion } from './preferencias';
import { cambiarPv } from './personajes';
import { conProteccion, proteccionesDe, valorProteccion } from './proteger';
import { prepararRasgo, aplicarRasgo, recetaDe } from './rasgosAuto';
import { automaticaDe, quienesPueden, recibe, responderVentana, type DetalleGolpe, type EsperaRespuesta } from './ventanaRespuesta';
import type { EntradaRegistro, Estado, HabilidadPj, Instancia, Objeto, Personaje, TarjetaLanzamiento } from './tipos';

const yo = (e: Estado) => e.personajes[0];
const con = (e: Estado, c: Partial<Personaje>): Estado => ({ ...e, personajes: e.personajes.map((p, i) => (i ? p : { ...p, ...c })) });
const rasgo = (nombre: string, extra: Partial<HabilidadPj> = {}): HabilidadPj => ({ id: `h-${nombre}`, nombre, tipo: 'dote', ...extra }) as HabilidadPj;
const dar = (e: Estado, ...hs: HabilidadPj[]) => con(e, { habilidades: [...(yo(e).habilidades ?? []), ...hs] });
/** Un ogro (Grande) en juego y un aliado con 30 PV. */
const mesa = (e: Estado): Estado => ({
  ...e,
  personajes: [...e.personajes, { ...yo(e), id: 'aliado', nombre: 'Bruno', habilidades: [], efectos: [], pvMax: 30, pvActual: 30, pvTemporales: 0 }],
  bestiario: [{ id: 'c1', nombre: 'Ogro', tipo: 'Gigante', tamano: 'grande', fue: 19, des: 8, con: 16, int: 5, sab: 7, car: 7, ca: 11, pv: 59, habilidades: [] }] as unknown as Estado['bestiario'],
  instancias: [{ id: 'i1', criaturaId: 'c1', nombre: 'Ogro', pvActual: 59, pvMax: 59, condiciones: [] }] as unknown as Instancia[],
});
const arma = (e: Estado, nombre: string, x: Partial<Objeto>): Estado => ({ ...e, objetos: [
  ...e.objetos.filter((o) => !(o.propietario.tipo === 'personaje' && o.propietario.id === yo(e).id)),
  { id: 'o-arma', nombre, tipo: 'arma', cantidad: 1, propietario: { tipo: 'personaje', id: yo(e).id }, equipadoEn: { ranura: 'cuerpoACuerpo', indice: 0 }, dado: '2d6', tipoDano: 'cortante', ...x } as unknown as Objeto] });
const golpe = (actorId: string, n = 12, x: Partial<DetalleGolpe> = {}): DetalleGolpe => ({ actorId, ataque: { total: 18, nat: 12, ca: 15, distancia: false }, impacta: true, impacto: [{ base: n, n, tipo: 'cortante' }], otro: [], ...x });
const tarjeta = (z: Partial<TarjetaLanzamiento>): Extract<EntradaRegistro, { tipo: 'lanzamiento' }> => ({ id: 'l1', fecha: 1000, autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: { nombre: 'Clava', nivel: 0, criatura: 'i1', tiradas: [], objetivos: [], ...z } }) as unknown as Extract<EntradaRegistro, { tipo: 'lanzamiento' }>;
const esperando = (e: Estado, detalle: DetalleGolpe[]): Estado => {
  const espera: EsperaRespuesta = { hasta: 9e15, quienes: quienesPueden(e, detalle), respuestas: {}, atacanteId: 'i1', detalle, estados: [], curas: [] };
  return { ...e, registro: [tarjeta({ espera, objetivos: detalle.map((d) => ({ personajeId: d.actorId, nombre: d.actorId, cambios: [] })) as unknown as TarjetaLanzamiento['objetivos'] })] };
};
const lanz = (e: Estado) => (e.registro![0] as ReturnType<typeof tarjeta>).lanzamiento;

describe('interruptores', () => {
  const gwm = rasgo('Great Weapon Master');
  const ataque = (e: Estado) => hoja(e, yo(e)).ataques[0];
  it('Great Weapon Master de 2014: −5 y +10 solo encendido y con un arma pesada', () => {
    const e = arma(dar(heroe('clase:fighter', 5), gwm), 'Greatsword', { propiedades: ['pesada', 'a dos manos'] } as Partial<Objeto>);
    const on = con(e, { pasivas: { 'gran-arma': true } });
    expect(pasivasDe(e, yo(e)).find((x) => x.id === 'gran-arma')?.encendida).toBe(false);
    expect(ataque(on).bono.total - ataque(e).bono.total).toBe(-5);
    const n = (d: string) => Number(d.match(/\+(\d+)$/)?.[1] ?? 0);
    expect(n(ataque(on).dano) - n(ataque(e).dano)).toBe(10);
    const ligera = arma(on, 'Shortsword', { dado: '1d6' });
    expect(ataque(ligera).bono.total).toBe(ataque(con(ligera, { pasivas: undefined })).bono.total);
  });
  it('el de 2024 suma la competencia al daño sin tocar el ataque, y viene encendido', () => {
    const e = arma(dar(heroe('clase:fighter-2024', 5), gwm), 'Greatsword', { propiedades: ['pesada', 'a dos manos'] } as Partial<Objeto>);
    const off = con(e, { pasivas: { 'arma-pesada': false } });
    expect(pasivasDe(e, yo(e)).map((x) => x.id)).toEqual(['arma-pesada', 'no-letal']);
    expect(ataque(e).bono.total).toBe(ataque(off).bono.total);
    expect(ataque(e).dano).not.toBe(ataque(off).dano);
  });
});

describe('preferencias', () => {
  it('las cambia su jugador, no otro; «preguntar» no se guarda y repetir la acción da lo mismo', () => {
    const e = mesa(heroe('clase:wizard', 5)), id = yo(e).id;
    const a = { tipo: 'preferencias-pj' as const, id: 'a1', fecha: 1, quien: { rol: { tipo: 'jugador', personajeId: id }, actor: 'A' } as Quien, personajeId: id, reacciones: { escudo: 'sola' as const }, pasivas: { 'no-letal': true } };
    expect(motivoAccion(e, a)).toBeFalsy();
    expect(motivoAccion(e, { ...a, quien: { rol: { tipo: 'jugador', personajeId: 'aliado' }, actor: 'B' } as Quien })).toBeTruthy();
    const r = aplicarAccion(e, a);
    expect(modoReaccion(yo(r), 'escudo')).toBe('sola');
    expect(yo(aplicarAccion(r, a))).toEqual(yo(r));
    const v = aplicarAccion(r, { ...a, id: 'a2', pasivas: undefined, reacciones: { escudo: 'preguntar' } });
    expect(yo(v).reacciones).toBeUndefined();
  });
  it('un personaje de antes, sin nada guardado, pregunta siempre', () => expect(modoReaccion({}, 'escudo')).toBe('preguntar'));
  it('su lista lleva las que tiene, y solo deja en «sola» las que cambian un golpe', () => {
    const e = mesa(dar(heroe('clase:fighter', 5), rasgo('Interception'), rasgo('Sentinel'), rasgo('Defensive Duelist')));
    const l = Object.fromEntries(misReacciones(e, yo(e)).map((x) => [x.id, x.sola]));
    expect(l).toMatchObject({ intercepcion: true, sentinel: false, oportunidad: false });
  });
});

describe('escudos que absorben', () => {
  for (const [c, s, max] of [['clase:wizard', 'subclase:wizard-abjuration', 5 * 2], ['clase:wizard-2024', 'subclase:wizard-abjurer-2024', 5 * 2]] as const) {
    it(`Arcane Ward (${c}): sale al lanzar una abjuración con espacio y para el daño antes que los PV temporales`, () => {
      let e = heroe(c, 5, s);
      const h = rasgo('Shield', { id: 'h-esc', tipo: 'conjuro', conjuro: { nivel: 1, escuela: 'Abjuración' } } as unknown as Partial<HabilidadPj>);
      e = dar(e, h);
      expect(yo(e).habilidades!.some((x) => x.nombre === 'Arcane Ward')).toBe(true);
      const mod = hoja(e, yo(e)).mod.int;
      const r = lanzarConjuro(e, yo(e).id, 'h-esc', { nivel: 1 });
      expect(guardaDe(yo(r))?.guarda).toMatchObject({ pv: max + mod, max: max + mod });
      const t = con(r, { pvActual: 20, pvMax: 40, pvTemporales: 5 });
      const d = cambiarPv(t, yo(t).id, -4).estado;
      expect([pvGuarda(yo(d)), yo(d).pvTemporales, yo(d).pvActual]).toEqual([max + mod - 4, 5, 20]);
      expect(colchon(yo(d))).toBe(max + mod + 1);
    });
  }
});

describe('reacciones que protegen', () => {
  it('Interception: 1d10 + competencia al golpe de un aliado, con arma o escudo en la mano, y gasta la reacción', () => {
    for (const c of ['clase:fighter', 'clase:fighter-2024']) {
      const e = mesa(arma(dar(heroe(c, 5), rasgo('Interception')), 'Longsword', {}));
      const [pr] = proteccionesDe(e, yo(e).id, golpe('aliado'));
      expect(pr).toMatchObject({ id: 'intercepcion', dados: '1d10', fijo: 3 });
      expect(proteccionesDe(e, yo(e).id, golpe(yo(e).id)).map((x) => x.id)).not.toContain('intercepcion');
      const w = esperando(e, [golpe('aliado')]);
      const r = responderVentana(w, { entradaId: 'l1', actorId: yo(e).id, reaccion: 'protege', protege: { id: 'intercepcion', sobre: 'aliado' }, valor: valorProteccion(pr, 4) });
      expect(recibe(lanz(r).espera!.detalle[0])).toBe(5);
      expect(lanz(r).espera!.respuestas[yo(e).id]).toBe('protege');
    }
  });
  it('en «nunca» ni se ofrece ni abre la ventana; en «sola», la elige la app', () => {
    const e = mesa(arma(dar(heroe('clase:fighter', 5), rasgo('Interception')), 'Longsword', {}));
    const nunca = con(e, { reacciones: { intercepcion: 'nunca' } }), sola = con(e, { reacciones: { intercepcion: 'sola' } });
    expect(quienesPueden(nunca, [golpe('aliado')])).toEqual([]);
    expect(automaticaDe(e, lanz(esperando(e, [golpe('aliado')])), yo(e).id)).toBeNull();
    expect(automaticaDe(sola, lanz(esperando(sola, [golpe('aliado')])), yo(e).id)).toMatchObject({ con: 'protege', pr: { id: 'intercepcion', sobre: 'aliado' } });
  });
  it('Divine Allegiance: el daño entero pasa a quien protege', () => {
    const e = mesa(dar(heroe('clase:paladin', 5), rasgo('Divine Allegiance')));
    const r = responderVentana(esperando(e, [golpe('aliado')]), { entradaId: 'l1', actorId: yo(e).id, reaccion: 'protege', protege: { id: 'lealtad', sobre: 'aliado' } });
    const d = lanz(r).espera!.detalle;
    expect([recibe(d[0]), recibe(d.find((x) => x.actorId === yo(e).id)!)]).toEqual([0, 12]);
  });
  it('la mitad redondea hacia abajo y la resistencia solo toca sus tipos', () => {
    const e = mesa(heroe('clase:fighter', 5));
    expect(recibe(conProteccion(e, golpe('aliado', 13), { id: 'umbral', nombre: '', sobre: 'aliado', hace: 'mitad', uso: { personajeId: '', gastos: [] } }))).toBe(6);
    const mixto = golpe('aliado', 10, { otro: [{ base: 8, n: 8, tipo: 'fuego' }] });
    expect(recibe(conProteccion(e, mixto, { id: 'amortiguar', nombre: '', sobre: 'aliado', hace: 'resistencia', tipos: ['fuego'], uso: { personajeId: '', gastos: [] } }))).toBe(14);
  });
});

describe('contraataques', () => {
  const maestro = (c: string, s: string) => mesa(arma(dar(heroe(c, 5, s), rasgo('Riposte', { descripcion: 'When a creature misses you… expend one Superiority Die' })), 'Longsword', {}));
  it('Riposte: solo si te falla cuerpo a cuerpo; suma y gasta un dado de superioridad', () => {
    for (const [c, s] of [['clase:fighter', 'subclase:fighter-battle-master'], ['clase:fighter-2024', 'subclase:fighter-battle-master-2024']]) {
      const e = maestro(c, s), yid = yo(e).id;
      const de = (a: object) => contraataquesDe(e, yid, tarjeta({ ataques: [{ actorId: yid, impacta: false, cac: true, ...a }] }), 2000).map((x) => x.id);
      expect(de({})).toContain('riposte');
      expect(de({ impacta: true })).not.toContain('riposte');
      expect(de({ cac: false })).not.toContain('riposte');
      const x = contraataquesDe(e, yid, tarjeta({ ataques: [{ actorId: yid, impacta: false, cac: true }] }), 2000).find((y) => y.id === 'riposte')!;
      expect(armasContra(e, yo(e), x)[0].extras.at(-1)).toMatchObject({ dado: '1d8', origen: 'Riposte' });
      const g = gastoContra(e, yo(e), x)!;
      expect(yo(e).habilidades!.find((h) => h.id === g.habilidadId)?.nombre).toMatch(/superiority/i);
    }
  });
  it('Sentinel: en 2014 basta con que ataque a otro; en 2024 tiene que darle', () => {
    for (const [c, falla] of [['clase:fighter', 1], ['clase:fighter-2024', 0]] as const) {
      const e = mesa(dar(heroe(c, 5), rasgo('Sentinel')));
      const n = (impacta: boolean) => contraataquesDe(e, yo(e).id, tarjeta({ ataques: [{ actorId: 'aliado', impacta, cac: true }] }), 2000).length;
      expect([n(false), n(true)]).toEqual([falla, 1]);
    }
  });
  it('a destiempo, con la reacción gastada o en «nunca» no sale', () => {
    const e = mesa(dar(heroe('clase:fighter', 5), rasgo('Sentinel'))), id = yo(e).id;
    const t = tarjeta({ ataques: [{ actorId: 'aliado', impacta: true, cac: true }] });
    expect(contraataquesDe(e, id, t, 1000 + 60_000)).toEqual([]);
    expect(contraataquesDe(con(e, { reacciones: { sentinel: 'nunca' } }), id, t, 2000)).toEqual([]);
  });
  it('con su receta, contra quien le ha dado: Wrath of the Storm y Storm\'s Thunder', () => {
    const tempestad = mesa(heroe('clase:cleric', 3, 'subclase:cleric-tempest'));
    const goliat = mesa(dar(heroe('clase:fighter-2024', 3), rasgo('Goliath (Storm Giant Ancestry)', { tipo: 'raza', descripcion: 'Storm\'s Thunder', tiradas: [{ tipo: 'dano', formula: '1d8', etiqueta: 'trueno' }], usosMax: 2 } as Partial<HabilidadPj>)));
    for (const [e, id] of [[tempestad, 'wrath-storm'], [goliat, 'storm-thunder']] as const) {
      const c = contraataquesDe(e, yo(e).id, tarjeta({ ataques: [{ actorId: yo(e).id, impacta: true, cac: true }] }), 2000).find((x) => x.id === id);
      expect(c, id).toBeTruthy();
      const op = recetaDe(e, yo(e), c!.habilidad)!.opciones!.find((o) => o.objetivos === 'enemigo')!;
      const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: c!.habilidad.id, opcion: op.id, criaturas: ['i1'] }, {}, () => 2);
      expect(r.ok, r.ok ? '' : r.motivo).toBe(true);
      if (r.ok) expect(aplicarRasgo(e, r.plan).instancias![0].pvActual, id).toBeLessThanOrEqual(59);
    }
  });
});

describe('golpe no letal', () => {
  const aplicar = (c: string, noLetal: boolean) => {
    const e0 = mesa(heroe(c, 5));
    // La edición de una criatura es la de la campaña
    const e: Estado = { ...e0, party: { ...e0.party, reglas: { ...e0.party.reglas, edicion: yo(e0).edicion! } } as Estado['party'], instancias: e0.instancias!.map((i) => ({ ...i, pvActual: 5 })),
      registro: [{ id: 't2', fecha: 2, tipo: 'tirada', autor: 'A', quien: yo(e0).id, respondeA: 't1', tirada: {} }, { id: 't1', fecha: 1, tipo: 'tirada', autor: 'A', quien: yo(e0).id, tirada: {}, ...(noLetal ? { noLetal: true } : {}) }] as unknown as Estado['registro'] };
    const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
    const r = aplicarAccion(e, { tipo: 'aplicar-dano', entradaId: 'a1', id: 'x1', fecha: 3, quien: dm, peticion: { respondeA: 't2', objetivos: [{ id: 'i1', cantidad: 9 }] } } as never);
    const i = r.instancias![0];
    return { pv: i.pvActual, dormida: (i.condiciones ?? []).some((x) => /inconsciente/i.test(typeof x === 'string' ? x : (x as { nombre: string }).nombre)) };
  };
  it('2014: a 0 PV e inconsciente; 2024: a 1 PV e inconsciente; sin él, muere', () => {
    expect(aplicar('clase:fighter', true)).toEqual({ pv: 0, dormida: true });
    expect(aplicar('clase:fighter-2024', true)).toEqual({ pv: 1, dormida: true });
    expect(aplicar('clase:fighter', false)).toEqual({ pv: 0, dormida: false });
  });
});
