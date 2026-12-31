// Prueba de SalaTablas (la clase de verdad) con dos navegadores a la vez (dos sesiones anónimas).
// Siempre se ejecuta contra el Supabase de mentira de este PC (scripts/supabase-local: PGlite con los SQL de supabase/),
// sin nube. Contra el Supabase de verdad solo si se pide, porque crea una campaña PRUEBAxxxx (que borra al acabar):
//   PROBAR_RED=1 npx vitest run src/store/sincroTablas.red.test.ts
// Con PROBAR_RED, al acabar imprime los usuarios anónimos creados para borrarlos de auth.users.

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { arrancarSupabaseLocal, type SupabaseLocal } from '../../scripts/supabase-local/servidor';
import { estadoInicial } from '../data/semilla';
import { accion, type CuerpoAccion, type Quien } from '../domain/acciones';
import { puestoFijo } from '../domain/iniciativa';
import type { Estado } from '../domain/tipos';

const RED = !!process.env.PROBAR_RED;

function almacen() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), clear: () => m.clear(), key: () => null, length: 0 };
}

type Modulos = { sincro: typeof import('./sincro'); tablas: typeof import('./sincroTablas'); sesion: typeof import('./sesion'); mesa: typeof import('./mesa') };

/** Un «navegador»: sus propios módulos (su propia sesión anónima) y lo último que la sala le ha enseñado. */
async function navegador(): Promise<Modulos & { visto: { e?: Estado; c?: string; d?: true | string } }> {
  const almacenamiento = almacen();
  vi.stubGlobal('localStorage', almacenamiento);
  vi.stubGlobal('window', { localStorage: almacenamiento, addEventListener: () => {}, removeEventListener: () => {} });
  vi.resetModules();
  const sincro = await import('./sincro');
  const tablas = await import('./sincroTablas');
  const sesion = await import('./sesion');
  const mesa = await import('./mesa');
  expect(await sincro.asegurarSesion()).toBe(true);
  return { sincro, tablas, sesion, mesa, visto: {} };
}

const esperarQue = async (si: () => boolean, ms = 15_000) => {
  const fin = Date.now() + ms;
  while (!si() && Date.now() < fin) await new Promise((ok) => setTimeout(ok, 100));
  return si();
};

