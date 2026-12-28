// La herramienta «Peso y carga»: encendida, todo como siempre; apagada, nadie lleva peso. En las dos ediciones.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { cambiarEdicion, type Edicion } from './ediciones';
import { cambiarHerramientas, herramientasDe, usa } from './herramientas';
import { velocidadDe } from './economia';
import { hoja } from './hoja';
import { aplicarMonedas, CERO } from './monedas';
import { crearObjeto, validarObjeto } from './objetos';
import { cargaMaxDe, limiteCargaDe, monedasPesan, ordenesDe, pesoPersonajeKg, validarMovimiento } from './reglas';
import type { Estado, Objeto } from './tipos';

const pj = (e: Estado, id = 'aldric') => e.personajes.find((p) => p.id === id)!;
const con = (e: Estado, peso: boolean) => cambiarHerramientas(e, { peso });
const base = (ed: Edicion) => {
  const e = cambiarEdicion(estadoInicial(), ed);
  // Sin hambre ni agotamiento, que también frenan
  return { ...e, personajes: e.personajes.map((p) => ({ ...p, agotamiento: 0, saciedad: 7, condiciones: [] })) };
};
const yunque = (kg: number, propietario: Objeto['propietario']): Objeto => ({
  id: '', nombre: 'Yunque', icono: 'hammer', categoria: 'Varios', rareza: 'común', cantidad: 1, pesoKg: kg, valorPo: 0, propietario, equipadoEn: null,
});
/** Aldric con lo justo para pasar de ⅔ de su máximo sin llegar a él. */
const sobrecargado = (e: Estado) => {
  const p = pj(e);
  return crearObjeto(e, yunque(cargaMaxDe(e, p) * 0.95 - pesoPersonajeKg(e, p), { tipo: 'personaje', id: p.id }), 'Test');
};

describe.each(['2014', '2024'] as const)('peso y carga en %s', (ed) => {
  const e0 = base(ed);
  const lleno = sobrecargado(e0);

  it('encendida (por defecto): va más lento, con desventaja, y no puede pasar del máximo', () => {
    expect(usa(e0, 'peso')).toBe(true);
    const h = hoja(lleno, pj(lleno));
    expect(h.tramo.id).toBe('sobrecargado');
    expect(h.velocidad.caminar.total).toBe(hoja(e0, pj(e0)).velocidad.caminar.total - (hoja(e0, pj(e0)).tramo.id === 'cargado' ? 10 : 20));
    expect(h.salvaciones.fue.desv).toContain('Sobrecargado');
    expect(validarObjeto(lleno, yunque(500, { tipo: 'personaje', id: 'aldric' }))).toMatch(/^Sobrepeso/);
  });

  it('apagada: ni límite, ni más lento, ni desventaja; tampoco al mover en el mapa', () => {
    const e = con(lleno, false);
    const h = hoja(e, pj(e));
    expect(h.tramo.id).toBe('normal');
    expect(h.velocidad.caminar.fuentes.map((f) => f.origen)).not.toContain('Sobrecargado');
    expect(h.velocidad.caminar.total).toBe(hoja(lleno, pj(lleno)).velocidad.caminar.total + 20);
    expect(h.salvaciones.fue.desv ?? []).not.toContain('Sobrecargado');
    expect(h.habilidades.atletismo.desv ?? []).not.toContain('Sobrecargado');
    expect(velocidadDe(e, 'aldric')).toBe(h.velocidad.caminar.total);
    expect(limiteCargaDe(e, pj(e))).toBe(Infinity);
    expect(validarObjeto(e, yunque(500, { tipo: 'personaje', id: 'aldric' }))).toBeNull();
    const enAlijo = crearObjeto(e, yunque(500, { tipo: 'alijo' }), 'Test');
    const o = enAlijo.objetos[enAlijo.objetos.length - 1];
    expect(validarMovimiento(enAlijo, o.id, { propietario: { tipo: 'personaje', id: 'aldric' } }).ok).toBe(true);
    expect(validarMovimiento(con(enAlijo, true), o.id, { propietario: { tipo: 'personaje', id: 'aldric' } }).ok).toBe(false);
  });

  it('las monedas dejan de pesar aunque la regla de mesa diga que sí', () => {
    const regla = (e: Estado): Estado => ({ ...e, party: { ...e.party, reglas: { ...e.party.reglas, mesa: { ...e.party.reglas?.mesa, monedasPesan: 'si' } } } });
    const muchas = [{ bolsa: { personajeId: 'aldric' }, delta: { ...CERO, pc: 100000 } }];
    expect(monedasPesan(regla(e0))).toBe(true);
    expect(aplicarMonedas(regla(e0), muchas, 'Test', 'x').ok).toBe(false);
    expect(monedasPesan(regla(con(e0, false)))).toBe(false);
    expect(aplicarMonedas(regla(con(e0, false)), muchas, 'Test', 'x').ok).toBe(true);
  });

  it('al volver a encenderla, todo está como estaba', () => {
    const vuelta = con(con(lleno, false), true);
    expect(vuelta.objetos).toEqual(lleno.objetos);
    expect(hoja(vuelta, pj(vuelta))).toEqual(hoja(lleno, pj(lleno)));
  });
});

describe('la herramienta', () => {
  const e0 = estadoInicial();
  it('una campaña guardada de antes, sin ella en su lista, la tiene encendida', () => {
    const { peso: _p, ...antiguas } = herramientasDe(e0);
    const vieja = { ...e0, party: { ...e0.party, reglas: { ...e0.party.reglas, herramientas: antiguas } } };
    expect(usa(vieja, 'peso')).toBe(true);
    expect(hoja(vieja, pj(vieja))).toEqual(hoja(e0, pj(e0)));
  });
  it('apagarla deja sin efecto la carga variante, pero guarda si estaba elegida', () => {
    const e = con(e0, false);
    expect(usa(e, 'carga')).toBe(false);
    expect(herramientasDe(e).carga).toBe(true);
    expect(usa(con(e, true), 'carga')).toBe(true);
    const sinVariante = con(con(cambiarHerramientas(e0, { carga: false }), false), true);
    expect(usa(sinVariante, 'carga')).toBe(false);
  });
  it('sin ella no se ofrece ordenar por peso', () => {
    expect(ordenesDe(e0).map((o) => o.id)).toContain('peso');
    expect(ordenesDe(con(e0, false)).map((o) => o.id)).not.toContain('peso');
  });
});
