// Bajar de nivel y cambiar lo que se eligió en uno anterior. Cada nivel subido con el compendio guarda qué se eligió y qué
// dejó en la ficha (`Personaje.niveles`, progresion.ts): bajarlo es quitar justo eso, y rehacerlo es bajar hasta él, elegir
// otra cosa y volver a subir los de después con lo que ya tenían. Un personaje de antes no lo guarda: se quita lo que el
// compendio dice que da ese nivel y el resto lo marca quien lo baja. Puro.

import { hoja } from './hoja';
import { ajustarUsosPorNivel } from './rasgosAuto';
import { nivelDeConjuro } from './conjuros';
import { conTrucoDeNota } from './conjurosRasgo';
import { conjurosQueDan } from './conjurosSubclase';
import { sinGratisDe } from './conjurosGratis';
import { sinConjurosDeMasNivel } from './conjurosOtorgados';
import { conCarOrigen, gananciaDeNivel, entradaDe, idRasgoClase, nivelEnFicha, type Catalogo, type DecisionesNivel, type NivelGanado } from './progresion';
import { modificador, nivelTotal } from './reglas';
import { claseDelCompendio, idRasgoSubclase } from './subclases';
import { conTamanoDeNivel } from './usosRaza';
import type { EntradaClase } from './compendio';
import type { Estado, HabilidadPj, Personaje } from './tipos';

const claseDe = (cat: Catalogo, id: string) => cat.clases.find((c) => c.id === id);

/**
 * Los niveles guardados que siguen siendo verdad: los últimos, seguidos, que casan con los niveles de la ficha. Si alguien
 * cambió el nivel a mano por el camino, los de antes ya no valen para deshacer.
 */
export function nivelesGuardados(p: Personaje, cat: Catalogo): NivelGanado[] {
  const queda = new Map<string, number>();
  const buenos: NivelGanado[] = [];
  for (const n of [...(p.niveles ?? [])].reverse()) {
    const clase = claseDe(cat, n.claseId);
    const actual = queda.get(n.claseId) ?? (clase && entradaDe(p, clase)?.nivel) ?? 0;
    if (!clase || actual !== n.nivel) break;
    queda.set(n.claseId, n.nivel - 1);
    buenos.unshift(n);
  }
  return buenos;
}

export interface Bajada {
  clase: EntradaClase;
  nivel: number;
  pv: number;
  /** Lo que se quita seguro. */
  quita: HabilidadPj[];
  /** Lo que ese nivel daba a elegir y no se sabe cuál es (personajes de antes, o un conjuro cambiado después). */
  dudosos: HabilidadPj[];
  /** Cuántos de los dudosos son de ese nivel. */
  cuantos: number;
  subclase: boolean;
  registro?: NivelGanado;
}

