// Lo que hace solo un rasgo casero (tiposCasero.ts): sus pasivas como modificadores de la hoja, sus ataques propios, lo que
// acompaña a sus golpes, sus respuestas a tiradas y sus usos, con los números de este personaje a su nivel de ahora. Lo que
// se usa con un botón está en recetaCasera.ts. Puro y sin la hoja entera: la hoja lee de aquí.

import { datosClase } from './catalogo';
import { caracteristica, type ModActivo } from './efectos';
import { contextoDePrueba, numero, tirable, type ContextoFormula } from './formulaCasera';
import { bonoCompetencia, modificador, nivelTotal } from './reglas';
import type { Caracteristica, EfectoAtaque, HabilidadPj, MecanicaRasgo, Modificador, Personaje } from './tipos';
import type { ClaseCasera, EfectoCasero, GolpeCasero, MecanicaCasera, PasivaCasera, RasgoCasero, SubclaseCasera } from './tiposCasero';
import { DESCRIPCION_MAX } from './registro';

export const PREFIJO_CASERA = 'casera:';
export const esIdCasero = (id?: string) => !!id?.startsWith(PREFIJO_CASERA);

type ConClases = Pick<Personaje, 'clases'> & Partial<Pick<Personaje, 'clasesCaseras' | 'subclasesCaseras'>>;
type Dueno = { def: ClaseCasera | SubclaseCasera; clase?: ClaseCasera };

/** La clase o subclase casera con ese id que lleva el personaje; `clase`, la que tiene dentro a esa subclase. */
export function duenoCasero(p: ConClases, id: string | undefined): Dueno | null {
  if (!id) return null;
  for (const c of p.clasesCaseras ?? []) {
    if (c.id === id) return { def: c };
    const s = c.subclases?.find((x) => x.id === id);
    if (s) return { def: s, clase: c };
  }
  const s = p.subclasesCaseras?.find((x) => x.id === id);
  return s ? { def: s } : null;
}

/** La definición de la clase casera de una de sus clases. */
export const claseCaseraDe = (p: Partial<Pick<Personaje, 'clasesCaseras'>>, c: { casera?: string } | undefined): ClaseCasera | undefined =>
  (c?.casera ? p.clasesCaseras?.find((x) => x.id === c.casera) : undefined);

/** Lo que las reglas miran de una clase: de la casera, lo que diga ella; de las del manual, el catálogo. */
export function datosDeClase(p: Partial<Pick<Personaje, 'clasesCaseras'>>, c: Personaje['clases'][number] | undefined) {
  if (!c) return undefined;
  if (!c.casera) return datosClase(c.clase);
  const x = claseCaseraDe(p, c);
  return x && { salvaciones: x.salvaciones, dadoGolpe: x.dadoGolpe, conjuros: x.magia?.car, sinArmadura: undefined };
}

/** El nivel que cuenta para un rasgo casero: el de su clase o el de la clase de su subclase; uno suelto, el del personaje. */
export function nivelCasero(p: ConClases, dueno: string | undefined): number {
  const c = dueno ? p.clases.find((x) => x.casera === dueno || x.subclaseId === dueno) : undefined;
  return c?.nivel ?? nivelTotal(p as Personaje);
}

export function escalasDe(p: ConClases, dueno: string | undefined): Record<string, string> {
  const d = duenoCasero(p, dueno);
  return Object.fromEntries([...(d?.clase?.escalas ?? []), ...(d?.def.escalas ?? [])].map((x) => [x.clave, x.valor]));
}

const CARS: Caracteristica[] = ['fue', 'des', 'con', 'int', 'sab', 'car'];

/** Los números con los que se leen sus fórmulas. `mod`: los modificadores ya sacados; sin ellos, los de su ficha sin objetos. */
export function contextoCasero(p: Personaje, dueno: string | undefined, mod: Record<Caracteristica, number>, conjuros?: ContextoFormula['conjuros']): ContextoFormula {
  const pb = bonoCompetencia(Math.max(1, nivelTotal(p)));
  const car = conjuros ? undefined : claseCaseraDe(p, p.clases.find((c) => c.casera))?.magia?.car ?? p.caracteristicaConjuros ?? undefined;
  return {
    nivel: Math.max(1, nivelCasero(p, dueno)), nivelPj: Math.max(1, nivelTotal(p)), pb, mod, escalas: escalasDe(p, dueno),
    ...(conjuros ? { conjuros } : car ? { conjuros: { mod: mod[car], cd: 8 + pb + mod[car] } } : {}),
  };
}

