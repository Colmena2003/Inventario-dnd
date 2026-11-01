import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { sincronizarBiblioteca } from './biblioteca';
import { cambiarOcultaFicha, repararContenedores, vaciarBolsa } from './contenedores';
import { crearObjeto, editarObjeto, eliminarObjeto, migrar, validarObjeto } from './objetos';
import { contenidoDe, inventarioDe, moverObjeto, ordenarInventario, pesoAlijoKg, pesoPersonajeKg, validarMovimiento } from './reglas';
import type { Estado, Objeto } from './tipos';

const base = estadoInicial();
const pj = base.personajes[0];
const otro = base.personajes[1];
const suyo = { tipo: 'personaje' as const, id: pj.id };
const alijo = { tipo: 'alijo' as const };

const nuevo = (e: Estado, datos: Partial<Objeto>) => {
  const r = crearObjeto(e, {
    id: '', nombre: 'Cosa', icono: 'gem', categoria: 'Varios', rareza: 'común', cantidad: 1, pesoKg: 1, valorPo: 1,
    propietario: suyo, equipadoEn: null, ...datos,
  } as Objeto, 'Test');
  return { e: r, o: r.objetos[r.objetos.length - 1] };
};

function conBolsa(contenedor: Objeto['contenedor'] = {}) {
  const b = nuevo(base, { nombre: 'Bolsa', icono: 'bag', pesoKg: 0.5, contenedor });
  const c = nuevo(b.e, { nombre: 'Piedra', pesoKg: 2, cantidad: 3 });
  return { e: c.e, bolsa: b.o, piedra: c.o };
}

