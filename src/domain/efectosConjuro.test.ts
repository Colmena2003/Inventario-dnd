// Lo que dejan los conjuros al fallar la salvación o al impactar, con las fichas reales del compendio en su edición.

import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { aplicarAccion, type Accion } from './acciones';
import { actorDe, danarActor } from './actor';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import type { Edicion } from './ediciones';
import { conjurosConRegla, reglaDeConjuro } from './efectosConjuro';
import { aplicarLanzamiento, prepararDanoConjuro, prepararLanzamiento, prepararRepeticion, type EleccionLanzamiento } from './lanzamiento';
import { modosDe } from './modosConjuro';
import { dificilDe } from './movimiento';
import { tirarSalvacion } from './salvaciones';
import { aplicarConsecuencia, pendientesPara } from './salvacionesPendientes';
import { trasAtacar } from './trasGolpe';
import { aplicarSalvacionCondicion, pendientesTurno, prepararSalvacionCondicion } from './turnos';
import type { EntradaRegistro, Estado, HabilidadPj, Instancia, Personaje } from './tipos';
import { terminarConcentracion } from './uso';

const fichas = hechizos as unknown as EntradaConjuro[];
const rasgo = (nombre: string, ed: Edicion): HabilidadPj => {
  const f = fichas.find((x) => x.nombre === nombre && x.version === ed);
  if (!f) throw new Error(`${nombre} (${ed}) no está en el compendio`);
  return rasgoDeEntrada(f, `h-${nombre}`);
};

/** Un mago de nivel 17 de esa edición y un orco de 40 PV, en combate y en el turno del orco. */
function mesa(ed: Edicion, h: HabilidadPj, orco: Partial<Instancia> = {}, tipo = 'humanoid (orc)'): Estado {
  const e0 = estadoInicial();
  const mago: Personaje = {
    ...e0.personajes[0], id: 'mago', edicion: ed, clases: [{ clase: 'Mago', nivel: 17 }], int: 18, caracteristicaConjuros: 'int', espaciosMax: undefined, espaciosUsados: [], efectos: [], habilidades: [h], condiciones: [], agotamiento: 0, pvActual: 60,
  };
  const i = { id: 'orco', nombre: 'Orco', pvActual: 40, pvMax: 40, condiciones: [], criaturaId: 'c-orco', ...orco } as unknown as Instancia;
  const c = { id: 'c-orco', nombre: 'Orco', actitud: 'agresiva', tipo, ca: 13, pv: 40, velocidad: '30 pies', salvaciones: '', habilidades: [], botin: [], creada: 1, actualizada: 1 };
  return {
    ...e0, party: { ...e0.party, reglas: { ...e0.party.reglas, edicion: ed } }, personajes: [mago], objetos: [], instancias: [i], bestiario: [c] as unknown as Estado['bestiario'],
    encuentro: { activo: true, ronda: 1, turno: 'orco', turnoDesde: 100, orden: [{ id: 'orco', iniciativa: 20 }, { id: 'mago', iniciativa: 10 }] } as unknown as Estado['encuentro'], registro: [],
  };
}

