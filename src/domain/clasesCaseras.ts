// Clases y subclases caseras (homebrew). Se guardan en el personaje que las lleva y aquí se convierten en una entrada más
// del compendio, así que el creador, la subida de nivel, la multiclase y la ficha las tratan como a las del manual. También:
// qué falta para que una valga, cambiarla cuando ya se está jugando con ella, y copiarla de un personaje a otro. Puro.

import type { EleccionClase, EntradaClase, OpcionClase, RasgoClase, SubclaseCompendio } from './compendio';
import { espaciosMax, pacto } from './conjuros';
import type { Edicion } from './ediciones';
import { modsHabilidades } from './efectos';
import { contextoDePrueba, motivoFormula, numero, tirable } from './formulaCasera';
import type { Catalogo } from './progresion';
import { conCaserosAlDia, duenoCasero, esIdCasero, idCasero, modoDeRasgo, nivelCasero, PREFIJO_CASERA, rasgoEnFicha, textoDeRasgo } from './rasgosCaseros';
import { norm } from './texto';
import type { Estado, HabilidadPj, Personaje } from './tipos';
import type { ClaseCasera, EleccionCasera, MecanicaCasera, RasgoCasero, SubclaseCasera } from './tiposCasero';

const LIBRO = 'Homebrew';

type Azar = () => string;

export const claseCaseraVacia = (id: Azar, modo: ClaseCasera['modo'] = 'entera'): ClaseCasera => ({
  id: `${PREFIJO_CASERA}${id()}`, nombre: '', dadoGolpe: 8, principal: 'fue', salvaciones: ['fue', 'con'], modo, mejoras: [4, 8, 12, 16, 19], rasgos: [],
  competencias: { armaduras: ['ligera'], armas: ['sencillas'], herramientas: [], habilidades: { elige: 2, de: [] } },
});
export const subclaseCaseraVacia = (id: Azar, deClase?: string): SubclaseCasera => ({ id: `${PREFIJO_CASERA}${id()}`, nombre: '', rasgos: [], ...(deClase ? { deClase } : {}) });
export const rasgoCaseroVacio = (id: Azar, nivel: number): RasgoCasero => ({ id: id(), nivel, nombre: '' });

// ── A entrada del compendio ────────────────────────────────────────

const texto = (r: RasgoCasero) => textoDeRasgo(r) || (r.delManual ? 'Rasgo del manual.' : '') || modoDeRasgo(r).map((m) => ({ boton: 'Se usa desde la barra.', solo: 'Se aplica solo a la ficha.', nota: 'Rasgo homebrew sin texto.' })[m]).join(' ');
const aRasgo = (r: RasgoCasero): RasgoClase => ({ nombre: r.nombre, nivel: r.nivel, descripcion: texto(r), ...(r.delManual?.mecanicas?.length ? { mecanicas: r.delManual.mecanicas } : {}), casero: r });
const aOpcion = (r: RasgoCasero): OpcionClase => ({ nombre: r.nombre, descripcion: texto(r), fuente: LIBRO, ...(r.nivel > 1 ? { nivel: r.nivel } : {}), ...(r.iconoUrl ? { iconoUrl: r.iconoUrl } : {}), casero: r });

/** Una elección, con las opciones de la lista del manual que haya pedido además de las suyas. */
function aEleccion(x: EleccionCasera, clases: EntradaClase[]): EleccionClase {
  const deClase = x.oficial && clases.find((c) => c.ingles === x.oficial!.clase);
  const o = deClase ? [...(deClase.elecciones ?? []), ...(deClase.subclases ?? []).flatMap((s) => s.elecciones ?? [])].find((y) => y.nombre === x.oficial!.eleccion) : undefined;
  return { nombre: x.nombre, opciones: [...x.opciones.map(aOpcion), ...(o?.opciones ?? [])], tipo: o && !o.tipo.includes('texto') ? o.tipo : ['casera'], porNivel: x.porNivel };
}

const aSubclase = (s: SubclaseCasera, cat: Pick<Catalogo, 'clases' | 'edicion'>): SubclaseCompendio => ({
  id: s.id, nombre: s.nombre, corto: s.nombre, version: cat.edicion, fuente: LIBRO, libro: LIBRO, casera: true, ...(s.iconoUrl ? { iconoUrl: s.iconoUrl } : {}), ...(s.icono ? { icono: s.icono } : {}),
  ambiente: { lema: s.lema, descripcion: s.descripcion, historia: s.historia, comoSeJuega: s.comoSeJuega, preguntas: s.preguntas, imagenUrl: s.imagenUrl },
  rasgos: s.rasgos.map(aRasgo), ...(s.elecciones?.length ? { elecciones: s.elecciones.map((x) => aEleccion(x, cat.clases)) } : {}),
});

const porNivel = (formula: string | undefined, c: ClaseCasera) => Array.from({ length: 20 }, (_, i) => numero(formula, contextoDePrueba(i + 1, Object.fromEntries((c.escalas ?? []).map((x) => [x.clave, x.valor])))));

