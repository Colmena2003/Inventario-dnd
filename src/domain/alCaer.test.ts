import { describe, expect, it } from 'vitest';
import dotes from '../data/compendio/dotes.json';
import hechizos from '../data/compendio/hechizos.json';
import { aplicarAccion, type Accion } from './acciones';
import { actorDe } from './actor';
import { MALDICION_FILO } from './alCaer';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { recetaDe } from './rasgosAuto';
import { heroe } from './heroePrueba';
import type { Criatura, Estado, HabilidadPj, Personaje } from './tipos';

const dm = { rol: { tipo: 'dm' }, actor: 'DM' };
const HEROE = 0;

/** El héroe con un enemigo, un zombi y un aliado que ha traído un conjuro, todos con 5 PV. */
function mesa(clase: string, nivel: number, sub?: string, extra: Partial<Personaje> = {}, mas: HabilidadPj[] = []): Estado {
  const e = heroe(clase, nivel, sub, extra), p = e.personajes[HEROE];
  const cr = (id: string, tipo: string) => ({ id, nombre: id, tipo, habilidades: [], botin: [], creada: 0, actualizada: 0 }) as unknown as Criatura;
  const i = (id: string, c = 'orco', extraI = {}) => ({ id, nombre: id, criaturaId: c, pvActual: 5, pvMax: 20, pvTemporales: 0, condiciones: [], creada: 0, ...extraI });
  return {
    ...e, personajes: [{ ...p, habilidades: [...p.habilidades!, ...mas] }, ...e.personajes.slice(1).map((x) => ({ ...x, habilidades: [] }))],
    bestiario: [cr('orco', 'Humanoide'), cr('zombi', 'Muerto viviente')],
    instancias: [i('orco'), i('otro'), i('zombi', 'zombi'), i('lobo', 'orco', { invocada: { personajeId: p.id, efectoId: 'x' } })],
  } as unknown as Estado;
}
const yo = (e: Estado) => e.personajes[HEROE];

let n = 0;
/** Daño de una tirada de `quien` (o de nadie) a esos enemigos; `conjuro`, el lanzamiento del que sale. */
function golpear(e: Estado, ids: string[], o: { quien?: string; cantidad?: number; conjuro?: { habilidadId: string; nivel: number } } = {}): Estado {
  const k = `g${++n}`, quien = 'quien' in o ? o.quien : yo(e).id;
  const registro = [
    { id: k, fecha: 1, autor: 'x', quien, tipo: 'tirada', ...(o.conjuro ? { respondeA: `${k}-l` } : {}), tirada: { id: `${k}-t`, quien, nombre: 'x', dados: [], modificador: 0, fecha: 1, motivo: 'Daño' } },
    ...(o.conjuro ? [{ id: `${k}-l`, fecha: 1, autor: 'x', quien, tipo: 'lanzamiento', lanzamiento: { habilidadId: o.conjuro.habilidadId, nombre: 'x', tipo: 'ataque', nivel: o.conjuro.nivel && 1, nivelEspacio: o.conjuro.nivel, tiradas: [], objetivos: [] } }] : []),
    ...(e.registro ?? []),
  ];
  return aplicarAccion({ ...e, registro } as unknown as Estado, { tipo: 'aplicar-dano', entradaId: `${k}-a`, peticion: { respondeA: k, tiradaId: `${k}-t`, objetivos: ids.map((id) => ({ id, cantidad: o.cantidad ?? 9 })) }, id: `${k}-x`, fecha: 2, quien: dm } as unknown as Accion);
}
const conMapa = (e: Estado, casillas: number): Estado => ({ ...e, escenas: [{ id: 's', nombre: 's' }], fichas: [
  { id: 'f1', escenaId: 's', actorId: yo(e).id, x: 0, y: 0 }, { id: 'f2', escenaId: 's', actorId: 'orco', x: casillas, y: 0 },
] }) as unknown as Estado;
const enCombate = (e: Estado): Estado => ({ ...e, encuentro: { activo: true, ronda: 1, turno: yo(e).id, turnoDesde: 1, orden: [{ id: yo(e).id, iniciativa: 9 }, { id: 'orco', iniciativa: 5 }] } }) as unknown as Estado;
const conj = (nombre: string, id: string, v = '2014') => rasgoDeEntrada((hechizos as unknown as EntradaConjuro[]).find((x) => x.nombre === nombre && x.version === v)!, id);