/** Qué se va al bajar un nivel: el último guardado o, si no lo hay, el de la clase que se diga. null si ya es nivel 1. */
export function bajadaDe(p: Personaje, cat: Catalogo, claseId?: string): Bajada | null {
  if (nivelTotal(p) <= 1) return null;
  const guardado = nivelesGuardados(p, cat).at(-1);
  const habs = p.habilidades ?? [];
  if (guardado && (!claseId || claseId === guardado.claseId)) {
    const ids = new Set(guardado.nuevos), quita = habs.filter((h) => ids.has(h.id));
    const faltan = guardado.nuevos.length - quita.length;
    return {
      clase: claseDe(cat, guardado.claseId)!, nivel: guardado.nivel, pv: guardado.pv, quita, registro: guardado, subclase: !!guardado.subclase,
      // Lo que se cambió después (otro conjuro en su lugar) no se sabe cuál es: se enseña lo que no dio ningún otro nivel
      dudosos: faltan ? sueltos(p, new Set((p.niveles ?? []).flatMap((n) => n.nuevos))) : [], cuantos: faltan,
    };
  }
  const suyas = p.clases.flatMap((c) => { const x = claseDelCompendio(cat.clases, c, cat.edicion); return x ? [{ x, nivel: c.nivel, subclaseId: c.subclaseId }] : []; });
  const c = suyas.find((y) => y.x.id === claseId) ?? suyas.at(-1);
  if (!c) return null;
  const sub = c.x.subclases?.find((s) => s.id === c.subclaseId);
  const eligio = !!sub && c.nivel === (c.x.nivelSubclase ?? 3);
  const suyos = new Set([
    ...(c.x.rasgos ?? []).filter((r) => r.nivel === c.nivel && !(c.x.rasgos ?? []).some((o) => o.nombre === r.nombre && o.nivel < r.nivel)).map((r) => idRasgoClase(c.x, r)),
    ...(sub?.rasgos ?? []).filter((r) => eligio || r.nivel === c.nivel).map((r) => idRasgoSubclase(sub!, r)),
  ]);
  const quita = habs.filter((h) => h.compendioId && (suyos.has(h.compendioId) || h.compendioId === `${c.x.id}:experto:${c.nivel}` || (eligio && h.compendioId.startsWith(`${sub!.id}:`))));
  const g = gananciaDeNivel(c.x, c.nivel, p);
  const deLista = g.conjuros?.modo === 'lista';
  // El Experto lleva en la ficha el nivel en que se eligió; si no aparece, se pregunta
  const pericias = g.experto && !quita.some((h) => h.origen?.endsWith(':expertise')) ? habs.filter((h) => h.origen === `${c.x.id}:expertise`) : [], faltaExperto = pericias.length > 0;
  const cuantos = (g.mejora ? 1 : 0) + g.elecciones.reduce((n, x) => n + x.nuevas, 0) + (faltaExperto ? 1 : 0) + (g.conjuros ? g.conjuros.trucos + (deLista ? 0 : g.conjuros.conjuros) : 0);
  const fuera = new Set(quita.map((h) => h.id));
  // De lo que se pudo elegir, solo lo que daba ese nivel: si no daba una dote, no se pregunta por ellas
  const opciones = new Set(g.elecciones.flatMap((x) => (x.eleccion.opciones ?? []).map((o) => o.nombre)));
  const cabe = (h: HabilidadPj) => {
    if (h.conjuro) return nivelDeConjuro(h) ? !deLista && !!g.conjuros?.conjuros && nivelDeConjuro(h) <= g.conjuros.nivelMax : !!g.conjuros?.trucos;
    return opciones.has(h.nombre) || (!!g.mejora && (h.tipo === 'dote' || !!h.compendioId?.startsWith('dote:')));
  };
  return {
    clase: c.x, nivel: c.nivel, pv: Math.max(1, c.x.dadoGolpe / 2 + 1 + modificador(p.con)), quita, subclase: eligio,
    dudosos: cuantos ? [...pericias, ...sueltos(p, fuera).filter(cabe)] : [], cuantos,
  };
}

/** Lo que alguien pudo elegir al subir: dotes, opciones y conjuros que no dio la raza, un objeto ni la clase por su cuenta. */
function sueltos(p: Personaje, ya: ReadonlySet<string>): HabilidadPj[] {
  return (p.habilidades ?? []).filter((h) => !ya.has(h.id) && !h.origen && (h.conjuro ? !h.conjuro.innato : h.tipo === 'dote' || /^opcion:|:opcion:|^dote:/.test(h.compendioId ?? '')));
}

/** La ficha sin ese nivel ni lo que su raza y sus dotes daban con él. */
const quitarNivel = (p: Personaje, cat: Catalogo, b: Bajada, otros: readonly string[]) => sinConjurosDeMasNivel(conTamanoDeNivel(sinGratisDe(p, sinDadosDeNivel(p, sinNivel(p, b, otros), cat, !!b.registro))), [...cat.razas, ...cat.dotes, ...cat.opciones], cat.conjuros);