/** Las columnas de su tabla: lo que ella diga, sus recursos y los conjuros. Es la que se ve en su página y al subir de nivel. */
function tablaCasera(c: ClaseCasera, edicion: Edicion): Pick<EntradaClase, 'columnas' | 'tabla'> {
  const escalas = Object.fromEntries((c.escalas ?? []).map((x) => [x.clave, x.valor])), m = c.magia;
  const de = (f: string | undefined, n: number) => tirable(f, contextoDePrueba(n, escalas)) ?? '—';
  // Lo que depende de una característica no cabe en una tabla
  const fijo = (f?: string) => !!f?.trim() && !/(?:^|[^a-z@_])(fue|des|con|int|sab|car|conj)(?![a-z_])/i.test(f);
  // Alguien que solo tuviera esta clase: los espacios salen de la misma cuenta que en su ficha (conjuros.ts)
  const deNivel = (nivel: number) => ({ edicion, clases: [{ clase: c.nombre, nivel, casera: c.id }], clasesCaseras: [c], habilidades: [] }) as unknown as Personaje;
  const cols: { t: string; v: (n: number) => string }[] = [
    ...(c.escalas ?? []).filter((x) => fijo(x.valor)).map((x) => ({ t: x.nombre, v: (n: number) => de(x.valor, n) })),
    ...(c.recursos ?? []).filter((x) => fijo(x.max)).map((x) => ({ t: x.nombre, v: (n: number) => ((x.desde ?? 1) <= n ? de(x.max, n) : '—') })),
    ...(m && fijo(m.trucos) ? [{ t: 'Trucos', v: (n: number) => de(m.trucos, n) }] : []),
    ...(m && fijo(m.conjuros) ? [{ t: m.modo === 'conocidos' ? 'Conocidos' : 'Preparados', v: (n: number) => de(m.conjuros, n) }] : []),
    ...(m?.progresion === 'pacto' ? [{ t: 'Espacios', v: (n: number) => String(pacto(deNivel(n))?.espacios ?? '—') }, { t: 'Nivel de espacio', v: (n: number) => String(pacto(deNivel(n))?.nivel ?? '—') }] : []),
    ...(m && m.progresion !== 'pacto' ? Array.from({ length: Math.max(0, ...Array.from({ length: 20 }, (_, i) => espaciosMax(deNivel(i + 1)).length)) }, (_, i) => ({ t: `Espacios de nivel ${i + 1}`, v: (n: number) => String(espaciosMax(deNivel(n))[i] || '—') })) : []),
  ];
  return { columnas: cols.map((x) => x.t), tabla: Array.from({ length: 20 }, (_, i) => {
    const n = i + 1, rasgos = [...c.rasgos.filter((r) => r.nivel === n).map((r) => r.nombre), ...(c.mejoras.includes(n) ? ['Mejora de característica'] : []), ...(!c.sinSubclases && (c.subclases?.length || c.subclasesDe) && (c.nivelSubclase ?? 3) === n ? [c.tituloSubclase || 'Subclase'] : [])];
    return { nivel: n, competencia: Math.ceil(n / 4) + 1, rasgos, valores: cols.map((x) => x.v(n)) };
  }) };
}

export function aEntradaClase(c: ClaseCasera, cat: Pick<Catalogo, 'clases' | 'edicion'>): EntradaClase {
  const m = c.magia, cuantos = m?.conjuros ? porNivel(m.conjuros, c) : undefined;
  return {
    id: c.id, categoria: 'clase', version: cat.edicion, nombre: c.nombre, ingles: LIBRO, descripcion: c.descripcion ?? '', fuente: LIBRO, libro: LIBRO, casera: c,
    ...(c.iconoUrl ? { iconoUrl: c.iconoUrl } : {}),
    dadoGolpe: c.dadoGolpe, principal: c.principal, salvaciones: c.salvaciones,
    competencias: { ...c.competencias, habilidades: c.competencias.habilidades as NonNullable<EntradaClase['competencias']>['habilidades'] },
    ...(c.copiaDe ? { reglasDe: c.copiaDe } : {}), ...(c.equipoComo ? { equipoDe: cat.clases.find((x) => !x.casera && x.ingles === c.equipoComo)?.id } : {}),
    ...(c.sinSubclases ? {} : { nivelSubclase: c.nivelSubclase ?? 3 }), ...(c.tituloSubclase ? { tituloSubclase: c.tituloSubclase } : {}),
    rasgos: [...c.rasgos.map(aRasgo), ...c.mejoras.map((nivel): RasgoClase => ({ nombre: 'Mejora de característica', nivel, descripcion: 'Mejora una característica o elige una dote.', mejora: true }))].sort((a, b) => a.nivel - b.nivel),
    subclases: c.sinSubclases ? [] : [...(c.subclases ?? []).map((s) => aSubclase(s, cat)), ...(c.subclasesDe ? cat.clases.find((x) => !x.casera && x.ingles === c.subclasesDe)?.subclases?.filter((s) => !s.casera) ?? [] : [])],
    ...tablaCasera(c, cat.edicion), elecciones: (c.elecciones ?? []).map((x) => aEleccion(x, cat.clases)),
    ...(m ? { conjuros: {
      caracteristica: m.car, progresion: m.progresion, ...(m.progresion === 'propia' ? { espacios: m.espacios ?? [] } : {}), ...(m.trucos ? { trucos: porNivel(m.trucos, c) } : {}),
      ...((m.modo === 'preparados' || m.modo === 'libro') && cuantos ? { preparados: cuantos } : m.modo === 'conocidos' && cuantos ? { conocidos: cuantos } : {}),
    } } : {}),
  } as EntradaClase;
}

