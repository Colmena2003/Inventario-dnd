// Sincronización entre jugadores con Supabase. Cada party es una fila de la tabla `parties` con todo el
// estado en JSON y un número de versión (supabase/esquema.sql). La app no toca la tabla: solo llama a las
// funciones por código de supabase/04-funciones-por-codigo.sql (leer_party, guardar_party…), de modo que
// hace falta conocer el código de una party para leerla o cambiarla (una vez ejecutado 05-cerrar-parties.sql).
// Las imágenes van en el bucket `imagenes`, en una carpeta con el código; cada petición de una party lleva la
// cabecera `x-party` con su código y las políticas de almacenamiento solo dejan tocar esa carpeta.
//
// Cada cambio es una acción con nombre (domain/acciones.ts): solo datos, con quién la hace y los dados ya tirados.
// Se aplica al momento en pantalla con el reductor y se envía con «actualiza si la versión sigue siendo N». Si otro
// jugador guardó antes, se descarga su estado y se vuelven a aplicar encima las acciones pendientes: así dos jugadores
// que mueven objetos a la vez no se pisan, y un movimiento que ya no vale (el objeto lo cogió otro) se descarta.
// Las acciones pendientes se guardan en el navegador (localStorage): si se recarga o se cierra la pestaña sin
// conexión, al volver a abrir la campaña siguen ahí y se envían.
//
// El estado solo viaja una vez por jugador. Quien guarda difunde únicamente el número de versión (`broadcast`)
// y los demás bajan el estado una vez. No se escucha `postgres_changes`, que entregaría además la fila entera a
// cada jugador. Como un aviso se puede perder, y los clientes de antes guardan sin avisar, también se mira de vez
// en cuando la versión (`version_party`), que apenas pesa.
// Por el mismo canal viajan las tiradas de dados, que no se guardan: solo las ve quien está conectado.

import { fetchConHora } from './horaServidor';
import { esErrorDeRed, SIN_CONEXION, textoError } from './errorRed';
import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import { aplicarAccion, ErrorAccion, esAccion, probarAccion, type Accion } from '../domain/acciones';
import type { Propiedad } from '../domain/propiedad';
import type { Rol } from '../domain/roles';
import type { Estado } from '../domain/tipos';

// ── Cola de acciones pendientes, guardada en el navegador ────────────────

const PREFIJO_COLA = 'cofre:pendientes:';

/** Las acciones que este navegador no había podido enviar a esa campaña (las que no se entienden, fuera). */
export function leerCola(codigo: string): Accion[] {
  try {
    const l = JSON.parse(localStorage.getItem(PREFIJO_COLA + codigo) ?? '[]') as unknown;
    return Array.isArray(l) ? l.filter(esAccion) : [];
  } catch {
    return [];
  }
}

/**
 * Guarda la cola (vacía: la borra). false si no cabe: siguen en memoria mientras la pestaña esté abierta. Con `mias`
 * (los ids que ha llevado esta ventana), respeta las que haya apuntado otra ventana de este navegador: guardando solo
 * las propias se borraban las suyas, y si se cerraba sin conexión se perdían.
 */
export function guardarCola(codigo: string, propias: Accion[], mias?: Set<string>): boolean {
  propias.forEach((a) => mias?.add(a.id));
  const cola = mias ? [...leerCola(codigo).filter((a) => !mias.has(a.id)), ...propias] : propias;
  try {
    if (cola.length) localStorage.setItem(PREFIJO_COLA + codigo, JSON.stringify(cola));
    else localStorage.removeItem(PREFIJO_COLA + codigo);
    return true;
  } catch {
    return false;
  }
}

/** local: sin Supabase o sin party; el resto, el estado de la conexión con la party. */
export type Conexion = 'local' | 'conectando' | 'sincronizado' | 'guardando' | 'sin-conexion';

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const CLAVE = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const BUCKET = 'imagenes';
/** Cada cuánto se mira si hay versión nueva por si no llegó ningún aviso (solo con la pestaña a la vista). */
const COMPROBAR_MS = 15_000;
/** Lo que espera un clic antes de subir, por si llegan más detrás (se suben todos juntos). */
const JUNTAR_MS = 300;

/** Hay Supabase configurado (variables VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY). */
export const supabaseDisponible = !!(URL && CLAVE);

let cliente: SupabaseClient | null = null;
/**
 * Cliente general. Lleva la sesión anónima de este navegador (asegurarSesion), guardada en localStorage para que
 * cada navegador siga siendo el mismo usuario al recargar.
 */
