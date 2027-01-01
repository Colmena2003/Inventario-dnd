// Lo común de los rasgos y habilidades de un personaje: el color de cada origen, tirarlos, usarlos y su editor. Las
// listas están en FichaRasgos.tsx (la ficha) y ListaRasgos.tsx (el registro), con las piezas de RasgoPiezas.tsx.

import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react';
import { NOMBRE_CAR } from '../domain/catalogo';
import { textoPrecio } from '../domain/conjurosPagados';
import { elegirCarConjuros } from '../domain/conjurosOtorgados';
import { formulaLanzada, type OpcionLanzamiento } from '../domain/conjuros';
import { CASEROS, crearTirada, estiloDe, parsearFormula, QUIEN_DM } from '../domain/dados';
import {
  CARACTERISTICAS_SALV, COSTES, MECANICAS, mecanicaDe, nombreTirada, prepararTiradaHab, siguienteAtaque, textoRecarga,
  camposHabilidadCambiados, tarjetaDe, TIPOS_HABILIDAD, TIPOS_TIRADA, tiradasDe, validarHabilidad, type BonosConjuro,
} from '../domain/habilidades';
import { efectosParaTarjeta } from '../domain/efectosAtaque';
import { usa } from '../domain/herramientas';
import { hoja } from '../domain/hoja';
import { bonosDeHoja, efectoLanzado } from '../domain/lanzamiento';
import { DESCRIPCION_MAX } from '../domain/registro';
import { textoPoder } from '../domain/poderesObjeto';
import { nivelTotal, primerNombre } from '../domain/reglas';
import type { Caracteristica, Estado, HabilidadPj, Instancia, MecanicaHabilidad, Personaje, TarjetaHabilidad, TiradaHab, TipoHabilidadPj } from '../domain/tipos';
import { motivoSinPermiso } from '../domain/roles';
import { useCofre } from '../store/cofre';
import { elegirResistencia } from '../domain/resistenciaVariable';
import { useAvisar } from './avisos';
import { useChat } from './chatCtx';
import { ICONOS, UI } from './iconos';
import { SelectorImagen } from './SelectorImagen';
import { EditorConjuro } from './EditorConjuroDiferido';
import { EditorModificadores } from './camposEditor';
import { EditorEfectos, SelectorCritico, SelectorModoFijo, SelectorRango } from './CombateEditor';
import { Icono } from './piezas';
import { CampoLista } from './CampoLista';
import { useCerrarSinPerder } from './preguntar';
import { EditorRespuesta } from './EditorRespuesta';
import { EntradaNumero } from './EntradaNumero';

/** Icono y color de cada origen, como esmaltes de un blasón: se reconocen de un vistazo en la ficha y en el registro. */
export const ESTILO_TIPO: Record<TipoHabilidadPj, { d: string; c: string }> = {
  raza: { d: UI.persona, c: '#8fc25a' },
  clase: { d: ICONOS.sword, c: '#e2c27a' },
  subclase: { d: UI.estrella, c: '#ea8a3e' },
  dote: { d: UI.mano, c: '#6fa9e6' },
  origen: { d: ICONOS.book, c: '#4fb8a8' },
  conjuro: { d: UI.rayo, c: '#a98bf0' },
  homebrew: { d: UI.engranaje, c: '#dd6c94' },
  otro: { d: UI.ojo, c: '#a9adb3' },
};
export const estiloTipo = (t?: string) => ESTILO_TIPO[(t && t in ESTILO_TIPO ? t : 'otro') as TipoHabilidadPj];

/** Ataque y CD de conjuros del personaje, para las tiradas y salvaciones que los usan; con un conjuro, los de su característica. */
export function bonosDe(e: Estado, p: Personaje | undefined, conjuro?: Parameters<typeof bonosDeHoja>[1]): BonosConjuro {
  return bonosDeHoja(p ? hoja(e, p) : null, conjuro);
}

