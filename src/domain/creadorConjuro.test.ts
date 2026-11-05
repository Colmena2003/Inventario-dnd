// El creador de hechizos: encender y apagar pasos no pierde dados, las plantillas se guardan y se lanzan, y lo que
// viene del compendio conserva lo que el creador no enseña.

import { describe, expect, it } from 'vitest';
import hechizos from '../data/compendio/hechizos.json';
import { estadoInicial } from '../data/semilla';
import { rasgoDeEntrada, type EntradaConjuro } from './compendio';
import {
  danos, escalera, fijarAtaque, fijarCura, fijarDuracion, fijarEfecto, fijarSalvacion, nuevoConjuro, PLANTILLAS, sumarDado, terminarConjuro, tiempoDe,
} from './creadorConjuro';
import { guardarHabilidad, validarHabilidad, type BonosConjuro } from './habilidades';
import { prepararLanzamiento } from './lanzamiento';

const bonos: BonosConjuro = { ataque: 7, cd: 15, mod: 4 };

describe('encender y apagar lo que hace', () => {
  it('un hechizo puede tener ataque y salvación a la vez, y cada daño es de su paso', () => {
    const a = fijarAtaque(nuevoConjuro(), true, bonos);
    expect(a.tiradas?.map((t) => t.tipo)).toEqual(['ataque', 'dano']);
    const b = fijarSalvacion(a, true, bonos);
    expect(b.mecanica).toBe('salvacion');
    expect(danos(b, 'ataque')).toHaveLength(1);
    expect(danos(b, 'salvacion')).toHaveLength(0);
  });
  it('al apagar la salvación su daño no se pierde: pasa al ataque', () => {
    const b = fijarSalvacion(fijarAtaque(nuevoConjuro(), true, bonos), true, bonos);
    const conDano = { ...b, tiradas: [...b.tiradas!, { tipo: 'dano' as const, formula: '2d6', fase: 'salvacion' as const }] };
    const sin = fijarSalvacion(conDano, false, bonos);
    expect(sin.salvacion).toBeUndefined();
    expect(sin.mecanica).toBe('tirada');
    expect(danos(sin, 'ataque').map((t) => t.formula)).toContain('2d6');
  });
  it('al encender el ataque, el daño de la salvación se queda en la salvación', () => {
    const s = { ...fijarSalvacion(nuevoConjuro(), true, bonos), tiradas: [{ tipo: 'dano' as const, formula: '8d6' }] };
    const b = fijarAtaque(s, true, bonos);
    expect(danos(b, 'salvacion').map((t) => t.formula)).toEqual(['8d6']);
    // Solo sube de nivel uno de los daños, si no se dice otra cosa
    expect(danos(b, 'ataque')[0].sinEscala).toBe(true);
  });
  it('el daño directo pasa al ataque si se enciende; apagar el ataque lo devuelve', () => {
    const d = { ...nuevoConjuro(), mecanica: 'tirada' as const, tiradas: [{ tipo: 'dano' as const, formula: '3d4' }] };
    expect(danos(d, 'directo')).toHaveLength(1);
    const a = fijarAtaque(d, true, bonos);
    expect(danos(a, 'ataque')).toHaveLength(1);
    expect(danos(fijarAtaque(a, false, bonos), 'directo')).toHaveLength(1);
  });
  it('curar lleva a los aliados; apagarlo quita sus dados y lo fijo', () => {
    const c = fijarCura(nuevoConjuro(), true);
    expect(c.conjuro?.objetivos?.tipo).toBe('aliado');
    const sin = fijarCura({ ...c, conjuro: { ...c.conjuro!, curaFija: { base: 10 } } }, false);
    expect(sin.tiradas).toEqual([]);
    expect(sin.conjuro?.curaFija).toBeUndefined();
  });
  it('la duración va al efecto si lo hay y vuelve al conjuro al quitarlo', () => {
    const d = { tipo: 'tiempo' as const, segundos: 600 };
    const e = fijarDuracion(fijarEfecto(nuevoConjuro(), true), d);
    expect(e.conjuro?.efecto?.duracion).toEqual(d);
    expect(fijarEfecto(e, false).conjuro?.duracion).toEqual(d);
  });
});

