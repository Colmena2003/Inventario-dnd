// Lo que quien ataca puede gastar después de ver su tirada y antes de saber si impacta (Mesa, 2026-12-10): «si fallas,
// suma 1d6». Un ataque que fallaría pero podría acertar con una de estas no se resuelve solo (mesa/apuntarMesa.tsx):
// la tarjeta ofrece el botón, gasta el recurso, tira el dado y lo suma al ataque. Se reconocen por el nombre, en
// español o en el inglés de 5etools:
//   · Inspiración bárdica: la marca que deja el bardo (rasgosAuto.ts) con su dado; se gasta al usarla.
//   · Ataque preciso (Precision Attack) del Maestro de batalla: un dado de superioridad.
//   · Golpe guiado (Guided Strike) del dominio de la Guerra y del juramento de Conquista: +10, con Canalizar divinidad.
//   · Favorecido por los dioses (Favored by the Gods) del Alma divina: 2d4, una vez por descanso corto.
//   · Golpes certeros (Homing Strikes) del Soulknife: su dado psiónico. Pericia sin par (Peerless Skill) de 2024: un dado de
//     Inspiración bárdica. Golpe de suerte (Stroke of Luck): el fallo se vuelve acierto (2014) o un 20 (2024). Leyenda viva: igual.
//   · Inspiración heroica (2024): repite el d20 y cuenta el nuevo; la de 2014, con ventaja.
//   · Duelista maestro (Master Duelist) del espadachín: repite el ataque fallado con ventaja, una vez por descanso.
//   · Puntería centrada (Focused Aim, Tasha) del monje de 2014: +2 por cada punto de ki, hasta 3.

import { normalizar } from './actor';
import { ajustarTirada, indiceD20 } from './ajustesTirada';
import { dadoBardo } from './atajosTirada';
import { edicionPj } from './ediciones';
import { yaNoFalla } from './golpesDeClase';
import { dadoPsi, reservaSuperioridad } from './maniobras';
import { azar, CASEROS, crearTirada, criticoDe, estiloDe, parsearFormula, rango, total, type Tirada } from './dados';
import { clasesDeRegla, primerNombre } from './reglas';
import { estallaMota, leerMota } from './mota';
import { DUENO } from './usoTexto';
import type { EntradaRegistro, Estado, HabilidadPj, Personaje } from './tipos';
import { heroicaDe, textoHeroica } from './inspiracionHeroica';
import { aplicarEfecto, quitarEfecto } from './uso';
import { conTurno } from './duracionTurno';
import { ESTE_TURNO, marcaUsado } from './piezasRasgo';

export type IdMejora = 'inspiracion' | 'preciso' | 'guiado' | 'favorecido' | 'punteria1' | 'punteria2' | 'punteria3' | 'certero' | 'pericia' | 'suerte' | 'leyenda' | 'duelista' | 'heroica' | 'certera';

export interface MejoraAtaque {
  id: IdMejora;
  nombre: string;
  /** Lo que suma: «1d8» o «10». */
  formula: string;
  /** Lo más que puede sumar (para saber si podría cambiar un fallo). */
  max: number;
  texto: string;
  /** Lo que dice su botón; sin él, «nombre +fórmula». */
  rotulo?: string;
  /** No suma: el d20 se tira otra vez, con ventaja, y cuenta el nuevo; `uno`: un solo d20 más. */
  repite?: true | 'uno';
}

const quedan = (h: HabilidadPj, max: number) => h.usos ?? h.usosMax ?? max;
const maxDe = (formula: string) => { const f = parsearFormula(formula, CASEROS); return f ? rango(f.seleccion).max + f.modificador : Number(formula) || 0; };

const esPreciso = (h: HabilidadPj) => /^(precision attack|ataque preciso|ataque de precision)$/.test(normalizar(h.nombre));
/** ¿Se usa desde el ataque que falla, y no desde su botón? */
export const esMejoraAtaque = (h: HabilidadPj) => esPreciso(h);
const esGuiado = (h: HabilidadPj) => /^(?:channel divinity: |canalizar divinidad: )?(guided strike|golpe guiado)/.test(normalizar(h.nombre));
const esCanalizar = (h: HabilidadPj) => /^(canalizar divinidad|channel divinity)(?!:)/.test(normalizar(h.nombre));
const esFavorecido = (h: HabilidadPj) => /^(favored by the gods|favorecido por los dioses)$/.test(normalizar(h.nombre));
const esPunteria = (h: HabilidadPj) => /^(focused aim|punteria centrada)$/.test(normalizar(h.nombre));
const esKi = (h: HabilidadPj) => DUENO.ki.test(normalizar(h.nombre));
const esInspiracionSuya = (h: HabilidadPj) => !h.conjuro && /^(inspiracion bardica|bardic inspiration)$/.test(normalizar(h.nombre));
const esPsi = (h: HabilidadPj) => /^(psionic power|poder psionico|energia psionica)/.test(normalizar(h.nombre));
const nivelPicaro = (p: Personaje) => clasesDeRegla(p).reduce((n, c) => (/^(picaro|rogue)$/.test(normalizar(c.clase)) ? n + c.nivel : n), 0);
/** Lo que convierte un fallo en acierto «regardless of its roll» suma de sobra para cualquier CA. */
const ACIERTA = 30;
const CERTERA = marcaUsado('Unerring Accuracy', 'Unerring Accuracy');
const esInspiracion = (nombre: string) => /^(inspiracion bardica|bardic inspiration)$/.test(normalizar(nombre));