/** El conjuro de su ficha al que corresponde una tarjeta del registro, que no lleva de qué clase es. */
export const conjuroDe = (p: Personaje | undefined, h: { nombre: string; id?: string }) => p?.habilidades?.find((x) => x.conjuro && x.nombre === h.nombre && (!h.id || x.id === h.id));

/**
 * Tira una tirada de un rasgo como ese personaje y la anota en el registro. Un ataque deja en su mensaje el
 * botón del daño del mismo rasgo (doblado si sale crítico).
 */
export function useTirarRasgo() {
  const { estado, rol, tirarYAnotar } = useCofre();
  const avisar = useAvisar();
  return (p: Personaje | undefined, h: Pick<TarjetaHabilidad, 'nombre' | 'mecanica' | 'tiradas' | 'tirada' | 'efectoTirada' | 'salvacion' | 'iconoUrl' | 'efectosAtaque'>, t: TiradaHab, criatura?: Pick<Instancia, 'id' | 'nombre'>) => {
    if (criatura && rol?.tipo !== 'dm') return;
    const bonos = bonosDe(estado, p, conjuroDe(p, h));
    const prep = prepararTiradaHab(h, t, bonos);
    if (!prep) { avisar(`${h.nombre}: la tirada «${t.formula}» no se entiende`, true); return; }
    const tirada = crearTirada({ quien: criatura?.id ?? p?.id ?? QUIEN_DM, nombre: criatura?.nombre ?? (p ? primerNombre(p.nombre) : 'DM'), estilo: estiloDe(p), ...prep });
    if (criatura) {
      // En el bloque y en la tarjeta cada botón tira por separado. Solo sale de la ficha el resultado elegido.
      void tirarYAnotar(tirada, { rasgo: h.nombre });
      return;
    }
    const siguiente = t.tipo === 'ataque' ? siguienteAtaque(h, tiradasDe(h), bonos) : undefined;
    // Sus efectos van en el mensaje del ataque (la tarjeta del rasgo con ataque no los lleva)
    const efectos = t.tipo === 'ataque' ? efectosParaTarjeta(h.efectosAtaque, bonos) : undefined;
    void tirarYAnotar(tirada, { rasgo: h.nombre, ...(h.iconoUrl ? { icono: h.iconoUrl } : {}), ...(siguiente ? { siguiente } : {}), ...(efectos ? { efectos } : {}) });
  };
}

/** Una forma de lanzar un conjuro, para los menús. */
export const textoOpcion = (o: OpcionLanzamiento) => (o.pago ? `Nivel ${o.nivel}: gasta ${textoPrecio(o.pago.reserva, o.pago.cuesta, o.pago.foco)} (quedan ${o.pago.quedan})` : o.dote === 'psionica' ? `Sin espacio: gasta ${textoPrecio('hechiceria', o.nivel)}` : o.dote ? (o.dote === 'marca' ? `Con el espacio de tu marca, nivel ${o.nivel}` : 'Ritual rápido, sin espacio y con su tiempo normal') : o.ritual ? 'Como ritual, sin espacio (+10 min)' : o.gratis ? `Gratis, sin espacio (quedan ${o.libres})` : o.innato ? o.usos ? `Nivel ${o.nivel}: gasta ${o.usos} de ${o.libres}` : `Innato${Number.isFinite(o.libres) ? ` (${o.libres})` : ', a voluntad'}`
  : o.pacto ? `Magia del pacto, nivel ${o.nivel} (${o.libres})` : `Espacio de nivel ${o.nivel} (${o.libres})`);

/** «Ataque 1d20+7», «Daño 8d6 fuego»: lo que pone el botón de una tirada. `corto` deja el tipo de daño para la ayuda. */
export function textoBoton(t: TiradaHab, bonos: BonosConjuro, corto = false) {
  if (t.tipo === 'ataque') {
    const extra = t.bonoConjuros && bonos.ataque != null ? ` (${bonos.ataque >= 0 ? '+' : '−'}${Math.abs(bonos.ataque)})` : '';
    return `Ataque ${t.formula}${extra}`;
  }
  const conMod = t.modConjuros ? `${t.formula}${bonos.mod != null ? `${bonos.mod >= 0 ? '+' : '−'}${Math.abs(bonos.mod)}` : '+mod.'}` : t.formula;
  return `${t.tipo === 'otra' ? '' : `${nombreTirada(t.tipo)} `}${conMod}${t.etiqueta && (!corto || t.tipo === 'otra') ? ` ${t.etiqueta}` : ''}`;
}

