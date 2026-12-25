// Lo que deja la acción de una criatura, leído de su texto (accionTexto.ts), y de punta a punta en combate con las fichas del
// compendio de las dos ediciones y con criaturas escritas a mano, en español y en inglés.

import { describe, expect, it, vi } from 'vitest';

vi.mock('./salvacionesPendientes', async (original) => ({ ...(await original<typeof import('./salvacionesPendientes')>()), salvacionesPedidas: () => false }));
import bestias from '../data/criaturas/bestias.json';
import companeros from '../data/criaturas/companeros.json';
import conjuradas from '../data/criaturas/conjuradas.json';
import manual from '../data/criaturas/manual.json';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { leerAccionTexto, opcionesDeAccion } from './accionTexto';
import { actorDe, cambiarCondicionesActor, plantillaDe } from './actor';
import { queHaceLegendaria } from './accionLegendaria';
import { areaDeAccion } from './areaCriatura';
import { datosAccionCriatura, prepararAtaqueCriatura } from './ataqueCriatura';
import { estadoMuerte } from './automatizacion';
import { fichaParaBestiario, type EntradaCriatura } from './compendioCriaturas';
import { anadirInstancias, prepararInstancias } from './encuentro';
import { recetaMultiataque } from './multiataque';
import { migrar } from './objetos';
import { crearEntrada } from './registro';
import { pendientesTurno, prepararSalvacionCondicion } from './turnos';
import type { Criatura, Estado, HabilidadCriatura } from './tipos';

type Ed = '2014' | '2024';
const lista = [...(bestias as unknown as EntradaCriatura[]), ...(companeros as unknown as EntradaCriatura[]), ...(conjuradas as unknown as EntradaCriatura[]), ...(manual as unknown as EntradaCriatura[])];
const ficha = (nombre: string, ed: Ed): Criatura => ({ ...fichaParaBestiario(lista.find((x) => x.ficha.nombre === nombre && x.edicion === ed)!), id: 'c', creada: 1, actualizada: 1 });
const texto = (nombre: string, ed: Ed, accionN: string) => leerAccionTexto(ficha(nombre, ed).habilidades.find((h) => h.nombre === accionN)!.descripcion);
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm));

/** Un personaje humano con 60 PV y la criatura, en su turno. */
function mesa(c: Criatura, pv = 60): { e: Estado; pj: string; id: string } {
  let e: Estado = migrar(estadoInicial());
  e = { ...e, bestiario: [c], personajes: e.personajes.slice(0, 1).map((p) => ({ ...p, raza: 'Humano', habilidades: [], efectos: [], condiciones: [], resistencias: [], pvMax: 60, pvActual: pv })) };
  const r = prepararInstancias(e, c.id, 1, { idBase: 'i', ahora: 1 });
  if (!r.ok) throw new Error(r.motivo);
  e = anadirInstancias(e, r.instancias);
  const id = r.instancias[0].id, pj = e.personajes[0].id;
  return { e: { ...e, encuentro: { activo: true, ronda: 1, turno: id, turnoDesde: 1, orden: [{ id, tipo: 'criatura', iniciativa: 20, desempate: 0 }, { id: pj, tipo: 'personaje', iniciativa: 5, desempate: 0 }] } }, id, pj };
}
/** Usa esa acción: el d20 del ataque sale alto y el de la salvación, un 1. */
function usa(e: Estado, id: string, pj: string, nombre: string, dados: (caras: number, n: number) => number = (c, n) => (c === 20 ? (n ? 1 : 19) : 1)): Estado {
  const h = plantillaDe(e, e.instancias!.find((x) => x.id === id)!)!.habilidades.find((x) => x.nombre === nombre)!;
  let n = 0;
  const r = prepararAtaqueCriatura(e, { instanciaId: id, habilidadId: h.id, objetivos: [pj] }, (c) => dados(c, c === 20 ? n++ : 0));
  if (!r.ok) throw new Error(r.motivo);
  return hacer(e, { tipo: 'ataque-criatura', plan: r.plan, entrada: crearEntrada({ autor: 'DM', quien: 'dm', tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta }) });
}
const siempreUno = (c: number) => (c === 20 ? 1 : 1);

