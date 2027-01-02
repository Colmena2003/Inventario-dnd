// Área del inventario: mover, crear, editar y borrar objetos, bolsas (vaciar, privadas), biblioteca, peticiones entre
// jugadores, monedas, usar y comer. Cada función mira lo que puede contestar a la pantalla sobre el estado de ahora y
// manda la acción con nombre (domain/acciones.ts) que la repite igual al guardarse.

import { useMemo } from 'react';
import { olvidarFicha, recuperarFicha, type ResultadoFicha } from '../../domain/biblioteca';
import { estiloDe, type Tirada } from '../../domain/dados';
import { nombreReservado, puedeVerContenido, reservarPara, type QueHacerContenido } from '../../domain/contenedores';
import { usa } from '../../domain/herramientas';
import { cogerMonedas as cogerMonedasRegla, soltarMonedas as soltarMonedasRegla, type SitioMapa } from '../../domain/cosasMapa';
import { aplicarMonedas, type Bolsa, type Cambio, type ResultadoMonedas } from '../../domain/monedas';
import { cambiosObjeto } from '../../domain/objetos';
import { crearEntrada } from '../../domain/registro';
import {
  alternarSintonia, comer as comerRegla, nuevoId, personajeDelJugador, primerNombre, validarMovimiento,
  type Destino, type OrdenInventario, type ResultadoComer, type ResultadoSintonia, type Validacion,
} from '../../domain/reglas';
import type { AspectoObjeto, Monedas, Objeto, Propietario } from '../../domain/tipos';
import { prepararUso, type ResultadoPlan } from '../../domain/uso';
import { esperarTirada } from '../../dados/espera';
import type { Base, SinEstado } from '../base';
import { igualDatos } from '../../domain/igual';

type Fallo = { ok: false; motivo: string };
const fallo = (motivo: string): Fallo => ({ ok: false, motivo });

export interface AreaInventario {
  validar: (objetoId: string, destino: Destino, cantidad?: number) => Validacion;
  /** `desde`: dónde vio el objeto el jugador al cogerlo; si ya no está ahí, no se mueve. */
  mover: (objetoId: string, destino: Destino, cantidad?: number, desde?: Propietario) => Validacion;
  /** Carga unas flechas, virotes o balas (o las descarga). Devuelve el motivo si no se puede. */
  cargarMunicion: (objetoId: string, si: boolean) => string | null;
  recogerMunicion: (personajeId: string, dejar?: true) => string | null;
  sintonizar: (objetoId: string, sustituir?: string) => SinEstado<ResultadoSintonia>;
  /** Pone una infusión de artífice en un objeto, o acaba la que tiene (sin `habilidadId`). Devuelve el motivo si no se puede. */
  infundir: (personajeId: string, objetoId: string, habilidadId?: string, dano?: string) => string | null;
  /** Hace el objeto de un plano del artífice (Replicate Magic Item). */
  crearDePlano: (personajeId: string, habilidadId: string, objeto: Objeto) => string | null;
  monedas: (cambios: Cambio[], descripcion: string) => SinEstado<ResultadoMonedas>;
  /** Deja monedas de una bolsa en una casilla del mapa, y las coge de ella (cosasMapa.ts). */
  soltarMonedas: (bolsa: Bolsa, m: Monedas, sitio: SitioMapa) => SinEstado<ResultadoMonedas>;
  cogerMonedas: (objetoId: string, bolsa: Bolsa) => SinEstado<ResultadoMonedas>;
  /**
   * Crea (sin id) o guarda (con id) un objeto; devuelve el motivo si no se puede. Al guardar solo cambia lo tocado desde
   * `desde` (el objeto como estaba al abrir el editor; por defecto, como está ahora).
   */
  guardarObjeto: (o: Objeto, nuevo: boolean, desde?: Objeto) => string | null;
  /** Borra un objeto; si es una bolsa, lo de dentro se saca a la rejilla de su dueño (por defecto) o se borra con ella. */
  eliminarObjeto: (id: string, contenido?: QueHacerContenido) => void;
  /** Saca todo lo de una bolsa a la rejilla de su dueño; devuelve el motivo si no se puede. */
  vaciarBolsa: (bolsaId: string) => string | null;
  /** Marca una bolsa como privada (solo su jugador ve el contenido) o la deja a la vista. */
  privada: (bolsaId: string, privada: boolean) => string | null;
  /** Oculta en la biblioteca la ficha de un objeto (o la ficha `fichaId`), o la vuelve a mostrar. */
  ocultar: (ref: { objetoId: string } | { fichaId: string }, oculto: boolean) => string | null;
  /** El DM decide quién ve un objeto (A1.3): oculto, sin identificar (con su aspecto) o de solo algunos; o lo identifica. */
  visibilidad: (objetoId: string, v: { acceso: Objeto['acceso'] | null; loVen: string[] | null; aspecto?: AspectoObjeto | null } | 'identificar') => string | null;
  /**
   * Usa un objeto. Si tira dados, salen en la mesa 3D con el color de quien lo usa y el efecto (curar,
   * gastarlo) se aplica cuando se paran: `tras` se resuelve entonces.
   */
  usar: (objetoId: string, personajeId?: string, objetivoId?: string) => { ok: true; texto: string; tras?: Promise<void> } | Fallo;
  comer: (personajeId: string, objetoId: string) => SinEstado<ResultadoComer>;
  cambiarSaciedad: (ids: string[], delta: number) => void;
  /** Cambia cuántas unidades hay de un objeto (mínimo 1). Devuelve el motivo si no se puede. */
  cantidad: (objetoId: string, nueva: number) => string | null;
  /** Junta pilas y coloca el inventario de un dueño en orden. */
  ordenar: (propietario: Propietario, orden: OrdenInventario, dentroDe?: string) => void;
  recuperarFicha: (fichaId: string, propietario: Propietario, cantidad: number) => SinEstado<ResultadoFicha>;
  olvidarFicha: (fichaId: string) => SinEstado<ResultadoFicha>;
  cambiarImagenFicha: (fichaId: string, url: string | undefined) => void;
  /** Pide un objeto de otro personaje; a su jugador le sale un aviso. Devuelve el motivo si no se puede. */
  pedir: (objetoId: string, destino: Destino, cantidad?: number) => string | null;
  /** Acepta o rechaza una petición (el jugador del dueño o el DM). */
  resolverPeticion: (id: string, aceptar: boolean) => string | null;
  cancelarPeticion: (id: string) => void;
}

