// Supabase de mentira para probar en este PC, sin nube (A5.6). Sirve lo que usa la web y los scripts:
//   - sesiones anónimas (/auth/v1),
//   - funciones (/rest/v1/rpc/…) y tablas sencillas (/rest/v1/pnj), con los permisos de verdad: cada petición entra
//     en la base como `authenticated` o `anon` con su usuario, igual que en Supabase, y las políticas y funciones son
//     los mismos SQL de supabase/ (base.ts los carga en PGlite),
//   - imágenes (/storage/v1, en memoria, con las políticas de storage.objects),
//   - tiempo real (/realtime/v1/websocket): canales con difusión y presencia, sin guardar nada.
// No verifica firmas: los tokens son de juguete. Nunca apuntar la web real aquí ni este servidor a datos reales.
//
//   npx tsx scripts/supabase-local/servidor.ts [puerto]   → imprime la URL y la clave para VITE_SUPABASE_*.

import type { PGlite, Transaction } from '@electric-sql/pglite';
import { createHash, randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
import { crearBase } from './base';

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
/** Un JWT de juguete (sin firma de verdad): supabase-js solo lee su contenido. */
export const tokenDe = (claims: Record<string, unknown>) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(claims)}.local`;
/** La «clave pública» del servidor local. */
export const CLAVE_LOCAL = tokenDe({ role: 'anon', iss: 'supabase-local' });

function leerToken(t: string | undefined): Record<string, unknown> | null {
  if (!t) return null;
  const p = t.replace(/^Bearer\s+/i, '').split('.')[1];
  if (!p) return null;
  try { return JSON.parse(Buffer.from(p, 'base64url').toString('utf8')); } catch { return null; }
}

/** Una petición o respuesta, para que las pruebas miren qué ha llegado a cada usuario. */
export interface Paso { usuario: string | null; ruta: string; estado: number; cuerpo: string }

export interface SupabaseLocal {
  url: string;
  clave: string;
  db: PGlite;
  /** Lo que el servidor ha contestado, por orden (solo las respuestas a /rest/v1). */
  pasos: Paso[];
  parar(): Promise<void>;
}

/** Con SUPABASE_LOCAL_LOG=1 cuenta por la consola lo que recibe (para depurar). */
const LOG = !!process.env.SUPABASE_LOCAL_LOG;
const log = (...x: unknown[]) => { if (LOG) console.log('[supabase-local]', ...x); };

class Cerrojo {
  private cola: Promise<unknown> = Promise.resolve();
  run<T>(f: () => Promise<T>): Promise<T> {
    const r = this.cola.then(f, f);
    this.cola = r.catch(() => {});
    return r;
  }
}

interface Firma { nombres: string[]; tipos: string[]; retset: boolean; vacia: boolean }

export async function arrancarSupabaseLocal(opciones: { puerto?: number; hasta?: string } = {}): Promise<SupabaseLocal> {
  const db = await crearBase({ hasta: opciones.hasta });
  const cerrojo = new Cerrojo();
  const pasos: Paso[] = [];
  const usuarios = new Map<string, string>(); // refresh token → usuario
  const archivos = new Map<string, { tipo: string; datos: Buffer }>(); // bucket/ruta → archivo
  const firmas = new Map<string, Firma[]>();

  async function firmasDe(fn: string): Promise<Firma[]> {
    let f = firmas.get(fn);
    if (f) return f;
    const r = await db.query<{ nombres: string[] | null; modos: string[] | null; tipos: string[]; retset: boolean; vacia: boolean }>(
      `select p.proargnames as nombres, p.proargmodes::text[] as modos, p.proretset as retset,
              p.prorettype = 'void'::regtype as vacia,
              array(select format_type(t, null) from unnest(p.proargtypes::oid[]) t) as tipos
         from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname = $1`, [fn]);
    f = r.rows.map((x) => {
      const entrada = (x.nombres ?? []).filter((_, i) => !x.modos || x.modos[i] === 'i' || x.modos[i] === 'b');
      return { nombres: entrada, tipos: x.tipos, retset: x.retset, vacia: x.vacia };
    });
    firmas.set(fn, f);
    return f;
  }

  const valorSql = (tipo: string, n: number) =>
    tipo === 'jsonb' || tipo === 'json' ? `$${n}::jsonb::${tipo}`
      : tipo.endsWith('[]') ? `array(select jsonb_array_elements_text($${n}::jsonb))::${tipo}`
        : `($${n}::jsonb #>> '{}')::${tipo}`;

  /** Ejecuta algo con el papel y el usuario de la petición, como PostgREST. */
  function comoUsuario<T>(claims: Record<string, unknown> | null, cabeceras: Record<string, string>, f: (tx: Transaction) => Promise<T>) {
    return cerrojo.run(() => db.transaction(async (tx) => {
      const papel = claims?.role === 'authenticated' ? 'authenticated' : 'anon';
      await tx.query(
        `select set_config('role', $1, true), set_config('request.jwt.claims', $2, true),
                set_config('request.jwt.claim.sub', $3, true), set_config('request.headers', $4, true)`,
        [papel, JSON.stringify(claims ?? { role: 'anon' }), String(claims?.sub ?? ''), JSON.stringify(cabeceras)]);
      return f(tx);
    }));
  }

  function errorPg(e: unknown, conSesion: boolean): { estado: number; cuerpo: unknown } {
    const x = e as { code?: string; message?: string; detail?: string; hint?: string };
    const code = x.code ?? 'XX000';
    const estado = code === '42501' ? (conSesion ? 403 : 401) : code === '23505' ? 409 : code === 'P0002' ? 404
      : code.startsWith('PGRST') ? 400 : code === '42883' ? 404 : 400;
    return { estado, cuerpo: { code, message: x.message ?? String(e), details: x.detail ?? null, hint: x.hint ?? null } };
  }

  async function rpc(fn: string, args: Record<string, unknown>, claims: Record<string, unknown> | null, cab: Record<string, string>) {
    const candidatas = (await firmasDe(fn)).filter((f) => Object.keys(args).every((k) => f.nombres.includes(k)));
    if (!candidatas.length) return { estado: 404, cuerpo: { code: 'PGRST202', message: `No existe la función public.${fn}` } };
    const f = candidatas.sort((a, b) => a.nombres.length - b.nombres.length)[0];
    const claves = Object.keys(args);
    const lista = claves.map((k, i) => `${k} => ${valorSql(f.tipos[f.nombres.indexOf(k)], i + 1)}`).join(', ');
    const llamada = `public.${fn}(${lista})`;
    const sql = f.vacia ? `select ${llamada}, null::jsonb as r`
      : f.retset ? `select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) as r from ${llamada} t`
        : `select to_jsonb(${llamada}) as r`;
    try {
      const r = await comoUsuario(claims, cab, (tx) => tx.query<{ r: unknown }>(sql, claves.map((k) => JSON.stringify(args[k] ?? null))));
      return f.vacia ? { estado: 204, cuerpo: null } : { estado: 200, cuerpo: r.rows[0]?.r ?? null };
    } catch (e) {
      return errorPg(e, !!claims?.sub);
    }
  }

  // ── Tablas: lo justo de PostgREST para public.pnj (select con alias y flechas, eq, order, range, insert, update, delete)
  const ident = (s: string) => {
    if (!/^[a-z_][a-z0-9_]*$/i.test(s)) throw Object.assign(new Error(`Columna no válida: ${s}`), { code: 'PGRST100' });
    return `"${s}"`;
  };
  function columna(expr: string): string {
    const partes = expr.split(/(->>|->)/);
    let sql = ident(partes[0]);
    for (let i = 1; i < partes.length; i += 2) sql += `${partes[i]}'${partes[i + 1].replace(/'/g, "''")}'`;
    return sql;
  }
  function seleccion(sel: string | null): string {
    if (!sel || sel === '*') return '*';
    return sel.split(',').map((c) => {
      const [alias, expr] = c.includes(':') ? c.split(':') : [c.split(/->>?/).pop()!, c];
      return `${columna(expr)} as ${ident(alias)}`;
    }).join(', ');
  }

  async function tabla(metodo: string, nombre: string, q: URLSearchParams, cuerpo: unknown, claims: Record<string, unknown> | null,
    cab: Record<string, string>): Promise<{ estado: number; cuerpo: unknown; rango?: string }> {
    try {
      const t = `public.${ident(nombre)}`;
      const params: string[] = [];
      const filtros: string[] = [];
      for (const [k, v] of q) {
        if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue;
        const m = /^eq\.(.*)$/s.exec(v);
        if (!m) throw Object.assign(new Error(`Filtro no soportado: ${k}=${v}`), { code: 'PGRST100' });
        params.push(m[1]);
        filtros.push(`${ident(k)}::text = $${params.length}`);
      }
      const donde = filtros.length ? ` where ${filtros.join(' and ')}` : '';
      const sel = seleccion(q.get('select'));
      const devolver = (cab.prefer ?? '').includes('return=representation') || q.has('select');
      let sql: string;
      if (metodo === 'GET' || metodo === 'HEAD') {
        const orden = q.get('order')?.split(',').map((o) => {
          const [c, dir] = o.split('.');
          return `${columna(c)} ${dir === 'desc' ? 'desc' : 'asc'}`;
        }).join(', ');
        sql = `select ${sel} from ${t}${donde}${orden ? ` order by ${orden}` : ''}`
          + `${q.get('limit') ? ` limit ${Number(q.get('limit'))}` : ''}${q.get('offset') ? ` offset ${Number(q.get('offset'))}` : ''}`;
      } else if (metodo === 'POST') {
        const filas = Array.isArray(cuerpo) ? cuerpo : [cuerpo];
        const cols = Object.keys(filas[0] ?? {}).map(ident).join(', ');
        params.push(JSON.stringify(filas));
        sql = `insert into ${t} (${cols}) select ${cols} from jsonb_populate_recordset(null::${t}, $${params.length})`
          + (devolver ? ` returning ${sel}` : '');
      } else if (metodo === 'PATCH') {
        const cols = Object.keys(cuerpo as object).map(ident).join(', ');
        params.push(JSON.stringify(cuerpo));
        sql = `update ${t} set (${cols}) = (select ${cols} from jsonb_populate_record(null::${t}, $${params.length}))${donde}`
          + (devolver ? ` returning ${sel}` : '');
      } else if (metodo === 'DELETE') {
        sql = `delete from ${t}${donde}${devolver ? ` returning ${sel}` : ''}`;
      } else {
        return { estado: 405, cuerpo: { message: 'Método no soportado' } };
      }
      const r = await comoUsuario(claims, cab, (tx) => tx.query<Record<string, unknown>>(sql, params));
      const filas = r.rows;
      if ((cab.accept ?? '').includes('vnd.pgrst.object')) {
        if (filas.length !== 1) return { estado: 406, cuerpo: { code: 'PGRST116', message: `Se esperaba una fila y hay ${filas.length}`, details: null, hint: null } };
        return { estado: 200, cuerpo: filas[0] };
      }
      const desde = Number(q.get('offset') ?? 0);
      return { estado: metodo === 'POST' && !devolver ? 201 : devolver || metodo === 'GET' ? 200 : 204, cuerpo: devolver || metodo === 'GET' ? filas : null,
        rango: `${desde}-${desde + filas.length - 1}/*` };
    } catch (e) {
      return errorPg(e, !!claims?.sub);
    }
  }

  // ── Imágenes: en memoria; los permisos, las políticas de storage.objects
  async function almacen(metodo: string, ruta: string, cuerpo: Buffer, tipo: string, claims: Record<string, unknown> | null,
    cab: Record<string, string>): Promise<{ estado: number; cuerpo: unknown; tipo?: string }> {
    const publica = /^\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/.exec(ruta);
    if (publica && metodo === 'GET') {
      const a = archivos.get(`${publica[1]}/${decodeURIComponent(publica[2])}`);
      return a ? { estado: 200, cuerpo: a.datos, tipo: a.tipo } : { estado: 404, cuerpo: { message: 'Not found' } };
    }
    const lista = /^\/storage\/v1\/object\/list\/([^/]+)$/.exec(ruta);
    try {
      if (lista && metodo === 'POST') {
        const p = JSON.parse(cuerpo.toString() || '{}') as { prefix?: string; limit?: number };
        const r = await comoUsuario(claims, cab, (tx) => tx.query<{ name: string; id: string; created_at: string; updated_at: string; metadata: unknown }>(
          `select split_part(name, '/', -1) as name, id, created_at, updated_at, metadata from storage.objects
            where bucket_id = $1 and name like $2 || '/%' order by name limit $3`, [lista[1], p.prefix ?? '', p.limit ?? 100]));
        return { estado: 200, cuerpo: r.rows };
      }
      const obj = /^\/storage\/v1\/object\/([^/]+)\/?(.*)$/.exec(ruta);
      if (!obj) return { estado: 404, cuerpo: { message: 'Not found' } };
      const [, bucket, nombre] = obj;
      if ((metodo === 'POST' || metodo === 'PUT') && nombre) {
        const n = decodeURIComponent(nombre);
        // storage-js manda los Blob como formulario (multipart): se guarda solo el archivo
        const parte = tipo.startsWith('multipart/form-data') ? primeraParte(cuerpo, tipo) : null;
        if (parte) { cuerpo = parte.datos; tipo = parte.tipo; }
        await comoUsuario(claims, cab, (tx) => tx.query(
          `insert into storage.objects (bucket_id, name, owner, metadata) values ($1, $2, $3, $4)
           on conflict (bucket_id, name) do update set updated_at = now(), metadata = excluded.metadata`,
          [bucket, n, claims?.sub ?? null, JSON.stringify({ size: cuerpo.length, mimetype: tipo })]));
        archivos.set(`${bucket}/${n}`, { tipo, datos: cuerpo });
        return { estado: 200, cuerpo: { Key: `${bucket}/${n}`, Id: randomUUID() } };
      }
      if (metodo === 'DELETE') {
        const p = JSON.parse(cuerpo.toString() || '{}') as { prefixes?: string[] };
        const r = await comoUsuario(claims, cab, (tx) => tx.query<{ name: string }>(
          `delete from storage.objects where bucket_id = $1 and name = any($2::text[]) returning name`, [bucket, p.prefixes ?? []]));
        for (const f of r.rows) archivos.delete(`${bucket}/${f.name}`);
        return { estado: 200, cuerpo: r.rows };
      }
      return { estado: 405, cuerpo: { message: 'Método no soportado' } };
    } catch (e) {
      const x = errorPg(e, !!claims?.sub);
      return { estado: x.estado === 401 || x.estado === 403 ? 400 : x.estado, cuerpo: { statusCode: String(x.estado), error: 'Unauthorized', message: (x.cuerpo as { message: string }).message } };
    }
  }

  // ── Sesiones anónimas
  async function sesionNueva(usuario?: string) {
    const id = usuario ?? randomUUID();
    if (!usuario) await cerrojo.run(() => db.query('insert into auth.users (id) values ($1)', [id]));
    const refresh = randomUUID();
    usuarios.set(refresh, id);
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const user = { id, aud: 'authenticated', role: 'authenticated', is_anonymous: true, app_metadata: {}, user_metadata: {},
      created_at: new Date().toISOString(), identities: [] };
    return {
      access_token: tokenDe({ sub: id, role: 'authenticated', aud: 'authenticated', exp, is_anonymous: true, iss: 'supabase-local' }),
      token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: refresh, user,
    };
  }

  const leerCuerpo = (req: IncomingMessage) => new Promise<Buffer>((ok, mal) => {
    const trozos: Buffer[] = [];
    req.on('data', (c: Buffer) => trozos.push(c)).on('end', () => ok(Buffer.concat(trozos))).on('error', mal);
  });

  function responder(res: ServerResponse, estado: number, cuerpo: unknown, extra: Record<string, string> = {}) {
    const esBuffer = Buffer.isBuffer(cuerpo);
    res.writeHead(estado, {
      'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range, date',
      'content-type': esBuffer ? (extra['content-type'] ?? 'application/octet-stream') : 'application/json', ...extra,
    });
    res.end(esBuffer ? cuerpo : cuerpo === null && estado === 204 ? undefined : JSON.stringify(cuerpo));
  }

  async function atender(req: IncomingMessage, res: ServerResponse) {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,PATCH,PUT,DELETE,HEAD,OPTIONS',
        'access-control-allow-headers': req.headers['access-control-request-headers'] ?? '*', 'access-control-max-age': '600',
      });
      res.end();
      return;
    }
    const url = new URL(req.url ?? '/', 'http://local');
    const ruta = url.pathname;
    const metodo = req.method ?? 'GET';
    log(metodo, ruta);
    const cuerpo = await leerCuerpo(req);
    const claims = leerToken(req.headers.authorization);
    const cab: Record<string, string> = {};
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') cab[k.toLowerCase()] = v;
    const json = () => { try { return JSON.parse(cuerpo.toString() || '{}'); } catch { return {}; } };

    if (ruta === '/') return responder(res, 200, { servidor: 'supabase-local' });
    if (ruta === '/auth/v1/signup' && metodo === 'POST') return responder(res, 200, await sesionNueva());
    if (ruta === '/auth/v1/token' && metodo === 'POST') {
      const usuario = usuarios.get(String(json().refresh_token ?? ''));
      return usuario ? responder(res, 200, await sesionNueva(usuario))
        : responder(res, 400, { error: 'invalid_grant', error_description: 'Refresh token no válido' });
    }
    if (ruta === '/auth/v1/user' && metodo === 'GET') {
      if (!claims?.sub) return responder(res, 401, { message: 'Sin sesión' });
      return responder(res, 200, { id: claims.sub, aud: 'authenticated', role: 'authenticated', is_anonymous: true, app_metadata: {}, user_metadata: {} });
    }
    if (ruta === '/auth/v1/logout') return responder(res, 204, null);

    const r = /^\/rest\/v1\/rpc\/([a-z_0-9]+)$/.exec(ruta);
    if (r) {
      const args = metodo === 'GET' ? Object.fromEntries(url.searchParams) : json();
      const x = await rpc(r[1], args, claims, cab);
      pasos.push({ usuario: (claims?.sub as string) ?? null, ruta, estado: x.estado, cuerpo: JSON.stringify(x.cuerpo) });
      return responder(res, x.estado, x.cuerpo);
    }
    const t = /^\/rest\/v1\/([a-z_0-9]+)$/.exec(ruta);
    if (t) {
      const x = await tabla(metodo, t[1], url.searchParams, cuerpo.length ? json() : null, claims, cab);
      pasos.push({ usuario: (claims?.sub as string) ?? null, ruta, estado: x.estado, cuerpo: JSON.stringify(x.cuerpo) });
      return responder(res, x.estado, x.cuerpo, x.rango ? { 'content-range': x.rango } : {});
    }
    if (ruta.startsWith('/storage/v1/')) {
      const x = await almacen(metodo, ruta, cuerpo, cab['content-type'] ?? 'application/octet-stream', claims, cab);
      return responder(res, x.estado, x.cuerpo, x.tipo ? { 'content-type': x.tipo } : {});
    }
    responder(res, 404, { message: `No existe ${ruta}` });
  }

  const servidor: Server = createServer((req, res) => {
    atender(req, res).catch((e) => responder(res, 500, { message: (e as Error).message }));
  });
  const realtime = new TiempoReal();
  servidor.on('upgrade', (req, socket) => {
    if (!(req.url ?? '').startsWith('/realtime/v1/websocket')) { socket.destroy(); return; }
    realtime.aceptar(req, socket);
  });

  await new Promise<void>((ok) => servidor.listen(opciones.puerto ?? 0, '127.0.0.1', ok));
  const puerto = (servidor.address() as { port: number }).port;
  return {
    url: `http://127.0.0.1:${puerto}`,
    clave: CLAVE_LOCAL,
    db,
    pasos,
    async parar() {
      realtime.cerrarTodo();
      await new Promise<void>((ok) => servidor.close(() => ok()));
      await db.close();
    },
  };
}

