// Lo que hace el Máster con la ficha de una criatura en la mesa: usar una acción (ataque, aliento, legendaria…),
// lanzar uno de sus conjuros, encender una pasiva manual o tocar sus espacios. El patrón de siempre: se prepara (los
// dados se tiran aquí), la mesa 3D enseña los dados y, cuando se paran, va la acción con todo ya tirado.

import { ataqueLanzado } from '../../store/ataquesPropios';
import { motivoNoPuede, prepararAtaqueCriatura, type EleccionAtaqueCriatura } from '../../domain/ataqueCriatura';
import { ESPERA_MS, quienesPueden } from '../../domain/ventanaRespuesta';
import { modoAutomatismo } from '../../domain/automatismos';
import { crearEntrada } from '../../domain/registro';
import { crearTirada, ESTILO_DM, QUIEN_DM } from '../../domain/dados';
import { tiradaDeValor } from '../../domain/ataques';
import { pruebasDelToken } from '../../domain/monstruo';
import { conSol, percepcionAlSol } from '../../domain/sol';
import type { HabilidadCriatura, Instancia } from '../../domain/tipos';
import type { EleccionLanzamiento } from '../../domain/lanzamiento';
import { prepararConjuroCriatura } from '../../domain/lanzadorCriatura';
import { esperarTirada } from '../../dados/espera';
import { useCofre } from '../../store/cofre';
import { actorDe, plantillaDe } from '../../domain/actor';
import { movimientoDeCriatura, saltoDeCriatura, teletransporteDe } from '../../domain/teletransporte';
import { teletransportar } from '../../store/teletransporte';

export type Resultado = { ok: true; texto: string; tras: Promise<void> } | { ok: false; motivo: string };

