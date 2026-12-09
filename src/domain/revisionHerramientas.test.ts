// Fallos encontrados en la revisión del 2026-12-05 (herramientas de campaña)
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type Quien } from './acciones';
import { sincronizarBiblioteca } from './biblioteca';
import { criaturaVacia } from './bestiario';
import { repararContenedores } from './contenedores';
import { migrar } from './objetos';
import type { Estado } from './tipos';
import { tocaVisibilidad } from './visibilidad';

const e0: Estado = sincronizarBiblioteca(repararContenedores(migrar(estadoInicial())));
const [blanca, ceni] = e0.personajes;
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const jug = (pj = blanca): Quien => ({ rol: { tipo: 'jugador', personajeId: pj.id }, actor: pj.nombre });
const hacer = (e: Estado, c: Parameters<typeof accion>[0], q: Quien = dm) => aplicarAccion(e, accion(c, q));
const deBlanca = e0.objetos.find((o) => o.propietario.tipo === 'personaje' && o.propietario.id === blanca.id && !o.contenedor && !o.dentroDe && !o.equipadoEn)!;

describe('herramientas de campaña: lo que no se debe ver ni tocar', () => {
  it('pedir un objeto sin identificar guarda su aspecto, no lo que es', () => {
    const e = hacer(e0, { tipo: 'visibilidad-objeto', objetoId: deBlanca.id, acceso: 'limitado', loVen: null, aspecto: { nombre: 'Frasco turbio' } });
    const r = hacer(e, { tipo: 'pedir-objeto', peticion: { id: 'p1', objetoId: deBlanca.id, destino: { propietario: { tipo: 'personaje', id: ceni.id } }, cantidad: 1, solicitante: ceni.id, autor: 'Ceni' } }, jug(ceni));
    expect(r.peticiones![0]).toMatchObject({ objetoNombre: 'Frasco turbio', icono: 'bag', rareza: 'común' });
  });

  it('un jugador no borra ni cuenta encuentros de una criatura del bestiario del Máster', () => {
    const e = hacer(e0, { tipo: 'crear-criatura', datos: { ...criaturaVacia(), nombre: 'Liche secreto', libro: 'dm', acceso: 'ninguno', notasDm: 'jefe final' } });
    const c = e.bestiario!.find((x) => x.nombre === 'Liche secreto')!;
    expect(() => hacer(e, { tipo: 'eliminar-criatura', criaturaId: c.id }, jug())).toThrow(/solo la cambia el DM/);
    expect(() => hacer(e, { tipo: 'encuentro', criaturaId: c.id, abatida: true }, jug())).toThrow(/solo la cambia el DM/);
    expect(hacer(e, { tipo: 'eliminar-criatura', criaturaId: c.id }).bestiario!.some((x) => x.id === c.id)).toBe(false);
  });

  it('el mismo aspecto con los campos en otro orden no cuenta como cambiar la visibilidad', () => {
    expect(tocaVisibilidad({ acceso: 'limitado', aspecto: { nombre: 'Frasco', icono: 'potion' } }, { acceso: 'limitado', aspecto: { icono: 'potion', nombre: 'Frasco' } })).toBe(false);
  });
});
