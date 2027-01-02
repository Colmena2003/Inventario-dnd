// El monstruo en combate (docs/vtt/ANALISIS.md, A3.7). Mientras no haya bestiario estructurado (A2.3), las acciones de
// una criatura son texto: su `detalle` («+5, 2d6+3 perforante», «CD 13 DES, 4d6 fuego») y su descripción (las de
// 5etools vienen en inglés: «+5 to hit… Hit: 7 (2d6) slashing damage… DC 13 Dexterity saving throw»). Aquí se lee de
// ese texto lo que se puede tirar: el bono de ataque, los daños con su tipo y la salvación que pide. El panel del DM
// (ui/Monstruo.tsx) tira con eso: el ataque sale al registro con su botón de daño (y el daño, con «Aplicar», A3.5).
// También las salvaciones y pruebas de la criatura, y sus acciones legendarias (se recuperan al empezar su turno).

import { noSonDano } from './ayudaCriatura';
import { instancia, modsCriatura, normalizar, plantillaDe, salvacionesCriatura, tipoDano } from './actor';
import { ataqueEscrito, type AtaqueEscrito } from './ataqueEscrito';
import { CARACTERISTICA_DE_NOMBRE } from './texto';
import { bonoHabilidadFicha, nombreDano, recursosDe } from './fichaCriatura';
import { modificador } from './reglas';
import { tiradaDeValor } from './ataques';
import { ABREV_CAR, CARACTERISTICAS, HABILIDADES, HABILIDAD_INGLES, TIPOS_DANO } from './catalogo';
import { efectosCondiciones } from './condiciones';
import { crearTirada, ESTILO_DM, QUIEN_DM, azar, CASEROS, parsearFormula, type Tirada } from './dados';
import { edicionDe } from './ediciones';
import { aplicar, sumar, valor, type Valor } from './efectos';
import { criaturaAlSol } from './sol';
import { luzDondeEsta } from './visionMesa';
import type { Caracteristica, Estado, Habilidad, HabilidadCriatura, Instancia, ObjetivoMod, SiguienteDano } from './tipos';

export interface DatosAccion extends AtaqueEscrito {
  danos: { formula: string; tipo?: string }[];
  salvacion?: { car: Caracteristica; cd: number };
}

const CAR_DE = CARACTERISTICA_DE_NOMBRE;
const norm = normalizar;
const TIPOS = new Set(TIPOS_DANO.map((x) => tipoDano(x)));

/** Lo que se puede tirar de una acción, leído de su detalle y de su descripción. */
export function leerAccion(h: Pick<HabilidadCriatura, 'detalle' | 'descripcion'>): DatosAccion {
  const texto = norm(`${h.detalle ?? ''}\n${h.descripcion ?? ''}`).replace(/−/g, '-');
  const r: DatosAccion = { danos: [], ...ataqueEscrito(h) };
  // Salvación: «CD 13 DES», «DC 13 Dexterity», «salvación de Destreza CD 13»
  const s1 = texto.match(/\b(?:cd|dc)\s*(\d+)\s*(?:de\s+)?([a-z]+)/);
  const s2 = texto.match(/salvacion de ([a-z]+)[^\d]{0,20}(?:cd|dc)\s*(\d+)/);
  // «Constitution saving throw (DC 13)»
  const s3 = texto.match(/\b([a-z]+) sav(?:e|ing throw)[^\d.]{0,12}dc\s*(\d+)/);
  if (s1 && CAR_DE[s1[2]]) r.salvacion = { car: CAR_DE[s1[2]], cd: Number(s1[1]) };
  else if (s2 && CAR_DE[s2[1]]) r.salvacion = { car: CAR_DE[s2[1]], cd: Number(s2[2]) };
  else if (s3 && CAR_DE[s3[1]]) r.salvacion = { car: CAR_DE[s3[1]], cd: Number(s3[2]) };
  // Daños: «2d6+3 perforante», «7 (2d6) slashing», «(1d6 + 4) piercing damage»; la fórmula, sin la media de delante
  for (const m of texto.matchAll(/\(?\s*(\d+\s*d\s*\d+(?:\s*[+-]\s*\d+)?)\s*\)?\s*(?:puntos\s+)?(?:de\s+)?(?:dano\s+)?(?:de\s+)?([a-z]+)?/g)) {
    const formula = m[1].replace(/\s+/g, '');
    if (!parsearFormula(formula, CASEROS)) continue;
    // Lo que va detrás solo es el tipo si es uno de los del manual («10d6 de daño si falla» no lo dice)
    const leido = m[2] ? tipoDano(m[2]) : undefined, t = leido && TIPOS.has(leido) ? leido : undefined;
    // «regains 20 (4d8 + 2) hit points», «for 1d4 hours», «calls 2d4 swarms of bats»: no son daño
    if (!t && noSonDano(texto.slice(0, m.index), texto.slice(m.index + m[0].length - (m[2]?.length ?? 0)))) continue;
    if (!r.danos.some((d) => d.formula === formula && d.tipo === t)) r.danos.push({ formula, ...(t ? { tipo: t } : {}) });
  }
  return r;
}