describe(`SalaTablas contra ${RED ? 'Supabase' : 'el Supabase de este PC'}, dos navegadores`, () => {
  const fingirNavegador = () => {
    vi.stubGlobal('document', { addEventListener: () => {}, removeEventListener: () => {}, visibilityState: 'visible' });
    vi.stubGlobal('window', { addEventListener: () => {}, removeEventListener: () => {} });
  };
  const usuarios: string[] = [];
  let borrar: (() => Promise<void>) | null = null;
  let local: SupabaseLocal | null = null;

  beforeAll(async () => {
    // Primero el servidor: PGlite se cree en un navegador si ya hay `window`
    if (!RED) {
      local = await arrancarSupabaseLocal();
      vi.stubEnv('VITE_SUPABASE_URL', local.url);
      vi.stubEnv('VITE_SUPABASE_ANON_KEY', local.clave);
    }
    fingirNavegador();
  }, 60_000);

  afterAll(async () => {
    await borrar?.();
    if (local) { vi.unstubAllEnvs(); vi.unstubAllGlobals(); await local.parar(); return; }
    console.log(`Borrar los usuarios de prueba: delete from auth.users where id in (${usuarios.map((u) => `'${u}'`).join(', ')});`);
  });

  it('se suman los cambios compatibles, de los incompatibles se repite uno, y lo secreto no llega', async () => {
    const base = estadoInicial();
    const [pj1, pj2] = base.personajes;
    const semilla: Estado = {
      ...base,
      registro: [{ id: 'msg-dm', fecha: Date.now(), autor: 'x', quien: pj1.id, tipo: 'mensaje', texto: 'MENSAJE-SECRETO-DM', para: 'dm' }],
      bestiario: [{ id: 'c-lich', nombre: 'Lich oculto', actitud: 'agresiva', habilidades: [], botin: [], acceso: 'ninguno', creada: 1, actualizada: 1 }],
    };

    const A = await navegador();
    usuarios.push((await A.sincro.usuarioActual())!);
    const salaA = await A.tablas.crearSala(semilla, (e, c, d) => { A.visto = { e, c, d }; }, A.sesion.migrarGuardado);
    const codigo = salaA.codigo;
    borrar = async () => { salaA.cerrar(); await A.sincro.borrarParty(codigo); };
    expect(salaA.enTablas).toBe(true);

    const B = await navegador();
    usuarios.push((await B.sincro.usuarioActual())!);
    expect(await B.sincro.elegirRolServidor(codigo, { tipo: 'jugador', personajeId: pj2.id })).toEqual({ esDm: false });
    const salaB = (await B.tablas.abrirSala(codigo, (e, c, d) => { B.visto = { e, c, d }; }, B.sesion.migrarGuardado))!;
    expect(salaB.enTablas).toBe(true);
    borrar = async () => { salaA.cerrar(); salaB.cerrar(); await A.sincro.borrarParty(codigo); };

    // Lo secreto: B (jugador) no recibe el mensaje al DM ni la criatura oculta; A (DM) sí
    expect(JSON.stringify(B.visto.e)).not.toContain('MENSAJE-SECRETO-DM');
    expect(B.visto.e?.bestiario ?? []).toHaveLength(0);
    expect(JSON.stringify(A.visto.e)).toContain('MENSAJE-SECRETO-DM');

    const qa: Quien = { rol: { tipo: 'dm' }, actor: 'DM' };
    const qb: Quien = { rol: { tipo: 'jugador', personajeId: pj2.id }, actor: pj2.nombre };
    const hacer = (s: typeof salaA, q: Quien, c: CuerpoAccion) => s.aplicar(accion(c, q));
    const pj = (e: Estado | undefined, id: string) => e?.personajes.find((p) => p.id === id);
    const pv1 = pj(A.visto.e, pj1.id)!.pvActual;
    const pv2 = pj(A.visto.e, pj2.id)!.pvActual;

    // Compatibles, a la vez
    hacer(salaA, qa, { tipo: 'cambiar-pv', personajeId: pj1.id, delta: -3 });
    hacer(salaB, qb, { tipo: 'cambiar-pv', personajeId: pj2.id, delta: -2 });
    // Incompatibles (la misma fila), a la vez
    hacer(salaA, qa, { tipo: 'condiciones', personajeId: pj2.id, anadir: ['Cegado'] });
    hacer(salaB, qb, { tipo: 'condiciones', personajeId: pj2.id, anadir: ['Envenenado'] });
    await esperarQue(() => !salaA.porEnviar && !salaB.porEnviar);
    salaA.refrescar();
    salaB.refrescar();
    const igual = (e?: Estado) => pj(e, pj1.id)?.pvActual === pv1 - 3 && pj(e, pj2.id)?.pvActual === pv2 - 2
      && pj(e, pj2.id)?.condiciones.filter((c) => c === 'Cegado' || c === 'Envenenado').length === 2;
    expect(await esperarQue(() => igual(A.visto.e) && igual(B.visto.e))).toBe(true);

    // Recién creada, la sala de A no ha perdido su canal (crearSala): cada cambio le llega al otro al momento, sin
    // refrescar (la comprobación de respaldo es cada 15 s)
    hacer(salaA, qa, { tipo: 'cambiar-pv', personajeId: pj1.id, delta: -1 });
    expect(await esperarQue(() => pj(B.visto.e, pj1.id)?.pvActual === pv1 - 4, 3000)).toBe(true);
    hacer(salaB, qb, { tipo: 'cambiar-pv', personajeId: pj2.id, delta: -1 });
    expect(await esperarQue(() => pj(A.visto.e, pj2.id)?.pvActual === pv2 - 3, 3000)).toBe(true);

    // Un jugador que intenta lo del DM: la sala la descarta y dice por qué (el reductor ya no la deja)
    hacer(salaB, qb, { tipo: 'edicion', edicion: '2024' });
    expect(await esperarQue(() => typeof B.visto.d === 'string')).toBe(true);
    expect(B.visto.d).toMatch(/Solo el DM/);

    // A1.6: presencia (los dos se ven conectados) y canal efímero (lo que escribe uno le llega al otro, sin guardarse)
    const presA = { n: 0 };
    const presB = { n: 0, nombres: [] as string[] };
    const efB: unknown[] = [];
    // Cada canal usa el cliente de su «navegador» (sus módulos, su sesión)
    const canalA = new A.mesa.CanalMesa(codigo, { usuario: usuarios[0], nombre: 'DM', rol: 'dm', escena: null, desde: 1 }, (l) => { presA.n = l.length; }, () => {});
    const canalB = new B.mesa.CanalMesa(codigo, { usuario: usuarios[1], nombre: 'Ysolde', rol: 'jugador', personajeId: pj2.id, escena: null, desde: 2 },
      (l) => { presB.n = l.length; presB.nombres = l.map((p) => p.nombre); }, (e) => efB.push(e));
    expect(await esperarQue(() => presA.n === 2 && presB.n === 2)).toBe(true);
    expect(presB.nombres).toEqual(['DM', 'Ysolde']);
    canalA.efimero({ tipo: 'escribiendo', quien: 'dm', nombre: 'DM' });
    expect(await esperarQue(() => efB.length === 1)).toBe(true);
    canalB.cerrar(codigo);
    expect(await esperarQue(() => presA.n === 1)).toBe(true);
    canalA.cerrar(codigo);
  }, 60_000);
  // Auditoría jugable 2026-12-26: dos jugadoras pulsan «Tirar iniciativa» a la vez. El servidor veía el permiso de la
  // segunda contra el encuentro ya cambiado por la primera («Solo el DM lleva la iniciativa…», 42501) antes de decir que
  // era un choque de versiones, y su tirada se perdía. Ahora se baja lo nuevo y se repite encima.
  it('dos jugadoras tiran la iniciativa a la vez y entran las dos', async () => {
    const base = estadoInicial();
    const [, pj2, pj3] = base.personajes;
    const A = await navegador();
    usuarios.push((await A.sincro.usuarioActual())!);
    const salaA = await A.tablas.crearSala(base, (e, c, d) => { A.visto = { e, c, d }; }, A.sesion.migrarGuardado);
    const codigo = salaA.codigo;
    const B = await navegador();
    usuarios.push((await B.sincro.usuarioActual())!);
    expect(await B.sincro.elegirRolServidor(codigo, { tipo: 'jugador', personajeId: pj2.id })).toEqual({ esDm: false });
    const salaB = (await B.tablas.abrirSala(codigo, (e, c, d) => { B.visto = { e, c, d }; }, B.sesion.migrarGuardado))!;
    const C = await navegador();
    usuarios.push((await C.sincro.usuarioActual())!);
    expect(await C.sincro.elegirRolServidor(codigo, { tipo: 'jugador', personajeId: pj3.id })).toEqual({ esDm: false });
    const salaC = (await C.tablas.abrirSala(codigo, (e, c, d) => { C.visto = { e, c, d }; }, C.sesion.migrarGuardado))!;
    borrar = async () => { salaA.cerrar(); salaB.cerrar(); salaC.cerrar(); await A.sincro.borrarParty(codigo); };

    salaA.aplicar(accion({ tipo: 'al-combate', actorIds: [pj2.id, pj3.id] }, { rol: { tipo: 'dm' }, actor: 'DM' }));
    await esperarQue(() => !salaA.porEnviar);
    salaB.refrescar();
    salaC.refrescar();
    expect(await esperarQue(() => !!B.visto.e?.encuentro && !!C.visto.e?.encuentro)).toBe(true);

    const tirar = (s: typeof salaB, e: Estado, id: string, n: number) => s.aplicar(accion(
      { tipo: 'iniciativa', puestos: [puestoFijo(e, id, n, undefined, 'jugador')!], siFalta: true },
      { rol: { tipo: 'jugador', personajeId: id }, actor: id },
    ));
    tirar(salaB, B.visto.e!, pj2.id, 15);
    tirar(salaC, C.visto.e!, pj3.id, 12);
    await esperarQue(() => !salaB.porEnviar && !salaC.porEnviar);
    expect(B.visto.d).toBeUndefined();
    expect(C.visto.d).toBeUndefined();
    salaA.refrescar();
    const dos = (e?: Estado) => [pj2.id, pj3.id].every((id) => e?.encuentro?.orden.some((p) => p.id === id));
    expect(await esperarQue(() => dos(A.visto.e))).toBe(true);
  }, 60_000);
});
