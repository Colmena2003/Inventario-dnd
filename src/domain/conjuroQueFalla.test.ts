// Ray of Enfeeblement y Witch Bolt de 2014 solo hacen algo «on a hit»: si el ataque falla, se acaban. El Witch Bolt de 2024 sigue
// haciendo daño «even if the first attack missed», y Vampiric Touch deja volver a atacar.
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { aplicarAccion, secuelasDe, type Accion } from './acciones';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { conReglaConjuro, reglaDeConjuro } from './efectosConjuro';
import { ataqueTirado } from './efectosAtaque';
import { heroe } from './heroePrueba';
import { prepararLanzamiento } from './lanzamiento';
import { pasosPendientes } from './siguePaso';
import type { Estado } from './tipos';
import { concentracionDe } from './uso';

type Ed = '2014' | '2024';
function lanza(nombre: string, ed: Ed, d20: number, jugador = false) {
  const h = { ...conReglaConjuro(rasgoDeEntrada((hechizos as unknown as EntradaConjuro[]).find((x) => x.nombre === nombre && x.version === ed)!, 'h'), reglaDeConjuro(nombre, ed)), preparado: true };
  const b = heroe(ed === '2024' ? 'clase:wizard-2024' : 'clase:wizard', 9, undefined, { agotamiento: 0 }), p = b.personajes[0];
  let e = { ...b, party: { ...b.party, reglas: { ...b.party?.reglas, edicion: ed } }, registro: [], objetos: [], personajes: [{ ...p, espaciosUsados: [], efectos: [], condiciones: [], habilidades: [h] }],
    instancias: [{ id: 'a', nombre: 'Orco', pvActual: 50, pvMax: 50, ca: 12, condiciones: [], creada: 0 }] } as unknown as Estado;
  const r = prepararLanzamiento(e, { lanzadorId: p.id, hechizo: h, nivel: 3, objetivos: [], criaturas: ['a'] }, () => d20);
  if (!r.ok) throw new Error(r.motivo);
  const quien = { rol: jugador ? { tipo: 'jugador', personajeId: p.id } : { tipo: 'dm' }, actor: 'x' } as Accion['quien'];
  let n = 0;
  const hace = (c: object) => {
    const a = { id: `a${++n}`, fecha: 100 + n, quien, ...c } as Accion, detras = secuelasDe(e, a);
    e = detras.reduce((z, x, i) => aplicarAccion(z, { id: `${a.id}-${i}`, fecha: a.fecha, quien, ...x } as Accion), aplicarAccion(e, a));
  };
  hace({ tipo: 'lanzar-hechizo', plan: r.plan });
  expect(concentracionDe(e, p.id)).toBe(nombre);
  const atq = r.plan.ataques[0];
  hace({ tipo: 'anotar-tirada', tirada: atq.tirada, entrada: { ...atq, id: 't', fecha: 100, autor: 'P', quien: p.id, tipo: 'tirada' } });
  if (d20 > 1 && d20 < 20) hace({ tipo: 'confirmar-impacto', atacante: p.id, entrada: { id: 'i', fecha: 101, autor: 'P', tipo: 'impacto', respondeA: 't', impacta: d20 > 10 } });
  return { sigue: concentracionDe(e, p.id), marca: (e.instancias![0].efectos ?? []).map((x) => x.nombre), dice: (e.registro ?? []).filter((x) => x.id === 't-se-acaba').length };
}

describe('un ataque que no hace daño también es un ataque', () => {
  const tirada = { dados: [{ tipo: 'd20', valor: 9 }], modificador: 5, quien: 'p' };
  const x = (mas: object) => ({ id: 't', fecha: 100, autor: 'P', quien: 'p', tipo: 'tirada', tirada, objetivos: ['a'], ...mas }) as never;
  it('pregunta si impacta, y al dar no pide un daño que no tiene', () => {
    const e = { ...heroe('clase:wizard', 9), registro: [x({ alImpactar: [{ nombre: 'Contagion' }] })] } as Estado;
    const pasos = (y: Estado) => pasosPendientes(y, () => true, 101).map((z) => z.paso);
    expect(pasos(e)).toEqual(['impacto']);
    expect(pasos({ ...e, registro: [{ id: 'i', fecha: 101, autor: 'P', tipo: 'impacto', respondeA: 't', impacta: true } as never, ...e.registro!] })).toEqual([]);
    expect([ataqueTirado(x({})), ataqueTirado(x({ alImpactar: [] })), ataqueTirado(x({ respondeA: 'z', siguiente: {} }))]).toEqual([false, false, false]);
  });
});

describe.each([false, true])('la lanza un jugador: %s', (jugador) => {
  it.each(['Ray of Enfeeblement', 'Witch Bolt'])('[2014] %s: con el fallo, confirmado o con un 1, se acaba', (n) => {
    for (const d20 of [1, 3]) expect(lanza(n, '2014', d20, jugador), `${d20}`).toEqual({ sigue: null, marca: [], dice: 1 });
    expect(lanza(n, '2014', 15, jugador)).toEqual({ sigue: n, marca: [n], dice: 0 });
  });
  it('los que siguen aunque fallen', () => {
    for (const [n, ed] of [['Witch Bolt', '2024'], ['Vampiric Touch', '2014'], ['Vampiric Touch', '2024']] as const) expect(lanza(n, ed, 3, jugador).sigue, `${n} ${ed}`).toBe(n);
  });
});