/** El archivo de un cuerpo multipart/form-data (lo que manda storage-js al subir un Blob, tras «cacheControl»). */
function primeraParte(cuerpo: Buffer, tipo: string): { datos: Buffer; tipo: string } | null {
  const limite = /boundary=(?:"([^"]+)"|([^;]+))/.exec(tipo);
  if (!limite) return null;
  const sep = Buffer.from(`--${limite[1] ?? limite[2]}`);
  let ini = cuerpo.indexOf(sep);
  while (ini >= 0) {
    const finCab = cuerpo.indexOf('\r\n\r\n', ini);
    const fin = finCab < 0 ? -1 : cuerpo.indexOf(sep, finCab);
    if (fin < 0) return null;
    const cab = cuerpo.subarray(ini, finCab).toString('utf8');
    if (/filename=/i.test(cab)) {
      return { datos: cuerpo.subarray(finCab + 4, fin - 2), tipo: /content-type:\s*([^\r\n]+)/i.exec(cab)?.[1]?.trim() ?? 'application/octet-stream' };
    }
    ini = fin;
  }
  return null;
}

// ── Tiempo real: lo justo del protocolo Phoenix de Supabase Realtime (vsn 2.0.0): unirse, latido, difusión y presencia.
type Mensaje = [string | null, string | null, string, string, unknown];
interface Union { topic: string; joinRef: string | null; self: boolean; clave: string; ack: boolean }

