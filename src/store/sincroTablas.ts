// Sincronización de una campaña partida en tablas (A1.5; supabase/08-tablas.sql, domain/tablas.ts).
//
// Este navegador tiene las filas que el servidor le deja ver, cada una con su versión. Cada acción (domain/acciones.ts)
// se aplica con el reductor sobre lo que se ve y solo viajan las filas que cambia, campo a campo (`aplicar_accion`). El
// servidor comprueba que quien la hace es miembro, que le toca y que nadie ha cambiado antes esas filas; si alguien lo
// hizo, se bajan solo las filas nuevas (`cambios_tablas`) y se repite la acción encima. Una acción ya guardada no se
// guarda dos veces (el servidor recuerda su id), así que reintentar tras perder la respuesta es seguro.
// La cola de acciones pendientes es la misma que la de Sala (localStorage), y los avisos van por el mismo canal.

import type { RealtimeChannel } from '@supabase/supabase-js';
import { aplicarAccion, ErrorAccion, probarAccion, type Accion } from '../domain/acciones';
import { cambiosDeAccion, clave, completar, conCambio, juntar, type FilaGuardada, type NombreTabla } from '../domain/tablas';
import type { Estado } from '../domain/tipos';
import {
  asegurarSesion, esErrorPermanente, esperar, guardarCola, leerCola, motivoRechazo, Sala, sbDe,
  type Conexion, type Emitir, type SalaAbierta,
} from './sincro';

/**
 * Abre una campaña compartida: en tablas si lo está (y hay sesión), o en su fila de siempre. null si no existe.
 */
export async function abrirSala(codigo: string, emitir: Emitir, migrar: (e: Estado) => Estado): Promise<SalaAbierta | null> {
  if (await asegurarSesion()) {
    const l = await leerTablas(codigo);
    if (l === null) return null;
    if (l) return SalaTablas.abrir(codigo, emitir, migrar, l);
  }
  return Sala.abrir(codigo, emitir, migrar);
}

/** Crea una campaña compartida con ese estado y, si el servidor sabe, la pasa a tablas nada más crearla. */
export async function crearSala(estado: Estado, emitir: Emitir, migrar: (e: Estado) => Estado): Promise<SalaAbierta> {
  const s = await Sala.crear(estado, emitir, migrar);
  if (await asegurarSesion() && await pasarATablas(s.codigo)) {
    // La de una fila se cierra ANTES de abrir la de tablas: las dos escuchan el canal `party:<código>` y realtime-js
    // devuelve el mismo canal a quien lo pide por nombre, así que cerrarla después se llevaba también el de la nueva
    // (y el Máster se quedaba sin avisos al momento hasta recargar).
    s.cerrar();
    const t = await SalaTablas.abrir(s.codigo, emitir, migrar).catch(() => null);
    if (t) return t;
    const vieja = await Sala.abrir(s.codigo, emitir, migrar);
    if (!vieja) throw new Error(`No se encuentra la campaña ${s.codigo} recién creada`);
    return vieja;
  }
  return s;
}

const BUCKET = 'imagenes';
const COMPROBAR_MS = 15_000;

/** Una fila tal como la manda el servidor (fila_para en 08-tablas.sql). */
interface FilaServidor {
  t: NombreTabla; id: string; v: number; d: Record<string, unknown>;
  o?: number | null; s?: string | null; para?: string | null; quien?: string | null; acceso?: string | null;
}
export interface Lote { version: number; filas: FilaServidor[]; borradas?: { t: NombreTabla; id: string }[] }

const guardada = (f: FilaServidor): FilaGuardada => ({
  v: f.v,
  f: completar({ t: f.t, id: f.id, d: f.d, o: f.o ?? null, s: f.s ?? null, para: f.para ?? null, quien: f.quien ?? null, acceso: f.acceso ?? null }),
});

type ErrorRpc = { code?: string; message?: string; status?: number };

/** El motivo que da el servidor al rechazar una acción (los de 08 ya están escritos para el jugador). */
function motivoAccionRechazada(error: ErrorRpc): string {
  if (error.code === '42501' && error.message) return error.message.charAt(0).toUpperCase() + error.message.slice(1);
  return motivoRechazo(error);
}