/** Lo que este personaje puede sumar ahora a un ataque que acaba de tirar. */
export function mejorasAtaque(e: Estado, personajeId: string): MejoraAtaque[] {
  const p = e.personajes.find((x) => x.id === personajeId);
  if (!p || p.pvActual <= 0) return [];
  const r: MejoraAtaque[] = [];
  const insp = (p.efectos ?? []).find((x) => esInspiracion(x.nombre));
  if (insp) {
    const dado = insp.modificadores.map((m) => ('texto' in m ? m.texto ?? '' : '')).join(' ').match(/1d(\d+)/)?.[0] ?? '1d6';
    r.push({ id: 'inspiracion', nombre: 'Inspiración bárdica', formula: dado, max: maxDe(dado), texto: `Gasta tu inspiración: suma ${dado} al ataque${leerMota(insp) ? ', y la mota estalla' : ''}` });
  }
  const sup = reservaSuperioridad(p);
  if (sup && (p.habilidades ?? []).some(esPreciso) && quedan(sup.h, sup.max) > 0) {
    const { dado } = sup;
    r.push({ id: 'preciso', nombre: 'Ataque preciso', formula: dado, max: maxDe(dado), texto: `Gasta un dado de superioridad: suma ${dado} al ataque (te quedan ${quedan(sup.h, sup.max)})` });
  }
  const canal = (p.habilidades ?? []).find(esCanalizar);
  if (canal && (p.habilidades ?? []).some(esGuiado) && quedan(canal, canal.usosMax ?? 1) > 0) {
    r.push({ id: 'guiado', nombre: 'Golpe guiado', formula: '10', max: 10, texto: 'Gasta un uso de Canalizar divinidad: +10 al ataque' });
  }
  const fav = (p.habilidades ?? []).find(esFavorecido);
  if (fav && quedan(fav, 1) > 0) r.push({ id: 'favorecido', nombre: 'Favorecido por los dioses', formula: '2d4', max: 8, texto: 'Una vez por descanso corto: suma 2d4 al ataque' });
  const ki = (p.habilidades ?? []).find(esKi);
  if (ki && (p.habilidades ?? []).some(esPunteria)) {
    for (const n of [1, 2, 3] as const) if (quedan(ki, ki.usosMax ?? 0) >= n) r.push({ id: `punteria${n}`, nombre: 'Puntería centrada', formula: String(2 * n), max: 2 * n, texto: `Gasta ${n} de ki: +${2 * n} al ataque (te quedan ${quedan(ki, ki.usosMax ?? 0)})` });
  }
  const tiene = (re: RegExp) => (p.habilidades ?? []).find((h) => !h.conjuro && re.test(normalizar(h.nombre)));
  const psi = (p.habilidades ?? []).find(esPsi);
  if (psi && tiene(/^(?:soul blades|homing strikes)$/) && quedan(psi, psi.usosMax ?? 0) > 0) {
    const dado = `1${dadoPsi(nivelPicaro(p))}`;
    r.push({ id: 'certero', nombre: 'Golpes certeros', formula: dado, max: maxDe(dado), texto: `Con tus hojas psíquicas: gasta un dado psiónico y suma ${dado} al ataque` });
  }
  const bardo = (p.habilidades ?? []).find(esInspiracionSuya);
  if (bardo && edicionPj(e, p) === '2024' && tiene(/^peerless skill$/) && quedan(bardo, bardo.usosMax ?? 0) > 0) {
    const dado = `1d${dadoBardo(clasesDeRegla(p).reduce((n, c) => (/^(bardo|bard)$/.test(normalizar(c.clase)) ? n + c.nivel : n), 0))}`;
    r.push({ id: 'pericia', nombre: 'Pericia sin par', formula: dado, max: maxDe(dado), texto: `Gasta una Inspiración bárdica: suma ${dado} al ataque` });
  }
  const suerte = tiene(/^stroke of luck$/);
  if (suerte && quedan(suerte, 1) > 0) r.push({ id: 'suerte', nombre: 'Golpe de suerte', rotulo: 'Golpe de suerte', formula: String(ACIERTA), max: ACIERTA, texto: edicionPj(e, p) === '2024' ? 'Una vez por descanso: tu d20 pasa a ser un 20' : 'Una vez por descanso: el fallo se vuelve acierto' });
  const leyenda = p.efectos?.some((x) => x.nombre === 'Leyenda viva') && tiene(/^living legend$/);
  if (leyenda) r.push({ id: 'leyenda', nombre: 'Leyenda viva', rotulo: 'Leyenda viva', formula: String(ACIERTA), max: ACIERTA, texto: 'Una vez en cada uno de tus turnos: un ataque con arma que falla impacta' });
  // [XGE] «If you miss with an attack roll, you can roll it again with advantage»: lo más que puede mejorar es de un 1 a un 20
  const duelo = tiene(/^master duelist$/);
  if (duelo && quedan(duelo, 1) > 0) r.push({ id: 'duelista', nombre: 'Duelista maestro', rotulo: 'Duelista maestro: repetir con ventaja', formula: '2d20', max: 19, repite: true, texto: 'Una vez por descanso: repite el ataque con ventaja y cuenta el nuevo' });
  // [XGE] Unerring Accuracy: «If you miss with an attack roll using a monk weapon on your turn, you can reroll it… only once on each of your turns»
  const certera = tiene(/^unerring accuracy$/), enc = e.encuentro?.activo ? e.encuentro : undefined;
  if (certera && (!enc || enc.turno === p.id) && !p.efectos?.some((x) => x.nombre === CERTERA)) r.push({ id: 'certera', nombre: 'Unerring Accuracy', rotulo: 'Unerring Accuracy: otro d20', formula: '1d20', max: 19, repite: 'uno', texto: 'Una vez en cada uno de tus turnos: repite un ataque fallado con un arma de monje' });
  if (heroicaDe(p)) r.push({ id: 'heroica', nombre: 'Inspiración heroica', rotulo: 'Inspiración heroica: otro d20', formula: '1d20', max: 19, repite: 'uno', texto: `Gasta tu inspiración: ${textoHeroica(edicionPj(e, p))}` });
  return r;
}