function sb(): SupabaseClient {
  if (!supabaseDisponible) throw new Error('Supabase no está configurado');
  cliente ??= createClient(URL!, CLAVE!, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'cofre:sesion' }, global: { fetch: fetchConHora } });
  return cliente;
}

/** El token de la sesión anónima, o null sin sesión (entonces se llama con la clave pública, como antes). */
async function token(): Promise<string | null> {
  const { data } = await sb().auth.getSession();
  return data.session?.access_token ?? null;
}

/** El usuario anónimo de este navegador, o null sin sesión (para firmar las acciones; el servidor mira su sesión). */
export async function usuarioActual(): Promise<string | null> {
  if (!(await asegurarSesion())) return null;
  const { data } = await sb().auth.getSession();
  return data.session?.user.id ?? null;
}

let sesion: Promise<boolean> | null = null;

/**
 * Abre (o recupera) la sesión anónima de este navegador: un usuario de Supabase sin correo ni contraseña con el que
 * el servidor sabe quién es quién en cada campaña (supabase/06-miembros.sql). Devuelve false si no hay sesión: el
 * servidor no tiene aún las funciones de miembros o no permite sesiones anónimas. Entonces todo sigue como antes,
 * con el rol en el navegador.
 */
export function asegurarSesion(): Promise<boolean> {
  if (!supabaseDisponible) return Promise.resolve(false);
  sesion ??= (async () => {
    try {
      if (await token()) return true;
      // Sin las funciones de miembros, una sesión dejaría al navegador sin permiso para las de 04 (que eran solo
      // de `anon`). mi_rol existe pero no es de `anon`: responde «permiso denegado» (42501) solo si ya está el 06
      const { error: sonda } = await sb().rpc('mi_rol', { p_id: '' });
      if (sonda?.code !== '42501') return false;
      const { error } = await sb().auth.signInAnonymously();
      return !error;
    } catch {
      return false;
    }
  })();
  return sesion;
}

/**
 * Cliente de una party: igual que el general pero cada petición lleva su código en la cabecera `x-party`,
 * que es lo que miran las políticas de las imágenes. Uno por código.
 */
const porCodigo = new Map<string, SupabaseClient>();
export function sbDe(codigo: string): SupabaseClient {
  if (!supabaseDisponible) throw new Error('Supabase no está configurado');
  let c = porCodigo.get(codigo);
  if (!c) {
    // Usa el token de la sesión del cliente general (no abre otra sesión); sin sesión, la clave pública
    c = createClient(URL!, CLAVE!, { accessToken: token, global: { headers: { 'x-party': codigo }, fetch: fetchConHora } });
    porCodigo.set(codigo, c);
  }
  return c;
}

/** Código corto y fácil de dictar en la mesa: sin 0/O ni 1/I/L. */
export function nuevoCodigo() {
  const letras = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const r = crypto.getRandomValues(new Uint32Array(6));
  return Array.from(r, (n) => letras[n % letras.length]).join('');
}

export const normalizarCodigo = (s: string) => s.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

export const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));


/**
 * `descartado`: un cambio de este jugador no se ha aplicado. `true` si ya no valía sobre lo que guardó otro; un
 * texto con el motivo si el servidor lo rechazó (no se arreglaría reintentando).
 */
/** `porEnviar`: cuántas acciones de este navegador esperan a guardarse (están a salvo en el navegador). */
export type Emitir = (estado: Estado, conexion: Conexion, descartado?: true | string, porEnviar?: number) => void;

/** Error de Supabase o PostgREST, lo poco que se mira de él. */
interface ErrorGuardar { code?: string; message?: string; status?: number }

/**
 * Un error que no se arregla reintentando: el servidor ha recibido el cambio y lo rechaza (datos que incumplen una
 * regla, permiso, función que no existe, campaña demasiado grande). Los de red, tiempo agotado, conflicto de
 * concurrencia o servidor caído sí pueden arreglarse solos y se reintentan.
 */
export function esErrorPermanente(error: ErrorGuardar): boolean {
  const code = error.code ?? '';
  if (error.status === 413) return true;
  // Clases de SQLSTATE: 22 datos, 23 restricciones, 42 sintaxis o permiso, 54 límites, P0 excepciones propias
  if (/^(22|23|42|54|P0)/.test(code)) return true;
  // PostgREST: PGRST1xx petición mal formada, PGRST2xx función o tabla que no existe
  if (/^PGRST[12]/.test(code)) return true;
  return false;
}

