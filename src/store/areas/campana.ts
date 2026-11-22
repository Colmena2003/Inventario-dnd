// Área de la campaña: reglas, monedas, datos y herramientas (solo el DM) y el bestiario.

import { useMemo } from 'react';
import { aplicarAccion } from '../../domain/acciones';
import { validarCriatura, type ResultadoCriatura } from '../../domain/bestiario';
import { validarCampana, type DatosCampana } from '../../domain/campanas';
import type { Calendario, Documento } from '../../domain/tipos';
import type { IdAutomatismo, ModoAutomatismo } from '../../domain/automatismos';
import type { Edicion } from '../../domain/ediciones';
import type { SeleccionHerramientas } from '../../domain/herramientas';
import { cambiarMonedasCampana as monedasDeCampana, type ClaveMoneda } from '../../domain/monedas';
import type { Criatura } from '../../domain/tipos';
import type { Base, SinEstado } from '../base';

export interface AreaCampana {
  /** Cambia la edición de las reglas de la party (solo el DM). Devuelve el motivo si no se puede. */
  cambiarEdicion: (edicion: Edicion) => string | null;
  /** Deja en la campaña solo esas monedas y cambia lo que hubiera de las demás (solo el DM). Devuelve el motivo si no se puede. */
  cambiarMonedasCampana: (activas: ClaveMoneda[]) => string | null;
  /** Cambia el nombre, la portada, la premisa… de la campaña abierta (solo el DM). Devuelve el motivo si no se puede. */
  cambiarDatosCampana: (datos: DatosCampana) => string | null;
  /** Enciende y apaga las pestañas y sistemas de la campaña (solo el DM). Devuelve el motivo si no se puede. */
  cambiarHerramientas: (sel: SeleccionHerramientas) => string | null;
  /** Crea (sin id) o guarda una criatura. */
  guardarCriatura: (datos: Omit<Criatura, 'id' | 'creada' | 'actualizada'>, id?: string) => SinEstado<ResultadoCriatura>;
  eliminarCriatura: (id: string) => void;
  registrarEncuentro: (id: string, abatida: boolean) => void;
  /** El diario (diario.ts): el DM crea o cambia un documento; devuelve el motivo si no se ha podido. */
  guardarDocumento: (d: Documento) => string | null;
  borrarDocumento: (id: string) => string | null;
  /** El DM pone el reloj de la campaña en un día y una hora (reloj.ts). */
  fijarReloj: (dia: number, hora: number, minuto: number) => string | null;
  /** El calendario de la campaña (calendario.ts, A4.4): solo el DM. */
  cambiarCalendario: (calendario: Calendario) => string | null;
  /** El DM enciende o apaga lo que la app hace sola (automatismos.ts). */
  cambiarAutomatismo: (cual: IdAutomatismo, modo: ModoAutomatismo) => string | null;
}

export function useCampana(b: Base): AreaCampana {
  return useMemo<AreaCampana>(() => {
    const cambiarEdicion = (edicion: Edicion) => b.hacer({ tipo: 'edicion', edicion }, { avisar: true });
    const cambiarMonedasCampana = (activas: ClaveMoneda[]) => {
      // Lo que no se puede hacer con las monedas (dejar la campaña sin ninguna) se dice sin avisar en el pie
      if (b.rol?.tipo === 'dm') { const r = monedasDeCampana(b.estado, activas, b.actor); if (!r.ok) return r.motivo; }
      return b.hacer({ tipo: 'monedas-campana', activas }, { avisar: true });
    };
    const cambiarDatosCampana = (datos: DatosCampana) => {
      if (b.rol?.tipo === 'dm') { const m = validarCampana(datos); if (m) return m; }
      return b.hacer({ tipo: 'datos-campana', datos }, { avisar: true });
    };
    const cambiarHerramientas = (seleccion: SeleccionHerramientas) => b.hacer({ tipo: 'herramientas', seleccion }, { avisar: true });

    const guardarCriatura = (datos: Omit<Criatura, 'id' | 'creada' | 'actualizada'>, id?: string): SinEstado<ResultadoCriatura> => {
      const motivo = validarCriatura(datos);
      if (motivo) return { ok: false, motivo };
      if (id) {
        const m = b.hacer({ tipo: 'editar-criatura', criaturaId: id, datos });
        return m ? { ok: false, motivo: m } : { ok: true, id };
      }
      // El id de una criatura nueva sale del id de la acción: se calcula aquí para devolverlo a la pantalla
      const a = b.nueva({ tipo: 'crear-criatura', datos });
      let nuevoIdCriatura: string;
      try {
        const antes = new Set((b.estado.bestiario ?? []).map((c) => c.id));
        nuevoIdCriatura = (aplicarAccion(b.estado, a).bestiario ?? []).find((c) => !antes.has(c.id))?.id ?? '';
      } catch (err) {
        return { ok: false, motivo: (err as Error).message };
      }
      const m = b.hacerAccion(a);
      return m ? { ok: false, motivo: m } : { ok: true, id: nuevoIdCriatura };
    };
    const eliminarCriatura = (id: string) => { b.hacer({ tipo: 'eliminar-criatura', criaturaId: id }, { avisar: true }); };
    const registrarEncuentro = (id: string, abatida: boolean) => { b.hacer({ tipo: 'encuentro', criaturaId: id, abatida }, { avisar: true }); };
    const guardarDocumento = (documento: Documento) => b.hacer({ tipo: 'guardar-documento', documento }, { avisar: true });
    const borrarDocumento = (documentoId: string) => b.hacer({ tipo: 'borrar-documento', documentoId }, { avisar: true });
    const fijarReloj = (dia: number, hora: number, minuto: number) => b.hacer({ tipo: 'fijar-reloj', dia, hora, minuto }, { avisar: true });
    const cambiarCalendario = (calendario: Calendario) => b.hacer({ tipo: 'calendario', calendario }, { avisar: true });
    const cambiarAutomatismo = (cual: IdAutomatismo, modo: ModoAutomatismo) => b.hacer({ tipo: 'automatismo', cual, modo }, { avisar: true });

    return { cambiarEdicion, cambiarMonedasCampana, cambiarDatosCampana, cambiarHerramientas, guardarCriatura, eliminarCriatura, registrarEncuentro, guardarDocumento, borrarDocumento, fijarReloj, cambiarCalendario, cambiarAutomatismo };
  }, [b]);
}
