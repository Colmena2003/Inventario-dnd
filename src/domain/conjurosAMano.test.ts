// Conjuros que se resolvían a mano: Melf's Acid Arrow al fallar, Goodberry, Power Word Fortify y Guardian of Faith
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { accionesActivas } from './accionesActivas';
import { aplicarAccion } from './acciones';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import type { Edicion } from './ediciones';
import { prepararLanzamiento, type EleccionLanzamiento, type PlanLanzamiento } from './lanzamiento';
import { pendientesTurno } from './turnos';
import type { Estado, Personaje } from './tipos';

const fichas = hechizos as unknown as EntradaConjuro[];
const quien = { rol: { tipo: 'dm' }, actor: 'DM' };
function mesa(n: string, ed: Edicion): Estado {
  const e0 = estadoInicial();
  const h = rasgoDeEntrada(fichas.find((x) => x.nombre === n && x.version === ed)!, 'h');
  const mago = { ...e0.personajes[0], id: 'mago', edicion: ed, clases: [{ clase: 'Mago', nivel: 20 }], habilidades: [h], espaciosUsados: [], condiciones: [], efectos: [], pvActual: 5, pvTemporales: undefined } as unknown as Personaje;
  return {
    ...e0, personajes: [mago, { ...e0.personajes[1], condiciones: [], efectos: [], pvTemporales: undefined }, { ...e0.personajes[2], condiciones: [], efectos: [], pvTemporales: undefined }],
    instancias: [{ id: 'orco', nombre: 'Orco', pvActual: 50, pvMax: 50, pvTemporales: 0, condiciones: [], creada: 0 }],
    escenas: [{ id: 's', nombre: 'S', ancho: 30, alto: 30 }], mesa: { activa: 's' },
    encuentro: { activo: true, ronda: 1, turno: 'orco', turnoDesde: 7, orden: [{ id: 'mago', tipo: 'personaje' }, { id: 'orco', tipo: 'criatura' }] },
    fichas: [{ id: 'f', escenaId: 's', actorId: 'orco', x: 2, y: 9 }, { id: 'g', escenaId: 's', actorId: 'mago', x: 25, y: 25 }, { id: 'p', escenaId: 's', actorId: e0.personajes[1].id, x: 2, y: 10 }],
  } as unknown as Estado;
}
const lanzar = (e: Estado, nivel: number, mas: Partial<EleccionLanzamiento> = {}): PlanLanzamiento => {
  const r = prepararLanzamiento(e, { lanzadorId: 'mago', hechizo: e.personajes[0].habilidades![0], nivel, objetivos: [], ...mas });
  if (!r.ok) throw new Error(r.motivo);
  return r.plan;
};
const aplicar = (e: Estado, plan: PlanLanzamiento) => aplicarAccion(e, { tipo: 'lanzar-hechizo', plan, id: plan.id, fecha: 1, quien } as never);

describe.each(['2014', '2024'] as const)('%s', (ed) => {
  it("Melf's Acid Arrow: «On a miss… half as much of the initial damage», con el espacio que gasta", () => {
    const [a] = lanzar(mesa("Melf's Acid Arrow", ed), 4, { criaturas: ['orco'] }).ataques;
    expect(a.efectos).toMatchObject([{ disparo: 'fallo', tipo: 'dano', formula: '6d4', mitad: true, etiqueta: 'ácido' }]);
  });
  it('Goodberry: diez bayas de 1 PV, que se comen con su acción (adicional en 2024)', () => {
    const e = aplicar(mesa('Goodberry', ed), lanzar(mesa('Goodberry', ed), 1));
    const [baya, ...mas] = accionesActivas(e.personajes[0]);
    expect(mas).toEqual([]);
    expect(baya).toMatchObject({ usos: 10, usosMax: 10, coste: ed === '2014' ? 'Acción' : 'Acción adicional' });
    const come = (x: Estado) => aplicar(x, lanzar(x, accionesActivas(x.personajes[0])[0].conjuro!.nivel, { hechizo: accionesActivas(x.personajes[0])[0], objetivos: ['mago'] }));
    const dos = come(come(e));
    expect(dos.personajes[0].pvActual).toBe(7);
    expect(accionesActivas(dos.personajes[0])[0].usos).toBe(8);
  });
  it('Guardian of Faith: 20 radiante a los enemigos que se acercan a 10 pies', () => {
    const e0 = mesa('Guardian of Faith', ed);
    const plan = lanzar(e0, 4, { area: { escenaId: 's', plantilla: { forma: 'circulo', c: { x: 10, y: 10 }, r: 3 }, color: '#ffffff' } });
    expect(plan.tarjeta!.danoPendiente).toBeUndefined();
    const e = aplicar(e0, plan), area = e.personajes[0].efectos!.find((x) => x.area)!.area!;
    expect(area).toMatchObject({ excluyeAliados: true, salvacion: { car: 'des' }, dano: { partes: [{ formula: '20', etiqueta: 'radiante' }], alSuperar: 'mitad' } });
    const mover = (fichaId: string, x: number) => aplicarAccion(e, { tipo: 'mover-fichas', movs: [{ fichaId, x, y: 9 }], id: `m${fichaId}`, fecha: 2, quien } as never);
    const avisos = (x: Estado) => pendientesTurno(x).filter((y) => y.tipo === 'area');
    expect(avisos(e)).toEqual([]);
    expect(avisos(mover('f', 9))).toMatchObject([{ actorId: 'orco', entra: true }]);
    expect(avisos(mover('p', 9))).toEqual([]);
  });
});

it('Power Word Fortify (2024): 120 PV temporales entre los que elija', () => {
  const e = mesa('Power Word Fortify', '2024'), ids = e.personajes.map((p) => p.id);
  expect(lanzar(e, 7, { objetivos: ids }).temporales.map((x) => x.n)).toEqual([40, 40, 40]);
  expect(lanzar(e, 7, { objetivos: [ids[0]] }).temporales.map((x) => x.n)).toEqual([120]);
});
