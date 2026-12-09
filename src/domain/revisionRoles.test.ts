// Fallos encontrados en la revisión del 2026-12-05 (roles)
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion } from './acciones';
import { puedeVerContenido } from './contenedores';
import { migrar } from './objetos';
import { personajeDelJugador } from './reglas';
import { actorDe } from './roles';
import type { Estado, Objeto } from './tipos';

const e0 = migrar(estadoInicial());
const [a, b] = e0.personajes;
// Dos personajes que empiezan igual: «Ana López» y «Ana Ruiz»
const e: Estado = { ...e0, personajes: e0.personajes.map((p) => (p.id === a.id ? { ...p, nombre: 'Ana López' } : p.id === b.id ? { ...p, nombre: 'Ana Ruiz' } : p)) };
const bolsa: Objeto = { id: 'bolsa-ruiz', nombre: 'Bolsa', icono: 'bag', categoria: 'Varios', rareza: 'común', cantidad: 1, pesoKg: 0.5, valorPo: 1, propietario: { tipo: 'personaje', id: b.id }, equipadoEn: null, contenedor: {}, privadaPara: b.id } as Objeto;
const conBolsa: Estado = { ...e, objetos: [...e.objetos, bolsa] };

describe('roles: cada jugador es su personaje aunque los nombres empiecen igual', () => {
  it('firma con el nombre entero y la app la reconoce', () => {
    const ruiz = actorDe(e, { tipo: 'jugador', personajeId: b.id });
    expect(ruiz).toBe('Ana Ruiz');
    expect(personajeDelJugador(e, ruiz)?.id).toBe(b.id);
    expect(actorDe(e, { tipo: 'jugador', personajeId: a.id })).toBe('Ana López');
  });

  it('ve y vacía su propia bolsa privada; la otra Ana no', () => {
    expect(puedeVerContenido(conBolsa, actorDe(e, { tipo: 'jugador', personajeId: b.id }), bolsa)).toBe(true);
    expect(puedeVerContenido(conBolsa, actorDe(e, { tipo: 'jugador', personajeId: a.id }), bolsa)).toBe(false);
    const quien = { rol: { tipo: 'jugador' as const, personajeId: b.id }, actor: actorDe(e, { tipo: 'jugador', personajeId: b.id }) };
    expect(() => aplicarAccion(conBolsa, accion({ tipo: 'vaciar-bolsa', bolsaId: bolsa.id } as never, quien))).not.toThrow(/privada/);
  });

  it('un espectador que se llama como un personaje no se hace pasar por él', () => {
    const solo: Estado = { ...e0, objetos: [...e0.objetos, { ...bolsa, propietario: { tipo: 'personaje', id: a.id }, privadaPara: a.id }] };
    const nombre = a.nombre.split(' ')[0];
    const esp = actorDe(solo, { tipo: 'espectador', nombre });
    expect(esp).toBe(`${nombre} (espectador)`);
    expect(puedeVerContenido(solo, esp, solo.objetos[solo.objetos.length - 1])).toBe(false);
    expect(actorDe(solo, { tipo: 'espectador', nombre: 'Tía Paca' })).toBe('Tía Paca');
  });
});