/** ¿Tiene algo que tirar? */
export const tieneTirada = (d: DatosAccion) => d.ataque !== undefined || d.danos.length > 0;

function base(i: Instancia) {
  return { quien: QUIEN_DM, nombre: i.nombre, estilo: ESTILO_DM, ...(i.oculta ? { privada: true } : {}) };
}

/** Las desventajas y ventajas de sus condiciones en un tipo de tirada. */
function conCondiciones(e: Estado, i: Instancia, v: Valor, que: 'ataque' | 'salvacion' | 'prueba', car?: Caracteristica): Valor {
  const c = efectosCondiciones(i, edicionDe(e));
  const desv = [...(que === 'ataque' ? c.desvAtaques : que === 'salvacion' ? [...c.desvSalv, ...(car === 'des' ? c.desvSalvDes : [])] : c.desvPruebas)];
  const vent = que === 'ataque' ? c.ventAtaques : [];
  const sol = que === 'ataque' ? null : criaturaAlSol(e, i.id, que === 'prueba' ? 'habilidad' : 'salvacion');
  if (sol) desv.push(sol);
  // Se suman a las que ya traiga (las de sus pasivas o efectos), no las sustituyen
  return { ...v, ...(desv.length ? { desv: [...(v.desv ?? []), ...desv] } : {}), ...(vent.length ? { vent: [...(v.vent ?? []), ...vent] } : {}) };
}

/**
 * El ataque de una acción: el d20 con su bono (y la ventaja o desventaja de sus condiciones) y el daño que se tira
 * después desde el registro. Sin bono de ataque, null.
 */
export function prepararAtaque(e: Estado, instanciaId: string, h: HabilidadCriatura, generar: (caras: number) => number = azar): { tirada: Tirada; siguiente?: SiguienteDano } | null {
  const i = instancia(e, instanciaId);
  const d = leerAccion(h);
  if (!i || d.ataque === undefined) return null;
  const nombre = h.nombre || 'Ataque';
  const prep = tiradaDeValor(conCondiciones(e, i, valor(d.ataque, 'Ataque'), 'ataque'), `${nombre} · ataque`, { salvacion: false });
  const tirada = crearTirada({ ...base(i), seleccion: prep.seleccion, modificador: prep.modificador, motivo: prep.motivo, ...(prep.modo ? { modo: prep.modo } : {}) }, generar);
  const partes = d.danos.map((x) => ({ formula: x.formula, motivo: `${nombre} · daño${x.tipo ? ` ${nombreDano(x.tipo)}` : ''}` }));
  return { tirada, ...(partes.length ? { siguiente: { ...partes[0], ...(partes.length > 1 ? { mas: partes.slice(1) } : {}) } } : {}) };
}

/** El daño de una acción sin ataque (un aliento, una explosión): una tirada por tipo de daño. */
export function prepararDano(e: Estado, instanciaId: string, h: HabilidadCriatura, generar: (caras: number) => number = azar): Tirada[] {
  const i = instancia(e, instanciaId);
  if (!i) return [];
  const nombre = h.nombre || 'Daño';
  return leerAccion(h).danos.flatMap((x) => {
    const f = parsearFormula(x.formula, CASEROS);
    return f ? [crearTirada({ ...base(i), seleccion: f.seleccion, modificador: f.modificador, minimo: 0, motivo: `${nombre} · daño${x.tipo ? ` ${nombreDano(x.tipo)}` : ''}` }, generar)] : [];
  });
}

