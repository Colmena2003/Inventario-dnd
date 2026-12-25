// La receta de un rasgo que la app no conoce por su nombre: la que sale de leer su texto (usoTexto.ts) con los números de
// este personaje. Gasta su acción y su uso (o lo que toque de Canalizar divinidad, Inspiración bárdica, ki, puntos de
// hechicería…), tira sus dados y pide su salvación; lo demás que haga el rasgo va escrito en la tarjeta, para la mesa.
// También las reservas de dados: los psiónicos, la Luz sanadora, el Bálsamo de la corte del verano y el Guerrero de los dioses.

import { modsElegidosDote, sustituidoEnDote } from './elegirDote';
import { ABREV_CAR } from './catalogo';
import { CLASE_INGLES } from './compendioEfectos';
import { dadoMonje } from './desarmado';
import { edicionPj, type Edicion } from './ediciones';
import { reglaCompanero } from './companeros';
import { conEfectoDeRasgo, reglaEfecto, type ContextoRasgo } from './efectosRasgo';
import { nivelDruida } from './formaSalvaje';
import { usosFormaDe } from './formasDruida';
import { hoja, type Hoja } from './hoja';
import { dadoPsi, dadoSuperioridad, reservaSuperioridad } from './maniobras';
import { nivelDeRasgo } from './mecanicasRasgo';
import { reglaUsoDe } from './opcionesUso';
import { clasesDeRegla, bonoCompetencia, nivelTotal } from './reglas';
import type { OpcionRasgo, RecetaRasgo } from './rasgosAuto';
import { norm } from './texto';
import type { Caracteristica, Estado, HabilidadPj, Personaje } from './tipos';
import { teletransporteDe } from './teletransporte';
import { usoDe, type Cantidad, type Reserva, type UsoTexto } from './usoTexto';

const nivelClase = (p: Pick<Personaje, 'clases'>, re: RegExp) => clasesDeRegla(p).reduce((n, c) => (re.test(norm(c.clase)) ? n + c.nivel : n), 0);

/** El nivel que cuenta para un rasgo: el de su clase o el de la clase de su subclase; si no se sabe, el total. */
export function nivelDelRasgo(p: Pick<Personaje, 'clases'>, h: Pick<HabilidadPj, 'compendioId'>): number {
  const slug = h.compendioId?.match(/^clase:([a-z]+)/)?.[1];
  const nombre = slug && (slug === 'artificer' ? 'Artífice' : CLASE_INGLES[slug]);
  const n = nombre ? clasesDeRegla(p).reduce((s, c) => (norm(c.clase).startsWith(norm(nombre).slice(0, 6)) ? s + c.nivel : s), 0) : 0;
  return n || nivelDeRasgo(p, h);
}

/** [5e] El dado de Inspiración bárdica por nivel de bardo, igual en las dos ediciones. */
const dadoBardo = (n: number) => `d${n >= 15 ? 12 : n >= 10 ? 10 : n >= 5 ? 8 : 6}`;
/** [5e] El dado de energía psiónica por nivel de guerrero o pícaro, igual en las dos ediciones. */
/** [5.5e] Cuántos dados psiónicos: la tabla del Guerrero psiónico y del Cuchillo del alma. En 2014, el doble de la competencia. */
const dadosPsi = (n: number, ed: Edicion, pb: number) => (ed === '2014' ? 2 * pb : n >= 17 ? 12 : n >= 13 ? 10 : n >= 9 ? 8 : n >= 5 ? 6 : 4);

interface Contexto { h: HabilidadPj; p: Personaje; ed: Edicion; nivel: number; hj: () => Hoja }

