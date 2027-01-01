// Acciones al azar (con semilla fija) en un combate sobre el mapa: pase lo que pase, el turno es de alguien que está, nadie
// pasa de sus PV, no quedan fichas ni puestos de quien se ha ido, repetir la acción da lo mismo y deshacer lo deja como estaba.
import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { accion, aplicarAccion, type CuerpoAccion } from './acciones';
import { prepararSalvacionMuerte } from './automatizacion';
import { huella, restaurar } from './deshacer';
import { prepararDescanso } from './descanso';
import { siguienteTurno } from './iniciativa';
import { migrar } from './objetos';
import { juntar, repartir } from './tablas';
import type { Estado, PuestoIniciativa } from './tipos';

function azarDe(semilla: number) {
  let s = semilla;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; };
}
const foto = (e: Estado) => repartir(e).filter((f) => !['registro', 'peticiones', 'movimientos', 'records'].includes(f.t)).map((f) => {
  const { registroMonedas: _r, actualizada: _a, actualizado: _b, ...d } = f.d as Record<string, unknown>;
  return `${f.t} ${f.id} ${JSON.stringify(Object.entries(d).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)))}`;
}).sort();

function revisar(e: Estado, que: string) {
  const actores = new Set([...e.personajes.map((p) => p.id), ...(e.instancias ?? []).map((i) => i.id)]);
  const escenas = new Set((e.escenas ?? []).map((x) => x.id));
  // La ficha de quien se va se queda guardada, sin pintarse (fichasVivas): así deshacer la devuelve a su sitio
  for (const f of e.fichas ?? []) {
    expect(escenas.has(f.escenaId), `${que}: ficha en un mapa borrado`).toBe(true);
  }
  const ids = (e.fichas ?? []).map((f) => f.id);
  expect(new Set(ids).size, `${que}: fichas repetidas`).toBe(ids.length);
  const en = e.encuentro;
  if (en) {
    const orden = en.orden.map((x) => x.id);
    expect(new Set(orden).size, `${que}: alguien dos veces en la iniciativa`).toBe(orden.length);
    for (const id of orden) expect(actores.has(id), `${que}: en la iniciativa sin estar (${id})`).toBe(true);
    if (en.turno != null) expect(orden.includes(en.turno), `${que}: el turno es de quien no está`).toBe(true);
    // Sin turno solo si se vació el orden y se ha vuelto a llenar: «Avanzar» tiene que poder dárselo a alguien en pie
    const enPie = orden.some((id) => (e.instancias ?? []).some((i) => i.id === id && i.pvActual > 0));
    if (en.activo && en.turno == null && enPie) expect(siguienteTurno(e, en, 1), `${que}: nadie puede recibir el turno`).not.toBeNull();
    expect(en.ronda, que).toBeGreaterThanOrEqual(en.activo ? 1 : 0);
  }
  if (e.mesa?.activa) expect(escenas.has(e.mesa.activa), `${que}: el mapa puesto no existe`).toBe(true);
  for (const p of e.personajes) {
    expect(Number.isInteger(p.pvActual) && p.pvActual >= 0, `${que}: PV ${p.pvActual}`).toBe(true);
    expect((p.pvTemporales ?? 0) >= 0, `${que}: PV temporales`).toBe(true);
    const ef = (p.efectos ?? []).map((x) => x.id);
    expect(new Set(ef).size, `${que}: efectos repetidos`).toBe(ef.length);
  }
  for (const i of e.instancias ?? []) expect(Number.isInteger(i.pvActual) && i.pvActual >= 0 && i.pvActual <= i.pvMax, `${que}: PV de criatura ${i.pvActual}/${i.pvMax}`).toBe(true);
}

