// Área del registro de partida (el chat) y los dados: escribir, tirar y anotar cuando los dados se paran, confirmar
// impactos, vaciar el registro y los récords.

import { useMemo } from 'react';
import { criticoDe, forzarModo, QUIEN_DM, type Tirada } from '../../domain/dados';
import { crearEntrada, type EntradaSinFirma, type LineaChat, type NuevaEntrada } from '../../domain/registro';
import { conCorrosion } from '../../domain/corrosion';
import { conRepresalias } from '../../domain/devolverGolpe';
import { tirarEfecto } from '../../domain/efectosAtaque';
import { reglasMesaDe } from '../../domain/reglasMesa';
import type { EntradaRegistro } from '../../domain/tipos';
import { esperarTirada, propias, tiradaParada } from '../../dados/espera';
import { avisarPermiso, type Base, type ExtraTirada } from '../base';
import { gastarModoSiguiente } from '../modoSiguiente';
import { objetivoActual } from '../objetivo';
import { claseDe } from '../../domain/records';
import { esActor } from '../../domain/actor';

export interface AreaRegistro {
  /** Apunta una tirada y, si no es privada, se la enseña al resto de la party. */
  lanzarDados: (t: Tirada) => void;
  /** Escribe en el registro como el jugador que maneja la app (su personaje, si tiene). */
  escribir: (datos: EntradaSinFirma) => EntradaRegistro;
  /**
   * Lanza una tirada en la mesa 3D y, cuando los dados se paran, la anota en el registro (las ocultas, solo
   * en este navegador). Con `ataque`, el mensaje tendrá su botón de daño; con `respondeA`, es ese daño.
   */
  tirarYAnotar: (t: Tirada, extra?: ExtraTirada) => Promise<EntradaRegistro | null>;
  /** Lanza a la mesa y, cuando los dados se paran, lo apunta. No mira permisos: eso es de quien la llama. */
  anotarTirada: (t: Tirada, extra?: ExtraTirada, o?: { regla?: boolean }) => Promise<EntradaRegistro>;
  /** Confirma si el ataque de ese mensaje impacta o falla (quien atacó o el DM). */
  confirmarImpacto: (entradaId: string, impacta: boolean) => void;
  /** Le pide al objetivo la salvación de un efecto del golpe (Topple), con su daño ya tirado si lo hace; la tira quien lo lleva. */
  pedirSalvacion: (ataqueId: string, efectoId: string) => Promise<void>;
  vaciarRegistro: () => void;
  /**
   * Pone a cero los récords: los de un personaje (su jugador o el DM; los del DM, solo el DM) o, sin
   * `quien`, los de toda la party (solo el DM).
   */
  reiniciarRecords: (quien?: string) => void;
}