describe('lo que dice el texto de una acción', () => {
  it('Ghoul, Claws: paralizado un minuto en 2014 y hasta el final de su próximo turno en 2024; ni a elfos ni a muertos vivientes', () => {
    // [2014] «If the target is a creature other than an elf or undead, it must succeed on a DC 10 Constitution saving throw or be paralyzed for 1 minute.
    // The target can repeat the saving throw at the end of each of its turns»
    const x = texto('Ghoul', '2014', 'Claws');
    expect(x).toMatchObject({ salvacion: { car: 'con', cd: 10 }, falla: [{ condicion: 'paralizado', duracion: { tipo: 'tiempo', segundos: 60 }, repite: 'fin' }], aQuien: { no: ['muerto viviente'], elfos: true } });
    // [2024] «Failure: The target has the Paralyzed condition until the end of its next turn»
    const y = texto('Ghoul', '2024', 'Claw');
    expect(y.falla).toEqual([{ condicion: 'paralizado', duracion: { tipo: 'turno', momento: 'fin' } }]);
    expect(y.aQuien).toEqual({ no: ['muerto viviente'], elfos: true });
  });

  it('petrificar en dos pasos: Gorgon, Petrifying Breath (2014 y 2024)', () => {
    for (const ed of ['2014', '2024'] as const) {
      const h = ficha('Gorgon', ed).habilidades.find((q) => /^Petrifying Breath/.test(q.nombre ?? ''))!;
      expect(leerAccionTexto(h.descripcion).falla, ed).toMatchObject([{ condicion: 'apresado', repite: 'fin', despues: [{ condicion: 'petrificado' }] }]);
    }
  });

  it('lo que no pone la acción no se inventa: «can\'t be frightened», «immune to», «isn\'t»', () => {
    expect(leerAccionTexto('Each creature within 30 feet that isn\'t already frightened is immune to being charmed for 1 minute.').siempre).toEqual([]);
    expect(leerAccionTexto('Si el objetivo está apresado, el ataque hace 1d6 más.').siempre).toEqual([]);
    expect(leerAccionTexto('El objetivo no puede quedar derribado.').siempre).toEqual([]);
  });

  it('todas las criaturas del compendio que paralizan, aturden o petrifican con una salvación dicen cuánto dura o cómo se acaba', () => {
    const sin: string[] = [];
    for (const x of lista) for (const h of x.ficha.habilidades) {
      if (h.tipo === 'rasgo') continue;
      for (const c of leerAccionTexto(h.descripcion).falla) {
        if (!['paralizado', 'aturdido', 'inconsciente'].includes(c.condicion) || c.duracion || c.repite || c.mientras || c.alDano) continue;
        sin.push(`${x.ficha.nombre}@${x.edicion} · ${h.nombre}: ${c.condicion}`);
      }
    }
    expect(sin).toEqual([]);
  });
});