/** La cantidad con los números del personaje: sus dados y lo que suma. */
function calcular(c: Cantidad, x: Contexto): { dados?: string; suma: number } {
  const sube = c.suben?.filter((s) => s.nivel <= x.nivel).sort((a, b) => b.nivel - a.nivel)[0]?.valor;
  const pb = bonoCompetencia(nivelTotal(x.p));
  let dados = c.dados ? sube ?? c.dados : undefined;
  if (c.dadoClase) {
    const cara = c.dadoClase.cual === 'inspiracion' ? dadoBardo(nivelClase(x.p, /bardo|bard\b/)) : c.dadoClase.cual === 'psi' ? dadoPsi(x.nivel) : dadoMonje(Math.max(1, nivelClase(x.p, /monje|monk/)), x.ed).replace(/^1/, '');
    dados = `${c.dadoClase.n}${cara}`;
  }
  const suma = (c.fijo != null ? Number(!c.dados && sube ? sube : c.fijo) : 0) + (c.car ? (c.vecesCar ?? 1) * x.hj().mod[c.car] : 0)
    + Math.floor((c.competencia ?? 0) * pb) + Math.floor((c.nivel ?? 0) * x.nivel) + Math.floor((c.nivelTotal ?? 0) * nivelTotal(x.p));
  return { ...(dados ? { dados } : {}), suma };
}

const formulaDe = (c: { dados?: string; suma: number }) => (c.dados ? `${c.dados}${c.suma ? `${c.suma > 0 ? '+' : ''}${c.suma}` : ''}` : String(Math.max(1, c.suma)));

const contexto = (e: Estado, p: Personaje, h: HabilidadPj): Contexto => {
  let hj: Hoja | undefined;
  return { h, p, ed: edicionPj(e, p), nivel: nivelDelRasgo(p, h), hj: () => (hj ??= hoja(e, p)) };
};

function usosDeTexto(u: UsoTexto, x: Contexto): { max: number; recarga: string } | null {
  if (!u.usos) return null;
  const sube = u.usos.suben?.filter((s) => s.nivel <= x.nivel).sort((a, b) => b.nivel - a.nivel)[0]?.max;
  // [5e] «(minimum of once)»: siempre uno, por lo menos
  return { max: Math.max(1, sube ?? calcular(u.usos.max, x).suma), recarga: u.usos.recarga };
}

/** Los usos que cuenta la regla de una dote (efectosDotes.ts); undefined si no dice nada. Su texto a menudo cuenta los de otro beneficio. */
function usosDeDote(h: HabilidadPj, ed: Edicion, x: ContextoRasgo) {
  return h.tipo === 'dote' ? reglaEfecto(h.nombre, ed)?.usos?.(x) : undefined;
}

/** Los de una dote cuya regla los dice, para ponerlos al día aunque su ficha guarde otros. null: ninguno; undefined: no dice nada. */
export function usosReglaDote(e: Estado, p: Personaje, h: HabilidadPj) {
  if (h.tipo !== 'dote') return undefined;
  const x = contexto(e, p, h);
  return usosDeDote(h, x.ed, contextoRasgo(e, x));
}

/** Los usos que su texto le da a este personaje, aunque el rasgo se resuelva por otro lado (los de «al usarlo, elige»). */
export function usosTextoDe(e: Estado, p: Personaje, h: HabilidadPj): { max: number; recarga: string } | null {
  const u = usoDe(h);
  return u ? usosDeTexto(u, contexto(e, p, h)) : null;
}

// ── De qué reserva sale ──────────────────────────────────────────────