/** Texto para el jugador cuando el servidor rechaza un cambio. */
export function motivoRechazo(error: ErrorGuardar): string {
  const code = error.code ?? '';
  if (error.status === 413 || code.startsWith('54')) return 'La campaña ocupa demasiado para guardarla: prueba a quitar imágenes grandes o vaciar el registro.';
  if (code === '42501') return 'El servidor no deja guardar esta campaña (permiso denegado).';
  if (code.startsWith('23')) return 'El servidor ha rechazado el cambio porque rompe una regla de la campaña.';
  if (esErrorDeRed(error)) return `No se ha guardado: ${SIN_CONEXION}.`;
  return `El servidor ha rechazado el cambio${error.message ? `: ${error.message}` : ''}.`;
}

/**
 * Lo que la app usa de una campaña compartida abierta, esté en una fila (Sala, la de siempre) o en tablas
 * (SalaTablas, sincroTablas.ts).
 */
export interface SalaAbierta {
  readonly codigo: string;
  /** Las campañas en tablas: el servidor comprueba cada acción y solo manda a cada uno lo suyo. */
  readonly enTablas: boolean;
  readonly porEnviar: number;
  aplicar(a: Accion): void;
  cerrar(): void;
  difundirTirada(tirada: unknown): void;
  avisarMiembros(): void;
  /** Vuelve a leerlo todo (ha cambiado quién es este navegador y, con tablas, lo que puede ver). */
  refrescar(): void;
  alTirar?: (tirada: unknown) => void;
  alCambiarMiembros?: () => void;
  puedeLimpiar?: () => boolean;
}

export class Sala implements SalaAbierta {
  readonly enTablas = false;
  private pendientes: Accion[] = [];
  /** Las acciones que han pasado por esta ventana (guardarCola). */
  private mias = new Set<string>();
  private enviando = false;
  private ultimaVista: number;
  private canal?: RealtimeChannel;
  private cerrada = false;
  private conexion: Conexion = 'sincronizado';
  private alVolver = () => { if (document.visibilityState === 'visible') void this.recargar(); };
  /** Vuelve la red: se comprueba al momento si hay algo nuevo y se sigue enviando lo pendiente. */
  private alConectar = () => { void (this.pendientes.length ? this.bombear() : this.recargar()); };
  private limpieza?: ReturnType<typeof setTimeout>;
  private reintento?: ReturnType<typeof setTimeout>;
  private comprobacion?: ReturnType<typeof setInterval>;
  private envio?: ReturnType<typeof setTimeout>;
  /** Recibe las tiradas de dados de los demás jugadores (sin comprobar: lo hace quien las recibe). */
  alTirar?: (tirada: unknown) => void;
  /** Alguien ha cambiado quién es quién (roles, dueños o solicitudes): hay que volver a leerlo del servidor. */
  alCambiarMiembros?: () => void;
  /**
   * Si este navegador limpia las imágenes sin usar (el del Máster). Cada limpieza lista la carpeta entera de la
   * campaña y la compara con el estado: con que la haga uno, una vez por sesión, basta.
   */
  puedeLimpiar?: () => boolean;
  private limpiada = false;

  private constructor(
    readonly codigo: string,
    private base: Estado,
    private version: number,
    private emitir: Emitir,
    private migrar: (e: Estado) => Estado,
  ) {
    this.ultimaVista = version;
    // Lo que quedó sin enviar la última vez (recarga sin conexión) se envía ahora
    this.pendientes = leerCola(codigo);
    this.pendientes.forEach((a) => this.mias.add(a.id));
    this.escuchar();
    document.addEventListener('visibilitychange', this.alVolver);
    window.addEventListener('online', this.alConectar);
    this.comprobacion = setInterval(this.alVolver, COMPROBAR_MS);
    this.programarLimpieza();
    this.emitirActual();
    if (this.pendientes.length) void this.bombear();
  }

  /** Entra en una party existente; null si ese código no existe. */
  static async abrir(codigo: string, emitir: Emitir, migrar: (e: Estado) => Estado): Promise<Sala | null> {
    await asegurarSesion();
    const { data: filas, error } = await sbDe(codigo).rpc('leer_party', { p_id: codigo });
    if (error) throw error;
    const data = (filas as { estado: unknown; version: unknown }[] | null)?.[0];
    if (!data) return null;
    return new Sala(codigo, migrar(data.estado as Estado), data.version as number, emitir, migrar);
  }