describe('en combate, con las del compendio', () => {
  it('la parálisis del gul se intenta quitar al final de cada turno del personaje', () => {
    let { e, id, pj } = mesa(ficha('Ghoul', '2014'));
    e = usa(e, id, pj, 'Claws');
    expect(e.personajes[0].condiciones).toContain('paralizado');
    e = hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: id });
    expect(pendientesTurno(e).some((x) => x.tipo === 'salvacion' && x.clave === 'paralizado')).toBe(true);
    const r = prepararSalvacionCondicion(e, pj, 'paralizado', (c) => c);
    if (!r.ok) throw new Error(r.motivo);
    e = hacer(e, { tipo: 'salvar-condicion', actorId: pj, clave: 'paralizado', exito: r.exito, turno: e.encuentro!.turnoDesde });
    expect(e.personajes[0].condiciones).not.toContain('paralizado');
  });

  it('a un elfo no lo paraliza', () => {
    let { e, id, pj } = mesa(ficha('Ghoul', '2014'));
    e = { ...e, personajes: e.personajes.map((p) => ({ ...p, raza: 'Elfo alto' })) };
    expect(usa(e, id, pj, 'Claws').personajes[0].condiciones).not.toContain('paralizado');
  });

  it('el gorgón: apresado y, si vuelve a fallar, petrificado', () => {
    let { e, id, pj } = mesa(ficha('Gorgon', '2014'));
    const n = plantillaDe(e, e.instancias![0])!.habilidades.find((q) => /^Petrifying Breath/.test(q.nombre ?? ''))!.nombre!;
    e = usa(e, id, pj, n, siempreUno);
    expect(e.personajes[0].condiciones).toEqual(['apresado']);
    e = hacer(e, { tipo: 'cambiar-turno', dir: 1, desde: id });
    e = hacer(e, { tipo: 'salvar-condicion', actorId: pj, clave: 'apresado', exito: false, turno: e.encuentro!.turnoDesde });
    expect(e.personajes[0].condiciones).toEqual(['petrificado']);
  });

  it('la araña gigante de 2014: el veneno que deja a 0 PV lo deja estable, envenenado y paralizado', () => {
    // «If the poison damage reduces the target to 0 hit points, the target is stable but poisoned for 1 hour … and is paralyzed while poisoned in this way»
    let { e, id, pj } = mesa(ficha('Giant Spider', '2014'), 5);
    e = usa(e, id, pj, 'Bite');
    expect(e.personajes[0].pvActual).toBe(0);
    expect(estadoMuerte(e.personajes[0])).toBe('estable');
    expect(e.personajes[0].condiciones).toEqual(expect.arrayContaining(['envenenado', 'paralizado']));
    // Con vida de sobra, solo el daño
    const otra = mesa(ficha('Giant Spider', '2014'));
    expect(usa(otra.e, otra.id, otra.pj, 'Bite').personajes[0].condiciones).toEqual([]);
  });

  it('el cocodrilo: al soltarse se va también lo de apresado', () => {
    let { e, id, pj } = mesa(ficha('Crocodile', '2014'));
    e = usa(e, id, pj, 'Bite');
    expect(e.personajes[0].condiciones).toEqual(['agarrado', 'apresado']);
    expect(actorDe(cambiarCondicionesActor(e, pj, { quitar: ['agarrado'] }), pj)!.condiciones).toEqual([]);
  });

  it('los rayos del contemplador de 2014 salen uno a uno, tres por acción, y su legendaria lanza cualquiera', () => {
    const { e } = mesa(ficha('Beholder', '2014'));
    const c = plantillaDe(e, e.instancias![0])!;
    const rayos = c.habilidades.filter((h) => /^Eye Rays: /.test(h.nombre ?? ''));
    expect(rayos.map((h) => h.nombre)).toContain('Eye Rays: Charm Ray');
    expect(rayos).toHaveLength(10);
    expect(recetaMultiataque(c)?.total).toBe(3);
    // «The targeted creature must succeed on a DC 16 Constitution saving throw or be paralyzed for 1 minute»
    expect(datosAccionCriatura(c, rayos.find((h) => /Paralyzing/.test(h.nombre!))!).salvacion).toMatchObject({ car: 'con', cd: 16, falla: [{ condicion: 'paralizado', repite: 'fin' }] });
    expect(queHaceLegendaria(c, c.habilidades.find((h) => h.nombre === 'Eye Ray')!)).toHaveLength(10);
  });

  it('una lista que no son efectos con su salvación no se parte', () => {
    expect(opcionesDeAccion('Elige una:\n\n• Fuego. Arde.\n• Hielo. Enfría.')).toEqual([]);
  });

  it('los alientos sin daño de 2014 también son de área (Adult Brass Dragon, Sleep Breath)', () => {
    const c = ficha('Adult Brass Dragon', '2014');
    const x = c.habilidades.filter((h) => /Breath/.test(h.nombre ?? ''));
    expect(x.length).toBeGreaterThan(0);
    for (const h of x) expect(areaDeAccion(h), h.nombre).not.toBeNull();
  });
});