/** «Regardless of the roll» o repetir el dado: lo único que arregla un 1 natural. */
const TRAS_PIFIA: readonly IdMejora[] = ['suerte', 'leyenda', 'duelista', 'heroica', 'certera'];
export const mejorasTrasPifia = (e: Estado, personajeId: string) => mejorasAtaque(e, personajeId).filter((m) => TRAS_PIFIA.includes(m.id));

/** ¿Podría alguna de sus mejoras convertir en acierto ese fallo (total contra CA)? */
export const podriaAcertar = (e: Estado, personajeId: string, totalAtaque: number, ca: number) =>
  mejorasAtaque(e, personajeId).some((m) => totalAtaque + m.max >= ca);

/** Tira lo que suma la mejora (los dados salen en la mesa con el color del personaje). */
export function prepararMejora(e: Estado, personajeId: string, id: IdMejora, generar: (caras: number) => number = azar): { ok: true; tirada: Tirada } | { ok: false; motivo: string } {
  const p = e.personajes.find((x) => x.id === personajeId);
  const m = mejorasAtaque(e, personajeId).find((x) => x.id === id);
  if (!p || !m) return { ok: false, motivo: 'Ya no puedes usar eso' };
  const f = parsearFormula(m.formula, CASEROS);
  const tirada = crearTirada({
    quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p), seleccion: f?.seleccion ?? {}, modificador: f ? f.modificador : Number(m.formula) || 0, ...(m.repite === true ? { modo: 'ventaja' as const } : {}),
    motivo: `${m.nombre} · ${m.repite ? 'repite el ataque' : 'suma al ataque'}`, sinCritico: true,
  }, generar);
  return { ok: true, tirada };
}

/**
 * Gasta el recurso y suma lo tirado al ataque de esa entrada (a su modificador, con una nota). Falla si el ataque ya
 * se ha resuelto o el recurso ya no está.
 */