let conexiones = 0;

class Conexion {
  private resto = Buffer.alloc(0);
  /** Número de la conexión, para los registros. */
  readonly n = ++conexiones;
  readonly uniones = new Map<string, Union>();
  constructor(readonly socket: Duplex, readonly rt: TiempoReal) {
    socket.on('data', (d: Buffer) => this.recibir(d));
    socket.on('close', () => rt.desconectar(this));
    socket.on('error', () => socket.destroy());
  }

  private recibir(d: Buffer) {
    this.resto = Buffer.concat([this.resto, d]);
    for (;;) {
      if (this.resto.length < 2) return;
      const b0 = this.resto[0], b1 = this.resto[1];
      const opcode = b0 & 0x0f;
      let largo = b1 & 0x7f;
      let pos = 2;
      if (largo === 126) { if (this.resto.length < 4) return; largo = this.resto.readUInt16BE(2); pos = 4; }
      else if (largo === 127) { if (this.resto.length < 10) return; largo = Number(this.resto.readBigUInt64BE(2)); pos = 10; }
      const mascara = (b1 & 0x80) ? this.resto.subarray(pos, pos + 4) : null;
      if (mascara) pos += 4;
      if (this.resto.length < pos + largo) return;
      const datos = Buffer.from(this.resto.subarray(pos, pos + largo));
      if (mascara) for (let i = 0; i < datos.length; i++) datos[i] ^= mascara[i % 4];
      this.resto = this.resto.subarray(pos + largo);
      if (opcode === 8) { this.socket.end(); return; }
      if (opcode === 9) { this.marco(10, datos); continue; }
      if (opcode === 1) this.rt.mensaje(this, JSON.parse(datos.toString('utf8')) as Mensaje);
      else if (opcode === 2) this.rt.binario(this, datos);
    }
  }

