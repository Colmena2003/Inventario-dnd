// Lo que hace el Máster con la ficha de una criatura en la mesa: usar una acción (ataque, aliento, legendaria…),
// lanzar uno de sus conjuros, encender una pasiva manual o tocar sus espacios. El patrón de siempre: se prepara (los
// dados se tiran aquí), la mesa 3D enseña los dados y, cuando se paran, va la acción con todo ya tirado.

import { ataqueLanzado } from '../../store/ataquesPropios';
import { prepararAtaqueCriatura, type EleccionAtaqueCriatura } from '../../domain/ataqueCriatura';
import { ESPERA_MS, quienesPueden } from '../../domain/ventanaRespuesta';
import { modoAutomatismo } from '../../domain/automatismos';
import { crearEntrada } from '../../domain/registro';
import { QUIEN_DM } from '../../domain/dados';
import type { EleccionLanzamiento } from '../../domain/lanzamiento';
import { prepararConjuroCriatura } from '../../domain/lanzadorCriatura';
import { esperarTirada } from '../../dados/espera';
import { useCofre } from '../../store/cofre';

export type Resultado = { ok: true; texto: string; tras: Promise<void> } | { ok: false; motivo: string };

export function useAccionesCriatura() {
  const { estado, hacerMesa, lanzarDados, tirarYAnotar, escribir, rol } = useCofre();
  const esDm = rol?.tipo === 'dm';

  /** Usa una acción de su ficha contra esos objetivos. */
  const usar = (el: EleccionAtaqueCriatura): Resultado => {
    if (!esDm) return { ok: false, motivo: 'Las criaturas las lleva el Máster' };
    const r = prepararAtaqueCriatura(estado, el);
    if (!r.ok) return r;
    const { plan } = r;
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
    return { ok: true, texto: plan.texto, tras };
  };

  /** Lanza uno de sus conjuros (el lanzamiento de siempre, gastando los espacios de esta criatura). */
  const lanzar = (el: EleccionLanzamiento): Resultado => {
    if (!esDm) return { ok: false, motivo: 'Las criaturas las lleva el Máster' };
    const r = prepararConjuroCriatura(estado, el);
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
    });
    return { ok: true, texto: plan.texto, tras };
  };

  const pasiva = (instanciaId: string, habilidadId: string, encendida: boolean) => hacerMesa({ tipo: 'pasiva-criatura', instanciaId, habilidadId, encendida });
  const espacios = (instanciaId: string, nivel: number, gastados: number) => hacerMesa({ tipo: 'espacios-criatura', instanciaId, nivel, gastados });
  const reponer = (instanciaId: string) => hacerMesa({ tipo: 'reponer-criatura', instanciaId });

  return { usar, lanzar, pasiva, espacios, reponer, esDm };
}