/**
 * Los conjuros que la clase daba siempre preparados en el nivel que se baja. Con el nivel guardado, los suyos ya se han ido:
 * si queda alguno es que se había elegido antes, y vuelve a ser uno de los elegidos. Sin guardar, se van con el nivel.
 */
function sinDadosDeNivel(antes: Personaje, p: Personaje, cat: Catalogo, guardado: boolean): Personaje {
  const quedan = new Set(conjurosQueDan(cat, p).map((x) => x.id));
  const seVan = new Set(conjurosQueDan(cat, antes).map((x) => x.id).filter((id) => !quedan.has(id)));
  // El que va aparte, solo para lanzarlo gratis (Refined Reanimation), es de su rasgo y no se toca
  const suyo = (h: HabilidadPj) => (h.fuente?.tipo === 'clase' || h.fuente?.tipo === 'subclase') && !!h.conjuro && !h.origen?.includes(':gratis:') && seVan.has(h.compendioId ?? '');
  if (!p.habilidades?.some(suyo)) return p;
  const suelto = ({ origen: _o, fuente: _f, ...h }: HabilidadPj): HabilidadPj => {
    if (!h.usosGratis) return h;
    const { usosGratis: _g, usosMax: _m, usos: _u, recarga: _r, ...sin } = h;
    return sin;
  };
  return { ...p, habilidades: p.habilidades.flatMap((h) => (!suyo(h) ? [h] : guardado ? [suelto(h)] : [])) };
}

function sinNivel(p: Personaje, b: Bajada, otros: readonly string[]): Personaje {
  const fuera = new Set([...b.quita.map((h) => h.id), ...otros]);
  // Lo que cuelga de lo quitado (los conjuros de una dote) se va con ello; si la dote se cogió dos veces, lo de la otra se queda
  const queda = new Set((p.habilidades ?? []).filter((h) => !fuera.has(h.id) && !h.conjuro && h.compendioId).map((h) => h.compendioId!));
  const origenes = new Set((p.habilidades ?? []).filter((h) => fuera.has(h.id) && h.compendioId && !queda.has(h.compendioId)).map((h) => h.compendioId!));
  const de = entradaDe(p, b.clase)!;
  const clases = p.clases.flatMap((c) => {
    if (c !== de) return [c];
    if (c.nivel <= 1) return [];
    const { subclase, subclaseId, ...resto } = c;
    return [{ ...resto, nivel: c.nivel - 1, ...(b.subclase ? {} : { ...(subclase ? { subclase } : {}), ...(subclaseId ? { subclaseId } : {}) }) }];
  });
  const guardados = b.registro ? p.niveles!.slice(0, -1) : [];
  const habsMulti = new Set(b.registro?.habilidades ?? []);
  const herrMulti = new Set(b.registro?.herramientas ?? []);
  const { niveles: _n, ...sin } = p;
  return {
    ...sin, clases, pvMax: Math.max(1, p.pvMax - b.pv), ...(guardados.length ? { niveles: guardados } : {}),
    ...(habsMulti.size || herrMulti.size ? { competencias: {
      ...p.competencias,
      ...(habsMulti.size ? { habilidades: (p.competencias?.habilidades ?? []).filter((h) => !habsMulti.has(h)) } : {}),
      ...(herrMulti.size ? { herramientas: (p.competencias?.herramientas ?? []).filter((h) => !herrMulti.has(h)) } : {}),
    } } : {}),
    // Lo que en ese nivel se cambió por otra cosa vuelve a la ficha
    habilidades: [...(p.habilidades ?? []).filter((h) => !fuera.has(h.id) && !(h.origen && origenes.has(h.origen))), ...(b.registro?.quitados ?? [])],
  };
}