  marco(opcode: number, datos: Buffer) {
    const n = datos.length;
    const cab = n < 126 ? Buffer.from([0x80 | opcode, n])
      : n < 65536 ? Buffer.concat([Buffer.from([0x80 | opcode, 126]), Buffer.from([n >> 8, n & 0xff])])
        : (() => { const b = Buffer.alloc(10); b[0] = 0x80 | opcode; b[1] = 127; b.writeBigUInt64BE(BigInt(n), 2); return b; })();
    if (!this.socket.destroyed) this.socket.write(Buffer.concat([cab, datos]));
  }

  enviar(m: Mensaje) { this.marco(1, Buffer.from(JSON.stringify(m))); }
}

class TiempoReal {
  private conexiones = new Set<Conexion>();
  private presencia = new Map<string, Map<Conexion, { clave: string; metas: Record<string, unknown>[] }>>();

  aceptar(req: IncomingMessage, socket: Duplex) {
    const clave = req.headers['sec-websocket-key'];
    if (typeof clave !== 'string') { socket.destroy(); return; }
    const acepta = createHash('sha1').update(`${clave}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${acepta}\r\n\r\n`);
    this.conexiones.add(new Conexion(socket, this));
  }

  cerrarTodo() { for (const c of this.conexiones) c.socket.destroy(); }

