// Fallos encontrados en la revisión del 2026-12-05 (inventario)
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { puedeVerContenido } from './contenedores';
import { leerCopia } from './copia';
import { crearObjeto, editarObjeto } from './objetos';
import { alternarSintonia, contenidoDe, moverObjeto, sintonizadosDe } from './reglas';
import type { Estado, Objeto } from './tipos';

const base = estadoInicial();
const pj = base.personajes[0]; const otro = base.personajes[1];
const suyo = { tipo: 'personaje' as const, id: pj.id };
const deOtro = { tipo: 'personaje' as const, id: otro.id };
const nuevo = (e: Estado, d: Partial<Objeto>) => {
  const r = crearObjeto(e, { id: '', nombre: 'Cosa', icono: 'gem', categoria: 'Varios', rareza: 'común', cantidad: 1, pesoKg: 0.1, valorPo: 1, propietario: suyo, equipadoEn: null, ...d } as Objeto, 'T');
  return { e: r, o: r.objetos[r.objetos.length - 1] };
};
const vacio = { ...base, objetos: [] as Objeto[] };

describe('inventario: nada se cuela, se duplica ni se rompe', () => {
  it('en una bolsa llena, lo que se suelta en una casilla ocupada se junta con su pila igual', () => {
    const b = nuevo(vacio, { nombre: 'Bolsa', contenedor: { capacidad: 2 } });
    const f = nuevo(b.e, { nombre: 'Flecha', cantidad: 10, dentroDe: b.o.id });
    const d = nuevo(f.e, { nombre: 'Daga', dentroDe: b.o.id });
    const fuera = nuevo(d.e, { nombre: 'Flecha', cantidad: 5 });
    let e = moverObjeto(fuera.e, d.o.id, { propietario: suyo, dentroDe: b.o.id, posicion: 1 }, 'T');
    e = moverObjeto(e, f.o.id, { propietario: suyo, dentroDe: b.o.id, posicion: 0 }, 'T');
    const r = moverObjeto(e, fuera.o.id, { propietario: suyo, dentroDe: b.o.id, posicion: 1 }, 'T');
    const dentro = contenidoDe(r, b.o.id);
    expect(dentro.length).toBe(2);
    expect(dentro.find((o) => o.nombre === 'Flecha')?.cantidad).toBe(15);
  });

  it('un trozo separado de una pila sintonizada no está sintonizado', () => {
    const x = nuevo(vacio, { nombre: 'Anillo', cantidad: 2, requiereSintonizacion: true });
    const s = alternarSintonia(x.e, x.o.id); if (!s.ok) throw new Error(s.motivo);
    let e = s.estado;
    for (const n of ['A', 'B']) { const y = nuevo(e, { nombre: n, requiereSintonizacion: true }); const t = alternarSintonia(y.e, y.o.id); if (!t.ok) throw new Error(t.motivo); e = t.estado; }
    e = moverObjeto(e, x.o.id, { propietario: suyo, posicion: 7 }, 'T', 1);
    expect(sintonizadosDe(e, pj.id).length).toBe(3);
  });

  it('dar una bolsa privada desde el editor deja de ser privada, como al moverla', () => {
    const b = nuevo(vacio, { nombre: 'Bolsa', contenedor: {}, privadaPara: pj.id });
    const c = nuevo(b.e, { nombre: 'Carta', dentroDe: b.o.id });
    const bolsa = c.e.objetos.find((o) => o.id === b.o.id)!;
    const r = editarObjeto(c.e, { ...bolsa, propietario: deOtro }, 'T');
    const tras = r.objetos.find((o) => o.id === b.o.id)!;
    expect(tras.privadaPara).toBeUndefined();
    expect(puedeVerContenido(r, otro.nombre.split(' ')[0], tras)).toBe(true);
  });

  it('una copia con objetos sin dueño, ids repetidos o personajes sin nombre se rechaza con un motivo', () => {
    const obj = { nombre: 'X', cantidad: 1, pesoKg: 1, valorPo: 1, rareza: 'común', categoria: 'Varios', equipadoEn: null };
    for (const copia of [
      { party: { nombre: 'Ariel' }, personajes: [], objetos: [{ id: 'o1', ...obj }] },
      { party: { nombre: 'Bella' }, personajes: [], objetos: [{ id: 'o1', ...obj, propietario: { tipo: 'alijo' } }, { id: 'o1', ...obj, propietario: { tipo: 'alijo' } }] },
      { party: { nombre: 'Mulán' }, personajes: [{ id: 'p1' }], objetos: [] },
    ]) {
      const r = leerCopia(JSON.stringify(copia));
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.motivo).toMatch(/dañada/);
    }
    expect(leerCopia(JSON.stringify({ party: { nombre: 'Jasmín' }, personajes: [{ id: 'p1', nombre: 'Ana' }], objetos: [{ id: 'o1', ...obj, propietario: { tipo: 'alijo' } }] })).ok).toBe(true);
  });
});