const preparar = (nombre: string, ed: Edicion, op: Partial<EleccionLanzamiento> = {}, orco?: Partial<Instancia>, tipo?: string) => {
  const h = rasgo(nombre, ed);
  const e = mesa(ed, h, orco, tipo);
  const r = prepararLanzamiento(e, { lanzadorId: 'mago', hechizo: h, nivel: h.conjuro!.nivel, objetivos: [], criaturas: ['orco'], ...op }, () => 1);
  if (!r.ok) throw new Error(`${nombre}: ${r.motivo}`);
  return { e, plan: r.plan };
};
/** Lanza y falla la salvación (o la supera): el estado que queda. */
function lanzar(nombre: string, ed: Edicion, op: Partial<EleccionLanzamiento> & { supera?: boolean; tipo?: string } = {}, orco?: Partial<Instancia>) {
  const { supera, tipo, ...el } = op;
  const { e, plan } = preparar(nombre, ed, el, orco, tipo);
  const r = aplicarLanzamiento(e, plan);
  const p = plan.tarjeta?.objetivos.find((o) => o.personajeId === 'orco')?.pendiente;
  if (p?.tipo !== 'salvacion') return r;
  // Si al fallar hay una segunda salvación (Whirlwind), también la falla
  const c = supera ? p.supera : p.falla, tras = aplicarConsecuencia(r, 'orco', c);
  return c?.luego ? aplicarConsecuencia(tras, 'orco', c.luego.falla) : tras;
}
const orcoDe = (e: Estado) => actorDe(e, 'orco')!;
/** El ataque del conjuro ya tirado y confirmado (o no) contra el orco. */
function atacar(nombre: string, ed: Edicion, da = true, tipo?: string): Estado {
  const { e, plan } = preparar(nombre, ed, {}, undefined, tipo);
  const a = plan.ataques[0];
  const con = aplicarLanzamiento(e, plan);
  const entrada: EntradaRegistro = { id: 'atq', fecha: 1, autor: 'Mago', quien: 'mago', tipo: 'tirada', tirada: { ...a.tirada, dados: [{ tipo: 'd20', valor: 11 }] }, objetivos: ['orco'], ...(a.siguiente ? { siguiente: a.siguiente } : {}), alImpactar: a.alImpactar } as EntradaRegistro;
  const quien = { rol: { tipo: 'dm' as const }, actor: 'x' };
  const tirado = aplicarAccion(con, { tipo: 'anotar-tirada', entrada, tirada: a.tirada, id: 'a1', fecha: 1, quien } as unknown as Accion);
  return aplicarAccion(tirado, { tipo: 'confirmar-impacto', entrada: { id: 'imp', fecha: 2, autor: 'DM', tipo: 'impacto', respondeA: 'atq', impacta: da }, id: 'a2', fecha: 2, quien } as unknown as Accion);
}

describe('la tabla', () => {
  it('cada regla es de un conjuro del compendio en esa edición, o en la otra si vale para las dos', () => {
    const hay = new Set(fichas.map((x) => `${x.nombre.toLowerCase()}|${x.version}`));
    const falta = conjurosConRegla().filter(({ nombre, ediciones }) => (ediciones.length === 1 ? !hay.has(`${nombre}|${ediciones[0]}`) : !ediciones.some((ed) => hay.has(`${nombre}|${ed}`)))).map((x) => x.nombre);
    expect(falta).toEqual([]);
  });

  it('las formas que nombra existen en el conjuro', () => {
    const mal: string[] = [];
    for (const f of fichas) {
      const r = reglaDeConjuro(f.nombre, f.version as Edicion);
      for (const m of Object.keys(r?.modos ?? {})) if (!modosDe(rasgo(f.nombre, f.version as Edicion)).some((x) => x.nombre === m)) mal.push(`${f.nombre} ${f.version}: ${m}`);
    }
    expect(mal).toEqual([]);
  });

  it('todos se pueden lanzar contra un orco sin fallar, y al que falla le queda algo', () => {
    const vacios: string[] = [];
    for (const f of fichas) {
      const ed = f.version as Edicion;
      const r = reglaDeConjuro(f.nombre, ed);
      // Lo que solo le pasa a quien entra (Snare) no hace nada al lanzarlo: pisadas.test.ts
      if (!r?.falla || r.soloAlEntrar) continue;
      const antes = orcoDe(mesa(ed, rasgo(f.nombre, ed)));
      const despues = orcoDe(lanzar(f.nombre, ed, { tipo: /beast|animal/i.test(f.nombre) ? 'beast' : undefined, modo: modosDe(rasgo(f.nombre, ed))[0]?.nombre, elegido: f.conjuro.elige?.opciones[0] }));
      if (JSON.stringify([antes.pvActual, antes.efectos, antes.condiciones, antes.agotamiento]) === JSON.stringify([despues.pvActual, despues.efectos, despues.condiciones, despues.agotamiento])) vacios.push(`${f.nombre} ${ed}`);
    }
    expect(vacios).toEqual([]);
  });
});