export const modsDeCar = (p: Personaje, mods: ModActivo[]) => Object.fromEntries(CARS.map((k) => [k, modificador(caracteristica(p, mods, k).total)])) as Record<Caracteristica, number>;

const toca = (x: { desde?: number; hasta?: number }, c: ContextoFormula) => (x.desde ?? 1) <= c.nivel && c.nivel <= (x.hasta ?? 20);

/** Una pasiva con sus números; null si aún no le toca o su fórmula no da nada. */
export function pasivaAMod(m: PasivaCasera, c: ContextoFormula): Modificador | null {
  if (!toca(m, c)) return null;
  const { valor, dado, texto, desde: _d, objetivo, aplicaA, sumaCars, ...resto } = m;
  const comun = { ...resto, objetivo: objetivo as Modificador['objetivo'], ...(aplicaA?.length ? { aplicaA: aplicaA as Modificador['aplicaA'] } : {}), ...(sumaCars?.length ? { sumaCars } : {}) };
  // El daño adicional va como «2d6 fuego» en el texto
  if (objetivo === 'danoExtra') { const d = tirable(valor ?? dado, c); return d && d !== '0' ? { ...comun, texto: `${d}${texto ? ` ${texto}` : ''}` } : null; }
  if (dado?.trim()) { const d = tirable(dado, c); return d ? { ...comun, dado: d } : null; }
  return { ...comun, ...(valor?.trim() ? { valor: numero(valor, c) } : {}), ...(texto ? { texto } : {}) };
}

export const pasivasAMods = (l: PasivaCasera[] | undefined, c: ContextoFormula): Modificador[] => (l ?? []).flatMap((m) => pasivaAMod(m, c) ?? []);

/** Los modificadores de las pasivas de sus rasgos caseros. `base`: lo demás que cambia sus características. */
export function modsCaseros(p: Personaje, base: ModActivo[]): ModActivo[] {
  const suyos = (p.habilidades ?? []).filter((h) => h.casero?.pasivas?.length);
  // Su defensa sin armadura: 10 + DES + la que diga
  const defensas = p.clases.flatMap((c): ModActivo[] => { const x = claseCaseraDe(p, c); return x?.sinArmadura ? [{ objetivo: 'caBase', valor: 10, sumaCars: ['des', x.sinArmadura], origen: `Defensa sin armadura (${x.nombre})`, objetoId: `clase:${x.id}` }] : []; });
  if (!suyos.length) return defensas;
  // Primero lo que sube características (un +2 a Fuerza), para que lo demás cuente ya con ello
  const de = (soloCar: boolean, mods: ModActivo[]) => {
    const mod = modsDeCar(p, mods);
    return suyos.flatMap((h) => pasivasAMods(h.casero!.pasivas!.filter((x) => x.objetivo.startsWith('car:') === soloCar), contextoCasero(p, h.casero!.dueno, mod))
      .map((m): ModActivo => ({ ...m, origen: h.nombre, objetoId: `habilidad:${h.id}`, ...(h.casero!.dueno ? { nivelClase: nivelCasero(p, h.casero!.dueno) } : {}) })));
  };
  const cars = de(true, base);
  return [...defensas, ...cars, ...de(false, [...base, ...cars])];
}

/** El efecto de una acción, con sus números ya puestos. */
export function efectoAPlantilla(x: EfectoCasero, nombre: string, c: ContextoFormula) {
  const t = x.porTurno, f = t && tirable(t.formula, c);
  return {
    nombre: (x.nombre?.trim() || nombre).slice(0, 80), modificadores: pasivasAMods(x.modificadores, c), duracion: x.duracion,
    ...(x.concentracion ? { concentracion: true } : {}), ...(x.acabaAl ? { acabaAl: x.acabaAl } : {}),
    ...(t && f ? { porTurno: { momento: t.momento, formula: f, ...(t.que === 'curacion' ? { cura: true } : t.que === 'temporales' ? { temporales: true as const } : t.tipoDano ? { tipoDano: t.tipoDano } : {}) } } : {}),
  };
}