/** ¿La campaña está en tablas? Devuelve sus filas, `false` si sigue en una fila, o null si no existe. */
export async function leerTablas(codigo: string): Promise<Lote | false | null> {
  const { data, error } = await sbDe(codigo).rpc('leer_tablas', { p_id: codigo });
  // Servidor sin 08, o navegador sin sesión: como si la campaña siguiera en una fila
  if (error) {
    if (['PGRST202', '42501', '42883'].includes(error.code ?? '')) return false;
    throw error;
  }
  if (data == null) return null;
  const d = data as { en_tablas: boolean } & Lote;
  return d.en_tablas ? d : false;
}

/** Pasa una campaña a tablas (su DM). false si el servidor no sabe hacerlo o no deja. */
export async function pasarATablas(codigo: string): Promise<boolean> {
  const { data, error } = await sbDe(codigo).rpc('pasar_a_tablas', { p_id: codigo });
  return !error && data !== null;
}

export class SalaTablas implements SalaAbierta {
  readonly enTablas = true;
  private filas = new Map<string, FilaGuardada>();
  private base!: Estado;
  private version = 0;
  private ultimaVista = 0;
  private pendientes: Accion[] = [];
  /** Las acciones que han pasado por esta ventana (guardarCola). */
  private mias = new Set<string>();
  private enviando = false;
  private cerrada = false;
  private conexion: Conexion = 'sincronizado';
  private canal?: RealtimeChannel;
  private alVolver = () => { if (document.visibilityState === 'visible') void this.recargar(); };
  private alConectar = () => { void (this.pendientes.length ? this.bombear() : this.recargar()); };
  /** El navegador dice que se ha quedado sin red: se cuenta ya, sin esperar a la próxima comprobación. */
  private alCortarse = () => this.emitirActual('sin-conexion');
  private limpieza?: ReturnType<typeof setTimeout>;
  private comprobacion?: ReturnType<typeof setInterval>;
  alTirar?: (tirada: unknown) => void;
  alCambiarMiembros?: () => void;
  /**
   * Si este navegador limpia las imágenes sin usar (el del Máster). Cada limpieza lista la carpeta entera de la
   * campaña y la compara con el estado: con que la haga uno, una vez por sesión, basta.
   */
  puedeLimpiar?: () => boolean;
  private limpiada = false;

  private constructor(readonly codigo: string, lote: Lote, private emitir: Emitir, private migrar: (e: Estado) => Estado) {
    this.ponerTodo(lote);
    this.pendientes = leerCola(codigo);
    this.pendientes.forEach((a) => this.mias.add(a.id));
    this.escuchar();
    document.addEventListener('visibilitychange', this.alVolver);
    window.addEventListener('online', this.alConectar);
    window.addEventListener('offline', this.alCortarse);
    this.comprobacion = setInterval(this.alVolver, COMPROBAR_MS);
    this.programarLimpieza();
    this.emitirActual();
    if (this.pendientes.length) void this.bombear();
  }

  /** Abre una campaña que ya está en tablas (con las filas leídas, si se tienen). null si no lo está. */
  static async abrir(codigo: string, emitir: Emitir, migrar: (e: Estado) => Estado, lote?: Lote): Promise<SalaTablas | null> {
    const l = lote ?? await leerTablas(codigo);
    if (!l) return null;
    return new SalaTablas(codigo, l, emitir, migrar);
  }

  get porEnviar() { return this.pendientes.length; }

  actual(): Estado {
    return this.pendientes.reduce(probarAccion, this.base);
  }

  aplicar(a: Accion) {
    if (this.cerrada) return;
    this.pendientes.push(a);
    guardarCola(this.codigo, this.pendientes, this.mias);
    this.emitirActual();
    void this.bombear();
  }

  cerrar() {
    this.cerrada = true;
    document.removeEventListener('visibilitychange', this.alVolver);
    window.removeEventListener('online', this.alConectar);
    window.removeEventListener('offline', this.alCortarse);
    clearTimeout(this.limpieza);
    clearInterval(this.comprobacion);
    if (this.canal) void sbDe(this.codigo).removeChannel(this.canal);
  }

  difundirTirada(tirada: unknown) {
    if (!this.cerrada) void this.canal?.send({ type: 'broadcast', event: 'tirada', payload: tirada });
  }

  avisarMiembros() {
    if (!this.cerrada) void this.canal?.send({ type: 'broadcast', event: 'miembros', payload: {} });
  }

  /** Lo que se puede ver depende de quién es este navegador: al cambiar, se vuelve a leer todo. */
  refrescar() {
    void this.leerTodo();
  }

  // ── Filas ──

