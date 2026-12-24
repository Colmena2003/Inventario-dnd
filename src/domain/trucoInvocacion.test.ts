// «Choose one of your known Warlock cantrips that deals damage. […] Repeatable. […] Each time you do so, choose a different
// eligible cantrip» (Agonizing Blast, 2024). Repelling Blast pide «that requires an attack roll» y Eldritch Spear, «a range of 10+ feet».

import { describe, expect, it } from 'vitest';
import { cargarCompendio } from '../data/compendio';
import { estadoInicial } from '../data/semilla';
import { rasgoDeEntrada } from './compendio';
import { claveDe } from './cambiosNivel';
import { aplicarNivel, catalogoDe, faltaEnNivel, gananciaDeNivel, motivoOpcion, type DecisionesNivel } from './progresion';
import { idsPrueba as ids, subirHasta } from './subirPrueba';
import { trucosDeInvocacion } from './trucoInvocacion';
import type { Personaje } from './tipos';

const cat = catalogoDe(await cargarCompendio(), '2024'), cat14 = catalogoDe(await cargarCompendio(), '2014');
const clase = cat.clases.find((c) => c.id === 'clase:warlock-2024')!;
const con = (nombre: string, origen?: string) => ({ ...rasgoDeEntrada(cat.conjuros.find((x) => x.nombre === nombre)!, ids()), ...(origen ? { origen } : {}) });
const opcion = (nombre: string) => cat.opciones.find((o) => o.nombre === nombre)!;
/** Un brujo de nivel 4 que sube a 5 y elige dos invocaciones, con esos trucos y nada más de brujo. */
function brujo(trucos: string[]) {
  const base = { ...estadoInicial().personajes[0], edicion: '2024', clases: [], habilidades: [], niveles: [], efectos: [], car: 16, pvMax: 1, pvActual: 1 } as unknown as Personaje;
  const { p } = subirHasta({ ...cat, conjuros: cat.conjuros.filter((x) => x.clases.includes('Brujo') && !x.tiradas) }, base, clase, 'subclase:warlock-fiend-2024', 4);
  const q = { ...p, habilidades: [...p.habilidades!.filter((h) => h.conjuro?.nivel !== 0), ...trucos.map((x) => con(x))] };
  const g = gananciaDeNivel(clase, 5, q), inv = g.elecciones.find((x) => x.eleccion.tipo.includes('EI'))!.eleccion;
  const conjuros = cat.conjuros.filter((x) => x.clases.includes('Brujo') && x.conjuro.nivel === 3).slice(0, g.conjuros!.conjuros).map((x) => x.id);
  return { p: q, g, inv, d: (...o: { nombre: string; opcion?: string }[]): DecisionesNivel => ({ conjuros, elecciones: { [inv.nombre]: o } }) };
}

describe('el truco de las invocaciones de 2024', () => {
  it('cada una ofrece los que valen, de los que sabe', () => {
    const { p } = brujo(['Eldritch Blast', 'Chill Touch', 'Mind Sliver', 'Mage Hand']);
    expect(trucosDeInvocacion(cat, opcion('Agonizing Blast'), p).sort()).toEqual(['Chill Touch', 'Eldritch Blast', 'Mind Sliver']);
    expect(trucosDeInvocacion(cat, opcion('Repelling Blast'), p).sort()).toEqual(['Chill Touch', 'Eldritch Blast']);
    expect(trucosDeInvocacion(cat, opcion('Eldritch Spear'), p).sort()).toEqual(['Eldritch Blast', 'Mind Sliver']);
    // El de un trasfondo o una raza no es de brujo; el del patrón, sí
    const otro = { ...p, habilidades: [con('Chill Touch', 'dote:magic-initiate-2024'), con('Sacred Flame', 'subclase:warlock-celestial-2024')] };
    expect(trucosDeInvocacion(cat, opcion('Agonizing Blast'), otro)).toEqual(['Sacred Flame']);
  });

  it('sin elegirlo no se sube; elegido, queda en la ficha', () => {
    const { p, g, inv, d } = brujo(['Eldritch Blast', 'Mind Sliver']);
    const otra = { nombre: inv.opciones!.find((o) => !o.nombre.includes('Blast') && !faltaEnNivel(cat, g, d({ nombre: 'Agonizing Blast', opcion: 'Mind Sliver' }, { nombre: o.nombre }), p).length)!.nombre };
    expect(faltaEnNivel(cat, g, d({ nombre: 'Agonizing Blast' }, otra), p)).toEqual(['Agonizing Blast: Elige el truco al que se aplica']);
    const q = aplicarNivel(p, cat, clase, 5, d({ nombre: 'Agonizing Blast', opcion: 'Mind Sliver' }, otra), ids);
    expect(q.habilidades!.find((h) => h.nombre === 'Agonizing Blast')!.opcionElegida).toBe('Mind Sliver');
    // La segunda vez, con otro
    expect(trucosDeInvocacion(cat, opcion('Agonizing Blast'), q)).toEqual(['Eldritch Blast']);
    // Un nivel de antes, sin truco apuntado, se rehace como estaba
    expect(faltaEnNivel(cat, g, { ...d({ nombre: 'Agonizing Blast' }, otra), deAntes: true }, p)).toEqual([]);
  });

  it('la que ya tenía sin truco cuenta como la de Eldritch Blast, y al soltarla vuelve a estar libre', () => {
    const { p } = brujo(['Eldritch Blast']);
    const vieja = { ...rasgoDeEntrada({ ...opcion('Agonizing Blast'), eligeOpcion: undefined }, 'v') }, q = { ...p, habilidades: [...p.habilidades, vieja] };
    expect(motivoOpcion(cat, opcion('Agonizing Blast') as never, 5, q)).toBe('Ya la llevan todos los trucos que valen');
    expect(trucosDeInvocacion(cat, opcion('Agonizing Blast'), q, { cambios: { invocacion: { fuera: claveDe(vieja), opcion: { nombre: 'Agonizing Blast' } } } })).toEqual(['Eldritch Blast']);
  });

  it('sin un truco que valga no se puede coger, salvo que se aprenda en el mismo nivel; en 2014 no se elige', () => {
    const { p } = brujo(['Mage Hand']), blast = cat.conjuros.find((x) => x.nombre === 'Eldritch Blast')!;
    expect(motivoOpcion(cat, opcion('Agonizing Blast') as never, 5, p)).toBe('Pide un truco de brujo que haga daño');
    expect(motivoOpcion(cat, opcion('Agonizing Blast') as never, 5, p, { conjuros: [blast.id] })).toBeNull();
    expect(trucosDeInvocacion(cat14, cat14.opciones.find((o) => o.nombre === 'Agonizing Blast')!, p)).toEqual([]);
  });
});