describe('al fallar', () => {
  it.each(['2014', '2024'] as const)('Bane (%s): −1d4 en sus ataques y salvaciones', (ed) => {
    const e = lanzar('Bane', ed);
    const t = tirarSalvacion(e, 'orco', 'sab', 10, 'x', () => 3)!;
    expect(t.tirada.dados.map((d) => d.valor)).toEqual([-3, 3]);
    expect(t.total).toBe(0);
  });

  it.each(['2014', '2024'] as const)('Slow (%s): media velocidad, −2 a la CA y sin reacciones; al superar su salvación, se acaba', (ed) => {
    const e = lanzar('Slow', ed);
    expect(orcoDe(e).ca).toBe(11);
    const p = pendientesTurno(e);
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ tipo: 'salvacion', condicion: 'Slow', car: 'sab', cuando: 'fin' });
    const clave = (p[0] as { clave: string }).clave;
    const sigue = aplicarSalvacionCondicion(e, 'orco', clave, false, 100);
    expect(orcoDe(sigue).ca).toBe(11);
    expect(pendientesTurno(sigue)).toHaveLength(0);
    expect(orcoDe(aplicarSalvacionCondicion(e, 'orco', clave, true, 100)).ca).toBe(13);
  });

  it('Hideous Laughter: repite la salvación al final del turno y al recibir daño', () => {
    const e = lanzar("Tasha's Hideous Laughter", '2014');
    expect(orcoDe(e).condiciones).toEqual(expect.arrayContaining(['Derribado', 'Incapacitado']));
    const herido = danarActor(e, 'orco', 3).estado;
    expect(pendientesTurno(herido)).toMatchObject([{ actorId: 'orco', cuando: 'dano' }]);
    const clave = (pendientesTurno(herido)[0] as { clave: string }).clave;
    expect(pendientesTurno(aplicarSalvacionCondicion(herido, 'orco', clave, false, 100))).toMatchObject([{ cuando: 'fin' }]);
    // [2014] Al acabar sigue derribado: «fall prone … unable to stand up for the duration»
    expect(orcoDe(aplicarSalvacionCondicion(herido, 'orco', clave, true, 100)).condiciones).toEqual(['Derribado']);
  });

  it('Hypnotic Pattern: acaba al recibir daño', () => {
    const e = lanzar('Hypnotic Pattern', '2024');
    expect(orcoDe(e).condiciones).toEqual(expect.arrayContaining(['Hechizado', 'Incapacitado']));
    expect(orcoDe(danarActor(e, 'orco', 1).estado).condiciones).toEqual([]);
  });

  it('Flesh to Stone: tres falladas, Petrificado; tres superadas, libre', () => {
    const e = lanzar('Flesh to Stone', '2014');
    const clave = `efecto:${orcoDe(e).efectos[0].id}`;
    let r = e;
    for (const t of [1, 2, 3]) r = aplicarSalvacionCondicion(r, 'orco', clave, false, t);
    expect(orcoDe(r).condiciones).toContain('Petrificado');
    expect(orcoDe(r).efectos[0].salvacion).toBeUndefined();
    expect(orcoDe(terminarConcentracion(r, 'mago')).condiciones).toEqual([]);
    r = e;
    for (const t of [1, 2]) r = aplicarSalvacionCondicion(r, 'orco', clave, true, t);
    expect(orcoDe(r).condiciones).toEqual(['Apresado']);
    expect(orcoDe(aplicarSalvacionCondicion(r, 'orco', clave, true, 3)).condiciones).toEqual([]);
  });

  it('Phantasmal Killer: en 2014 asusta, en 2024 da desventaja; al fallar al final de su turno, otros 4d10', () => {
    expect(orcoDe(lanzar('Phantasmal Killer', '2014')).condiciones).toEqual(['Asustado']);
    const e = lanzar('Phantasmal Killer', '2024');
    expect(orcoDe(e).condiciones).toEqual([]);
    const clave = `efecto:${orcoDe(e).efectos[0].id}`;
    const r = prepararSalvacionCondicion(e, 'orco', clave, () => 1);
    if (!r.ok) throw new Error(r.motivo);
    expect(r.dano?.dados).toHaveLength(4);
    expect(orcoDe(aplicarSalvacionCondicion(e, 'orco', clave, false, 100, r.dano)).pvActual).toBe(36);
  });

  it('Dominate Person: en combate la tira con ventaja y repite al recibir daño', () => {
    const { plan } = preparar('Dominate Person', '2014');
    expect(plan.tarjeta!.objetivos[0].pendiente).toMatchObject({ ventaja: expect.any(String) });
    expect(pendientesTurno(danarActor(lanzar('Dominate Person', '2014'), 'orco', 3).estado)).toHaveLength(1);
  });

  it('Banishing y Otto con superada: en 2024 baila hasta el final de su turno', () => {
    expect(orcoDe(lanzar("Otto's Irresistible Dance", '2024', { supera: true })).efectos).toHaveLength(1);
    // En 2014 no hay salvación al lanzarlo
    expect(preparar("Otto's Irresistible Dance", '2014').plan.tarjeta!.salvacion).toBeUndefined();
    expect(orcoDe(lanzar("Otto's Irresistible Dance", '2014')).efectos).toHaveLength(1);
  });

  it('Power Word Stun: según sus PV y la edición', () => {
    expect(orcoDe(lanzar('Power Word Stun', '2014')).condiciones).toEqual(['Aturdido']);
    expect(orcoDe(lanzar('Power Word Stun', '2014', {}, { pvActual: 200, pvMax: 200 })).efectos).toEqual([]);
    expect(orcoDe(lanzar('Power Word Stun', '2024', {}, { pvActual: 200, pvMax: 200 })).efectos).toHaveLength(1);
  });

  it('Blinding Smite de 2024: superar la salvación evita la ceguera, no el daño', () => {
    const { e, plan } = preparar('Blinding Smite', '2024');
    const d = plan.tarjeta!.danoPendiente!;
    expect(d.alSuperar).toBe('todo');
    const n = (supera: boolean) => prepararDanoConjuro(e, { quien: 'mago', nombre: 'Mago', estilo: {} as never }, { ...d, atrapados: [{ personajeId: 'orco', supera }] }, () => 4).golpes[0].n;
    expect(n(true)).toBe(n(false));
  });
});