  private ponerTodo(l: Lote) {
    this.filas = new Map(l.filas.map((f) => [clave(f.t, f.id), guardada(f)]));
    this.version = l.version;
    this.ultimaVista = Math.max(this.ultimaVista, l.version);
    this.recomponer();
  }

  private ponerLote(l: Lote) {
    for (const f of l.filas) this.filas.set(clave(f.t, f.id), guardada(f));
    for (const b of l.borradas ?? []) this.filas.delete(clave(b.t, b.id));
    this.version = Math.max(this.version, l.version);
    this.recomponer();
  }

  private recomponer() {
    this.base = this.migrar(juntar([...this.filas.values()].map((x) => x.f)));
  }

  private emitirActual(conexion?: Conexion, descartado?: true | string) {
    if (conexion) this.conexion = conexion;
    if (this.cerrada) return;
    this.emitir(this.actual(), this.pendientes.length && this.conexion === 'sincronizado' ? 'guardando' : this.conexion, descartado, this.pendientes.length);
  }

  private quitarPrimera(descartado?: true | string) {
    this.pendientes = this.pendientes.slice(1);
    guardarCola(this.codigo, this.pendientes, this.mias);
    this.emitirActual(undefined, descartado);
  }

  /** Manda las acciones pendientes de una en una (cada una, solo las filas que cambia). */
  private async bombear() {
    if (this.enviando) return;
    this.enviando = true;
    try {
      while (this.pendientes.length && !this.cerrada) {
        const a = this.pendientes[0];
        let nuevo: Estado;
        try {
          nuevo = aplicarAccion(this.base, a);
        } catch (err) {
          // Ya no vale: otro jugador cambió lo que tocaba, o quien la hizo ya no tiene permiso. Se dice el motivo de la
          // regla («No quedan tantos: Potion of Healing»), que explica más que el aviso genérico (auditoría 2026-12-26)
          this.quitarPrimera(err instanceof ErrorAccion ? (err.permiso ? err.message : `Alguien se te ha adelantado: ${err.message}`) : true);
          continue;
        }
        const cambios = cambiosDeAccion(this.filas, this.base, nuevo, a);
        if (!cambios.length) { this.quitarPrimera(); continue; }
        const { data, error } = await sbDe(this.codigo).rpc('aplicar_accion', { p_id: this.codigo, p_accion: { id: a.id, tipo: a.tipo }, p_cambios: cambios });
        if (error) {
          if (!esErrorPermanente(error)) {
            this.emitirActual('sin-conexion');
            await esperar(3000);
            continue;
          }
          // El servidor no la deja (permiso, datos que no valen): se quita y se dice por qué. Pero el servidor mira el
          // permiso con la fila ya cambiada por quien se adelantó (dos «Me lo quedo» o dos iniciativas a la vez): se baja
          // lo nuevo; si la acción ya no vale, se dice el motivo de la regla en vez de un «pídeselo» que no viene a
          // cuento, y si sigue valiendo y había cambios, se repite encima (el reductor y el servidor la vuelven a mirar)
          const motivoServidor = motivoAccionRechazada(error);
          const antes = this.version;
          if (await this.descargar()) {
            try { aplicarAccion(this.base, a); } catch (err) {
              if (err instanceof ErrorAccion) { this.quitarPrimera(err.permiso ? err.message : `Alguien se te ha adelantado: ${err.message}`); continue; }
            }
            if (error.code === '42501' && this.version > antes) continue;
          }
          this.quitarPrimera(motivoServidor);
          continue;
        }
        const r = data as { ok: boolean; ya?: boolean; conflicto?: boolean; version: number; filas?: { t: NombreTabla; id: string; v: number }[] };
        if (r.ok && r.ya) {
          // Ya estaba guardada (se perdió la respuesta la otra vez): se baja lo que haya y se sigue
          this.quitarPrimera();
          await this.descargar();
          continue;
        }
        if (!r.ok) {
          // Alguien cambió antes alguna de esas filas: se baja lo nuevo y se repite la acción encima
          const antes = this.version;
          if (!(await this.descargar()) || this.version === antes) await esperar(1500);
          continue;
        }
        // Guardada: las filas quedan como se mandaron, con la versión que da el servidor
        const versiones = new Map((r.filas ?? []).map((f) => [clave(f.t, f.id), f.v]));
        for (const c of cambios) {
          const k = clave(c.t, c.id);
          const f = conCambio(this.filas.get(k)?.f, c);
          if (f) this.filas.set(k, { f, v: versiones.get(k) ?? (this.filas.get(k)?.v ?? 0) + 1 });
          else this.filas.delete(k);
        }
        // Si entre medias guardó alguien más, se baja lo suyo (la versión no se adelanta hasta tenerlo)
        const saltaOtros = r.version > this.version + 1;
        if (!saltaOtros) this.version = r.version;
        this.recomponer();
        this.pendientes = this.pendientes.slice(1);
        guardarCola(this.codigo, this.pendientes, this.mias);
        this.emitirActual('sincronizado');
        this.avisarVersion(r.version);
        if (saltaOtros) await this.descargar();
        this.programarLimpieza();
      }
    } finally {
      this.enviando = false;
    }
    if (this.ultimaVista > this.version) void this.recargar();
  }

