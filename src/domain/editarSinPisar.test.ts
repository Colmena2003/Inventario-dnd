// Los editores de un rasgo (habilidades.ts) y de lo que se sabe de un conocido (accionesConocidos.ts) guardan solo lo
// que se tocó: lo que otro cambie mientras está abierto (un descanso, un uso, otro campo) no se pierde.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from './acciones';
import { camposConocidoCambiados } from './accionesConocidos';
import { camposHabilidadCambiados } from './habilidades';
import { migrar } from './objetos';
import type { Estado, HabilidadPj } from './tipos';

const e0: Estado = migrar(estadoInicial());
const [pj1, pj2] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const uno: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'Uno' };
const dos: Quien = { rol: { tipo: 'jugador', personajeId: pj2.id }, actor: 'Dos' };
let reloj = 1000;
const hacer = (e: Estado, c: CuerpoAccion, q = dm) => aplicarAccion(e, accion(c, q, reloj++));
const rasgo = (e: Estado) => e.personajes.find((p) => p.id === pj1.id)!.habilidades!.find((h) => h.id === 'h-furia');

describe('Editor de rasgo: guarda solo lo tocado', () => {
  const furia: HabilidadPj = { id: 'h-furia', nombre: 'Rage', tipo: 'clase', mecanica: 'texto', usosMax: 3, usos: 3, recarga: 'descanso largo' };
  const e1 = hacer(e0, { tipo: 'guardar-habilidad', personajeId: pj1.id, habilidad: furia }, uno);

  it('los usos recuperados mientras estaba abierto no vuelven atrás', () => {
    // Abre el editor con 1 uso de 3…
    let e = hacer(hacer(e1, { tipo: 'usar-habilidad', personajeId: pj1.id, habilidadId: 'h-furia', delta: -1 }, uno), { tipo: 'usar-habilidad', personajeId: pj1.id, habilidadId: 'h-furia', delta: -1 }, uno);
    const abierto = rasgo(e)!;
    expect(abierto.usos).toBe(1);
    // …el Máster le devuelve los usos (como un descanso) y luego guarda solo un cambio de nombre
    e = hacer(e, { tipo: 'usar-habilidad', personajeId: pj1.id, habilidadId: 'h-furia', delta: 1 }, uno);
    e = hacer(e, { tipo: 'usar-habilidad', personajeId: pj1.id, habilidadId: 'h-furia', delta: 1 }, uno);
    const editado = { ...abierto, nombre: 'Furia' };
    const campos = camposHabilidadCambiados(abierto, editado);
    expect(campos).toEqual(['nombre']);
    e = hacer(e, { tipo: 'guardar-habilidad', personajeId: pj1.id, habilidad: editado, campos }, uno);
    expect(rasgo(e)).toMatchObject({ nombre: 'Furia', usos: 3 });
    // Sin `campos` (acciones de antes) sigue sustituyéndolo entero
    expect(rasgo(hacer(e, { tipo: 'guardar-habilidad', personajeId: pj1.id, habilidad: editado }, uno))!.usos).toBe(1);
  });

  it('si otro lo quitó mientras estaba abierto, no reaparece', () => {
    const abierto = rasgo(e1)!;
    const e = hacer(e1, { tipo: 'borrar-habilidad', personajeId: pj1.id, habilidadId: 'h-furia' }, dm);
    expect(() => hacer(e, { tipo: 'guardar-habilidad', personajeId: pj1.id, habilidad: { ...abierto, nombre: 'Furia' }, campos: ['nombre'] }, uno)).toThrow(/ya no está/);
  });

  it('quitar un campo en el editor lo quita al guardar', () => {
    const abierto = rasgo(e1)!;
    const sinUsos: HabilidadPj = { ...abierto, usosMax: undefined };
    const e = hacer(e1, { tipo: 'guardar-habilidad', personajeId: pj1.id, habilidad: sinUsos, campos: camposHabilidadCambiados(abierto, sinUsos) }, uno);
    expect(rasgo(e)!.usosMax).toBeUndefined();
    expect(rasgo(e)!.usos).toBeUndefined();
  });
});

describe('Editor de conocido: guarda solo lo tocado', () => {
  const e1 = hacer(e0, { tipo: 'crear-conocido', conocidoId: 'k1', datos: { nombre: 'Osric', cargo: 'Posadero', region: 'Costa' } }, uno);
  const por = (e: Estado) => e.conocidos!.find((c) => c.id === 'k1')!;

  it('dos que editan a la vez campos distintos no se pisan', () => {
    const abierto = { nombre: 'Osric', cargo: 'Posadero', region: 'Costa' };
    // Uno cambia el cargo; mientras, Dos (con el editor abierto desde antes) cambia la región
    let e = hacer(e1, { tipo: 'editar-conocido', conocidoId: 'k1', datos: { ...abierto, cargo: 'Espía' }, campos: camposConocidoCambiados(abierto, { ...abierto, cargo: 'Espía' }) }, uno);
    const deDos = { ...abierto, region: 'Montañas' };
    e = hacer(e, { tipo: 'editar-conocido', conocidoId: 'k1', datos: deDos, campos: camposConocidoCambiados(abierto, deDos) }, dos);
    expect(por(e)).toMatchObject({ nombre: 'Osric', cargo: 'Espía', region: 'Montañas' });
    // Vaciar un campo lo quita
    e = hacer(e, { tipo: 'editar-conocido', conocidoId: 'k1', datos: { ...abierto, region: undefined }, campos: ['region'] }, dos);
    expect(por(e).region).toBeUndefined();
    expect(por(e).cargo).toBe('Espía');
  });
});
