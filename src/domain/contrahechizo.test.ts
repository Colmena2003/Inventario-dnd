// A2.9: Contrahechizo por edición (texto oficial en hechizos.json: «Counterspell» 2014 y 2024), reacciones de las
// criaturas leídas de su bloque y el ataque de oportunidad (quién puede; el tablero, en oportunidad.test.ts).
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type Quien } from './acciones';
import { espaciosMax } from './conjuros';
import { economiaDe } from './economia';
import { edicionDe } from './ediciones';
import { prepararInstancias } from './encuentro';
import { migrar } from './objetos';
import { disparoDeTexto, prepararContrahechizo, puedeAtaqueOportunidad, reaccionesCriatura, reaccionesDe, sirveReaccionCriatura, sumaCaDe } from './reacciones';
import { actorDe } from './actor';
import { crearTirada, ESTILO_DM } from './dados';
import { contraCa } from './objetivos';
import type { EntradaRegistro, Estado, HabilidadPj } from './tipos';

const fijo = (n: number) => () => n;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const base0: Estado = migrar(estadoInicial());
const maga = base0.personajes.find((p) => (espaciosMax(p)[2] ?? 0) > 0)!;
const otro = base0.personajes.find((p) => p.id !== maga.id && espaciosMax(p).some((n) => n > 0)) ?? base0.personajes.find((p) => p.id !== maga.id)!;
const contra: HabilidadPj = { id: 'h-contra', nombre: 'Counterspell', tipo: 'conjuro', coste: '1 reacción', conjuro: { nivel: 3 } };
const jug: Quien = { rol: { tipo: 'jugador', personajeId: maga.id }, actor: maga.nombre };

function escena(edicionMaga?: '2014' | '2024'): Estado {
  let e: Estado = { ...base0, personajes: base0.personajes.map((p) => (p.id === maga.id ? { ...p, ...(edicionMaga ? { edicion: edicionMaga } : {}), habilidades: [...(p.habilidades ?? []), contra] } : p)) };
  e.bestiario = [{
    id: 'c-mago', nombre: 'Mago oscuro', actitud: 'agresiva', ca: 12, pv: 40, salvaciones: 'Con +1', botin: [], creada: 1, actualizada: 1,
    habilidades: [
      { id: 'r-parada', tipo: 'reaccion', nombre: 'Parry', descripcion: 'The mage adds 2 to its AC against one melee attack that would hit it.' },
      { id: 'r-contra', tipo: 'reaccion', nombre: 'Contrahechizo', descripcion: 'Cuando una criatura que ve lanza un conjuro, intenta interrumpirlo.' },
    ],
  }] as never;
  const r = prepararInstancias(e, 'c-mago', 1, { idBase: 'i-mago', modo: 'media' });
  if (!r.ok) throw new Error(r.motivo);
  e = aplicarAccion(e, accion({ tipo: 'crear-instancias', instancias: r.instancias }, dm));
  return e;
}
const inst = (e: Estado) => e.instancias![0].id;
const anunciar = (e: Estado, nivel: number) => aplicarAccion(e, accion({ tipo: 'anunciar-conjuro', instanciaId: inst(e), nombre: 'Bola de fuego', nivel }, dm));
const ultimo = (e: Estado) => e.registro![0];

