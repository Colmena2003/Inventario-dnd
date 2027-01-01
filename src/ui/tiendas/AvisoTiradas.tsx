// Las tiradas de las tiendas, en directo (domain/tiradasTienda.ts):
//   · ResolverTiradasTienda: la app del Máster las resuelve en cuanto llegan (es la única que sabe la CD). Va junto a
//     SincronizarTrueques, en la ventana principal del Máster; sin el Máster conectado, las tiradas esperan.
//   · AvisoTiradas: un aviso corto cuando se resuelve una tirada: al Máster, quién sacó cuánto y qué pasó; al jugador, su
//     resultado si no lo está viendo ya en la ventana (TiradasTienda.tsx).
import { useEffect, useRef } from 'react';
import { primerNombre } from '../../domain/reglas';
import { dadoQueCuenta, filaSecreta, hayTiradasPorResolver, textoDescuento } from '../../domain/tiradasTienda';
import type { Estado } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useVentanaPrincipal } from '../../store/ventanas';
import { useAvisar } from '../avisos';
import { ventanasAbiertas } from './TiradasTienda';

/** La app del Máster: resuelve las tiradas que esperan. No pinta nada. */
export function ResolverTiradasTienda(): JSX.Element | null {
  const { estado, rol, hacerTiendas } = useCofre();
  const esDm = rol?.tipo === 'dm';
  // Con dos ventanas abiertas, solo una
  const principal = useVentanaPrincipal();
  const visto = useRef<Estado | null>(null);
  useEffect(() => {
    if (!esDm || !principal || visto.current === estado) return;
    visto.current = estado;
    if (hayTiradasPorResolver(estado)) hacerTiendas({ tipo: 'resolver-tiradas-tienda' });
  }, [esDm, principal, estado, hacerTiendas]);
  return null;
}

/** Avisos de las tiradas que se resuelven mientras se juega. No pinta nada. */
export function AvisoTiradas(): JSX.Element | null {
  const { estado, rol } = useCofre();
  const avisar = useAvisar();
  const esDm = rol?.tipo === 'dm';
  const pjId = rol?.tipo === 'jugador' ? rol.personajeId : undefined;
  const tiradas = (estado.tratos ?? []).filter((x) => x.tiradaTienda && (esDm || x.personajeId === pjId));
  const vistos = useRef<Map<string, string> | null>(null);
  if (!vistos.current) vistos.current = new Map(tiradas.map((x) => [x.id, x.estado]));
  useEffect(() => {
    for (const x of tiradas) {
      const antes = vistos.current!.get(x.id);
      vistos.current!.set(x.id, x.estado);
      // Solo lo que pasa de esperar a resuelto mientras se juega
      if (antes !== 'propuesto' || x.estado === 'propuesto') continue;
      const th = x.tiradaTienda!;
      const r = th.resultado;
      if (!r || (!esDm && ventanasAbiertas.has(x.id))) continue;
      const pj = primerNombre(estado.personajes.find((p) => p.id === x.personajeId)?.nombre ?? 'Alguien');
      const saca = th.criterio === 'pct' ? `${dadoQueCuenta(th)} en el d100` : `${th.total}`;
      const efecto = textoDescuento(r.descuento);
      if (r.rechazo) avisar(esDm ? `La tirada de ${pj} («${th.nombre}») no cuenta: ${r.rechazo}` : `Tu tirada «${th.nombre}» no cuenta: ${r.rechazo}`, true);
      else if (esDm) {
        // La CD o el % los guarda solo la fila secreta (el trato del jugador no los lleva)
        const cd = filaSecreta(estado.tiendas ?? [], x.tiendaId)?.hechas?.find((h) => h.tratoId === x.id)?.resultado.objetivo ?? r.objetivo;
        const contra = cd == null ? '' : ` contra ${th.criterio === 'pct' ? `${cd} %` : `CD ${cd}`}`;
        avisar(`${pj} · ${th.nombre}: ${saca}${contra} · ${r.exito ? 'éxito' : 'fallo'}${efecto ? ` · ${efecto}` : ''}`);
      } else avisar(`«${th.nombre}»: ${r.exito ? 'lo consigues' : 'no lo consigues'}${efecto ? ` · ${efecto}` : ''}${r.texto ? `. ${r.texto}` : ''}`);
    }
  });
  return null;
}