describe('criaturas escritas a mano, solo con texto', () => {
  const casera = (...hs: Partial<HabilidadCriatura>[]): Criatura => ({ id: 'c', nombre: 'Casera', actitud: 'agresiva', ca: 13, pv: 50, botin: [], creada: 1, actualizada: 1, habilidades: hs.map((h, n) => ({ id: `h${n}`, tipo: 'accion', nombre: `Acción ${n}`, ...h })) });
  const lee = (descripcion: string) => { const c = casera({ descripcion }); return { ...datosAccionCriatura(c, c.habilidades[0]), area: areaDeAccion(c.habilidades[0]) }; };

  it('el ataque se lee como se suele escribir', () => {
    for (const t of ['+5 a impactar, 1d8+3 cortante', '+5 al golpe, 1d8+3 de daño cortante', '+5 al ataque, 1d8+3 puntos de daño cortante', 'Tirada de ataque cuerpo a cuerpo: +5. Impacto: 7 (1d8 + 3) daño cortante', '+5 to hit, 1d8+3 slashing', '+5, 1d8+3 cortante'])
      expect(lee(t), t).toMatchObject({ ataque: 5, danos: [{ formula: '1d8+3', tipo: 'cortante' }] });
    expect(lee('Ataque de arma a distancia: +4 al ataque, alcance 80/320 pies. Impacto: 1d6+2 perforante')).toMatchObject({ cac: false, alcance: { distancia: 80, largo: 320 } });
  });

  it('la condición, lo que dura y cómo se repite', () => {
    expect(lee('+5 a impactar. Impacto: 2d6+3 perforante. El objetivo debe superar una salvación de Constitución CD 13 o quedar envenenado durante 1 minuto. Puede repetir la salvación al final de cada uno de sus turnos.').salvacion)
      .toMatchObject({ car: 'con', cd: 13, soloSiImpacta: true, falla: [{ condicion: 'envenenado', duracion: { tipo: 'tiempo', segundos: 60 }, repite: 'fin' }] });
    expect(lee('+5 a impactar, 1d10+3 contundente y el objetivo queda agarrado (CD 14 para escapar). Hasta que se suelte, el objetivo está apresado.').siempre)
      .toEqual([{ condicion: 'agarrado', escapeCd: 14 }, { condicion: 'apresado', mientras: 'agarrado' }]);
    expect(lee('The target must make a Con save (DC 13) or be poisoned for 1 minute.').salvacion).toMatchObject({ car: 'con', cd: 13, falla: [{ condicion: 'envenenado' }] });
    expect(lee('Una criatura debe superar una salvación de SAB CD 13 o quedar asustada hasta el final de su próximo turno.').salvacion?.falla).toEqual([{ condicion: 'asustado', duracion: { tipo: 'turno', momento: 'fin' } }]);
  });

  it('el veneno de la salvación no se suma al golpe', () => {
    for (const t of ['+5 a impactar. Impacto: 1d6+2 perforante y el objetivo debe hacer una salvación de Constitución CD 11, recibiendo 3d6 de daño de veneno si falla o la mitad si la supera.',
      '+5 to hit. Hit: 5 (1d6 + 2) piercing damage, and the target must make a DC 11 Constitution saving throw, taking 10 (3d6) poison damage on a failed save, or half as much damage on a successful one.'])
      expect(lee(t), t).toMatchObject({ danos: [{ formula: '1d6+2', tipo: 'perforante' }], salvacion: { alSuperar: 'mitad', danos: [{ formula: '3d6', tipo: 'veneno' }] } });
  });

  it('el área', () => {
    expect(lee('Exhala fuego en un cono de 30 pies. Cada criatura en el área hace una salvación de Destreza CD 15, 10d6 de fuego si falla o la mitad si la supera.')).toMatchObject({ objetivos: 0, area: { area: { forma: 'cono', pies: 30 }, alrededor: false } });
    expect(lee('Cada criatura a menos de 30 pies debe superar una salvación de Sabiduría CD 14 o quedará aturdida hasta el final de su siguiente turno.')).toMatchObject({ objetivos: 0, area: { area: { forma: 'emanacion', pies: 30 }, alrededor: true } });
    expect(lee('Each creature within 15 feet must make a DC 14 Dex save, taking 4d6 necrotic damage on a failure.')).toMatchObject({ objetivos: 0, area: { area: { pies: 15 } } });
    expect(lee('Una criatura a 60 pies hace una salvación de Sabiduría CD 13 o queda asustada.').area).toBeNull();
  });

  it('el Ataque múltiple en español', () => {
    const c = (t: string) => recetaMultiataque(casera({ tipo: 'rasgo', nombre: 'Ataque múltiple', descripcion: t }, { nombre: 'Mordisco', descripcion: '+5 a impactar, 1d6 perforante' }, { nombre: 'Garra', descripcion: '+5 a impactar, 1d6 cortante' }, { nombre: 'Rugido', descripcion: 'Una criatura hace una salvación de SAB CD 12 o queda asustada.' }));
    const ids = (t: string) => c(t)?.variantes.map((v) => v.map((h) => h.ids.join('/')).join(' '));
    expect(ids('El monstruo hace tres ataques: uno con el mordisco y dos con las garras.')).toEqual(['h1 h2 h2']);
    expect(ids('Realiza un ataque de mordisco y dos de garra.')).toEqual(['h1 h2 h2']);
    expect(ids('Hace dos ataques.')).toEqual(['h1/h2 h1/h2']);
    expect(ids('Hace dos ataques de garra. Puede sustituir un ataque por Rugido.')).toEqual(['h2 h2', 'h2 h3']);
  });

  it('la recarga y los usos escritos en el nombre', () => {
    const { e } = mesa(casera({ nombre: 'Aliento (Recarga 5-6)', descripcion: 'x' }, { nombre: 'Grito (1/día)', descripcion: 'x' }));
    expect(plantillaDe(e, e.instancias![0])!.habilidades).toMatchObject([{ recarga: '5-6' }, { usosMax: 1 }]);
  });
});