describe('contenedores', () => {
  it('meter y sacar de una bolsa normal no cambia la carga', () => {
    const { e, bolsa, piedra } = conBolsa();
    const antes = pesoPersonajeKg(e, pj);
    const dentro = moverObjeto(e, piedra.id, { propietario: alijo, dentroDe: bolsa.id }, 'Test');
    expect(dentro.objetos.find((o) => o.id === piedra.id)).toMatchObject({ dentroDe: bolsa.id, propietario: suyo });
    expect(pesoPersonajeKg(dentro, pj)).toBeCloseTo(antes);
    expect(inventarioDe(dentro, suyo).some((o) => o.id === piedra.id)).toBe(false);
    const fuera = moverObjeto(dentro, piedra.id, { propietario: suyo }, 'Test');
    expect(fuera.objetos.find((o) => o.id === piedra.id)?.dentroDe).toBeUndefined();
  });

  it('una bolsa mágica anula el peso del contenido o lo fija', () => {
    const { e, bolsa, piedra } = conBolsa({ magica: true });
    const antes = pesoPersonajeKg(e, pj);
    const dentro = moverObjeto(e, piedra.id, { propietario: suyo, dentroDe: bolsa.id }, 'Test');
    expect(pesoPersonajeKg(dentro, pj)).toBeCloseTo(antes - 6);
    const fija = editarObjeto(dentro, { ...dentro.objetos.find((o) => o.id === bolsa.id)!, contenedor: { magica: true, pesoFijoKg: 7 } }, 'Test');
    expect(pesoPersonajeKg(fija, pj)).toBeCloseTo(antes - 6 + 7);
  });

  it('no deja meter una bolsa dentro de otra, ni con datos manipulados', () => {
    const { e, bolsa } = conBolsa();
    const otra = nuevo(e, { nombre: 'Saquito', contenedor: {} });
    expect(validarMovimiento(otra.e, otra.o.id, { propietario: suyo, dentroDe: bolsa.id }).ok).toBe(false);
    expect(validarMovimiento(otra.e, bolsa.id, { propietario: suyo, dentroDe: bolsa.id }).ok).toBe(false);
    const roto = { ...otra.e, objetos: otra.e.objetos.map((o) => (o.id === otra.o.id ? { ...o, dentroDe: bolsa.id } : o)) };
    expect(repararContenedores(roto).objetos.find((o) => o.id === otra.o.id)?.dentroDe).toBeUndefined();
    expect(validarObjeto(e, { ...nuevo(e, {}).o, id: '', contenedor: {}, dentroDe: bolsa.id })).toMatch(/otra/);
  });

  it('respeta la capacidad, pero deja juntar pilas', () => {
    const { e, bolsa, piedra } = conBolsa({ capacidad: 1 });
    const e1 = moverObjeto(e, piedra.id, { propietario: suyo, dentroDe: bolsa.id }, 'Test', 1);
    expect(validarMovimiento(e1, piedra.id, { propietario: suyo, dentroDe: bolsa.id }, 1).ok).toBe(true);
    const otra = nuevo(e1, { nombre: 'Pluma' });
    expect(validarMovimiento(otra.e, otra.o.id, { propietario: suyo, dentroDe: bolsa.id }).ok).toBe(false);
  });

  it('la bolsa se lleva su contenido al alijo y a otro personaje', () => {
    const { e, bolsa, piedra } = conBolsa();
    const dentro = moverObjeto(e, piedra.id, { propietario: suyo, dentroDe: bolsa.id }, 'Test');
    const enAlijo = moverObjeto(dentro, bolsa.id, { propietario: alijo }, 'Test');
    expect(contenidoDe(enAlijo, bolsa.id)[0].propietario).toEqual(alijo);
    expect(pesoAlijoKg(enAlijo)).toBeCloseTo(pesoAlijoKg(dentro) + 6.5);
    const aOtro = moverObjeto(enAlijo, bolsa.id, { propietario: { tipo: 'personaje', id: otro.id } }, 'Test');
    expect(contenidoDe(aOtro, bolsa.id)[0].propietario).toEqual({ tipo: 'personaje', id: otro.id });
  });

  it('al borrar una bolsa pregunta: vaciar o borrar el contenido', () => {
    const { e, bolsa, piedra } = conBolsa();
    const dentro = moverObjeto(e, piedra.id, { propietario: suyo, dentroDe: bolsa.id }, 'Test');
    const vaciada = eliminarObjeto(dentro, bolsa.id, 'vaciar');
    expect(vaciada.objetos.find((o) => o.id === piedra.id)?.dentroDe).toBeUndefined();
    expect(eliminarObjeto(dentro, bolsa.id, 'borrar').objetos.some((o) => o.id === piedra.id)).toBe(false);
  });

  it('vaciar la bolsa saca todo y junta pilas iguales', () => {
    const { e, bolsa, piedra } = conBolsa();
    const dentro = moverObjeto(e, piedra.id, { propietario: suyo, dentroDe: bolsa.id }, 'Test', 2);
    const r = vaciarBolsa(dentro, bolsa.id, 'Test');
    expect(contenidoDe(r, bolsa.id)).toHaveLength(0);
    expect(r.objetos.filter((o) => o.nombre === 'Piedra')).toMatchObject([{ cantidad: 3 }]);
  });

  it('ordenar dentro de la bolsa no toca la rejilla principal', () => {
    const { e, bolsa, piedra } = conBolsa();
    const dentro = moverObjeto(e, piedra.id, { propietario: suyo, dentroDe: bolsa.id }, 'Test');
    const r = ordenarInventario(dentro, suyo, 'nombre', bolsa.id);
    expect(inventarioDe(r, suyo).map((o) => o.id)).toEqual(inventarioDe(dentro, suyo).map((o) => o.id));
    expect(contenidoDe(r, bolsa.id)[0].posicion).toBe(0);
  });

  it('dejar de ser bolsa saca su contenido; cambiar de dueño en el editor se lo lleva', () => {
    const { e, bolsa, piedra } = conBolsa();
    const dentro = moverObjeto(e, piedra.id, { propietario: suyo, dentroDe: bolsa.id }, 'Test');
    const b = dentro.objetos.find((o) => o.id === bolsa.id)!;
    expect(editarObjeto(dentro, { ...b, contenedor: undefined }, 'T').objetos.find((o) => o.id === piedra.id)?.dentroDe).toBeUndefined();
    expect(contenidoDe(editarObjeto(dentro, { ...b, propietario: alijo }, 'T'), bolsa.id)[0].propietario).toEqual(alijo);
  });

  it('ocultar una ficha la marca en sus objetos y los datos antiguos siguen igual', () => {
    const e = sincronizarBiblioteca(base);
    const o = e.objetos[0];
    const r = sincronizarBiblioteca(cambiarOcultaFicha(e, o.fichaId!, pj.id));
    expect(r.biblioteca!.find((f) => f.id === o.fichaId)?.ocultaPara).toBe(pj.id);
    expect(r.objetos.filter((x) => x.fichaId === o.fichaId).every((x) => x.ocultoPara === pj.id)).toBe(true);
    const viejo = { ...base, version: 5 };
    expect(migrar(viejo).objetos).toHaveLength(base.objetos.length);
  });
});
