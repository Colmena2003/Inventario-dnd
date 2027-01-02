// Lo que el artífice de 2024 hace con los objetos que crea (Magic Item Tinker, Soul of Artifice), el Mystic Focus del monje de
// las artes místicas y la Mote of Potential del bardo de la Creación, con los rasgos reales del compendio de cada edición.

import { describe, expect, it } from 'vitest';
import { atajosPara, gastarAtajo } from './atajosTirada';
import { crearTirada } from './dados';
import { aplicarMejora, mejorasAtaque } from './mejorasAtaque';
import { heroe } from './heroePrueba';
import { leerMota } from './mota';
import { aplicarRasgo, prepararRasgo, recetaDe, type EleccionRasgo } from './rasgosAuto';
import { norm } from './texto';
import type { Estado, Objeto } from './tipos';

const yo = (e: Estado) => e.personajes[0];
const rasgo = (e: Estado, n: string) => yo(e).habilidades!.find((h) => norm(h.nombre) === n)!;
const opciones = (e: Estado, n: string) => recetaDe(e, yo(e), rasgo(e, n))!.opciones!;
const usar = (e: Estado, n: string, opcion: string, mas: Partial<EleccionRasgo> = {}) => {
  const r = prepararRasgo(e, { personajeId: yo(e).id, habilidadId: rasgo(e, n).id, objetivoId: yo(e).id, opcion, ...mas } as EleccionRasgo);
  return r.ok ? { e: aplicarRasgo(e, r.plan), plan: r.plan } : { motivo: r.motivo };
};
const vale = (r: ReturnType<typeof usar>) => { if (!r.e) throw new Error(r.motivo); return r as { e: Estado; plan: NonNullable<typeof r.plan> }; };

const conObjetos = (e: Estado, ...l: (Partial<Objeto> & { id: string })[]): Estado => ({
  ...e, objetos: l.map((o, i) => ({ nombre: o.id, tipo: 'otro', rareza: 'infrecuente', cantidad: 1, propietario: { tipo: 'personaje', id: yo(e).id }, infusion: { nombre: 'Plano', de: yo(e).id, fecha: i, creado: true, antes: { campos: {} } }, ...o }) as unknown as Objeto),
});

describe('Magic Item Tinker (artífice 2024, nivel 6)', () => {
  const n = 'magic item tinker';
  const e = conObjetos(heroe('clase:artificer-2024', 6), { id: 'varita', cargas: 2, cargasMax: 7 }, { id: 'llena', cargas: 7, cargasMax: 7 }, { id: 'piedra', rareza: 'común' });

  it('carga con un espacio lo que vale su nivel, sin pasarse, y no gasta ningún uso', () => {
    const { e: r, plan } = vale(usar(e, n, 'cargar-varita', { espacio: { nivel: 2 } }));
    expect(r.objetos.find((o) => o.id === 'varita')!.cargas).toBe(4);
    expect(yo(r).espaciosUsados?.[1]).toBe(1);
    expect(plan.tarjeta.gasto).toContain('varita recupera 2 cargas');
    expect(recetaDe(e, yo(e), rasgo(e, n))!.usos).toBe(null);
    expect(plan.texto).toBe('Magic Item Tinker: varita recupera 2 cargas');
    expect(vale(usar(r, n, 'cargar-varita', { espacio: { nivel: 1 } })).e.objetos[0].cargas).toBe(5);
    expect(usar(e, n, 'cargar-llena').motivo).toBe('Tiene todas sus cargas');
  });

  it('vacía uno: desaparece y da un espacio de 1 (común) o de 2, una vez por descanso largo', () => {
    const r = vale(usar(e, n, 'vaciar-piedra')).e;
    expect(r.objetos.map((o) => o.id)).toEqual(['varita', 'llena']);
    expect(yo(r).espaciosCreados).toEqual([1]);
    expect(usar(r, n, 'vaciar-varita').motivo).toContain('descanso largo');
    // Cambiar otro lleva su propia cuenta
    const c = vale(usar(r, n, 'cambiar-varita'));
    expect(c.e.objetos.map((o) => o.id)).toEqual(['llena']);
    expect(c.plan.tarjeta.pendiente).toContain('desde su plano');
    expect(yo(vale(usar(e, n, 'vaciar-varita')).e).espaciosCreados).toEqual([0, 1]);
  });

  it('sin objetos creados, o si los lleva otro, dice por qué no', () => {
    expect(opciones(conObjetos(e), n).every((o) => o.bloqueo)).toBe(true);
    const ajeno = conObjetos(e, { id: 'varita', cargas: 0, cargasMax: 7, propietario: { tipo: 'personaje', id: e.personajes[1].id } });
    expect(opciones(ajeno, n).every((o) => o.bloqueo)).toBe(true);
  });
});

