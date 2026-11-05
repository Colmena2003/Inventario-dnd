import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { borrarHabilidad, colocarHabilidad, guardarHabilidad, prepararTiradaHab, tarjetaDe, usarHabilidad, validarHabilidad } from './habilidades';
import { migrar } from './objetos';
import { anotar, crearEntrada, lineasChat, MENSAJE_MAX, parsearComando, REGISTRO_MAX, respuestas } from './registro';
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

  it('el chat enseña mensajes, tiradas y rasgos, con las ocultas de aquí, en orden', () => {
    const t = crearEntrada({ autor: 'A', tipo: 'tirada', tirada: tirada(5) }, 10);
    const h = crearEntrada({ autor: 'B', tipo: 'habilidad', habilidad: { nombre: 'Visión en la oscuridad' } }, 30);
    const msg = crearEntrada({ autor: 'C', tipo: 'mensaje', texto: 'hola' }, 15);
    const accion = crearEntrada({ autor: 'C', tipo: 'accion', texto: 'Aldric come' }, 16);
    const local = { ...crearEntrada({ autor: 'D', tipo: 'tirada', tirada: tirada(7) }, 20), local: true };
    const e = [t, h, msg, accion].reduce(anotar, base);
    expect(lineasChat(e, [local]).map((l) => l.fecha)).toEqual([10, 15, 20, 30]);
  });

  it('un mensaje privado solo lo ven quien lo escribe y a quien va', () => {
    const m = crearEntrada({ autor: 'Aldric', quien: 'aldric', tipo: 'mensaje', texto: 'secreto', para: 'dm' });
    const e = anotar(base, m);
    expect(lineasChat(e, [], 'aldric')).toHaveLength(1);
    expect(lineasChat(e, [], 'dm')).toHaveLength(1);
    expect(lineasChat(e, [], 'otro')).toHaveLength(0);
    expect(lineasChat(e, [], undefined)).toHaveLength(0);
  });

  it('los dados se tiran y el resto es un mensaje', () => {
    expect(parsearComando('hola a todos')).toEqual({ tipo: 'mensaje', texto: 'hola a todos' });
    expect(parsearComando('2 orcos por la puerta')).toEqual({ tipo: 'mensaje', texto: '2 orcos por la puerta' });
    expect(parsearComando('1d20+5', false, true)).toEqual({ tipo: 'mensaje', texto: '1d20+5' });
    expect(parsearComando('/r 1d20+5', false, true)).toMatchObject({ tipo: 'tirada', formula: '1d20+5' });
    expect(parsearComando('/me saluda')).toEqual({ tipo: 'mensaje', texto: 'saluda', emote: true });
    expect(parsearComando('/w Murdok ten cuidado')).toEqual({ tipo: 'mensaje', texto: 'ten cuidado', a: 'Murdok' });
    expect(parsearComando('/w Murdok').tipo).toBe('error');
    expect(parsearComando('/hola').tipo).toBe('error');
    expect(parsearComando('/r hola').tipo).toBe('error');
    expect((parsearComando('x'.repeat(900)) as { texto: string }).texto).toHaveLength(MENSAJE_MAX);
  });

  it('la barra del registro entiende tiradas', () => {
    expect(parsearComando('1d20 + 5 Percepción')).toEqual({ tipo: 'tirada', formula: '1d20+5', motivo: 'Percepción', oculta: false });
    expect(parsearComando('/r 2d6')).toMatchObject({ tipo: 'tirada', formula: '2d6', oculta: false });
    expect(parsearComando('/ro 1d20')).toMatchObject({ tipo: 'tirada', oculta: true });
    expect(parsearComando('1d7 + 3d30 + 2 Rareza')).toEqual({ tipo: 'tirada', formula: '1d7+3d30+2', motivo: 'Rareza', oculta: false });
    expect(parsearComando('/r 1d1').tipo).toBe('error');
    expect(parsearComando('1d8', true)).toMatchObject({ tipo: 'tirada', oculta: true });
    expect(parsearComando('   ').tipo).toBe('nada');
  });
});

