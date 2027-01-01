// Prueba contra Supabase de una campaña en tablas (A1.5) con dos o tres clientes a la vez: usuarios anónimos de usar y
// tirar y una campaña PRUEBAxxxx que se borra al acabar. No toca ninguna campaña existente.
//   npx tsx scripts/probar-tablas.ts
// Comprueba: que lo secreto no llega a quien no debe (mirando el JSON que devuelve el servidor, no la pantalla), que dos
// cambios compatibles se suman, que de dos incompatibles gana uno y el otro se repite sin duplicar, los permisos de
// jugador, espectador y quien no es miembro, que reenviar una acción no la guarda dos veces y las criaturas en combate
// (solo el DM las mete, cambia y saca; la escondida no le llega a nadie más) y la iniciativa y los turnos (el jugador
// solo pone su iniciativa y termina su turno) y el diario (lo del DM no le llega a nadie más).
// Al final imprime los usuarios creados: hay que borrarlos de auth.users (no se puede desde la clave pública).
//   npx tsx scripts/probar-tablas.ts --local   → lo mismo sin nube, contra scripts/supabase-local (PGlite en este PC).

import { objetoDeFicha } from '../src/domain/cosasMapa';
import { existsSync, readFileSync } from 'node:fs';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { estadoInicial } from '../src/data/semilla';
import { accion, aplicarAccion, type CuerpoAccion, type Quien } from '../src/domain/acciones';
import { crearEntrada } from '../src/domain/registro';
import { sincronizarBiblioteca } from '../src/domain/biblioteca';
import { repararContenedores } from '../src/domain/contenedores';
import { prepararInstancias } from '../src/domain/encuentro';
import { ordenVisible, puestoFijo } from '../src/domain/iniciativa';
import { migrar } from '../src/domain/objetos';
import { idSecretoTiradas, prepararTiradaTienda } from '../src/domain/tiradasTienda';
import { cambiosDeAccion, clave, completar, conCambio, juntar, type FilaGuardada, type NombreTabla } from '../src/domain/tablas';
import type { Estado } from '../src/domain/tipos';

const LOCAL = process.argv.includes('--local');
const local = LOCAL ? await (await import('./supabase-local/servidor')).arrancarSupabaseLocal() : null;
const archivoEnv = new URL('../.env', import.meta.url);
const env: Record<string, string> = local ? { VITE_SUPABASE_URL: local.url, VITE_SUPABASE_ANON_KEY: local.clave }
  : existsSync(archivoEnv) ? Object.fromEntries(readFileSync(archivoEnv, 'utf8').split(/\r?\n/).filter((l) => l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()])) : {};
const URL_ = env.VITE_SUPABASE_URL;
const CLAVE = env.VITE_SUPABASE_ANON_KEY;
if (!URL_ || !CLAVE) throw new Error('Sin .env: usa --local para probar contra el servidor de este PC.');
const preparar = (e: Estado) => sincronizarBiblioteca(repararContenedores(migrar(e)));

let fallos = 0;
function comprobar(nombre: string, ok: boolean, detalle = '') {
  if (!ok) fallos++;
  console.log(`${ok ? 'OK   ' : 'FALLA'} ${nombre}${detalle && !ok ? ` — ${detalle}` : ''}`);
}

type FilaS = { t: NombreTabla; id: string; v: number; d: Record<string, unknown>; o?: number; s?: string; para?: string; quien?: string; acceso?: string };
type Lote = { version: number; filas: FilaS[]; borradas?: { t: NombreTabla; id: string }[] };

class Cliente {
  filas = new Map<string, FilaGuardada>();
  version = 0;
  ultimoJson = '';
  constructor(readonly nombre: string, readonly sb: SupabaseClient, readonly usuario: string, public quien: Quien) {}
  get estado() { return preparar(juntar([...this.filas.values()].map((x) => x.f))); }
  private poner(l: Lote, todo: boolean) {
    if (todo) this.filas.clear();
    // Como la app (guardada en sincroTablas.ts): lo que llega limitado se completa también en lo guardado
    for (const f of l.filas) this.filas.set(clave(f.t, f.id), { v: f.v, f: completar({ t: f.t, id: f.id, d: f.d, o: f.o ?? null, s: f.s ?? null, para: f.para ?? null, quien: f.quien ?? null, acceso: f.acceso ?? null }) });
    for (const b of l.borradas ?? []) this.filas.delete(clave(b.t, b.id));
    this.version = Math.max(todo ? 0 : this.version, l.version);
  }
  async leer(codigo: string) {
    const { data, error } = await this.sb.rpc('leer_tablas', { p_id: codigo });
    if (error) throw error;
    this.ultimoJson = JSON.stringify(data);
    this.poner(data as Lote, true);
  }
  async bajar(codigo: string) {
    const { data, error } = await this.sb.rpc('cambios_tablas', { p_id: codigo, p_desde: this.version });
    if (error) throw error;
    this.poner(data as Lote, false);
  }
  /** Prepara la acción sobre lo que este cliente ve ahora y devuelve la llamada para mandarla. */
  preparar(codigo: string, c: CuerpoAccion, a = accion(c, this.quien)) {
    const base = this.estado, nuevo = aplicarAccion(base, a);
    const cambios = cambiosDeAccion(this.filas, base, nuevo, a);
    return { a, cambios, enviar: () => this.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: a.id, tipo: a.tipo }, p_cambios: cambios }) };
  }
  /** Como la app: manda y, si hay conflicto, baja lo nuevo y la repite encima. */
  async hacer(codigo: string, c: CuerpoAccion, a = accion(c, this.quien)): Promise<{ ok: boolean; intentos: number; error?: string; ya?: boolean }> {
    for (let i = 1; i <= 4; i++) {
      const p = this.preparar(codigo, c, a);
      const { data, error } = await p.enviar();
      if (error) return { ok: false, intentos: i, error: `${error.code}: ${error.message}` };
      const r = data as { ok: boolean; ya?: boolean; version: number; filas?: { t: NombreTabla; id: string; v: number }[] };
      if (r.ok) {
        if (!r.ya) {
          const vs = new Map((r.filas ?? []).map((f) => [clave(f.t, f.id), f.v]));
          for (const x of p.cambios) {
            const k = clave(x.t, x.id);
            const f = conCambio(this.filas.get(k)?.f, x);
            if (f) this.filas.set(k, { f, v: vs.get(k)! }); else this.filas.delete(k);
          }
        }
        await this.bajar(codigo);
        return { ok: true, intentos: i, ya: r.ya };
      }
      await this.bajar(codigo);
    }
    return { ok: false, intentos: 4, error: 'demasiados conflictos' };
  }
}