describe('Soul of Artifice', () => {
  const n = 'soul of artifice';
  it('2024: 20 PV por cada objeto infrecuente o raro, que desaparece', () => {
    const e = conObjetos(heroe('clase:artificer-2024', 20, undefined, { pvActual: 0 }), { id: 'a' }, { id: 'b', rareza: 'raro' }, { id: 'c', rareza: 'común' });
    expect(opciones(e, n).map((o) => o.id)).toEqual(['deshacer-a', 'deshacer-b', 'deshacer-2']);
    const r = vale(usar(e, n, 'deshacer-2')).e;
    expect(yo(r).pvActual).toBe(40);
    expect(r.objetos.map((o) => o.id)).toEqual(['c']);
  });
  it('2014: acaba la infusión que elija y el objeto vuelve a ser el de antes', () => {
    const base = heroe('clase:artificer', 20, undefined, { pvActual: 0 });
    const e = conObjetos(base, { id: 'espada', nombre: 'Espada (Enhanced Weapon)', bonoMagico: 2, infusion: { nombre: 'Enhanced Weapon', de: yo(base).id, fecha: 1, antes: { campos: { nombre: 'Espada' }, quitar: ['bonoMagico'] } } as Objeto['infusion'] });
    const r = vale(usar(e, n, 'acabar-espada')).e;
    expect(yo(r).pvActual).toBe(1);
    expect(r.objetos[0]).toMatchObject({ nombre: 'Espada' });
    expect(r.objetos[0].infusion).toBeUndefined();
  });
});

describe('Mystic Focus (monje 2024, artes místicas, nivel 6)', () => {
  const n = "monk's focus", con = (nivel: number, usos: number, espaciosUsados?: number[]): Estado => {
    const e = heroe('clase:monk-2024', nivel, 'subclase:monk-mystic-arts-2024-au', { espaciosUsados });
    return { ...e, personajes: [{ ...yo(e), habilidades: yo(e).habilidades!.map((h) => (norm(h.nombre) === n ? { ...h, usosMax: nivel, usos } : h)) }, ...e.personajes.slice(1)] };
  };
  it('un espacio devuelve los puntos gastados, sin pasar del máximo', () => {
    expect(rasgo(vale(usar(con(7, 3), n, 'convertir', { espacio: { nivel: 2 } })).e, n).usos).toBe(5);
    expect(rasgo(vale(usar(con(7, 6), n, 'convertir', { espacio: { nivel: 2 } })).e, n).usos).toBe(7);
    expect(usar(con(7, 7), n, 'convertir', { espacio: { nivel: 1 } }).motivo).toBe('No ha gastado puntos de foco');
  });
  it('los puntos devuelven un espacio gastado: 2 por uno de nivel 1 y 3 por uno de 2 desde el 7', () => {
    const r = vale(usar(con(7, 5, [1, 1]), n, 'crear-2')).e;
    expect(rasgo(r, n).usos).toBe(2);
    expect(yo(r).espaciosUsados).toEqual([1, 0]);
    expect(usar(con(7, 5), n, 'crear-1').motivo).toContain('No ha gastado');
    expect(opciones(con(6, 5), n).map((o) => o.id)).not.toContain('crear-2');
  });
  it('quien no es de esa subclase no lo tiene', () => {
    expect(opciones(heroe('clase:monk-2024', 7), n).map((o) => o.id)).not.toContain('convertir');
  });
});

