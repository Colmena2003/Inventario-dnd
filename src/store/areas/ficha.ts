// Área de la ficha: crear, editar y borrar personajes, condiciones, rasgos, conjuros preparados y gastados, espacios,
// dados de golpe y estilo de dados. El editor guarda solo los campos que cambia (A1.9): si el DM le quita PV mientras
// el jugador tiene la ficha abierta, al guardar no vuelven los PV de antes. Las condiciones se añaden y se quitan una
// a una, así que dos personas que marcan a la vez condiciones distintas conservan las dos.

import { useMemo } from 'react';
import { camposCambiados, fichaCambiada, type CamposPersonaje } from '../../domain/acciones';
import { anadirEntrada, type Eleccion, type EntradaCompendio, type OpcionesAnadir } from '../../domain/compendio';
import type { Borrador } from '../../domain/creador';
import type { EstiloDados } from '../../domain/dados';
import type { Catalogo, DecisionesNivel } from '../../domain/progresion';
import { motorCreador, SIN_MOTOR } from '../motorCreador';
import { nuevoId } from '../../domain/reglas';
import { motivoRehacer } from '../../domain/reglasMesa';
import type { Estado, HabilidadPj, Personaje } from '../../domain/tipos';
import { CALIDAD_MAPA, CuotaLlena, LADO_MAPA, LADO_MAPA_LOCAL, LADO_MINIATURA, motivoCuota } from '../../domain/imagenes';
import { convertirImagen, LADO_IMAGEN, reducirImagen } from '../../ui/interaccion';
import { avisarPermiso, type Base } from '../base';
import { subirBlob, subirImagen, usoImagenes } from '../sincro';

/**
 * Una tanda de ids decidida una vez: cada llamada a la función que devuelve empieza la misma secuencia, para que
 * repetir un cálculo (comprobarlo y luego hacerlo) no cree rasgos con ids distintos.
 */
function idsFijos(): () => () => string {
  const lote: string[] = [];
  return () => { let i = 0; return () => (lote[i] ??= nuevoId('h'), lote[i++]); };
}

const clave = (c: string) => c.trim().toLocaleLowerCase('es');