export function useInventario(b: Base, lanzarDados: (t: Tirada) => void): AreaInventario {
  return useMemo<AreaInventario>(() => {
    const { estado } = b;
    const objetoDe = (id: string) => estado.objetos.find((x) => x.id === id);
    /** Manda la acción y contesta el resultado que la regla da sobre el estado de ahora (sin su estado). */
    function conResultado<R extends { ok: true; estado: unknown } | Fallo>(r: R, mandar: () => string | null): SinEstado<R> {
      if (!r.ok) return r as SinEstado<R>;
      const m = mandar();
      if (m) return fallo(m) as SinEstado<R>;
      const { estado: _e, ...resto } = r as { ok: true; estado: unknown };
      return resto as SinEstado<R>;
    }

    const validar = (objetoId: string, destino: Destino, cantidad?: number) => validarMovimiento(estado, objetoId, destino, cantidad);

    const mover = (objetoId: string, destino: Destino, cantidad?: number, desde?: Propietario): Validacion => {
      const o = objetoDe(objetoId);
      // Si otro jugador ya lo ha movido (antes de soltarlo o al guardarse), el movimiento se descarta: no se le
      // quita a quien lo cogió
      const origen = desde ?? o?.propietario;
      if (!igualDatos(o?.propietario, origen)) return { ok: false, motivo: 'Otro jugador lo ha movido antes que tú' };
      // Lo de otro personaje no se coge: se pide (App lo convierte en petición)
      const m = o ? b.sinPermiso({ objeto: o }) : null;
      if (m) return { ok: false, motivo: m, pedir: b.rol?.tipo === 'jugador' } as Validacion;
      const v = validarMovimiento(estado, objetoId, destino, cantidad);
      if (v.ok) {
        const motivo = b.hacer({ tipo: 'mover-objeto', objetoId, destino, ...(cantidad != null ? { cantidad } : {}), ...(origen ? { desde: origen } : {}) });
        if (motivo) return { ok: false, motivo };
      }
      return v;
    };

    const cargarMunicion = (objetoId: string, si: boolean) => b.hacer({ tipo: 'cargar-municion', objetoId, si });
    const recogerMunicion = (personajeId: string, dejar?: true) => b.hacer({ tipo: 'recoger-municion', personajeId, ...(dejar ? { dejar } : {}) });

    const infundir = (personajeId: string, objetoId: string, habilidadId?: string, dano?: string) => {
      const p = estado.personajes.find((x) => x.id === personajeId), o = estado.objetos.find((x) => x.id === objetoId);
      if (!p || !o) return 'Ya no está';
      const quien = primerNombre(p.nombre), h = p.habilidades?.find((x) => x.id === habilidadId);
      const texto = h ? `${quien} infunde ${o.nombre} con ${h.nombre}${dano ? ` (${dano})` : ''}` : `${quien} ${o.infusion?.creado ? 'deshace' : 'acaba la infusión de'} ${o.nombre}`;
      const entrada = crearEntrada({ autor: quien, quien: p.id, tipo: 'accion', texto, icono: 'efecto' });
      return b.hacer({ tipo: 'infundir', personajeId, objetoId, ...(habilidadId ? { habilidadId } : {}), ...(dano ? { dano } : {}), entrada }) || null;
    };

    const crearDePlano = (personajeId: string, habilidadId: string, objeto: Objeto) => {
      const p = estado.personajes.find((x) => x.id === personajeId);
      if (!p) return 'Ya no está';
      const quien = primerNombre(p.nombre), crea = { ...objeto, id: nuevoId('o') };
      const entrada = crearEntrada({ autor: quien, quien: p.id, tipo: 'accion', texto: `${quien} crea ${crea.nombre}`, icono: 'efecto' });
      return b.hacer({ tipo: 'infundir', personajeId, objetoId: crea.id, habilidadId, crea, entrada }) || null;
    };

    const sintonizar = (objetoId: string, sustituir?: string) => {
      const m = b.sinPermiso({ objeto: objetoDe(objetoId) });
      if (m) return fallo(m);
      return conResultado(alternarSintonia(estado, objetoId, sustituir), () => b.hacer({ tipo: 'sintonizar', objetoId, ...(sustituir ? { sustituir } : {}) }));
    };

    const monedas = (cambios: Cambio[], descripcion: string) => {
      const c = { tipo: 'monedas' as const, cambios, descripcion };
      if (b.mirar) return fallo(b.rol ? 'Modo espectador: solo puedes mirar' : 'Elige quién eres para poder cambiar cosas');
      return conResultado(aplicarMonedas(estado, cambios, b.quien, descripcion), () => b.hacer(c));
    };

    const soltarMonedas = (bolsa: Bolsa, m: Monedas, sitio: SitioMapa) => {
      const c = { tipo: 'soltar-monedas' as const, bolsa, monedas: m, sitio, objetoId: nuevoId('o') };
      return conResultado(soltarMonedasRegla(estado, c, b.quien), () => b.hacer(c));
    };
    const cogerMonedas = (objetoId: string, bolsa: Bolsa) =>
      conResultado(cogerMonedasRegla(estado, { objetoId, bolsa }, b.quien), () => b.hacer({ tipo: 'coger-monedas', objetoId, bolsa }));

    const guardarObjeto = (o: Objeto, nuevo: boolean, desde?: Objeto) => {
      // El id de uno nuevo se decide aquí, una vez: repetir la acción crea el mismo
      if (nuevo) return b.hacer({ tipo: 'crear-objeto', objeto: { ...o, id: nuevoId('o') } });
      // Solo lo que se ha tocado desde `desde` (como estaba al abrir el editor; si no, como está ahora)
      const antes = desde ?? objetoDe(o.id);
      return b.hacer({ tipo: 'editar-objeto', objeto: o, ...(antes ? cambiosObjeto(antes, o) : {}) });
    };

    const eliminarObjeto = (id: string, contenido?: QueHacerContenido) => {
      b.hacer({ tipo: 'eliminar-objeto', objetoId: id, ...(contenido ? { contenido } : {}) }, { avisar: true });
    };

    const vaciarBolsa = (bolsaId: string) => {
      if (!objetoDe(bolsaId)) return 'Esa bolsa ya no existe';
      return b.hacer({ tipo: 'vaciar-bolsa', bolsaId });
    };

    const privada = (bolsaId: string, si: boolean) => {
      const bolsa = objetoDe(bolsaId);
      if (!bolsa?.contenedor) return 'Esa bolsa ya no existe';
      const sin = b.sinPermiso({ objeto: bolsa });
      if (sin) return sin;
      if (!puedeVerContenido(estado, b.actor, bolsa)) return `Solo ${nombreReservado(estado, bolsa.privadaPara)} puede cambiar su privacidad`;
      const para = si ? reservarPara(estado, b.actor, bolsa) : null;
      if (si && !para) return 'Para hacerla privada, dásela a un personaje o entra como uno de ellos';
      return b.hacer({ tipo: 'bolsa-privada', bolsaId, para });
    };

    const visibilidad = (objetoId: string, v: { acceso: Objeto['acceso'] | null; loVen: string[] | null; aspecto?: AspectoObjeto | null } | 'identificar') => {
      if (!objetoDe(objetoId)) return 'Ese objeto ya no existe';
      return v === 'identificar' ? b.hacer({ tipo: 'identificar-objeto', objetoId }) : b.hacer({ tipo: 'visibilidad-objeto', objetoId, ...v, acceso: v.acceso ?? null });
    };

    const ocultar = (ref: { objetoId: string } | { fichaId: string }, oculto: boolean) => {
      const o = 'objetoId' in ref ? objetoDe(ref.objetoId) : undefined;
      const fichaId = 'fichaId' in ref ? ref.fichaId : o?.fichaId;
      if (!fichaId || !(estado.biblioteca ?? []).some((x) => x.id === fichaId)) return 'Ese objeto no está en la biblioteca';
      const para = !oculto ? null : o ? reservarPara(estado, b.actor, o) : (personajeDelJugador(estado, b.actor)?.id ?? null);
      if (oculto && !para) return 'Para ocultarlo tienes que entrar como un personaje de la party';
      return b.hacer({ tipo: 'ocultar-ficha', fichaId, ...(o ? { objetoId: o.id } : {}), para });
    };

    // El registro solo guarda tiradas y tarjetas de habilidades: comer, usar, descansar o curarse no se anotan
    const comer = (personajeId: string, objetoId: string) => {
      const m = b.sinPermiso({ personajeId }) ?? b.sinPermiso({ objeto: objetoDe(objetoId) });
      if (m) return fallo(m);
      return conResultado(comerRegla(estado, personajeId, objetoId, usa(estado, 'hambre')), () => b.hacer({ tipo: 'comer', personajeId, objetoId }));
    };

    const usar = (objetoId: string, personajeId?: string, objetivoId?: string) => {
      const o = objetoDe(objetoId);
      const sin = o ? b.sinPermiso({ objeto: o }) : null;
      if (sin) return fallo(sin);
      // La comida se usa comiéndola: suma saciedad
      if (o?.categoria === 'Comida') {
        const pid = o.propietario.tipo === 'personaje' ? o.propietario.id : personajeId;
        const p = estado.personajes.find((x) => x.id === pid);
        if (!p) return fallo(`Dale ${o.nombre} a un personaje para comerlo`);
        const r = comer(p.id, o.id);
        return r.ok ? { ok: true as const, texto: r.texto } : r;
      }
      const r: ResultadoPlan = prepararUso(estado, objetoId, personajeId, undefined, objetivoId);
      if (!r.ok) return r;
      const p = estado.personajes.find((x) => x.id === r.plan.personajeId);
      if (!r.plan.dados || !p || !o) {
        const autor = p ? primerNombre(p.nombre) : '', dicho = r.texto.startsWith(`${autor} `) ? r.texto.slice(autor.length + 1) : r.texto;
        const entrada = p ? crearEntrada({ autor, quien: p.id, tipo: 'mensaje', emote: true, texto: dicho.slice(0, 400) }) : undefined;
        const m = b.hacer({ tipo: 'usar-objeto', plan: r.plan, nombre: o?.nombre ?? '', ...(entrada ? { entrada } : {}) });
        return m ? fallo(m) : { ok: true as const, texto: r.texto };
      }
      // Los números ya están sacados en el plan: la mesa solo los enseña
      const t: Tirada = {
        id: crypto.randomUUID(), fecha: Date.now(), quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p),
        dados: r.plan.dados.dados, modificador: r.plan.dados.modificador,
        motivo: `${o.nombre}${r.plan.cura != null ? ' · curación' : o.tiradaUso?.efecto === 'dano' ? ' · daño' : ''}`,
      };
      lanzarDados(t);
      // Cuando se paran los dados: el efecto y la tirada en el registro, con lo que ha pasado
      const entrada = crearEntrada({ autor: t.nombre, quien: t.quien, tipo: 'tirada', tirada: t, nota: r.texto });
      // Si al pararse el dado ya no se puede, la promesa falla y la pantalla no dice «hecho» (el aviso ya salió)
      const tras = esperarTirada(t.id).then(() => { const m = b.hacer({ tipo: 'usar-objeto', plan: r.plan, nombre: o.nombre, entrada, tirada: t }, { avisar: true }); if (m) throw new Error(m); });
      return { ok: true as const, texto: r.texto, tras };
    };

    const cambiarSaciedad = (ids: string[], delta: number) => { b.hacer({ tipo: 'saciedad', ids, delta }, { avisar: true }); };

    const cantidad = (objetoId: string, nueva: number) => b.hacer({ tipo: 'cantidad', objetoId, cantidad: nueva });

    const ordenar = (propietario: Propietario, orden: OrdenInventario, dentroDe?: string) => {
      b.hacer({ tipo: 'ordenar', propietario, orden, ...(dentroDe ? { dentroDe } : {}) }, { avisar: true });
    };

    const recuperar = (fichaId: string, propietario: Propietario, n: number) => {
      if (b.mirar) return fallo(b.rol ? 'Modo espectador: solo puedes mirar' : 'Elige quién eres para poder cambiar cosas');
      return conResultado(recuperarFicha(estado, fichaId, propietario, n, b.quien), () => b.hacer({ tipo: 'recuperar-ficha', fichaId, propietario, cantidad: n }));
    };
    const olvidar = (fichaId: string) => {
      if (b.mirar) return fallo(b.rol ? 'Modo espectador: solo puedes mirar' : 'Elige quién eres para poder cambiar cosas');
      return conResultado(olvidarFicha(estado, fichaId), () => b.hacer({ tipo: 'olvidar-ficha', fichaId }));
    };
    const cambiarImagenFicha = (fichaId: string, url: string | undefined) => { b.hacer({ tipo: 'imagen-ficha', fichaId, ...(url ? { url } : {}) }, { avisar: true }); };

    // ── Peticiones de objetos ──
    const pedir = (objetoId: string, destino: Destino, n?: number) => {
      if (b.rol?.tipo !== 'jugador') return 'Solo un jugador pide objetos';
      const o = objetoDe(objetoId);
      if (!o) return 'El objeto ya no existe';
      return b.hacer({ tipo: 'pedir-objeto', peticion: { id: crypto.randomUUID(), objetoId, destino, cantidad: n ?? o.cantidad, solicitante: b.rol.personajeId, autor: b.quien } });
    };
    const resolverPeticion = (id: string, aceptar: boolean) => {
      if (!(estado.peticiones ?? []).some((x) => x.id === id)) return 'Esa petición ya no existe';
      return b.hacer({ tipo: 'resolver-peticion', peticionId: id, aceptar });
    };
    const cancelarPeticion = (id: string) => { b.hacer({ tipo: 'cancelar-peticion', peticionId: id }, { avisar: true }); };

    return {
      validar, mover, cargarMunicion, recogerMunicion, sintonizar, infundir, crearDePlano, monedas, soltarMonedas, cogerMonedas, guardarObjeto, eliminarObjeto, vaciarBolsa, privada, ocultar, visibilidad, usar, comer, cambiarSaciedad, cantidad, ordenar,
      recuperarFicha: recuperar, olvidarFicha: olvidar, cambiarImagenFicha, pedir, resolverPeticion, cancelarPeticion,
    };
  }, [b, lanzarDados]);
}