describe('Contrahechizo (A2.9)', () => {
  it('el DM anuncia el conjuro de una criatura y a la maga le sale Contrahechizo', () => {
    const e = anunciar(escena('2014'), 3);
    expect(ultimo(e)).toMatchObject({ tipo: 'lanzamiento', autor: expect.stringMatching(/^Mago oscuro/) });
    expect(reaccionesDe(e, maga.id, 'lanzan-conjuro').map((r) => r.def.id)).toEqual(['contrahechizo']);
    expect(motivoAccion(e, accion({ tipo: 'anunciar-conjuro', instanciaId: inst(e), nombre: 'x', nivel: 1 }, jug))).toMatch(/DM/);
  });

  it('2014: de nivel igual o menor que el espacio, falla solo', () => {
    const e = anunciar(escena('2014'), 3);
    const r = prepararContrahechizo(e, maga.id, 'h-contra', ultimo(e).id);
    expect(r).toMatchObject({ ok: true, plan: { exito: true, edicion: '2014', espacio: { nivel: 3 } } });
    if (!r.ok) return;
    expect(r.plan.tirada).toBeUndefined();
  });

  it('2014: de nivel mayor, prueba con CD 10 + su nivel', () => {
    const e = anunciar(escena('2014'), 5);
    const bajo = prepararContrahechizo(e, maga.id, 'h-contra', ultimo(e).id, { generar: fijo(1) });
    const alto = prepararContrahechizo(e, maga.id, 'h-contra', ultimo(e).id, { generar: fijo(20) });
    expect(bajo.ok && bajo.plan.exito).toBe(false);
    expect(alto.ok && alto.plan.exito).toBe(true);
    expect(alto.ok && alto.plan.tirada?.motivo).toMatch(/CD 15/);
  });

  it('2024: salva quien lo lanza (la criatura, CON) contra la CD de la maga', () => {
    const e = anunciar(escena('2024'), 3);
    const falla = prepararContrahechizo(e, maga.id, 'h-contra', ultimo(e).id, { generar: fijo(1) });
    const supera = prepararContrahechizo(e, maga.id, 'h-contra', ultimo(e).id, { generar: fijo(20) });
    expect(falla.ok && falla.plan).toMatchObject({ edicion: '2024', exito: true });
    expect(supera.ok && supera.plan.exito).toBe(false);
  });

  it('usarlo gasta su reacción y su espacio, y marca el conjuro', () => {
    const e = anunciar(escena('2014'), 3);
    const x = ultimo(e);
    const r = prepararContrahechizo(e, maga.id, 'h-contra', x.id);
    if (!r.ok) throw new Error(r.motivo);
    const d = aplicarAccion(e, accion({ tipo: 'contrahechizo', personajeId: maga.id, habilidadId: 'h-contra', entradaId: x.id, plan: r.plan }, jug));
    expect(economiaDe(d, maga.id).reaccion).toBe(true);
    expect(d.personajes.find((p) => p.id === maga.id)!.espaciosUsados?.[2]).toBe((maga.espaciosUsados?.[2] ?? 0) + 1);
    const marcado = d.registro!.find((y) => y.id === x.id)!;
    expect(marcado.tipo === 'lanzamiento' && marcado.lanzamiento.contrarrestado).toEqual({ por: expect.any(String), exito: true });
    // No dos veces
    expect(prepararContrahechizo(d, maga.id, 'h-contra', x.id).ok).toBe(false);
  });

  it('2024: a quien lanzó el conjuro contrarrestado no se le gasta el espacio', () => {
    // El conjuro lo lanza otro personaje (con un espacio de nivel 1 ya gastado)
    let e = escena('2024');
    e = { ...e, personajes: e.personajes.map((p) => (p.id === otro.id ? { ...p, espaciosUsados: [1] } : p)) };
    e = { ...e, registro: [{ id: 'l-otro', fecha: 1, autor: otro.nombre, quien: otro.id, tipo: 'lanzamiento', lanzamiento: { habilidadId: 'x', nombre: 'Sleep', tipo: 'utilidad', nivel: 1, nivelEspacio: 1, tiradas: [], objetivos: [] } }, ...(e.registro ?? [])] };
    const r = prepararContrahechizo(e, maga.id, 'h-contra', 'l-otro', { generar: fijo(1) });
    if (!r.ok) throw new Error(r.motivo);
    expect(r.plan.exito).toBe(true);
    const d = aplicarAccion(e, accion({ tipo: 'contrahechizo', personajeId: maga.id, habilidadId: 'h-contra', entradaId: 'l-otro', plan: r.plan }, jug));
    expect(d.personajes.find((p) => p.id === otro.id)!.espaciosUsados?.[0] ?? 0).toBe(0);
  });

  it('si falla, se quita lo que el conjuro ya había dejado (sus efectos y la concentración)', () => {
    let e = escena('2014');
    e = { ...e, personajes: e.personajes.map((p) => (p.id === otro.id ? { ...p, efectos: [
      { id: 'ef-a', nombre: 'Bless', lanzamientoId: 'lz-1', lanzadorId: otro.id, modificadores: [], duracion: { tipo: 'tiempo', segundos: 60 }, desde: 0 },
      { id: 'ef-b', nombre: 'Otro', lanzamientoId: 'lz-2', modificadores: [], duracion: { tipo: 'tiempo', segundos: 60 }, desde: 0 },
    ] as never } : p)) };
    e = { ...e, registro: [{ id: 'l-otro', fecha: 1, autor: otro.nombre, quien: otro.id, tipo: 'lanzamiento', lanzamiento: { habilidadId: 'x', nombre: 'Bless', tipo: 'utilidad', nivel: 1, nivelEspacio: 1, tiradas: [], objetivos: [], lanzamientoId: 'lz-1' } }, ...(e.registro ?? [])] };
    const r = prepararContrahechizo(e, maga.id, 'h-contra', 'l-otro');
    if (!r.ok) throw new Error(r.motivo);
    const d = aplicarAccion(e, accion({ tipo: 'contrahechizo', personajeId: maga.id, habilidadId: 'h-contra', entradaId: 'l-otro', plan: r.plan }, jug));
    expect(d.personajes.find((p) => p.id === otro.id)!.efectos?.map((x) => x.id)).toEqual(['ef-b']);
  });

  it('cada personaje usa su edición, aunque la campaña sea de la otra', () => {
    const e = anunciar(escena('2024'), 3);
    expect(edicionDe(e)).not.toBe('2024');
    const r = prepararContrahechizo(e, maga.id, 'h-contra', ultimo(e).id, { generar: fijo(1) });
    expect(r.ok && r.plan.edicion).toBe('2024');
  });
});