  /** Crea una party nueva con este estado (el que el jugador tenía en su navegador). */
  static async crear(estado: Estado, emitir: Emitir, migrar: (e: Estado) => Estado): Promise<Sala> {
    // Con sesión, crear_party apunta a quien la crea como su DM
    await asegurarSesion();
    for (let intento = 0; intento < 5; intento++) {
      const codigo = nuevoCodigo();
      const { error } = await sbDe(codigo).rpc('crear_party', { p_id: codigo, p_estado: estado });
      if (!error) return new Sala(codigo, estado, 1, emitir, migrar);
      if (error.code !== '23505') throw error; // 23505: código repetido, se prueba otro
    }
    throw new Error('No se pudo crear la party');
  }

  /** Lo que se ve: el último estado guardado con las acciones pendientes encima. */
  actual(): Estado {
    return this.pendientes.reduce(probarAccion, this.base);
  }

  /** Cuántas acciones de este navegador esperan a guardarse. */
  get porEnviar() { return this.pendientes.length; }

  aplicar(a: Accion) {
    if (this.cerrada) return;
    this.pendientes.push(a);
    this.guardarPendientes();
    this.emitirActual();
    // Cada guardado sube la campaña entera y cada jugador la vuelve a bajar: los clics seguidos se juntan en uno.
    // La pantalla ya lo enseña y la cola está a salvo en el navegador; solo el viaje al servidor espera un poco.
    if (this.envio === undefined) this.envio = setTimeout(() => { this.envio = undefined; void this.bombear(); }, JUNTAR_MS);
  }

  private ponerPendientes(l: Accion[]) {
    this.pendientes = l;
    this.guardarPendientes();
  }

  private guardarPendientes() {
    guardarCola(this.codigo, this.pendientes, this.mias);
  }

  cerrar() {
    this.cerrada = true;
    document.removeEventListener('visibilitychange', this.alVolver);
    window.removeEventListener('online', this.alConectar);
    clearTimeout(this.limpieza);
    clearTimeout(this.reintento);
    clearTimeout(this.envio);
    clearInterval(this.comprobacion);
    if (this.canal) void sbDe(this.codigo).removeChannel(this.canal);
  }

  /** Enseña una tirada de dados al resto de la party. */
  difundirTirada(tirada: unknown) {
    if (!this.cerrada) void this.canal?.send({ type: 'broadcast', event: 'tirada', payload: tirada });
  }

  /** Avisa al resto de que ha cambiado quién es quién (lo nuevo está en el servidor; el aviso no lleva datos). */
  avisarMiembros() {
    if (!this.cerrada) void this.canal?.send({ type: 'broadcast', event: 'miembros', payload: {} });
  }

  /** Con la campaña en una fila todos lo ven todo: basta con mirar si hay algo nuevo. */
  refrescar() {
    void this.recargar();
  }

  private emitirActual(conexion?: Conexion, descartado?: true | string) {
    if (conexion) this.conexion = conexion;
    if (!this.cerrada) this.emitir(this.actual(), this.pendientes.length && this.conexion === 'sincronizado' ? 'guardando' : this.conexion, descartado, this.pendientes.length);
  }

  private escuchar() {
    this.canal = sbDe(this.codigo)
      .channel(`party:${this.codigo}`)
      .on('broadcast', { event: 'version' }, ({ payload }) => {
        const v = (payload as { version?: unknown } | null)?.version;
        if (typeof v !== 'number' || !Number.isSafeInteger(v) || v <= this.version) return;
        this.ultimaVista = Math.max(this.ultimaVista, v);
        // Con la pestaña escondida no se baja nada: se apunta y se baja al volver a ella (alVolver)
        if (!this.enviando && document.visibilityState !== 'hidden') void this.recargar();
      })
      .on('broadcast', { event: 'tirada' }, ({ payload }) => this.alTirar?.(payload))
      .on('broadcast', { event: 'miembros' }, () => this.alCambiarMiembros?.())
      .subscribe((estado) => {
        // Al reconectar puede haberse perdido algún aviso: se comprueba la versión
        if (estado === 'SUBSCRIBED') void this.recargar();
      });
  }