describe('al impactar', () => {
  it.each(['2014', '2024'] as const)('Ray of Frost (%s): −10 pies si da; nada si falla', (ed) => {
    const e = atacar('Ray of Frost', ed);
    expect(orcoDe(e).efectos).toMatchObject([{ nombre: 'Ray of Frost', modificadores: [{ objetivo: 'velocidad', valor: -10 }], duracion: { tipo: 'turno', momento: 'inicio', de: 'mago' } }]);
    expect(orcoDe(atacar('Ray of Frost', ed, false)).efectos).toEqual([]);
  });

  it('Guiding Bolt: el siguiente ataque contra él lo gasta', () => {
    const e = atacar('Guiding Bolt', '2014');
    expect(orcoDe(e).efectos).toHaveLength(1);
    expect(orcoDe(trasAtacar(e, 'mago', ['orco'])).efectos).toEqual([]);
  });

  it('Chill Touch de 2014: a un muerto viviente, además, desventaja contra ti', () => {
    expect(orcoDe(atacar('Chill Touch', '2014')).efectos).toHaveLength(1);
    expect(orcoDe(atacar('Chill Touch', '2014', true, 'undead')).efectos).toHaveLength(2);
    expect(orcoDe(atacar('Chill Touch', '2024', true, 'undead')).efectos).toHaveLength(1);
  });

  it('Ray of Sickness: en 2014 salva CON; en 2024 queda Envenenado sin más', () => {
    const e = atacar('Ray of Sickness', '2014');
    expect(orcoDe(e).condiciones).toEqual([]);
    expect(pendientesPara(e, { esDm: true, personajes: [] })).toMatchObject([{ actorId: 'orco', pendiente: { car: 'con' } }]);
    expect(orcoDe(atacar('Ray of Sickness', '2024')).condiciones).toEqual(['Envenenado']);
  });
});