describe('al dejar a un enemigo a 0 PV', () => {
  // Carisma y Sabiduría 16 (+3)
  it.each([['clase:warlock', 'subclase:warlock-fiend', 5], ['clase:warlock-2024', 'subclase:warlock-fiend-2024', 5]] as const)("Dark One's Blessing (%s): CAR + nivel de brujo", (c, s, nivel) => {
    const e = mesa(c, nivel, s), r = golpear(e, ['orco']);
    expect(yo(r).pvTemporales).toBe(8);
    expect(r.registro!.some((x) => x.tipo === 'mensaje' && /8 PV temporales/.test(x.texto))).toBe(true);
    expect(yo(golpear(e, ['orco'], { cantidad: 3 })).pvTemporales).toBe(0);
    expect(yo(golpear(e, ['lobo'])).pvTemporales).toBe(0);
    // No se suman ni bajan los que ya tenía
    expect(yo(golpear({ ...e, personajes: e.personajes.map((p) => ({ ...p, pvTemporales: 12 })) }, ['orco'])).pvTemporales).toBe(12);
  });

  it("Dark One's Blessing: en 2024 también si lo derriba otro a 10 pies; en 2014, no", () => {
    const caso = (c: string, s: string, casillas: number) => { const e = conMapa(mesa(c, 5, s), casillas); return yo(golpear(e, ['orco'], { quien: e.personajes[1].id })).pvTemporales; };
    expect(caso('clase:warlock-2024', 'subclase:warlock-fiend-2024', 2)).toBe(8);
    expect(caso('clase:warlock-2024', 'subclase:warlock-fiend-2024', 3)).toBe(0);
    expect(caso('clase:warlock', 'subclase:warlock-fiend', 1)).toBe(0);
  });

  it('Touch of Death (Long Death): SAB + nivel de monje, a 5 pies', () => {
    const e = mesa('clase:monk', 6, 'subclase:monk-long-death-scag');
    expect(yo(golpear(conMapa(e, 1), ['orco'])).pvTemporales).toBe(9);
    expect(yo(golpear(conMapa(e, 4), ['orco'])).pvTemporales).toBe(0);
  });

  it('Grim Harvest: 2 × nivel del espacio, 3 × si es nigromancia, una vez por turno, y ni trucos ni muertos vivientes', () => {
    const e = mesa('clase:wizard', 6, 'subclase:wizard-necromancy', {}, [conj('Fireball', 'fuego'), conj('Vampiric Touch', 'toque')]);
    const cura = (r: Estado) => yo(r).pvActual - yo(e).pvActual;
    expect(cura(golpear(e, ['orco', 'otro'], { conjuro: { habilidadId: 'fuego', nivel: 3 } }))).toBe(6);
    expect(cura(golpear(e, ['orco'], { conjuro: { habilidadId: 'toque', nivel: 4 } }))).toBe(12);
    expect(cura(golpear(e, ['orco'], { conjuro: { habilidadId: 'fuego', nivel: 0 } }))).toBe(0);
    expect(cura(golpear(e, ['zombi'], { conjuro: { habilidadId: 'fuego', nivel: 3 } }))).toBe(0);
    expect(cura(golpear(e, ['orco']))).toBe(0);
    const uno = golpear(enCombate(e), ['orco'], { conjuro: { habilidadId: 'fuego', nivel: 3 } });
    expect(cura(golpear(uno, ['otro'], { conjuro: { habilidadId: 'fuego', nivel: 3 } }))).toBe(6);
  });

  it("Hexblade's Curse: al morir el maldito recupera nivel + CAR, lo mate quien lo mate", () => {
    const e = mesa('clase:warlock', 5, 'subclase:warlock-hexblade-xge'), p = yo(e);
    const h = p.habilidades!.find((x) => x.nombre === "Hexblade's Curse")!;
    // El nombre es el que deja el rasgo de verdad
    expect(JSON.stringify(recetaDe(e, p, h))).toContain(MALDICION_FILO);
    const maldito: Estado = { ...e, instancias: e.instancias!.map((i) => (i.id === 'orco' ? { ...i, efectos: [{ id: 'm', nombre: MALDICION_FILO, modificadores: [], duracion: { tipo: 'indefinida' }, lanzadorId: p.id }] } : i)) };
    expect(yo(golpear(maldito, ['orco'], { quien: e.personajes[1].id })).pvActual).toBe(p.pvActual + 8);
    expect(yo(golpear(maldito, ['otro'])).pvActual).toBe(p.pvActual);
  });

  it('Boon of Bloodshed: ventaja en su siguiente ataque', () => {
    const d = (dotes as { id: string; nombre: string }[]).find((x) => x.nombre === 'Boon of Bloodshed')!;
    const e = mesa('clase:fighter-2024', 19, undefined, {}, [{ id: 'd', nombre: d.nombre, tipo: 'dote', compendioId: d.id, mecanica: 'texto' } as unknown as HabilidadPj]);
    const ef = yo(golpear(e, ['orco'])).efectos!.find((x) => x.nombre === 'Fortuna del asesino');
    expect(ef).toMatchObject({ acabaAl: 'atacar', modificadores: [{ objetivo: 'ventaja', texto: 'tu próximo ataque' }] });
  });

  it('quien está a 0 no gana nada, y repetir la acción da lo mismo', () => {
    const e = mesa('clase:warlock', 5, 'subclase:warlock-fiend', { pvActual: 0 });
    expect(yo(golpear(e, ['orco'])).pvTemporales).toBe(0);
    expect(actorDe(golpear(e, ['orco']), 'orco')!.pvActual).toBe(0);
  });
});
