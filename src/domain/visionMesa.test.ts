import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { fichasParaVer } from './fichasVista';
import type { Muro } from './muros';
import { migrar } from './objetos';
import type { Estado } from './tipos';
import { campoMesa, casillasVistas, cruzaMuro, juntarExploradas, mismoCampo, recortarCono, recortarRadio, visionDe } from './visionMesa';
import { fichasVivas } from './fichas';
import { escena } from './escenas';

const caja = { x0: 0, y0: 0, x1: 20, y1: 20 };
/** Un muro vertical en x = 5, de y = 0 a y = 10, con una puerta debajo (de y = 10 a 12). */
const pared: Muro = { id: 'm1', p: [5, 0, 5, 10] };
const puerta: Muro = { id: 'p1', p: [5, 10, 5, 12], puerta: 'puerta' };
const cierre: Muro = { id: 'm2', p: [5, 12, 5, 20] };

describe('visión en la mesa: fichas, ojos y muros', () => {
  const e0: Estado = migrar(estadoInicial());
  const [pj1, pj2] = e0.personajes;
  const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
  const jug: Quien = { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: 'Uno' };
  const hacer = (e: Estado, c: CuerpoAccion, q = dm) => aplicarAccion(e, accion(c, q, 1000));
  let base = hacer(e0, { tipo: 'crear-escena', escenaId: 'a', nombre: 'Cripta', visible: true });
  base = hacer(base, { tipo: 'poner-muros', escenaId: 'a', muros: [pared, puerta, cierre] });
  base = hacer(base, { tipo: 'activar-escena', escenaId: 'a' });
  // Uno a cada lado del muro
  base = hacer(base, { tipo: 'poner-fichas', escenaId: 'a', fichas: [{ fichaId: 'f1', actorId: pj1.id, x: 2, y: 2 }, { fichaId: 'f2', actorId: pj2.id, x: 8, y: 2 }] });
  const conVision = hacer(base, { tipo: 'editar-escena', escenaId: 'a', cambios: { vision: {} } });
  const mover = (e: Estado, x: number, y: number, ruta?: { x: number; y: number }[]) =>
    motivoAccion(e, { tipo: 'mover-fichas', movs: [{ fichaId: 'f1', x, y, ...(ruta ? { ruta } : {}) }], quien: jug });

  it('los muros paran a los jugadores, también sin la visión encendida; el Máster los atraviesa', () => {
    expect(mover(base, 8, 4)).toBe('Hay un muro en medio');
    expect(motivoAccion(base, { tipo: 'mover-fichas', movs: [{ fichaId: 'f1', x: 8, y: 4 }], quien: dm })).toBeNull();
    // Rodeándolo por la puerta abierta (con la ruta), sí
    const abierta = hacer(base, { tipo: 'puerta', escenaId: 'a', muroId: 'p1', abierta: true }, jug);
    expect(mover(abierta, 8, 10, [{ x: 2, y: 10 }])).toBeNull();
    // Por la puerta cerrada, no
    expect(mover(base, 8, 10, [{ x: 2, y: 10 }])).toBe('Hay un muro en medio');
    // Sin cruzar nada, sí
    expect(mover(base, 3, 7)).toBeNull();
    const f1 = fichasVivas(base, 'a').find((f) => f.id === 'f1')!;
    expect(cruzaMuro(base, f1, { x: 4, y: 2 })).toBe(false);
    expect(cruzaMuro(base, f1, { x: 5, y: 2 })).toBe(true);
  });

  it('sin la visión encendida no hay campo y se ve todo', () => {
    expect(visionDe(escena(base, 'a'))).toBeNull();
    expect(campoMesa(base, 'a', { esDm: false, personajes: [pj1.id] }, caja)).toBeNull();
    expect(fichasParaVer(base, 'a', { esDm: false, personajes: [pj1.id] }, null).map((v) => v.ficha.id).sort()).toEqual(['f1', 'f2']);
  });

  it('un jugador ve por su ficha; con la visión compartida, por las de todo el grupo; el Máster, por todas', () => {
    const suyo = campoMesa(conVision, 'a', { esDm: false, personajes: [pj1.id] }, caja)!;
    expect(suyo.ojos.map((o) => o.actorId)).toEqual([pj1.id]);
    expect(suyo.ambiente).toBe('brillante');
    const delMaster = campoMesa(conVision, 'a', { esDm: true, personajes: [] }, caja)!;
    expect(delMaster.ojos.map((o) => o.actorId).sort()).toEqual([pj1.id, pj2.id].sort());
    const compartida = hacer(conVision, { tipo: 'editar-escena', escenaId: 'a', cambios: { vision: { compartida: true } } });
    expect(campoMesa(compartida, 'a', { esDm: false, personajes: [pj1.id] }, caja)!.ojos).toHaveLength(2);
    // Se apaga con compartida: false
    const otraVez = hacer(compartida, { tipo: 'editar-escena', escenaId: 'a', cambios: { vision: { compartida: false } } });
    expect(escena(otraVez, 'a')!.vision).toEqual({});
  });

  it('al jugador no se le pinta la ficha que hay detrás del muro; la suya, siempre; al Máster, todas', () => {
    const quien = { esDm: false, personajes: [pj1.id] };
    const campo = campoMesa(conVision, 'a', quien, caja);
    expect(fichasParaVer(conVision, 'a', quien, campo).map((v) => v.ficha.id)).toEqual(['f1']);
    // Con la puerta abierta, la ve por el hueco si están en línea
    let e = hacer(conVision, { tipo: 'mover-fichas', movs: [{ fichaId: 'f1', x: 2, y: 10 }, { fichaId: 'f2', x: 8, y: 10 }] });
    e = hacer(e, { tipo: 'puerta', escenaId: 'a', muroId: 'p1', abierta: true });
    expect(fichasParaVer(e, 'a', quien, campoMesa(e, 'a', quien, caja)).map((v) => v.ficha.id).sort()).toEqual(['f1', 'f2']);
    const dmVe = { esDm: true, personajes: [] };
    expect(fichasParaVer(conVision, 'a', dmVe, campoMesa(conVision, 'a', dmVe, caja))).toHaveLength(2);
  });

  it('de noche, solo se ve lo que alumbra una luz', () => {
    let e = hacer(conVision, { tipo: 'editar-escena', escenaId: 'a', cambios: { vision: { ambiente: 'oscuridad' } } });
    e = hacer(e, { tipo: 'mover-fichas', movs: [{ fichaId: 'f2', x: 2, y: 15 }] });
    const quien = { esDm: false, personajes: [pj1.id] };
    const oscuras = campoMesa(e, 'a', quien, caja)!;
    expect(oscuras.ambiente).toBe('oscuridad');
    // pj2 queda a 13 casillas en la oscuridad: no se ve
    expect(fichasParaVer(e, 'a', quien, oscuras).map((v) => v.ficha.id)).toEqual(['f1']);
    e = hacer(e, { tipo: 'poner-luces', escenaId: 'a', luces: [{ id: 'h', x: 2.5, y: 15.5, brillante: 10, tenue: 20 }] });
    expect(fichasParaVer(e, 'a', quien, campoMesa(e, 'a', quien, caja)).map((v) => v.ficha.id).sort()).toEqual(['f1', 'f2']);
  });

  it('lo explorado: las casillas que se ven ahora, sin repetir', () => {
    const quien = { esDm: false, personajes: [pj1.id] };
    const campo = campoMesa(conVision, 'a', quien, caja)!;
    const vistas = casillasVistas(campo, visionDe(escena(conVision, 'a'))!, caja);
    expect(vistas).toContain('2,2');
    expect(vistas).toContain('4,9');
    expect(vistas).not.toContain('8,2');
    const s = juntarExploradas(new Set(['2,2']), vistas)!;
    expect(s.size).toBe(vistas.length);
    expect(juntarExploradas(s, vistas)).toBeNull();
  });
});