  /**
   * Envía de una vez todo lo que haya pendiente (cada guardado lleva el estado entero: diez clics seguidos son un
   * guardado o dos, no diez), reintentando sobre el estado nuevo si hay conflicto.
   */
  private async bombear() {
    if (this.enviando) return;
    this.enviando = true;
    // Tras un rechazo del servidor se guarda de uno en uno para descartar solo el cambio que falla
    let deUnoEnUno = false;
    try {
      while (this.pendientes.length && !this.cerrada) {
        let nuevo = this.base;
        const validas: Accion[] = [];
        // Por qué se ha descartado alguna: el permiso (se le dice al jugador) o un choque con lo que guardó otro (true)
        let descarte: true | string | undefined;
        for (const a of deUnoEnUno ? this.pendientes.slice(0, 1) : this.pendientes) {
          try {
            nuevo = aplicarAccion(nuevo, a);
            validas.push(a);
          } catch (err) {
            // Ya no vale: otro jugador cambió lo que tocaba, o quien la hizo ya no tiene permiso
            if (err instanceof ErrorAccion && err.permiso) descarte = err.message;
            else descarte ??= true;
          }
        }
        const probadas = deUnoEnUno ? 1 : this.pendientes.length;
        if (validas.length < probadas) {
          this.ponerPendientes([...validas, ...this.pendientes.slice(probadas)]);
          this.emitirActual(undefined, descarte ?? true);
          continue;
        }
        const lote = validas.length;
        // Nada que guardar: no se gasta un viaje ni una versión
        if (nuevo === this.base) {
          this.ponerPendientes(this.pendientes.slice(lote));
          this.emitirActual();
          continue;
        }
        const { data: guardada, error } = await sbDe(this.codigo).rpc('guardar_party', { p_id: this.codigo, p_version: this.version, p_estado: nuevo });
        if (error) {
          if (!esErrorPermanente(error)) {
            this.emitirActual('sin-conexion');
            await esperar(3000);
            continue;
          }
          if (lote > 1) { deUnoEnUno = true; continue; }
          // Un solo cambio y el servidor lo rechaza: se quita y se dice por qué, en lugar de reintentar sin fin
          this.ponerPendientes(this.pendientes.slice(1));
          this.emitirActual('sincronizado', motivoRechazo(error));
          continue;
        }
        if (guardada == null) {
          // Conflicto: alguien guardó antes. Si al bajarlo no hay nada más nuevo (la fila no se deja
          // actualizar), se espera un poco en lugar de reintentar sin parar
          const antes = this.version;
          await this.descargar();
          if (this.version === antes) await esperar(2000);
          continue;
        }
        this.base = nuevo;
        this.version = Number(guardada);
        // Lo que se ha añadido mientras se guardaba va detrás y sale en el siguiente lote
        this.ponerPendientes(this.pendientes.slice(lote));
        this.emitirActual('sincronizado');
        this.avisarVersion();
        this.programarLimpieza();
      }
    } finally {
      this.enviando = false;
    }
    if (this.ultimaVista > this.version) void this.recargar();
  }

  /** Dice a los demás que hay versión nueva. Si no llega, ya la verán en la comprobación periódica. */
  private avisarVersion() {
    if (this.canal?.state !== 'joined') return;
    void this.canal.send({ type: 'broadcast', event: 'version', payload: { version: this.version } }).catch(() => {});
  }

  /** ¿Hay versión nueva? Sin bajar el estado; null si no se ha podido saber. */
  private async hayVersionNueva(): Promise<boolean | null> {
    const { data, error } = await sbDe(this.codigo).rpc('version_party', { p_id: this.codigo });
    if (error || data == null) {
      this.emitirActual('sin-conexion');
      await esperar(3000);
      return null;
    }
    return Number(data) > this.version;
  }

  private async descargar(): Promise<boolean> {
    const avisada = this.ultimaVista;
    const { data: filas, error } = await sbDe(this.codigo).rpc('leer_party', { p_id: this.codigo });
    const data = (filas as { estado: unknown; version: unknown }[] | null)?.[0];
    if (error || !data) {
      this.emitirActual('sin-conexion');
      await esperar(3000);
      return false;
    }
    if ((data.version as number) > this.version) {
      try {
        this.base = this.migrar(data.estado as Estado);
      } catch {
        // Una fila que no se entiende no congela la sincronización: se avisa y se sigue con lo que había
        this.emitirActual('sin-conexion');
        await esperar(3000);
        return false;
      }
      this.version = data.version as number;
    }
    // Manda la fila, no el aviso (lo puede enviar cualquiera): una versión avisada que no existe no hace bajar
    // el estado una y otra vez. Si ha llegado otro aviso durante la descarga, sí se atiende.
    if (this.ultimaVista === avisada) this.ultimaVista = this.version;
    this.emitirActual('sincronizado');
    return true;
  }

