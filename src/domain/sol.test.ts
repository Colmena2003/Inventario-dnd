// La sensibilidad al sol (sol.ts): la escena soleada pone la desventaja a los ataques de quien la tiene, y a nadie más.
import { describe, expect, it } from 'vitest';
import razas from '../data/compendio/razas.json';
import manual from '../data/criaturas/manual.json';
import { accion, aplicarAccion } from './acciones';
import { apuntarArma, contraObjetivo } from './apuntar';
import { heroe } from './heroePrueba';
import { pruebasDelToken } from './monstruo';
import { prepararSalvacion } from './salvaciones';
import { daElSol, percepcionAlSol, sensibleAlSol } from './sol';
import type { Criatura, Estado } from './tipos';

const bichos = (manual as unknown as { clave: string; ficha: Criatura }[]).map((x) => ({ ...x.ficha, id: x.clave }));
const DM = { rol: { tipo: 'dm' as const }, actor: 'DM' };
const drow = (razas as { id: string; nombre: string; descripcion: string }[]).find((r) => r.id === 'raza:lolth-sworn-drow')!;
function mesa(c?: Criatura, raza = drow): Estado {
  const h = heroe('clase:fighter', 5), p = h.personajes[0];
  return {
    ...h, objetos: [], personajes: [{ ...p, habilidades: [...p.habilidades!, { id: 'raza', nombre: raza.nombre, tipo: 'raza', descripcion: raza.descripcion }] }],
    escenas: [{ id: 's', nombre: 'S' }], mesa: { activa: 's' }, bestiario: [c ?? { id: 'c', nombre: 'Trasgo', ca: 12, pv: 7, habilidades: [] }],
    instancias: [{ id: 'i1', criaturaId: c?.id ?? 'c', nombre: 'Bicho', ca: 12, pvActual: 7, pvMax: 7, condiciones: [] }],
    fichas: [{ id: 'f1', escenaId: 's', actorId: p.id, x: 5, y: 5 }, { id: 'f2', escenaId: 's', actorId: 'i1', x: 6, y: 5 }],
  } as unknown as Estado;
}
const cambiar = (e: Estado, cambios: object) => aplicarAccion(e, accion({ tipo: 'editar-escena', escenaId: 's', cambios }, DM, 5));
const desv = (e: Estado, de: string, a: string) => apuntarArma(e, 's', de, a, { cuerpo: 5 })!.motivos;