/** Los usos que dependen del nivel y los PV actuales, que se mueven lo mismo que el máximo de la hoja. */
function alDia(e: Estado, antes: Personaje, nuevo: Personaje): Estado {
  const r = ajustarUsosPorNivel({ ...e, personajes: e.personajes.map((x) => (x.id === nuevo.id ? nuevo : x)) }, nuevo.id);
  const p = r.personajes.find((x) => x.id === nuevo.id)!;
  const max = hoja(r, p).pvMax.total, cambio = max - hoja(e, antes).pvMax.total;
  // Bajar de nivel no tumba a nadie: quien estaba en pie se queda, como poco, con 1
  const pvActual = antes.pvActual <= 0 ? Math.min(antes.pvActual, max) : Math.min(max, Math.max(1, antes.pvActual + cambio));
  return { ...r, personajes: r.personajes.map((x) => (x.id === p.id ? { ...x, pvActual } : x)) };
}

const buscar = (e: Estado, id: string) => {
  const p = e.personajes.find((x) => x.id === id);
  if (!p) throw new Error('El personaje ya no existe');
  return p;
};

/** Baja un nivel. `otros`: lo que ha marcado quien lo baja, de lo que no se sabe a qué nivel pertenece. */
export function bajarNivel(e: Estado, personajeId: string, cat: Catalogo, claseId?: string, otros: readonly string[] = []): Estado {
  const p = buscar(e, personajeId), b = bajadaDe(p, cat, claseId);
  if (!b) throw new Error(nivelTotal(p) <= 1 ? 'Ya es nivel 1' : 'Su clase no está en el compendio de esta edición: se baja a mano en la ficha');
  return alDia(e, p, quitarNivel(p, cat, b, otros));
}

/** El personaje tal y como era antes de subir el nivel guardado `i`. */
export function antesDeNivel(p: Personaje, cat: Catalogo, i: number): Personaje {
  let r = p;
  for (let k = nivelesGuardados(p, cat).length; k > i; k--) r = quitarNivel(r, cat, bajadaDe(r, cat)!, []);
  return r;
}

/** Los que se pueden rehacer: todos los guardados menos el primero del personaje, que lo decide el creador. */
export const rehacibles = (p: Personaje, cat: Catalogo): { i: number; n: NivelGanado; total: number }[] => {
  const l = nivelesGuardados(p, cat), base = nivelTotal(p) - l.length;
  return l.map((n, i) => ({ i, n, total: base + i + 1 })).filter((x) => x.total > 1);
};

/**
 * Cambia lo elegido en el nivel guardado `i` y vuelve a subir los de después con lo que ya tenían. Lo que sale igual
 * conserva su sitio en la barra, sus usos y lo que se le haya editado. Si algo de después ya no encaja (una dote que ahora
 * se repite), lanza un error que dice en qué nivel y no cambia nada.
 */