  desconectar(c: Conexion) {
    this.conexiones.delete(c);
    for (const topic of [...c.uniones.keys()]) this.salir(c, topic);
  }

  private miembros(topic: string) { return [...this.conexiones].filter((c) => c.uniones.has(topic)); }

  private difundir(origen: Conexion, topic: string, event: string, payload: unknown) {
    for (const c of this.miembros(topic)) {
      if (c === origen && !c.uniones.get(topic)!.self) continue;
      c.enviar([null, null, topic, 'broadcast', { type: 'broadcast', event, payload }]);
    }
  }

  private salir(c: Conexion, topic: string) {
    c.uniones.delete(topic);
    const p = this.presencia.get(topic);
    const yo = p?.get(c);
    if (p && yo) {
      p.delete(c);
      for (const o of this.miembros(topic)) o.enviar([null, null, topic, 'presence_diff', { joins: {}, leaves: { [yo.clave]: { metas: yo.metas } } }]);
    }
  }

  mensaje(c: Conexion, [joinRef, ref, topic, event, payload]: Mensaje) {
    if (event !== 'heartbeat') log('ws', c.n, topic, event, JSON.stringify(payload).slice(0, 80));
    const ok = (response: unknown = {}) => c.enviar([joinRef, ref, topic, 'phx_reply', { status: 'ok', response }]);
    if (topic === 'phoenix' && event === 'heartbeat') return ok();
    if (event === 'phx_join') {
      const cfg = ((payload as { config?: { broadcast?: { self?: boolean; ack?: boolean }; presence?: { key?: string } } })?.config) ?? {};
      c.uniones.set(topic, { topic, joinRef, self: !!cfg.broadcast?.self, ack: !!cfg.broadcast?.ack, clave: cfg.presence?.key || randomUUID() });
      ok({ postgres_changes: [] });
      const p = this.presencia.get(topic);
      const estado: Record<string, { metas: Record<string, unknown>[] }> = {};
      for (const v of p?.values() ?? []) (estado[v.clave] ??= { metas: [] }).metas.push(...v.metas);
      c.enviar([joinRef, null, topic, 'presence_state', estado]);
      return;
    }
    if (event === 'phx_leave') { ok(); this.salir(c, topic); return; }
    if (event === 'access_token') return ok();
    if (event === 'broadcast') {
      const b = payload as { event: string; payload: unknown };
      this.difundir(c, topic, b.event, b.payload);
      return ok();
    }
    if (event === 'presence') {
      const u = c.uniones.get(topic);
      const pr = payload as { event: string; payload?: Record<string, unknown> };
      if (!u) return ok();
      let mapa = this.presencia.get(topic);
      if (!mapa) this.presencia.set(topic, mapa = new Map());
      const antes = mapa.get(c);
      if (pr.event === 'track') {
        const meta = { ...(pr.payload ?? {}), phx_ref: randomUUID() };
        mapa.set(c, { clave: u.clave, metas: [meta] });
        const diff = { joins: { [u.clave]: { metas: [meta] } }, leaves: antes ? { [u.clave]: { metas: antes.metas } } : {} };
        ok();
        for (const o of this.miembros(topic)) o.enviar([null, null, topic, 'presence_diff', diff]);
      } else {
        mapa.delete(c);
        ok();
        if (antes) for (const o of this.miembros(topic)) o.enviar([null, null, topic, 'presence_diff', { joins: {}, leaves: { [u.clave]: { metas: antes.metas } } }]);
      }
      return;
    }
    ok();
  }

