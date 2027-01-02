// Las reacciones de una criatura que devuelven el golpe a quien se lo da: con salvación (Price of Defiance, Magical Backlash,
// Hellish Rebuke), con uno de sus ataques (Unbridled Fury, Berserk Lashing) o, si la que sube la CA hace fallar el golpe, con un
// ataque que ya va pagado («On a miss, the pirate makes one Rapier attack», Riposte y Counterattack). Se lee del texto. Puro.

import { actorDe, instancia, plantillaDe } from './actor';
import { contraCa } from './objetivos';
import { accionResoluble, datosAccionCriatura, motivoNoPuede } from './ataqueCriatura';
import { criticoDe } from './dados';
import { ataqueTirado, resolucionDe } from './efectosAtaque';
import { comoReaccion } from './oportunidad';
import { piesActores } from './proteger';
import { disparoDeTexto, esCuerpo, sumaCaDe } from './reacciones';
import { norm } from './texto';
import type { Criatura, EntradaRegistro, Estado, HabilidadCriatura } from './tipos';

export interface Replica {
  /** La acción de su ficha que hace: la propia reacción o uno de sus ataques. */
  habilidad: HabilidadCriatura;
  /** Gasta la reacción con una acción que no es una reacción. */
  reaccion?: true;
  /** Ya la ha pagado la reacción que le ha subido la CA. */
  libre?: true;
  modo?: 'ventaja';
  /** «Against a random creature within 5 feet of it»: a cuántos pies. */
  alAzar?: number;
}