/** Lo que se puede hacer con un rasgo de ese personaje: lo comparten la lista, los conjuros y los rasgos de la ficha. */
export function useAccionesRasgo(p: Personaje, bonos: BonosConjuro) {
  const { estado, rol, sync, escribir, usarHabilidad, lanzarConjuro, aplicarEfecto, guardarHabilidad, ponerFichaCalculada } = useCofre();
  const avisar = useAvisar();
  const chat = useChat();
  const nivelPj = nivelTotal(p);
  const suyos = (h: HabilidadPj) => (h.conjuro ? bonosDe(estado, p, h) : bonos);
  const enviar = (h: HabilidadPj) => {
    const habilidad = tarjetaDe(h, suyos(h));
    const autor = primerNombre(p.nombre);
    if (chat.para) {
      if (sync.codigo && !sync.enTablas) {
        avisar('Esta campaña necesita el almacenamiento por tablas para enviar un rasgo en privado.', true);
        return;
      }
      if (chat.para !== QUIEN_DM && !estado.personajes.some((q) => q.id === chat.para)) {
        avisar('El destinatario ya no está en la party. Elige a quién enviar el rasgo.', true);
        return;
      }
      escribir({ tipo: 'mensaje', para: chat.para, texto: h.nombre, rasgo: { habilidad, personajeId: p.id, nombrePersonaje: autor } });
    } else {
      escribir({ tipo: 'habilidad', habilidad, autor, quien: p.id });
    }
    chat.ensenar();
    avisar(`${h.nombre}: enviado al registro`);
  };
  const gastar = (h: HabilidadPj, delta: number) => {
    const m = usarHabilidad(p.id, h.id, delta);
    if (m) avisar(`${m}${h.recarga && h.usosMax != null ? ` (${textoRecarga(h.recarga)})` : ''}`, true);
    return !m;
  };
  /** El poder de un objeto: gasta lo suyo, hace lo que hace (un espacio que vuelve, un efecto…) y lo enseña con sus dados. */
  const usarPoder = (h: HabilidadPj) => {
    const hecho = textoPoder(estado, p.id, h.id);
    const m = usarHabilidad(p.id, h.id, -1);
    if (m) { avisar(m, true); return; }
    enviar(h);
    avisar(`${h.nombre}${hecho ? `: ${hecho}` : ' usado: en el registro'}`);
  };
  /** Gasta el espacio y deja la tarjeta en el registro, con los dados del nivel al que se ha lanzado. */
  const lanzar = (h: HabilidadPj, o: OpcionLanzamiento) => {
    const m = lanzarConjuro(p.id, h.id, { nivel: o.nivel, pacto: o.pacto, ritual: o.ritual, ...(o.gratis ? { gratis: true } : {}), ...(o.dote ? { dote: o.dote } : {}) });
    if (m) { avisar(m, true); return; }
    const conNivel: HabilidadPj = {
      ...h,
      tiradas: tiradasDe(h).map((t) => ({ ...t, formula: formulaLanzada(h, t, o.nivel, nivelPj) })),
      coste: [h.coste, o.nivel && o.nivel !== h.conjuro?.nivel ? `lanzado a nivel ${o.nivel}` : '', o.pacto ? 'magia del pacto' : '', o.ritual ? 'como ritual' : '', o.gratis || o.dote === 'ritual' || o.dote === 'psionica' ? 'sin espacio' : '', o.dote === 'marca' ? 'espacio de su marca' : ''].filter(Boolean).join(' · '),
    };
    escribir({ tipo: 'habilidad', habilidad: tarjetaDe(conNivel, suyos(h)), autor: primerNombre(p.nombre), quien: p.id });
    chat.ensenar();
    avisar(o.nivel && !o.ritual && !o.innato && !o.gratis && !o.dote ? `${h.nombre}: gastado un espacio ${o.pacto ? 'de pacto' : `de nivel ${o.nivel}`}` : `${h.nombre}: lanzado`);
  };
  const ponerEfecto = (h: HabilidadPj) => {
    const { id: _id, ...plantilla } = efectoLanzado(h.conjuro!, { id: '', nombre: h.nombre, nivelEspacio: h.conjuro!.nivel, origen: primerNombre(p.nombre) })!;
    aplicarEfecto([p.id], plantilla);
    avisar(`${h.nombre}: efecto puesto a ${primerNombre(p.nombre)}`);
  };
  /** Cambia la resistencia elegida de un rasgo que la deja cambiar (Fiendish Resilience…): A2.12. */
  const cambiarResistencia = (h: HabilidadPj, tipo: string | undefined) => {
    let m: string | null;
    try { m = guardarHabilidad(p.id, elegirResistencia(h, tipo)); } catch (err) { m = (err as Error).message; }
    if (m) { avisar(m, true); return; }
    avisar(tipo ? `${h.nombre}: ${h.resistenciaVariable?.de.includes(tipo) ? `resistencia a ${tipo}` : tipo}` : `${h.nombre}: nada elegido`);
  };
  /** Con qué característica lanza los conjuros de su raza o de su dote: la cambia en todos a la vez. */
  const cambiarCarConjuros = (h: HabilidadPj, car: Caracteristica) => {
    const m = ponerFichaCalculada(p.id, elegirCarConjuros(p, h.compendioId!, car));
    avisar(m ?? `${h.nombre}: sus conjuros van con ${NOMBRE_CAR[car]}`, !!m);
  };
  // `ajena`: la ficha de otro (o de espectador) se lee, sin botones que se iban a negar
  /** Con la herramienta, lanzar abre el diálogo y la app aplica lo que hace; sin ella, solo gasta el espacio y deja la tarjeta. */
  return { ajena: !!motivoSinPermiso(estado, rol, { personajeId: p.id }), enviar, gastar, usarPoder, lanzar, ponerEfecto, cambiarResistencia, cambiarCarConjuros, automatico: usa(estado, 'lanzamientos') };
}

