// La probabilidad de que un conjuro le entre a alguien, antes de lanzarlo: la de acertar el ataque o la de que falle su
// salvación, con la misma tirada que hará la app (bonos, dados sueltos, ventaja, cobertura). Quien mira solo la ve si ya
// conoce el dato del que sale: un jugador ve la CA y las salvaciones de la party, no las de una criatura.

import { bonoCobertura, fuentesApunte, modoConMapa, probabilidadAcierto, probabilidadLlegar } from './apuntar';
import { actorDe } from './actor';
import { fuentesDeValor } from './ataques';
import { edicionPj } from './ediciones';
import { dejaAlFallar, reglaDeConjuro } from './efectosConjuro';
import { desventajaContraConjurosDe } from './golpesDeClase';
import { hoja } from './hoja';
import { superaLosConjuros } from './defensaCriatura';
import { nivelDeLanzar } from './conjuros';
import { bonosDeHoja, contraConjuro, inmuneA } from './lanzamiento';
import { ventajaContraCondicion, ventajaContraConjuros } from './resistenciaMagica';
import { precisionElfica } from './pasivasDote';
import { prepararSalvacion } from './salvaciones';
import type { Estado, HabilidadPj, Personaje } from './tipos';

export interface ProbabilidadConjuro { tipo: 'ataque' | 'salvacion'; p: number }

export function probabilidadConjuro(e: Estado, p: Personaje, objetivoId: string, h: HabilidadPj, o: { esDm: boolean }): ProbabilidadConjuro | null {
  const a = actorDe(e, objetivoId);
  if (!a || (!o.esDm && !e.personajes.some((x) => x.id === objetivoId))) return null;
  const bonos = bonosDeHoja(hoja(e, p), h), ataca = !!h.tiradas?.some((t) => t.tipo === 'ataque');
  // El rakshasa, el tarrasco: no le hace nada, o lo supera siempre (defensaCriatura.ts)
  if ((ataca || h.salvacion) && inmuneA(e, p.id, objetivoId, h, nivelDeLanzar(h))) return { tipo: ataca ? 'ataque' : 'salvacion', p: 0 };
  if (!ataca && h.salvacion && !h.conjuro?.equipo && superaLosConjuros(e, objetivoId)) return { tipo: 'salvacion', p: 0 };
  if (ataca) {
    if (a.ca === undefined || !bonos.valorAtaque) return null;
    const contra = contraConjuro(e, p.id, objetivoId, h);
    const modo = modoConMapa(undefined, fuentesDeValor(bonos.valorAtaque), ...fuentesApunte({ vent: contra.vent, motivos: contra.desv }));
    return { tipo: 'ataque', p: probabilidadAcierto(bonos.valorAtaque.total, a.ca + bonoCobertura(contra.cobertura as 0 | 2 | 5), { ...(modo ? { modo } : {}), ...(precisionElfica(p, h.conjuro?.caracteristica ?? hoja(e, p).conjuros?.car) ? { tresD20: true } : {}), dados: (bonos.valorAtaque.dados ?? []).map((x) => x.dado) }) };
  }
  const s = h.salvacion;
  const cd = s && (s.cdConjuros ? bonos.cd : s.cd);
  if (!s || cd == null) return null;
  const deja = dejaAlFallar(reglaDeConjuro(h.nombre, edicionPj(e, p)), { nivel: h.conjuro?.nivel ?? 0, base: h.conjuro?.nivel ?? 0, objetivo: a });
  const prep = prepararSalvacion(e, objetivoId, s.car, '', desventajaContraConjurosDe(e, p.id, objetivoId),
    ventajaContraConjuros(e, objetivoId, s.car, p.id) ?? ventajaContraCondicion(e, objetivoId, deja?.condiciones ?? [], (h.tiradas ?? []).filter((t) => t.tipo === 'dano').map((t) => t.etiqueta)));
  if (!prep) return null;
  return { tipo: 'salvacion', p: prep.falla ? 1 : 1 - probabilidadLlegar(prep.valor.total, cd, { ...(prep.modo ? { modo: prep.modo } : {}), dados: (prep.valor.dados ?? []).map((x) => x.dado) }) };
}