it('Disciplined Survivor (monje 2024, 14): la salvación fallada se repite con 1 punto de Monk\'s Focus', () => {
  const e = heroe('clase:monk-2024', 14), id = yo(e).id;
  const t = crearTirada({ quien: id, nombre: 'x', estilo: 'oro' as never, seleccion: { d20: 1 }, modificador: 0, motivo: 'Salvación de CON' }, () => 2);
  const a = atajosPara(e, id, { t, de: id, salvacion: { cd: 15 } }).find((x) => x.id === 'diamante')!;
  expect(rasgo(gastarAtajo(e, a.uso), "monk's focus").usos).toBe(13);
});

describe('Mote of Potential (bardo de la Creación, 2014)', () => {
  const bardo = heroe('clase:bard', 5, 'subclase:bard-creation-tce', { car: 18 }), otro = bardo.personajes[1].id;
  const dado = (() => { const r = prepararRasgo(bardo, { personajeId: yo(bardo).id, habilidadId: rasgo(bardo, 'bardic inspiration').id, objetivoId: otro } as EleccionRasgo); if (!r.ok) throw new Error(r.motivo); return aplicarRasgo(bardo, r.plan); })();
  const e: Estado = { ...dado, personajes: dado.personajes.map((p) => (p.id === otro ? { ...p, pvActual: 20, pvTemporales: 0 } : p)) };
  const ef = e.personajes[1].efectos!.find((x) => leerMota(x))!;
  const tirada = (motivo: string) => crearTirada({ quien: otro, nombre: 'x', estilo: 'oro' as never, seleccion: { d20: 1 }, modificador: 0, motivo }, () => 5);
  const atajo = (motivo: string, mas = {}) => atajosPara(e, otro, { t: tirada(motivo), de: otro, ...mas }).find((x) => x.id === 'inspiracion')!;

  it('la inspiración que da la lleva, con la CD y el Carisma del bardo; la de otro bardo, no', () => {
    expect(leerMota(ef)).toEqual({ cd: 15, car: 4 });
    const b = heroe('clase:bard', 5), r = prepararRasgo(b, { personajeId: yo(b).id, habilidadId: rasgo(b, 'bardic inspiration').id, objetivoId: otro } as EleccionRasgo);
    expect(r.ok && leerMota(r.plan.efecto!)).toBe(null);
  });
  it('prueba: dos dados y cuenta el mejor', () => {
    const a = atajo('Sigilo');
    expect(a.seleccion).toEqual({ d8: 2 });
    expect(a.ajuste(9, [3, 6])).toMatchObject({ tipo: 'sumar', n: 6 });
  });
  it('salvación: el dado más el Carisma en PV temporales', () => {
    const a = atajo('Salvación de CON', { salvacion: { cd: 15 } });
    expect(a.seleccion).toEqual({ d8: 1 });
    const r = gastarAtajo(e, { ...a.uso, ...a.tras!(6) }).personajes[1];
    expect(r.pvTemporales).toBe(10);
    expect(r.efectos?.some((x) => x.id === ef.id)).toBe(false);
  });
  it('ataque: la mota estalla con la CD y el daño en la nota, también al sumarlo desde la ventana del ataque', () => {
    expect(atajo('Espada · ataque').ajuste(5)).toMatchObject({ n: 5, dados: expect.stringContaining('CD 15) o reciben 5 de trueno') });
    const t = tirada('Espada · ataque');
    const conTirada: Estado = { ...e, registro: [{ id: 'r1', fecha: 1, tipo: 'tirada', quien: otro, tirada: t } as never] };
    const m = mejorasAtaque(conTirada, otro).find((x) => x.id === 'inspiracion')!;
    expect(m.texto).toContain('la mota estalla');
    const r = aplicarMejora(conTirada, 'r1', otro, 'inspiracion', crearTirada({ quien: otro, nombre: 'x', estilo: 'oro' as never, seleccion: { d8: 1 }, modificador: 0, motivo: 'x' }, () => 7));
    expect(r.registro![0]).toMatchObject({ nota: expect.stringContaining('7 de trueno') });
  });
});
