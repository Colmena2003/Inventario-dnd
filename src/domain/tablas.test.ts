import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { CAMPOS_DM, CAMPOS_LIMITADOS, filasPara, nivelFila } from './acceso';
import { accion, aplicarAccion, type Quien } from './acciones';
import { sincronizarBiblioteca } from './biblioteca';
import { repararContenedores } from './contenedores';
import { migrar } from './objetos';
import { clave, completar, conCambio, diferencias, juntar, repartir, TABLAS, type FilaGuardada } from './tablas';
import type { Estado } from './tipos';

const e0: Estado = sincronizarBiblioteca(repararContenedores(migrar(estadoInicial())));
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const guardadas = (e: Estado) => new Map<string, FilaGuardada>(repartir(e).map((f) => [clave(f.t, f.id), { f, v: 1 }]));
const limpio = <T>(x: T): T => JSON.parse(JSON.stringify(x));

describe('estado en tablas', () => {
  it('repartir y juntar devuelven el mismo estado', () => {
    expect(juntar(repartir(e0))).toEqual(limpio({ ...e0, registro: e0.registro ?? [], peticiones: e0.peticiones ?? [], records: e0.records ?? {}, bestiario: e0.bestiario ?? [], registroMonedas: e0.registroMonedas ?? [] }));
  });

  it('una acción solo cambia sus filas, campo a campo', () => {
    const [pj] = e0.personajes;
    // Curar solo toca su ficha (el daño, además, su fila de récords: el daño recibido)
    const despues = aplicarAccion(e0, accion({ tipo: 'cambiar-pv', personajeId: pj.id, delta: 2 }, dm));
    const cambios = diferencias(guardadas(e0), repartir(despues));
    expect(cambios).toHaveLength(1);
    expect(cambios[0]).toMatchObject({ t: 'personajes', id: pj.id, v: 1, set: { pvActual: pj.pvActual + 2 } });
    // Al aplicarlo sobre lo guardado sale lo mismo que el reductor
    const filas = guardadas(e0);
    const k = clave('personajes', pj.id);
    filas.set(k, { f: conCambio(filas.get(k)!.f, cambios[0])!, v: 2 });
    expect(juntar([...filas.values()].map((x) => x.f))).toEqual(juntar(repartir(despues)));
  });

  it('una fila nueva va entera y con su puesto al final; un objeto borrado, como borrado', () => {
    const o = e0.objetos.find((x) => !x.contenedor && !x.dentroDe)!;
    const creado = aplicarAccion(e0, accion({ tipo: 'crear-objeto', objeto: { ...o, id: 'o-x', nombre: 'Cuerda élfica' } }, dm));
    const c = diferencias(guardadas(e0), repartir(creado)).find((x) => x.id === 'o-x')!;
    expect(c).toMatchObject({ t: 'objetos', v: null, set: { nombre: 'Cuerda élfica' } });
    expect(c.o).toBeGreaterThanOrEqual(e0.objetos.length);
    const borrado = aplicarAccion(e0, accion({ tipo: 'eliminar-objeto', objetoId: o.id }, dm));
    expect(diferencias(guardadas(e0), repartir(borrado))).toContainEqual({ t: 'objetos', id: o.id, v: 1, borrar: true });
  });

  it('una entrada que se cae del registro no se borra; vaciarlo sí', () => {
    const lleno = { ...e0, registro: Array.from({ length: 150 }, (_, i) => ({ id: `r${i}`, fecha: 1000 - i, autor: 'x', tipo: 'mensaje' as const, texto: `${i}` })) };
    const otra = aplicarAccion(lleno, accion({ tipo: 'anotar', entrada: { id: 'nueva', fecha: 2000, autor: 'DM', tipo: 'mensaje', texto: 'hola' } }, dm));
    const c = diferencias(guardadas(lleno), repartir(otra));
    expect(c.map((x) => x.id)).toEqual(['nueva']);
    const vacio = aplicarAccion(lleno, accion({ tipo: 'vaciar-registro' }, dm));
    expect(diferencias(guardadas(lleno), repartir(vacio), { borrarHistoriales: true }).filter((x) => x.borrar)).toHaveLength(150);
  });
});