describe('a pleno sol', () => {
  it('el drow de Lolth ataca con desventaja; quien le ataca, no', () => {
    const e = mesa(), yo = e.personajes[0].id, sol = cambiar(e, { sol: true });
    expect(desv(e, yo, 'i1')).toEqual([]);
    expect(desv(sol, yo, 'i1')).toEqual(['Sunlight Sensitivity: a pleno sol']);
    expect(desv(sol, 'i1', yo)).toEqual([]);
    expect(contraObjetivo(sol, 'i1', { cac: true, atacante: yo }).desv).toHaveLength(1);
    expect(desv(cambiar(sol, { sol: false }), yo, 'i1')).toEqual([]);
    expect(cambiar(sol, { sol: false }).escenas![0]).not.toHaveProperty('sol');
    // Cambiar otra cosa no lo apaga
    expect(cambiar(sol, { nombre: 'Patio' }).escenas![0].sol).toBe(true);
  });

  it('de noche o en penumbra no cuenta', () => {
    const e = cambiar(mesa(), { sol: true });
    for (const [ambiente, v] of [['dia', true], ['penumbra', false], ['oscuridad', false]] as const) { const x = cambiar(e, { vision: { ambiente } }); expect(daElSol(x, x.escenas![0]), ambiente).toBe(v); }
  });

  it('las criaturas que la tienen, todas y en las dos ediciones; las demás, no', () => {
    const texto = (c: Criatura) => (c.habilidades ?? []).some((h) => /in sunlight/i.test(h.descripcion ?? '') && /disadvantage/i.test(h.descripcion ?? ''));
    const suyas = bichos.filter(texto);
    expect(suyas.length).toBeGreaterThan(30);
    expect(suyas.filter((c) => !sensibleAlSol(mesa(c), 'i1')).map((c) => c.nombre)).toEqual([]);
    const trasgo = bichos.find((c) => /^goblin$/i.test(c.nombre));
    expect(sensibleAlSol(mesa(trasgo), 'i1')).toBeNull();
  });

  it("Knave's Eye Patch la quita", () => {
    const e = mesa(), id = e.personajes[0].id;
    const parche = { id: 'o', nombre: "Knave's Eye Patch", cantidad: 1, propietario: { tipo: 'personaje', id }, equipadoEn: { ranura: 'cabeza', indice: 0 }, requiereSintonizacion: true, sintonizado: true };
    expect(sensibleAlSol(e, id)).toBe('Sunlight Sensitivity');
    expect(sensibleAlSol({ ...e, objetos: [parche] } as unknown as Estado, id)).toBeNull();
  });

  it('a la sombra no cuenta; el drow de Lolth también la sufre si es a su objetivo a quien le da', () => {
    const yo = mesa().personajes[0].id, sol = cambiar(mesa(), { sol: true });
    const mio = { x: 5, y: 5, ancho: 1, alto: 1 }, suyo = { x: 6, y: 5, ancho: 4, alto: 4 };
    expect(desv(cambiar(sol, { sombra: [mio] }), yo, 'i1')).toHaveLength(1);
    expect(desv(cambiar(sol, { sombra: [mio, suyo] }), yo, 'i1')).toEqual([]);
    expect(percepcionAlSol(cambiar(sol, { sombra: [suyo] }), yo)).toBe('Sunlight Sensitivity: a pleno sol');
    expect(percepcionAlSol(cambiar(sol, { sombra: [mio] }), yo)).toBeNull();
    const bicho = bichos.find((c) => /While in sunlight, the [^.]*as well as on Wisdom \(Perception\)/.test(JSON.stringify(c.habilidades)))!;
    const b = cambiar(mesa(bicho), { sol: true });
    expect(desv(b, 'i1', yo)).toHaveLength(1);
    // La suya solo habla de él
    expect(desv(cambiar(b, { sombra: [suyo] }), 'i1', yo)).toEqual([]);
    expect(cambiar(cambiar(sol, { sombra: [mio] }), { sombra: null }).escenas![0]).not.toHaveProperty('sombra');
    expect(() => cambiar(sol, { sombra: [{ x: 0, y: 0, ancho: -1, alto: 1 }] })).toThrow();
  });

  it('las pruebas y salvaciones de las criaturas, según diga su texto', () => {
    const de = (re: RegExp) => bichos.find((c) => (c.habilidades ?? []).some((h) => re.test(h.descripcion ?? '')))!;
    const mira = (c: Criatura) => {
      const e = cambiar(mesa(c), { sol: true }), i = e.instancias![0];
      return [!!pruebasDelToken(e, i, 'habilidad').find((x) => x.id === 'atletismo')!.valor.desv?.length, !!prepararSalvacion(e, 'i1', 'sab', 'x')!.valor.desv?.length, !!percepcionAlSol(e, 'i1')];
    };
    expect(mira(de(/in sunlight, the [^.]*Disadvantage on ability checks and attack rolls/))).toEqual([true, false, false]);
    expect(mira(de(/in sunlight, the [^.]*Disadvantage on D20 Tests/))).toEqual([true, true, false]);
    expect(mira(de(/in sunlight, the [^.]*disadvantage on ability checks, attack rolls, and saving throws/))).toEqual([true, true, false]);
    expect(mira(de(/in sunlight, the [^.]*as well as on Wisdom \(Perception\)/))).toEqual([false, false, true]);
  });
});