describe('ayudas', () => {
  it('tocar un dado suma uno o empieza con él', () => {
    expect(sumarDado('', 6)).toBe('1d6');
    expect(sumarDado('2d6', 6)).toBe('3d6');
    expect(sumarDado('2d6+3', 6)).toBe('3d6+3');
    expect(sumarDado('2d6', 8)).toBe('1d8');
  });
  it('la escalera enseña los dados por nivel del daño que sube', () => {
    const h = { ...nuevoConjuro(), mecanica: 'tirada' as const, tiradas: [{ tipo: 'dano' as const, formula: '1d10', sinEscala: true }, { tipo: 'dano' as const, formula: '8d6' }], conjuro: { nivel: 3, porNivel: '1d6' } };
    expect(escalera(h).slice(0, 3)).toEqual([{ etiqueta: 'Nv 3', formula: '8d6' }, { etiqueta: 'Nv 4', formula: '9d6' }, { etiqueta: 'Nv 5', formula: '10d6' }]);
    const truco = { ...h, conjuro: { nivel: 0, escalaTruco: true }, tiradas: [{ tipo: 'dano' as const, formula: '1d10' }] };
    expect(escalera(truco).map((x) => x.formula)).toEqual(['1d10', '2d10', '3d10', '4d10']);
  });
  it('lee el tiempo de cualquier coste', () => {
    expect(tiempoDe('Acción · Nivel 3 · concentración')).toBe('Acción');
    expect(tiempoDe('Nivel 3')).toBe('');
    expect(tiempoDe(undefined)).toBe('');
  });
});

describe('guardar', () => {
  it('escribe el coste, deduce la clase y limpia lo que no pinta nada', () => {
    const h = terminarConjuro({
      ...fijarSalvacion(nuevoConjuro(), true, bonos), nombre: ' Prueba ', coste: 'Acción adicional',
      conjuro: { nivel: 2, concentracion: true, alcance: '  ', componentes: {}, escalaTruco: true, porNivel: ' ', elige: { titulo: 'x', opciones: ['a'] } },
    });
    expect(h.nombre).toBe('Prueba');
    expect(h.coste).toBe('Acción adicional · Nivel 2 · concentración');
    expect(h.conjuro).toEqual({ nivel: 2, concentracion: true, tipo: 'control' });
  });
  it('cada plantilla se guarda, se valida y se lanza', () => {
    const e0 = estadoInicial();
    const p = { ...e0.personajes[0], clases: [{ clase: 'Mago', nivel: 9 }], caracteristicaConjuros: 'int' as const, int: 18, espaciosUsados: [], espaciosMax: undefined };
    const e = { ...e0, personajes: [p, ...e0.personajes.slice(1)] };
    for (const x of PLANTILLAS) {
      const h = terminarConjuro({ ...x.aplicar(nuevoConjuro(), bonos), id: `h-${x.id}`, nombre: x.titulo });
      expect(validarHabilidad(h), x.id).toBeNull();
      const conRasgo = guardarHabilidad(e, p.id, h);
      const guardado = conRasgo.personajes[0].habilidades!.find((y) => y.id === h.id)!;
      const objetivos = guardado.conjuro?.objetivos?.tipo === 'aliado' ? [p.id] : [];
      const r = prepararLanzamiento(conRasgo, { lanzadorId: p.id, hechizo: guardado, nivel: 1, objetivos });
      expect(r.ok, x.id).toBe(true);
    }
  });
  it('la plantilla de ataque y salvación da dos pasos con su daño cada uno', () => {
    const a = PLANTILLAS.find((x) => x.id === 'ambas')!.aplicar(nuevoConjuro(), bonos);
    expect(danos(a, 'ataque').map((t) => t.formula)).toEqual(['1d10']);
    expect(danos(a, 'salvacion').map((t) => t.formula)).toEqual(['2d6']);
  });
  it('un conjuro del compendio no pierde nada al pasar por el creador', () => {
    for (const x of hechizos as unknown as EntradaConjuro[]) {
      const h = rasgoDeEntrada(x, 'h');
      const t = terminarConjuro(h);
      expect(validarHabilidad(t), x.nombre).toBeNull();
      expect(t.conjuro?.tipo, x.nombre).toBeTruthy();
      expect(t.tiradas, x.nombre).toEqual(h.tiradas);
      expect(t.conjuro?.efecto?.modificadores, x.nombre).toEqual(x.conjuro.efecto?.modificadores);
    }
  });
});
