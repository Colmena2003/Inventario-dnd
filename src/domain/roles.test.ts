import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import type { Tirada } from './dados';
import { migrar } from './objetos';
import { cancelarPeticion, pedirObjeto, resolverPeticion } from './peticiones';
import { masUsado, media, recordsDesdeRegistro, sumarTirada, sumarUso } from './records';
import { crearEntrada } from './registro';
import { actorDe, esAjeno, motivoSinPermiso, rolDesdeActor } from './roles';

const e0 = estadoInicial();
const [aldric, nerys] = e0.personajes;
const deAldric = e0.objetos.find((o) => o.propietario.tipo === 'personaje' && o.propietario.id === aldric.id && !o.equipadoEn)!;
const delAlijo = e0.objetos.find((o) => o.propietario.tipo === 'alijo')!;
const jugador = (id: string) => ({ tipo: 'jugador' as const, personajeId: id });

describe('roles y permisos', () => {
  it('el jugador gestiona lo suyo y el alijo, pero no lo de otro', () => {
    expect(motivoSinPermiso(e0, jugador(aldric.id), { objeto: deAldric })).toBeNull();
    expect(motivoSinPermiso(e0, jugador(aldric.id), { objeto: delAlijo })).toBeNull();
    expect(motivoSinPermiso(e0, jugador(nerys.id), { objeto: deAldric })).toMatch(/pídeselo/);
    expect(motivoSinPermiso(e0, jugador(nerys.id), { personajeId: aldric.id })).toMatch(/solo lo cambia su jugador/);
    expect(esAjeno(jugador(nerys.id), deAldric)).toBe(true);
    expect(esAjeno(jugador(nerys.id), delAlijo)).toBe(false);
  });
  it('el DM puede todo y el espectador nada', () => {
    expect(motivoSinPermiso(e0, { tipo: 'dm' }, { objeto: deAldric, personajeId: nerys.id })).toBeNull();
    expect(motivoSinPermiso(e0, { tipo: 'espectador' }, {})).toMatch(/espectador/);
    expect(motivoSinPermiso(e0, null, {})).toMatch(/Elige/);
  });
  it('el nombre de antes se convierte en rol', () => {
    expect(rolDesdeActor(e0, 'Aldric')).toEqual(jugador(aldric.id));
    expect(rolDesdeActor(e0, 'DM')).toEqual({ tipo: 'dm' });
    expect(rolDesdeActor(e0, 'Pepe')).toBeNull();
    expect(actorDe(e0, { tipo: 'espectador', nombre: 'Lucía' })).toBe('Lucía');
    expect(actorDe(e0, jugador(aldric.id))).toBe('Aldric');
  });
});

describe('peticiones de objetos', () => {
  const pedir = (e = e0) => pedirObjeto(e, { id: 'p1', objetoId: deAldric.id, destino: { propietario: { tipo: 'personaje', id: nerys.id } }, cantidad: 1, solicitante: nerys.id, autor: 'Nerys' });
  it('se pide, no se repite y al aceptar se mueve', () => {
    const e1 = pedir();
    expect(e1.peticiones![0]).toMatchObject({ estado: 'pendiente', dueno: aldric.id, objetoNombre: deAldric.nombre });
    expect(() => pedir(e1)).toThrow(/Ya has pedido/);
    const e2 = resolverPeticion(e1, 'p1', true, 'Aldric');
    expect(e2.peticiones![0].estado).toBe('aceptada');
    expect(e2.objetos.some((o) => o.nombre === deAldric.nombre && o.propietario.tipo === 'personaje' && o.propietario.id === nerys.id)).toBe(true);
    expect(() => resolverPeticion(e2, 'p1', true, 'Aldric')).toThrow(/resuelta/);
  });
  it('se puede rechazar o cancelar sin mover nada', () => {
    expect(resolverPeticion(pedir(), 'p1', false, 'Aldric').objetos).toEqual(e0.objetos);
    expect(cancelarPeticion(pedir(), 'p1').peticiones![0].estado).toBe('cancelada');
  });
  it('lo del alijo no se pide', () => {
    expect(() => pedirObjeto(e0, { objetoId: delAlijo.id, destino: { propietario: { tipo: 'alijo' } }, cantidad: 1, solicitante: nerys.id, autor: 'Nerys' })).toThrow(/alijo/);
  });
});

describe('récords', () => {
  const t = (quien: string, dados: Tirada['dados'], motivo?: string, modificador = 0): Tirada =>
    ({ id: crypto.randomUUID(), fecha: 5, quien, nombre: 'X', estilo: { color: '#ffffff', tinta: '#000000', acabado: 'mate' }, dados, modificador, motivo });
  it('cuentan críticos, máximos, unos, medias y el mayor golpe', () => {
    let r = sumarTirada(undefined, t(aldric.id, [{ tipo: 'd20', valor: 20 }], 'Espada · ataque', 5), { objeto: 'Espada' });
    r = sumarTirada(r, t(aldric.id, [{ tipo: 'd20', valor: 1 }]));
    r = sumarTirada(r, t(aldric.id, [{ tipo: 'd8', valor: 8 }, { tipo: 'd8', valor: 3 }], 'Espada · daño cortante (crítico)', 5));
    r = sumarTirada(r, t(aldric.id, [{ tipo: 'd6', valor: 2 }], 'Espada · daño cortante', 5));
    r = sumarUso(r, aldric.id, 'objeto', 'Poción de curación');
    r = sumarUso(r, aldric.id, 'objeto', 'Espada');
    const a = r[aldric.id];
    expect(a).toMatchObject({ tiradas: 4, criticos: 1, pifias: 1, ataques: 1, danoTotal: 23, mayorDano: { valor: 16 } });
    expect(a.dados.d20).toEqual({ n: 2, suma: 21, maximos: 1, unos: 1 });
    expect(a.dados.d8).toEqual({ n: 2, suma: 11, maximos: 1, unos: 0 });
    expect(media(a.dados.d20)).toBe(10.5);
    expect(masUsado(a.objetos)).toEqual({ nombre: 'Espada', n: 2 });
  });
  it('se estrenan con las tiradas del registro (no las ocultas) al migrar', () => {
    const registro = [
      crearEntrada({ autor: 'A', quien: aldric.id, tipo: 'tirada', tirada: t(aldric.id, [{ tipo: 'd20', valor: 20 }]) }),
      crearEntrada({ autor: 'A', quien: aldric.id, tipo: 'tirada', tirada: { ...t(aldric.id, [{ tipo: 'd20', valor: 20 }]), privada: true } }),
    ];
    expect(recordsDesdeRegistro(registro)[aldric.id].criticos).toBe(1);
    expect(migrar({ ...e0, version: 7, registro }).records![aldric.id].tiradas).toBe(1);
  });
});
