// Resistencias que se eligen en la ficha y se cambian (A2.12), con los JSON reales.
import { describe, expect, it } from 'vitest';
import clasesJson from '../data/compendio/clases.json';
import dotes from '../data/compendio/dotes.json';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion } from './acciones';
import { rasgoDeEntrada, type EntradaClase, type EntradaDote } from './compendio';
import { hoja } from './hoja';
import { elegirResistencia, resistenciaActiva } from './resistenciaVariable';
import { claseDelCompendio, conSubclase, conSubclasesAlDia } from './subclases';
import type { Estado, Personaje } from './tipos';

const clases = clasesJson as unknown as EntradaClase[];
let n = 0;
const ids = () => `r${n++}`;
const sub = (clase: string, ed: '2014' | '2024', corto: string) => claseDelCompendio(clases, clase, ed)!.subclases!.find((s) => s.corto === corto)!;
const e0 = estadoInicial();
const conPj = (p: Personaje): Estado => ({ ...e0, personajes: e0.personajes.map((x) => (x.id === p.id ? p : x)) });
const resistencias = (e: Estado, p: Personaje) => hoja(e, p).resistencias.map((r) => r.texto);

function brujo(ed: '2014' | '2024'): Personaje {
  const p0: Personaje = { ...e0.personajes[0], clases: [{ clase: 'Brujo', nivel: 10 }], habilidades: [], resistencias: [] };
  return conSubclase(p0, 0, sub('Brujo', ed, 'Fiend'), ids);
}
const resiliencia = (p: Personaje) => p.habilidades!.find((h) => h.nombre === 'Fiendish Resilience')!;

describe('resistencia que se elige y se cambia', () => {
  it('Fiendish Resilience (2014): llega a la ficha sin ninguna elegida y la hoja aplica la que se elija', () => {
    const p = brujo('2014');
    const h = resiliencia(p);
    expect(h.resistenciaVariable).toMatchObject({ cambia: 'descanso' });
    expect(h.resistenciaVariable!.de).toContain('fuerza');
    expect(resistenciaActiva(h)).toBeUndefined();
    expect(resistencias(conPj(p), p)).not.toContain('fuego');
    const con = { ...p, habilidades: p.habilidades!.map((x) => (x.id === h.id ? elegirResistencia(h, 'fuego') : x)) };
    expect(resistencias(conPj(con), con)).toContain('fuego');
  });

  it('en 2024 no deja elegir fuerza', () => {
    const h = resiliencia(brujo('2024'));
    expect(h.resistenciaVariable!.de).not.toContain('fuerza');
    expect(() => elegirResistencia(h, 'fuerza')).toThrow(/no es uno de los tipos/);
  });

  it('el jugador la cambia con la acción de guardar el rasgo, y «Ninguna» la quita', () => {
    const p = brujo('2024');
    const h = resiliencia(p);
    const quien = { rol: { tipo: 'jugador' as const, personajeId: p.id }, actor: p.nombre };
    const e1 = aplicarAccion(conPj(p), accion({ tipo: 'guardar-habilidad', personajeId: p.id, habilidad: elegirResistencia(h, 'trueno') }, quien));
    const p1 = e1.personajes.find((x) => x.id === p.id)!;
    expect(resistencias(e1, p1)).toContain('trueno');
    const e2 = aplicarAccion(e1, accion({ tipo: 'guardar-habilidad', personajeId: p.id, habilidad: elegirResistencia(resiliencia(p1), undefined) }, quien));
    const p2 = e2.personajes.find((x) => x.id === p.id)!;
    expect(resistencias(e2, p2)).not.toContain('trueno');
    // Un tipo que no vale no se guarda ni a mano
    expect(() => aplicarAccion(e1, accion({ tipo: 'guardar-habilidad', personajeId: p.id, habilidad: { ...resiliencia(p1), resistenciaElegida: 'fuerza' } }, quien))).toThrow(/no es uno de los tipos/);
  });

  it('una ficha de antes recibe el selector al ponerse al día', () => {
    const p = brujo('2014');
    const vieja = { ...p, habilidades: p.habilidades!.map((x) => (x.nombre === 'Fiendish Resilience' ? { ...x, resistenciaVariable: undefined } : x)) };
    const r = conSubclasesAlDia(clases, '2014', vieja, ids);
    expect(resiliencia(r).resistenciaVariable).toBeTruthy();
  });

  it('las demás de la categoría y la dote Planar Wanderer', () => {
    expect(sub('Monje', '2024', 'Elements').rasgos.find((r) => r.nombre === 'Elemental Epitome')!.resistenciaVariable).toMatchObject({ cambia: 'turno' });
    const pw = (dotes as unknown as EntradaDote[]).find((x) => x.id === 'dote:planar-wanderer-sato')!;
    const rasgo = rasgoDeEntrada(pw, 'h');
    expect(rasgo.resistenciaVariable).toEqual({ de: ['ácido', 'frío', 'fuego'], cambia: 'descanso-largo' });
    expect(resistenciaActiva(elegirResistencia(rasgo, 'frío'))).toBe('frío');
  });

  it("Transmuter's Stone: resistencias y beneficios de su edición; en 2024, además, salvaciones de CON", () => {
    const mago = (ed: '2014' | '2024', corto: string, nivel: number) => {
      const p0: Personaje = { ...e0.personajes[0], clases: [{ clase: 'Mago', nivel }], habilidades: [], resistencias: [], competencias: {} };
      return conSubclase(p0, 0, sub('Mago', ed, corto), ids);
    };
    const piedra = (p: Personaje) => p.habilidades!.find((h) => h.nombre === "Transmuter's Stone")!;
    const con = (p: Personaje, eleccion: string | undefined) => ({ ...p, habilidades: p.habilidades!.map((x) => (x.nombre === "Transmuter's Stone" ? elegirResistencia(x, eleccion) : x)) });
    const salvCon = (p: Personaje) => hoja(conPj(p), p).salvaciones.con.competente;

    // 2024 (nivel 3): veneno entre las resistencias; sin nada elegido, nada cambia
    const p = mago('2024', 'Transmuter', 3);
    const v = piedra(p).resistenciaVariable!;
    expect(v).toMatchObject({ cambia: 'conjuro-transmutacion' });
    expect(v.de).toContain('veneno');
    expect(v.nota).toMatch(/quien lleve la piedra/);
    expect(salvCon(p)).toBe(false);
    const rapido = con(p, 'velocidad +10 pies');
    expect(hoja(conPj(rapido), rapido).velocidad.caminar.total).toBe(hoja(conPj(p), p).velocidad.caminar.total + 10);
    expect(salvCon(rapido)).toBe(true);
    const veneno = con(p, 'veneno');
    expect(resistencias(conPj(veneno), veneno)).toContain('veneno');
    expect(salvCon(veneno)).toBe(true);
    expect(() => elegirResistencia(piedra(p), 'salvaciones de CON')).toThrow(/no es uno de los beneficios/);

    // 2014 (nivel 6): las salvaciones de CON son uno de los beneficios, no van siempre; sin veneno
    const q = mago('2014', 'Transmutation', 6);
    expect(piedra(q).resistenciaVariable!.de).not.toContain('veneno');
    expect(salvCon(con(q, 'fuego'))).toBe(false);
    expect(salvCon(con(q, 'salvaciones de CON'))).toBe(true);
    const ojos = con(q, 'visión en la oscuridad 60 pies');
    expect(hoja(conPj(ojos), ojos).sentidos.find((x) => x.nombre === 'Visión en la oscuridad')?.pies).toBe(60);
  });
});
