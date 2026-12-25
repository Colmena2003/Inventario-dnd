import { useEffect, useRef } from 'react';
import { actorDe, instancia, tipoDano } from '../../domain/actor';
import { QUIEN_DM } from '../../domain/dados';
import { aguantesPorTirar } from '../../domain/aguante';
import { prepararAtaqueCriatura } from '../../domain/ataqueCriatura';
import { aurasDelCambio, estallidosAlMorir } from '../../domain/rafagas';
import { descubiertos } from '../../domain/esconderse';
import { presasTrasMover } from '../../domain/forcejeo';
import { tareasInvocacion } from '../../domain/invocaciones';
import { nombreCorto } from '../../domain/pruebasActor';
import { crearEntrada } from '../../domain/registro';
import type { Encuentro } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useVentanaPrincipalMesa } from '../../store/ventanas';
import { useAvisar } from '../avisos';
import { DANO } from '../glifos';

/**
 * Lo que la ventana del Máster pone al día sola, porque es la única que puede tocar a todos y que lo sabe todo:
 * - los agarres: quien agarra arrastra a su presa, y si no puede seguir o se separan, queda suelta (presasTrasMover);
 * - la salvación de los zombis que caen (aguante.ts);
 * - lo que estalla al morir y las auras que tocan al cambiar el turno (rafagas.ts);
 * - a quien se ha escondido y un enemigo ve (esconderse.ts, `descubiertos`).
 */
export function useVigiaMesa(conMesa: boolean) {
  const { estado, hacerMesa, condicionesActor } = useCofre();
  // Con la Mesa abierta en dos pestañas del Máster, solo una vigila: si no, cada agarre y cada «deja de estar a
  // escondidas» salían dos veces
  const principal = useVentanaPrincipalMesa();
  const activo = conMesa && principal;
  const avisar = useAvisar();
  const antes = useRef(estado.fichas);
  const turno = useRef<Pick<Encuentro, 'activo' | 'turno' | 'turnoDesde'> | null>(null);
  // Las criaturas de un conjuro salen, se van y se mueven desde aquí (invocaciones.ts)
  useEffect(() => {
    if (!activo) return;
    const movs: { fichaId: string; x: number; y: number }[] = [];
    for (const t of tareasInvocacion(estado)) {
      if (t.que === 'traer') hacerMesa({ tipo: 'traer-invocadas', personajeId: t.personajeId, efectoId: t.efectoId });
      else if (t.que === 'quitar') hacerMesa({ tipo: 'quitar-invocadas', ids: t.ids });
      else if (t.que === 'descansar') hacerMesa({ tipo: 'descansar-invocadas', personajeId: t.personajeId, efectoId: t.efectoId });
      else movs.push({ fichaId: t.fichaId, x: t.x, y: t.y });
    }
    if (movs.length) hacerMesa({ tipo: 'mover-fichas', movs });
    // Los zombis que han caído y pueden quedarse a 1 PV
    for (const x of aguantesPorTirar(estado)) {
      const entrada = crearEntrada({ autor: nombreCorto(estado, x.actorId), quien: QUIEN_DM, tipo: 'tirada', tirada: x.tirada, ...(x.oculta ? { para: QUIEN_DM } : {}) });
      hacerMesa({ tipo: 'aguantar-golpe', actorId: x.actorId, supera: x.supera, entrada });
    }
  }, [estado, activo, hacerMesa]);
  useEffect(() => {
    const { activo: enCombate = false, turno: quien = null, turnoDesde } = estado.encuentro ?? {};
    const previo = turno.current;
    turno.current = { activo: enCombate, turno: quien, ...(turnoDesde !== undefined ? { turnoDesde } : {}) };
    if (!activo) return;
    // Al abrir la Mesa a mitad de un turno no sale nada: solo cuenta el cambio que se ve
    const salen = [...estallidosAlMorir(estado), ...(previo && previo.turnoDesde !== turnoDesde ? aurasDelCambio(estado, previo) : [])];
    for (const x of salen) {
      const r = prepararAtaqueCriatura(estado, { instanciaId: x.instanciaId, habilidadId: x.habilidadId, objetivos: x.objetivos, rafaga: true });
      if (!r.ok) continue;
      const tipo = r.plan.tarjeta.tiradas.map((t) => tipoDano(t.etiqueta ?? '')).find(Boolean);
      if (x.estallido && !r.plan.privada) r.plan.tarjeta.estallido = { ...x.estallido, color: DANO[tipo ?? '']?.color ?? '#e9a64a' };
      const entrada = crearEntrada({ autor: 'DM', quien: QUIEN_DM, tipo: 'lanzamiento', lanzamiento: r.plan.tarjeta });
      hacerMesa({ tipo: 'ataque-criatura', plan: r.plan, entrada: x.id ? { ...entrada, id: x.id } : entrada });
    }
  }, [estado, activo, hacerMesa]);
  useEffect(() => {
    const previas = antes.current;
    antes.current = estado.fichas;
    if (!activo) return;
    const { movs, sueltas } = presasTrasMover(previas ?? [], estado);
    if (movs.length) hacerMesa({ tipo: 'mover-fichas', movs, arrastradas: true });
    for (const s of sueltas) if (!condicionesActor(s.id, { quitar: [s.condicion] })) avisar(`${actorDe(estado, s.id)?.nombre} queda suelto: ${s.motivo}`);
    for (const { id, por } of descubiertos(estado)) {
      // Una criatura que los jugadores no ven no se delata por haber visto a nadie
      const quien = instancia(estado, por)?.oculta ? 'Alguien' : nombreCorto(estado, por);
      const entrada = crearEntrada({ autor: quien, quien: QUIEN_DM, tipo: 'mensaje', emote: true, texto: `ve a ${nombreCorto(estado, id)}, que deja de estar a escondidas`, ...(instancia(estado, id)?.oculta ? { para: QUIEN_DM } : {}) });
      hacerMesa({ tipo: 'accion-comun', actorId: id, comun: 'dejarse-ver', entrada });
    }
  }, [estado, activo, hacerMesa, condicionesActor, avisar]);
}