async function anonimo(nombre: string, quien: Quien) {
  const sb = createClient(URL_, CLAVE, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sb.auth.signInAnonymously();
  if (error || !data.user) throw new Error(`No se pudo crear el usuario anónimo: ${error?.message}`);
  return new Cliente(nombre, sb, data.user.id, quien);
}

async function main() {
  const codigo = `PRUEBA${Math.random().toString(36).slice(2, 6).toUpperCase().replace(/[^A-Z0-9]/g, 'X')}`;
  // Pruebas en el servidor: siempre con nombres de princesas Disney (CLAUDE.md), nunca los de la semilla
  // (antes de preparar: la biblioteca apunta el nombre del último dueño de cada objeto)
  const semilla = estadoInicial();
  const princesas = ['Rapunzel', 'Mulán', 'Bella', 'Jasmine'];
  const base: Estado = preparar({ ...semilla, party: { ...semilla.party, nombre: 'Prueba Rapunzel' },
    personajes: semilla.personajes.map((p, i) => ({ ...p, nombre: princesas[i] ?? `Princesa ${i + 1}` })) });
  const [pj1, pj2] = base.personajes;
  // Lo secreto que se siembra: una bolsa privada de pj2 con algo dentro, un mensaje privado de pj1 al DM, criaturas
  // ocultas y limitadas, y notas del DM
  const [o1, o2] = base.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === pj2.id && !o.dentroDe);
  const estado: Estado = {
    ...base,
    objetos: base.objetos.map((o) => (o.id === o1.id ? { ...o, nombre: 'Zurrón', contenedor: {}, equipadoEn: null, privadaPara: pj2.id }
      : o.id === o2.id ? { ...o, nombre: 'Carta secreta de Ysolde', dentroDe: o1.id, equipadoEn: null } : o)),
    // Notas del DM en un personaje (columna `dm` de e_personajes): el resumen de campañas no las da
    personajes: base.personajes.map((p, i) => (i === 0 ? { ...p, notasDm: 'NOTA-DM-PJ' } as typeof p : p)),
    registro: [{ id: 'msg-dm', fecha: Date.now(), autor: pj1.nombre, quien: pj1.id, tipo: 'mensaje', texto: 'MENSAJE-SECRETO-DM', para: 'dm' }],
    bestiario: [
      { id: 'c-lich', nombre: 'Lich oculto', actitud: 'agresiva', habilidades: [], botin: [], acceso: 'ninguno', creada: 1, actualizada: 1 },
      { id: 'c-gnoll', nombre: 'Gnoll', actitud: 'agresiva', habilidades: [], botin: [], ca: 15, acceso: 'limitado', notasDm: 'Es el traidor', tokenUrl: 'https://x/gnoll-token.webp', espacio: '10', creada: 1, actualizada: 1 },
      { id: 'c-lobo', nombre: 'Lobo', actitud: 'agresiva', habilidades: [], botin: [], ca: 13, pv: 11, pvDados: '2d8+2', notasDm: 'Huye al 50 %', creada: 1, actualizada: 1 },
    ],
  };

  const dm = await anonimo('DM', { rol: { tipo: 'dm' }, actor: 'DM' });
  const jug = await anonimo('Jugador', { rol: { tipo: 'jugador', personajeId: pj2.id }, actor: pj2.nombre });
  const fuera = await anonimo('Sin rol', { rol: null, actor: '' });
  // Un segundo jugador, para la ayuda de los compañeros en el trueque (tiendas, fase 5)
  const jug1 = await anonimo('Compañera', { rol: { tipo: 'jugador', personajeId: pj1.id }, actor: pj1.nombre });
  console.log(`Campaña ${codigo}\n`);
  try {
    let r = await dm.sb.rpc('crear_party', { p_id: codigo, p_estado: estado });
    if (r.error) throw r.error;
    r = await dm.sb.rpc('pasar_a_tablas', { p_id: codigo });
    comprobar('el DM pasa su campaña a tablas', !r.error && r.data === true, r.error?.message);
    r = await jug.sb.rpc('elegir_rol', { p_id: codigo, p_rol: 'jugador', p_personaje: pj2.id });
    comprobar('el jugador coge su personaje', !r.error, r.error?.message);
    r = await jug1.sb.rpc('elegir_rol', { p_id: codigo, p_rol: 'jugador', p_personaje: pj1.id });
    comprobar('la compañera coge el suyo', !r.error, r.error?.message);

    // ── Lo secreto, mirando la respuesta del servidor ──
    await dm.leer(codigo);
    await jug.leer(codigo);
    await fuera.leer(codigo);
    comprobar('el jugador no recibe el mensaje privado al DM', !jug.ultimoJson.includes('MENSAJE-SECRETO-DM'));
    comprobar('el DM sí lo recibe', dm.ultimoJson.includes('MENSAJE-SECRETO-DM'));
    comprobar('el jugador no recibe las notas del DM', !jug.ultimoJson.includes('Es el traidor') && !jug.ultimoJson.includes('Huye al 50'));
    comprobar('el DM sí', dm.ultimoJson.includes('Es el traidor') && dm.ultimoJson.includes('Huye al 50'));
    comprobar('el jugador no recibe la criatura oculta', !jug.ultimoJson.includes('Lich oculto'));
    const gnoll = jug.estado.bestiario?.find((c) => c.id === 'c-gnoll');
    comprobar('de la limitada solo recibe nombre e imagen', !!gnoll && gnoll.ca === undefined, JSON.stringify(gnoll));
    comprobar('el dueño de la bolsa privada ve lo de dentro', jug.ultimoJson.includes('Carta secreta de Ysolde'));
    comprobar('el DM no (como en la pantalla)', !dm.ultimoJson.includes('Carta secreta de Ysolde'));
    comprobar('quien no ha dicho quién es tampoco ve nada secreto', !fuera.ultimoJson.includes('Carta secreta de Ysolde') && !fuera.ultimoJson.includes('MENSAJE-SECRETO-DM'));

    // ── Dos cambios compatibles a la vez: se suman ──
    const pv = (c: Cliente, id: string) => c.estado.personajes.find((p) => p.id === id)!.pvActual;
    const pv1 = pv(dm, pj1.id);
    const pv2 = pv(dm, pj2.id);
    const a1 = dm.preparar(codigo, { tipo: 'cambiar-pv', personajeId: pj1.id, delta: -3 });
    const a2 = jug.preparar(codigo, { tipo: 'cambiar-pv', personajeId: pj2.id, delta: -2 });
    const [x1, x2] = await Promise.all([a1.enviar(), a2.enviar()]);
    comprobar('dos cambios en filas distintas, a la vez: se guardan los dos', !!(x1.data as { ok: boolean })?.ok && !!(x2.data as { ok: boolean })?.ok, JSON.stringify([x1.data ?? x1.error, x2.data ?? x2.error]));
    await dm.bajar(codigo);
    await jug.bajar(codigo);
    comprobar('y los dos clientes ven los dos', pv(dm, pj1.id) === pv1 - 3 && pv(dm, pj2.id) === pv2 - 2 && pv(jug, pj1.id) === pv1 - 3, `${pv(dm, pj1.id)} ${pv(dm, pj2.id)} ${pv(jug, pj1.id)}`);

    // ── Dos incompatibles (la misma fila, la misma versión): gana uno y el otro se repite encima ──
    const ida = accion({ tipo: 'condiciones', personajeId: pj2.id, anadir: ['Cegado'] }, dm.quien);
    const idb = accion({ tipo: 'condiciones', personajeId: pj2.id, anadir: ['Envenenado'] }, jug.quien);
    const b1 = dm.preparar(codigo, ida, ida);
    const b2 = jug.preparar(codigo, idb, idb);
    const [y1, y2] = await Promise.all([b1.enviar(), b2.enviar()]);
    const oks = [y1, y2].map((y) => (y.data as { ok: boolean } | null)?.ok);
    comprobar('la misma fila a la vez: una se guarda y la otra da conflicto', oks.filter(Boolean).length === 1, JSON.stringify([y1.data ?? y1.error, y2.data ?? y2.error]));
    const [perdedor, suya] = oks[0] ? [jug, idb] : [dm, ida];
    await dm.bajar(codigo);
    await jug.bajar(codigo);
    const rep = await perdedor.hacer(codigo, suya, suya);
    comprobar('la perdedora se repite sobre lo nuevo y entra', rep.ok, JSON.stringify(rep));
    await dm.bajar(codigo);
    const conds = dm.estado.personajes.find((p) => p.id === pj2.id)!.condiciones;
    comprobar('quedan las dos condiciones, sin duplicar', conds.filter((c) => c === 'Cegado').length === 1 && conds.filter((c) => c === 'Envenenado').length === 1, JSON.stringify(conds));
    const otra = await perdedor.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: suya.id, tipo: suya.tipo }, p_cambios: [] });
    comprobar('reenviar la misma acción no la guarda dos veces', !!(otra.data as { ya?: boolean } | null)?.ya, JSON.stringify(otra.data ?? otra.error));

    // ── Permisos en el servidor (saltándose la pantalla y el reductor) ──
    const v = (c: Cliente, k: string) => c.filas.get(k)?.v ?? 1;
    const malas: [string, () => PromiseLike<{ error: { code?: string; message?: string } | null }>][] = [
      ['un jugador no cambia los ajustes de la campaña', () => jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'edicion' }, p_cambios: [{ t: 'party', id: 'ajustes', v: v(jug, 'party:ajustes'), set: { nombre: 'Robada' } }] })],
      ['un jugador no toca la ficha de otro con una acción que no es de combate', () => jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'guardar-habilidad' }, p_cambios: [{ t: 'personajes', id: pj1.id, v: v(jug, `personajes:${pj1.id}`), set: { nombre: 'Robado' } }] })],
      ['un jugador no coge un objeto de otro personaje sin pedirlo', () => {
        const ajeno = jug.estado.objetos.find((o) => o.propietario.tipo === 'personaje' && o.propietario.id === pj1.id)!;
        return jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'mover-objeto' }, p_cambios: [{ t: 'objetos', id: ajeno.id, v: v(jug, `objetos:${ajeno.id}`), set: { propietario: { tipo: 'personaje', id: pj2.id } } }] });
      }],
      ['un jugador no borra el registro', () => jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'vaciar-registro' }, p_cambios: [...dm.filas.values()].filter((x) => x.f.t === 'registro').map((x) => ({ t: 'registro', id: x.f.id, v: x.v, borrar: true })) })],
      ['un jugador no cambia una criatura limitada', () => jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'editar-criatura' }, p_cambios: [{ t: 'bestiario', id: 'c-gnoll', v: v(jug, 'bestiario:c-gnoll'), set: { nombre: 'X' } }] })],
      ['quien no ha dicho quién es no cambia nada', () => fuera.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'cambiar-pv' }, p_cambios: [{ t: 'personajes', id: pj1.id, v: v(fuera, `personajes:${pj1.id}`), set: { pvActual: 1 } }] })],
    ];
    for (const [nombre, f] of malas) {
      const { error } = await f();
      comprobar(nombre, error?.code === '42501', error ? `${error.code}: ${error.message}` : 'lo dejó');
    }
    // Pero sí puede crear su propio personaje para entrar
    const nuevo = { ...pj1, id: 'pj-nuevo-prueba', nombre: 'Recién llegada' };
    const crea = await fuera.hacer(codigo, { tipo: 'cambiar-ficha', personajeId: nuevo.id, nuevo, propio: true });
    comprobar('quien entra sin rol sí puede crear su propio personaje', crea.ok, JSON.stringify(crea));
    await fuera.sb.rpc('elegir_rol', { p_id: codigo, p_rol: 'espectador' });
    const esp = await fuera.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'anotar' }, p_cambios: [{ t: 'registro', id: 'r-esp', v: null, set: { id: 'r-esp', fecha: 1, autor: 'x', tipo: 'mensaje', texto: 'hola' } }] });
    comprobar('un espectador no escribe', esp.error?.code === '42501', esp.error?.message ?? 'lo dejó');
    // Lo que sí puede un jugador: escribir, mover lo suyo al alijo
    const msg = await jug.hacer(codigo, { tipo: 'anotar', entrada: { id: crypto.randomUUID(), fecha: Date.now(), autor: pj2.nombre, quien: pj2.id, tipo: 'mensaje', texto: 'hola, mesa' } });
    comprobar('un jugador escribe en el registro', msg.ok, JSON.stringify(msg));
    const mio = jug.estado.objetos.find((o) => o.propietario.tipo === 'personaje' && o.propietario.id === pj2.id && !o.dentroDe && !o.contenedor)!;
    const mov = await jug.hacer(codigo, { tipo: 'mover-objeto', objetoId: mio.id, destino: { propietario: { tipo: 'alijo' } } });
    comprobar('un jugador deja lo suyo en el alijo', mov.ok, JSON.stringify(mov));

    // ── Criaturas en combate (09-instancias.sql) ──
    await dm.bajar(codigo);
    const lobos = prepararInstancias(dm.estado, 'c-lobo', 2, { idBase: crypto.randomUUID() });
    if (!lobos.ok) throw new Error(lobos.motivo);
    const [lobo1, lobo2] = lobos.instancias;
    const mete = await dm.hacer(codigo, { tipo: 'crear-instancias', instancias: lobos.instancias });
    comprobar('el DM mete dos lobos en el combate', mete.ok, JSON.stringify(mete));
    const esconde = await dm.hacer(codigo, { tipo: 'editar-instancia', instanciaId: lobo2.id, campos: { oculta: true, notasDm: 'LOBO-EMBOSCADA' } });
    comprobar('y esconde uno, con una nota suya', esconde.ok, JSON.stringify(esconde));
    await jug.leer(codigo);
    comprobar('el jugador ve el lobo a la vista', !!jug.estado.instancias?.some((i) => i.id === lobo1.id));
    comprobar('pero no el escondido ni su nota', !jug.estado.instancias?.some((i) => i.id === lobo2.id) && !jug.ultimoJson.includes('LOBO-EMBOSCADA'));
    const muerde = await jug.hacer(codigo, { tipo: 'cambiar-pv', personajeId: lobo1.id, delta: -4, tipoDano: 'cortante' });
    await dm.bajar(codigo);
    comprobar('el jugador hiere al lobo y el DM lo ve', muerde.ok && dm.estado.instancias!.find((i) => i.id === lobo1.id)!.pvActual === lobo1.pvActual - 4, JSON.stringify(muerde));
    const malasCombate: [string, () => PromiseLike<{ error: { code?: string; message?: string } | null }>][] = [
      ['un jugador no mete criaturas en el combate', () => jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'crear-instancias' }, p_cambios: [{ t: 'instancias', id: 'i-falsa', v: null, set: { ...lobo1, id: 'i-falsa' } }] })],
      ['un jugador no edita una criatura del combate', () => jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'editar-instancia' }, p_cambios: [{ t: 'instancias', id: lobo1.id, v: v(jug, `instancias:${lobo1.id}`), set: { pvMax: 999 } }] })],
      ['un jugador no toca la criatura escondida', () => jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'cambiar-pv' }, p_cambios: [{ t: 'instancias', id: lobo2.id, v: v(dm, `instancias:${lobo2.id}`), set: { pvActual: 0 } }] })],
      ['un jugador no saca criaturas del combate', () => jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'cambiar-pv' }, p_cambios: [{ t: 'instancias', id: lobo1.id, v: v(jug, `instancias:${lobo1.id}`), borrar: true }] })],
    ];
    for (const [nombre, f] of malasCombate) {
      const { error } = await f();
      comprobar(nombre, error?.code === '42501', error ? `${error.code}: ${error.message}` : 'lo dejó');
    }

    const idTirada = crypto.randomUUID();
    const tiradaAjena = await jug.sb.rpc('aplicar_accion', {
      p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'anotar-tirada' },
      p_cambios: [{ t: 'registro', id: idTirada, v: null, quien: lobo1.id, set: {
        id: idTirada, tipo: 'tirada', autor: lobo1.nombre, quien: lobo1.id, tirada: { quien: lobo1.id },
      } }],
    });
    comprobar('solo el máster puede firmar la tirada de una criatura en el servidor', tiradaAjena.error?.code === '42501');

    // ── Iniciativa y turnos (10-turnos.sql) ──
    await jug.bajar(codigo);
    const miIni = await jug.hacer(codigo, { tipo: 'iniciativa', puestos: [puestoFijo(jug.estado, pj2.id, 14)!] });
    comprobar('el jugador apunta su iniciativa (crea el encuentro sin empezar)', miIni.ok, JSON.stringify(miIni));
    await dm.bajar(codigo);
    const demas = [puestoFijo(dm.estado, pj1.id, 20)!, puestoFijo(dm.estado, lobo1.id, 15)!, puestoFijo(dm.estado, lobo2.id, 12)!];
    const tira = await dm.hacer(codigo, { tipo: 'iniciativa', puestos: demas });
    const empieza = await dm.hacer(codigo, { tipo: 'empezar-combate' });
    comprobar('el DM pone las demás y empieza el combate', tira.ok && empieza.ok && dm.estado.encuentro?.turno === pj1.id, JSON.stringify({ tira, empieza }));
    await jug.bajar(codigo);
    const vistos = ordenVisible(jug.estado, false).map((p) => p.id);
    comprobar('el jugador ve el orden sin el lobo escondido', !!jug.estado.encuentro?.activo && vistos.includes(lobo1.id) && !vistos.includes(lobo2.id), JSON.stringify(vistos));
    const vEnc = () => v(jug, 'party:encuentro');
    const malasTurnos: [string, () => PromiseLike<{ error: { code?: string; message?: string } | null }>][] = [
      ['un jugador no pasa el turno de otro', () => jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'terminar-turno' }, p_cambios: [{ t: 'party', id: 'encuentro', v: vEnc(), set: { turno: lobo1.id } }] })],
      ['un jugador no pasa turnos como el DM', () => jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'cambiar-turno' }, p_cambios: [{ t: 'party', id: 'encuentro', v: vEnc(), set: { turno: pj2.id } }] })],
      ['un jugador no termina el combate', () => jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'terminar-combate' }, p_cambios: [{ t: 'party', id: 'encuentro', v: vEnc(), borrar: true }] })],
      ['un jugador no cambia la iniciativa de otro', () => jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'iniciativa' }, p_cambios: [{ t: 'party', id: 'encuentro', v: vEnc(), set: { orden: jug.estado.encuentro!.orden.map((p) => (p.id === pj1.id ? { ...p, iniciativa: 1 } : p)) } }] })],
    ];
    for (const [nombre, f] of malasTurnos) {
      const { error } = await f();
      comprobar(nombre, error?.code === '42501', error ? `${error.code}: ${error.message}` : 'lo dejó');
    }
    // ── Qué puede cambiar el jugador de la suya (27-iniciativa.sql) ──
    // Con la regla por defecto ('antes'), empezado el combate su puesto ya no cambia, ni saltándose la pantalla
    const propia = await jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'iniciativa' }, p_cambios: [{ t: 'party', id: 'encuentro', v: vEnc(), set: { orden: jug.estado.encuentro!.orden.map((p) => (p.id === pj2.id ? { ...p, iniciativa: 30 } : p)) } }] });
    comprobar('con el combate empezado, un jugador no cambia su propia iniciativa (regla «antes»)', propia.error?.code === '42501', propia.error ? propia.error.code! : 'lo dejó');
    // Con «También en combate», sí; a mitad de ronda escribe la ronda fija con el orden que había
    const siempre = await dm.hacer(codigo, { tipo: 'reglas-mesa', reglas: { iniciativaJugadores: 'siempre' } });
    await jug.bajar(codigo);
    const corrige = await jug.hacer(codigo, { tipo: 'iniciativa', puestos: [puestoFijo(jug.estado, pj2.id, 13, undefined, 'jugador')!] });
    await dm.bajar(codigo);
    comprobar('con la regla «siempre», el jugador corrige la suya en combate (y queda fija la ronda)', siempre.ok && corrige.ok
      && dm.estado.encuentro?.orden.find((p) => p.id === pj2.id)?.iniciativa === 13 && dm.estado.encuentro?.rondaFija?.ronda === 1, JSON.stringify({ siempre, corrige, fija: dm.estado.encuentro?.rondaFija }));
    const fijaFalsa = await jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'iniciativa' }, p_cambios: [{ t: 'party', id: 'encuentro', v: v(jug, 'party:encuentro'), set: { rondaFija: { ronda: 1, ids: [pj2.id] } } }] });
    comprobar('un jugador no se inventa el orden de la ronda', fijaFalsa.error?.code === '42501', fijaFalsa.error ? fijaFalsa.error.code! : 'lo dejó');
    const vuelve = await dm.hacer(codigo, { tipo: 'reglas-mesa', reglas: { iniciativaJugadores: 'antes' } });
    comprobar('el Máster vuelve a la regla por defecto', vuelve.ok, JSON.stringify(vuelve));
    await jug.bajar(codigo);
    const t1 = await dm.hacer(codigo, { tipo: 'cambiar-turno', dir: 1, desde: pj1.id });
    // En el turno del lobo, el DM lo asusta «hasta el final del próximo turno» de pj2: acabará cuando el jugador termine
    const susto = await dm.hacer(codigo, { tipo: 'condiciones', personajeId: lobo1.id, anadir: ['Asustado'], detalle: { desde: Date.now(), duracion: { tipo: 'turno', momento: 'fin', de: pj2.id } } });
    const t2 = await dm.hacer(codigo, { tipo: 'cambiar-turno', dir: 1, desde: lobo1.id });
    await jug.bajar(codigo);
    const fin = await jug.hacer(codigo, { tipo: 'terminar-turno', actorId: pj2.id });
    await dm.bajar(codigo);
    comprobar('el jugador termina su turno y le toca al escondido (sin saltárselo)', t1.ok && t2.ok && fin.ok && dm.estado.encuentro?.turno === lobo2.id, JSON.stringify({ t1, t2, fin, turno: dm.estado.encuentro?.turno }));
    comprobar('al terminar su turno se acaba el susto del lobo (cambia una criatura: terminar-turno toca a otros)',
      susto.ok && !dm.estado.instancias!.find((i) => i.id === lobo1.id)!.condiciones.includes('Asustado'), JSON.stringify({ susto, conds: dm.estado.instancias!.find((i) => i.id === lobo1.id)!.condiciones }));
    // El DM siempre puede pasar el turno, también el de un jugador: se avanza hasta el turno de pj2 en una ronda nueva
    // y el DM lo pasa por él
    for (let i = 0; i < 6 && dm.estado.encuentro?.turno !== pj2.id; i++) await dm.hacer(codigo, { tipo: 'cambiar-turno', dir: 1, desde: dm.estado.encuentro?.turno ?? null });
    const rondaPj2 = dm.estado.encuentro?.ronda;
    const porEl = await dm.hacer(codigo, { tipo: 'cambiar-turno', dir: 1, desde: pj2.id });
    await jug.bajar(codigo);
    comprobar('el DM pasa el turno de un jugador', rondaPj2 === 2 && porEl.ok && jug.estado.encuentro?.turno === lobo2.id, JSON.stringify({ rondaPj2, porEl, turno: jug.estado.encuentro?.turno }));
    const acaba = await dm.hacer(codigo, { tipo: 'terminar-combate' });
    await jug.bajar(codigo);
    comprobar('el DM termina el combate y se borra para todos', acaba.ok && !jug.estado.encuentro, JSON.stringify(acaba));

    // ── Lo explorado (M-7, explorado.ts): va en la fila del personaje, que su jugador ya escribe; sin SQL nuevo ──
    const exp = await jug.hacer(codigo, { tipo: 'explorar', personajeId: pj2.id, escenaId: 'esc-explorada', reinicio: 0, celdas: '0:0-3;1:2' });
    await jug1.bajar(codigo);
    comprobar('el jugador guarda lo que explora y la compañera lo recibe', exp.ok && jug1.estado.personajes.find((p) => p.id === pj2.id)?.explorado?.['esc-explorada']?.c === '0:0-3;1:2', JSON.stringify(exp));

    // ── El diario (11-documentos.sql) ──
    const docA = await dm.hacer(codigo, { tipo: 'guardar-documento', documento: { id: 'doc-a', titulo: 'Para pj2', texto: 'DOC-PARA-PJ2', compartido: [pj2.id], creado: 0, actualizado: 0 } });
    const docB = await dm.hacer(codigo, { tipo: 'guardar-documento', documento: { id: 'doc-b', titulo: 'Del DM', texto: 'DOC-SOLO-DM', compartido: 'nadie', creado: 0, actualizado: 0 } });
    comprobar('el DM escribe en el diario', docA.ok && docB.ok, JSON.stringify({ docA, docB }));
    await jug.leer(codigo);
    comprobar('el jugador ve lo compartido con su personaje, no lo del DM', jug.ultimoJson.includes('DOC-PARA-PJ2') && !jug.ultimoJson.includes('DOC-SOLO-DM'));
    const docMalo = await jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'guardar-documento' }, p_cambios: [{ t: 'documentos', id: 'doc-j', v: null, set: { titulo: 'x' } }] });
    comprobar('un jugador no escribe en el diario sin su personaje', docMalo.error?.code === '42501', docMalo.error ? `${docMalo.error.code}: ${docMalo.error.message}` : 'lo dejó');
    const notaJ = await jug.hacer(codigo, { tipo: 'guardar-documento', documento: { id: 'doc-j', titulo: 'Mis pistas', texto: 'NOTA-DE-PJ2', compartido: [pj2.id], autor: pj2.id, creado: 0, actualizado: 0 } });
    await dm.leer(codigo);
    comprobar('un jugador escribe su nota y el DM la ve', notaJ.ok && dm.ultimoJson.includes('NOTA-DE-PJ2'), JSON.stringify(notaJ));
    const ajena = await jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'guardar-documento' }, p_cambios: [{ t: 'documentos', id: 'doc-a', v: 1, set: { texto: 'cambiado', autor: pj2.id } }] });
    comprobar('un jugador no cambia un documento del DM', ajena.error?.code === '42501', ajena.error ? `${ajena.error.code}: ${ajena.error.message}` : 'lo dejó');

    // ── Las escenas del tablero (16-escenas.sql, B1) ──
    const escA = await dm.hacer(codigo, { tipo: 'crear-escena', escenaId: 'esc-prep', nombre: 'ESCENA-PREPARADA' });
    const escB = await dm.hacer(codigo, { tipo: 'crear-escena', escenaId: 'esc-vista', nombre: 'ESCENA-A-LA-VISTA', visible: true });
    const escAct = await dm.hacer(codigo, { tipo: 'activar-escena', escenaId: 'esc-vista' });
    comprobar('el DM prepara escenas y lleva al grupo a una', escA.ok && escB.ok && escAct.ok, JSON.stringify({ escA, escB, escAct }));
    await jug.leer(codigo);
    comprobar('el jugador recibe la escena a la vista y la del grupo, no la preparada',
      jug.ultimoJson.includes('ESCENA-A-LA-VISTA') && !jug.ultimoJson.includes('ESCENA-PREPARADA') && jug.estado.mesa?.activa === 'esc-vista');
    // Un encuentro preparado comparte tabla con las escenas (encuentrosPreparados.ts): solo del Máster
    const encP = await dm.hacer(codigo, { tipo: 'guardar-preparado', preparadoId: 'enc-prep', nombre: 'EMBOSCADA-SECRETA', datos: { criaturas: [], notas: 'NOTA-DE-EMBOSCADA' } });
    await jug.leer(codigo);
    comprobar('el DM prepara un encuentro y al jugador no le llega', encP.ok && !!dm.estado.escenas?.some((x) => x.id === 'enc-prep') && !/EMBOSCADA-SECRETA|NOTA-DE-EMBOSCADA/.test(jug.ultimoJson), JSON.stringify(encP));
    const encBorra = await dm.hacer(codigo, { tipo: 'borrar-preparado', preparadoId: 'enc-prep' });
    comprobar('y lo borra', encBorra.ok && !dm.estado.escenas?.some((x) => x.id === 'enc-prep'), JSON.stringify(encBorra));
    const escMala = await jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'crear-escena' }, p_cambios: [{ t: 'escenas', id: 'esc-j', v: null, set: { id: 'esc-j', nombre: 'x', creada: 0, actualizada: 0 }, acceso: 'observador' }] });
    comprobar('un jugador no crea escenas saltándose la pantalla', escMala.error?.code === '42501', escMala.error ? `${escMala.error.code}: ${escMala.error.message}` : 'lo dejó');
    const mesaMala = await jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'activar-escena' }, p_cambios: [{ t: 'party', id: 'mesa', v: 1, set: { activa: 'esc-prep' } }] });
    comprobar('ni cambia la escena del grupo', mesaMala.error?.code === '42501', mesaMala.error ? `${mesaMala.error.code}: ${mesaMala.error.message}` : 'lo dejó');
    const solo = await dm.hacer(codigo, { tipo: 'activar-escena', escenaId: 'esc-prep', personajes: [pj2.id] });
    await jug.leer(codigo);
    comprobar('llevar a un jugador a la preparada se la enseña', solo.ok && jug.ultimoJson.includes('ESCENA-PREPARADA') && jug.estado.mesa?.jugadores?.[pj2.id] === 'esc-prep', JSON.stringify(solo));

    // ── Las fichas del tablero (17-fichas.sql, M-2) ──
    const fic = await dm.hacer(codigo, { tipo: 'poner-fichas', escenaId: 'esc-vista', fichas: [
      { fichaId: 'fi-pj1', actorId: pj1.id, x: 1, y: 1 }, { fichaId: 'fi-pj2', actorId: pj2.id, x: 2, y: 1 },
    ] });
    const ficOculta = await dm.hacer(codigo, { tipo: 'poner-fichas', escenaId: 'esc-prep', fichas: [{ fichaId: 'fi-oculta', actorId: pj1.id, x: 0, y: 0, oculta: true }] });
    comprobar('el DM pone fichas, también escondidas', fic.ok && ficOculta.ok, JSON.stringify({ fic, ficOculta }));
    await jug.leer(codigo);
    const idsFichas = (jug.estado.fichas ?? []).map((f) => f.id).sort().join(',');
    comprobar('el jugador recibe las fichas a la vista, no la escondida', idsFichas === 'fi-pj1,fi-pj2', idsFichas);
    const muevo = await jug.hacer(codigo, { tipo: 'mover-fichas', movs: [{ fichaId: 'fi-pj2', x: 5, y: 6, altura: 10 }] });
    await dm.bajar(codigo);
    const movida = dm.estado.fichas?.find((f) => f.id === 'fi-pj2');
    comprobar('el jugador mueve la ficha de su personaje y el DM la ve', muevo.ok && movida?.x === 5 && movida.y === 6 && movida.altura === 10, JSON.stringify({ muevo, movida }));
    const vf = (id: string) => jug.filas.get(clave('fichas', id))?.v ?? 1;
    // Al andar por un área, los pies que ha hecho dentro van en su personaje (domain/pisadas.ts)
    const pisa = await jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'mover-fichas' }, p_cambios: [{ t: 'personajes', id: pj2.id, v: jug.filas.get(clave('personajes', pj2.id))?.v ?? 1, set: { turnoHecho: { 'pies:ef': 10 } } }] });
    comprobar('y al moverse apunta en su personaje lo que ha pisado', !pisa.error, pisa.error ? `${pisa.error.code}: ${pisa.error.message}` : '');
    await jug.leer(codigo);
    const ajenaF = await jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'mover-fichas' }, p_cambios: [{ t: 'fichas', id: 'fi-pj1', v: vf('fi-pj1'), set: { x: 9 } }] });
    comprobar('saltándose la pantalla, no mueve la de otro', ajenaF.error?.code === '42501', ajenaF.error ? `${ajenaF.error.code}: ${ajenaF.error.message}` : 'lo dejó');
    await jug.leer(codigo);
    const escondeF = await jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'mover-fichas' }, p_cambios: [{ t: 'fichas', id: 'fi-pj2', v: vf('fi-pj2'), set: { oculta: true } }] });
    comprobar('ni esconde ni bloquea la suya', escondeF.error?.code === '42501', escondeF.error ? `${escondeF.error.code}: ${escondeF.error.message}` : 'lo dejó');
    const pone = await jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'mover-fichas' }, p_cambios: [{ t: 'fichas', id: 'fi-j', v: null, set: { id: 'fi-j', escenaId: 'esc-vista', actorId: pj2.id, x: 0, y: 0 } }] });
    comprobar('ni pone fichas', pone.error?.code === '42501', pone.error ? `${pone.error.code}: ${pone.error.message}` : 'lo dejó');
    const pausa = await dm.hacer(codigo, { tipo: 'pausar-mesa', pausa: true });
    await jug.leer(codigo);
    const parado = await jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'mover-fichas' }, p_cambios: [{ t: 'fichas', id: 'fi-pj2', v: vf('fi-pj2'), set: { x: 7 } }] });
    comprobar('con el movimiento parado, el jugador no mueve', pausa.ok && parado.error?.code === '42501', parado.error ? `${parado.error.code}: ${parado.error.message}` : 'lo dejó');
    const sigue = await dm.hacer(codigo, { tipo: 'pausar-mesa', pausa: false });
    const gnollT = jug.estado.bestiario?.find((c) => c.id === 'c-gnoll');
    comprobar('de la criatura limitada recibe su token y su espacio (para su ficha)', sigue.ok && gnollT?.tokenUrl === 'https://x/gnoll-token.webp' && gnollT.espacio === '10', JSON.stringify(gnollT));

    // ── El Atlas (19-atlas.sql; domain/atlas.ts) ──
    const datosAt = (nombre: string) => ({ nombre, icono: 'taberna' as const, color: 'seguro' as const, estado: 'rumor' as const });
    const imgAt = await dm.hacer(codigo, { tipo: 'guardar-documento', documento: { id: 'img-atlas', titulo: 'Costa', texto: '', compartido: 'todos', imagenUrl: 'https://x/costa.webp', recurso: { tipo: 'mapa', ancho: 4000, alto: 3000 }, creado: 0, actualizado: 0 } });
    const mapaAt = await dm.hacer(codigo, { tipo: 'crear-mapa-atlas', mapaId: 'at-m1', nombre: 'Costa', recursoId: 'img-atlas' });
    const secAt = await dm.hacer(codigo, { tipo: 'poner-marca', marcaId: 'at-s', mapaId: 'at-m1', x: 10, y: 10, datos: datosAt('GUARIDA-SECRETA'), secreta: true });
    comprobar('el DM sube un mapa al atlas y pone una marca secreta', imgAt.ok && mapaAt.ok && secAt.ok, JSON.stringify({ imgAt, mapaAt, secAt }));
    await jug.leer(codigo);
    const marcaJ = await jug.hacer(codigo, { tipo: 'poner-marca', marcaId: 'at-j', mapaId: 'at-m1', x: 100, y: 200, datos: datosAt('POSADA-DE-PJ2') });
    await dm.bajar(codigo);
    comprobar('el jugador marca el atlas, firmada con su personaje, y el DM la ve', marcaJ.ok && dm.estado.atlas?.some((x) => x.id === 'at-j' && x.clase === 'marca' && x.autor === pj2.id) === true, JSON.stringify(marcaJ));
    await jug.leer(codigo);
    // Lo secreto llega al navegador (decisión de la dueña: confiamos en los jugadores) y lo esconde la pantalla
    comprobar('la marca secreta le llega (la pantalla la esconde)', jug.ultimoJson.includes('GUARIDA-SECRETA'));
    const va = (id: string) => jug.filas.get(clave('atlas', id))?.v ?? 1;
    const atRpc = (tipo: string, cambio: Record<string, unknown>) => jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo }, p_cambios: [{ t: 'atlas', ...cambio }] });
    const err = (r: { error: { code?: string; message: string } | null }) => (r.error ? `${r.error.code}: ${r.error.message}` : 'lo dejó');
    const mapaJ = await atRpc('crear-mapa-atlas', { id: 'at-mj', v: null, set: { clase: 'mapa', id: 'at-mj', nombre: 'x', recursoId: 'img-atlas', creada: 0, actualizada: 0 } });
    comprobar('saltándose la pantalla, el jugador no sube mapas al atlas', mapaJ.error?.code === '42501', err(mapaJ));
    const secJ = await atRpc('poner-marca', { id: 'at-sj', v: null, set: { clase: 'marca', id: 'at-sj', mapaId: 'at-m1', x: 1, y: 1, ...datosAt('x'), autor: pj2.id, secreta: true, creada: 0, actualizada: 0 } });
    comprobar('ni pone marcas secretas', secJ.error?.code === '42501', err(secJ));
    const otroJ = await atRpc('poner-marca', { id: 'at-oj', v: null, set: { clase: 'marca', id: 'at-oj', mapaId: 'at-m1', x: 1, y: 1, ...datosAt('x'), autor: pj1.id, creada: 0, actualizada: 0 } });
    comprobar('ni las firma con otro personaje', otroJ.error?.code === '42501', err(otroJ));
    const ajenaAt = await atRpc('editar-marca', { id: 'at-s', v: va('at-s'), set: { nombre: 'cambiada' } });
    comprobar('ni cambia las del DM', ajenaAt.error?.code === '42501', err(ajenaAt));
    const ocultaAt = await atRpc('editar-marca', { id: 'at-j', v: va('at-j'), set: { secreta: true } });
    comprobar('ni vuelve secreta la suya', ocultaAt.error?.code === '42501', err(ocultaAt));
    await jug.leer(codigo);
    const confirmaAt = await jug.hacer(codigo, { tipo: 'editar-marca', marcaId: 'at-j', cambios: { estado: 'confirmado' } });
    await dm.bajar(codigo);
    const reveladaAt = await dm.hacer(codigo, { tipo: 'revelar-marca', marcaId: 'at-s' });
    await jug.leer(codigo);
    comprobar('el jugador confirma la suya y el DM enseña la secreta',
      confirmaAt.ok && reveladaAt.ok && jug.estado.atlas?.some((x) => x.id === 'at-j' && x.clase === 'marca' && x.estado === 'confirmado') === true
        && jug.estado.atlas?.some((x) => x.id === 'at-s' && x.clase === 'marca' && !x.secreta) === true, JSON.stringify({ confirmaAt, reveladaAt }));
    await jug.leer(codigo);
    const borraAt = await jug.hacer(codigo, { tipo: 'borrar-marca', marcaId: 'at-j' });
    await dm.bajar(codigo);
    comprobar('y borra la suya', borraAt.ok && !dm.estado.atlas?.some((x) => x.id === 'at-j'), JSON.stringify(borraAt));

    // ── El tablero de investigación (22-investigacion.sql; domain/investigacion.ts) ──
    const selloIn = { color: 'rojo' as const, dibujo: 'calavera' as const };
    const tabIn = await dm.hacer(codigo, { tipo: 'crear-tablero-inv', tableroId: 'in-t', nombre: 'Trama', color: 'rojo' });
    const pzDm = await dm.hacer(codigo, { tipo: 'poner-pieza-inv', piezaId: 'in-dm', tableroId: 'in-t', pieza: 'nota', x: 0, y: 0, datos: { titulo: 'Del Máster', sello: selloIn } });
    comprobar('el DM crea un tablero de investigación y clava una nota', tabIn.ok && pzDm.ok, JSON.stringify({ tabIn, pzDm }));
    await jug.leer(codigo);
    const pzJ = await jug.hacer(codigo, { tipo: 'poner-pieza-inv', piezaId: 'in-j', tableroId: 'in-t', pieza: 'pista', x: 300, y: 0, datos: { titulo: 'PISTA-DE-PJ2', texto: 'Huellas', sello: selloIn } });
    const muevJ = await jug.hacer(codigo, { tipo: 'mover-pieza-inv', piezaId: 'in-dm', x: 50, y: 60 });
    await dm.bajar(codigo);
    comprobar('el jugador clava una pista firmada y mueve la nota del DM', pzJ.ok && muevJ.ok
      && dm.estado.investigacion?.some((x) => x.id === 'in-j' && x.clase === 'pieza' && x.autor === pj2.id) === true
      && dm.estado.investigacion?.some((x) => x.id === 'in-dm' && x.clase === 'pieza' && x.x === 50) === true, JSON.stringify({ pzJ, muevJ }));
    const cordDm = await dm.hacer(codigo, { tipo: 'atar-cordel-inv', cordelId: 'in-c', desde: 'in-dm', hasta: 'in-j', datos: { color: 'rojo', etiqueta: 'Le debe dinero' } });
    const bloqDm = await dm.hacer(codigo, { tipo: 'bloquear-pieza-inv', piezaId: 'in-dm', bloqueada: true });
    comprobar('el DM ata un cordel y bloquea su nota', cordDm.ok && bloqDm.ok, JSON.stringify({ cordDm, bloqDm }));
    await jug.leer(codigo);
    const vi = (id: string) => jug.filas.get(clave('investigacion', id))?.v ?? 1;
    const inRpc = (tipo: string, cambio: Record<string, unknown>) => jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo }, p_cambios: [{ t: 'investigacion', ...cambio }] });
    const editaIn = await inRpc('editar-pieza-inv', { id: 'in-dm', v: vi('in-dm'), set: { titulo: 'cambiada' } });
    comprobar('saltándose la pantalla, el jugador no cambia la nota del DM', editaIn.error?.code === '42501', err(editaIn));
    const muevBloq = await inRpc('mover-pieza-inv', { id: 'in-dm', v: vi('in-dm'), set: { x: 1, y: 1 } });
    comprobar('ni la mueve bloqueada', muevBloq.error?.code === '42501', err(muevBloq));
    const ajenaIn = await inRpc('poner-pieza-inv', { id: 'in-oj', v: null, set: { clase: 'pieza', id: 'in-oj', tableroId: 'in-t', tipo: 'nota', x: 0, y: 0, titulo: 'x', sello: selloIn, autor: pj1.id, creada: 0, actualizada: 0 } });
    comprobar('ni firma con otro personaje', ajenaIn.error?.code === '42501', err(ajenaIn));
    const borraTab = await inRpc('borrar-tablero-inv', { id: 'in-t', v: vi('in-t'), borrar: true });
    comprobar('ni quita el tablero del DM', borraTab.error?.code === '42501', err(borraTab));
    // Fase 2: estados, lo secreto y revelar
    await jug.leer(codigo);
    const confJ = await jug.hacer(codigo, { tipo: 'estado-pieza-inv', piezaId: 'in-j', estado: 'confirmado' });
    const secDm = await dm.hacer(codigo, { tipo: 'poner-pieza-inv', piezaId: 'in-s', tableroId: 'in-t', pieza: 'pista', x: 600, y: 0, datos: { titulo: 'Secreta', texto: 'El alcalde', sello: selloIn }, secreta: true });
    const medDm = await dm.hacer(codigo, { tipo: 'ocultar-pieza-inv', piezaId: 'in-s', oculta: 'texto', loVen: null });
    await dm.bajar(codigo);
    comprobar('el jugador confirma su pista y el DM pone una secreta y la deja a medias', confJ.ok && secDm.ok && medDm.ok
      && dm.estado.investigacion?.some((x) => x.id === 'in-j' && x.clase === 'pieza' && x.estado === 'confirmado') === true
      && dm.estado.investigacion?.some((x) => x.id === 'in-s' && x.clase === 'pieza' && x.oculta === 'texto' && !!x.revelada) === true,
    JSON.stringify({ confJ, secDm, medDm }));
    await jug.leer(codigo);
    const revJ = await jug.hacer(codigo, { tipo: 'ocultar-pieza-inv', piezaId: 'in-j', oculta: 'todo', loVen: null }).catch((x: Error) => ({ ok: false, error: x.message }));
    const revRpc = await inRpc('ocultar-pieza-inv', { id: 'in-j', v: vi('in-j'), set: { oculta: 'todo' } });
    const desRpc = await inRpc('ocultar-pieza-inv', { id: 'in-s', v: vi('in-s'), unset: ['oculta'] });
    comprobar('el jugador no esconde ni revela nada, ni saltándose la pantalla', !revJ.ok && revRpc.error?.code === '42501' && desRpc.error?.code === '42501',
      JSON.stringify({ revJ, revRpc: err(revRpc), desRpc: err(desRpc) }));
    // Fase 3: zonas de tinta
    const zDm = await dm.hacer(codigo, { tipo: 'poner-zona-inv', zonaId: 'in-z', tableroId: 'in-t', x: 0, y: 0, ancho: 400, alto: 300, nombre: 'Gremio', color: 'azul' });
    await jug.leer(codigo);
    const zMueve = await jug.hacer(codigo, { tipo: 'mover-zona-inv', zonaId: 'in-z', x: 20, y: 30, ancho: 500, alto: 300 });
    await jug.leer(codigo);
    const zNombre = await inRpc('editar-zona-inv', { id: 'in-z', v: vi('in-z'), set: { nombre: 'Mía' } });
    await dm.bajar(codigo);
    comprobar('el jugador mueve y agranda la zona del DM, pero no le cambia el nombre', zDm.ok && zMueve.ok && zNombre.error?.code === '42501'
      && dm.estado.investigacion?.some((x) => x.id === 'in-z' && x.clase === 'zona' && x.ancho === 500 && x.nombre === 'Gremio') === true,
    JSON.stringify({ zDm, zMueve, zNombre: err(zNombre) }));
    await jug.leer(codigo);
    const quitaJ = await jug.hacer(codigo, { tipo: 'quitar-pieza-inv', piezaId: 'in-j' });
    await dm.bajar(codigo);
    comprobar('quita su pista y se lleva el cordel del DM atado a ella', quitaJ.ok
      && !dm.estado.investigacion?.some((x) => x.id === 'in-j' || x.id === 'in-c'), JSON.stringify(quitaJ));

    // ── El registro de PNJ de la party (20-pnj-registro.sql; domain/conocidos.ts) ──
    const kc1 = await dm.hacer(codigo, { tipo: 'crear-conocido', conocidoId: 'kc-todos', datos: { nombre: 'Osric', cargo: 'Alcalde', origen: 'pnj-osric', juego: 'Humano · Noble 3' } });
    const kc2 = await dm.hacer(codigo, { tipo: 'crear-conocido', conocidoId: 'kc-pj1', datos: { nombre: 'SOLO-PARA-PJ1', loVen: [pj1.id] } });
    const kc3 = await dm.hacer(codigo, { tipo: 'crear-conocido', conocidoId: 'kc-pj2', datos: { nombre: 'PARA-PJ2', loVen: [pj2.id] } });
    comprobar('el DM pasa PNJ al registro de la party, para todos o para algunos', kc1.ok && kc2.ok && kc3.ok, JSON.stringify({ kc1, kc2, kc3 }));
    await jug.leer(codigo);
    comprobar('el jugador no recibe la persona que el DM enseña solo a otro', !jug.ultimoJson.includes('SOLO-PARA-PJ1'));
    comprobar('pero sí la de todos y la suya', jug.estado.conocidos?.some((c) => c.id === 'kc-todos') === true && jug.estado.conocidos?.some((c) => c.id === 'kc-pj2') === true, JSON.stringify(jug.estado.conocidos?.map((c) => c.id)));
    const kcJ = await jug.hacer(codigo, { tipo: 'crear-conocido', conocidoId: 'kc-j', datos: { nombre: 'TABERNERA-DE-PJ2', region: 'Puertoniebla' } });
    const notaK = await jug.hacer(codigo, { tipo: 'nota-conocido', conocidoId: 'kc-todos', notaId: 'n1', texto: 'Nos pagó por adelantado' });
    await dm.bajar(codigo);
    comprobar('el jugador apunta a alguien y escribe una nota, y el DM lo ve',
      kcJ.ok && notaK.ok && dm.estado.conocidos?.find((c) => c.id === 'kc-j')?.creadoPor === pj2.id
        && dm.estado.conocidos?.find((c) => c.id === 'kc-todos')?.notasParty?.[0]?.autor === pj2.id, JSON.stringify({ kcJ, notaK }));
    await jug.leer(codigo);
    const vk = (id: string) => jug.filas.get(clave('conocidos', id))?.v ?? 1;
    const kcRpc = (tipo: string, cambio: Record<string, unknown>) => jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo }, p_cambios: [{ t: 'conocidos', ...cambio }] });
    const kcOtro = await kcRpc('crear-conocido', { id: 'kc-x1', v: null, set: { id: 'kc-x1', nombre: 'x', creadoPor: pj1.id, creada: 0, actualizada: 0 } });
    comprobar('saltándose la pantalla, el jugador no apunta con otro personaje', kcOtro.error?.code === '42501', err(kcOtro));
    const kcOculto = await kcRpc('crear-conocido', { id: 'kc-x2', v: null, acceso: 'ninguno', para: pj2.id, set: { id: 'kc-x2', nombre: 'x', creadoPor: pj2.id, creada: 0, actualizada: 0 } });
    comprobar('ni decide quién ve lo que apunta', kcOculto.error?.code === '42501', err(kcOculto));
    const kcOrigen = await kcRpc('crear-conocido', { id: 'kc-x3', v: null, set: { id: 'kc-x3', nombre: 'x', creadoPor: pj2.id, origen: 'pnj-osric', creada: 0, actualizada: 0 } });
    comprobar('ni se inventa que viene del Máster', kcOrigen.error?.code === '42501', err(kcOrigen));
    const kcVer = await kcRpc('quien-ve-conocido', { id: 'kc-j', v: vk('kc-j'), para: pj1.id, set: { loVen: [pj1.id] } });
    comprobar('ni esconde la suya a los demás', kcVer.error?.code === '42501', err(kcVer));
    const kcBorra = await kcRpc('borrar-conocido', { id: 'kc-todos', v: vk('kc-todos'), borrar: true });
    comprobar('ni borra la que pasó el Máster', kcBorra.error?.code === '42501', err(kcBorra));
    const kcJuego = await kcRpc('editar-conocido', { id: 'kc-todos', v: vk('kc-todos'), set: { juego: 'Dragón' } });
    comprobar('ni cambia la raza y clase que pasó el Máster', kcJuego.error?.code === '42501', err(kcJuego));
    await jug.leer(codigo);
    const kcEdita = await jug.hacer(codigo, { tipo: 'editar-conocido', conocidoId: 'kc-todos', datos: { nombre: 'Osric', cargo: 'Alcalde corrupto' } });
    const kcFuera = await jug.hacer(codigo, { tipo: 'borrar-conocido', conocidoId: 'kc-j' });
    await dm.bajar(codigo);
    comprobar('pero sí cambia lo que se sabe y quita a quien apuntó él',
      kcEdita.ok && kcFuera.ok && dm.estado.conocidos?.find((c) => c.id === 'kc-todos')?.cargo === 'Alcalde corrupto'
        && dm.estado.conocidos?.find((c) => c.id === 'kc-todos')?.juego === 'Humano · Noble 3' && !dm.estado.conocidos?.some((c) => c.id === 'kc-j'), JSON.stringify({ kcEdita, kcFuera }));

    // ── Tiendas y trueque (21-tiendas.sql; domain/tiendas.ts) ──
    await dm.bajar(codigo);
    const fichaT = dm.estado.biblioteca?.find((f) => !f.soloDm && !f.ocultaPara && !f.soloPara);
    comprobar('hay una ficha en la biblioteca para vender', !!fichaT);
    const tA = await dm.hacer(codigo, { tipo: 'guardar-tienda', tiendaId: 'ti-a', datos: { nombre: 'Jarra', vendedorId: 'v-jarra', abierta: true, articulos: [{ id: 'ar1', datos: fichaT!, precioPo: 1, quedan: 2 }] } });
    const tC = await dm.hacer(codigo, { tipo: 'guardar-tienda', tiendaId: 'ti-c', datos: { nombre: 'TIENDA-SECRETA', vendedorId: 'v-secreto', articulos: [] } });
    comprobar('el DM monta una tienda abierta y otra cerrada', tA.ok && tC.ok, JSON.stringify({ tA, tC }));
    await jug.leer(codigo);
    comprobar('el jugador ve la abierta y no recibe la cerrada', !jug.ultimoJson.includes('TIENDA-SECRETA') && jug.estado.tiendas?.some((t) => t.id === 'ti-a') === true);
    const prop = await jug.hacer(codigo, { tipo: 'proponer-trato', tratoId: 'tr-j', tiendaId: 'ti-a', personajeId: pj2.id, pagaCon: 'personaje', compra: [{ articuloId: 'ar1', cantidad: 1 }], vende: [], ofertaPc: 50 });
    await dm.bajar(codigo);
    const contraT = await dm.hacer(codigo, { tipo: 'responder-trato', tratoId: 'tr-j', respuesta: 'contraofertar', precioPc: 80 });
    await jug.leer(codigo);
    const acepta = await jug.hacer(codigo, { tipo: 'responder-trato', tratoId: 'tr-j', respuesta: 'aceptar' });
    await dm.bajar(codigo);
    comprobar('propone, el DM contraoferta y el jugador acepta: se cierra de una vez',
      prop.ok && contraT.ok && acepta.ok && dm.estado.tratos?.find((t) => t.id === 'tr-j')?.estado === 'cerrado'
        && dm.estado.tiendas?.find((t) => t.id === 'ti-a')?.articulos[0].quedan === 1
        && dm.estado.objetos.some((o) => o.id === 'tr-j-o0' && o.propietario.tipo === 'personaje' && o.propietario.id === pj2.id), JSON.stringify({ prop, contraT, acepta }));
    await jug.leer(codigo);
    const vt = (t: string, id: string) => jug.filas.get(clave(t as never, id))?.v ?? 1;
    const tiRpc = (t: string, tipo: string, cambio: Record<string, unknown>) => jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo }, p_cambios: [{ t, ...cambio }] });
    const renombraT = await tiRpc('tiendas', 'guardar-tienda', { id: 'ti-a', v: vt('tiendas', 'ti-a'), set: { nombre: 'mia' } });
    comprobar('saltándose la pantalla, el jugador no cambia la tienda', renombraT.error?.code === '42501', err(renombraT));
    const regala = await tiRpc('tiendas', 'responder-trato', { id: 'ti-a', v: vt('tiendas', 'ti-a'), set: { abierta: false } });
    comprobar('ni la cierra aunque diga que cierra un trato', regala.error?.code === '42501', err(regala));
    const ajeno = await tiRpc('tratos', 'proponer-trato', { id: 'tr-x', v: null, acceso: 'ninguno', para: pj1.id, set: { id: 'tr-x', tiendaId: 'ti-a', personajeId: pj1.id, estado: 'propuesto' } });
    comprobar('ni trata por otro personaje', ajeno.error?.code === '42501', err(ajeno));
    const cambia = await tiRpc('tratos', 'responder-trato', { id: 'tr-j', v: vt('tratos', 'tr-j'), set: { personajeId: pj1.id } });
    comprobar('ni pasa su trato a otro', cambia.error?.code === '42501', err(cambia));
    // Escaparate (2026-12-12): la trastienda no sale del servidor mientras está cerrada; comprar al precio marcado
    await dm.bajar(codigo);
    const tT = await dm.hacer(codigo, { tipo: 'guardar-tienda', tiendaId: 'ti-a', datos: { ...dm.estado.tiendas!.find((t) => t.id === 'ti-a')!, requisito: { tipo: 'tirada', habilidad: 'persuasion', cd: 31 } }, trastienda: { nombre: 'Trastienda', articulos: [{ id: 'ar-s', datos: { ...fichaT!, nombre: 'OBJETO-DE-TRASTIENDA' }, precioPo: 1 }] } });
    await jug.leer(codigo);
    comprobar('la trastienda cerrada no llega al jugador', tT.ok && !jug.ultimoJson.includes('OBJETO-DE-TRASTIENDA'), JSON.stringify(tT));
    const compraJ = await jug.hacer(codigo, { tipo: 'responder-trato', tratoId: 'tr-c', respuesta: 'comprar', comprar: { tiendaId: 'ti-a', personajeId: pj2.id, pagaCon: 'personaje', compra: [{ articuloId: 'ar1', cantidad: 1 }] } });
    await dm.bajar(codigo);
    comprobar('el jugador compra al precio marcado sin esperar al DM', compraJ.ok && dm.estado.tratos?.find((t) => t.id === 'tr-c')?.estado === 'cerrado'
      && dm.estado.tiendas?.find((t) => t.id === 'ti-a')?.articulos[0].quedan === 0, JSON.stringify(compraJ));
    const llama = await jug.hacer(codigo, { tipo: 'pedir-trastienda', tratoId: 'tr-p', tiendaId: 'ti-a', personajeId: pj2.id });
    await dm.bajar(codigo);
    const pideT = await dm.hacer(codigo, { tipo: 'responder-trastienda', tratoId: 'tr-p', respuesta: 'tirada' });
    await jug.leer(codigo);
    // La CD (2026-12-17) va en la trastienda: ni la tienda ni la tirada pedida se la llevan al jugador
    comprobar('la CD de la trastienda no llega al jugador', pideT.ok && !jug.ultimoJson.includes('"cd":31') && jug.estado.tratos?.find((t) => t.id === 'tr-p')?.puerta?.paso === 'tirada', JSON.stringify(pideT));
    const tiraT = await jug.hacer(codigo, { tipo: 'tirar-trastienda', tratoId: 'tr-p', total: 18 });
    await dm.bajar(codigo);
    const abreT = await dm.hacer(codigo, { tipo: 'responder-trastienda', tratoId: 'tr-p', respuesta: 'abrir' });
    await jug.leer(codigo);
    comprobar('el jugador llama a la trastienda, tira y el DM le abre: ahora le llega', llama.ok && pideT.ok && tiraT.ok && abreT.ok && jug.ultimoJson.includes('OBJETO-DE-TRASTIENDA'), JSON.stringify({ llama, pideT, tiraT, abreT }));
    const cierra = await dm.hacer(codigo, { tipo: 'abrir-trastienda', tiendaId: 'ti-a', abierta: false });
    await jug.leer(codigo);
    comprobar('el DM la vuelve a cerrar y deja de llegarle', cierra.ok && !jug.estado.tiendas?.some((t) => t.de === 'ti-a'), JSON.stringify(cierra));
    // Trueque (fase 4): ofertas de los dos lados y cierre cuando acepta el último (aquí, el jugador)
    await dm.bajar(codigo);
    const arts = dm.estado.tiendas!.find((t) => t.id === 'ti-a')!.articulos;
    const reponer = await dm.hacer(codigo, { tipo: 'guardar-tienda', tiendaId: 'ti-a', datos: { ...dm.estado.tiendas!.find((t) => t.id === 'ti-a')!, articulos: arts.map((x) => ({ ...x, quedan: 5 })) } });
    await jug.leer(codigo);
    const qA = await jug.hacer(codigo, { tipo: 'abrir-trueque', tratoId: 'tr-q', tiendaId: 'ti-a', personajeId: pj2.id });
    // Vende además algo suyo (2026-12-17): al cerrar, pasa a los estantes en el mismo paso que escribe el jugador
    const vendeJ = jug.estado.objetos.find((o) => o.propietario.tipo === 'personaje' && o.propietario.id === pj2.id && !o.dentroDe && !o.contenedor && !o.equipadoEn && !o.acceso)!;
    const qC = await jug.hacer(codigo, { tipo: 'cambiar-trueque', tratoId: 'tr-q', compra: [{ articuloId: 'ar1', cantidad: 1 }], vende: [{ objetoId: vendeJ.id, cantidad: 1 }], pcJug: 1 });
    await dm.bajar(codigo);
    const qD = await dm.hacer(codigo, { tipo: 'cambiar-trueque', tratoId: 'tr-q', pcDm: 0 });
    const qDa = await dm.hacer(codigo, { tipo: 'responder-trato', tratoId: 'tr-q', respuesta: 'aceptar' });
    await jug.leer(codigo);
    const qJa = await jug.hacer(codigo, { tipo: 'responder-trato', tratoId: 'tr-q', respuesta: 'aceptar' });
    await dm.bajar(codigo);
    comprobar('trueque: los dos ofrecen y, al aceptar el jugador el último, se cierra de una vez', reponer.ok && qA.ok && qC.ok && qD.ok && qDa.ok && qJa.ok
      && dm.estado.tratos?.find((t) => t.id === 'tr-q')?.estado === 'cerrado' && dm.estado.tiendas?.find((t) => t.id === 'ti-a')?.articulos[0].quedan === 4, JSON.stringify({ reponer, qA, qC, qD, qDa, qJa }));
    comprobar('lo que vende el jugador queda en los estantes de la tienda', !dm.estado.objetos.some((o) => o.id === vendeJ.id)
      && !!dm.estado.tiendas?.find((t) => t.id === 'ti-a')?.articulos.some((a) => a.datos.nombre === vendeJ.nombre && a.quedan === 1));
    // Ayuda de los compañeros (fase 5): la compañera pasa objetos en su propia fila y la app del Máster los junta y cierra
    await jug.leer(codigo);
    const aA = await jug.hacer(codigo, { tipo: 'abrir-trueque', tratoId: 'tr-q2', tiendaId: 'ti-a', personajeId: pj2.id });
    const aC = await jug.hacer(codigo, { tipo: 'cambiar-trueque', tratoId: 'tr-q2', compra: [{ articuloId: 'ar1', cantidad: 1 }], pcJug: 1 });
    await dm.bajar(codigo);
    const aS1 = await dm.hacer(codigo, { tipo: 'sincronizar-trueques' });
    await jug1.leer(codigo);
    comprobar('la compañera ve que alguien trata en la tienda, pero no le llega su trueque', aA.ok && aC.ok && aS1.ok
      && !!jug1.estado.tiendas?.find((t) => t.id === 'ti-a')?.truecan?.some((y) => y.truequeId === 'tr-q2') && !jug1.estado.tratos?.some((t) => t.id === 'tr-q2'), JSON.stringify({ aA, aC, aS1 }));
    const deJ1 = jug1.estado.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === pj1.id && !o.dentroDe && !o.contenedor && !o.privadaPara);
    const [cede, vendeJ1] = deJ1;
    const aY = await jug1.hacer(codigo, { tipo: 'ayudar-trueque', tiendaId: 'ti-a', truequeId: 'tr-q2', personajeId: pj1.id, lineas: [{ objetoId: cede.id, cantidad: 1, modo: 'trato' }, { objetoId: vendeJ1.id, cantidad: 1, modo: 'vende' }] });
    await dm.bajar(codigo);
    const pc1 = (m: { po: number; pp: number; pc: number }) => m.po * 100 + m.pp * 10 + m.pc;
    const antes1 = pc1(dm.estado.personajes.find((p) => p.id === pj1.id)!.monedas);
    const aS2 = await dm.hacer(codigo, { tipo: 'sincronizar-trueques' });
    await jug.leer(codigo);
    comprobar('la compañera pasa objetos y al que trata le llegan con su dueña', aY.ok && aS2.ok
      && jug.estado.tratos?.find((t) => t.id === 'tr-q2')?.trueque?.ayudas?.length === 2, JSON.stringify({ aY, aS2 }));
    await dm.bajar(codigo);
    const aDa = await dm.hacer(codigo, { tipo: 'responder-trato', tratoId: 'tr-q2', respuesta: 'aceptar' });
    await jug.leer(codigo);
    const aJa = await jug.hacer(codigo, { tipo: 'responder-trato', tratoId: 'tr-q2', respuesta: 'aceptar' });
    await dm.bajar(codigo);
    const sigueQ2 = dm.estado.tratos?.find((t) => t.id === 'tr-q2')?.estado;
    const aS3 = await dm.hacer(codigo, { tipo: 'sincronizar-trueques' });
    await dm.bajar(codigo);
    await jug1.leer(codigo);
    comprobar('al aceptar los dos lo cierra el Máster: lo de la compañera sale y le pagan lo vendido', aDa.ok && aJa.ok && aS3.ok && sigueQ2 === 'propuesto'
      && dm.estado.tratos?.find((t) => t.id === 'tr-q2')?.estado === 'cerrado'
      && !dm.estado.objetos.some((o) => o.id === cede.id || o.id === vendeJ1.id)
      && pc1(dm.estado.personajes.find((p) => p.id === pj1.id)!.monedas) >= antes1
      && jug1.estado.tratos?.find((t) => t.ayuda?.truequeId === 'tr-q2')?.estado === 'cerrado', JSON.stringify({ aDa, aJa, aS3, sigueQ2 }));

    // ── Tiradas de habilidad en la tienda (2026-12-25; domain/tiradasTienda.ts): sin SQL nuevo ──
    await dm.bajar(codigo);
    const cfgT = await dm.hacer(codigo, { tipo: 'configurar-tiradas-tienda', tiendaId: 'ti-a', tiradas: [{ id: 'reg', nombre: 'Regatear', habilidad: 'persuasion', criterio: 'cd', cd: 33, intentos: 1, habilitada: true, exito: { descuento: 10, texto: 'TEXTO-SECRETO-EXITO' }, fallo: { descuento: -5, texto: 'TEXTO-SECRETO-FALLO' } }] });
    await jug.leer(codigo);
    comprobar('la CD y lo que pasa en las tiradas no llegan al jugador; la tirada habilitada sí', cfgT.ok && !jug.ultimoJson.includes('TEXTO-SECRETO') && !jug.ultimoJson.includes('"cd":33')
      && !jug.estado.tiendas?.some((t) => t.id === idSecretoTiradas('ti-a')) && jug.estado.tiendas?.find((t) => t.id === 'ti-a')?.tiradas?.[0]?.habilitada === true, JSON.stringify(cfgT));
    const cuerpoT = prepararTiradaTienda(jug.estado, jug.estado.tiendas!.find((t) => t.id === 'ti-a')!, 'reg', pj2.id, 'tr-tir', () => 5)!;
    const tiraJ = await jug.hacer(codigo, cuerpoT);
    const otraJ = await jug.hacer(codigo, { ...cuerpoT, tratoId: 'tr-tir2' }).catch((e: unknown) => ({ ok: false, error: String(e) }));
    await dm.bajar(codigo);
    const resT = await dm.hacer(codigo, { tipo: 'resolver-tiradas-tienda' });
    await jug.leer(codigo);
    const tirJ = jug.estado.tratos?.find((t) => t.id === 'tr-tir');
    comprobar('el jugador tira en su fila, no pasa del límite y la app del Máster la resuelve con su recargo', tiraJ.ok && !otraJ.ok && resT.ok && tirJ?.estado === 'cerrado'
      && tirJ.tiradaTienda?.resultado?.exito === false && jug.estado.tiendas?.find((t) => t.id === 'ti-a')?.efectos?.[0]?.descuento === -5, JSON.stringify({ tiraJ, otraJ, resT, tirJ }));
    const cambiaTir = await tiRpc('tiendas', 'tirar-en-tienda', { id: 'ti-a', v: vt('tiendas', 'ti-a'), set: { tiradas: [], efectos: [] } });
    const creaSec = await tiRpc('tiendas', 'tirar-en-tienda', { id: 'ti-x~tiradas', v: null, acceso: 'ninguno', set: { id: 'ti-x~tiradas', de: 'ti-x', nombre: 'x', articulos: [] } });
    comprobar('saltándose la pantalla, el jugador no cambia las tiradas ni sus efectos, ni crea filas de tienda', cambiaTir.error?.code === '42501' && creaSec.error?.code === '42501', `${err(cambiaTir)} / ${err(creaSec)}`);

    // ── Cofres de botín (25-cofres.sql; domain/cofres.ts): lo de dentro no sale del servidor hasta abrirlo ──
    await dm.bajar(codigo);
    const fichaC = dm.estado.biblioteca!.find((f) => f.id !== fichaT!.id)!;
    await dm.hacer(codigo, { tipo: 'bib-editar', fichaIds: [fichaC.id], cambios: { nombre: 'ESPADA-DEL-COFRE' } });
    const datosC = { nombre: 'Arcón de Rapunzel', tier: 2 as const, notaDm: 'NOTA-DEL-COFRE',
      lineas: [{ id: 'l1', tipo: 'fija' as const, fichaId: fichaC.id, cantidad: 1 }, { id: 'l2', tipo: 'monedas' as const, moneda: 'po' as const, formula: '7' }],
      preparado: [{ lineaId: 'l1', objetos: [{ fichaId: fichaC.id, cantidad: 1 }] }, { lineaId: 'l2', objetos: [], monedas: { po: 7 } }] };
    const cA = await dm.hacer(codigo, { tipo: 'guardar-cofre', cofreId: 'co-a', datos: { ...datosC, visible: true } });
    const cB = await dm.hacer(codigo, { tipo: 'guardar-cofre', cofreId: 'co-b', datos: { ...datosC, nombre: 'COFRE-ESCONDIDO' } });
    const cL = await dm.hacer(codigo, { tipo: 'guardar-cofre', cofreId: 'co-l', datos: { ...datosC, nombre: 'Con llave', visible: true, cerrado: true } });
    comprobar('el DM prepara cofres a la vista, escondidos y con llave', cA.ok && cB.ok && cL.ok, JSON.stringify({ cA, cB, cL }));
    await jug.leer(codigo);
    comprobar('el jugador ve el cofre a la vista pero no recibe el escondido', jug.estado.cofres?.some((c) => c.id === 'co-a') === true && !jug.ultimoJson.includes('COFRE-ESCONDIDO'));
    comprobar('ni lo que hay dentro, ni la nota del Máster', !jug.ultimoJson.includes('NOTA-DEL-COFRE') && !JSON.stringify(jug.estado.cofres).includes(fichaC.id));
    await dm.leer(codigo);
    comprobar('el DM sí lo recibe todo', dm.estado.cofres?.find((c) => c.id === 'co-a')?.lineas?.length === 2 && dm.ultimoJson.includes('NOTA-DEL-COFRE'));
    // Las categorías del Máster van en la misma tabla, sin SQL propio: de ellas solo sale lo que copia cada cofre
    const pesosT = { común: 100, 'poco común': 0, raro: 0, 'muy raro': 0, legendario: 0, artefacto: 0 };
    const tipoC = await dm.hacer(codigo, { tipo: 'guardar-tipo-cofre', tipoId: 'tc-1', datos: { nombre: 'Baúl de Mérida', tier: 1, pesos: pesosT, imagenUrl: 'https://x/baul.webp', lineas: [{ id: 'LINEA-DE-CATEGORIA', tipo: 'fija', fichaId: fichaC.id, cantidad: 1 }] } });
    const conTipo = await dm.hacer(codigo, { tipo: 'guardar-cofre', cofreId: 'co-t', datos: { nombre: 'De categoría', tier: 1, tipoId: 'tc-1', visible: true } });
    await jug.leer(codigo);
    await dm.leer(codigo);
    const suyoT = jug.estado.cofres?.find((c) => c.id === 'co-t');
    comprobar('el jugador ve el nombre y la imagen de la categoría de un cofre, pero no la categoría', tipoC.ok && conTipo.ok && suyoT?.aspecto?.nombre === 'Baúl de Mérida' && suyoT.aspecto.imagenUrl === 'https://x/baul.webp'
      && !jug.estado.cofres?.some((c) => c.id === 'tc-1') && !jug.ultimoJson.includes('LINEA-DE-CATEGORIA'), JSON.stringify({ tipoC, conTipo, suyoT }));
    comprobar('y al DM le llega entera', dm.estado.cofres?.find((c) => c.id === 'tc-1')?.clase === 'tipo' && dm.ultimoJson.includes('LINEA-DE-CATEGORIA'));
    const tocaT = await jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'guardar-tipo-cofre' }, p_cambios: [{ t: 'cofres', id: 'tc-1', v: 1, set: { nombre: 'x' } }] });
    comprobar('ni la cambia', tocaT.error?.code === '42501', err(tocaT));
    const vc = (id: string) => jug.filas.get(clave('cofres', id))?.v ?? 1;
    const coRpc = (tipo: string, cambio: Record<string, unknown>) => jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo }, p_cambios: [{ t: 'cofres', ...cambio }] });
    const abreSolo = await coRpc('pedir-cofre', { id: 'co-a', v: vc('co-a'), set: { abierto: { fecha: 1 } } });
    comprobar('saltándose la pantalla, el jugador no lo da por abierto', abreSolo.error?.code === '42501', err(abreSolo));
    const llave = await coRpc('pedir-cofre', { id: 'co-l', v: vc('co-l'), set: { pide: { fecha: 1, actor: 'x', personajeId: pj2.id } } });
    comprobar('ni pide abrir el que tiene llave', llave.error?.code === '42501', err(llave));
    const otro = await coRpc('pedir-cofre', { id: 'co-a', v: vc('co-a'), set: { pide: { fecha: 1, actor: 'x', personajeId: pj1.id } } });
    comprobar('ni lo pide por otro personaje', otro.error?.code === '42501', err(otro));
    const creaC = await coRpc('guardar-cofre', { id: 'co-j', v: null, set: { id: 'co-j', nombre: 'mío', tier: 1 } });
    comprobar('ni crea cofres', creaC.error?.code === '42501', err(creaC));
    const pide = await jug.hacer(codigo, { tipo: 'pedir-cofre', cofreId: 'co-a', personajeId: pj2.id });
    await dm.bajar(codigo);
    comprobar('pide abrirlo con su personaje y al DM le llega', pide.ok && dm.estado.cofres?.find((c) => c.id === 'co-a')?.pide?.personajeId === pj2.id, JSON.stringify(pide));
    const oroAntes = dm.estado.party.tesoro.po;
    const abre = await dm.hacer(codigo, { tipo: 'abrir-cofre', cofreId: 'co-a' });
    await jug.bajar(codigo);
    const abiertoJ = jug.estado.cofres?.find((c) => c.id === 'co-a');
    comprobar('la app del DM lo abre: al jugador le llega lo que salió, el objeto en el alijo y el oro en el tesoro',
      abre.ok && abiertoJ?.abierto?.salio.objetos[0]?.nombre === 'ESPADA-DEL-COFRE'
        && jug.estado.objetos.some((o) => o.nombre === 'ESPADA-DEL-COFRE' && o.propietario.tipo === 'alijo') && jug.estado.party.tesoro.po === oroAntes + 7,
      JSON.stringify({ abre, salio: abiertoJ?.abierto }));
    const otraVez = await dm.hacer(codigo, { tipo: 'abrir-cofre', cofreId: 'co-a' }).catch((e: Error) => ({ ok: false, error: e.message }));
    comprobar('y no se abre dos veces', !otraVez.ok, JSON.stringify(otraVez));

    // ── Cofres, vendedores y botín en el mapa (cosasMapa.ts): sin SQL propio ──
    await dm.hacer(codigo, { tipo: 'crear-escena', escenaId: 'esc-botin', nombre: 'Botín', visible: true });
    await dm.hacer(codigo, { tipo: 'crear-escena', escenaId: 'esc-botin-prep', nombre: 'Botín preparado' });
    const objetoSuelo = (id: string, nombre: string) => ({ ...objetoDeFicha(fichaC, id, 1), fichaId: undefined, nombre });
    const deja = await dm.hacer(codigo, { tipo: 'dejar-en-suelo', sitio: { escenaId: 'esc-botin', x: 2, y: 2 }, objetos: [objetoSuelo('os-1', 'ANILLO-DEL-SUELO')] });
    const dejaPrep = await dm.hacer(codigo, { tipo: 'dejar-en-suelo', sitio: { escenaId: 'esc-botin-prep', x: 2, y: 2 }, objetos: [objetoSuelo('os-2', 'ANILLO-PREPARADO')] });
    const ponePrep = await dm.hacer(codigo, { tipo: 'poner-cosa', cosa: 'cofre', cosaId: 'co-l', sitio: { escenaId: 'esc-botin-prep', x: 3, y: 3 } });
    await jug.leer(codigo);
    comprobar('el DM deja botín en el mapa y al jugador le llega el de la escena a la vista', deja.ok && dejaPrep.ok && ponePrep.ok && jug.estado.objetos.some((o) => o.id === 'os-1'), JSON.stringify({ deja, dejaPrep, ponePrep }));
    comprobar('pero no el de la escena preparada (ni su ficha), ni su cofre', !jug.ultimoJson.includes('ANILLO-PREPARADO') && !jug.estado.cofres?.some((c) => c.id === 'co-l'));
    const coge = await jug.hacer(codigo, { tipo: 'mover-objeto', objetoId: 'os-1', destino: { propietario: { tipo: 'personaje', id: pj2.id } } });
    const suelta = await jug.hacer(codigo, { tipo: 'mover-objeto', objetoId: 'os-1', destino: { propietario: { tipo: 'suelo', escenaId: 'esc-botin', x: 4, y: 4 } } });
    await dm.bajar(codigo);
    comprobar('el jugador lo coge y lo vuelve a dejar en otra casilla', coge.ok && suelta.ok && (dm.estado.objetos.find((o) => o.id === 'os-1')?.propietario as { x?: number } | undefined)?.x === 4, JSON.stringify({ coge, suelta }));
    const dinero = { ppt: 0, po: 3, pe: 0, pp: 0, pc: 0 };
    const antesPo = dm.estado.party.tesoro.po;
    const dejaPo = await jug.hacer(codigo, { tipo: 'soltar-monedas', bolsa: 'tesoro', monedas: dinero, sitio: { escenaId: 'esc-botin', x: 4, y: 4 }, objetoId: 'os-po' });
    await dm.bajar(codigo);
    const enElSuelo = dm.estado.objetos.some((o) => o.id === 'os-po') && dm.estado.party.tesoro.po === antesPo - 3;
    const cogePo = await jug.hacer(codigo, { tipo: 'coger-monedas', objetoId: 'os-po', bolsa: { personajeId: pj2.id } });
    await dm.bajar(codigo);
    comprobar('el jugador deja monedas en el suelo y las coge para su bolsa', dejaPo.ok && enElSuelo && cogePo.ok && !dm.estado.objetos.some((o) => o.id === 'os-po'), JSON.stringify({ dejaPo, enElSuelo, cogePo }));
    const ensena = await dm.hacer(codigo, { tipo: 'editar-escena', escenaId: 'esc-botin-prep', cambios: { visible: true } });
    await jug.leer(codigo);
    comprobar('al enseñar la escena preparada, llegan su botín y su cofre', ensena.ok && jug.estado.objetos.some((o) => o.id === 'os-2') && !!jug.estado.cofres?.some((c) => c.id === 'co-l'), JSON.stringify(ensena));

    // ── Cofres, fase 3 (26-cofres-llaves.sql): llaves y pruebas; la CD y la mejora no salen del servidor ──
    const cF = await dm.hacer(codigo, { tipo: 'guardar-cofre', cofreId: 'co-f', datos: { ...datosC, nombre: 'Forzable', visible: true, cerrado: true, prueba: 'herramientas', cd: 37, mejora: 41 } });
    comprobar('el DM prepara uno que se puede forzar (CD y mejora secretas)', cF.ok, JSON.stringify(cF));
    await jug.leer(codigo);
    const fJ = jug.estado.cofres?.find((c) => c.id === 'co-f');
    comprobar('el jugador sabe con qué se fuerza pero no la CD ni la mejora', fJ?.prueba === 'herramientas' && fJ.cd === undefined && fJ.mejora === undefined
      && !jug.ultimoJson.includes('"cd":37') && !jug.ultimoJson.includes('"mejora":41'), JSON.stringify(fJ));
    const conLlaveSin = await coRpc('pedir-cofre', { id: 'co-l', v: vc('co-l'), set: { pide: { fecha: 1, actor: 'x', personajeId: pj2.id, metodo: 'llave' } } });
    comprobar('no pide abrir con llave uno que no tiene llave', conLlaveSin.error?.code === '42501', err(conLlaveSin));
    const forzarMal = await coRpc('pedir-cofre', { id: 'co-l', v: vc('co-l'), set: { pide: { fecha: 1, actor: 'x', personajeId: pj2.id, metodo: 'forzar', total: 30 } } });
    comprobar('ni forzar uno que no se puede forzar', forzarMal.error?.code === '42501', err(forzarMal));
    const fuerza = await jug.hacer(codigo, { tipo: 'pedir-cofre', cofreId: 'co-f', personajeId: pj2.id, metodo: 'forzar', total: 12 });
    await dm.bajar(codigo);
    comprobar('pide forzarlo con su tirada y al DM le llega', fuerza.ok && dm.estado.cofres?.find((c) => c.id === 'co-f')?.pide?.total === 12, JSON.stringify(fuerza));
    const rechaza = await dm.hacer(codigo, { tipo: 'rechazar-cofre', cofreId: 'co-f', motivo: 'la cerradura resiste' });
    await jug.bajar(codigo);
    comprobar('la app del DM no lo abre y el intento queda a la vista', rechaza.ok && jug.estado.cofres?.find((c) => c.id === 'co-f')?.intentos?.[0]?.total === 12
      && !jug.estado.cofres?.find((c) => c.id === 'co-f')?.pide, JSON.stringify(rechaza));

    // ── Quién ve cada objeto (15-objetos-acceso.sql, A1.3) ──
    const deJug = dm.estado.objetos.find((o) => o.propietario.tipo === 'personaje' && o.propietario.id === pj2.id && !o.contenedor && !o.dentroDe && !o.equipadoEn)!;
    const molde = { ...deJug, propietario: { tipo: 'alijo' as const }, equipadoEn: null, cantidad: 1, fichaId: undefined, posicion: undefined };
    const creaObj = async (id: string, nombre: string) => dm.hacer(codigo, { tipo: 'crear-objeto', objeto: { ...molde, id, nombre, descripcion: `${nombre}-DESCRIPCION` } });
    const creados = [await creaObj('o-oculto', 'BOTIN-OCULTO'), await creaObj('o-raro', 'ANILLO-DE-VERDAD'), await creaObj('o-pj1', 'CARTA-PARA-PJ1')];
    const vis = [
      await dm.hacer(codigo, { tipo: 'visibilidad-objeto', objetoId: 'o-oculto', acceso: 'ninguno', loVen: null }),
      await dm.hacer(codigo, { tipo: 'visibilidad-objeto', objetoId: 'o-raro', acceso: 'limitado', loVen: null, aspecto: { nombre: 'Anillo sin identificar' } }),
      await dm.hacer(codigo, { tipo: 'visibilidad-objeto', objetoId: 'o-pj1', acceso: null, loVen: [pj1.id] }),
    ];
    comprobar('el DM esconde, deja sin identificar y reserva objetos', [...creados, ...vis].every((x) => x.ok), JSON.stringify([...creados, ...vis]));
    await jug.leer(codigo);
    comprobar('el jugador no recibe el objeto oculto (ni su ficha de la biblioteca)', !jug.ultimoJson.includes('BOTIN-OCULTO'));
    comprobar('ni lo que es el sin identificar: solo su aspecto', !jug.ultimoJson.includes('ANILLO-DE-VERDAD') && jug.ultimoJson.includes('Anillo sin identificar'));
    comprobar('ni el que es solo para otro personaje', !jug.ultimoJson.includes('CARTA-PARA-PJ1'));
    const anillo = jug.estado.objetos.find((o) => o.id === 'o-raro');
    comprobar('en su pantalla, el anillo se llama por su aspecto', anillo?.nombre === 'Anillo sin identificar', JSON.stringify(anillo));
    const mueve = await jug.hacer(codigo, { tipo: 'mover-objeto', objetoId: 'o-raro', destino: { propietario: { tipo: 'personaje', id: pj2.id } } });
    await dm.bajar(codigo);
    const real = dm.estado.objetos.find((o) => o.id === 'o-raro');
    comprobar('el jugador coge el anillo sin identificar y el DM lo ve con su nombre de verdad', mueve.ok && real?.nombre === 'ANILLO-DE-VERDAD'
      && real.propietario.tipo === 'personaje' && real.propietario.id === pj2.id, JSON.stringify({ mueve, real: real?.nombre }));
    // Sin su ficha de biblioteca (no le llega), la app se la ponía en cada cosa que hacía cualquiera y el servidor lo rechazaba todo
    await jug1.bajar(codigo);
    const nota = crearEntrada({ autor: pj1.nombre, quien: pj1.id, tipo: 'mensaje', texto: 'Hola' });
    const escribe = await jug1.hacer(codigo, { tipo: 'anotar', entrada: nota });
    comprobar('con un objeto sin identificar en manos de otro, su compañera puede seguir jugando', escribe.ok, escribe.error);
    const vOculto = jug.filas.get(clave('objetos', 'o-raro'))?.v ?? 1;
    const renombra = await jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'editar-objeto' }, p_cambios: [{ t: 'objetos', id: 'o-raro', v: vOculto, set: { nombre: 'Lo he adivinado', cantidad: 1 } }] });
    await dm.bajar(codigo);
    comprobar('saltándose la pantalla, el jugador no cambia lo que es (solo se guarda lo que ve)', !renombra.error && dm.estado.objetos.find((o) => o.id === 'o-raro')?.nombre === 'ANILLO-DE-VERDAD', renombra.error?.message);
    const destapa = await jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'editar-objeto' }, p_cambios: [{ t: 'objetos', id: 'o-raro', v: vOculto + 1, acceso: null, set: { cantidad: 1 } }] });
    comprobar('ni lo da por identificado', destapa.error?.code === '42501', destapa.error ? `${destapa.error.code}: ${destapa.error.message}` : 'lo dejó');
    const toca = await jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'mover-objeto' }, p_cambios: [{ t: 'objetos', id: 'o-oculto', v: 2, set: { propietario: { tipo: 'personaje', id: pj2.id } } }] });
    comprobar('ni toca el oculto', toca.error?.code === '42501', toca.error ? `${toca.error.code}: ${toca.error.message}` : 'lo dejó');
    const nuevoOculto = await jug.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'crear-objeto' }, p_cambios: [{ t: 'objetos', id: 'o-j', v: null, acceso: 'ninguno', set: { ...molde, id: 'o-j' } }] });
    comprobar('ni crea objetos ocultos', nuevoOculto.error?.code === '42501', nuevoOculto.error ? `${nuevoOculto.error.code}: ${nuevoOculto.error.message}` : 'lo dejó');
    const ident = await dm.hacer(codigo, { tipo: 'identificar-objeto', objetoId: 'o-raro' });
    await jug.bajar(codigo);
    comprobar('el DM lo identifica y al jugador le llega lo que es', ident.ok && jug.estado.objetos.find((o) => o.id === 'o-raro')?.nombre === 'ANILLO-DE-VERDAD', JSON.stringify(ident));
    const muestra = await dm.hacer(codigo, { tipo: 'visibilidad-objeto', objetoId: 'o-oculto', acceso: null, loVen: null });
    await jug.bajar(codigo);
    comprobar('y al mostrar el oculto, le llega', muestra.ok && !!jug.estado.objetos.find((o) => o.id === 'o-oculto'), JSON.stringify(muestra));
    const reEsconde = await dm.hacer(codigo, { tipo: 'visibilidad-objeto', objetoId: 'o-oculto', acceso: 'ninguno', loVen: null });
    await jug.bajar(codigo);
    comprobar('y al volver a esconderlo, desaparece de su navegador', reEsconde.ok && !jug.estado.objetos.find((o) => o.id === 'o-oculto'), JSON.stringify(reEsconde));

    // ── Contrahechizo de 2024 (A2.9): devuelve el espacio a quien lanzó, que es otro personaje ──
    const contra = { id: 'h-contra', nombre: 'Counterspell', tipo: 'conjuro' as const, coste: '1 reacción', conjuro: { nivel: 3 } };
    const prepCh = await dm.hacer(codigo, { tipo: 'cambiar-ficha', personajeId: pj2.id, campos: { edicion: '2024', habilidades: [...(dm.estado.personajes.find((p) => p.id === pj2.id)!.habilidades ?? []), contra] } });
    const prepLanza = await dm.hacer(codigo, { tipo: 'cambiar-ficha', personajeId: pj1.id, campos: { espaciosUsados: [1] } });
    const lanzada = { id: 'l-pj1', fecha: Date.now(), autor: pj1.nombre, quien: pj1.id, tipo: 'lanzamiento' as const,
      lanzamiento: { habilidadId: 'x', nombre: 'Bless', tipo: 'utilidad' as const, nivel: 1, nivelEspacio: 1, tiradas: [], objetivos: [] } };
    const anota = await dm.sb.rpc('aplicar_accion', { p_id: codigo, p_accion: { id: crypto.randomUUID(), tipo: 'escribir' }, p_cambios: [{ t: 'registro', id: lanzada.id, v: null, set: lanzada, quien: pj1.id }] });
    await jug.bajar(codigo);
    const { prepararContrahechizo } = await import('../src/domain/reacciones');
    const plan = prepararContrahechizo(jug.estado, pj2.id, 'h-contra', 'l-pj1', { generar: () => 1 });
    const ch = plan.ok ? await jug.hacer(codigo, { tipo: 'contrahechizo', personajeId: pj2.id, habilidadId: 'h-contra', entradaId: 'l-pj1', plan: plan.plan }) : { ok: false, error: plan.motivo };
    await dm.bajar(codigo);
    comprobar('Contrahechizo de 2024: el servidor deja devolver el espacio a quien lanzó (otro personaje)',
      prepCh.ok && prepLanza.ok && !anota.error && ch.ok && (dm.estado.personajes.find((p) => p.id === pj1.id)!.espaciosUsados?.[0] ?? 0) === 0,
      JSON.stringify({ prepCh, prepLanza, anota: anota.error?.message, ch }));

    // Una campaña en tablas no se abre ni se guarda por el camino viejo (28-cerrar-una-fila.sql): leer_party la daba
    // entera, con lo del DM y lo privado, a quien supiera el código
    const vieja = await dm.sb.rpc('guardar_party', { p_id: codigo, p_version: dm.version, p_estado: estado });
    comprobar('guardar la campaña entera en tablas pide recargar', vieja.error?.code === 'P0001', vieja.error?.message ?? 'lo dejó');
    const leida = await jug.sb.rpc('leer_party', { p_id: codigo });
    comprobar('leerla entera por el camino viejo pide recargar (no da lo secreto)', leida.error?.code === 'P0001' && !leida.data,
      leida.error?.message ?? 'la dio');
    const resumen = await fuera.sb.rpc('resumen_parties', { p_ids: [codigo] });
    const pjsResumen = ((resumen.data as { personajes?: Record<string, unknown>[] }[] | null)?.[0]?.personajes ?? []);
    comprobar('el resumen de campañas no da las notas del DM', !resumen.error && pjsResumen.length > 0 && pjsResumen.every((p) => !('notasDm' in p)),
      resumen.error?.message ?? JSON.stringify(pjsResumen.map((p) => Object.keys(p).includes('notasDm'))));
  } finally {
    const b = await dm.sb.rpc('borrar_party', { p_id: codigo });
    comprobar('el DM borra la campaña de prueba (y sus filas con ella)', !b.error && b.data === true, b.error?.message);
    if (!local) console.log(`\nBorrar los usuarios de prueba: delete from auth.users where id in ('${dm.usuario}', '${jug.usuario}', '${fuera.usuario}');`);
  }
  console.log(fallos ? `\n${fallos} comprobaciones fallan` : '\nTodo bien');
  process.exitCode = fallos ? 1 : 0;
}

await main();
await local?.parar();