describe('lo secreto no llega a quien no debe', () => {
  // Los datos de ejemplo no traen bolsas: se convierte un objeto de un personaje en bolsa y se mete otro dentro
  const [base1, base2] = e0.objetos.filter((o) => o.propietario.tipo === 'personaje' && !o.dentroDe);
  const dueno = base1.propietario.tipo === 'personaje' ? base1.propietario.id : '';
  const bolsa = { ...base1, nombre: 'Zurrón', contenedor: {}, equipadoEn: null };
  const dentro = { ...base2, propietario: base1.propietario, dentroDe: bolsa.id, equipadoEn: null };
  const conBolsa = { ...e0, objetos: e0.objetos.map((o) => (o.id === bolsa.id ? bolsa : o.id === dentro.id ? dentro : o)) };
  const privada = aplicarAccion(conBolsa, accion({ tipo: 'bolsa-privada', bolsaId: bolsa.id, para: dueno }, { rol: { tipo: 'jugador', personajeId: dueno }, actor: e0.personajes.find((p) => p.id === dueno)!.nombre }));
  const otro = e0.personajes.find((p) => p.id !== dueno)!.id;

  it('lo de dentro de una bolsa privada solo lo recibe su jugador (ni el DM)', () => {
    const filas = repartir(privada);
    expect(filas.find((f) => f.id === dentro.id)?.s).toBe(dueno);
    expect(filasPara(filas, { esDm: false, personajes: [dueno] }).some((f) => f.id === dentro.id)).toBe(true);
    expect(filasPara(filas, { esDm: false, personajes: [otro] }).some((f) => f.id === dentro.id)).toBe(false);
    expect(filasPara(filas, { esDm: true, personajes: [] }).some((f) => f.id === dentro.id)).toBe(false);
    // La bolsa en sí sí se ve
    expect(filasPara(filas, { esDm: false, personajes: [otro] }).some((f) => f.id === bolsa.id)).toBe(true);
  });

  it('un mensaje privado solo llega a quien lo escribe y a quien va', () => {
    const e = aplicarAccion(e0, accion({ tipo: 'anotar', entrada: { id: 'p1', fecha: 1, autor: 'x', quien: dueno, tipo: 'mensaje', texto: 'secreto', para: 'dm' } }, dm));
    const filas = repartir(e);
    expect(filasPara(filas, { esDm: false, personajes: [otro] }).some((f) => f.id === 'p1')).toBe(false);
    expect(filasPara(filas, { esDm: false, personajes: [dueno] }).some((f) => f.id === 'p1')).toBe(true);
    expect(filasPara(filas, { esDm: true, personajes: [] }).some((f) => f.id === 'p1')).toBe(true);
  });

  it('una tirada con «Para: Solo el DM» solo llega a quien tira y al DM, y no cuenta para los récords (decisión 2027-01-01)', () => {
    const tirada = { id: 't-priv', fecha: 1, quien: dueno, nombre: 'x', estilo: { color: '#ffffff', tinta: '#000000', acabado: 'mate' as const }, dados: [{ tipo: 'd20' as const, valor: 17 }], modificador: 3, motivo: 'Sigilo', para: 'dm' };
    const e = aplicarAccion(e0, accion({ tipo: 'anotar-tirada', entrada: { id: 'p2', fecha: 1, autor: 'x', quien: dueno, tipo: 'tirada', tirada }, tirada }, dm));
    const filas = repartir(e);
    expect(filasPara(filas, { esDm: false, personajes: [otro] }).some((f) => f.id === 'p2')).toBe(false);
    expect(filasPara(filas, { esDm: false, personajes: [dueno] }).some((f) => f.id === 'p2')).toBe(true);
    expect(filasPara(filas, { esDm: true, personajes: [] }).some((f) => f.id === 'p2')).toBe(true);
    expect(e.records).toEqual(e0.records);
  });

  it('el bestiario por niveles y las notas del DM solo para el DM', () => {
    const base = { nombre: 'Gnoll', actitud: 'agresiva' as const, habilidades: [], botin: [], ca: 15, notasDm: 'Es el traidor' };
    let e = aplicarAccion(e0, accion({ tipo: 'crear-criatura', datos: { ...base, acceso: 'limitado' } }, dm));
    e = aplicarAccion(e, accion({ tipo: 'crear-criatura', datos: { ...base, nombre: 'Lich', acceso: 'ninguno' } }, dm));
    const filas = repartir(e).filter((f) => f.t === 'bestiario');
    const jugador = filasPara(filas, { esDm: false, personajes: [otro] });
    expect(jugador.map((f) => f.d.nombre)).toEqual(['Gnoll']);
    expect(jugador[0].d.ca).toBeUndefined();
    expect(jugador[0].d.notasDm).toBeUndefined();
    expect(filasPara(filas, { esDm: true, personajes: [] }).map((f) => f.d.notasDm)).toEqual(['Es el traidor', 'Es el traidor']);
    expect(nivelFila(filas[0], { esDm: true, personajes: [] })).toBe('dueno');
  });

  it('lo que llega limitado se completa y no se manda de vuelta al hacer otra cosa', () => {
    const conGnoll = aplicarAccion(e0, accion({ tipo: 'crear-criatura', datos: { nombre: 'Gnoll', actitud: 'agresiva', habilidades: [], botin: [], ca: 15, acceso: 'limitado' } }, dm));
    const recibidas = filasPara(repartir(conGnoll), { esDm: false, personajes: [otro] }).map(completar);
    const guardadas = new Map<string, FilaGuardada>(recibidas.map((f) => [clave(f.t, f.id), { f, v: 1 }]));
    const visto = juntar(recibidas);
    expect(visto.bestiario?.[0]).toMatchObject({ nombre: 'Gnoll', habilidades: [], botin: [] });
    const despues = aplicarAccion(visto, accion({ tipo: 'cambiar-pv', personajeId: otro, delta: -1 }, { rol: { tipo: 'jugador', personajeId: otro }, actor: 'x' }));
    // Su ficha y sus récords (el daño recibido, A3.9); nada de lo que llegó limitado
    expect(diferencias(guardadas, repartir(despues)).map((c) => c.t)).toEqual(['personajes', 'records']);
  });

  it('las tablas del cliente son las del servidor (la tablas_nombres del último SQL que la declara)', () => {
    const dir = new URL('../../supabase/', import.meta.url);
    const archivos = readdirSync(dir).filter((f) => /^\d\d-.*\.sql$/.test(f)).sort();
    const ultima = archivos.map((f) => readFileSync(new URL(f, dir), 'utf8')).reverse()
      .map((t) => t.match(/function public\.tablas_nombres\(\)[\s\S]*?array\[([^\]]*)\]/)?.[1]).find(Boolean)!;
    expect(ultima.split(',').map((x) => x.trim().replace(/'/g, ''))).toEqual(TABLAS);
  });

  it('las listas de campos del dominio son las mismas que las del servidor (la tablas_campos del último SQL que la declara)', () => {
    const dir = new URL('../../supabase/', import.meta.url);
    const archivos = readdirSync(dir).filter((f) => /^\d\d-.*\.sql$/.test(f)).sort();
    const sql = archivos.map((f) => readFileSync(new URL(f, dir), 'utf8')).reverse()
      .map((t) => t.match(/function public\.tablas_campos\([\s\S]*?\n\$\$;/)?.[0]).find(Boolean)!;
    for (const [t, campos] of Object.entries(CAMPOS_LIMITADOS)) expect(sql).toContain(`'${t}', array[${campos.map((c) => `'${c}'`).join(', ')}]`);
    for (const [t, campos] of Object.entries(CAMPOS_DM)) expect(sql).toContain(`'${t}', array[${campos.map((c) => `'${c}'`).join(', ')}]`);
  });
});
