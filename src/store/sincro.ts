// Sincronización entre jugadores con Supabase. Cada party es una fila de la tabla `parties` con todo el
// estado en JSON y un número de versión (supabase/esquema.sql).
//
// Cada cambio es una función pura (Estado → Estado). Se aplica al momento en pantalla y se envía con
// «actualiza si la versión sigue siendo N». Si otro jugador guardó antes, se descarga su estado y se
// vuelven a aplicar encima los cambios pendientes: así dos jugadores que mueven objetos a la vez no se
// pisan, y un movimiento que ya no vale (el objeto lo cogió otro) se descarta. El tiempo real solo avisa
// de que hay versión nueva; el estado se descarga aparte para no depender del tamaño del mensaje.
// Por el mismo canal viajan las tiradas de dados, que no se guardan: solo las ve quien está conectado.

import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type { Estado } from '../domain/tipos';

export type Op = (e: Estado) => Estado;

/** local: sin Supabase o sin party; el resto, el estado de la conexión con la party. */
export type Conexion = 'local' | 'conectando' | 'sincronizado' | 'guardando' | 'sin-conexion';

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const CLAVE = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const TABLA = 'parties';
const BUCKET = 'imagenes';

/** Hay Supabase configurado (variables VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY). */
export const supabaseDisponible = !!(URL && CLAVE);

let cliente: SupabaseClient | null = null;
function sb(): SupabaseClient {
  if (!supabaseDisponible) throw new Error('Supabase no está configurado');
  cliente ??= createClient(URL!, CLAVE!, { auth: { persistSession: false } });
  return cliente;
}

/** Código corto y fácil de dictar en la mesa: sin 0/O ni 1/I/L. */
export function nuevoCodigo() {
  const letras = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const r = crypto.getRandomValues(new Uint32Array(6));
  return Array.from(r, (n) => letras[n % letras.length]).join('');
}

export const normalizarCodigo = (s: string) => s.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

/** Aplica una operación; si ya no vale sobre ese estado, lo deja como estaba. */
const probar = (e: Estado, op: Op) => { try { return op(e); } catch { return e; } };

/** `descartado`: un cambio de este jugador ya no valía sobre lo que guardó otro y no se ha aplicado. */
type Emitir = (estado: Estado, conexion: Conexion, descartado?: boolean) => void;

export class Sala {
  private pendientes: Op[] = [];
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
  /** Recibe las tiradas de dados de los demás jugadores (sin comprobar: lo hace quien las recibe). */
  alTirar?: (tirada: unknown) => void;

  private constructor(
    readonly codigo: string,
    private base: Estado,
    private version: number,
    private emitir: Emitir,
    private migrar: (e: Estado) => Estado,
  ) {
    this.ultimaVista = version;
    this.escuchar();
    document.addEventListener('visibilitychange', this.alVolver);
    window.addEventListener('online', this.alConectar);
    this.programarLimpieza(5000);
    this.emitirActual();
  }

  /** Entra en una party existente; null si ese código no existe. */
  static async abrir(codigo: string, emitir: Emitir, migrar: (e: Estado) => Estado): Promise<Sala | null> {
    const { data, error } = await sb().from(TABLA).select('estado, version').eq('id', codigo).maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return new Sala(codigo, migrar(data.estado as Estado), data.version as number, emitir, migrar);
  }

  /** Crea una party nueva con este estado (el que el jugador tenía en su navegador). */
  static async crear(estado: Estado, emitir: Emitir, migrar: (e: Estado) => Estado): Promise<Sala> {
    for (let intento = 0; intento < 5; intento++) {
      const codigo = nuevoCodigo();
      const { error } = await sb().from(TABLA).insert({ id: codigo, estado, version: 1 });
      if (!error) return new Sala(codigo, estado, 1, emitir, migrar);
      if (error.code !== '23505') throw error; // 23505: código repetido, se prueba otro
    }
    throw new Error('No se pudo crear la party');
  }

  /** Lo que se ve: el último estado guardado con los cambios pendientes encima. */
  actual(): Estado {
    return this.pendientes.reduce(probar, this.base);
  }

  aplicar(op: Op) {
    if (this.cerrada) return;
    this.pendientes.push(op);
    this.emitirActual();
    void this.bombear();
  }

  cerrar() {
    this.cerrada = true;
    document.removeEventListener('visibilitychange', this.alVolver);
    window.removeEventListener('online', this.alConectar);
    clearTimeout(this.limpieza);
    clearTimeout(this.reintento);
    if (this.canal) void sb().removeChannel(this.canal);
  }

  /** Enseña una tirada de dados al resto de la party. */
  difundirTirada(tirada: unknown) {
    if (!this.cerrada) void this.canal?.send({ type: 'broadcast', event: 'tirada', payload: tirada });
  }

  private emitirActual(conexion?: Conexion, descartado = false) {
    if (conexion) this.conexion = conexion;
    if (!this.cerrada) this.emitir(this.actual(), this.pendientes.length && this.conexion === 'sincronizado' ? 'guardando' : this.conexion, descartado);
  }

