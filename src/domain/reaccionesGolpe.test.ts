// Las reacciones de las criaturas que cambian el golpe que reciben, con las fichas de los dos manuales.
import { describe, expect, it } from 'vitest';
import bestias from '../data/criaturas/bestias.json';
import companeros from '../data/criaturas/companeros.json';
import conjuradas from '../data/criaturas/conjuradas.json';
import manual from '../data/criaturas/manual.json';
import { accion, aplicarAccion, type Quien } from './acciones';
import { actorDe } from './actor';
import { avisoReaccion, previa } from './aplicar';
import { crearTirada, ESTILO_DM } from './dados';
import { heroe } from './heroePrueba';
import { contraCa } from './objetivos';
import { cambioDeGolpe, caraDeReaccion, golpesParaReaccionar, lemaReaccion, reaccionesCriatura, sirveReaccionCriatura } from './reacciones';
import type { Criatura, EntradaRegistro, Estado } from './tipos';

const todas = ([manual, bestias, conjuradas, companeros] as unknown as { edicion: string; ficha: Criatura }[][]).flat();
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };

/** Un guerrero le ha dado a la criatura con `total`, y la tirada de daño ya está hecha. */
function golpe(n: string, ed: string, nombre: string, { total = 30, alcance = '5 pies' } = {}) {
  const ficha = todas.find((x) => x.ficha.nombre === n && x.edicion === ed)!.ficha, h = ficha.habilidades.find((x) => x.nombre === nombre)!;
  const e0 = heroe('clase:fighter', 5), quien = e0.personajes[0].id;
  const tira = (caras: 'd20' | 'd8', modificador: number, v: number) => crearTirada({ quien, nombre: 'Héroe', estilo: ESTILO_DM, seleccion: { [caras]: 1 }, modificador, motivo: 'x' }, () => v);
  const e = { ...e0, objetos: [], bestiario: [{ ...ficha, id: 'c' }], instancias: [{ id: 'i1', criaturaId: 'c', nombre: n, pvActual: 100, pvMax: 100, condiciones: [] }], registro: [
    { id: 'dano', fecha: 2, autor: 'Héroe', quien, tipo: 'tirada', tirada: tira('d8', 7, 8), respondeA: 'atq' },
    { id: 'atq', fecha: 1, autor: 'Héroe', quien, tipo: 'tirada', objetivos: ['i1'], alcance, tirada: tira('d20', total - 10, 10) },
  ] as EntradaRegistro[] } as unknown as Estado;
  const sirve = (x: Estado) => reaccionesCriatura(x, 'i1', 'te-atacan').some((r) => r.habilidad.id === h.id && sirveReaccionCriatura(x, 'i1', h, x.registro!.find((y) => y.id === 'atq')));
  const usar = (x: Estado, dado?: number) => aplicarAccion(x, accion({ tipo: 'reaccion-criatura', instanciaId: 'i1', habilidadId: h.id, ataqueId: 'atq', ...(dado ? { dado } : {}) }, dm));
  const danar = (x: Estado, cantidad: number, k = 'ap', mas = {}) => aplicarAccion(x, accion({ tipo: 'aplicar-dano', entradaId: k, peticion: { objetivos: [{ id: 'i1', cantidad }], tipoDano: 'fuerza', respondeA: 'dano', ...mas } }, dm));
  const pierde = (x: Estado) => 100 - actorDe(x, 'i1')!.pvActual;
  const dicho = (x: Estado) => x.registro!.find((y) => y.tipo === 'mensaje') as { texto: string };
  return { e, h, sirve, usar, danar, pierde, dicho };
}

describe('la mitad del daño de ese ataque', () => {
  // «The scout halves the damage (round down) it takes from that attack»
  it.each([['Scout Captain', '2024', 'Uncanny Dodge'], ['Performer', '2024', 'Uncanny Dodge'], ['Giant Dragonfly', '2014', 'Uncanny Dodge'], ['Yochlol', '2024', 'Toxic Escape']])('%s [%s]', (n, ed, r) => {
    const g = golpe(n, ed, r);
    expect(cambioDeGolpe(g.h)).toEqual({ que: 'mitad' });
    expect(lemaReaccion(g.h)).toBe(' (mitad del daño)');
    expect(g.sirve(g.e)).toBe(true);
    const x = g.usar(g.e);
    expect(previa(x, 'i1', 15, { tipoDano: 'fuerza', respondeA: 'dano' })!.hecho).toBe(7);
    expect([avisoReaccion(x, ['i1'], 'dano'), avisoReaccion(g.e, ['i1'], 'dano')]).toEqual(['su reacción: entra la mitad', '']);
    expect(g.pierde(g.danar(x, 15))).toBe(7);
    // Con varios tipos, del total; y otro golpe entra entero
    expect(g.pierde(g.danar(x, 15, 'ap', { objetivos: [{ id: 'i1', cantidad: 15, partes: [{ tipoDano: 'fuerza', cantidad: 10 }, { tipoDano: 'psíquico', cantidad: 5 }] }] }))).toBe(7);
    expect(g.pierde(g.danar(x, 15, 'ap', { respondeA: undefined }))).toBe(15);
    expect(g.pierde(g.danar(g.e, 15))).toBe(15);
    expect(g.sirve(x)).toBe(false);
  });
  it('no se ofrece si el ataque falla o si el daño ya ha entrado', () => {
    const falla = golpe('Scout Captain', '2024', 'Uncanny Dodge', { total: 11 }), g = golpe('Scout Captain', '2024', 'Uncanny Dodge');
    expect(falla.sirve(falla.e)).toBe(false);
    expect(g.sirve(g.danar(g.e, 15))).toBe(false);
  });
  it('dice lo que no hace la app', () => {
    const g = golpe('Yochlol', '2024', 'Toxic Escape');
    expect(g.dicho(g.usar(g.e)).texto).toMatch(/mitad del daño de ese ataque\. It teleports to an unoccupied space/);
  });
});