const ATACA = /\bmakes? (?:one|an?) ([\w'’ -]+?) attack\b([^.]*)/i;
const textoDe = (h: HabilidadCriatura) => `${h.detalle ?? ''} ${h.descripcion ?? ''}`.trim();

/** Con qué devuelve el golpe esa reacción; vacío si no lo devuelve. */
export function replicasDe(c: Criatura, h: HabilidadCriatura): Replica[] {
  if (h.tipo !== 'reaccion') return [];
  const t = textoDe(h), dice = t.replace(/^.*?Response:\s*/is, ''), libre = !!sumaCaDe(h);
  const disparo = disparoDeTexto(`${h.nombre} ${t}`);
  if (!libre && disparo !== 'te-danan' && disparo !== 'te-atacan') return [];
  const pagada = libre ? { libre: true as const } : { reaccion: true as const };
  const m = ATACA.exec(dice), usa = /\buses ([A-Z][\w' ]+?)\s*[.,]/.exec(dice)?.[1];
  const nombres = m ? m[1].split(/ or |, /).map(norm) : usa ? [norm(usa)] : [];
  if (nombres.length) {
    const pies = /\brandom creature within (\d+) feet/i.exec(m?.[2] ?? '')?.[1];
    const deEllas = c.habilidades.filter((x) => x.tipo === 'accion' && nombres.some((n) => { const suyo = norm(x.nombre ?? ''); return suyo.startsWith(n) && !/[a-z]/.test(suyo[n.length] ?? ''); }) && accionResoluble(datosAccionCriatura(c, x)));
    return deEllas.map((habilidad) => ({ habilidad, ...pagada, ...(/\bwith advantage\b/i.test(m?.[2] ?? '') ? { modo: 'ventaja' as const } : {}), ...(pies ? { alAzar: Number(pies) } : {}) }));
  }
  // La que pide una salvación a quien le ha hecho daño. Las que alcanzan a varios se apuntan en el mapa, desde su ficha
  const d = datosAccionCriatura(c, h);
  return disparo === 'te-danan' && !libre && d.salvacion && d.objetivos === 1 && !/\b(?:each|all other) creatures?\b/i.test(dice) ? [{ habilidad: h }] : [];
}

/** Lo que llega: de un golpe que ya le ha hecho daño, de uno que impacta o de uno que su reacción ha hecho fallar. */
function golpes(e: Estado, x: EntradaRegistro): Golpe[] {
  const lista = e.registro ?? [];
  if (x.tipo === 'aplicacion') return x.estado === 'hecha' && !x.cura && x.de ? x.objetivos.filter((o) => (o.hecho ?? 0) > 0).map((o) => ({ id: o.id, de: x.de!, que: 'te-danan' as const })) : [];
  if (x.tipo !== 'tirada' || !x.quien) return [];
  if (x.golpes) return x.golpes.filter((g) => g.n > 0).map((g) => ({ id: g.personajeId, de: x.quien!, que: 'te-danan' as const }));
  if (!x.objetivos?.length || !ataqueTirado(x)) return [];
  const r = resolucionDe(lista, x.id, criticoDe(x.tirada));
  return x.objetivos.flatMap((id): Golpe[] => {
    if (r?.impacta) return [{ id, de: x.quien!, que: 'te-atacan' }];
    const falla = r ? !r.impacta : contraCa(e, x.tirada, [id], x.cobertura, x.masCa)[0]?.impacta === false;
    return x.masCa?.[id] && falla ? [{ id, de: x.quien!, que: 'falla' }] : [];
  });
}

type Golpe = { id: string; de: string; que: 'te-danan' | 'te-atacan' | 'falla' };

export interface ReplicaPendiente { entradaId: string; instanciaId: string; reaccion: HabilidadCriatura; /** A quién; con varios, uno al azar. */ contra: string[]; replicas: Replica[] }

/** ¿Llega con esa acción? Sin mapa no se sabe, y se ofrece. */
function llega(e: Estado, c: Criatura, de: string, a: string, h: HabilidadCriatura): boolean {
  const d = datosAccionCriatura(c, h), pies = piesActores(e, de, a), max = Math.max(d.alcance?.cuerpo ?? 0, d.alcance?.largo ?? 0, d.alcance?.distancia ?? 0);
  return pies === undefined || !max || pies <= max;
}

/** Las réplicas que puede dar ahora cada criatura: al Máster le salen encima de la barra. */
export function replicasPendientes(e: Estado, ahora: number, vigencia: number): ReplicaPendiente[] {
  const lista = e.registro ?? [], r: ReplicaPendiente[] = [], vistas = new Set<string>();
  // Lo que ya ha hecho después de ese golpe
  const replico = (id: string, desde: number, hs: readonly string[]) => lista.some((y) => y.tipo === 'lanzamiento' && y.fecha >= desde && y.lanzamiento.criatura === id && hs.includes(y.lanzamiento.habilidadId));
  for (const x of lista) {
    if (ahora - x.fecha > vigencia) continue;
    for (const g of golpes(e, x)) {
      const i = instancia(e, g.id), c = i && plantillaDe(e, i);
      if (!i || !c || i.pvActual <= 0 || vistas.has(i.id) || g.de === i.id || !actorDe(e, g.de)) continue;
      for (const h of c.habilidades) {
        const todas = replicasDe(c, h);
        if (!todas.length) continue;
        const disparo = disparoDeTexto(`${h.nombre} ${textoDe(h)}`);
        if (todas[0].libre ? g.que !== 'falla' : g.que !== disparo) continue;
        if (g.que === 'te-atacan' && x.tipo === 'tirada' && /\bmelee attack\b/i.test(textoDe(h)) && !esCuerpo(x)) continue;
        if (!todas[0].libre && motivoNoPuede(e, i, comoReaccion(h))) continue;
        const pies = todas[0].alAzar;
        const contra = pies ? [...e.personajes, ...(e.instancias ?? [])].filter((y) => y.id !== i.id && y.pvActual > 0 && (piesActores(e, i.id, y.id) ?? Infinity) <= pies).map((y) => y.id) : [g.de];
        const replicas = contra.length ? todas.filter((y) => pies || llega(e, c, i.id, g.de, y.habilidad)) : [];
        if (!replicas.length || replico(i.id, x.fecha, replicas.map((y) => y.habilidad.id))) continue;
        vistas.add(i.id);
        r.push({ entradaId: x.id, instanciaId: i.id, reaccion: h, contra, replicas });
        break;
      }
    }
  }
  return r;
}