const TEXTO_CAR: Record<Caracteristica, string> = { fue: 'FUE', des: 'DES', con: 'CON', int: 'INT', sab: 'SAB', car: 'CAR' };

/** Así empieza el id de lo que un rasgo homebrew añade a un ataque: trasGolpe.ts lo deja puesto al impactar. */
export const PREFIJO_GOLPE_CASERO = 'casero:';

function golpeAEfecto(g: GolpeCasero, h: HabilidadPj, c: ContextoFormula): EfectoAtaque[] {
  if (!toca(g, c)) return [];
  const formula = tirable(g.dados, c), nombre = g.nombre?.trim() || h.nombre;
  if (!formula && !g.salvacion && !g.condicion && !g.empuje) return [];
  return [{
    id: `${PREFIJO_GOLPE_CASERO}${h.id}:${g.id}`, nombre, disparo: g.cuando, tipo: g.salvacion ? 'salvacion' : g.condicion ? 'condicion' : formula ? 'dano' : 'otro',
    ...(formula ? { formula } : {}), ...(g.tipoDano ? { etiqueta: g.tipoDano } : {}), ...(g.condicion ? { condicion: g.condicion } : {}),
    ...(g.salvacion ? { salvacion: { car: g.salvacion.car, cd: numero(g.salvacion.cd, c), ...(g.salvacion.mitad ? { mitad: true } : {}), ...(g.condicion ? { alFallar: g.condicion } : {}) } } : {}),
    ...(g.empuje ? { empuje: { pies: Math.abs(g.empuje), ...(g.empuje < 0 ? { atraer: true } : {}) } } : {}),
    ...(!formula && !g.condicion && g.salvacion ? { descripcion: `Salvación de ${TEXTO_CAR[g.salvacion.car]}` } : {}),
  }];
}

/** Lo que sus rasgos caseros añaden a un ataque con arma. */
export const golpesCaseros = (p: Personaje, mod: Record<Caracteristica, number>, distancia: boolean): EfectoAtaque[] => (p.habilidades ?? []).flatMap((h) => {
  if (!h.casero?.golpes?.length) return [];
  const c = contextoCasero(p, h.casero.dueno, mod);
  return h.casero.golpes.filter((g) => !g.con || g.con === (distancia ? 'dist' : 'cac')).flatMap((g) => golpeAEfecto(g, h, c));
});

/** Los usos y las mecánicas que la ficha guarda ya resueltos (ataques propios, respuestas): se rehacen al cambiar de nivel. */
export function rasgoAlDia(p: Personaje, h: HabilidadPj, mod: Record<Caracteristica, number>): HabilidadPj {
  const k = h.casero;
  if (!k) return h;
  const c = contextoCasero(p, k.dueno, mod);
  const mecanicas: MecanicaRasgo[] = [
    ...(k.ataques ?? []).filter((a) => toca(a, c)).map((a): MecanicaRasgo => ({
      tipo: 'arma', id: a.id, nombre: a.nombre.trim() || h.nombre, dado: tirable(a.dado, c) ?? '1', dano: a.tipoDano, cars: a.cars.length ? a.cars : ['fue'],
      ...(a.rango ? { distancia: true, rango: a.rango } : {}), ...(a.alcance && a.alcance > 5 ? { alcance: a.alcance } : {}),
    })),
    ...(k.fijas ?? []),
    ...(k.respuestas ?? []).map((r): MecanicaRasgo => ({ ...r, tipo: 'respuesta', ...(r.cantidad ? { cantidad: tirable(r.cantidad, c) ?? '0' } : {}) })),
  ];
  const max = k.usos ? Math.max(k.esRecurso ? 0 : 1, numero(k.usos.max, c)) : undefined;
  const { mecanicas: _m, ...base } = h;
  const r: HabilidadPj = { ...base, ...(mecanicas.length ? { mecanicas } : {}) };
  if (max === undefined) return r;
  if (k.vacio) return { ...r, usosMax: max, usos: Math.min(max, h.usos ?? 0), recarga: '' };
  const antes = h.usosMax ?? 0;
  return { ...r, usosMax: max, usos: Math.max(0, Math.min(max, (h.usos ?? antes) + max - antes)), recarga: k.usos!.recarga };
}

const CLAVES: (keyof MecanicaCasera)[] = ['usos', 'recurso', 'acciones', 'pasivas', 'ataques', 'golpes', 'respuestas', 'conjuros'];