  private escuchar() {
    this.canal = sb()
      .channel(`party:${this.codigo}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: TABLA, filter: `id=eq.${this.codigo}` }, (cambio) => {
        const v = (cambio.new as { version?: number }).version;
        if (typeof v !== 'number' || v <= this.version) return;
        this.ultimaVista = Math.max(this.ultimaVista, v);
        if (!this.enviando) void this.recargar();
      })
      .on('broadcast', { event: 'tirada' }, ({ payload }) => this.alTirar?.(payload))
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
    try {
      while (this.pendientes.length && !this.cerrada) {
        let nuevo = this.base;
        const validas: Op[] = [];
        for (const op of this.pendientes) {
          try {
            nuevo = op(nuevo);
            validas.push(op);
          } catch { /* ya no vale: otro jugador cambió lo que tocaba */ }
        }
        if (validas.length < this.pendientes.length) {
          this.pendientes = validas;
          this.emitirActual(undefined, true);
          continue;
        }
        const lote = validas.length;
        // Nada que guardar: no se gasta un viaje ni una versión
        if (nuevo === this.base) {
          this.pendientes = this.pendientes.slice(lote);
          this.emitirActual();
          continue;
        }
        const { data, error } = await sb().from(TABLA)
          .update({ estado: nuevo, version: this.version + 1, actualizado: new Date().toISOString() })
          .eq('id', this.codigo).eq('version', this.version).select('version');
        if (error) {
          this.emitirActual('sin-conexion');
          await esperar(3000);
          continue;
        }
        if (!data?.length) {
          // Conflicto: alguien guardó antes. Si al bajarlo no hay nada más nuevo (la fila no se deja
          // actualizar), se espera un poco en lugar de reintentar sin parar
          const antes = this.version;
          await this.descargar();
          if (this.version === antes) await esperar(2000);
          continue;
        }
        this.base = nuevo;
        this.version = data[0].version as number;
        // Lo que se ha añadido mientras se guardaba va detrás y sale en el siguiente lote
        this.pendientes = this.pendientes.slice(lote);
        this.emitirActual('sincronizado');
        this.programarLimpieza();
      }
    } finally {
      this.enviando = false;
    }
    if (this.ultimaVista > this.version) void this.recargar();
  }

  private async descargar(): Promise<boolean> {
    const { data, error } = await sb().from(TABLA).select('estado, version').eq('id', this.codigo).maybeSingle();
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
    this.emitirActual('sincronizado');
    return true;
  }

  private async recargar() {
    if (this.enviando || this.cerrada) return;
    this.enviando = true;
    clearTimeout(this.reintento);
    let bajado = false;
    try {
      bajado = await this.descargar();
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
   * el editor. Se compara con el estado recién descargado (y lo pendiente de aquí) para no borrar una que otro
   * jugador acaba de volver a poner, y se respetan las de menos de una hora: puede tenerlas un editor abierto.
   */
  private async limpiarImagenes() {
    if (this.cerrada) return;
    const almacen = sb().storage.from(BUCKET);
    const { data: archivos, error } = await almacen.list(this.codigo, { limit: 1000 });
    if (error || !archivos?.length) return;
    const { data: fila } = await sb().from(TABLA).select('estado').eq('id', this.codigo).maybeSingle();
    if (!fila || this.cerrada) return;
    const usadas = JSON.stringify(fila.estado) + JSON.stringify(this.actual());
    const hace1h = Date.now() - 3600_000;
    const sobran = archivos
      .filter((a) => a.id && !usadas.includes(a.name) && a.created_at && new Date(a.created_at).getTime() < hace1h)
      .map((a) => `${this.codigo}/${a.name}`);
    if (sobran.length) await almacen.remove(sobran);
  }
}

/**
 * Todas las parties guardadas, sin descargarlas enteras: solo los datos de la party y sus personajes, que es
 * lo que enseña la pantalla de inicio.
 */
export async function listarParties(): Promise<{ id: string; actualizado: string; party: Estado['party'] | null; personajes: Estado['personajes'] | null }[]> {
  const { data, error } = await sb().from(TABLA).select('id, actualizado, party:estado->party, personajes:estado->personajes').order('actualizado', { ascending: false });
  if (error) throw error;
  return (data ?? []) as never;
}

/** Falta la regla de borrar en Supabase (supabase/03-borrar-campanas.sql). */
export const SIN_PERMISO_BORRAR = 'Supabase no deja borrar campañas todavía: ejecuta supabase/03-borrar-campanas.sql en el SQL Editor del proyecto.';

/** Borra una party y sus imágenes para siempre. */
export async function borrarParty(codigo: string): Promise<void> {
  const { data, error } = await sb().from(TABLA).delete().eq('id', codigo).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error(SIN_PERMISO_BORRAR);
  const almacen = sb().storage.from(BUCKET);
  const { data: archivos } = await almacen.list(codigo, { limit: 1000 });
  if (archivos?.length) await almacen.remove(archivos.map((a) => `${codigo}/${a.name}`)).catch(() => {});
}

/** Sube una imagen al almacenamiento de la party y devuelve su URL pública. */
export async function subirImagen(codigo: string, dataUrl: string): Promise<string> {
  const blob = await (await fetch(dataUrl)).blob();
  const ruta = `${codigo}/${crypto.randomUUID()}.webp`;
  const { error } = await sb().storage.from(BUCKET).upload(ruta, blob, { contentType: blob.type || 'image/webp' });
  if (error) throw error;
  return sb().storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl;
}