describe('rasgos y habilidades', () => {
  it('los rasgos antiguos de la semilla ya son habilidades, con sus usos', () => {
    const imp = pj.habilidades!.find((h) => h.nombre === 'Imposición de manos')!;
    expect(imp).toMatchObject({ tipo: 'clase', mecanica: 'texto', usosMax: 25 });
    expect(pj.rasgos).toBeUndefined();
  });

  it('migra rasgos y habilidades de antes de la versión 7', () => {
    const viejo = {
      ...base, version: 6,
      personajes: [{ ...pj, habilidades: [{ id: 'x', nombre: 'Bola de fuego', tipo: 'conjuro' as const, tirada: '8d6', efectoTirada: 'dano' as const }], rasgos: [{ nombre: 'Ataque furtivo', detalle: '3d6' }, { nombre: 'Defensa', detalle: '+1 CA' }] }],
    };
    const p = migrar(viejo).personajes[0];
    expect(p.rasgos).toBeUndefined();
    expect(p.habilidades!.map((h) => h.nombre)).toEqual(['Ataque furtivo', 'Defensa', 'Bola de fuego']);
    expect(p.habilidades![0]).toMatchObject({ mecanica: 'tirada', tiradas: [{ tipo: 'otra', formula: '3d6' }] });
    expect(p.habilidades![1]).toMatchObject({ mecanica: 'texto', descripcion: '+1 CA' });
    expect(p.habilidades![2]).toMatchObject({ mecanica: 'tirada', tiradas: [{ tipo: 'dano', formula: '8d6' }] });
    expect(p.habilidades![2].tirada).toBeUndefined();
  });

  it('crea, edita, ordena y borra', () => {
    let e = guardarHabilidad(base, pj.id, { id: 'h1', nombre: ' Bola de fuego ', tipo: 'conjuro', mecanica: 'salvacion', salvacion: { car: 'des', cd: 15, exito: 'mitad de daño' }, tiradas: [{ tipo: 'dano', formula: '8d6', etiqueta: 'fuego' }] });
    e = guardarHabilidad(e, pj.id, { id: 'h2', nombre: 'Segundo aliento', mecanica: 'tirada', tiradas: [{ tipo: 'curacion', formula: '1d10+5' }], usosMax: 1, recarga: 'Descanso corto' });
    const hs = () => e.personajes[0].habilidades!;
    const n = hs().length;
    expect(hs()[n - 2]).toMatchObject({ nombre: 'Bola de fuego', salvacion: { car: 'des', cd: 15 } });
    expect(hs()[n - 1].usos).toBe(1);
    e = colocarHabilidad(e, pj.id, 'h2', 'h1', 'antes');
    expect(hs()[n - 2].id).toBe('h2');
    e = guardarHabilidad(e, pj.id, { ...hs()[n - 1], mecanica: 'texto' });
    expect(hs()[n - 1].tiradas).toBeUndefined();
    expect(hs()[n - 1].salvacion).toBeUndefined();
    e = borrarHabilidad(e, pj.id, 'h1');
    expect(hs()).toHaveLength(n - 1);
  });

  it('coloca un rasgo respecto a otro sin revolver lo que la lista no enseña', () => {
    const conLista = (...ids: string[]) => ({ ...base, personajes: [{ ...pj, habilidades: ids.map((id) => ({ id, nombre: id })) }] });
    const orden = (e: typeof base) => e.personajes[0].habilidades!.map((h) => h.id);
    expect(orden(colocarHabilidad(conLista('a', 'b', 'c', 'd'), pj.id, 'd', 'a', 'antes'))).toEqual(['d', 'a', 'b', 'c']);
    expect(orden(colocarHabilidad(conLista('a', 'b', 'c', 'd'), pj.id, 'a', 'c', 'despues'))).toEqual(['b', 'c', 'a', 'd']);
    // La ficha no enseña el conjuro: subir «c» por encima de «a» lo deja donde estaba respecto a «a» y «b»
    expect(orden(colocarHabilidad(conLista('a', 'conjuro', 'b', 'c'), pj.id, 'c', 'a', 'antes'))).toEqual(['c', 'a', 'conjuro', 'b']);
    // Sobre sí mismo o sin destino, nada cambia
    expect(orden(colocarHabilidad(conLista('a', 'b'), pj.id, 'a', 'a', 'antes'))).toEqual(['a', 'b']);
    expect(orden(colocarHabilidad(conLista('a', 'b'), pj.id, 'a', 'x', 'antes'))).toEqual(['a', 'b']);
  });

  it('valida tiradas, salvación y usos', () => {
    expect(validarHabilidad({ id: '', nombre: '' })).toMatch(/nombre/);
    expect(validarHabilidad({ id: '', nombre: 'X', mecanica: 'tirada', tiradas: [{ tipo: 'dano', formula: '3d1' }] })).toMatch(/no se entiende/);
    expect(validarHabilidad({ id: '', nombre: 'X', mecanica: 'tirada', tiradas: [{ tipo: 'dano', formula: '3d7' }] })).toBeNull(); // dado casero
    expect(validarHabilidad({ id: '', nombre: 'X', mecanica: 'tirada', tiradas: [] })).toMatch(/al menos una/);
    expect(validarHabilidad({ id: '', nombre: 'X', mecanica: 'salvacion', salvacion: { car: 'sab' } })).toMatch(/CD/);
    expect(validarHabilidad({ id: '', nombre: 'X', mecanica: 'salvacion', salvacion: { car: 'sab', cdConjuros: true } })).toBeNull();
    expect(validarHabilidad({ id: '', nombre: 'X', usosMax: 0 })).toMatch(/usos/);
  });

  it('las tiradas suman el ataque de conjuros y el daño crítico dobla los dados', () => {
    const atq = prepararTiradaHab({ nombre: 'Rayo de escarcha' }, { tipo: 'ataque', formula: '1d20', bonoConjuros: true }, { ataque: 7 })!;
    expect(atq).toMatchObject({ seleccion: { d20: 1 }, modificador: 7, motivo: 'Rayo de escarcha · ataque' });
    const dano = prepararTiradaHab({ nombre: 'Rayo de escarcha' }, { tipo: 'dano', formula: '2d8+1', etiqueta: 'frío' }, {}, { critico: true })!;
    expect(dano).toMatchObject({ seleccion: { d8: 4 }, modificador: 1, danoCritico: true, motivo: 'Rayo de escarcha · daño frío (crítico)' });
  });

  it('la tarjeta lleva la CD ya calculada', () => {
    const t = tarjetaDe({ id: 'b', nombre: 'Palabra sagrada', mecanica: 'salvacion', salvacion: { car: 'car', cdConjuros: true } }, { cd: 14 });
    expect(t.salvacion).toEqual({ car: 'car', cd: 14 });
  });

  it('los usos se gastan y vuelven con su descanso', () => {
    let e = guardarHabilidad(base, pj.id, { id: 'h', nombre: 'Acción súbita', usosMax: 1, recarga: 'Descanso corto' });
    e = usarHabilidad(e, pj.id, 'h', -1);
    expect(() => usarHabilidad(e, pj.id, 'h', -1)).toThrow(/sin usos/);
    const plan = prepararRecarga(e, [pj.id], 'corto');
    expect(aplicarRecarga(e, plan).personajes[0].habilidades!.find((h) => h.id === 'h')!.usos).toBe(1);
  });
});
