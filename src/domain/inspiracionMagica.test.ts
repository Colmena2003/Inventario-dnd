// [TCE, 2014] Magical Inspiration (bardo, 2): «the creature can roll that die and choose a target affected by the spell. Add the
// number rolled as a bonus to the hit points regained or the damage dealt. The Bardic Inspiration die is then lost»
import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { atajosPara } from './atajosTirada';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import { crearTirada, total } from './dados';
import { heroe } from './heroePrueba';
import { inspiracionMagica } from './inspiracionMagica';
import { aplicarLanzamiento, prepararLanzamiento, type EleccionLanzamiento } from './lanzamiento';
import { aplicarRasgo, prepararRasgo, type EleccionRasgo } from './rasgosAuto';
import type { Estado, HabilidadPj } from './tipos';

const conjuro = (n: string): HabilidadPj => rasgoDeEntrada((hechizos as unknown as EntradaConjuro[]).find((x) => x.nombre === n && x.version === '2014')!, `h-${n}`);
/** Quien lanza (el segundo) lleva el dado que le ha dado el bardo (el primero). */
function mesa(clase = 'clase:bard'): { e: Estado; quien: string; otros: string[] } {
  const b = heroe(clase, 5, undefined, { car: 16 }), [bardo, mago, ...otros] = b.personajes;
  const insp = bardo.habilidades!.find((h) => h.nombre === 'Bardic Inspiration')!;
  const r = prepararRasgo(b, { personajeId: bardo.id, habilidadId: insp.id, objetivoId: mago.id } as EleccionRasgo);
  if (!r.ok) throw new Error(r.motivo);
  const dado = aplicarRasgo(b, r.plan);
  return { quien: mago.id, otros: otros.map((p) => p.id), e: { ...dado, personajes: dado.personajes.map((p) => (p.id === mago.id
    ? { ...p, clases: [{ clase: 'Clérigo', nivel: 9 }], sab: 16, caracteristicaConjuros: 'sab' as const, espaciosUsados: [], condiciones: [], habilidades: ['Cure Wounds', 'Burning Hands', 'Guiding Bolt', 'Bless'].map(conjuro) }
    : { ...p, pvMax: 90, pvActual: 20, pvTemporales: undefined, condiciones: [] })) } };
}
const lanzar = (m: ReturnType<typeof mesa>, n: string, el: Partial<EleccionLanzamiento>) => {
  const r = prepararLanzamiento(m.e, { lanzadorId: m.quien, hechizo: m.e.personajes[1].habilidades!.find((h) => h.nombre === n)!, nivel: 1, objetivos: [], ...el }, () => 4);
  if (!r.ok) throw new Error(r.motivo);
  return { plan: r.plan, e: aplicarLanzamiento(m.e, r.plan) };
};
const lleva = (e: Estado) => inspiracionMagica(e.personajes[1]);

describe('Magical Inspiration', () => {
  it('la inspiración del bardo de 2014 la lleva, con su dado; la del de 2024, que no tiene el rasgo, no', () => {
    expect(lleva(mesa().e)).toMatchObject({ caras: 8 });
    expect(lleva(mesa('clase:bard-2024').e)).toBe(null);
  });
  it('al curar suma el dado y lo gasta; sin elegirlo, ni suma ni se gasta', () => {
    const m = mesa(), con = lanzar(m, 'Cure Wounds', { objetivos: [m.otros[0]], inspiracion: true }), sin = lanzar(m, 'Cure Wounds', { objetivos: [m.otros[0]] });
    expect(con.plan.curas[0].n).toBe(sin.plan.curas[0].n + 4);
    expect(lleva(con.e)).toBe(null);
    expect(lleva(sin.e)).not.toBe(null);
  });
  it('en un área, el dado solo le llega a uno', () => {
    const m = mesa(), { plan, e } = lanzar(m, 'Burning Hands', { criaturas: m.otros, inspiracion: true });
    const d = plan.tarjeta!.danoPendiente!;
    expect(d.partes.map((x) => x.formula)).toEqual(['3d6', '1d8']);
    expect(d.atrapados!.map((x) => x.solo)).toEqual([[0, 1], ...m.otros.slice(1).map(() => [0])]);
    expect(lleva(e)).toBe(null);
  });
  it('en un conjuro que no cura ni hace daño, no se gasta', () => {
    const m = mesa();
    expect(lleva(lanzar(m, 'Bless', { objetivos: [m.quien], inspiracion: true }).e)).not.toBe(null);
  });
  it('en el daño ya tirado de un conjuro de ataque sale como atajo; en el de un arma, no', () => {
    const m = mesa(), t = (motivo: string) => crearTirada({ quien: m.quien, nombre: 'x', estilo: 'oro' as never, seleccion: { d6: 4 }, modificador: 0, motivo }, () => 3);
    const atajo = (motivo: string) => atajosPara(m.e, m.quien, { t: t(motivo), de: m.quien }).find((x) => x.id === 'inspiracion');
    expect(total(t('x'))).toBe(12);
    expect(atajo('Guiding Bolt · daño radiante')).toMatchObject({ etiqueta: 'Inspiración +1d8', seleccion: { d8: 1 } });
    expect(atajo('Maza · daño contundente')).toBeUndefined();
  });
});