const DUENO: Record<Exclude<Reserva, 'forma'>, RegExp> = {
  canalizar: /^(?:canalizar divinidad|channel divinity)$/, inspiracion: /^(?:inspiracion bardica|bardic inspiration)/,
  ki: /^(?:ki|puntos? de (?:ki|foco|enfoque|concentracion)|(?:ki|focus) points?|monk's focus|foco del monje)$/, hechiceria: /^(?:puntos? de hechiceria|sorcery points?|fuente de magia|font of magic)/,
  furia: /^(?:furia|rage)$/, superioridad: /^(?:combat superiority|superiority dice|superioridad en combate|dados de superioridad|martial adept$|superior technique$)/, psi: /^(?:psionic power|poder psionico|energia psionica)/,
  aliento: /^(?:second wind|segundo aliento)/,
};
export const NOMBRE_RESERVA: Record<Reserva, [string, string]> = {
  canalizar: ['uso de Canalizar divinidad', 'usos de Canalizar divinidad'], inspiracion: ['Inspiración bárdica', 'Inspiraciones bárdicas'], ki: ['punto de ki', 'puntos de ki'],
  hechiceria: ['punto de hechicería', 'puntos de hechicería'], forma: ['uso de Forma salvaje', 'usos de Forma salvaje'], furia: ['uso de Furia', 'usos de Furia'],
  superioridad: ['dado de superioridad', 'dados de superioridad'], psi: ['dado psiónico', 'dados psiónicos'], aliento: ['uso de Segundo aliento', 'usos de Segundo aliento'],
};
const nombreReserva = (r: Reserva, n: number, ed: Edicion) => (r === 'ki' && ed === '2024' ? (n === 1 ? 'punto de concentración' : 'puntos de concentración') : NOMBRE_RESERVA[r][n === 1 ? 0 : 1]);

export type Buscador = (e: Estado, p: Personaje, h: HabilidadPj) => RecetaRasgo | null;

/** La reserva de la que se paga: el rasgo que la lleva y lo que le queda; null si no está en la ficha. */
export function reservaDe(e: Estado, p: Personaje, r: Exclude<Reserva, 'forma'>, receta: Buscador) {
  const h = r === 'superioridad' ? reservaSuperioridad(p)?.h : p.habilidades?.find((x) => !x.conjuro && DUENO[r].test(norm(x.nombre)));
  if (!h) return null;
  const u = receta(e, p, h)?.usos;
  const max = h.usosMax ?? u?.max;
  if (max == null) return null;
  return { habilidadId: h.id, quedan: h.usos ?? max, max, recarga: h.recarga ?? u?.recarga ?? 'Descanso largo' };
}

// ── Reservas de dados ───────────────────────────────────────────────

const RESERVAS_DADOS: { nombre: RegExp; texto: RegExp; cara: string; max: (n: number) => number; tope: (n: number, hj: Hoja) => number; aQuien: 'yo' | 'aliado' }[] = [
  { nombre: /^(?:healing light|luz sanadora)$/, texto: /pool of d6s/i, cara: 'd6', max: (n) => 1 + n, tope: (_n, hj) => Math.max(1, hj.mod.car), aQuien: 'aliado' },
  { nombre: /^(?:balm of the summer court|balsamo de la corte del verano)$/, texto: /number of d6s equal to your druid level/i, cara: 'd6', max: (n) => n, tope: (n) => Math.max(1, Math.floor(n / 2)), aQuien: 'aliado' },
  { nombre: /^(?:warrior of the gods|guerrero de los dioses)$/, texto: /pool of four d12s/i, cara: 'd12', max: (n) => (n >= 17 ? 7 : n >= 12 ? 6 : n >= 6 ? 5 : 4), tope: () => 99, aQuien: 'yo' },
];

function recetaDados(h: HabilidadPj, x: Contexto): RecetaRasgo | null {
  const n = norm(h.nombre);
  const d = RESERVAS_DADOS.find((r) => r.nombre.test(n) && r.texto.test(h.descripcion ?? ''));
  if (d) {
    const tope = d.tope(x.nivel, x.hj());
    const lema = `Tira los ${d.cara} que elijas de su reserva${tope < 99 ? ` (hasta ${tope} cada vez)` : ''} y cura el total`;
    return {
      id: 'reserva', objetivos: d.aQuien, unidad: 'dados', lema, usos: { max: d.max(x.nivel), recarga: 'Descanso largo' },
      opciones: [{ id: 'curar', texto: 'Curar', lema, objetivos: d.aQuien, libre: true, dadoPorPunto: d.cara, tope, tipoDados: 'curacion' }],
    };
  }
  if (!DUENO.psi.test(n)) return null;
  const cara = dadoPsi(x.nivel);
  // En 2014 los poderes van dentro del rasgo («Protective Field. When you…»); en 2024 son rasgos aparte que gastan de aquí
  const poderes = (h.descripcion ?? '').split(/\n+/).flatMap((parrafo): OpcionRasgo[] => {
    const m = parrafo.match(/^([A-Z][\w' -]{3,40})\. (.+)$/);
    if (!m || !/psionic energy di/i.test(m[2])) return [];
    const reduce = /reduce the damage/i.test(m[2]), dano = m[2].match(/(\w+) damage to the target/i);
    const mod = /plus your intelligence modifier/i.test(m[2]) ? x.hj().mod.int : 0;
    return [{
      id: norm(m[1]).replace(/[^a-z]+/g, '-'), texto: m[1], objetivos: dano ? 'enemigo' : 'yo', coste: 1, descripcion: m[2], sinAccion: true,
      dados: `1${cara}${mod ? `${mod > 0 ? '+' : ''}${mod}` : ''}`, tipoDados: dano ? 'dano' : 'otra', ...(dano ? { etiqueta: 'fuerza' } : reduce ? { etiqueta: 'Reduce el daño' } : {}),
      lema: `Gasta un dado psiónico (${cara})${reduce ? ' y resta el total al daño' : dano ? ' y hace ese daño de fuerza' : ''}`,
    }];
  });
  return {
    id: 'reserva', objetivos: 'yo', unidad: 'dados', lema: `Dados de energía psiónica de ${cara.slice(1)}`,
    usos: { max: dadosPsi(x.nivel, x.ed, bonoCompetencia(nivelTotal(x.p))), recarga: x.ed === '2014' ? 'Descanso largo' : 'Descanso corto (recupera 1)' },
    opciones: [...poderes, { id: 'dado', texto: 'Tirar un dado', lema: `Gasta un dado psiónico y tira 1${cara}`, objetivos: 'yo', coste: 1, dados: `1${cara}`, tipoDados: 'otra', sinAccion: true }],
  };
}

// ── La receta ────────────────────────────────────────────────────────

const MENTALES: Caracteristica[] = ['int', 'sab', 'car'];
const CARACTERISTICAS_TODAS: Caracteristica[] = ['fue', 'des', 'con', ...MENTALES];

/** La característica que subió esa dote, si la guarda. */
const subidaDe = (h: HabilidadPj) => h.modificadores?.map((m) => /^car:(\w+)$/.exec(m.objetivo)?.[1]).find(Boolean) as Caracteristica | undefined;

/** [5e] La CD: la de sus conjuros, 8 + competencia + la característica que diga, o la de su clase si no lanza conjuros. */
function cdDe(s: NonNullable<UsoTexto['salvacion']>, x: Contexto, h: HabilidadPj, reserva: Reserva | undefined): number | undefined {
  if (typeof s.cd === 'number') return s.cd;
  const hj = x.hj();
  const de = (car: Caracteristica) => 8 + hj.competencia.total + hj.mod[car];
  if (typeof s.cd === 'object') return de(s.cd.car);
  const id = h.compendioId ?? '';
  // [5e, las dos ediciones] Las maniobras: 8 + competencia + Fuerza o Destreza, la que elija (la mejor)
  if (reserva === 'superioridad') return Math.max(de('fue'), de('des'));
  // El ki se resiste con SAB y los rasgos de Furia, con CON: el texto lo da por sabido
  if (s.cd === 'clase') { if (/:monk/.test(id)) return de('sab'); if (/:barbarian/.test(id)) return de('con'); }
  // Las disciplinas elementales y las runas se eligen como opciones: su CD es la de quien las tiene
  if (reserva === 'ki') return de('sab');
  if (/^opcion:.*rune/.test(id)) return de('con');
  // [5e] «The modifier of the ability increased by this feat»: la que subió; si la dote no la guarda, la mejor que pudo subir
  if (h.tipo === 'dote') {
    if (/\b(?:ability|score|spellcasting ability)\b[^.]*\b(?:increased|chose)\b|\bincreased with this feat\b/i.test(h.descripcion ?? '')) {
      const subida = subidaDe(h);
      const suyas = subida ? [subida] : /spellcasting ability/i.test(h.descripcion ?? '') ? MENTALES : CARACTERISTICAS_TODAS;
      return Math.max(...suyas.map(de));
    }
    return hj.conjuros?.cd.total ?? Math.max(...MENTALES.map(de));
  }
  return hj.conjuros?.cd.total;
}

const ACCION: Record<string, string> = { 'Acción': 'acción', 'Acción adicional': 'acción adicional', 'Reacción': 'reacción' };

/** Los números que necesitan las reglas de efectosRasgo.ts. */
const contextoRasgo = (e: Estado, x: Contexto, sup?: string): ContextoRasgo => ({
  e, p: x.p, ed: x.ed, nivel: x.nivel, pb: bonoCompetencia(nivelTotal(x.p)), hj: x.hj, compendioId: x.h.compendioId, ...(x.h.tipo === 'dote' ? { subida: subidaDe(x.h), resistencias: [...(x.h.modificadores ?? []).filter((m) => !sustituidoEnDote(x.h, m)), ...modsElegidosDote(x.h)].filter((m) => m.objetivo === 'resistencia').flatMap((m) => m.texto ?? []) } : {}),
  marcial: dadoMonje(Math.max(1, nivelClase(x.p, /monje|monk/)), x.ed).replace(/^1/, ''), inspiracion: dadoBardo(nivelClase(x.p, /bardo|bard\b/)), psi: dadoPsi(x.nivel),
  sup: (sup ?? reservaSuperioridad(x.p)?.dado ?? dadoSuperioridad(nivelClase(x.p, /guerrero|fighter/))).replace(/^1/, ''), texto: `${x.h.nombre}\n${x.h.descripcion ?? ''}`,
});

/** Lo que añade a una maniobra elegida desde Superioridad en combate la regla de su nombre: su efecto, sus PV temporales… */
export function parcheDeRasgo(e: Estado, p: Personaje, h: HabilidadPj, sup?: string): Partial<OpcionRasgo> {
  const x = contexto(e, p, h);
  const puesto = reglaEfecto(h.nombre, x.ed)?.pon(contextoRasgo(e, x, sup));
  return Array.isArray(puesto) ? {} : puesto ?? {};
}

/**
 * «You can use a bonus action to make a melee attack», «make two Unarmed Strikes as a Bonus Action»: cuántos ataques da con
 * su acción adicional o su reacción. Los de otro (el familiar, el aliado que ordena atacar) no son suyos.
 */
const ATACA = /\byou can (?:use|take|expend|spend|make|also make|immediately)\b[^.]*?\bmake (one|a|an|two)(?: [\w-]+){0,5}? (?<!spell )(?:attack(?!s? roll against you)|unarmed strike)s?\b/i;
/** «As a Bonus Action, you can make one attack with a weapon» (War Priest de 2024). */
const ADICIONAL_ATACA = /\bas a (?:bonus action|reaction), you can make (one|two)(?: [\w-]+){0,5}? (?:attack|unarmed strike)s?\b/i;
const ATACA_YA = /\byou can (?:also |immediately )?make (one|a|an|two)(?: [\w-]+){0,5}? (?:attack|unarmed strike)s?\b[^.]*?\b(?:bonus action|reaction)\b/i;
export function ataquesQueDa(u: Pick<UsoTexto, 'coste' | 'parrafo'>): number | undefined {
  if (!u.coste || !/adicional|reacci/i.test(u.coste)) return undefined;
  for (const f of u.parrafo.split(/(?<=\.)\s+/)) {
    if (!/bonus action|reaction/i.test(f) || /\b(?:companion|familiar|ally|allies|mount) (?:can|to)\b/i.test(f)) continue;
    const m = f.match(ATACA) ?? f.match(ATACA_YA) ?? f.match(ADICIONAL_ATACA);
    if (m) return /two/i.test(m[1]) ? 2 : 1;
  }
  return undefined;
}

/** Lo que hace aunque su texto no lleve dados: da ataques o teletransporta. */
function lemaDeTexto(u: UsoTexto, h: HabilidadPj): string {
  const con = u.coste ? ` con tu ${ACCION[u.coste]}` : '', n = ataquesQueDa(u);
  if (n) return `${n > 1 ? `${n} ataques` : 'Un ataque'}${con}`;
  const salto = teletransporteDe(h.nombre, h.descripcion);
  return salto ? `${salto.objetivo ? 'Teletransportas a otro' : 'Te teletransportas'} hasta ${salto.pies} pies${con}` : '';
}

export function recetaTexto(e: Estado, p: Personaje, h: HabilidadPj, receta: Buscador): RecetaRasgo | null {
  // Lo que alguien le puso a mano (dados, salvación) manda; los de «al usarlo, elige» tienen su ventana (opcionesUso.ts)
  if ((h.tiradas?.length || h.salvacion || reglaUsoDe(h)) && !reglaEfecto(h.nombre, edicionPj(e, p))) return null;
  const x = contexto(e, p, h);
  const deDados = recetaDados(h, x);
  if (deDados) return deDados;
  const cr = contextoRasgo(e, x);
  const u = usoDe(h);
  // Los que traen un compañero dicen ellos sus usos: el texto mezcla los de traerlo con los de mandarle
  if (!u || reglaCompanero(h.nombre, x.ed)?.usos) {
    // «Once per day when you finish a short rest»: el texto no dice sus usos de forma que se lean, pero su regla sí
    const regla = reglaEfecto(h.nombre, x.ed);
    if (!regla?.usos) return null;
    const suyos = regla.usos(cr);
    return conEfectoDeRasgo({ id: 'texto', objetivos: 'yo', lema: '', usos: suyos, ...(suyos ? { unidad: 'usos' } : { sinUso: true }), opciones: [{ id: 'usar', texto: h.nombre, lema: '', objetivos: 'yo', descripcion: h.descripcion?.split(/\n+/)[0] }] }, h.nombre, cr);
  }

  const suya = usosDeDote(h, x.ed, cr);
  const usos = suya !== undefined ? suya : usosDeTexto(u, x) ?? reglaEfecto(h.nombre, x.ed)?.usos?.(cr) ?? null;
  const quedan = h.usos ?? h.usosMax ?? usos?.max ?? null;
  let paga: RecetaRasgo['paga'];
  let pagaForma: number | undefined;
  if (u.paga && (!u.paga.siAgotado || quedan === 0)) {
    if (u.paga.reserva === 'forma') { if (nivelDruida(p) >= 2) pagaForma = usosFormaDe(e, p); }
    else {
      const r = reservaDe(e, p, u.paga.reserva, receta);
      if (r) paga = { ...r, coste: u.paga.n, unidad: nombreReserva(u.paga.reserva, 2, x.ed), ...(u.paga.siAgotado ? { enVezDeUso: true as const } : {}) };
    }
  }

  const c = u.dados ? calcular(u.dados.cantidad, x) : undefined;
  const dados = c ? formulaDe(c) : undefined;
  const temporales = u.dados?.tipo === 'temporales';
  const tipoDados = u.dados?.tipo === 'dano' ? 'dano' as const : u.dados?.tipo === 'curacion' ? 'curacion' as const : 'otra' as const;
  const cd = u.salvacion ? cdDe(u.salvacion, x, h, u.paga?.reserva) : undefined;
  // Con salvación, la tarjeta va contra criaturas; una cura o PV temporales van a quien diga
  const objetivos = u.salvacion && tipoDados !== 'curacion' && !temporales ? 'enemigo' as const : u.dados?.aQuien ?? 'yo' as const;
  const gasto = u.paga && (paga || pagaForma != null) ? `gasta ${u.paga.libre ? 'los que elijas de tus' : u.paga.n} ${nombreReserva(u.paga.reserva, u.paga.libre ? 2 : u.paga.n, x.ed)}` : '';
  const lema = [
    dados ? `${dados}${u.dados!.etiqueta ? ` ${u.dados!.etiqueta}` : ''}${temporales ? ' PV temporales' : tipoDados === 'curacion' ? ' de curación' : tipoDados === 'dano' ? '' : ' menos de daño'}` : '',
    u.salvacion ? `salvación de ${ABREV_CAR[u.salvacion.car]}${cd != null ? ` CD ${cd}` : ''}${u.salvacion.condicion ? ` o ${u.salvacion.condicion}` : ''}` : '',
    gasto,
  ].filter(Boolean).join('; ') || lemaDeTexto(u, h) || (u.coste ? `Gasta su ${ACCION[u.coste]}${usos ? ' y un uso' : ''} y deja su texto en el registro` : 'Gasta un uso y deja su texto en el registro');
  const opcion: OpcionRasgo = {
    id: 'usar', texto: h.nombre, lema: lema.charAt(0).toUpperCase() + lema.slice(1), objetivos,
    // Un rasgo de raza ya es solo su texto: entero, y no el párrafo que cuenta los usos
    descripcion: h.tipo === 'raza' ? h.descripcion : u.parrafo,
    ...(u.paga?.libre && (paga || pagaForma != null) ? { libre: true } : u.paga && (paga || pagaForma != null) ? { coste: u.paga.n } : {}),
    ...(dados ? { dados, tipoDados, ...(temporales ? { temporales: true, etiqueta: 'PV temporales' } : u.dados!.tipo === 'reduce' ? { etiqueta: 'Reduce el daño' } : u.dados!.etiqueta ? { etiqueta: u.dados!.etiqueta } : {}) } : {}),
    ...(u.salvacion && objetivos === 'enemigo' ? {
      salvacion: { car: u.salvacion.car, ...(cd != null ? { cd } : {}), exito: u.salvacion.mitad ? 'mitad de daño' : 'no le afecta' },
      ...(u.salvacion.condicion ? { condicion: u.salvacion.condicion } : {}), ...(u.salvacion.varias ? { varias: true } : {}),
    } : {}),
    ...(u.espacio ? { conEspacio: true } : {}), ...(ataquesQueDa(u) ? { ataques: ataquesQueDa(u) } : {}),
  };
  return conEfectoDeRasgo({
    id: 'texto', objetivos, lema: opcion.lema, usos, opciones: [opcion], ...(/ su texto en el registro$/.test(lema) ? { soloTexto: true } : {}),
    // Sin usos ni reserva (Acción astuta, Contragolpe…): solo gasta su acción
    ...(!usos && !paga && pagaForma == null && h.usosMax == null ? { sinUso: true } : {}),
    ...(usos ? { unidad: 'usos' } : {}), ...(paga ? { paga } : {}), ...(pagaForma != null ? { pagaForma } : {}),
  }, h.nombre, cr, gasto);
}

/**
 * Va a una sola criatura y no hay nada más que elegir: se pulsa en el mapa, sin ventana (una marca, una maniobra con su
 * salvación, una cura o una inspiración a un compañero). null si hay que elegir algo más.
 */
export function objetivoUnico(r: RecetaRasgo): 'enemigo' | 'aliado' | 'otro' | null {
  const [o, ...mas] = r.opciones ?? [];
  if (mas.length || r.activo || r.reserva || r.cura || r.castigo || r.costeVeneno != null) return null;
  // Inspiración bárdica: la receta entera va a un compañero, sin opciones
  if (!o) return r.objetivos === 'aliado' || r.objetivos === 'otro' ? r.objetivos : null;
  if (o.trae || o.libre || o.conEspacio || o.varios || o.varias || o.accion) return null;
  if (o.objetivos === 'enemigo') return o.marca || o.salvacion?.cd != null ? 'enemigo' : null;
  return o.objetivos === 'aliado' || o.objetivos === 'otro' ? o.objetivos : null;
}

/** Se usa con un clic: no hay a quién ni cuánto elegir. */
export const usoDirecto = (r: RecetaRasgo) => (r.id === 'texto' || r.id === 'caparazon' || r.id === 'revelacion') && r.objetivos === 'yo' && !r.activo && !r.opciones?.some((o) => o.trae || o.libre || o.conEspacio) && r.opciones?.length === 1;