/** Una salvación o una prueba de característica de la criatura. */
export function prepararTiradaCriatura(e: Estado, instanciaId: string, que: 'salvacion' | 'prueba', car: Caracteristica, generar: (caras: number) => number = azar): Tirada | null {
  const i = instancia(e, instanciaId);
  if (!i) return null;
  const c = plantillaDe(e, i);
  const bono = que === 'salvacion' ? salvacionesCriatura(c)[car] ?? 0 : c?.caracteristicas?.[car] !== undefined ? modificador(c.caracteristicas[car]!) : 0;
  const motivo = `${que === 'salvacion' ? 'Salvación' : 'Prueba'} de ${ABREV_CAR[car]}`;
  // Lo que le dan sus pasivas y sus efectos (ventaja en las salvaciones de SAB, +1 de Bendecir…)
  const objetivos: ObjetivoMod[] = que === 'salvacion' ? ['salv:todas', `salv:${car}`] : ['pruebas:todas', `prueba:${car}`];
  const conMods = aplicar(valor(bono, ABREV_CAR[car]), modsCriatura(c, i), objetivos);
  const prep = tiradaDeValor(conCondiciones(e, i, conMods, que, car), motivo, { salvacion: que === 'salvacion' });
  return crearTirada({ ...base(i), seleccion: prep.seleccion, modificador: prep.modificador, motivo: prep.motivo, ...(prep.modo ? { modo: prep.modo } : {}), ...(prep.sinCritico ? { sinCritico: true } : {}) }, generar);
}

const clavePericia = (s: string) => normalizar(s).replace(/\s+/g, '');
const nombresPericias = new Map<string, Habilidad>([
  ...HABILIDADES.map(([id, nombre]): [string, Habilidad] => [clavePericia(nombre), id]),
  ...Object.entries(HABILIDAD_INGLES).map(([nombre, id]): [string, Habilidad] => [clavePericia(nombre), id]),
]);

/** Los números que escribió el máster son bonos totales, también cuando valen cero. */
function leerPericias(texto = '') {
  const bonos: Partial<Record<Habilidad, number>> = {};
  for (const m of texto.matchAll(/([\p{L}]+(?:[ \t]+[\p{L}]+)*)\s*[:.]?\s*([+−-])\s*(\d+)/gu)) {
    const id = nombresPericias.get(clavePericia(m[1]));
    if (id) bonos[id] = (m[2] === '+' ? 1 : -1) * Number(m[3]);
  }
  return bonos;
}

/** El selector y el dado usan el mismo valor, con los efectos y las condiciones de esa instancia. */
export function pruebasDelToken(e: Estado, i: Instancia, tipo: 'habilidad' | 'salvacion', soloCar?: Caracteristica): { id: Habilidad | Caracteristica; nombre: string; valor: Valor }[] {
  const c = plantillaDe(e, i);
  // Sus efectos y sus pasivas automáticas (ventaja en salvaciones, +2 a Percepción…)
  const efectos = modsCriatura(c, i);
  const cond = efectosCondiciones(i, edicionDe(e));
  const sol = criaturaAlSol(e, i.id, tipo);
  const conBono = (car: Caracteristica, id: Habilidad | Caracteristica, nombre: string, explicito: number | undefined, objetivos: ObjetivoMod[]) => {
    const base = c?.caracteristicas?.[car] ?? 10;
    const ajustada = aplicar(valor(base, car), efectos, [`car:${car}`]);
    const mod = modificador(Math.min(30, ajustada.total));
    // Un bono guardado ya incluye su característica original.
    const bono = (explicito ?? modificador(base)) + mod - modificador(base);
    let v = aplicar(valor(bono, nombre), efectos, objetivos);
    const desv = [...(tipo === 'habilidad' ? cond.desvPruebas : [...cond.desvSalv, ...(car === 'des' ? cond.desvSalvDes : [])]), ...(sol ? [sol] : [])];
    if (desv.length) v = { ...v, desv: [...(v.desv ?? []), ...desv] };
    v = sumar(v, 'Agotamiento', -cond.penD20);
    return { id, nombre, valor: v };
  };
  if (soloCar) return [conBono(soloCar, soloCar, ABREV_CAR[soloCar], undefined, ['pruebas:todas', `prueba:${soloCar}`])];
  if (tipo === 'salvacion') {
    const bonos = salvacionesCriatura(c);
    return CARACTERISTICAS.map(([car, , nombre]) => conBono(car, car, nombre, bonos[car], ['salv:todas', `salv:${car}`]));
  }
  // Con la ficha estructurada, sus números; si no, los del texto
  const bonos = c?.habilidadesFicha ? Object.fromEntries(HABILIDADES.map(([id]) => [id, bonoHabilidadFicha(c, id)!])) as Partial<Record<Habilidad, number>> : leerPericias(c?.pericias);
  // Shadow Stealth (2014): «While in dim light or darkness… its stealth bonus is also improved to +6»
  const sombra = c?.habilidades?.map((h) => /in dim light or darkness[\s\S]*stealth bonus is also improved to \+(\d+)/i.exec(h.descripcion ?? '')?.[1]).find(Boolean);
  if (sombra && !['brillante', null].includes(luzDondeEsta(e, i.id))) bonos.sigilo = Math.max(bonos.sigilo ?? 0, Number(sombra));
  return HABILIDADES.map(([id, nombre, car]) => conBono(car, id, nombre, bonos[id], ['pruebas:todas', `prueba:${car}`, `hab:${id}`]));
}