  private async recargar() {
    if (this.enviando || this.cerrada) return;
    this.enviando = true;
    clearTimeout(this.reintento);
    let bajado = false;
    try {
      const nueva = this.ultimaVista > this.version || await this.hayVersionNueva();
      if (nueva) bajado = await this.descargar();
      else if (nueva === false) {
        bajado = true;
        // Sin novedades no se avisa a la pantalla, salvo que haya vuelto la conexión
        if (this.conexion !== 'sincronizado') this.emitirActual('sincronizado');
      }
    } finally {
      this.enviando = false;
    }
    if (this.cerrada) return;
    // Sin conexión y sin nada que enviar nadie volvería a mirar: se sigue probando hasta que vuelva
    if (!bajado) this.reintento = setTimeout(() => void this.recargar(), 5000);
    if (this.pendientes.length) void this.bombear();
    // Llegó otro aviso de cambio mientras se bajaba: se vuelve a bajar
    else if (this.ultimaVista > this.version && !this.cerrada) void this.recargar();
  }

  /** Tras un rato sin guardar nada, borra las imágenes de la party que ya no usa nadie. */
  private programarLimpieza(ms = 60_000) {
    clearTimeout(this.limpieza);
    this.limpieza = setTimeout(() => void this.limpiarImagenes().catch(() => {}), ms);
  }

  /**
   * Cambiar un retrato o una imagen sube una nueva y deja la anterior sin usar, igual que subir una y cancelar
   * el editor. Se compara con lo que hay aquí y, solo si eso deja alguna por borrar, con el estado recién
   * descargado, para no borrar una que otro jugador acaba de volver a poner. Se respetan las de menos de una
   * hora: puede tenerlas un editor abierto.
   */
  private async limpiarImagenes() {
    if (this.cerrada || this.limpiada || !this.puedeLimpiar?.()) return;
    this.limpiada = true;
    const almacen = sbDe(this.codigo).storage.from(BUCKET);
    const { data: archivos, error } = await almacen.list(this.codigo, { limit: 1000 });
    if (error || !archivos?.length) return;
    const aqui = JSON.stringify(this.actual());
    const hace1h = Date.now() - 3600_000;
    const candidatas = archivos.filter((a) => a.id && !aqui.includes(a.name) && a.created_at && new Date(a.created_at).getTime() < hace1h);
    if (!candidatas.length) return;
    const { data: filas } = await sbDe(this.codigo).rpc('leer_party', { p_id: this.codigo });
    const fila = (filas as { estado: unknown }[] | null)?.[0];
    if (!fila || this.cerrada) return;
    const guardado = JSON.stringify(fila.estado);
    const sobran = candidatas.filter((a) => !guardado.includes(a.name)).map((a) => `${this.codigo}/${a.name}`);
    if (sobran.length) await almacen.remove(sobran);
  }
}

/**
 * Esas parties (por código), sin descargarlas enteras: solo los datos de la party y sus personajes, que es lo
 * que enseña la pantalla de inicio. Las que ya no existen no salen.
 */
export async function listarParties(ids: string[]): Promise<{ id: string; actualizado: string; party: Estado['party'] | null; personajes: Estado['personajes'] | null }[]> {
  if (!ids.length) return [];
  const { data, error } = await sb().rpc('resumen_parties', { p_ids: ids });
  if (error) throw error;
  return (data ?? []) as never;
}

/** La función `borrar_party` no existe o no borró nada (supabase/04-funciones-por-codigo.sql). */
export const SIN_PERMISO_BORRAR = 'No se pudo borrar la campaña: comprueba que supabase/04-funciones-por-codigo.sql está ejecutado en el SQL Editor del proyecto.';

/** Borra una party y sus imágenes para siempre. */
export async function borrarParty(codigo: string): Promise<void> {
  const { data, error } = await sbDe(codigo).rpc('borrar_party', { p_id: codigo });
  if (error) throw error;
  if (!data) throw new Error(SIN_PERMISO_BORRAR);
  guardarCola(codigo, []);
  const almacen = sbDe(codigo).storage.from(BUCKET);
  const { data: archivos } = await almacen.list(codigo, { limit: 1000 });
  if (archivos?.length) await almacen.remove(archivos.map((a) => `${codigo}/${a.name}`)).catch(() => {});
}

