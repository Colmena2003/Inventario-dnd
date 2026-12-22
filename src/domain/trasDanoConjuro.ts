// Lo que pasa cuando un daño ya ha entrado: lo que roba vida cura a quien lo lanza (Toque vampírico, Enervación), Dañar
// baja los PV máximos y no mata, y el Vínculo protector le hace a quien lo lanzó el mismo daño que a su protegido. Se
// llama tras aplicar un daño, con el estado de antes: cuenta lo que de verdad ha perdido cada uno.

import { actorDe, curarActor, danarAjustado, fijarPvActor } from './actor';
import { nombreCorto as nombre } from './pruebasActor';
import { anotar } from './registro';
import type { EntradaRegistro, Estado } from './tipos';
import { aplicarEfecto } from './uso';

/** Quien lo lanza recupera la mitad del daño que hace. */
const ROBAN = new Set(['Vampiric Touch', 'Enervation']);

/** El conjuro del que sale un daño y quién lo lanzó: se mira de qué entrada del registro cuelga. */
function origenDe(e: Estado, entradaId: string | undefined, vueltas = 0): { nombre: string; quien?: string } | null {
  const x = entradaId && vueltas < 6 ? (e.registro ?? []).find((r) => r.id === entradaId) : undefined;
  if (!x) return null;
  if (x.tipo === 'lanzamiento') return { nombre: x.lanzamiento.nombre?.split(': ')[0] ?? '', ...(x.quien ? { quien: x.quien } : {}) };
  if (x.tipo !== 'tirada') return null;
  return origenDe(e, x.respondeA, vueltas + 1) ?? { nombre: (x.tirada.motivo ?? '').split(/: | · /)[0], quien: x.tirada.quien };
}

const vida = (e: Estado, id: string) => { const a = actorDe(e, id); return a ? a.pvActual + a.pvTemporales : 0; };

/** `entradaId`: la entrada de la que sale el daño; `clave`, la que lo aplica (para que lo anotado tenga siempre el mismo id). */
export function trasDanoConjuro(antes: Estado, e: Estado, o: { entradaId?: string; clave: string; fecha: number; ids: readonly string[]; /** Los que han superado la salvación. */ superan?: ReadonlySet<string> }): Estado {
  if (antes === e) return e;
  let r = e;
  const perdido = (id: string) => Math.max(0, vida(antes, id) - vida(e, id));
  const decir = (id: string, k: string, texto: string) => { r = anotar(r, { id: `${o.clave}-${k}`, fecha: o.fecha, autor: nombre(r, id), quien: id, tipo: 'accion', texto, icono: 'efecto' } as EntradaRegistro); };
  const de = origenDe(e, o.entradaId);

  if (de?.quien && ROBAN.has(de.nombre)) {
    const n = Math.floor(o.ids.reduce((s, id) => s + perdido(id), 0) / 2);
    const a = actorDe(r, de.quien);
    if (n > 0 && a && a.pvActual > 0) {
      r = curarActor(r, de.quien, n);
      const cura = actorDe(r, de.quien)!.pvActual - a.pvActual;
      if (cura > 0) decir(de.quien, 'roba', `Recupera ${cura} PV (${de.nombre})`);
    }
  }
  if (de?.nombre === 'Harm') {
    for (const id of o.ids) {
      const n = perdido(id), a0 = actorDe(antes, id);
      if (!n || !a0) continue;
      // [5e] «The damage can't reduce the target's hit points below 1»
      if (a0.pvActual > 0 && actorDe(r, id)!.pvActual <= 0) r = fijarPvActor(r, id, 1, 0);
      if (o.superan?.has(id)) continue;
      r = aplicarEfecto(r, [id], {
        id: `${o.clave}-harm-${id}`, nombre: 'Harm', modificadores: [{ objetivo: 'pvMax', valor: -Math.min(n, a0.pvMax - 1) }], duracion: { tipo: 'tiempo', segundos: 3600 }, ...(de.quien ? { lanzadorId: de.quien, origen: nombre(r, de.quien) } : {}),
      });
    }
  }
  for (const id of o.ids) {
    const n = perdido(id);
    const ef = n ? actorDe(antes, id)?.efectos.find((x) => x.nombre === 'Warding Bond' && x.lanzadorId && x.lanzadorId !== id) : undefined;
    if (!ef || o.ids.includes(ef.lanzadorId!) || !(actorDe(r, ef.lanzadorId!)?.pvActual)) continue;
    r = danarAjustado(r, ef.lanzadorId!, n);
    decir(ef.lanzadorId!, `vinculo-${id}`, `Recibe ${n} de daño por su vínculo con ${nombre(r, id)}`);
  }
  return r;
}