export type AccionesRasgo = ReturnType<typeof useAccionesRasgo>;

const RECARGAS = ['', 'Descanso corto', 'Descanso largo'];

/**
 * Los campos de un rasgo (nombre, tipo, uso, texto, tiradas, efectos, modificadores y usos), sin guardar nada: los usan
 * el editor de la ficha y el «Rasgo personalizado» de una subida de nivel (piezasCreador.tsx). Van en una rejilla de dos
 * columnas (`.hab-editor`). Con `sinConjuro`, el tipo «Conjuro» no se ofrece (tiene su propio creador).
 */
export function CamposHabilidad({ p, b, cambiar, nombreRef, sinConjuro, tipo, criatura, objeto, onPreparandoImagen }: {
  p?: Personaje; b: HabilidadPj; cambiar: (c: Partial<HabilidadPj>) => void; nombreRef?: Ref<HTMLInputElement>; sinConjuro?: boolean;
  /** En lugar de los orígenes (raza, clase…): el selector de rasgo, acción, reacción o legendaria de una criatura. */
  tipo?: ReactNode;
  /** Una criatura del bestiario: sin modificadores de la hoja ni CD o ataque de conjuros de un personaje. */
  criatura?: boolean;
  /** Una habilidad de un objeto: sin origen, respuesta ni modificadores (los pone el objeto) y sin usos (el objeto los pinta con sus cargas). */
  objeto?: boolean;
  onPreparandoImagen?: (valor: boolean) => void;
}) {
  const { estado } = useCofre();
  const bonos = bonosDe(estado, p);
  const quien = p ? primerNombre(p.nombre) : 'El personaje';
  const mecanica = b.mecanica ?? 'texto';
  const tiradas = b.tiradas ?? [];
  const fijarTirada = (i: number, c: Partial<TiradaHab>) => cambiar({ tiradas: tiradas.map((t, j) => (j === i ? { ...t, ...c } : t)) });

  const elegirMecanica = (m: MecanicaHabilidad) => {
    // Al pasar a una que tira, se propone la tirada más habitual
    if (m === 'tirada' && !tiradas.length) cambiar({ mecanica: m, tiradas: [{ tipo: 'dano', formula: '' }] });
    else if (m === 'salvacion') cambiar({ mecanica: m, salvacion: b.salvacion ?? { car: 'des', cdConjuros: bonos.cd != null, cd: bonos.cd ?? 13 } });
    else cambiar({ mecanica: m });
  };
  const campo = (label: string, hijo: ReactNode, ancho = 1) => (
    <label className="hab-campo" style={{ gridColumn: `span ${ancho}` }}><span>{label}</span>{hijo}</label>
  );

  return (
    <>
      {campo('Nombre', <input ref={nombreRef} value={b.nombre} maxLength={80} placeholder={criatura ? 'Sin descubrir (Mordisco, Aliento de fuego…)' : 'Visión en la oscuridad, Bola de fuego…'} onChange={(e) => cambiar({ nombre: e.target.value })} />, 2)}
      {!objeto && <div className="hab-campo" style={{ gridColumn: 'span 2' }}>
        <span>Tipo</span>
        {tipo ?? <div className="hab-chips">
          {TIPOS_HABILIDAD.filter((t) => !sinConjuro || t.id !== 'conjuro').map((t) => (
            <button key={t.id} type="button" className={`chip ${b.tipo === t.id ? 'on' : ''}`} style={{ '--t': ESTILO_TIPO[t.id].c } as CSSProperties} aria-pressed={b.tipo === t.id} onClick={() => cambiar({ tipo: t.id })}>
              <Icono d={ESTILO_TIPO[t.id].d} size={12} />{t.texto}
            </button>
          ))}
        </div>}
      </div>}
      {!criatura && <div className="hab-campo hab-imagen">
        <span>Imagen del rasgo</span>
        <SelectorImagen etiqueta="Imagen del rasgo" url={b.iconoUrl} icono={b.icono} onPreparando={onPreparandoImagen}
          onImagen={(iconoUrl) => cambiar({ iconoUrl })} onQuitarIcono={() => cambiar({ icono: undefined })}
          onIcono={(icono, quitarVariante) => cambiar({ icono, ...(quitarVariante ? { iconoUrl: undefined } : {}) })} />
      </div>}
      {campo('Coste o uso', <><CampoLista opciones={COSTES} value={b.coste ?? ''} placeholder={criatura ? 'Recarga 5-6, 3/día, cuesta 2 acciones…' : 'Acción adicional, Nivel 3…'} onChange={(e) => cambiar({ coste: e.target.value })} /></>, 2)}
      {campo('Qué hace', (
        <textarea
          rows={criatura ? 3 : 5} value={b.descripcion ?? ''} maxLength={DESCRIPCION_MAX} placeholder={criatura ? 'Qué hace (vacío si no lo sabéis)' : 'El texto completo: alcance, duración, qué pasa al subir de nivel…'}
          onChange={(e) => cambiar({ descripcion: e.target.value })}
        />
      ), 2)}

      <div className="hab-campo" style={{ gridColumn: 'span 2' }}>
        <span>Al usarlo</span>
        <div className="hab-mecanica" role="radiogroup">
          {MECANICAS.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={mecanica === m.id} className={mecanica === m.id ? 'on' : ''} onClick={() => elegirMecanica(m.id)}>
              <b>{m.texto}</b><small>{m.ayuda}</small>
            </button>
          ))}
        </div>
      </div>

      {mecanica === 'salvacion' && (
        <div className="hab-bloque" style={{ gridColumn: 'span 2' }}>
          {campo('Salvación de', (
            <select value={b.salvacion?.car ?? 'des'} onChange={(e) => cambiar({ salvacion: { ...b.salvacion!, car: e.target.value as Caracteristica } })}>
              {CARACTERISTICAS_SALV.map((c) => <option key={c.id} value={c.id}>{c.texto}</option>)}
            </select>
          ))}
          <div className="hab-campo">
            <span>CD</span>
            <div className="hab-cd">
              <EntradaNumero min={1} max={40} disabled={!!b.salvacion?.cdConjuros} value={b.salvacion?.cdConjuros ? bonos.cd ?? '' : b.salvacion?.cd ?? ''} onChange={(e) => cambiar({ salvacion: { ...b.salvacion!, cd: e.target.value === '' ? undefined : Math.floor(Number(e.target.value)) } })} />
              {!criatura && (
                <label className="hab-check" title={bonos.cd == null ? `${quien} no lanza conjuros` : undefined}>
                  <input type="checkbox" checked={!!b.salvacion?.cdConjuros} disabled={bonos.cd == null} onChange={(e) => cambiar({ salvacion: { ...b.salvacion!, cdConjuros: e.target.checked || undefined } })} />
                  Mi CD de conjuros{bonos.cd != null ? ` (${bonos.cd})` : ''}
                </label>
              )}
            </div>
          </div>
          {campo('Si la supera', <input value={b.salvacion?.exito ?? ''} placeholder="Mitad de daño, no le afecta…" onChange={(e) => cambiar({ salvacion: { ...b.salvacion!, exito: e.target.value } })} />, 2)}
        </div>
      )}

      {mecanica !== 'texto' && (
        <div className="hab-bloque" style={{ gridColumn: 'span 2' }}>
          <span className="hab-sub">{mecanica === 'salvacion' ? 'Daño o efecto que se tira (opcional)' : 'Tiradas'}</span>
          {tiradas.map((t, i) => (
            <div key={i} className="hab-tirada-grupo">
            <div className="hab-tirada">
              <select aria-label="Tipo de tirada" value={t.tipo} onChange={(e) => fijarTirada(i, { tipo: e.target.value as TiradaHab['tipo'] })}>
                {TIPOS_TIRADA.map((x) => <option key={x.id} value={x.id}>{x.texto}</option>)}
              </select>
              <input
                aria-label="Dados" value={t.formula} placeholder={t.tipo === 'ataque' ? '1d20+5' : t.tipo === 'curacion' ? '2d4+2' : '8d6'}
                title="Dados de D&D o caseros con las caras que quieras: 1d15, 2d14…" aria-invalid={!!t.formula.trim() && !parsearFormula(t.formula, CASEROS)}
                onChange={(e) => fijarTirada(i, { formula: e.target.value })}
              />
              {t.tipo === 'ataque' && criatura ? <span /> : t.tipo === 'ataque' ? (
                <label className="hab-check" title={bonos.ataque == null ? `${quien} no lanza conjuros` : undefined}>
                  <input type="checkbox" checked={!!t.bonoConjuros} disabled={bonos.ataque == null} onChange={(e) => fijarTirada(i, { bonoConjuros: e.target.checked || undefined })} />
                  + ataque de conjuros{bonos.ataque != null ? ` (${bonos.ataque >= 0 ? '+' : ''}${bonos.ataque})` : ''}
                </label>
              ) : (
                <input aria-label="Tipo de daño o nota" value={t.etiqueta ?? ''} placeholder={t.tipo === 'dano' ? 'fuego, radiante…' : 'nota'} onChange={(e) => fijarTirada(i, { etiqueta: e.target.value })} />
              )}
              <button type="button" className="ibtn" aria-label="Quitar tirada" onClick={() => cambiar({ tiradas: tiradas.filter((_, j) => j !== i) })}><Icono d={UI.cruz} /></button>
            </div>
            {/* Lo de combate de cada tirada: el ataque, su rango de crítico y su ventaja; el daño, su crítico */}
            {t.tipo === 'ataque' && (
              <div className="hab-tirada-extra">
                <span>Crítico con</span><SelectorRango valor={t.critMin} onCambio={(critMin) => fijarTirada(i, { critMin })} />
                <span>Se tira</span><SelectorModoFijo valor={t.modo} etiqueta="Ataque" onCambio={(modo) => fijarTirada(i, { modo })} />
              </div>
            )}
            {t.tipo === 'dano' && tiradas.some((x) => x.tipo === 'ataque') && (
              <div className="hab-tirada-extra">
                <span>Crítico</span><SelectorCritico valor={t.critDano} base={t.formula} onCambio={(critDano) => fijarTirada(i, { critDano })} />
              </div>
            )}
            {t.tipo === 'otra' && /d20/i.test(t.formula) && (
              <div className="hab-tirada-extra">
                <span>Se tira</span><SelectorModoFijo valor={t.modo} onCambio={(modo) => fijarTirada(i, { modo })} />
              </div>
            )}
            </div>
          ))}
          <button type="button" className="hab-mini" onClick={() => cambiar({ tiradas: [...tiradas, { tipo: tiradas.some((t) => t.tipo === 'dano') || mecanica === 'salvacion' ? 'dano' : 'ataque', formula: '' }] })}>
            <Icono d={UI.mas} size={12} />Añadir tirada
          </button>
          {mecanica === 'tirada' && tiradas.some((t) => t.tipo === 'ataque') && tiradas.some((t) => t.tipo === 'dano') && (
            <p className="hab-nota">El mensaje del ataque tendrá un botón para tirar el daño (doblado si sale crítico).</p>
          )}
        </div>
      )}

      <div className="hab-bloque" style={{ gridColumn: 'span 2' }}>
        <span className="hab-sub">Efectos{tiradas.some((t) => t.tipo === 'ataque') ? ' de su ataque' : ' al usarlo'}</span>
        <EditorEfectos
          lista={b.efectosAtaque} cdConjuros={criatura ? undefined : bonos.cd} onCambio={(efectosAtaque) => cambiar({ efectosAtaque })}
          ayuda={tiradas.some((t) => t.tipo === 'ataque') ? 'Salen en el mensaje de cada ataque y se tiran cuando toca: al impactar, en un crítico…' : 'Salen en la tarjeta al enseñarlo con el ojo, con su botón.'}
        />
      </div>

      {/* P4: una línea discreta; abierta, la frase de cuándo responde y qué hace */}
      {!criatura && !objeto && <EditorRespuesta b={b} cambiar={cambiar} />}

      {!criatura && !objeto && (
        <div className="hab-bloque hab-mods" style={{ gridColumn: 'span 2' }}>
          <EditorModificadores lista={b.modificadores ?? []} onLista={(modificadores) => cambiar({ modificadores })} ayuda="Lo que cambia en la ficha mientras lo tenga: +1 CA, +2 FUE, +10 pies de velocidad, una resistencia… Sin ninguno, es solo texto." />
        </div>
      )}
      {!objeto && campo('Usos (opcional)', <EntradaNumero min={1} max={99} value={b.usosMax ?? ''} placeholder="Sin límite" onChange={(e) => cambiar({ usosMax: e.target.value === '' ? undefined : Math.floor(Number(e.target.value)) })} />)}
      {!objeto && campo('Vuelven con', (
        <select value={b.recarga ?? ''} disabled={b.usosMax == null} onChange={(e) => cambiar({ recarga: e.target.value || undefined })}>
          {RECARGAS.map((r) => <option key={r} value={r}>{r || 'No vuelven solos'}</option>)}
        </select>
      ))}
    </>
  );
}

