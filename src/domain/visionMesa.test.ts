import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, motivoAccion, type CuerpoAccion, type Quien } from './acciones';
import { fichasParaVer } from './fichasVista';
import type { Muro } from './muros';
import { migrar } from './objetos';
import type { Estado } from './tipos';
import { campoMesa, casillasVistas, cruzaMuro, juntarExploradas, mascaraVision, mismoCampo, recortarCono, recortarRadio, veA, veloExplorado, visionDe } from './visionMesa';
import { contraObjetivo } from './apuntar';
import { aLaVistaDe } from './esconderse';
import { fichasVivas } from './fichas';
import { encenderVision, escena } from './escenas';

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

  it('la luz que arrastra el Máster alumbra ya donde va, sin tocar la guardada', () => {
    const e = hacer(conVision, { tipo: 'poner-luces', escenaId: 'a', luces: [{ id: 'h', x: 2, y: 15, brillante: 10, tenue: 20 }] });
    const quien = { esDm: true, personajes: [] };
    expect(campoMesa(e, 'a', quien, caja, { id: 'h', p: { x: 8.3, y: 4 } })!.luces[0].o).toEqual({ x: 8.3, y: 4 });
    expect(campoMesa(e, 'a', quien, caja)!.luces[0].o).toEqual({ x: 2, y: 15 });
  });

  it('una antorcha al otro lado del muro no alumbra ni un punto de los que ve el jugador', () => {
    let e = hacer(conVision, { tipo: 'editar-escena', escenaId: 'a', cambios: { vision: { ambiente: 'oscuridad' } } });
    e = hacer(e, { tipo: 'poner-luces', escenaId: 'a', luces: [{ id: 'h', x: 6, y: 3, brillante: 20, tenue: 40 }] });
    const quien = { esDm: false, personajes: [pj1.id] };
    const campo = campoMesa(e, 'a', quien, caja)!;
    expect(casillasVistas(campo, visionDe(escena(e, 'a'))!, caja).filter((k) => Number(k.split(',')[0]) >= 5)).toEqual([]);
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

describe('encender la visión ya con su luz (D-1)', () => {
  const e0: Estado = migrar(estadoInicial());
  const [pj1] = e0.personajes;
  const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
  const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm, 1000));
  let base = hacer(e0, { tipo: 'crear-escena', escenaId: 'a', nombre: 'Cueva', visible: true });
  base = hacer(base, { tipo: 'activar-escena', escenaId: 'a' });
  base = hacer(base, { tipo: 'poner-fichas', escenaId: 'a', fichas: [{ fichaId: 'f1', actorId: pj1.id, x: 2, y: 2 }] });
  const quien = { esDm: false, personajes: [pj1.id] };
  const exploradas = (e: Estado) => casillasVistas(campoMesa(e, 'a', quien, caja)!, visionDe(escena(e, 'a'))!, caja).length;

  it('una sola acción: la escena pasa de sin visión a visión a oscuras, sin pasar por la luz del día', () => {
    const r = hacer(base, { tipo: 'editar-escena', escenaId: 'a', cambios: encenderVision('oscuridad') });
    expect(escena(base, 'a')!.vision).toBeUndefined();
    expect(escena(r, 'a')!.vision).toEqual({ ambiente: 'oscuridad' });
    expect(visionDe(escena(r, 'a'))!.ambiente).toBe('oscuridad');
    // La luz del día, la de siempre, no se guarda: encendida sin más
    expect(escena(hacer(base, { tipo: 'editar-escena', escenaId: 'a', cambios: encenderVision('dia') }), 'a')!.vision).toEqual({});
    expect(escena(hacer(base, { tipo: 'editar-escena', escenaId: 'a', cambios: encenderVision('reloj') }), 'a')!.vision).toEqual({ ambiente: 'reloj' });
  });

  it('lo explorado al encenderla a oscuras es mucho menos que a pleno día: no se llena el mapa', () => {
    const oscura = exploradas(hacer(base, { tipo: 'editar-escena', escenaId: 'a', cambios: encenderVision('oscuridad') }));
    const dia = exploradas(hacer(base, { tipo: 'editar-escena', escenaId: 'a', cambios: encenderVision('dia') }));
    expect(dia).toBeGreaterThan(300);
    expect(oscura).toBeLessThan(dia / 4);
  });
});