describe('el suelo de su área', () => {
  it.each(['2014', '2024'] as const)('Web (%s) y Entangle son terreno difícil; al repetir la telaraña, quien falla queda Apresado', (ed) => {
    const { e, plan } = preparar('Web', ed, { area: { escenaId: 'esc', plantilla: { forma: 'cuadrado', c: { x: 5, y: 5 }, lado: 4 } as never, color: '#fff' } });
    const r = aplicarLanzamiento(e, plan);
    expect(dificilDe(r, 'esc')).toEqual([3, 4, 5, 6].map((y) => ({ x: 3, y, ancho: 4, alto: 1 })));
    const rep = prepararRepeticion(r, r.personajes[0].efectos![0], ['orco'], () => 1)!;
    const p = rep.tarjeta.objetivos[0].pendiente;
    expect(orcoDe(aplicarConsecuencia(r, 'orco', p?.tipo === 'salvacion' ? p.falla : undefined)).condiciones).toEqual(['Apresado']);
    expect(dificilDe(terminarConcentracion(r, 'mago'), 'esc')).toEqual([]);
  });

  it('Spirit Guardians solo frena a los enemigos', () => {
    const { e, plan } = preparar('Spirit Guardians', '2014', { criaturas: [], elegido: rasgo('Spirit Guardians', '2014').conjuro!.elige!.opciones[0], area: { escenaId: 'esc', plantilla: { forma: 'circulo', c: { x: 5, y: 5 }, r: 3 } as never, color: '#fff' } });
    const r = aplicarLanzamiento(e, plan);
    expect(dificilDe(r, 'esc', 'orco').length).toBeGreaterThan(0);
    expect(dificilDe(r, 'esc', 'mago')).toEqual([]);
  });

  it('Erupting Earth deja el suelo roto sin repetir su daño', () => {
    const { plan } = preparar('Erupting Earth', '2014', { area: { escenaId: 'esc', plantilla: { forma: 'cuadrado', c: { x: 5, y: 5 }, lado: 4 } as never, color: '#fff' } });
    const area = plan.efectos.find((x) => x.efecto.area)!.efecto;
    expect(area).toMatchObject({ duracion: { tipo: 'indefinida' }, area: { dificil: 'todos' } });
    expect(area.area!.dano).toBeUndefined();
  });
});

describe("Tasha's Hideous Laughter", () => {
  it('la salvación por recibir daño se tira con ventaja (2014 y 2024); la del final de su turno, no', () => {
    for (const ed of ['2014', '2024'] as const) {
      const e = lanzar("Tasha's Hideous Laughter", ed);
      const clave = `efecto:${orcoDe(e).efectos[0].id}`;
      const fin = prepararSalvacionCondicion(e, 'orco', clave, () => 1);
      if (!fin.ok) throw new Error(fin.motivo);
      expect(fin.tirada.modo ?? 'normal').toBe('normal');
      const herido = danarActor(e, 'orco', 3).estado;
      expect(pendientesTurno(herido).some((p) => p.tipo === 'salvacion' && p.cuando === 'dano')).toBe(true);
      const dano = prepararSalvacionCondicion(herido, 'orco', clave, () => 1);
      if (!dano.ok) throw new Error(dano.motivo);
      expect(dano.tirada.modo).toBe('ventaja');
    }
  });

  it('en 2014, al acabar sigue derribado (se levanta con su movimiento); en 2024 se va todo', () => {
    const e14 = lanzar("Tasha's Hideous Laughter", '2014');
    expect(orcoDe(e14).condiciones).toEqual(expect.arrayContaining(['Derribado', 'Incapacitado']));
    const clave14 = `efecto:${orcoDe(e14).efectos[0].id}`;
    expect(orcoDe(aplicarSalvacionCondicion(e14, 'orco', clave14, true, 100)).condiciones).toEqual(['Derribado']);
    expect(orcoDe(terminarConcentracion(e14, 'mago')).condiciones).toEqual(['Derribado']);
    const e24 = lanzar("Tasha's Hideous Laughter", '2024');
    const clave24 = `efecto:${orcoDe(e24).efectos[0].id}`;
    expect(orcoDe(aplicarSalvacionCondicion(e24, 'orco', clave24, true, 100)).condiciones).toEqual([]);
    expect(orcoDe(terminarConcentracion(e24, 'mago')).condiciones).toEqual([]);
  });
});