export function rehacerNivel(e: Estado, personajeId: string, cat: Catalogo, i: number, d: DecisionesNivel, ids: () => string): Estado {
  const p = buscar(e, personajeId), guardados = nivelesGuardados(p, cat);
  const n = guardados[i];
  if (!n) throw new Error('Ese nivel no está guardado: baja de nivel hasta él y vuelve a subir');
  const base = nivelTotal(p) - guardados.length;
  const viejas = new Map<string, HabilidadPj[]>(), tenia = new Set((p.habilidades ?? []).map((h) => h.compendioId));
  // Los que otro nivel cambió por otro (cambiosNivel.ts) no están en la ficha, pero sí hay que volver a aprenderlos
  for (const h of guardados.flatMap((x) => x.quitados ?? [])) tenia.add(h.compendioId);
  // El Experto se llama igual aunque tenga otras pericias (Bardic Versatility las cambia): cuenta también lo que dice
  const clave = (h: HabilidadPj) => `${h.compendioId ?? ''}|${h.nombre}${h.origen?.endsWith(':expertise') ? `|${h.descripcion}` : ''}`;
  for (const h of p.habilidades ?? []) viejas.set(clave(h), [...(viejas.get(clave(h)) ?? []), h]);
  let r = antesDeNivel(p, cat, i);
  for (const h of r.habilidades ?? []) { const l = viejas.get(clave(h)); if (l) viejas.set(clave(h), l.filter((x) => x.id !== h.id)); }
  guardados.slice(i).forEach((x, k) => {
    const clase = claseDe(cat, x.claseId)!;
    const antes = new Set((r.habilidades ?? []).map((h) => h.id));
    let q: Personaje;
    try { q = nivelEnFicha(r, cat, clase, k ? { ...conTrucoDeNota(x.d, x.nivel, cat.conjuros), deAntes: true } : d, ids, x.nivelMax); } catch (err) {
      if (!k) throw err;
      throw new Error(`Nivel ${base + i + k + 1} (${clase.nombre} ${x.nivel}): ${(err as Error).message}`);
    }
    // Un conjuro de ese nivel que después se cambió por otro no vuelve: el que lo sustituye sigue en la ficha
    if (k) { const cambiados = new Set((x.d.conjuros ?? []).filter((id) => !tenia.has(id))); if (cambiados.size) q = { ...q, habilidades: q.habilidades!.filter((h) => antes.has(h.id) || !cambiados.has(h.compendioId ?? '')) }; }
    const cambio = new Map<string, string>();
    const habilidades = (q.habilidades ?? []).map((h) => {
      const vieja = antes.has(h.id) ? undefined : viejas.get(clave(h))?.shift();
      if (!vieja) return h;
      cambio.set(h.id, vieja.id);
      // Con otra elección dentro (la misma dote con otro reparto), manda la nueva
      return k ? vieja : { ...h, id: vieja.id, ...(vieja.usos != null ? { usos: vieja.usos } : {}), ...(vieja.preparado != null ? { preparado: vieja.preparado } : {}) };
    });
    const ultimo = q.niveles!.at(-1)!;
    r = { ...q, habilidades, niveles: [...q.niveles!.slice(0, -1), { ...ultimo, nuevos: ultimo.nuevos.map((y) => cambio.get(y) ?? y) }] };
  });
  // Los conjuros de raza de niveles posteriores vuelven con la característica elegida ahora
  return alDia(e, p, conCarOrigen(cat, r, d.carOrigen));
}

export interface CambioNumero { que: string; antes: string; ahora: string }

/** Los números que cambian al pasar a ese nivel, de la tabla de su clase: «Ataque furtivo 2d6 → 3d6», «Espacios de nivel 3».
 * Con más de una clase los espacios no salen de esta tabla, sino de la suma de todas (la foto de la ficha ya los da bien). */
export function numerosDeNivel(clase: EntradaClase, nivel: number, total: number, varias = false): CambioNumero[] {
  const r: CambioNumero[] = [];
  const pb = (n: number) => 2 + Math.floor((Math.max(1, n) - 1) / 4);
  if (total > 1 && pb(total) !== pb(total - 1)) r.push({ que: 'Competencia', antes: `+${pb(total - 1)}`, ahora: `+${pb(total)}` });
  const fila = clase.tabla?.find((f) => f.nivel === nivel), previa = clase.tabla?.find((f) => f.nivel === nivel - 1);
  clase.columnas?.forEach((que, i) => {
    if (varias && /^Espacios de nivel \d/.test(que)) return;
    const ahora = fila?.valores[i] ?? '', antes = previa?.valores[i] ?? '0';
    if (ahora && ahora !== antes && ahora !== '0' && ahora !== '—') r.push({ que, antes: enEspanol(antes || '0'), ahora: enEspanol(ahora) });
  });
  return r;
}
/** Los valores de la tabla tal como se dicen en la mesa: «2nd» es 2; «Unlimited», sin límite. */
const enEspanol = (t: string) => t.replace(/\s*ft\.?/, ' pies').replace(/^(\d)(st|nd|rd|th)$/, '$1').replace(/^unlimited$/i, 'sin límite');
