import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { borrarHabilidad, guardarHabilidad, moverHabilidad, usarHabilidad, validarHabilidad } from './habilidades';
import { anotar, crearEntrada, lineasChat, parsearComando, REGISTRO_MAX, respuestas } from './registro';
import { aplicarRecarga, prepararRecarga } from './uso';
import type { Tirada } from './dados';

const base = estadoInicial();
const pj = base.personajes[0];
const tirada = (valor: number): Tirada => ({ id: crypto.randomUUID(), fecha: 1, quien: pj.id, nombre: 'Aldric', estilo: { color: '#ffffff', tinta: '#000000', acabado: 'mate' }, dados: [{ tipo: 'd20', valor }], modificador: 5 });

describe('registro de partida', () => {
  it('anota sin duplicar y olvida lo más viejo', () => {
    const m = crearEntrada({ autor: 'Aldric', quien: pj.id, tipo: 'mensaje', texto: 'Hola' });
    const e1 = anotar(anotar(base, m), m);
    expect(e1.registro).toHaveLength(1);
    let e2 = e1;
    for (let i = 0; i < REGISTRO_MAX + 5; i++) e2 = anotar(e2, crearEntrada({ autor: 'X', tipo: 'mensaje', texto: String(i) }));
    expect(e2.registro).toHaveLength(REGISTRO_MAX);
  });

  it('el daño se cuelga de su ataque', () => {
    const ataque = crearEntrada({ autor: 'Aldric', quien: pj.id, tipo: 'tirada', tirada: tirada(20), ataque: { personajeId: pj.id, objetoId: 'o1', ranura: 'cuerpoACuerpo', indice: 0 } });
    const dano = crearEntrada({ autor: 'Aldric', quien: pj.id, tipo: 'tirada', tirada: tirada(3), respondeA: ataque.id });
    const e = anotar(anotar(base, ataque), dano);
    expect(respuestas(e.registro!, ataque.id).map((x) => x.id)).toEqual([dano.id]);
  });

  it('el chat junta registro, movimientos y tiradas ocultas en orden', () => {
    const a = crearEntrada({ autor: 'A', tipo: 'mensaje', texto: 'uno' }, 10);
    const b = crearEntrada({ autor: 'B', tipo: 'mensaje', texto: 'dos' }, 30);
    const local = { ...crearEntrada({ autor: 'C', tipo: 'mensaje', texto: 'oculta' }, 20), local: true };
    const e = anotar(anotar({ ...base, movimientos: [] , registroMonedas: [] }, b), a);
    expect(lineasChat(e, [local]).map((l) => l.fecha)).toEqual([10, 20, 30]);
  });

  it('entiende los comandos del chat', () => {
    expect(parsearComando('hola')).toEqual({ tipo: 'mensaje', texto: 'hola' });
    expect(parsearComando('/me desenvaina')).toEqual({ tipo: 'mensaje', texto: 'desenvaina', emote: true });
    expect(parsearComando('/r 1d20 + 5 Percepción')).toEqual({ tipo: 'tirada', formula: '1d20+5', motivo: 'Percepción', oculta: false });
    expect(parsearComando('/ro 2d6')).toMatchObject({ tipo: 'tirada', formula: '2d6', oculta: true });
    expect(parsearComando('/r hola').tipo).toBe('error');
    expect(parsearComando('   ').tipo).toBe('nada');
  });
});

describe('habilidades', () => {
  it('crea, edita, ordena y borra', () => {
    let e = guardarHabilidad(base, pj.id, { id: 'h1', nombre: ' Bola de fuego ', tipo: 'conjuro', descripcion: 'Explota.', tirada: '8d6', efectoTirada: 'dano' });
    e = guardarHabilidad(e, pj.id, { id: 'h2', nombre: 'Segundo aliento', tirada: '1d10+5', usosMax: 1, recarga: 'Descanso corto' });
    const hs = () => e.personajes[0].habilidades!;
    expect(hs().map((h) => h.nombre)).toEqual(['Bola de fuego', 'Segundo aliento']);
    expect(hs()[1].usos).toBe(1);
    e = moverHabilidad(e, pj.id, 'h2', -1);
    expect(hs()[0].id).toBe('h2');
    e = guardarHabilidad(e, pj.id, { ...hs()[1], descripcion: 'Explota más.' });
    expect(hs()[1].descripcion).toBe('Explota más.');
    e = borrarHabilidad(e, pj.id, 'h1');
    expect(hs()).toHaveLength(1);
  });

  it('valida la tirada y los usos', () => {
    expect(validarHabilidad({ id: '', nombre: '' })).toMatch(/nombre/);
    expect(validarHabilidad({ id: '', nombre: 'X', tirada: '3d7' })).toMatch(/tirada/);
    expect(validarHabilidad({ id: '', nombre: 'X', usosMax: 0 })).toMatch(/usos/);
  });

  it('los usos se gastan y vuelven con su descanso', () => {
    let e = guardarHabilidad(base, pj.id, { id: 'h', nombre: 'Segundo aliento', usosMax: 1, recarga: 'Descanso corto' });
    e = usarHabilidad(e, pj.id, 'h', -1);
    expect(() => usarHabilidad(e, pj.id, 'h', -1)).toThrow(/sin usos/);
    const plan = prepararRecarga(e, [pj.id], 'corto');
    expect(aplicarRecarga(e, plan).personajes[0].habilidades![0].usos).toBe(1);
  });
});