type ConCaseras = Partial<Pick<Personaje, 'clasesCaseras' | 'subclasesCaseras'>>;

/** El compendio con las clases y subclases caseras de un personaje (o del que se está creando). */
export function conCaseras(cat: Catalogo, p: ConCaseras | undefined): Catalogo {
  const clases = p?.clasesCaseras ?? [], subs = p?.subclasesCaseras ?? [];
  if (!clases.length && !subs.length) return cat;
  const oficiales = subs.length ? cat.clases.map((c) => { const suyas = subs.filter((s) => s.deClase === c.ingles); return suyas.length ? { ...c, subclases: [...(c.subclases ?? []), ...suyas.map((s) => aSubclase(s, cat))] } : c; }) : cat.clases;
  const conMagia = clases.filter((c) => c.magia);
  return {
    ...cat, clases: [...oficiales, ...clases.map((c) => aEntradaClase(c, cat))],
    // Su lista de conjuros: las del manual que haya dicho, más y menos los sueltos
    conjuros: !conMagia.length ? cat.conjuros : cat.conjuros.map((x) => {
      const de = conMagia.filter(({ magia: m }) => !m!.menos?.includes(x.id) && (m!.mas?.includes(x.id) || m!.listas.some((l) => x.clases.includes(l)))).map((c) => c.nombre);
      return de.length ? { ...x, clases: [...x.clases, ...de] } : x;
    }),
  };
}

// ── Lo que falta para que valga ────────────────────────────────────

const motivoLista = <T,>(l: T[] | undefined, f: (x: T) => string | null) => { for (const x of l ?? []) { const m = f(x); if (m) return m; } return null; };

/** Por qué no se puede guardar ese rasgo, o null. `escalas`: las de su clase. `recursos`: los ids de los suyos. */
export function motivoRasgoCasero(r: MecanicaCasera & { nombre: string }, escalas: Record<string, string> = {}, recursos: string[] = []): string | null {
  const n = r.nombre.trim();
  if (!n) return 'Ponle un nombre al rasgo';
  const f = (v: string | undefined, que: string, solo?: 'numero') => { const m = motivoFormula(v, escalas, solo); return m ? `${n}, ${que}: ${m}` : null; };
  const opcional = (v: string | undefined, que: string, solo?: 'numero') => (v?.trim() ? f(v, que, solo) : null);
  const pasiva = (m: NonNullable<MecanicaCasera['pasivas']>[number]) => (m.objetivo === 'danoExtra' ? f(m.valor ?? m.dado, 'el daño adicional') : opcional(m.valor, 'un modificador', 'numero') ?? opcional(m.dado, 'un modificador'));
  const recurso = (id: string) => (id.startsWith('oficial:') || recursos.includes(id) ? null : `${n}: el recurso con el que se paga ya no existe`);
  return (r.usos ? f(r.usos.max, 'los usos', 'numero') : null) ?? (r.recurso ? recurso(r.recurso.id) : null) ?? motivoLista(r.pasivas, pasiva)
    ?? motivoLista(r.acciones, (a) => opcional(a.dados, 'los dados') ?? opcional(a.cuantos, 'a cuántos', 'numero') ?? (a.salvacion ? f(a.salvacion.cd, 'la CD', 'numero') : null) ?? opcional(a.mueve, 'los pies que mueve', 'numero') ?? opcional(a.ataques, 'los ataques', 'numero')
      ?? (a.porPunto && !/^1?d(4|6|8|10|12|20)$/.test(a.porPunto.dado) ? `${n}: el dado por punto es «d6», «d8»…` : null) ?? (a.efecto?.porTurno ? f(a.efecto.porTurno.formula, 'lo de cada turno') : null) ?? motivoLista(a.efecto?.modificadores, pasiva)
      ?? (a.repone ? recurso(a.repone.recurso) ?? f(a.repone.cantidad, 'lo que repone', 'numero') : null))
    ?? motivoLista(r.ataques, (a) => f(a.dado, `el ataque ${a.nombre}`.trim()))
    ?? motivoLista(r.golpes, (g) => opcional(g.dados, 'lo que hace al golpear') ?? (g.salvacion ? f(g.salvacion.cd, 'la CD', 'numero') : null))
    ?? motivoLista(r.respuestas, (x) => (['sumar', 'restar', 'valor'].includes(x.pieza) ? f(x.cantidad, 'la respuesta') : null))
    ?? motivoLista(r.conjuros, (x) => (x.modo === 'usos' ? f(x.usos, x.nombre, 'numero') : null));
}