export function EditorHabilidad({ p, h, onHecho, vecinos }: { p: Personaje; h?: HabilidadPj; onHecho: (id?: string) => void; vecinos?: { arriba?: string; abajo?: string } }) {
  const { guardarHabilidad, borrarHabilidad, colocarHabilidad, sinPermiso } = useCofre();
  const [b, setB] = useState<HabilidadPj>(() => (h ? { ...h, mecanica: mecanicaDe(h), tiradas: tiradasDe(h) } : { id: '', nombre: '', tipo: 'clase', mecanica: 'texto' }));
  const [error, setError] = useState<string | null>(null);
  const [preparandoImagen, setPreparandoImagen] = useState(false);
  const [borrar, setBorrar] = useState(false);
  const nombre = useRef<HTMLInputElement>(null);
  useEffect(() => { nombre.current?.focus(); }, []);
  const cambiar = (c: Partial<HabilidadPj>) => { setError(null); setB((x) => ({ ...x, ...c })); };

  const cerrar = useCerrarSinPerder(b, () => onHecho());

  // Lo que había al abrirlo, ya preparado como se guarda: lo que no se toque no se manda
  const [inicial] = useState(b);
  const preparar = (x: HabilidadPj): HabilidadPj => {
    const limpia: HabilidadPj = { ...x, tiradas: (x.mecanica ?? 'texto') === 'texto' ? undefined : x.tiradas ?? [] };
    delete limpia.conjuro;
    delete limpia.preparado;
    if (!limpia.modificadores?.length) delete limpia.modificadores;
    return limpia;
  };

  const guardar = () => {
    if (preparandoImagen) return;
    const limpia = preparar(b);
    const motivo = validarHabilidad(limpia);
    if (motivo) { setError(motivo); return; }
    // Uno nuevo lleva su id desde aquí para poder desplegarlo al crearlo
    const id = b.id || `h-${crypto.randomUUID().slice(0, 8)}`;
    // Uno que ya existe guarda solo lo tocado: si el Máster hizo un descanso mientras, los usos no vuelven atrás
    const campos = h?.id ? camposHabilidadCambiados(preparar(inicial), limpia) : undefined;
    if (campos && !campos.length) { onHecho(id); return; }
    const m = guardarHabilidad(p.id, { ...limpia, id }, campos);
    if (m) { setError(m); return; }
    onHecho(id);
  };

  const permiso = sinPermiso({ personajeId: p.id });
  if (permiso) return (
    <div>
      <p className="ed-error" role="status">{permiso}</p>
      <button type="button" className="hab-mini" onClick={() => onHecho()}>Volver</button>
    </div>
  );

  // Un conjuro tiene su propio creador: elegir ese tipo lo abre con lo ya escrito
  if (b.tipo === 'conjuro') {
    return <EditorConjuro p={p} h={b.id ? b : { ...b, conjuro: b.conjuro ?? { nivel: 1 } }} onHecho={onHecho} />;
  }

  return (
    <form className="hab-editor" onSubmit={(e) => { e.preventDefault(); guardar(); }} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(); } }}>
      <CamposHabilidad p={p} b={b} cambiar={cambiar} nombreRef={nombre} onPreparandoImagen={setPreparandoImagen} />
      {error && <p className="ed-error" role="alert" style={{ gridColumn: 'span 2' }}>{error}</p>}
      <div className="hab-acciones">
        {h && (borrar ? (
          <>
            <span>¿Borrar {h.nombre}?</span>
            <button type="button" className="hab-mini peligro" onClick={() => { borrarHabilidad(p.id, h.id); onHecho(); }}>Sí, borrar</button>
            <button type="button" className="hab-mini" onClick={() => setBorrar(false)}>No</button>
          </>
        ) : (
          <>
            <button type="button" className="hab-mini peligro" onClick={() => setBorrar(true)}><Icono d={UI.papelera} size={12} />Borrar</button>
            <button type="button" className="hab-mini" disabled={!vecinos?.arriba} title="Subir" onClick={() => colocarHabilidad(p.id, h.id, vecinos!.arriba!, 'antes')}>↑</button>
            <button type="button" className="hab-mini" disabled={!vecinos?.abajo} title="Bajar" onClick={() => colocarHabilidad(p.id, h.id, vecinos!.abajo!, 'despues')}>↓</button>
          </>
        ))}
        <span style={{ flex: 1 }} />
        <button type="button" className="hab-mini" onClick={() => onHecho()}>Cancelar</button>
        <button type="submit" disabled={preparandoImagen} className="hab-mini on">{h ? 'Guardar' : 'Añadir'}</button>
      </div>
    </form>
  );
}
