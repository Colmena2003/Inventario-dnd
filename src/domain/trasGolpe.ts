// Lo que pasa solo después de un golpe, por los efectos que lleva cada uno (los dejan los conjuros: efectosConjuro.ts):
//   · quien ataca gasta su «en su siguiente ataque» (Burla cruel) y, contra quien va, el «siguiente ataque contra él»
//     (Saeta guía);
//   · un ataque que impacta deja lo suyo en el objetivo (Rayo de escarcha: −10 pies) sin que nadie lo apunte.
// Lo de quien recibe daño (despertar, repetir la salvación) está en uso.ts, trasDano. Puro y repetible.

import { actorDe } from './actor';
import { criticoDe } from './dados';
import { resolucionDe } from './efectosAtaque';
import { anotar } from './registro';
import { primerNombre } from './reglas';
import { aplicarConsecuencia, type Consecuencia } from './salvacionesPendientes';
import type { Caracteristica, EntradaRegistro, Estado, ResultadoObjetivo } from './tipos';
import { acabarAl, quitarEfectosSi } from './uso';

/** Tras tirar un ataque: se gasta lo que era para este (el de quien ataca y lo que llevaban encima sus objetivos). */
export function trasAtacar(e: Estado, atacanteId: string | undefined, objetivos: readonly string[] = []): Estado {
  const r = acabarAl(e, atacanteId, 'atacar');
  return objetivos.length ? quitarEfectosSi(r, (p, ef) => !!ef.contra?.unaVez && objetivos.includes(p.id)) : r;
}

/** Lo que deja un ataque en su objetivo si impacta: ya, o si falla antes una salvación. */
export interface AlImpactar {
  nombre: string;
  iconoUrl?: string;
  consecuencia?: Consecuencia;
  salva?: { car: Caracteristica; cd: number; falla: Consecuencia };
}

/** Un efecto que aún no es de nadie, con el id de quien lo recibe (dos objetivos de un mismo lanzamiento no lo comparten). */
export const consecuenciaPara = (c: Consecuencia, id: string): Consecuencia =>
  (c.efectos?.length ? { ...c, efectos: c.efectos.map((ef) => ({ ...ef, id: `${ef.id}-${id}` })) } : c);

/**
 * Si el ataque `ataqueId` del registro ya se sabe que ha dado, le pone a su objetivo lo que deja (o le pide la salvación) y
 * lo cuenta en una tarjeta. Una vez por ataque: la tarjeta lleva un id que sale del suyo.
 */
export function aplicarAlImpactar(e: Estado, ataqueId: string | undefined, fecha: number): Estado {
  const lista = e.registro ?? [];
  const x = lista.find((y) => y.id === ataqueId);
  if (!x || x.tipo !== 'tirada' || !x.alImpactar?.length || x.objetivos?.length !== 1) return e;
  const id = x.objetivos[0], entradaId = `${x.id}-impacto`;
  const a = actorDe(e, id);
  if (!a || lista.some((y) => y.id === entradaId)) return e;
  if (!resolucionDe(lista, x.id, criticoDe(x.tirada))?.impacta) return e;
  let r = e;
  const cambios: string[] = [];
  let pendiente: ResultadoObjetivo['pendiente'];
  for (const y of x.alImpactar) {
    if (y.consecuencia) {
      r = aplicarConsecuencia(r, id, consecuenciaPara(y.consecuencia, id));
      cambios.push(...(y.consecuencia.cambios ?? []));
    }
    if (y.salva) pendiente = { tipo: 'salvacion', car: y.salva.car, cd: y.salva.cd, falla: consecuenciaPara(y.salva.falla, id) };
  }
  const y = x.alImpactar[0];
  const entrada: EntradaRegistro = {
    id: entradaId, fecha, autor: x.autor, ...(x.quien ? { quien: x.quien } : {}), tipo: 'lanzamiento',
    lanzamiento: {
      habilidadId: x.id, nombre: y.nombre, ...(y.iconoUrl ? { iconoUrl: y.iconoUrl } : {}), tipo: 'control', nivel: 0, nivelEspacio: 0, repeticion: true, tiradas: [],
      objetivos: [{ personajeId: id, nombre: a.tipo === 'personaje' ? primerNombre(a.nombre) : a.nombre, cambios, ...(pendiente ? { pendiente } : {}) }],
      ...(pendiente ? { salvacion: { car: pendiente.tipo === 'salvacion' ? pendiente.car : 'con', ...(pendiente.tipo === 'salvacion' ? { cd: pendiente.cd } : {}) } } : {}),
    },
  };
  return anotar(r, entrada);
}