type ConPartes = ClaseCasera | SubclaseCasera;

/** Lo que falta en una clase o subclase, en frases. Vacío: vale. `otras`: los nombres que ya están cogidos. */
export function faltaEnCasera(c: ConPartes, otras: string[] = [], de?: ClaseCasera): string[] {
  const r: string[] = [], n = norm(c.nombre), esClase = 'dadoGolpe' in c;
  if (!n) r.push(esClase ? 'Ponle un nombre a la clase' : 'Ponle un nombre a la subclase');
  else if (otras.some((x) => norm(x) === n)) r.push(`Ya hay otra que se llama ${c.nombre.trim()}`);
  const escalas = Object.fromEntries([...(de?.escalas ?? []), ...(c.escalas ?? [])].map((x) => [x.clave, x.valor]));
  const recursos = [...(de?.recursos ?? []), ...(c.recursos ?? [])].map((x) => x.id);
  // Un rasgo suyo que lo recupera también sirve para llenarlo
  const todoTexto = JSON.stringify([c, de]), repone = (id: string) => todoTexto.includes(`"repone":{"recurso":"${id}"`);
  for (const x of c.escalas ?? []) { const m = !/^[a-z][a-z0-9_]*$/.test(x.clave) ? 'necesita un nombre' : motivoFormula(x.valor, escalas); if (m) r.push(`Tabla, ${x.nombre || 'una columna'}: ${m}`); }
  for (const x of c.recursos ?? []) { const m = !x.nombre.trim() ? 'necesita un nombre' : motivoFormula(x.max, escalas, 'numero') ?? motivoLista(x.gana, (g) => motivoFormula(g.cuanto, escalas, 'numero')) ?? (x.vacio && !x.gana?.length && !repone(x.id) ? 'empieza vacío y nada lo llena' : null); if (m) r.push(`Recurso ${x.nombre}: ${m}`); }
  const vistos = new Set<string>();
  for (const x of c.rasgos) {
    const m = motivoRasgoCasero(x, escalas, recursos); if (m) r.push(m);
    if (!(x.nivel >= 1 && x.nivel <= 20)) r.push(`${x.nombre}: el nivel va de 1 a 20`);
    const k = `${norm(x.nombre)}|${x.nivel}`; if (x.nombre.trim() && vistos.has(k)) r.push(`${x.nombre} está dos veces en el nivel ${x.nivel}`); vistos.add(k);
  }
  for (const x of c.elecciones ?? []) {
    const max = Math.max(0, ...Object.values(x.porNivel));
    if (!x.nombre.trim()) r.push('Una elección necesita un nombre');
    else if (!max) r.push(`${x.nombre}: di a qué nivel se elige`);
    else if (!x.oficial && x.opciones.length < max) r.push(`${x.nombre}: pide elegir ${max} y solo tiene ${x.opciones.length}`);
    for (const o of x.opciones) { const m = motivoRasgoCasero(o, escalas, recursos); if (m) r.push(m); }
    if (new Set(x.opciones.map((o) => norm(o.nombre))).size < x.opciones.length) r.push(`${x.nombre}: hay dos opciones con el mismo nombre`);
  }
  if (!esClase) return r;
  if (c.magia) {
    if (!c.magia.listas.length && !c.magia.mas?.length) r.push('Conjuros: elige de qué lista los saca');
    for (const [v, que] of [[c.magia.trucos, 'los trucos'], [c.magia.conjuros, 'cuántos conjuros']] as const) if (v?.trim()) { const m = motivoFormula(v, escalas, 'numero'); if (m) r.push(`Conjuros, ${que}: ${m}`); }
    if (c.magia.modo !== 'lista' && !c.magia.conjuros?.trim()) r.push('Conjuros: di cuántos conoce o prepara');
    if (c.magia.progresion === 'propia' && !c.magia.espacios?.some((f) => f.some((x) => x > 0))) r.push('Conjuros: rellena la tabla de espacios');
  }
  const subs = c.subclases ?? [];
  for (const s of subs) r.push(...faltaEnCasera(s, subs.filter((x) => x !== s).map((x) => x.nombre), c).map((m) => (s.nombre ? `${s.nombre}: ${m}` : m)));
  return r;
}

// ── Lo que da además de los rasgos: sus recursos y los conjuros de sus rasgos ──

const recursosDe = (p: Personaje) => p.clases.flatMap((c) => [c.casera, c.subclaseId].flatMap((id) => {
  const d = duenoCasero(p, id), nivel = nivelCasero(p, id);
  return (d?.def.recursos ?? []).map((r) => ({ r, dueno: d!.def.id, nivel }));
}));