export interface AreaFicha {
  /**
   * Crea un personaje (`nuevo`) o guarda los cambios de su ficha. `original`: la ficha tal como estaba al abrir el
   * editor; solo se guardan los campos que difieren de ella. Sin él, los que difieren del personaje de ahora. Con
   * `propio`, quien entra en la campaña crea el suyo (aunque aún no haya dicho quién es) y pasa a llevarlo.
   */
  guardarPersonaje: (p: Personaje, nuevo: boolean, o?: { propio?: boolean; original?: Personaje }) => string | null;
  eliminarPersonaje: (id: string) => void;
  cambiarImagen: (personajeId: string, url: string) => void;
  /** Reduce una imagen subida y, con party compartida, la guarda en el almacenamiento; devuelve su URL. */
  prepararImagen: (f: File, lado?: number) => Promise<string>;
  /**
   * Una imagen de la biblioteca de recursos (A1.10): convertida a WebP en el navegador, con su miniatura y lo que mide y
   * pesa. Un mapa, hasta LADO_MAPA (sin servidor, LADO_MAPA_LOCAL: va dentro de la campaña).
   */
  prepararRecurso: (f: File, mapa: boolean) => Promise<{ url: string; miniatura?: string; ancho: number; alto: number; bytes: number }>;
  /** Lo que ocupan las imágenes de la campaña compartida (null en las de este navegador o si no se sabe). */
  usoImagenes: () => Promise<number | null>;
  /** Sube al almacenamiento una imagen ya reducida (data-URL), una sola vez; sin almacenamiento, la devuelve tal cual. */
  publicarImagen: (dataUrl: string) => Promise<string>;
  /**
   * Pone las condiciones y el nivel de agotamiento de un personaje. La lista se compara con la de ahora y se manda
   * como «añadir X» y «quitar Y», no como la lista entera.
   */
  cambiarCondiciones: (personajeId: string, cambio: { condiciones?: string[]; agotamiento?: number }) => void;
  cambiarEstiloDados: (personajeId: string, estilo: EstiloDados) => void;
  /** Con `campos` (lo tocado en el editor), solo cambian esos: no pisa usos ni cambios de otros mientras. */
  guardarHabilidad: (personajeId: string, h: HabilidadPj, campos?: (keyof HabilidadPj)[]) => string | null;
  borrarHabilidad: (personajeId: string, id: string) => void;
  colocarHabilidad: (personajeId: string, id: string, destinoId: string, lado: 'antes' | 'despues') => void;
  usarHabilidad: (personajeId: string, id: string, delta: number) => string | null;
  /** Añade una ficha del compendio a un personaje. Devuelve el motivo si no se puede. */
  anadirCompendio: (personajeId: string, entrada: EntradaCompendio, eleccion?: Eleccion & Pick<OpcionesAnadir, 'opcionesClase' | 'conjurosDeOpcion' | 'conjurosPropios' | 'dotes'>) => string | null;
  /** Crea un personaje con el asistente guiado (creador.ts). Devuelve su id, o el motivo si no se puede. */
  crearPersonajeGuiado: (b: Borrador, cat: Catalogo, o?: { propio?: boolean }) => { ok: true; id: string } | { ok: false; motivo: string };
  /** Sube un nivel en esa clase del compendio con lo elegido (progresion.ts). Devuelve el motivo si no se puede. */
  subirNivel: (personajeId: string, cat: Catalogo, claseId: string, d: DecisionesNivel) => string | null;
  /** Baja un nivel; `otros`, lo que se eligió en él y la ficha no sabe (rehacerNivel.ts). Lo hace el Máster, o quien lo lleva si la mesa lo deja. */
  bajarNivel: (personajeId: string, cat: Catalogo, claseId?: string, otros?: readonly string[]) => string | null;
  /** Cambia lo elegido en el nivel guardado `i` y vuelve a subir los de después. */
  rehacerNivel: (personajeId: string, cat: Catalogo, i: number, d: DecisionesNivel) => string | null;
  /** Gasta lo que cuesta lanzar un conjuro de la ficha. Devuelve el motivo si no se puede. */
  lanzarConjuro: (personajeId: string, habilidadId: string, con: { nivel: number; pacto?: boolean; ritual?: boolean; gratis?: boolean }) => string | null;
  prepararConjuro: (personajeId: string, habilidadId: string, si: boolean) => void;
  /**
   * Guarda una ficha recalculada con el compendio (los conjuros que su clase da siempre preparados): solo lo que
   * cambia, como una acción más. Devuelve el motivo si no se puede.
   */
  ponerFichaCalculada: (personajeId: string, nuevo: Personaje) => string | null;
  /** Añade y quita conjuros de la ficha en una sola tanda (el selector de conjuros de la ficha). */
  aprenderConjuros: (personajeId: string, anadir: HabilidadPj[], quitar: string[]) => string | null;
  /** Gasta (+1) o recupera (−1) un espacio de conjuro; nivel 0 = magia del pacto. Devuelve el motivo si no se puede. */
  gastarEspacio: (personajeId: string, nivel: number, delta: 1 | -1) => string | null;
  /** Gasta (+1) o devuelve (−1) a mano un dado de golpe de esas caras. Devuelve el motivo si no se puede. */
  gastarDadoGolpe: (personajeId: string, caras: number, delta: 1 | -1) => string | null;
}