  private avisarVersion(v: number) {
    if (this.canal?.state !== 'joined') return;
    void this.canal.send({ type: 'broadcast', event: 'version', payload: { version: v } }).catch(() => {});
  }

  /** Baja las filas cambiadas desde la versión que se tiene. */
  private async descargar(): Promise<boolean> {
    const { data, error } = await sbDe(this.codigo).rpc('cambios_tablas', { p_id: this.codigo, p_desde: this.version });
    if (error || !data) {
      this.emitirActual('sin-conexion');
      await esperar(3000);
      return false;
    }
    this.ponerLote(data as Lote);
    this.emitirActual('sincronizado');
    return true;
  }

  private async leerTodo() {
    try {
      const l = await leerTablas(this.codigo);
      if (!l || this.cerrada) return;
      // Una lectura que salió antes de guardar una acción propia llega con una versión vieja: no se pinta encima
      if (l.version < this.version) return;
      this.ponerTodo(l);
      this.emitirActual('sincronizado');
    } catch {
      this.emitirActual('sin-conexion');
    }
  }

  private async recargar() {
    if (this.enviando || this.cerrada) return;
    this.enviando = true;
    try {
      let nueva = this.ultimaVista > this.version;
      if (!nueva) {
        const { data, error } = await sbDe(this.codigo).rpc('version_party', { p_id: this.codigo });
        if (error || data == null) { this.emitirActual('sin-conexion'); return; }
        nueva = Number(data) > this.version;
      }
      if (nueva) await this.descargar();
      else if (this.conexion !== 'sincronizado') this.emitirActual('sincronizado');
    } finally {
      this.enviando = false;
      // También si la comprobación falló: lo que se hizo mientras tanto no se queda sin enviar
      if (this.pendientes.length && !this.cerrada) void this.bombear();
    }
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
      // Han cambiado roles o dueños: puede cambiar lo que este navegador puede ver
      .on('broadcast', { event: 'miembros' }, () => { this.alCambiarMiembros?.(); void this.leerTodo(); })
      .subscribe((estado) => { if (estado === 'SUBSCRIBED') void this.recargar(); });
  }

  private programarLimpieza(ms = 60_000) {
    clearTimeout(this.limpieza);
    this.limpieza = setTimeout(() => void this.limpiarImagenes().catch(() => {}), ms);
  }

  /**
   * Como en Sala, pero preguntando al servidor cuáles se usan: hay filas que este navegador no ve (bolsas privadas de
   * otros, cosas del DM) y podrían llevar alguna de esas imágenes.
   */
  private async limpiarImagenes() {
    if (this.cerrada || this.limpiada || !this.puedeLimpiar?.()) return;
    this.limpiada = true;
    const almacen = sbDe(this.codigo).storage.from(BUCKET);
    const { data: archivos, error } = await almacen.list(this.codigo, { limit: 1000 });
    if (error || !archivos?.length) return;
    const aqui = JSON.stringify(this.actual());
    const hace1h = Date.now() - 3600_000;
    const candidatas = archivos.filter((a) => a.id && !aqui.includes(a.name) && a.created_at && new Date(a.created_at).getTime() < hace1h).map((a) => a.name);
    if (!candidatas.length) return;
    const { data: usadas, error: e2 } = await sbDe(this.codigo).rpc('imagenes_usadas', { p_id: this.codigo, p_nombres: candidatas });
    if (e2 || !Array.isArray(usadas) || this.cerrada) return;
    const sobran = candidatas.filter((n) => !(usadas as string[]).includes(n)).map((n) => `${this.codigo}/${n}`);
    if (sobran.length) await almacen.remove(sobran);
  }
}