export function aplicarMejora(e: Estado, entradaId: string, personajeId: string, id: IdMejora, tirada: Tirada): Estado {
  const x = (e.registro ?? []).find((y) => y.id === entradaId);
  if (x?.tipo !== 'tirada' || x.quien !== personajeId) throw new Error('Ese ataque ya no está');
  if ((e.registro ?? []).some((y) => y.tipo === 'impacto' && y.respondeA === entradaId)) throw new Error('Ese ataque ya está resuelto');
  const p = e.personajes.find((q) => q.id === personajeId)!;
  const m = mejorasAtaque(e, personajeId).find((y) => y.id === id);
  if (!m) throw new Error('Ya no puedes usar eso');
  if (criticoDe(x.tirada) === 'pifia' && !TRAS_PIFIA.includes(id)) throw new Error('Un 1 natural falla siempre');
  let r = e;
  if (id === 'inspiracion') {
    r = quitarEfecto(r, personajeId, (p.efectos ?? []).find((y) => esInspiracion(y.nombre))!.id);
  } else if (id === 'heroica') {
    r = quitarEfecto(r, personajeId, heroicaDe(p)!.id);
  } else if (id === 'certera') {
    if (e.encuentro?.activo) r = aplicarEfecto(r, [personajeId], { id: `ef-certera-${entradaId}`, nombre: CERTERA, modificadores: [], duracion: conTurno(ESTE_TURNO, e) });
  } else if (id !== 'leyenda') {
    const h = id === 'preciso' ? reservaSuperioridad(p)!.h : (p.habilidades ?? []).find(id === 'guiado' ? esCanalizar : id === 'favorecido' ? esFavorecido : id === 'certero' ? esPsi : id === 'pericia' ? esInspiracionSuya : id === 'suerte' ? (y) => normalizar(y.nombre) === 'stroke of luck' : id === 'duelista' ? (y) => normalizar(y.nombre) === 'master duelist' : esKi)!;
    const max = id === 'preciso' ? reservaSuperioridad(p)!.max : h.usosMax ?? 1;
    const gasta = id.startsWith('punteria') ? Number(id.slice(-1)) : 1;
    r = {
      ...r,
      personajes: r.personajes.map((q) => (q.id !== personajeId ? q
        : { ...q, habilidades: (q.habilidades ?? []).map((y) => (y.id === h.id ? { ...y, usosMax: y.usosMax ?? max, usos: quedan(y, max) - gasta } : y)) })),
    };
  }
  // Si era un 1, Studied Attacks ya lo daba por fallado
  r = yaNoFalla(r, entradaId);
  if (m.repite) {
    // Los d20 del ataque se cambian por los nuevos, con ventaja; los demás dados (Bendición) se quedan
    const nuevo = tirada.dados[0].valor;
    const repetir = (t: Tirada): Tirada => (m.repite === 'uno'
      // Con ventaja se repite el dado bajo; en 2014, un d20 más con ventaja (o fuera la desventaja)
      ? ajustarTirada(t, edicionPj(e, p) === '2024' || t.modo === 'ventaja' ? { tipo: 'repetir', valor: nuevo, quedar: t.modo === 'ventaja' ? 'mayor' : 'nuevo' } : { tipo: 'modo', modo: 'ventaja', valor: nuevo })
      : { ...t, modo: 'ventaja', dados: [...tirada.dados, ...t.dados.filter((d) => d.tipo !== 'd20')] });
    return {
      ...r,
      registro: (r.registro ?? []).map((y) => {
        if (y.id !== entradaId || y.tipo !== 'tirada') return y;
        const t = repetir(y.tirada), nota = `${m.nombre}: repite${m.repite === 'uno' ? ' el d20' : ' con ventaja'} · ${total(y.tirada)} → ${total(t)}`;
        return { ...y, tirada: t, nota: y.nota ? `${y.nota} · ${nota}` : nota } as EntradaRegistro;
      }),
    };
  }
  // «Turn the miss into a hit»: suma de sobra y un 1 natural deja de fallar; en 2024 Golpe de suerte pone un 20 en el dado
  const veinte = id === 'suerte' && edicionPj(e, p) === '2024', acierta = id === 'suerte' || id === 'leyenda';
  const suya = id === 'inspiracion' ? (p.efectos ?? []).find((y) => esInspiracion(y.nombre)) : undefined, mota = suya && leerMota(suya);
  const suma = veinte ? 0 : Math.max(0, total(tirada));
  const nota = acierta ? `${m.nombre}: ${veinte ? 'el d20 pasa a ser un 20' : 'el fallo se vuelve acierto'}` : `${m.nombre}: +${suma}${/d/.test(m.formula) ? ` (${m.formula})` : ''}${mota ? `; ${estallaMota(mota.cd, suma)}` : ''}`;
  const conDado = (t: Tirada): Tirada => (veinte ? ajustarTirada(t, { tipo: 'valor', valor: 20 }) : acierta && t.dados[indiceD20(t)]?.valor === 1 ? ajustarTirada(t, { tipo: 'valor', valor: 2 }) : t);
  return {
    ...r,
    registro: (r.registro ?? []).map((y) => (y.id === entradaId && y.tipo === 'tirada'
      ? { ...y, tirada: { ...conDado(y.tirada), modificador: y.tirada.modificador + suma }, nota: y.nota ? `${y.nota} · ${nota}` : nota } as EntradaRegistro : y)),
  };
}