export function useFicha(b: Base, codigo: string | null, tomarNuevo: (id: string, propio: boolean) => void): AreaFicha {
  return useMemo<AreaFicha>(() => {
    const { estado } = b;
    const pjDe = (id: string) => estado.personajes.find((p) => p.id === id);

    /** Algo calculado con el compendio: se aplica sobre lo que se ve y la acción lleva el resultado. */
    const conCatalogo = (personajeId: string, calcular: () => ReturnType<typeof fichaCambiada> | string, extra: { propio?: boolean; ajustarUsos?: boolean } = {}) => {
      let r: ReturnType<typeof fichaCambiada> | string;
      try { r = calcular(); } catch (err) { return (err as Error).message; }
      if (typeof r === 'string') return r;
      return b.hacer({ tipo: 'cambiar-ficha', personajeId, ...r, ...extra });
    };

    const guardarPersonaje = (dado: Personaje, nuevo: boolean, o: { propio?: boolean; original?: Personaje } = {}) => {
      if (nuevo) {
        const propio = !!o.propio;
        // El id de uno nuevo se decide aquí, una vez: cada repetición de la acción crea el mismo y el rol puede apuntarle
        const p = dado.id ? dado : { ...dado, id: nuevoId('pj') };
        const m = b.hacer({ tipo: 'cambiar-ficha', personajeId: p.id, nuevo: p, ...(propio ? { propio } : {}) });
        if (!m) tomarNuevo(p.id, propio);
        return m;
      }
      const antes = o.original ?? pjDe(dado.id);
      if (!antes) return 'Ese personaje ya no existe';
      const campos: CamposPersonaje = camposCambiados(antes, dado);
      if (!Object.keys(campos).length) return null;
      return b.hacer({ tipo: 'cambiar-ficha', personajeId: dado.id, campos, ajustarUsos: true });
    };

    const eliminarPersonaje = (id: string) => { b.hacer({ tipo: 'eliminar-personaje', personajeId: id }, { avisar: true }); };
    const cambiarImagen = (personajeId: string, url: string) => { b.hacer({ tipo: 'imagen-personaje', personajeId, url }, { avisar: true }); };

    const usoDeImagenes = async () => (codigo ? usoImagenes(codigo).catch(() => null) : null);
    /** Frena la subida si la campaña ya no tiene sitio (CuotaLlena, con su aviso). Nunca se cuela dentro del estado. */
    const comprobarCuota = async (bytes: number) => {
      const motivo = motivoCuota(await usoDeImagenes(), bytes);
      if (!motivo) return;
      avisarPermiso(motivo);
      throw new CuotaLlena(motivo);
    };
    /** Lo que ocupa una imagen en texto base64 una vez subida. */
    const bytesDe = (dataUrl: string) => Math.round((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75);

    const prepararImagen = async (f: File, lado = LADO_IMAGEN) => {
      const dataUrl = await reducirImagen(f, lado);
      if (!codigo) return dataUrl;
      await comprobarCuota(bytesDe(dataUrl));
      try {
        return await subirImagen(codigo, dataUrl);
      } catch {
        return dataUrl; // sin almacenamiento configurado, la imagen va dentro del estado
      }
    };
    const prepararRecurso = async (f: File, mapa: boolean) => {
      const lado = mapa ? LADO_MAPA : LADO_IMAGEN;
      const calidad = mapa ? CALIDAD_MAPA : undefined;
      if (codigo) {
        let subido: { url: string; miniatura: string; ancho: number; alto: number; bytes: number } | null = null;
        try {
          const img = await convertirImagen(f, lado, calidad);
          const mini = await convertirImagen(f, LADO_MINIATURA);
          await comprobarCuota(img.blob.size + mini.blob.size);
          const [url, miniatura] = await Promise.all([subirBlob(codigo, img.blob), subirBlob(codigo, mini.blob)]);
          subido = { url, miniatura, ancho: img.ancho, alto: img.alto, bytes: img.blob.size };
        } catch (e) {
          if (e instanceof CuotaLlena) throw e;
          /* sin almacenamiento: dentro de la campaña, como abajo */
        }
        if (subido) return subido;
      }
      const pequeno = mapa ? LADO_MAPA_LOCAL : lado;
      const img = await convertirImagen(f, pequeno, calidad);
      const url = await reducirImagen(f, pequeno, calidad);
      return { url, ancho: img.ancho, alto: img.alto, bytes: img.blob.size };
    };

    const publicarImagen = async (dataUrl: string) => {
      if (!codigo || !dataUrl.startsWith('data:')) return dataUrl;
      await comprobarCuota(bytesDe(dataUrl));
      try { return await subirImagen(codigo, dataUrl); } catch { return dataUrl; }
    };

    const cambiarCondiciones = (personajeId: string, cambio: { condiciones?: string[]; agotamiento?: number }) => {
      const p = pjDe(personajeId);
      if (!p) return;
      if (cambio.condiciones) {
        const ahora = new Set(p.condiciones.map(clave));
        const luego = new Set(cambio.condiciones.map(clave));
        const anadir = cambio.condiciones.filter((c) => !ahora.has(clave(c)));
        const quitar = p.condiciones.filter((c) => !luego.has(clave(c)));
        if (anadir.length || quitar.length) {
          if (b.hacer({ tipo: 'condiciones', personajeId, ...(anadir.length ? { anadir } : {}), ...(quitar.length ? { quitar } : {}) }, { avisar: true })) return;
        }
      }
      if (cambio.agotamiento !== undefined && cambio.agotamiento !== (p.agotamiento ?? 0)) {
        b.hacer({ tipo: 'agotamiento', personajeId, nivel: cambio.agotamiento }, { avisar: true });
      }
    };

    const cambiarEstiloDados = (personajeId: string, estilo: EstiloDados) => { b.hacer({ tipo: 'estilo-dados', personajeId, estilo }, { avisar: true }); };

    // El id de una habilidad nueva se decide una vez, para que repetir la acción no la duplique
    const guardarHabilidad = (personajeId: string, h: HabilidadPj, campos?: (keyof HabilidadPj)[]) =>
      b.hacer({ tipo: 'guardar-habilidad', personajeId, habilidad: { ...h, id: h.id || nuevoId('h') }, ...(campos ? { campos } : {}) });
    const borrarHabilidad = (personajeId: string, id: string) => { b.hacer({ tipo: 'borrar-habilidad', personajeId, habilidadId: id }, { avisar: true }); };
    const colocarHabilidad = (personajeId: string, id: string, destinoId: string, lado: 'antes' | 'despues') => {
      b.hacer({ tipo: 'colocar-habilidad', personajeId, habilidadId: id, destinoId, lado }, { avisar: true });
    };
    const usarHabilidad = (personajeId: string, id: string, delta: number) => b.hacer({ tipo: 'usar-habilidad', personajeId, habilidadId: id, delta });

    const anadirCompendio = (personajeId: string, entrada: EntradaCompendio, eleccion?: Eleccion & Pick<OpcionesAnadir, 'opcionesClase' | 'conjurosDeOpcion' | 'conjurosPropios' | 'dotes'>) => {
      const sin = b.sinPermiso({ personajeId });
      if (sin) return sin;
      const op = { ...eleccion, id: nuevoId('h'), actor: b.quien };
      return conCatalogo(personajeId, () => fichaCambiada(estado, anadirEntrada(estado, personajeId, entrada, op), personajeId));
    };

    const crearGuiado = (borrador: Borrador, cat: Catalogo, o: { propio?: boolean } = {}) => {
      const propio = !!o.propio;
      const sin = propio ? null : b.sinPermiso({});
      if (sin) return { ok: false as const, motivo: sin };
      const motor = motorCreador();
      if (!motor) return { ok: false as const, motivo: SIN_MOTOR };
      const id = nuevoId('pj');
      const lote = idsFijos();
      const m = conCatalogo(id, () => fichaCambiada(estado, motor.crearPersonajeGuiado(estado, borrador, cat, { id, ids: lote(), actor: propio ? borrador.nombre.trim() || b.quien : b.quien }), id), propio ? { propio } : {});
      if (m) return { ok: false as const, motivo: m };
      tomarNuevo(id, propio);
      return { ok: true as const, id };
    };

    const subir = (personajeId: string, cat: Catalogo, claseId: string, d: DecisionesNivel) => {
      const sin = b.sinPermiso({ personajeId });
      if (sin) return sin;
      const motor = motorCreador();
      if (!motor) return SIN_MOTOR;
      const lote = idsFijos();
      return conCatalogo(personajeId, () => fichaCambiada(estado, motor.subirNivel(estado, personajeId, cat, claseId, d, lote()), personajeId));
    };

    const rehacer = (personajeId: string, cambio: (m: NonNullable<ReturnType<typeof motorCreador>>, ids: () => string) => Estado) => {
      const sin = b.sinPermiso({ personajeId }) ?? motivoRehacer(estado, b.rol?.tipo === 'dm');
      if (sin) return sin;
      const motor = motorCreador();
      if (!motor) return SIN_MOTOR;
      const lote = idsFijos();
      return conCatalogo(personajeId, () => fichaCambiada(estado, cambio(motor, lote()), personajeId));
    };
    const bajarNivel = (personajeId: string, cat: Catalogo, claseId?: string, otros?: readonly string[]) => rehacer(personajeId, (m) => m.bajarNivel(estado, personajeId, cat, claseId, otros));
    const rehacerNivel = (personajeId: string, cat: Catalogo, i: number, d: DecisionesNivel) => rehacer(personajeId, (m, ids) => m.rehacerNivel(estado, personajeId, cat, i, d, ids));

    const lanzarConjuro = (personajeId: string, habilidadId: string, con: { nivel: number; pacto?: boolean; ritual?: boolean; gratis?: boolean }) =>
      b.hacer({ tipo: 'gastar-conjuro', personajeId, habilidadId, con });
    const prepararConjuro = (personajeId: string, habilidadId: string, si: boolean) => { b.hacer({ tipo: 'preparar-conjuro', personajeId, habilidadId, si }, { avisar: true }); };
    // Los ids de los conjuros nuevos se deciden aquí, una vez, para que repetir la acción no los duplique
    const aprenderConjuros = (personajeId: string, anadir: HabilidadPj[], quitar: string[]) =>
      b.hacer({ tipo: 'aprender-conjuros', personajeId, anadir: anadir.map((h) => ({ ...h, id: h.id || nuevoId('h') })), quitar });
    const ponerFichaCalculada = (personajeId: string, nuevo: Personaje) => {
      const sin = b.sinPermiso({ personajeId });
      if (sin) return sin;
      return conCatalogo(personajeId, () => fichaCambiada(estado, { ...estado, personajes: estado.personajes.map((x) => (x.id === personajeId ? nuevo : x)) }, personajeId));
    };
    const gastarEspacio = (personajeId: string, nivel: number, delta: 1 | -1) => b.hacer({ tipo: 'espacio', personajeId, nivel, delta });
    const gastarDadoGolpe = (personajeId: string, caras: number, delta: 1 | -1) => b.hacer({ tipo: 'dado-golpe', personajeId, caras, delta });

    return {
      guardarPersonaje, eliminarPersonaje, cambiarImagen, prepararImagen, prepararRecurso, usoImagenes: usoDeImagenes, publicarImagen, cambiarCondiciones, cambiarEstiloDados,
      guardarHabilidad, borrarHabilidad, colocarHabilidad, usarHabilidad, anadirCompendio, crearPersonajeGuiado: crearGuiado, subirNivel: subir, bajarNivel, rehacerNivel,
      lanzarConjuro, prepararConjuro, aprenderConjuros, ponerFichaCalculada, gastarEspacio, gastarDadoGolpe,
    };
  }, [b, codigo, tomarNuevo]);
}