/** Solo lo que hace, sin las listas vacías. */
export function mecanicaDeRasgo(r: MecanicaCasera): MecanicaCasera | undefined {
  const m = Object.fromEntries(CLAVES.flatMap((k) => { const v = r[k]; return v && (!Array.isArray(v) || v.length) ? [[k, v]] : []; })) as MecanicaCasera;
  return Object.keys(m).length ? m : undefined;
}

/** Cómo llega a la app: con un botón, solo o como nota. Un rasgo puede ser varias cosas. */
export function modoDeRasgo(r: MecanicaCasera & { coste?: string }): ('boton' | 'solo' | 'nota')[] {
  const boton = !!(r.acciones?.length || r.usos || r.recurso || r.coste), solo = !!(r.pasivas?.length || r.ataques?.length || r.golpes?.length || r.respuestas?.length || r.conjuros?.length);
  return [...(boton ? ['boton' as const] : []), ...(solo ? ['solo' as const] : []), ...(!boton && !solo ? ['nota' as const] : [])];
}

export const idCasero = (dueno: string, r: Pick<RasgoCasero, 'id'>) => `${dueno}:${r.id}`;

/** Su texto, con la línea de ambientación delante. */
export const textoDeRasgo = (r: Pick<RasgoCasero, 'sabor' | 'descripcion'>) => [r.sabor?.trim() && `«${r.sabor.trim()}»`, r.descripcion?.trim()].filter(Boolean).join('\n\n');

/** El rasgo casero como rasgo de la ficha, sin sus números (los pone `rasgoAlDia`). */
export function rasgoEnFicha(r: RasgoCasero, dueno: string | undefined, tipo: HabilidadPj['tipo'], id: string): HabilidadPj {
  const m = mecanicaDeRasgo(r), man = r.delManual, dice = textoDeRasgo(r);
  return {
    // Uno del manual se reconoce por su nombre de allí: si se le cambia, deja de hacer lo suyo
    id, nombre: r.nombre.trim().slice(0, 80) || 'Rasgo', tipo, mecanica: 'texto', ...(dice ? { descripcion: dice.slice(0, DESCRIPCION_MAX) } : {}),
    ...(man?.modificadores?.length ? { modificadores: man.modificadores } : {}), ...(man?.resistenciaVariable ? { resistenciaVariable: man.resistenciaVariable } : {}), ...(man?.mecanicas?.length ? { mecanicas: man.mecanicas } : {}),
    ...(r.coste ? { coste: r.coste } : {}), ...(r.iconoUrl ? { iconoUrl: r.iconoUrl } : {}), ...(r.icono ? { icono: r.icono } : {}),
    ...(dueno ? { compendioId: idCasero(dueno, r) } : {}), ...(m ? { casero: { ...m, ...(man?.mecanicas?.length ? { fijas: man.mecanicas } : {}), ...(dueno ? { dueno } : {}), rasgo: r.id } } : {}),
  };
}

/** Pone al día todos sus rasgos caseros. Devuelve el mismo personaje si no cambia nada. */
export function conCaserosAlDia(p: Personaje, mods: ModActivo[]): Personaje {
  if (!p.habilidades?.some((h) => h.casero)) return p;
  const mod = modsDeCar(p, mods);
  let cambia = false;
  const habilidades = p.habilidades.map((h) => {
    if (!h.casero) return h;
    const x = rasgoAlDia(p, h, mod);
    if (x.usosMax === h.usosMax && x.usos === h.usos && x.recarga === h.recarga && JSON.stringify(x.mecanicas) === JSON.stringify(h.mecanicas)) return h;
    cambia = true;
    return x;
  });
  return cambia ? { ...p, habilidades } : p;
}


/** Cuántos conjuros prepara una clase casera a ese nivel, con el modificador con que lanza. */
export function preparadosCaseros(c: ClaseCasera, nivel: number, mod: number): number {
  const x = contextoDePrueba(nivel, Object.fromEntries((c.escalas ?? []).map((y) => [y.clave, y.valor])));
  return Math.max(1, numero(c.magia?.conjuros, { ...x, mod: { ...x.mod, [c.magia!.car]: mod }, conjuros: { mod, cd: 8 + x.pb + mod } }));
}