describe('reacciones de las criaturas, de su bloque (A2.9)', () => {
  it('lee qué las desencadena', () => {
    expect(disparoDeTexto('The knight adds 2 to its AC against one melee attack that would hit it.')).toBe('te-atacan');
    expect(disparoDeTexto('When a creature the mage can see casts a spell')).toBe('lanzan-conjuro');
    expect(disparoDeTexto('When the dragon takes damage, it…')).toBe('te-danan');
    expect(disparoDeTexto('When a creature moves within 5 feet of it')).toBe('sale-de-alcance');
    expect(disparoDeTexto('Something else entirely')).toBeNull();
  });

  it('el DM la usa: gasta la reacción de la criatura y queda en el registro', () => {
    const e = escena();
    expect(reaccionesCriatura(e, inst(e), 'te-atacan').map((r) => r.habilidad.nombre)).toEqual(['Parry']);
    const d = aplicarAccion(e, accion({ tipo: 'reaccion-criatura', instanciaId: inst(e), habilidadId: 'r-parada' }, dm));
    expect(economiaDe(d, inst(e)).reaccion).toBe(true);
    expect(reaccionesCriatura(d, inst(e))).toEqual([]);
    expect(ultimo(d)).toMatchObject({ tipo: 'mensaje', texto: expect.stringContaining('usa Parry') });
    expect(motivoAccion(e, accion({ tipo: 'reaccion-criatura', instanciaId: inst(e), habilidadId: 'r-parada' }, jug))).toMatch(/DM/);
  });
});

