// El historial de este navegador para deshacer y rehacer (domain/deshacer.ts, A5.5). Solo lo que hace quien está aquí,
// en esta campaña y con este rol; vive en memoria (al recargar la página se empieza de cero). Deshacer y rehacer son
// acciones como las demás: pasan por el permiso, se guardan y llegan al resto de la mesa.

import { useCallback, useMemo, useState } from 'react';
import type { Accion } from '../domain/acciones';
import { QUIEN_DM } from '../domain/dados';
import { DESHACER_MAX, DESHACIBLES, esSecreto, huella, invertir, motivoCambiado, motivoDeshacer, nombreDeshacer, type CambioDeshacer } from '../domain/deshacer';
import type { EntradaRegistro, Estado } from '../domain/tipos';
import type { Base } from './base';

/** Una acción que se puede deshacer (o lo deshecho, que se puede rehacer). */
export interface PasoHistorial { id: string; nombre: string; cambios: CambioDeshacer[]; /** Al mover una ficha en combate, los pies que gastó: se deshacen con ella si nadie los ha tocado. */ gasto?: CambioDeshacer[]; tipo?: Accion['tipo']; fecha?: number }

/** Mover y apuntar los pies son dos acciones seguidas: más tarde que esto, ya no son la misma jugada. */
const MISMA_JUGADA_MS = 1500;

export interface AreaHistorial {
  /** Lo siguiente que se desharía y lo que se reharía (null si no hay). */
  porDeshacer: PasoHistorial | null;
  porRehacer: PasoHistorial | null;
  /** Por qué no se puede (null si se puede): para el botón. */
  motivoDeshacer: string | null;
  motivoRehacer: string | null;
  /** Devuelven el motivo si no se ha hecho (y lo avisan). */
  deshacer: () => string | null;
  rehacer: () => string | null;
}

type Pila = 'deshacer' | 'rehacer';
interface Pilas { clave: string; deshacer: PasoHistorial[]; rehacer: PasoHistorial[] }

const vacias = (clave: string): Pilas => ({ clave, deshacer: [], rehacer: [] });

/**
 * `clave`: la campaña y el rol; si cambia, el historial empieza de cero. Devuelve el área para las pantallas y
 * `registrar`, que base.ts llama con cada acción que se manda.
 */
export function useHistorial(b: Base, clave: string): { area: AreaHistorial; registrar: (a: Accion, antes: Estado, despues: Estado) => void } {
  const [guardadas, setPilas] = useState<Pilas>(() => vacias(clave));
  const pilas = guardadas.clave === clave ? guardadas : vacias(clave);

  const registrar = useCallback((a: Accion, antes: Estado, despues: Estado) => {
    // El daño a varias fichas a mano (menú del clic derecho) es un cambio de vida más; el que sale de una tirada se
    // deshace desde su tarjeta del registro
    const aMano = a.tipo === 'aplicar-dano' && !!a.peticion && !a.peticion.tiradaId;
    if (a.tipo === 'deshacer' || (!aMano && !DESHACIBLES.has(a.tipo))) return;
    const cambios = huella(antes, despues);
    if (!cambios.length) return;
    const paso: PasoHistorial = { id: a.id, nombre: nombreDeshacer(antes, a), cambios, tipo: a.tipo, fecha: Date.now() };
    setPilas((p) => {
      const de = p.clave === clave ? p : vacias(clave);
      const ult = de.deshacer.at(-1);
      // La presa que va detrás vuelve con quien la lleva; si a este lo movió otro, no es un paso propio
      if (a.tipo === 'mover-fichas' && a.arrastradas) {
        return ult?.tipo === 'mover-fichas' && Date.now() - (ult.fecha ?? 0) < MISMA_JUGADA_MS
          ? { clave, deshacer: [...de.deshacer.slice(0, -1), { ...ult, cambios: [...ult.cambios, ...cambios] }], rehacer: [] } : p;
      }
      if (a.tipo === 'moverse' && ult?.tipo === 'mover-fichas' && !ult.gasto && Date.now() - (ult.fecha ?? 0) < MISMA_JUGADA_MS) {
        return { clave, deshacer: [...de.deshacer.slice(0, -1), { ...ult, gasto: cambios }], rehacer: [] };
      }
      // Algo nuevo: lo deshecho ya no se puede rehacer
      return { clave, deshacer: [...de.deshacer, paso].slice(-DESHACER_MAX), rehacer: [] };
    });
  }, [clave]);

  const area = useMemo<AreaHistorial>(() => {
    const porDeshacer = pilas.deshacer.at(-1) ?? null;
    const porRehacer = pilas.rehacer.at(-1) ?? null;
    const motivo = (p: PasoHistorial | null) => (p ? motivoDeshacer(b.estado, b.rol, p.cambios) ?? motivoCambiado(b.estado, p.cambios) : null);

    /** La nota del registro: a la vista de la mesa, o solo para el DM si descubriría algo escondido. */
    const nota = (texto: string, cambios: CambioDeshacer[]): EntradaRegistro => {
      const secreto = b.rol?.tipo === 'dm' && esSecreto(b.estado, cambios);
      return { id: crypto.randomUUID(), fecha: Date.now(), ...b.firma(), tipo: 'mensaje', emote: true, texto, ...(secreto ? { para: QUIEN_DM } : {}) };
    };

    /** Saca el paso de arriba de una pila y, si se ha hecho, pone el contrario en la otra. */
    const mover = (de: Pila, hecho: boolean) => setPilas((p0) => {
      const p = p0.clave === clave ? p0 : vacias(clave);
      const paso = p[de].at(-1);
      if (!paso) return p;
      const resto = p[de].slice(0, -1);
      if (!hecho) return { ...p, [de]: resto };
      const otra: Pila = de === 'deshacer' ? 'rehacer' : 'deshacer';
      return { ...p, [de]: resto, [otra]: [...p[otra], { ...paso, cambios: invertir(paso.cambios), ...(paso.gasto ? { gasto: invertir(paso.gasto) } : {}) }].slice(-DESHACER_MAX) };
    });

    const hacerPaso = (de: Pila) => {
      const paso = de === 'deshacer' ? porDeshacer : porRehacer;
      if (!paso) return `No hay nada que ${de}`;
      // Si alguien ha tocado el combate después (otro turno, otro gasto), la ficha vuelve igual, sin los pies
      const todos = paso.gasto && !motivoCambiado(b.estado, paso.gasto) ? [...paso.cambios, ...paso.gasto] : paso.cambios;
      const texto = `${de === 'deshacer' ? 'deshace' : 'rehace'} «${paso.nombre}»`;
      const m = b.hacer({ tipo: 'deshacer', cambios: todos, entrada: nota(texto, todos) }, { avisar: true });
      // Si no se ha podido (alguien lo cambió después, o alcanzó a otros), no se podrá nunca: se quita para llegar a lo de antes
      mover(de, !m);
      return m;
    };

    return {
      porDeshacer, porRehacer, motivoDeshacer: motivo(porDeshacer), motivoRehacer: motivo(porRehacer),
      deshacer: () => hacerPaso('deshacer'), rehacer: () => hacerPaso('rehacer'),
    };
  }, [pilas, b, clave]);

  return { area, registrar };
}