/** Sube una imagen al almacenamiento de la party y devuelve su URL pública. */
export async function subirImagen(codigo: string, dataUrl: string): Promise<string> {
  return subirBlob(codigo, await (await fetch(dataUrl)).blob());
}

/** Lo mismo con la imagen ya convertida (A1.10: los mapas grandes no pasan por texto). */
export async function subirBlob(codigo: string, blob: Blob): Promise<string> {
  const ruta = `${codigo}/${crypto.randomUUID()}.webp`;
  const almacen = sbDe(codigo).storage.from(BUCKET);
  const { error } = await almacen.upload(ruta, blob, { contentType: blob.type || 'image/webp' });
  if (error) throw error;
  return almacen.getPublicUrl(ruta).data.publicUrl;
}

/** Lo que ocupan las imágenes de la campaña en el almacenamiento, en bytes (A1.10). null si no se puede saber. */
export async function usoImagenes(codigo: string): Promise<number | null> {
  // De 1000 en 1000: con más archivos, una sola página se quedaba corta y la cuota no frenaba nunca
  const almacen = sbDe(codigo).storage.from(BUCKET);
  let total = 0;
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await almacen.list(codigo, { limit: 1000, offset: desde });
    if (error || !data) return null;
    total += data.reduce((n, a) => n + (Number((a.metadata as { size?: number } | null)?.size) || 0), 0);
    if (data.length < 1000) return total;
  }
}

// ── Miembros: quién es quién en cada campaña (supabase/06-miembros.sql) ──────────────

type RolServidor = 'dm' | 'jugador' | 'espectador';
interface FilaRol { es_dm: boolean | null; rol: RolServidor | null; personaje_id: string | null; nombre: string | null; hay_dm: boolean }

/** Lo que el servidor sabe de este navegador en una campaña. */
export interface MiRol {
  /** Tiene el permiso de DM (puede elegir «Soy el DM» y nombrar a otros). */
  esDm: boolean;
  /** Lo que llevaba puesto la última vez; null si nunca había entrado con sesión. */
  rol: Rol | null;
  /** La campaña ya tiene algún DM. Si no, el primero que lo pida lo recibe. */
  hayDm: boolean;
  /** El nombre que dio este navegador (al entrar de espectador o al pedir un personaje). */
  nombre?: string | null;
}

export interface Miembro {
  usuario: string;
  esDm: boolean;
  rol: Rol;
  nombre: string | null;
  actualizado: string;
  soyYo: boolean;
}

const rolDeFila = (rol: RolServidor | null, personajeId: string | null, nombre: string | null): Rol | null =>
  rol === 'dm' ? { tipo: 'dm' }
    : rol === 'jugador' && personajeId ? { tipo: 'jugador', personajeId }
      : rol === 'espectador' ? { tipo: 'espectador', ...(nombre ? { nombre } : {}) }
        : null;

/** Lo que este navegador es en la campaña, o null si no hay sesión (sin cuentas: el rol sigue en el navegador). */
export async function leerMiRol(codigo: string): Promise<MiRol | null> {
  if (!(await asegurarSesion())) return null;
  const { data, error } = await sbDe(codigo).rpc('mi_rol', { p_id: codigo });
  if (error) throw error;
  const f = (data as FilaRol[] | null)?.[0];
  if (!f) return null;
  return { esDm: !!f.es_dm, rol: rolDeFila(f.rol, f.personaje_id, f.nombre), hayDm: f.hay_dm, nombre: f.nombre };
}

/**
 * Texto para el jugador cuando el servidor no deja elegir un rol, nombrar DM o pedir un personaje. Los motivos propios
 * de las funciones (06 y 07) ya están escritos para el jugador; solo se les pone la mayúscula.
 */
const motivoMiembros = (error: { code?: string; message?: string }) => {
  const propio = ['42501', '23514', 'P0002', '22023'].includes(error.code ?? '') && error.message;
  if (!propio) return `No se ha podido: ${error.message ? textoError(error) : 'error del servidor'}`;
  return error.message!.charAt(0).toUpperCase() + error.message!.slice(1);
};

/**
 * Le dice al servidor quién es este navegador en la campaña. Devuelve si tiene el permiso de DM, o el motivo si no
 * le deja (pedir ser DM sin serlo, en una campaña que ya tiene DM). Sin sesión no hace nada y devuelve null.
 */
