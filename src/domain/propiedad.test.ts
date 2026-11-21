import { describe, expect, it } from 'vitest';
import { estadoPersonaje, miSolicitud, personajesDe, quienLleva, solicitudesParaMi, type Propiedad } from './propiedad';

const prop: Propiedad = {
  duenos: [
    { personajeId: 'aldric', usuario: 'yo', nombre: 'Víctor', soyYo: true },
    { personajeId: 'nerys', usuario: 'ana', nombre: 'Ana', soyYo: false },
    { personajeId: 'nerys', usuario: 'ana-movil', nombre: 'Ana', soyYo: false },
    { personajeId: 'brom', usuario: 'luis', nombre: null, soyYo: false },
  ],
  solicitudes: [
    { id: 's1', personajeId: 'brom', usuario: 'yo', nombre: 'Víctor', creado: '', mia: true, puedoResolver: false },
    { id: 's2', personajeId: 'aldric', usuario: 'pepe', nombre: 'Pepe', creado: '', mia: false, puedoResolver: true },
  ],
};

describe('dueños de personajes', () => {
  it('libre, mío, de otro o ya pedido', () => {
    expect(estadoPersonaje(prop, 'aldric')).toBe('mio');
    expect(estadoPersonaje(prop, 'nerys')).toBe('ajeno');
    expect(estadoPersonaje(prop, 'brom')).toBe('pedido');
    expect(estadoPersonaje(prop, 'ysolde')).toBe('libre');
    // Sin cuentas no hay dueños: todo está libre, como antes
    expect(estadoPersonaje(null, 'nerys')).toBe('libre');
  });

  it('quién lleva un personaje: su nombre una vez aunque tenga dos navegadores, u «otro jugador»', () => {
    expect(quienLleva(prop, 'nerys')).toBe('Ana');
    expect(quienLleva(prop, 'brom')).toBe('otro jugador');
    expect(quienLleva(prop, 'aldric')).toBe('');
    expect(quienLleva(prop, 'ysolde')).toBe('');
  });

  it('solicitudes que me tocan responder y las mías', () => {
    expect(solicitudesParaMi(prop).map((s) => s.id)).toEqual(['s2']);
    expect(miSolicitud(prop, 'brom')?.id).toBe('s1');
    expect(miSolicitud(prop, 'nerys')).toBeNull();
  });

  it('personajes de un usuario', () => {
    expect(personajesDe(prop, 'ana')).toEqual(['nerys']);
    expect(personajesDe(null, 'ana')).toEqual([]);
  });
});