describe('formas de la luz', () => {
  const o = { x: 0, y: 0 };
  const cuadrado = [-10, -10, 10, -10, 10, 10, -10, 10];
  it('recorta un polígono a un radio', () => {
    expect(recortarRadio(cuadrado, o, 2).map((n) => Math.round(Math.abs(n) * 1000) / 1000)).toEqual(Array(8).fill(1.414));
    expect(recortarRadio([1, 0, 0, 1], o, 5)).toEqual([1, 0, 0, 1]);
  });
  it('y a un cono: el foco y las esquinas de dentro', () => {
    // Hacia la derecha (de −45° a 45°): las dos esquinas de la derecha
    expect(recortarCono(cuadrado, o, [-Math.PI / 4 - 0.01, Math.PI / 4 + 0.01])).toEqual([0, 0, 10, -10, 10, 10]);
  });
});

describe('visión en la mesa: el campo no cambia si no cambia nada que se vea', () => {
  const e0: Estado = migrar(estadoInicial());
  const [pj1] = e0.personajes;
  const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
  const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm, 1000));
  let base = hacer(e0, { tipo: 'crear-escena', escenaId: 'a', nombre: 'Cripta', visible: true });
  base = hacer(base, { tipo: 'poner-muros', escenaId: 'a', muros: [pared, puerta, cierre] });
  base = hacer(base, { tipo: 'activar-escena', escenaId: 'a' });
  base = hacer(base, { tipo: 'poner-fichas', escenaId: 'a', fichas: [{ fichaId: 'f1', actorId: pj1.id, x: 2, y: 2 }] });
  base = hacer(base, { tipo: 'editar-escena', escenaId: 'a', cambios: { vision: {} } });
  const quien = { esDm: false, personajes: [pj1.id] };
  const antes = campoMesa(base, 'a', quien, caja);

  it('con otra cosa cambiada, o el estado copiado entero (como llega del servidor), es el mismo campo', () => {
    const otra = hacer(base, { tipo: 'crear-escena', escenaId: 'b', nombre: 'Otra', visible: true });
    expect(mismoCampo(antes, campoMesa(otra, 'a', quien, caja))).toBe(true);
    expect(mismoCampo(antes, campoMesa(JSON.parse(JSON.stringify(base)) as Estado, 'a', quien, caja))).toBe(true);
  });

  it('al mover la ficha o abrir la puerta, ya es otro', () => {
    const movida = hacer(base, { tipo: 'mover-fichas', movs: [{ fichaId: 'f1', x: 3, y: 2 }] });
    expect(mismoCampo(antes, campoMesa(movida, 'a', quien, caja))).toBe(false);
    const abierta = hacer(base, { tipo: 'puerta', escenaId: 'a', muroId: 'p1', abierta: true });
    expect(mismoCampo(antes, campoMesa(abierta, 'a', quien, caja))).toBe(false);
    expect(mismoCampo(antes, null)).toBe(false);
    expect(mismoCampo(null, null)).toBe(true);
  });
});