/**
 * Pone en la ficha los recursos de sus clases caseras (con su contador) y los conjuros que dan sus rasgos caseros, quita los
 * que ya no tocan y deja los números de todo al nivel de ahora.
 */
export function conCaserasAlDia(cat: Pick<Catalogo, 'conjuros'>, p0: Personaje, ids: () => string): Personaje {
  if (!p0.habilidades?.some((h) => h.casero || esIdCasero(h.origen)) && !p0.clasesCaseras?.length && !p0.subclasesCaseras?.length) return p0;
  let p = p0;
  const tocan = recursosDe(p).filter((x) => (x.r.desde ?? 1) <= x.nivel);
  const vale = new Set(tocan.map((x) => `${x.dueno}:recurso:${x.r.id}`));
  let habs = (p.habilidades ?? []).filter((h) => !h.casero?.esRecurso || vale.has(h.compendioId ?? ''));
  for (const { r, dueno } of tocan) {
    const id = `${dueno}:recurso:${r.id}`;
    const datos: Partial<HabilidadPj> = { nombre: r.nombre.slice(0, 80), iconoUrl: r.iconoUrl, icono: r.icono, descripcion: r.descripcion, casero: { usos: { max: r.max, recarga: r.vacio ? '' : r.recarga }, dueno, esRecurso: true, rasgo: r.id, ...(r.gana?.length ? { gana: r.gana } : {}), ...(r.vacio ? { vacio: true as const } : {}) } };
    const ya = habs.findIndex((h) => h.compendioId === id);
    const nuevo = limpio({ ...(ya >= 0 ? habs[ya] : { id: ids(), tipo: 'clase', mecanica: 'texto', compendioId: id }), ...datos } as HabilidadPj);
    habs = ya >= 0 ? habs.map((h, i) => (i === ya && JSON.stringify(h) !== JSON.stringify(nuevo) ? nuevo : h)) : [...habs, nuevo];
  }
  // Los conjuros de cada rasgo: recuerdan de cuál son, para irse con él
  const deRasgos = habs.filter((h) => h.casero?.conjuros?.length).flatMap((h) => h.casero!.conjuros!.filter((x) => (x.desde ?? 1) <= nivelCasero(p, h.casero!.dueno)).map((x) => ({ x, h, origen: `${PREFIJO_CASERA}conjuro:${h.id}` })));
  habs = habs.filter((h) => !h.conjuro || !h.origen?.startsWith(`${PREFIJO_CASERA}conjuro:`) || deRasgos.some((y) => y.origen === h.origen && y.x.id === h.compendioId));
  for (const { x, h, origen } of deRasgos) {
    if (habs.some((y) => y.compendioId === x.id && y.origen === origen)) continue;
    const ficha = cat.conjuros.find((c) => c.id === x.id);
    if (!ficha) continue;
    habs = [...habs, limpio({
      id: ids(), nombre: ficha.nombre, tipo: 'conjuro', mecanica: ficha.mecanica ?? 'texto', compendioId: ficha.id, origen, descripcion: ficha.descripcion, iconoUrl: ficha.iconoUrl, tiradas: ficha.tiradas, salvacion: ficha.salvacion,
      conjuro: { ...ficha.conjuro, ...(x.modo === 'preparado' ? {} : { innato: true }) }, preparado: true,
      ...(x.modo === 'usos' ? { casero: { usos: { max: x.usos ?? '1', recarga: x.recarga ?? 'Descanso largo' }, ...(h.casero!.dueno ? { dueno: h.casero!.dueno } : {}), esRecurso: true as const, rasgo: `conjuro:${x.id}` } } : {}),
    } as HabilidadPj)];
  }
  const antes = p.habilidades ?? [];
  if (habs.length !== antes.length || habs.some((h, i) => h !== antes[i])) p = { ...p, habilidades: habs };
  return conCaserosAlDia(p, modsHabilidades(p));
}

const limpio = <T extends object>(x: T): T => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined)) as T;

// ── Cambiarla cuando ya se juega con ella ──────────────────────────

const deNivel = (c: ConPartes | undefined, hasta: number) => (c?.rasgos ?? []).filter((r) => r.nivel <= hasta);

/** El rasgo de la ficha con la definición nueva: lo que se haya cambiado a mano en la ficha se respeta. */
function rasgoCambiado(h: HabilidadPj, viejo: RasgoCasero | undefined, nuevo: RasgoCasero, dueno: string): HabilidadPj {
  const a = viejo && rasgoEnFicha(viejo, dueno, h.tipo, h.id), b = rasgoEnFicha(nuevo, dueno, h.tipo, h.id);
  const r = { ...h } as Record<string, unknown>;
  for (const k of ['nombre', 'descripcion', 'coste', 'iconoUrl', 'icono'] as const) if (!a || h[k] === a[k]) r[k] = b[k];
  r.casero = b.casero;
  // Lo que ponía su mecánica de antes se va con ella
  if (viejo?.usos && !nuevo.usos) for (const k of ['usos', 'usosMax', 'recarga']) delete r[k];
  if (!b.casero) delete r.mecanicas;
  for (const k of ['mecanicas', 'modificadores', 'resistenciaVariable'] as const) if (b[k]) r[k] = b[k]; else if (viejo?.delManual?.[k]) delete r[k];
  return limpio(r) as unknown as HabilidadPj;
}