describe('la luz al otro lado del muro', () => {
  it('lo explorado que no se ve queda siempre igual de tenue, haya la luz que haya; de noche, más oscuro que lo que se ve', () => {
    const total = (oscuro: number) => 1 - (1 - oscuro) * (1 - veloExplorado(oscuro));
    expect(total(0)).toBeCloseTo(0.72);
    expect(total(0.5)).toBeCloseTo(0.72);
    expect(total(0.9)).toBeCloseTo(0.94);
    expect(veloExplorado(1)).toBe(0.4);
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

describe('visión en la mesa: quién ve a quién, para las reglas', () => {
  const e0: Estado = migrar(estadoInicial());
  const aldric = e0.personajes.find((p) => /Aldric/.test(p.nombre))!; // sin visión en la oscuridad
  const nerys = e0.personajes.find((p) => /Nerys/.test(p.nombre))!; // visión en la oscuridad 60 pies
  const dm: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
  const hacer = (e: Estado, c: CuerpoAccion) => aplicarAccion(e, accion(c, dm, 1000));
  let base = hacer(e0, { tipo: 'crear-escena', escenaId: 'a', nombre: 'Cripta', visible: true });
  base = hacer(base, { tipo: 'activar-escena', escenaId: 'a' });
  // A cuatro casillas (20 pies), sin muros en medio
  base = hacer(base, { tipo: 'poner-fichas', escenaId: 'a', fichas: [{ fichaId: 'fa', actorId: aldric.id, x: 2, y: 2 }, { fichaId: 'fn', actorId: nerys.id, x: 6, y: 2 }] });
  const noche = hacer(base, { tipo: 'editar-escena', escenaId: 'a', cambios: { vision: { ambiente: 'oscuridad' } } });

  it('sin la visión encendida no se sabe y no cambia nada al atacar', () => {
    expect(veA(base, aldric.id, nerys.id)).toBeNull();
    const c = contraObjetivo(base, nerys.id, { cac: false, atacante: aldric.id });
    expect([...c.vent, ...c.desv].filter((t) => /ve/.test(t))).toEqual([]);
  });

  it('de noche, quien tiene visión en la oscuridad ve al otro y el otro no', () => {
    expect(veA(noche, nerys.id, aldric.id)).toBe(true);
    expect(veA(noche, aldric.id, nerys.id)).toBe(false);
    // Aldric ataca sin ver: desventaja. Nerys ataca a quien no la ve: ventaja
    const deAldric = contraObjetivo(noche, nerys.id, { cac: false, atacante: aldric.id });
    expect(deAldric.desv).toContain(`no ve a ${nerys.nombre}`);
    expect(deAldric.vent.some((t) => /no le ve/.test(t))).toBe(false);
    const deNerys = contraObjetivo(noche, aldric.id, { cac: false, atacante: nerys.id });
    expect(deNerys.vent).toContain(`${aldric.nombre} no le ve`);
    expect(deNerys.desv.some((t) => /no ve a/.test(t))).toBe(false);
  });

  it('con una luz encima de Nerys, Aldric ya la ve; un muro en medio, de día, los tapa a los dos', () => {
    const luz = hacer(noche, { tipo: 'poner-luces', escenaId: 'a', luces: [{ id: 'l', x: 6.5, y: 2.5, brillante: 10, tenue: 20 }] });
    expect(veA(luz, aldric.id, nerys.id)).toBe(true);
    let muro = hacer(base, { tipo: 'editar-escena', escenaId: 'a', cambios: { vision: {} } });
    muro = hacer(muro, { tipo: 'poner-muros', escenaId: 'a', muros: [{ id: 'm', p: [5, 0, 5, 10] }] });
    expect(veA(muro, aldric.id, nerys.id)).toBe(false);
    expect(veA(muro, nerys.id, aldric.id)).toBe(false);
    // Al estar los dos sin verse, la ventaja y la desventaja se anulan
    const c = contraObjetivo(muro, nerys.id, { cac: false, atacante: aldric.id });
    expect(c.desv).toContain(`no ve a ${nerys.nombre}`);
    expect(c.vent).toContain(`${nerys.nombre} no le ve`);
  });

  it('esconderse: sin la visión encendida no se avisa de nadie', () => {
    expect(aLaVistaDe(base, aldric.id)).toEqual([]);
  });
});

describe('la máscara de lo que ve un jugador (fichas medio a oscuras)', () => {
  const g = { px: 50, ox: 0, oy: 0 }, mundo = { ancho: 1000, alto: 1000 };
  const ojo = { actorId: 'a', o: { x: 2, y: 2 }, vista: [0, 0, 10, 0, 10, 10, 0, 10], temblor: 0 };
  it('de día deja ver todo lo que alcanzan los ojos, recortado por los muros', () => {
    const svg = mascaraVision({ ambiente: 'brillante', luces: [], ojos: [ojo] }, g, mundo, 100);
    expect(svg).toContain('<clipPath id="v0"');
    expect(svg).toMatch(/<g clip-path="url\(#v0\)"><rect [^>]*fill="white"\/><\/g>/);
  });
  it('de noche, solo las luces, la visión en la oscuridad y el sentido de la vibración', () => {
    const luz = { id: 'l', o: { x: 2, y: 2 }, brillante: 1, tenue: 2, zona: [0, 0, 4, 0, 4, 4, 0, 4] };
    const svg = mascaraVision({ ambiente: 'oscuridad', luces: [luz], ojos: [{ ...ojo, oscuridad: [1, 1, 3, 1, 3, 3], temblor: 3 }] }, g, mundo, 100);
    expect(svg).not.toMatch(/<g clip-path="url\(#v0\)"><rect/);
    expect(svg).toContain('<polygon points="0 0 200 0 200 200 0 200" fill="white"/>');
    expect(svg).toContain('<polygon points="50 50 150 50 150 150" fill="white"/>');
    expect(svg).toContain('<circle cx="100" cy="100" r="150" fill="white"/>');
    // Sin ojos, no ve nada
    expect(mascaraVision({ ambiente: 'oscuridad', luces: [luz], ojos: [] }, g, mundo, 100)).not.toContain('fill="white"/></g>');
  });
});
