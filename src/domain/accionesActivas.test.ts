// Lo que un conjuro ya lanzado deja hacer en los turnos siguientes, con las fichas del compendio en su edición.

import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { accionesActivas, accionesDe, conjurosConAcciones } from './accionesActivas';
import { contenidoBarra } from './barraMano';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { costeHabilidad } from './economia';
import type { Edicion } from './ediciones';
import { conReglaConjuro, reglaDeConjuro } from './efectosConjuro';
import { aplicarLanzamiento, prepararLanzamiento, type EleccionLanzamiento } from './lanzamiento';
import type { Estado, HabilidadPj, Instancia, Personaje } from './tipos';
import { terminarConcentracion } from './uso';

const fichas = hechizos as unknown as EntradaConjuro[];
const rasgo = (nombre: string, ed: Edicion) => rasgoDeEntrada(fichas.find((x) => x.nombre === nombre && x.version === ed)!, `h-${nombre}`);

function mesa(ed: Edicion, h: HabilidadPj): Estado {
  const e0 = estadoInicial();
  const mago: Personaje = { ...e0.personajes[0], id: 'mago', edicion: ed, clases: [{ clase: 'Mago', nivel: 17 }], int: 18, caracteristicaConjuros: 'int', espaciosMax: undefined, espaciosUsados: [], efectos: [], habilidades: [h], condiciones: [], agotamiento: 0, pvActual: 60 };
  const orco = (id: string) => ({ id, nombre: 'Orco', pvActual: 40, pvMax: 40, condiciones: [], criaturaId: 'c-orco' }) as unknown as Instancia;
  const c = { id: 'c-orco', nombre: 'Orco', actitud: 'agresiva', ca: 13, pv: 40, salvaciones: '', habilidades: [], botin: [], creada: 1, actualizada: 1 };
  return { ...e0, party: { ...e0.party, reglas: { ...e0.party.reglas, edicion: ed } }, personajes: [mago], objetos: [], instancias: [orco('orco'), orco('otro')], bestiario: [c] as unknown as Estado['bestiario'], registro: [] };
}

function lanzar(e: Estado, h: HabilidadPj, op: Partial<EleccionLanzamiento> = {}) {
  const tipo = conReglaConjuro(h, reglaDeConjuro(h.nombre, e.personajes[0].edicion as Edicion)).conjuro?.objetivos?.tipo;
  const r = prepararLanzamiento(e, {
    lanzadorId: 'mago', hechizo: h, nivel: h.conjuro!.nivel, objetivos: tipo === 'aliado' ? ['mago'] : [], ...(tipo === 'enemigo' || tipo === 'punto' ? { criaturas: ['orco'] } : {}),
    ...(h.conjuro?.elige ? { elegido: h.conjuro.elige.opciones[0] } : {}), ...(h.conjuro?.modos ? { modo: h.conjuro.modos[0].nombre } : {}), ...op,
  }, () => 2);
  if (!r.ok) throw new Error(`${h.nombre}: ${r.motivo}`);
  return { plan: r.plan, e: aplicarLanzamiento(e, r.plan) };
}
const activas = (e: Estado) => accionesActivas(e.personajes[0]);
const empezar = (nombre: string, ed: Edicion, op: Partial<EleccionLanzamiento> = {}) => { const h = rasgo(nombre, ed); return lanzar(mesa(ed, h), h, op); };