/**
 * Guarda una clase o subclase casera en un personaje. Si ya la lleva, sus rasgos se ponen al día: los que cambian, cambian en
 * la ficha; los de niveles ya pasados que son nuevos, entran; y los que se quitan, salen. Lo elegido no se toca, y los PV solo si cambia el dado de golpe.
 */
export function guardarCasera(cat: Pick<Catalogo, 'conjuros'>, p: Personaje, nueva: ClaseCasera | SubclaseCasera, ids: () => string): Personaje {
  const esClase = 'dadoGolpe' in nueva, clave = esClase ? 'clasesCaseras' : 'subclasesCaseras';
  const lista = (p[clave] ?? []) as (ClaseCasera | SubclaseCasera)[];
  const vieja = lista.find((x) => x.id === nueva.id);
  const otra = vieja ? lista.map((x) => (x === vieja ? nueva : x)) : [...lista, nueva];
  let r = { ...p, [clave]: otra } as Personaje;
  r = { ...r, clases: r.clases.map((c) => {
    if (esClase && c.casera === nueva.id) {
      const sub = nueva.subclases?.find((s) => s.id === c.subclaseId);
      return limpio({ ...c, clase: nueva.nombre, cuentaComo: nueva.cuentaComo, ...(sub ? { subclase: sub.nombre } : {}) });
    }
    return c.subclaseId === nueva.id ? { ...c, subclase: nueva.nombre } : c;
  }) };
  const partes = (c: ClaseCasera | SubclaseCasera | undefined): ConPartes[] => (!c ? [] : 'dadoGolpe' in c ? [c, ...(c.subclases ?? [])] : [c]);
  const viejas = new Map(partes(vieja).map((x) => [x.id, x])), nuevas = new Map(partes(nueva).map((x) => [x.id, x]));
  let habs = r.habilidades ?? [], niveles = r.niveles;
  for (const c of p.clases) for (const id of [c.casera, c.subclaseId]) {
    const b = id ? nuevas.get(id) : undefined, a = id ? viejas.get(id) : undefined;
    if (!b) continue;
    const quedan = deNivel(b, c.nivel), sabia = new Map(deNivel(a, 20).map((x) => [idCasero(b.id, x), x]));
    const opciones = new Map((b.elecciones ?? []).flatMap((x) => x.opciones).map((x) => [idCasero(b.id, x), x]));
    const opcionesViejas = new Map((a?.elecciones ?? []).flatMap((x) => x.opciones).map((x) => [idCasero(b.id, x), x]));
    const porId = new Map(quedan.map((x) => [idCasero(b.id, x), x]));
    habs = habs.flatMap((h) => {
      const k = h.compendioId ?? '', x = porId.get(k) ?? opciones.get(k), v = sabia.get(k) ?? opcionesViejas.get(k);
      if (!x) return sabia.has(k) ? [] : [h];
      return !v || JSON.stringify(v) !== JSON.stringify(x) ? [rasgoCambiado(h, v, x, b.id)] : [h];
    });
    const tiene = new Set(habs.map((h) => h.compendioId));
    for (const x of quedan) {
      const k = idCasero(b.id, x);
      // Uno que ya conocía y no está es que lo quitó a mano: no vuelve, salvo que ahora toque por haber bajado de nivel
      const eraSuyo = sabia.get(k);
      if (tiene.has(k) || (eraSuyo && eraSuyo.nivel <= c.nivel)) continue;
      const h = rasgoEnFicha({ ...x, descripcion: x.descripcion }, b.id, id === c.casera ? 'clase' : 'subclase', ids());
      habs = [...habs, h];
      niveles = niveles?.map((n) => (n.claseId === (c.casera ?? n.claseId) && n.nivel === x.nivel && (c.casera || n.claseId === claseDelNivel(p, c)) ? { ...n, nuevos: [...n.nuevos, h.id] } : n));
    }
  }
  r = { ...r, habilidades: habs, ...(niveles ? { niveles } : {}) };
  if (esClase && vieja && 'dadoGolpe' in vieja) r = conDadoGolpe(r, nueva.id, vieja.dadoGolpe, nueva.dadoGolpe);
  return conCaserasAlDia(cat, r, ids);
}

/**
 * Los PV al cambiar el dado de golpe de una clase con la que ya se juega: cada nivel gana o pierde lo que va de un dado al otro
 * (el primero del personaje, el dado entero; los demás, la media). Lo que se tiró se respeta, sin pasar del dado nuevo. Solo se
 * suma la diferencia, así que unos PV retocados a mano conservan el retoque.
 */