it('Deflect Missile [2024, Stone Giant]: 1d10 + 6 menos, una vez, solo a distancia', () => {
  const g = golpe('Stone Giant', '2024', 'Deflect Missile', { alcance: '80/320 pies' }), cerca = golpe('Stone Giant', '2024', 'Deflect Missile');
  expect(caraDeReaccion(g.h)).toBe(10);
  expect([g.sirve(g.e), cerca.sirve(cerca.e)]).toEqual([true, false]);
  const x = g.danar(g.usar(g.e, 4), 15);
  expect(g.pierde(x)).toBe(5);
  expect(g.pierde(g.danar(x, 15, 'ap2'))).toBe(20);
  expect(g.pierde(g.danar(g.usar(g.e, 10), 15))).toBe(0);
});

it('Limited Foresight [2024, Cyclops Sentry]: desventaja al ataque', () => {
  const g = golpe('Cyclops Sentry', '2024', 'Limited Foresight'), e = { ...g.e, registro: g.e.registro!.filter((y) => y.id !== 'dano') };
  // Con el daño ya tirado, el ataque se ha dado por bueno
  expect([caraDeReaccion(g.h), g.sirve(e), g.sirve(g.e)]).toEqual([20, true, false]);
  const x = g.usar(e, 2), t = x.registro!.find((y) => y.id === 'atq') as Extract<EntradaRegistro, { tipo: 'tirada' }>;
  expect(t.tirada.modo).toBe('desventaja');
  expect(contraCa(x, t.tirada, ['i1'])[0].impacta).toBe(22 >= actorDe(x, 'i1')!.ca!);
});

it('las que suman CA cuentan lo que viene después', () => {
  const ca = (n: string, r: string) => { const g = golpe(n, '2024', r); return g.dicho(g.usar(g.e)).texto; };
  expect(ca('Pirate Captain', 'Riposte')).toMatch(/\+3 a la CA contra ese ataque\. On a miss, the pirate makes one Rapier attack/);
  expect(ca('Warrior Commander', 'Counterattack')).toMatch(/\+4 .*On a miss, the warrior can make one/);
  expect(ca('Mummy Lord', 'Whirlwind of Sand')).toMatch(/\+2 .*The mummy teleports/);
  expect(ca('Pirate Admiral', 'Defensive Stance')).toMatch(/\+4 a la CA contra ese ataque y los demás cuerpo a cuerpo hasta el inicio de su próximo turno$/);
});

it('la del Steel Defender es para los demás, no para él', () => {
  for (const ed of ['2014', '2024']) expect(cambioDeGolpe(golpe('Steel Defender', ed, 'Deflect Attack').h)).toBeNull();
});

describe('al Máster le sale aunque quien ataca ya haya dicho «Impacta»', () => {
  const con = (g: ReturnType<typeof golpe>, o: { dano?: boolean; impacta?: boolean; nat?: number } = {}): Estado => ({
    ...g.e, registro: [
      ...(o.impacta === undefined ? [] : [{ id: 'imp', fecha: 3, autor: 'Héroe', tipo: 'impacto', respondeA: 'atq', impacta: o.impacta }]),
      ...g.e.registro!.filter((x) => o.dano || x.id !== 'dano').map((x) => (x.id === 'atq' && x.tipo === 'tirada' ? { ...x, siguiente: { formula: '1d8', motivo: 'x' }, tirada: { ...x.tirada, dados: x.tirada.dados.map((d) => ({ ...d, valor: o.nat ?? d.valor })) } } : x)),
    ] as EntradaRegistro[],
  });
  const salen = (e: Estado) => golpesParaReaccionar(e, 10, 1000).flatMap((x) => x.habilidades.map((h) => h.nombre));
  it('Uncanny Dodge, hasta que le entra el daño y también en un crítico', () => {
    const g = golpe('Scout Captain', '2024', 'Uncanny Dodge');
    for (const o of [{}, { impacta: true }, { impacta: true, dano: true }, { nat: 20 }]) expect(salen(con(g, o))).toEqual(['Uncanny Dodge']);
    expect(salen(con(g, { impacta: false }))).toEqual([]);
    expect(salen(con(g, { nat: 1 }))).toEqual([]);
    // Un jugador propone el daño y espera: aún está a tiempo
    const e = con(g, { impacta: true, dano: true }), propone = aplicarAccion(e, accion({ tipo: 'proponer-aplicacion', entradaId: 'pr', peticion: { objetivos: [{ id: 'i1', cantidad: 15 }], tipoDano: 'fuerza', respondeA: 'dano' } }, dm));
    expect(salen(propone)).toEqual(['Uncanny Dodge']);
    expect(g.pierde(aplicarAccion(g.usar(propone), accion({ tipo: 'aplicar-dano', entradaId: 'pr' } as never, dm)))).toBe(7);
    expect(salen(g.danar(e, 15))).toEqual([]);
    expect(golpesParaReaccionar(con(g), 5000, 1000)).toEqual([]);
  });
  it('la que sube la CA, solo si así falla y antes de tirar el daño', () => {
    const ca = 20, g = golpe('Pirate Admiral', '2024', 'Defensive Stance', { total: ca });
    expect(salen(con(g, { impacta: true }))).toEqual(['Defensive Stance']);
    expect(salen(con(g, { impacta: true, dano: true }))).toEqual([]);
    expect(salen(con(g, { nat: 20 }))).toEqual([]);
  });
});