export async function elegirRolServidor(codigo: string, rol: Rol): Promise<{ esDm: boolean } | { motivo: string } | null> {
  if (!(await asegurarSesion())) return null;
  const { data, error } = await sbDe(codigo).rpc('elegir_rol', {
    p_id: codigo, p_rol: rol.tipo,
    p_personaje: rol.tipo === 'jugador' ? rol.personajeId : null,
    p_nombre: rol.tipo === 'espectador' ? rol.nombre ?? null : null,
  });
  if (error) return { motivo: motivoMiembros(error) };
  return { esDm: !!data };
}

/** Quién ha entrado en la campaña con sesión, los DM primero. Vacío si este navegador no es miembro o no hay sesión. */
export async function listarMiembros(codigo: string): Promise<Miembro[]> {
  if (!(await asegurarSesion())) return [];
  const { data, error } = await sbDe(codigo).rpc('miembros_party', { p_id: codigo });
  if (error) throw error;
  type Fila = { usuario: string; es_dm: boolean; rol: RolServidor; personaje_id: string | null; nombre: string | null; actualizado: string; soy_yo: boolean };
  return ((data ?? []) as Fila[]).map((f) => ({
    usuario: f.usuario, esDm: f.es_dm, rol: rolDeFila(f.rol, f.personaje_id, f.nombre) ?? { tipo: 'espectador' },
    nombre: f.nombre, actualizado: f.actualizado, soyYo: f.soy_yo,
  }));
}

/** Un DM da o quita el permiso de DM a otro miembro. Devuelve el motivo si no se puede. */
export async function nombrarDm(codigo: string, usuario: string, dm: boolean): Promise<string | null> {
  const { error } = await sbDe(codigo).rpc('nombrar_dm', { p_id: codigo, p_usuario: usuario, p_dm: dm });
  return error ? motivoMiembros(error) : null;
}

// ── Dueños de personajes y solicitudes (supabase/07-propiedad.sql) ───────────────────

type FilaPropiedad = {
  duenos: { personaje_id: string; usuario: string; nombre: string | null; soy_yo: boolean }[];
  solicitudes: { id: string; personaje_id: string; usuario: string; nombre: string | null; creado: string; mia: boolean; puedo_resolver: boolean }[];
};

/** Dueños de cada personaje y solicitudes pendientes que me tocan. null sin sesión (sin cuentas: no hay dueños). */
export async function leerPropiedad(codigo: string): Promise<Propiedad | null> {
  if (!(await asegurarSesion())) return null;
  const { data, error } = await sbDe(codigo).rpc('propiedad_party', { p_id: codigo });
  if (error) {
    // Servidor sin el 07: sin dueños, como antes
    if (error.code === 'PGRST202') return null;
    throw error;
  }
  const f = (data ?? { duenos: [], solicitudes: [] }) as FilaPropiedad;
  return {
    duenos: f.duenos.map((d) => ({ personajeId: d.personaje_id, usuario: d.usuario, nombre: d.nombre, soyYo: d.soy_yo })),
    solicitudes: f.solicitudes.map((s) => ({
      id: s.id, personajeId: s.personaje_id, usuario: s.usuario, nombre: s.nombre, creado: s.creado, mia: s.mia, puedoResolver: s.puedo_resolver,
    })),
  };
}

/** Pide llevar un personaje que ya tiene dueño. Devuelve el motivo si no se puede. */
export async function pedirPersonaje(codigo: string, personajeId: string, nombre?: string): Promise<string | null> {
  const { error } = await sbDe(codigo).rpc('pedir_personaje', { p_id: codigo, p_personaje: personajeId, p_nombre: nombre?.trim() || null });
  return error ? motivoMiembros(error) : null;
}

/** Acepta o rechaza una solicitud (su dueño o un DM), o la retira quien la hizo (aceptar = false). */
export async function resolverSolicitud(codigo: string, id: string, aceptar: boolean): Promise<string | null> {
  const { error } = await sbDe(codigo).rpc('resolver_solicitud', { p_id: codigo, p_solicitud: id, p_aceptar: aceptar });
  return error ? motivoMiembros(error) : null;
}

/** Un DM hace (o deja de hacer) a un miembro dueño de un personaje; cualquiera puede dejar los suyos. */
export async function asignarPersonaje(codigo: string, personajeId: string, usuario: string, dueno: boolean): Promise<string | null> {
  const { error } = await sbDe(codigo).rpc('asignar_personaje', { p_id: codigo, p_personaje: personajeId, p_usuario: usuario, p_dueno: dueno });
  return error ? motivoMiembros(error) : null;
}
