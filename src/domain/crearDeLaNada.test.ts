// D1 (decisión de la dueña, 2026-12-26): crear objetos o monedas que no salen de ningún sitio, solo el Máster.
// «Recuperar» de la biblioteca y el «+» de una bolsa de monedas; pasar, gastar, cambiar, juntar y repartir siguen libres.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion as aplicar, motivoAccion, type Quien } from './acciones';
import { registrarEnBiblioteca } from './biblioteca';
import { creaMonedas, CERO } from './monedas';
import { migrar } from './objetos';
import { motivoCrearDeLaNada, SOLO_DM_CREAR } from './roles';
import type { Monedas } from './tipos';

const e0 = migrar(estadoInicial());
const [a, b] = e0.personajes;
const yo: Quien = { rol: { tipo: 'jugador', personajeId: a.id }, actor: 'A' };
const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
const m = (x: Partial<Monedas>): Monedas => ({ ...CERO, ...x });
const mia = { personajeId: a.id }, otra = { personajeId: b.id };
const monedas = (cambios: { bolsa: typeof mia | 'tesoro'; delta: Monedas }[]) => ({ tipo: 'monedas' as const, cambios, descripcion: 'Prueba' });

describe('el «+» de las monedas', () => {
  it('añadir a la bolsa propia o a la común lo hace solo el Máster', () => {
    for (const bolsa of [mia, 'tesoro' as const]) {
      const c = monedas([{ bolsa, delta: m({ po: 1 }) }]);
      expect(motivoAccion(e0, accion(c, yo, 1))).toBe(SOLO_DM_CREAR);
      expect(motivoAccion(e0, accion(c, dm, 1))).toBeNull();
    }
  });
  it('el reductor tampoco lo deja a una jugadora (repetida sobre el estado nuevo)', () => {
    const c = monedas([{ bolsa: mia, delta: m({ po: 5 }) }]);
    expect(() => aplicar(e0, accion(c, yo, 1))).toThrow(SOLO_DM_CREAR);
    expect(aplicar(e0, accion(c, dm, 1)).personajes[0].monedas.po).toBe(a.monedas.po + 5);
  });
  it('pasar, gastar, cambiar a la par y juntar siguen siendo de la jugadora', () => {
    const e = { ...e0, personajes: e0.personajes.map((p) => (p.id === a.id ? { ...p, monedas: m({ po: 10, pp: 20 }) } : p)) };
    const casos = [
      monedas([{ bolsa: mia, delta: m({ po: -1 }) }, { bolsa: otra, delta: m({ po: 1 }) }]), // pasar
      monedas([{ bolsa: mia, delta: m({ po: -1 }) }]), // gastar («−»)
      monedas([{ bolsa: mia, delta: m({ po: -1, pp: 10 }) }]), // cambiar 1 po por 10 pp
      monedas([{ bolsa: mia, delta: m({ po: 2, pp: -20 }) }]), // juntar 20 pp en 2 po
      monedas([{ bolsa: 'tesoro', delta: m({ po: -2 }) }, { bolsa: mia, delta: m({ po: 1 }) }, { bolsa: otra, delta: m({ po: 1 }) }]), // repartir
    ];
    for (const c of casos) expect(motivoAccion(e, accion(c, yo, 1))).toBeNull();
  });
  it('crear se mide por el valor total, no por moneda', () => {
    expect(creaMonedas([{ delta: m({ po: -1, pp: 10 }) }])).toBe(false);
    expect(creaMonedas([{ delta: m({ po: -1, pp: 11 }) }])).toBe(true);
    expect(creaMonedas([{ delta: m({ ppt: 1 }) }, { delta: m({ po: -10 }) }])).toBe(false);
  });
});

describe('«Recuperar» de la biblioteca', () => {
  const pocion = e0.objetos.find((o) => o.propietario.tipo === 'personaje' && o.propietario.id === a.id)!;
  const e = registrarEnBiblioteca(e0, pocion.id);
  const ficha = (e.biblioteca ?? []).find((f) => f.nombre === pocion.nombre)!;
  const recuperar = { tipo: 'recuperar-ficha' as const, fichaId: ficha.id, propietario: { tipo: 'personaje' as const, id: a.id }, cantidad: 5 };
  it('una jugadora no saca copias gratis, ni para sí ni para el alijo; el Máster sí', () => {
    expect(ficha).toBeTruthy();
    expect(motivoAccion(e, accion(recuperar, yo, 1))).toBe(SOLO_DM_CREAR);
    expect(motivoAccion(e, accion({ ...recuperar, propietario: { tipo: 'alijo' } }, yo, 1))).toBe(SOLO_DM_CREAR);
    expect(() => aplicar(e, accion(recuperar, yo, 1))).toThrow(SOLO_DM_CREAR);
    const r = aplicar(e, accion(recuperar, dm, 1));
    expect(r.objetos.length).toBe(e.objetos.length + 1);
  });
  it('la pantalla pregunta lo mismo', () => {
    expect(motivoCrearDeLaNada(yo.rol)).toBe(SOLO_DM_CREAR);
    expect(motivoCrearDeLaNada({ tipo: 'espectador' })).toBe(SOLO_DM_CREAR);
    expect(motivoCrearDeLaNada(dm.rol)).toBeNull();
  });
});