export function useAccionesCriatura() {
  const { estado, usarLegendaria, hacerMesa, lanzarDados, tirarYAnotar, escribir, rol } = useCofre();
  const esDm = rol?.tipo === 'dm';

  /** Se teletransporta: su casilla se elige en el mapa, como la de un personaje. */
  const saltar = (actorId: string, nombre: string, pies?: number | null) => { if (pies) teletransportar({ actorId, nombre, pies }); };
  /** Se mueve con lo que acaba de usar («the dragon can then fly up to half its flying speed»). */
  const moverDespues = (actorId: string, h?: HabilidadCriatura | null) => {
    const m = h && movimientoDeCriatura(h, actorDe(estado, actorId)?.velocidad ?? {});
    if (m && m.cuando === 'despues') teletransportar({ actorId, nombre: [h.nombre, m.aviso].filter(Boolean).join(' · '), pies: m.pies, andando: true });
  };

  /** Usa una acción de su ficha contra esos objetivos. */
  const usar = (el: EleccionAtaqueCriatura): Resultado => {
    if (!esDm) return { ok: false, motivo: 'Las criaturas las lleva el Máster' };
    const r = prepararAtaqueCriatura(estado, el);
    if (!r.ok) return r;
    const { plan } = r, i = estado.instancias?.find((x) => x.id === el.instanciaId), h = i && plantillaDe(estado, i)?.habilidades.find((x) => x.id === el.habilidadId);
    const entrada = crearEntrada({
      autor: 'DM', quien: QUIEN_DM, tipo: 'lanzamiento', lanzamiento: plan.tarjeta,
    } as Parameters<typeof crearEntrada>[0]);
    // Si algún objetivo puede cambiar el golpe con una reacción, espera su respuesta (ventanaRespuesta.ts, P1); si no,
    // se aplica en cuanto paran los dados, como siempre
    // En modo «Siempre» (Reacciones: «Preguntando»), todo golpe con objetivos espera a que el Máster lo aplique
    const quienes = quienesPueden(estado, plan.detalle);
    const alMaster = plan.detalle.length > 0 && modoAutomatismo(estado, 'reacciones') === 'confirmar';
    const aplicar = () => {
      hacerMesa({ tipo: 'ataque-criatura', plan, entrada, ...(quienes.length || alMaster ? { espera: { hasta: Date.now() + ESPERA_MS, quienes, ...(alMaster ? { alMaster } : {}) } } : {}) });
    };
    plan.dados.forEach(lanzarDados);
    const tras = plan.dados.length ? Promise.all(plan.dados.map((t) => esperarTirada(t.id))).then(aplicar) : Promise.resolve(aplicar());
    return { ok: true, texto: plan.texto, tras: tras.then(() => { saltar(el.instanciaId, plan.nombre, h && saltoDeCriatura(h)); moverDespues(el.instanciaId, h); }) };
  };

  /** Lanza uno de sus conjuros (el lanzamiento de siempre, gastando los espacios de esta criatura). `conAccion`: con esa legendaria. */
  const lanzar = (el: EleccionLanzamiento, conAccion?: string): Resultado => {
    if (!esDm) return { ok: false, motivo: 'Las criaturas las lleva el Máster' };
    const r = prepararConjuroCriatura(estado, el, undefined, conAccion);
    if (!r.ok) return r;
    const { plan } = r;
    const entrada = plan.tarjeta ? crearEntrada({
      autor: 'DM', quien: QUIEN_DM, tipo: 'lanzamiento', lanzamiento: { ...plan.tarjeta, criatura: el.lanzadorId },
    } as Parameters<typeof crearEntrada>[0]) : undefined;
    const aplicar = () => { hacerMesa({ tipo: 'conjuro-criatura', plan, ...(entrada ? { entrada } : {}) }); };
    plan.dados.forEach(lanzarDados);
    const hecho = plan.dados.length ? Promise.all(plan.dados.map((t) => esperarTirada(t.id))).then(aplicar) : Promise.resolve(aplicar());
    // Los ataques de conjuro salen después, como los de un personaje: cada uno con su botón de daño en el registro
    const tras = hecho.then(async () => {
      for (const a of plan.ataques) {
        const tirado = await tirarYAnotar(a.tirada, { rasgo: plan.nombre, ...(plan.iconoUrl ? { icono: plan.iconoUrl } : {}), ...(a.siguiente ? { siguiente: a.siguiente } : {}), ...(a.efectos ? { efectos: a.efectos } : {}), ...(a.objetivos ? { objetivos: a.objetivos } : {}), ...(a.alImpactar ? { alImpactar: a.alImpactar } : {}), ...(a.cobertura ? { cobertura: a.cobertura } : {}), ...(a.nota ? { nota: a.nota } : {}), ...(a.criticoSiImpacta ? { criticoSiImpacta: a.criticoSiImpacta } : {}), ...(a.ayuda ? { ayuda: a.ayuda } : {}), ...(a.alcance ? { alcance: a.alcance } : {}) });
        if (tirado?.tipo === 'tirada') ataqueLanzado(tirado.id, !!tirado.objetivos?.length);
      }
      if (plan.tarjetaTras) escribir({ tipo: 'lanzamiento', lanzamiento: { ...plan.tarjetaTras, criatura: el.lanzadorId } });
      const t = teletransporteDe(el.hechizo.nombre, el.hechizo.descripcion);
      if (t && !t.objetivo) saltar(el.lanzadorId, plan.nombre, t.pies);
      const i = conAccion && estado.instancias?.find((x) => x.id === el.lanzadorId);
      if (i) moverDespues(i.id, plantillaDe(estado, i)?.habilidades.find((x) => x.id === conAccion));
    });
    return { ok: true, texto: plan.texto, tras };
  };

  /** «Detect: the dragon makes a Wisdom (Perception) check»: la tira y gasta lo que cuesta esa legendaria. */
  const percepcion = (i: Instancia, h: HabilidadCriatura): Resultado => {
    if (!esDm) return { ok: false, motivo: 'Las criaturas las lleva el Máster' };
    const motivo = motivoNoPuede(estado, i, h);
    if (motivo) return { ok: false, motivo };
    const p = pruebasDelToken(estado, i, 'habilidad').find((x) => x.id === 'percepcion')!;
    const error = usarLegendaria(i.id, 1);
    if (error) return { ok: false, motivo: error };
    const t = crearTirada({
      quien: i.id, nombre: i.nombre, estilo: ESTILO_DM, ...tiradaDeValor(conSol(p.valor, percepcionAlSol(estado, i.id)), `${h.nombre} · Prueba de ${p.nombre}`),
      sinCritico: true, ...(i.oculta ? { privada: true } : {}),
    });
    return { ok: true, texto: `${i.nombre}: ${h.nombre}`, tras: tirarYAnotar(t).then(() => undefined) };
  };

  const pasiva = (instanciaId: string, habilidadId: string, encendida: boolean) => hacerMesa({ tipo: 'pasiva-criatura', instanciaId, habilidadId, encendida });
  const espacios = (instanciaId: string, nivel: number, gastados: number) => hacerMesa({ tipo: 'espacios-criatura', instanciaId, nivel, gastados });
  const reponer = (instanciaId: string) => hacerMesa({ tipo: 'reponer-criatura', instanciaId });

  return { usar, lanzar, percepcion, pasiva, espacios, reponer, esDm };
}