export function useRegistro(b: Base, difundir: (t: Tirada) => void, setRegistroLocal: (f: (l: LineaChat[]) => LineaChat[]) => void): AreaRegistro {
  return useMemo<AreaRegistro>(() => {
    const lanzarDados = (t: Tirada) => {
      // Un número fijo (los 20 de Guardian of Faith) no rueda: quien lo espera sigue enseguida
      if (!t.dados.length) { queueMicrotask(() => tiradaParada(t.id)); return; }
      propias.add(t.id);
      difundir(t);
    };

    const escribir = (datos: EntradaSinFirma) => {
      const entrada = crearEntrada({ ...b.firma(), ...datos } as NuevaEntrada);
      b.hacer({ tipo: 'anotar', entrada }, { avisar: true });
      return entrada;
    };

    const anotarTirada = async (t: Tirada, extra: ExtraTirada = {}, o: { regla?: boolean } = {}) => {
      // Un daño fijo (el golpe desarmado sin dado) no tiene nada que lanzar a la mesa: se anota sin más
      if (t.dados.length) lanzarDados(t);
      const { objeto, rasgo, ...enRegistro } = extra;
      const entrada = conCorrosion(b.estado, conRepresalias(b.estado, crearEntrada({ autor: t.nombre, quien: t.quien, tipo: 'tirada', tirada: t, ...enRegistro })));
      // Se anota cuando los dados se paran, para no destripar el resultado en el chat. Las ocultas no cuentan
      // para los récords: los demás no las han visto.
      if (t.dados.length) await esperarTirada(t.id);
      if (t.privada) setRegistroLocal((l) => [...l, { ...entrada, local: true }].slice(-50));
      else b.hacer({ tipo: 'anotar-tirada', entrada, tirada: t, ...(objeto ? { objeto } : {}), ...(rasgo ? { rasgo } : {}), ...(o.regla ? { regla: true } : {}) });
      return entrada;
    };

    const tirarYAnotar = async (t: Tirada, extra: ExtraTirada = {}) => {
      // Cada uno tira por su personaje (el DM, por cualquiera); un espectador no tira
      const m = b.mirar ? (b.rol ? 'Modo espectador: solo puedes mirar' : 'Elige quién eres para poder cambiar cosas')
        : t.quien === QUIEN_DM ? (b.rol?.tipo === 'dm' ? null : 'Solo el DM tira como DM') : b.sinPermiso({ personajeId: t.quien });
      if (m) { avisarPermiso(m); return null; }
      // El modo elegido en el registro para la siguiente tirada de d20 manda sobre el del arma o la hoja, solo esta vez
      // (no en lo que se cuelga de otra tirada: el daño o la salvación del objetivo)
      const elegido = !extra.respondeA && t.dados.some((d) => d.tipo === 'd20') ? gastarModoSiguiente() : null;
      // Un ataque lleva el objetivo marcado (A2.8), si sigue en la campaña
      const obj = objetivoActual();
      const conObjetivo = !extra.objetivos && !extra.respondeA && obj && claseDe(t) === 'ataque' && esActor(b.estado, obj) ? { objetivos: [obj] } : {};
      return anotarTirada(elegido ? forzarModo(t, elegido) : t, { ...extra, ...conObjetivo });
    };

    /** Lo hace quien atacó o el DM; el primero que lo diga, vale. */
    const confirmarImpacto = (entradaId: string, impacta: boolean) => {
      const at = (b.estado.registro ?? []).find((x) => x.id === entradaId);
      if (!at || at.tipo !== 'tirada') return;
      const entrada = crearEntrada({ ...b.firma(), tipo: 'impacto', respondeA: entradaId, impacta } as NuevaEntrada);
      b.hacer({ tipo: 'confirmar-impacto', entrada, ...(at.quien ? { atacante: at.quien } : {}) }, { avisar: true });
    };

    /** Un efecto de un golpe que pide salvar (Topple): se le pide a su objetivo. */
    const pedirSalvacion = async (ataqueId: string, efectoId: string) => {
      const x = b.estado.registro?.find((y) => y.id === ataqueId), ef = x?.tipo === 'tirada' ? x.efectos?.find((y) => y.id === efectoId) : undefined;
      if (x?.tipo !== 'tirada' || !ef) return;
      // Antes de lanzar los dados: la acción lo vuelve a mirar todo al llegar
      const m = x.quien && x.quien !== QUIEN_DM ? b.sinPermiso({ personajeId: x.quien }) : b.rol?.tipo === 'dm' ? null : 'Solo el DM decide este ataque';
      if (m) { avisarPermiso(m); return; }
      const dano = tirarEfecto(x.tirada, ef, { critico: criticoDe(x.tirada) === 'exito', mesa: reglasMesaDe(b.estado).critico });
      if (dano?.dados.length) { lanzarDados(dano); await esperarTirada(dano.id); }
      b.hacer({ tipo: 'salvar-efecto', ataqueId, efectoId, ...(dano ? { dano } : {}) }, { avisar: true });
    };

    // Con el chat dentro, vaciarlo borra la conversación de todos: solo lo hace el DM
    const vaciarRegistro = () => {
      if (!b.hacer({ tipo: 'vaciar-registro' }, { avisar: true })) setRegistroLocal(() => []);
    };

    const reiniciarRecords = (de?: string) => { b.hacer({ tipo: 'reiniciar-records', ...(de ? { de } : {}) }, { avisar: true }); };

    return { lanzarDados, escribir, anotarTirada, tirarYAnotar, confirmarImpacto, pedirSalvacion, vaciarRegistro, reiniciarRecords };
  }, [b, difundir, setRegistroLocal]);
}
