// Desviar un golpe a otra criatura: Instinctive Charm (Encantamiento), en las dos ediciones.
//   · 2014 (30 pies): se decide antes de saber si acierta; si quien ataca falla su salvación de SAB, tiene que ir a por la criatura más
//     cercana a él. Si la supera, no se puede volver a usar contra él hasta un descanso largo. No vale con quien no puede quedar hechizado.
//   · 2024 (30 pies): cuando ya te ha dado; si falla la salvación, el ataque falla y va con la misma tirada contra quien elijas de los que
//     tenga a su alcance. Una vez por descanso largo, y vuelve al lanzar un encantamiento con un espacio (conjuros.ts).
// Lo prepara quien lleva a la criatura, al tirar su ataque: su salvación y cómo le iría a cada uno. Así al navegador del jugador no le
// hace falta saber ni sus bonos ni la CA de nadie. Quien responde solo elige (proteger.ts y ventanaRespuesta.ts).

import { actorDe, ajustarDano, tipoDano } from './actor';
import { apuntarArma, bonoCobertura, caCuerpoACuerpo } from './apuntar';
import { estadoMuerte } from './automatizacion';
import { agotadoRecurso } from './economia';
import { edicionPj, type Edicion } from './ediciones';
import { escenaDe } from './escenas';
import { fichaALaVista, fichasVivas } from './fichas';
import { ENCANTO, gastoDeRasgo, piesActores } from './proteger';
import { nuncaReacciona } from './preferencias';
import { recetaDe } from './rasgosAuto';
import { tirarSalvacion } from './salvaciones';
import { norm } from './texto';
import type { EfectoTemporal, Estado } from './tipos';
import type { Desvio, DetalleGolpe } from './ventanaRespuesta';

const RESISTE = 'Resiste tu Instinctive Charm';

/** [2014] «On a successful save, you can't use this feature on the attacker again until you finish a long rest». */
export const efectoResiste = (atacanteId: string, nombre: string): EfectoTemporal => ({
  id: `resiste-${atacanteId}`, nombre: RESISTE, lanzadorId: atacanteId, duracion: { tipo: 'descanso', descanso: 'largo' },
  modificadores: [{ objetivo: 'nota', texto: `No puedes volver a usarlo contra ${nombre}` }],
});

/** ¿Puede ese personaje desviar un ataque de esa criatura? Su CD y su edición. */
export function desvioDe(e: Estado, personajeId: string, atacanteId: string): { cd: number; ed: Edicion } | null {
  const p = e.personajes.find((x) => x.id === personajeId);
  const h = p?.habilidades?.find((x) => !x.conjuro && ENCANTO.test(norm(x.nombre)));
  if (!p || !h || p.pvActual <= 0 || agotadoRecurso(e, p.id, 'reaccion') || nuncaReacciona(e, p.id, 'instintivo')) return null;
  const ed = edicionPj(e, p), malo = actorDe(e, atacanteId);
  if (!malo || (piesActores(e, p.id, atacanteId) ?? 0) > 30) return null;
  if (ed === '2014' ? malo.inmuneCondiciones?.includes('hechizado') || p.efectos?.some((x) => x.nombre === RESISTE && x.lanzadorId === atacanteId) : !gastoDeRasgo(e, p, h)) return null;
  const cd = recetaDe(e, p, h)?.opciones?.find((o) => o.salvacion?.cd)?.salvacion?.cd;
  return cd ? { cd, ed } : null;
}

export interface DatosDesvio {
  cd: number;
  ed: Edicion;
  alcance?: { cuerpo?: number; distancia?: number; largo?: number };
  cac: boolean;
  magico: boolean;
  plateada: boolean;
  /** El daño del golpe antes de las defensas: el tirado y el que sería sin crítico. */
  bruto: { tipo?: string; base: number; normal: number }[];
  /** Hace algo más al impactar. */
  mas?: boolean;
}

/** Tira la salvación de quien ataca y deja calculado el golpe contra cada criatura a la que puede ir. null si no hay a quién (2014). */
export function prepararDesvio(e: Estado, d: DetalleGolpe, x: DatosDesvio, generar?: (caras: number) => number): Desvio | null {
  const a = d.atacanteId!;
  const escenaId = escenaDe(e, d.actorId)?.id;
  const enMapa = piesActores(e, d.actorId, a) !== undefined;
  const alc = { ...(x.alcance?.cuerpo !== undefined ? { cuerpo: x.alcance.cuerpo } : {}), ...(x.alcance?.distancia !== undefined ? { normal: x.alcance.distancia } : {}), ...(x.alcance?.largo !== undefined ? { largo: x.alcance.largo } : {}) };
  const cerca = !enMapa ? null : [...new Set(fichasVivas(e, escenaId).filter((f) => fichaALaVista(e, f)).map((f) => f.actorId))].flatMap((id) => {
    if (id === a || id === d.actorId || muerto(e, id)) return [];
    const ap = apuntarArma(e, escenaId, a, id, x.alcance ? alc : undefined);
    return ap && !ap.motivoNo ? [{ id, pies: ap.pies, cobertura: bonoCobertura(ap.cobertura) }] : [];
  }).sort((p, q) => p.pies - q.pies);
  if (x.ed === '2014' && cerca && !cerca.length) return null;
  const van = x.ed === '2014' ? cerca?.filter((y) => y.pies === cerca[0].pies) : cerca;
  const s = tirarSalvacion(e, a, 'sab', x.cd, `Salvación de SAB · Instinctive Charm (CD ${x.cd})`, generar);
  if (!s) return null;
  return { cd: x.cd, salva: s.tirada, destinos: van?.map((y) => contraOtro(e, d, x, y.id, y.cobertura)) ?? null, ...(x.mas ? { mas: true as const } : {}) };
}

/** Una criatura a 0 PV ya no cuenta; un personaje caído sigue ahí mientras no muera. */
function muerto(e: Estado, id: string): boolean {
  const p = e.personajes.find((x) => x.id === id);
  return p ? estadoMuerte(p) === 'muerto' : !!actorDe(e, id)?.caido;
}

/** El mismo ataque, con la misma tirada, contra otro: su CA, su cobertura y sus defensas. */
function contraOtro(e: Estado, d: DetalleGolpe, x: DatosDesvio, id: string, cobertura: number): DetalleGolpe {
  const o = actorDe(e, id)!, { total, nat } = d.ataque!;
  const ca = o.ca === undefined ? undefined : o.ca + cobertura + (x.cac ? caCuerpoACuerpo(o) : 0);
  // El crítico por el dado va con la tirada; el que salía por estar paralizado el primero, no
  const critico = !!d.normal && !d.critSiempre;
  const impacta = critico || (nat !== 1 && (ca === undefined || total >= ca));
  const partes = (cual: 'base' | 'normal') => x.bruto.map((p) => {
    const base = p[cual], tipo = tipoDano(p.tipo);
    return { base, n: ajustarDano(o, base, tipo, x.magico, x.plateada).dano, ...(tipo ? { tipo } : {}), ...(x.magico ? { magico: true } : {}), ...(x.plateada ? { plateada: true } : {}) };
  });
  // La CA de una criatura no viaja en la tarjeta: la ven todos
  return {
    actorId: id, atacanteId: d.atacanteId, impacta, otro: [], ataque: { total, nat, distancia: d.ataque!.distancia, ...(o.tipo === 'personaje' && ca !== undefined ? { ca } : {}) },
    impacto: impacta ? partes(critico ? 'base' : 'normal') : [], ...(critico ? { normal: partes('normal') } : {}), ...(d.sinEncanto ? { sinEncanto: true as const } : {}),
  };
}