/** Su prueba de característica a secas: Fuerza, sin Atletismo. */
export const pruebaCarDelToken = (e: Estado, i: Instancia, car: Caracteristica): Valor => pruebasDelToken(e, i, 'habilidad', car)[0].valor;

// ── Acciones legendarias ───────────────────────────────────────────

/** Cuántas acciones legendarias tiene por ronda: las de la instancia, o 3 si su plantilla tiene alguna [5e]. */
export function legendariasMax(e: Estado, i: Instancia): number {
  if (i.legendarias?.max !== undefined) return i.legendarias.max;
  // Las de su ficha (fichaCriatura.ts); sin apuntar, 3 si tiene alguna
  return recursosDe(plantillaDe(e, i)).legendarias;
}

/** Gasta `n` acciones legendarias de golpe (una que cuesta 2). `unaVez`: la acción que no puede repetir hasta su turno. */
export function gastarLegendarias(e: Estado, instanciaId: string, n: number, unaVez?: string): Estado {
  const i = instancia(e, instanciaId);
  if (!i) throw new Error('Esa criatura ya no está en el combate');
  const max = legendariasMax(e, i);
  const usadas = (i.legendarias?.usadas ?? 0) + n;
  if (usadas > max) throw new Error(`No le quedan acciones legendarias: le quedan ${Math.max(0, max - (i.legendarias?.usadas ?? 0))} y cuesta ${n}`);
  const hechas = unaVez ? { hechas: [...(i.legendarias?.hechas ?? []), unaVez] } : {};
  return { ...e, instancias: (e.instancias ?? []).map((x) => (x.id === instanciaId ? { ...x, legendarias: { ...x.legendarias, usadas, ...hechas } } : x)) };
}

/** Gasta (1) o devuelve (−1) una acción legendaria. */
export function usarLegendaria(e: Estado, instanciaId: string, delta: 1 | -1): Estado {
  const i = instancia(e, instanciaId);
  if (!i) throw new Error('Esa criatura ya no está en el combate');
  const max = legendariasMax(e, i);
  const usadas = (i.legendarias?.usadas ?? 0) + delta;
  if (usadas < 0) return e;
  if (usadas > max) throw new Error(`Ya ha gastado sus ${max} acciones legendarias de esta ronda`);
  // Devolver una a mano es corregir: también deja repetir la última que solo valía una vez
  const { hechas, ...leg } = i.legendarias ?? {};
  const quedan = delta < 0 ? hechas?.slice(0, -1) : hechas;
  return { ...e, instancias: (e.instancias ?? []).map((x) => (x.id === instanciaId ? { ...x, legendarias: { ...leg, usadas, ...(quedan?.length ? { hechas: quedan } : {}) } } : x)) };
}

/** [5e] Al empezar su turno recupera las acciones legendarias gastadas. */
export function recuperarLegendarias(e: Estado, id: string): Estado {
  const i = instancia(e, id);
  if (!i?.legendarias?.usadas && !i?.legendarias?.hechas) return e;
  const { hechas: _h, ...leg } = i.legendarias;
  return { ...e, instancias: (e.instancias ?? []).map((x) => (x.id === id ? { ...x, legendarias: { ...leg, usadas: 0 } } : x)) };
}