describe('acciones de un conjuro en marcha', () => {
  it('cada conjuro de la tabla está en el compendio', () => {
    const falta = conjurosConAcciones().filter(({ nombre, ediciones }) => !ediciones.some((ed) => fichas.some((x) => x.nombre.toLowerCase() === nombre && x.version === ed)));
    expect(falta).toEqual([]);
  });

  it('todos dejan sus botones al lanzarlos, y todos se pueden usar', () => {
    const mal: string[] = [];
    for (const f of fichas) {
      const ed = f.version as Edicion;
      const x = accionesDe(f.nombre, ed);
      if (!x) continue;
      const { e } = empezar(f.nombre, ed);
      const l = activas(e);
      if (l.length !== x.acciones.length) { mal.push(`${f.nombre} ${ed}: ${l.length}`); continue; }
      for (const h of l) {
        // Los que van con un golpe ya dado (Castigo del destierro) no cuestan nada
        if (h.coste && !costeHabilidad(e, 'mago', h.id)) mal.push(`${h.nombre}: sin coste`);
        // Mover la marca solo vale si el marcado ha caído: a otro
        const r = h.conjuro?.repite?.mueveMarca
          ? lanzar({ ...e, instancias: e.instancias!.map((i) => (i.id === 'orco' ? { ...i, pvActual: 0 } : i)) }, h, { criaturas: ['otro'] })
          : lanzar(e, h);
        // Ni gasta otro espacio ni rompe la concentración que lo mantiene
        if (JSON.stringify(r.e.personajes[0].espaciosUsados) !== JSON.stringify(e.personajes[0].espaciosUsados)) mal.push(`${h.nombre}: gasta espacio`);
        if (h.usosMax !== 1 && !activas(r.e).length) mal.push(`${h.nombre}: se acaba`);
        if (!r.plan.tarjeta && !r.plan.ataques.length) mal.push(`${h.nombre}: no hace nada`);
      }
    }
    expect(mal).toEqual([]);
  });

  it.each(['2014', '2024'] as const)('Call Lightning (%s) a nivel 5: 5d10 cada rayo, con una acción, y salen los primeros en la barra', (ed) => {
    const { plan, e } = empezar('Call Lightning', ed, { nivel: 5 });
    expect(plan.tarjeta!.danoPendiente!.partes.map((x) => x.formula)).toEqual(['5d10']);
    const [h] = activas(e);
    expect(h).toMatchObject({ coste: 'Acción', tiradas: [{ formula: '5d10' }] });
    expect(lanzar(e, h).plan.tarjeta!.danoPendiente!.partes.map((x) => x.formula)).toEqual(['5d10']);
    expect(contenidoBarra(e.personajes[0].habilidades!, activas(e), [], 'mago').conjuros[0].id).toBe(h.id);
    expect(activas(terminarConcentracion(e, 'mago'))).toEqual([]);
  });

  it('Witch Bolt: en 2014, 1d12 con la acción; en 2024, con la adicional; no sube con el espacio', () => {
    for (const [ed, coste] of [['2014', 'Acción'], ['2024', 'Acción adicional']] as const) {
      const [h] = activas(empezar('Witch Bolt', ed, { nivel: 3 }).e);
      expect(h).toMatchObject({ coste, tiradas: [{ tipo: 'dano', formula: '1d12' }] });
    }
  });

  it('Crown of Stars: siete estrellas; con la última se acaba', () => {
    let { e } = empezar('Crown of Stars', '2014');
    for (let i = 7; i > 0; i--) {
      const [h] = activas(e);
      expect(h.usos).toBe(i);
      e = lanzar(e, h).e;
    }
    expect(activas(e)).toEqual([]);
    expect(e.personajes[0].efectos).toEqual([]);
  });

  it('Eyebite: el segundo objetivo queda ligado al mismo lanzamiento y se libra al acabar la concentración', () => {
    const { e } = empezar('Eyebite', '2014', { modo: 'Dormido' });
    const [h] = activas(e);
    const r = lanzar(e, h, { criaturas: ['otro'], modo: 'Aterrado' });
    const falla = r.plan.tarjeta!.objetivos[0].pendiente;
    expect(falla?.tipo === 'salvacion' && falla.falla?.efectos?.[0]).toMatchObject({ concentracion: true, lanzadorId: 'mago', lanzamientoId: e.personajes[0].efectos![0].lanzamientoId });
  });

  it("Dragon's Breath: el botón lo tiene quien recibe el conjuro, con la CD de quien lo lanzó", () => {
    const h = rasgo("Dragon's Breath", '2024');
    const e = mesa('2024', h);
    const amiga: Personaje = { ...e.personajes[0], id: 'amiga', nombre: 'Lía', habilidades: [], int: 8 };
    const r = lanzar({ ...e, personajes: [...e.personajes, amiga] }, h, { objetivos: ['amiga'], criaturas: [], nivel: 3, elegido: 'fuego' }).e;
    const [x] = accionesActivas(r.personajes[1]);
    expect(x).toMatchObject({ tiradas: [{ formula: '4d6', etiqueta: 'fuego' }], salvacion: { car: 'des', cd: 18 } });
  });
});

describe('daños que no van juntos', () => {
  it.each([
    ['Vitriolic Sphere', '2024', ['10d4']], ['Weird', '2024', ['10d10']], ['Enervation', '2014', ['4d8']], ['Wall of Ice', '2014', ['10d6']],
    ['Mental Prison', '2014', ['5d10']], ['Immolation', '2014', ['8d6']], ['Festering Blast', '2024', ['4d10']],
  ] as const)('%s (%s) al lanzarlo', (nombre, ed, partes) => {
    expect(empezar(nombre, ed).plan.tarjeta!.danoPendiente!.partes.map((x) => x.formula)).toEqual(partes);
  });
});