describe('Parry de una criatura contra un ataque del registro', () => {
  const ataque = (e: Estado, total: number, x: Partial<Extract<EntradaRegistro, { tipo: 'tirada' }>> = {}): Estado => ({
    ...e, registro: [{
      id: 'l-atq', fecha: 1, autor: 'Alguien', quien: otro.id, tipo: 'tirada', objetivos: [inst(e)], alcance: '5 pies',
      tirada: crearTirada({ quien: otro.id, nombre: 'Alguien', estilo: ESTILO_DM, seleccion: { d20: 1 }, modificador: total - 10, motivo: 'Ataque' }, fijo(10)), ...x,
    } as EntradaRegistro, ...(e.registro ?? [])],
  });
  const parry = (e: Estado) => reaccionesCriatura(e, inst(e), 'te-atacan')[0].habilidad;
  const sirve = (e: Estado) => sirveReaccionCriatura(e, inst(e), parry(e), e.registro![0]);

  it('solo se ofrece si le cambia el resultado: impacta por poco y es cuerpo a cuerpo', () => {
    const e = escena(), ca = actorDe(e, inst(e))!.ca!;
    expect(sumaCaDe(parry(e))).toEqual({ n: 2, cac: true });
    expect(sirve(ataque(e, ca))).toBe(true);
    expect(sirve(ataque(e, ca + 1))).toBe(true);
    expect(sirve(ataque(e, ca + 2))).toBe(false);
    expect(sirve(ataque(e, ca - 1))).toBe(false);
    expect(sirve(ataque(e, ca, { alcance: '80/320 pies' }))).toBe(false);
  });

  it('al usarla, ese ataque pasa a fallar aunque ya estuviera confirmado, y su CA de siempre no cambia', () => {
    const e0 = escena(), ca = actorDe(e0, inst(e0))!.ca!;
    const e = { ...ataque(e0, ca) };
    e.registro = [{ id: 'l-imp', fecha: 2, autor: 'Alguien', tipo: 'impacto', respondeA: 'l-atq', impacta: true } as EntradaRegistro, ...e.registro!];
    const d = aplicarAccion(e, accion({ tipo: 'reaccion-criatura', instanciaId: inst(e), habilidadId: 'r-parada', ataqueId: 'l-atq' }, dm));
    const x = d.registro!.find((y) => y.id === 'l-atq')!;
    expect(x.tipo === 'tirada' && contraCa(d, x.tirada, x.objetivos, x.cobertura, x.masCa)[0]).toMatchObject({ ca: ca + 2, masCa: 2, impacta: false });
    expect(d.registro!.find((y) => y.id === 'l-imp')).toMatchObject({ impacta: false });
    expect(actorDe(d, inst(d))!.ca).toBe(ca);
  });

  it('lee el desencadenante de 2024', () => {
    expect(disparoDeTexto('Parry Trigger: The bandit is hit by a melee attack roll while holding a weapon. Response: The bandit adds 2 to its AC against that attack.')).toBe('te-atacan');
    expect(disparoDeTexto('Uncanny Dodge Trigger: The scout is hit by an attack roll. Response: The scout halves the damage (round down) it takes from that attack.')).toBe('te-atacan');
    expect(disparoDeTexto('Trigger: The cultist takes Acid, Cold, Fire, Lightning, or Thunder damage. Response: The cultist gains 10 Temporary Hit Points.')).toBe('te-danan');
    expect(disparoDeTexto("Trigger: An attack roll hits the wearer of the guardian's amulet while the wearer is within 5 feet. Response: The wearer gains a +5 bonus to AC.")).toBeNull();
  });
});

describe('ataque de oportunidad', () => {
  it('lo puede hacer quien está en pie, con su reacción y sin nada que le incapacite', () => {
    const e = escena();
    expect(puedeAtaqueOportunidad(e, maga.id)).toBe(true);
    const paralizada = { ...e, personajes: e.personajes.map((p) => (p.id === maga.id ? { ...p, condiciones: ['Paralizado'] } : p)) };
    expect(puedeAtaqueOportunidad(paralizada, maga.id)).toBe(false);
    expect(puedeAtaqueOportunidad(e, inst(e))).toBe(true);
  });
});