function conDadoGolpe(p: Personaje, claseId: string, antes: number, ahora: number): Personaje {
  const i = p.clases.findIndex((c) => c.casera === claseId);
  if (antes === ahora || i < 0) return p;
  const base = (dado: number, nivel: number, tirado?: number | null) => (tirado != null ? Math.min(tirado, dado) : i === 0 && nivel === 1 ? dado : dado / 2 + 1);
  let cambio = 0;
  const apuntados = new Set<number>();
  const niveles = p.niveles?.map((n) => {
    if (n.claseId !== claseId) return n;
    apuntados.add(n.nivel);
    const pv = Math.max(1, n.pv + base(ahora, n.nivel, n.d.pv) - base(antes, n.nivel, n.d.pv));
    cambio += pv - n.pv;
    return { ...n, pv, ...(n.d.pv != null ? { d: { ...n.d, pv: Math.min(n.d.pv, ahora) } } : {}) };
  });
  // De los niveles puestos a mano no se sabe si se tiró: cuentan por la media
  for (let n = 1; n <= p.clases[i].nivel; n++) if (!apuntados.has(n)) cambio += base(ahora, n) - base(antes, n);
  const pvMax = Math.max(1, p.pvMax + cambio);
  return { ...p, ...(niveles ? { niveles } : {}), pvMax, pvActual: p.pvActual > 0 ? Math.max(1, p.pvActual + pvMax - p.pvMax) : p.pvActual };
}

/**
 * Pasa una clase escrita a mano en la ficha («Cazador de sangre 5») a una casera: conserva su nivel y lo que ya tuviera, y
 * gana los rasgos de los niveles que ya ha pasado. `i`: su posición en `clases`.
 */
export function adoptarCasera(cat: Pick<Catalogo, 'conjuros'>, p: Personaje, i: number, c: ClaseCasera, ids: () => string): Personaje {
  if (!p.clases[i] || p.clases[i].casera) return p;
  return guardarCasera(cat, { ...p, clases: p.clases.map((x, j) => (j === i ? { ...x, casera: c.id } : x)), clasesCaseras: (p.clasesCaseras ?? []).filter((x) => x.id !== c.id) }, c, ids);
}

/** El id de compendio de esa clase del manual, por los niveles que ha subido con ella. */
const claseDelNivel = (p: Personaje, c: Personaje['clases'][number]) => p.niveles?.find((n) => n.d.subclaseId === c.subclaseId)?.claseId;

/** Por qué no se puede quitar de la ficha, o null. */
export const motivoQuitarCasera = (p: Personaje, id: string): string | null => {
  const c = p.clases.find((x) => x.casera === id || x.subclaseId === id);
  return c ? `${p.nombre} la está usando` : null;
};
export const quitarCasera = (p: Personaje, id: string): Personaje => {
  if (motivoQuitarCasera(p, id)) return p;
  const { clasesCaseras: c, subclasesCaseras: s, ...resto } = p;
  const cc = c?.filter((x) => x.id !== id), ss = s?.filter((x) => x.id !== id);
  return { ...resto, ...(cc?.length ? { clasesCaseras: cc } : {}), ...(ss?.length ? { subclasesCaseras: ss } : {}) };
};

// ── De unos personajes a otros ─────────────────────────────────────

/** Las que llevan los personajes de la campaña, una vez cada una, con de quién es. */
export function caserasDeLaParty(e: Pick<Estado, 'personajes'>): { clases: { c: ClaseCasera; de: string; edicion?: Edicion }[]; subclases: { c: SubclaseCasera; de: string }[] } {
  const unicas = <T extends { c: { id: string } }>(l: T[]) => l.filter((x, i) => l.findIndex((y) => y.c.id === x.c.id) === i);
  return {
    clases: unicas(e.personajes.flatMap((p) => (p.clasesCaseras ?? []).map((c) => ({ c, de: p.nombre, edicion: p.edicion })))),
    subclases: unicas(e.personajes.flatMap((p) => (p.subclasesCaseras ?? []).map((c) => ({ c, de: p.nombre })))),
  };
}

/** Una copia con ids nuevos, para partir de ella sin tocar la primera. */
export function copiaDeCasera<T extends ClaseCasera | SubclaseCasera>(c: T, id: Azar): T {
  const nuevos = new Map<string, string>();
  const viejos = [c.id, ...('subclases' in c ? (c.subclases ?? []).map((s) => s.id) : [])];
  for (const v of viejos) nuevos.set(v, `${PREFIJO_CASERA}${id()}`);
  return JSON.parse(JSON.stringify(c), (_k, v) => (typeof v === 'string' ? nuevos.get(v) ?? v : v)) as T;
}

const MARCA = 'cofre-homebrew';
export const exportarCasera = (c: ClaseCasera | SubclaseCasera) => JSON.stringify({ que: MARCA, version: 1, [('dadoGolpe' in c) ? 'clase' : 'subclase']: c });