  /** Difusión binaria del cliente (tipo 3: user broadcast push). */
  binario(c: Conexion, d: Buffer) {
    if (d[0] !== 3) return;
    const [lJoin, lRef, lTopic, lEvento, lMeta, codificacion] = [d[1], d[2], d[3], d[4], d[5], d[6]];
    let pos = 7;
    const texto = (n: number) => { const s = d.subarray(pos, pos + n).toString('utf8'); pos += n; return s; };
    const joinRef = texto(lJoin) || null, ref = texto(lRef) || null, topic = texto(lTopic), evento = texto(lEvento);
    texto(lMeta);
    const resto = d.subarray(pos);
    const payload = codificacion === 1 ? JSON.parse(resto.toString('utf8') || '{}') : resto.toString('base64');
    log('ws', c.n, topic, 'broadcast', evento, `a ${this.miembros(topic).length - 1} más`);
    this.difundir(c, topic, evento, payload);
    if (ref) c.enviar([joinRef, ref, topic, 'phx_reply', { status: 'ok', response: {} }]);
  }
}

// Arranque desde la línea de órdenes
// En Windows la ruta lleva barras invertidas: se mira solo el nombre del archivo
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop()!)) {
  const puerto = Number(process.argv[2] ?? 54321);
  const s = await arrancarSupabaseLocal({ puerto });
  console.log(`Supabase local (PGlite) en ${s.url}`);
  console.log(`VITE_SUPABASE_URL=${s.url}`);
  console.log(`VITE_SUPABASE_ANON_KEY=${s.clave}`);
}