describe('combate al azar', () => {
  it.each([1, 2, 3, 4, 5, 6])('el turno, las fichas y los efectos cuadran siempre (semilla %i)', (semilla) => {
    const r = azarDe(semilla * 7919);
    const n = (max: number) => Math.floor(r() * max);
    const uno = <T,>(l: readonly T[]): T => l[n(l.length)];
    let e = migrar(estadoInicial()), k = 0;
    const inst = (id: string) => ({ id, criaturaId: 'c-lobo', nombre: 'Lobo', numero: 1 + n(9), pvActual: 11, pvMax: 11, condiciones: [], creada: 1 });
    e = {
      ...e, escenas: ['a', 'b'].map((id) => ({ id, nombre: id, visible: true, cuadricula: { px: 70 }, creada: 1, actualizada: 1 })) as Estado['escenas'],
      bestiario: [{ id: 'c-lobo', nombre: 'Lobo', actitud: 'agresiva', tamano: 'Mediano', ca: 13, pv: 11, habilidades: [], botin: [], creada: 1, actualizada: 1 }] as unknown as Estado['bestiario'],
      instancias: [inst('l1'), inst('l2')],
    };
    const pj = () => uno(e.personajes).id, cr = () => (e.instancias?.length ? uno(e.instancias).id : 'nadie');
    const actor = () => (r() < 0.5 ? pj() : cr());
    const ficha = () => (e.fichas?.length ? uno(e.fichas).id : 'nadie');
    const escena = () => (e.escenas?.length ? uno(e.escenas).id : 'nadie');
    const puesto = (id: string): PuestoIniciativa => ({ id, tipo: e.personajes.some((p) => p.id === id) ? 'personaje' : 'criatura', iniciativa: n(25), desempate: n(5) });
    const crear: (() => CuerpoAccion | null)[] = [
      () => ({ tipo: 'al-combate', actorIds: [actor(), actor()] }),
      () => ({ tipo: 'iniciativa', puestos: [...new Set([actor(), actor(), actor()])].map(puesto) }),
      () => ({ tipo: 'empezar-combate' }),
      () => ({ tipo: 'cambiar-turno', dir: uno([1, 1, 1, -1] as const), desde: e.encuentro?.turno ?? null }),
      () => ({ tipo: 'cambiar-turno', dir: 1, desde: e.encuentro?.turno ?? null }),
      () => ({ tipo: 'terminar-turno', actorId: e.encuentro?.turno ?? 'nadie' }),
      () => ({ tipo: 'quitar-de-iniciativa', ids: [actor()] }),
      () => (r() < 0.2 ? { tipo: 'terminar-combate' } : null),
      () => ({ tipo: 'crear-instancias', instancias: [inst(`n${++k}`)] }),
      () => ({ tipo: 'quitar-instancias', ids: [cr()] }),
      () => ({ tipo: 'retirar-derrotadas' }),
      () => ({ tipo: 'editar-instancia', instanciaId: cr(), campos: { pvMax: 1 + n(20) } }),
      () => ({ tipo: 'poner-fichas', escenaId: escena(), fichas: [{ fichaId: `f${++k}`, actorId: actor(), x: n(20), y: n(20) }] }),
      () => ({ tipo: 'poner-fichas', escenaId: escena(), fichas: [{ fichaId: `f${++k}`, actorId: actor(), x: n(20), y: n(20) }] }),
      () => ({ tipo: 'mover-fichas', movs: [{ fichaId: ficha(), x: n(20), y: n(20) }] }),
      () => ({ tipo: 'duplicar-fichas', copias: [{ fichaId: ficha(), copiaId: `i${++k}`, x: n(20), y: n(20) }] }),
      () => ({ tipo: 'quitar-fichas', fichaIds: [ficha()] }),
      () => ({ tipo: 'activar-escena', escenaId: uno([null, escena()]), personajes: [pj()] }),
      () => ({ tipo: 'duplicar-escena', escenaId: escena(), copiaId: `e${++k}` }),
      () => ((e.escenas?.length ?? 0) > 2 ? { tipo: 'borrar-escena', escenaId: escena() } : null),
      () => ({ tipo: 'cambiar-pv', personajeId: pj(), delta: n(60) - 40 }),
      () => ({ tipo: 'pv-temporales', personajeId: pj(), n: n(12) }),
      () => ({ tipo: 'agotamiento', personajeId: pj(), nivel: n(7) }),
      () => ({ tipo: 'condiciones', personajeId: pj(), anadir: [uno(['inconsciente', 'derribado', 'paralizado'])] }),
      () => ({ tipo: 'aplicar-efecto', ids: [pj(), pj()], efecto: { id: `x${++k}`, nombre: 'Bendecir', rondas: 1 + n(3) } as never }),
      () => { const p = e.personajes.find((x) => x.efectos?.length); return p ? { tipo: 'quitar-efecto', personajeId: p.id, efectoId: uno(p.efectos!).id } : null; },
      () => ({ tipo: 'terminar-concentracion', personajeId: pj() }),
      () => ({ tipo: 'gastar', actorId: actor(), recurso: uno(['accion', 'adicional', 'reaccion'] as const), gastado: r() < 0.7 }),
      () => { const x = prepararSalvacionMuerte(e, pj(), (c) => 1 + n(c)); return x.ok ? { tipo: 'salvacion-muerte', plan: x.plan } : null; },
      () => ({ tipo: 'marcar-muerte', personajeId: pj(), cambio: { [uno(['exitos', 'fallos'])]: n(4) } }),
      () => ({ tipo: 'espacio', personajeId: pj(), nivel: 1 + n(4), delta: uno([1, -1] as const) }),
      () => ({ tipo: 'dado-golpe', personajeId: pj(), caras: uno([6, 8, 10]), delta: uno([1, -1] as const) }),
      () => ({ tipo: 'pasar-tiempo', segundos: uno([6, 60, 3600]) }),
      () => ({ tipo: 'saciedad', ids: [pj()], delta: n(5) - 2 }),
      () => ({ tipo: 'descansar', plan: prepararDescanso(e, e.personajes.map((p) => p.id), uno(['corto', 'largo'] as const)) }),
      () => (e.personajes.length > 2 && r() < 0.2 ? { tipo: 'eliminar-personaje', personajeId: pj() } : null),
      () => (r() < 0.05 ? { tipo: 'eliminar-criatura', criaturaId: 'c-lobo' } : null),
    ];
    const hechas = new Map<string, number>();
    for (let i = 0; i < 260; i++) {
      const cuerpo = uno(crear)();
      if (!cuerpo) continue;
      const a = { ...accion(cuerpo, { actor: 'DM', rol: { tipo: 'dm' } }, 1e12 + i * 1000), id: `azar-${semilla}-${i}` };
      let d: Estado;
      try { d = aplicarAccion(e, a); } catch { continue; } // No valía: no cambia nada
      const que = `${i} ${JSON.stringify(cuerpo).slice(0, 200)}`;
      revisar(d, que);
      expect(foto(aplicarAccion(e, a)), `repetir ${que}`).toEqual(foto(d));
      expect(foto(juntar(repartir(d))), `en tablas ${que}`).toEqual(foto(d));
      expect(foto(restaurar(d, huella(e, d))), `deshacer ${que}`).toEqual(foto(e));
      e = d;
      hechas.set(cuerpo.tipo, (hechas.get(cuerpo.tipo) ?? 0) + 1);
    }
    if (process.env.VER) console.log([...hechas].map(([t, c]) => `${t} ${c}`).join(', '));
    expect(hechas.size).toBeGreaterThan(20);
  });
});