const CARS = ['fue', 'des', 'con', 'int', 'sab', 'car'];
const esObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const textoDe = (x: unknown, max: number) => (typeof x === 'string' ? x.slice(0, max) : '');

/** Lee una clase o subclase pegada. Lanza un error si no lo es; lo que venga roto se arregla con lo de una vacía. */
export function importarCasera(t: string, id: Azar): ClaseCasera | SubclaseCasera {
  const c = leerImportada(t, id);
  // Lo que venga mal por dentro (una fórmula que no es un texto…) no llega a la ficha
  try { faltaEnCasera(c); } catch { throw new Error('Viene rota: vuelve a exportarla'); }
  return c;
}

/** Lo que siempre es texto, fórmulas incluidas: con otra cosa ahí la ficha no sabría pintarse. */
const DE_TEXTO = new Set(['nombre', 'descripcion', 'iconoUrl', 'icono', 'dados', 'valor', 'cd', 'dado', 'max', 'clave', 'etiqueta', 'cantidad', 'texto', 'color', 'lema', 'sabor', 'historia', 'comoSeJuega', 'imagenUrl', 'cuanto', 'cuentaComo', 'subclasesDe', 'copiaDe', 'equipoComo', 'tituloSubclase']);

const textos = (l: unknown, max = 60) => (Array.isArray(l) ? l.filter((y): y is string => typeof y === 'string').map((y) => y.slice(0, max)) : []);

function leerImportada(t: string, id: Azar): ClaseCasera | SubclaseCasera {
  if (t.length > 2_000_000) throw new Error('Es demasiado grande');
  let x: unknown;
  let roto = false;
  try { x = JSON.parse(t.trim(), (k, v) => { roto ||= DE_TEXTO.has(k) && typeof v !== 'string'; return v; }); } catch { throw new Error('No es una clase exportada desde aquí'); }
  if (!esObj(x) || x.que !== MARCA || !(esObj(x.clase) || esObj(x.subclase))) throw new Error('No es una clase exportada desde aquí');
  if (roto) throw new Error('Viene rota: vuelve a exportarla');
  const conListas = (o: Record<string, unknown>) => ({
    ...o, nombre: textoDe(o.nombre, 60), ...(Array.isArray(o.preguntas) ? { preguntas: textos(o.preguntas, 300) } : { preguntas: undefined }), rasgos: rasgosDe(o.rasgos, id), escalas: listaDe(o.escalas), recursos: listaDe(o.recursos),
    elecciones: listaDe(o.elecciones).map((y) => ({ ...y, id: textoDe(y.id, 40) || id(), nombre: textoDe(y.nombre, 60), porNivel: esObj(y.porNivel) ? y.porNivel : {}, opciones: rasgosDe(y.opciones, id) })),
  });
  if (esObj(x.subclase)) return copiaDeCasera({ ...subclaseCaseraVacia(id), ...conListas(x.subclase), id: 'casera:x' } as unknown as SubclaseCasera, id);
  const c = x.clase as Record<string, unknown>, base = claseCaseraVacia(id);
  const comp = esObj(c.competencias) ? c.competencias : {}, habs = esObj(comp.habilidades) ? comp.habilidades : {};
  return copiaDeCasera({
    ...base, ...conListas(c), id: 'casera:x', modo: c.modo === 'poco' ? 'poco' : 'entera', papeles: textos(c.papeles), dificultad: [1, 2, 3].includes(c.dificultad as number) ? c.dificultad : undefined,
    dadoGolpe: [4, 6, 8, 10, 12, 20].includes(c.dadoGolpe as number) ? c.dadoGolpe : base.dadoGolpe, principal: CARS.includes(c.principal as string) ? c.principal : base.principal,
    salvaciones: textos(c.salvaciones).filter((y) => CARS.includes(y)), mejoras: Array.isArray(c.mejoras) ? c.mejoras.filter((y) => Number.isInteger(y) && y >= 1 && y <= 20) : base.mejoras,
    competencias: { armaduras: textos(comp.armaduras), armas: textos(comp.armas), herramientas: textos(comp.herramientas), habilidades: { elige: Number(habs.elige) || 0, de: textos(habs.de) } },
    subclases: listaDe(c.subclases).map((s, i) => ({ ...conListas(s), id: textoDe(s.id, 60) || `casera:x${i}` })),
  } as unknown as ClaseCasera, id);
}
const listaDe = (l: unknown) => (Array.isArray(l) ? l.filter(esObj) : []);
const LISTAS = ['acciones', 'pasivas', 'ataques', 'golpes', 'respuestas', 'conjuros'];
const rasgosDe = (l: unknown, id: Azar) => listaDe(l).map((r) => ({
  ...r, id: textoDe(r.id, 40) || id(), nombre: textoDe(r.nombre, 80), nivel: Math.min(20, Math.max(1, Math.floor(Number(r.nivel) || 1))),
  ...Object.fromEntries(LISTAS.filter((k) => k in r).map((k) => [k, listaDe(r[k])])),
}));

