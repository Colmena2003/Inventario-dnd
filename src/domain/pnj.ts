// PNJ del Máster hechos con el creador de personajes: la ficha entera (raza, clase, rasgos, conjuros y equipo) sin
// que el personaje entre en la party. Se guardan aparte (store/pnj.ts) y solo los ve el Máster.
// Con `criaturaDePersonaje`, lo mismo que sale del creador se convierte en una criatura del bestiario del Máster:
// para el enemigo que es una persona (un mago renegado, un capitán de bandidos) y no una bestia.
import { CARACTERISTICAS, HABILIDADES } from './catalogo';
import { limpiarDatosPnj, motivoNombre, type DatosPnj, type PnjParaPasar } from './conocidos';
import { crearPersonajeGuiado, type Borrador } from './creador';
import { formulaConMod, mecanicaDe, tipoAccion, tiradasDe, type BonosConjuro } from './habilidades';
import { hoja } from './hoja';
import { bonosDeHoja } from './lanzamiento';
import { PREFIJO_NATURAL } from './mecanicasRasgo';
import { validarPersonaje } from './personajes';
import type { Catalogo } from './progresion';
import { conSigno } from './reglas';
import type { Criatura, Estado, HabilidadCriatura, HabilidadPj, Objeto, Personaje, TipoHabilidad } from './tipos';

const TIPO_CRIATURA: Record<NonNullable<ReturnType<typeof tipoAccion>>, TipoHabilidad> = { accion: 'accion', adicional: 'accion', reaccion: 'reaccion' };

/**
 * Un rasgo de la ficha como habilidad de criatura, con sus tiradas, su salvación y sus efectos. Lo que dependía de la
 * hoja del personaje (su ataque, su CD y su modificador de conjuros) queda ya sumado: la criatura no tiene hoja.
 */
export function rasgoACriatura(r: HabilidadPj, id: string, bonos: BonosConjuro): HabilidadCriatura {
  const mecanica = mecanicaDe(r);
  const accion = tipoAccion(r.coste);
  const tiradas = tiradasDe(r).map(({ bonoConjuros, modConjuros, ...t }) => {
    let formula = formulaConMod({ formula: t.formula, modConjuros }, bonos);
    if (bonoConjuros && bonos.ataque) formula = `${formula}${bonos.ataque > 0 ? '+' : '-'}${Math.abs(bonos.ataque)}`;
    return { ...t, formula };
  });
  const salvacion = mecanica === 'salvacion' && r.salvacion
    ? (({ cdConjuros, ...s }) => (cdConjuros ? { ...s, cd: bonos.cd ?? s.cd } : s))(r.salvacion)
    : undefined;
  const h: HabilidadCriatura = {
    id, tipo: accion ? TIPO_CRIATURA[accion] : 'rasgo',
    nombre: r.nombre, descripcion: r.descripcion, coste: r.coste,
    ...(mecanica !== 'texto' ? { mecanica, tiradas: tiradas.length ? tiradas : undefined, salvacion } : {}),
    ...(r.efectosAtaque?.length ? { efectosAtaque: r.efectosAtaque } : {}),
    ...(r.usosMax ? { usosMax: r.usosMax, recarga: r.recarga } : {}),
  };
  return Object.fromEntries(Object.entries(h).filter(([, v]) => v !== undefined)) as HabilidadCriatura;
}

/** Lo que el Máster sabe de un PNJ además de su ficha de juego (C-5): región, facción, relaciones, notas y lo secreto. */
export interface RegistroPnj {
  datos?: DatosPnj;
  /** Solo el Máster: no pasa nunca al registro de la party. */
  notasDm?: string;
}

/**
 * Un PNJ: hecho con el creador (`creador`, se vuelve a abrir en él con todo elegido), a mano (`mano`, en el editor de
 * fichas) o sin ficha de juego (`simple`: la tabernera de la que solo importa quién es; se le puede dar ficha después).
 */
export type FichaPnj = RegistroPnj & ({
  via: 'creador';
  nombre: string;
  personaje: Personaje;
  equipo: Objeto[];
  /** Las elecciones del creador, para volver a abrirlo con todo puesto (sin el retrato, que va en el personaje). */
  borrador: Borrador;
} | {
  via: 'mano';
  nombre: string;
  personaje: Personaje;
  /** A mano no se elige equipo: queda vacío, pero el campo está para que las dos fichas se lean igual. */
  equipo: Objeto[];
} | {
  via: 'simple';
  nombre: string;
  imagenUrl?: string;
  descripcion?: string;
});

/** La ficha de juego de un PNJ, si la tiene. */
export const juegoDe = (f: FichaPnj) => (f.via === 'simple' ? undefined : { personaje: f.personaje, equipo: f.equipo });
export const retratoDe = (f: FichaPnj) => (f.via === 'simple' ? f.imagenUrl : f.personaje.imagenUrl);
/** Su token: lo que se enseña de él si no tiene retrato. */
export const tokenDe = (f: FichaPnj) => (f.via === 'simple' ? undefined : f.personaje.tokenUrl);

/** Un PNJ sin ficha de juego, con lo que sabe el Máster. */
export function pnjSimple(nombre: string, extra: { imagenUrl?: string; descripcion?: string } & RegistroPnj = {}): { ficha: FichaPnj } | { motivo: string } {
  const motivo = motivoNombre(nombre);
  if (motivo) return { motivo };
  const { imagenUrl, descripcion, ...registro } = extra;
  return { ficha: limpiarRegistro({ via: 'simple', nombre: nombre.trim(), ...(imagenUrl ? { imagenUrl } : {}), ...(descripcion?.trim() ? { descripcion: descripcion.trim() } : {}), ...registro }) };
}

/** La ficha con el registro limpio (sin campos vacíos). */
export function limpiarRegistro<F extends FichaPnj>(f: F): F {
  const { datos, notasDm, ...resto } = f;
  const d = datos ? limpiarDatosPnj(datos) : {};
  return { ...resto, ...(Object.keys(d).length ? { datos: d } : {}), ...(notasDm?.trim() ? { notasDm: notasDm.trim() } : {}) } as F;
}

/** Conserva lo que sabe el Máster (región, relaciones, notas…) al rehacer la ficha de juego. */
export const conRegistro = <F extends FichaPnj>(f: F, de: RegistroPnj | undefined): F =>
  limpiarRegistro({ ...f, ...(de?.datos ? { datos: de.datos } : {}), ...(de?.notasDm ? { notasDm: de.notasDm } : {}) });

/** «Humano · Guerrero 5 (Campeón)»: lo que se ve de su ficha de juego, para pasarlo a la party. */
export const lineaJuego = (f: FichaPnj) => (f.via === 'simple' ? undefined : [f.personaje.raza, lineaClases(f.personaje)].filter(Boolean).join(' · ') || undefined);

/** Lo que se lleva al registro de la party (conocidos.ts, `conocidoDesdePnj`): nunca las notas secretas. */
export const pnjParaPasar = (id: string, f: FichaPnj, imagenUrl = retratoDe(f) ?? tokenDe(f)): PnjParaPasar =>
  ({ id, nombre: f.nombre, ...(imagenUrl ? { imagenUrl } : {}), ...(f.datos ?? {}), ...(lineaJuego(f) ? { juego: lineaJuego(f) } : {}) });

/** Un PNJ rellenado a mano en el editor de fichas, comprobado con las mismas reglas que un personaje de la party. */
export function pnjAMano(estado: Estado, p: Personaje, id: string): { ficha: Extract<FichaPnj, { via: 'mano' }> } | { motivo: string } {
  const personaje: Personaje = { ...p, id, nombre: p.nombre.trim() };
  // Sin los de la party: un PNJ puede llamarse como uno de ellos (el hermano gemelo, el impostor)
  const motivo = validarPersonaje({ ...estado, personajes: [] }, personaje);
  if (motivo) return { motivo };
  return { ficha: { via: 'mano', nombre: personaje.nombre, personaje, equipo: [] } };
}

/** El resultado del creador, sin tocar la party: el personaje y su equipo. */
export function personajeDelCreador(estado: Estado, borrador: Borrador, cat: Catalogo, id: string): { personaje: Personaje; equipo: Objeto[] } {
  const r = crearPersonajeGuiado(estado, borrador, cat, { id, ids: () => crypto.randomUUID(), actor: 'DM' });
  const personaje = r.personajes.find((p) => p.id === id)!;
  const equipo = r.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === id);
  return { personaje, equipo };
}

export function pnjDelCreador(estado: Estado, borrador: Borrador, cat: Catalogo, id: string): Extract<FichaPnj, { via: 'creador' }> {
  const { personaje, equipo } = personajeDelCreador(estado, borrador, cat, id);
  // El retrato se guarda una vez, dentro del personaje
  const { imagenUrl: _retrato, ...decisiones } = borrador;
  return { via: 'creador', nombre: personaje.nombre, personaje, equipo, borrador: decisiones };
}

/** Clase y nivel en una línea: «Guerrero 5 (Campeón) / Pícaro 2». */
export const lineaClases = (p: Personaje) => p.clases.map((c) => [c.clase, c.nivel, c.subclase && `(${c.subclase})`].filter(Boolean).join(' ')).join(' / ');

const lista = (xs: string[]) => (xs.length ? xs.join(', ') : undefined);

/**
 * La ficha de bestiario de un personaje: CA, PV, velocidad, características, salvaciones y habilidades en las que es
 * competente, sentidos y defensas, sus ataques como acciones, sus rasgos y conjuros, y lo que lleva equipado como botín.
 * Todo calculado con la hoja, como si fuera de la party. Va al bestiario del Máster, agresiva y oculta a la party.
 */
export function criaturaDePersonaje(estado: Estado, p: Personaje, equipo: Objeto[]): Omit<Criatura, 'id' | 'creada' | 'actualizada'> {
  const h = hoja({ ...estado, personajes: [p], objetos: equipo }, p);
  const conId = (i: number) => `h-${p.id}-${i}`;
  const ataques: HabilidadCriatura[] = [...h.ataques, h.desarmado, ...h.naturales].map((a, i) => ({
    id: conId(i), tipo: 'accion', nombre: a.objeto.nombre,
    detalle: `${conSigno(a.bono.total)} al ataque, ${a.dano}${a.tipo ? ` ${a.tipo}` : ''}${a.objeto.id.startsWith(PREFIJO_NATURAL) && a.notas.length > 1 ? ` (${a.notas.slice(0, -1).join(', ')})` : ''}`,
  }));
  const rasgos = (p.habilidades ?? []).filter((r) => !r.conjuro);
  const conjuros = (p.habilidades ?? []).filter((r) => r.conjuro);
  const porNivel = new Map<number, string[]>();
  for (const c of conjuros) porNivel.set(c.conjuro!.nivel, [...(porNivel.get(c.conjuro!.nivel) ?? []), c.nombre]);
  const textoConjuros = [...porNivel.entries()].sort(([a], [b]) => a - b)
    .map(([n, ns]) => `${n === 0 ? 'Trucos' : `Nivel ${n}`}: ${ns.join(', ')}`).join('\n');
  const habilidades: HabilidadCriatura[] = [
    ...rasgos.map((r, i) => rasgoACriatura(r, conId(100 + i), bonosDeHoja(h, r))),
    ...(conjuros.length ? [{
      id: conId(99), tipo: 'rasgo' as const, nombre: 'Lanzamiento de conjuros',
      detalle: h.conjuros ? `CD ${h.conjuros.cd.total}, ${conSigno(h.conjuros.ataque.total)} al ataque` : undefined,
      descripcion: textoConjuros,
    }] : []),
    ...ataques,
  ];
  const otras = (['volar', 'nadar', 'trepar', 'excavar'] as const).filter((m) => h.velocidad[m].total > 0).map((m) => `${m} ${h.velocidad[m].total} pies`);
  return {
    nombre: p.nombre,
    actitud: 'agresiva',
    imagenUrl: p.imagenUrl,
    // Y su token de la Mesa, si tiene (bug de Discord: al llevar un PNJ al bestiario se perdía)
    ...(p.tokenUrl ? { tokenUrl: p.tokenUrl } : {}),
    tipo: `Humanoide (${p.raza})`,
    tamano: h.tamano,
    ...(p.espacio ? { espacio: p.espacio } : {}),
    ca: h.ca.total,
    caNota: h.armadura?.nombre.toLocaleLowerCase('es'),
    pv: h.pvMax.total,
    velocidad: [`${h.velocidad.caminar.total} pies`, ...otras].join(', '),
    caracteristicas: Object.fromEntries(CARACTERISTICAS.map(([k]) => [k, h.car[k].total])),
    salvaciones: lista(CARACTERISTICAS.filter(([k]) => h.salvaciones[k].competente).map(([k, ab]) => `${ab} ${conSigno(h.salvaciones[k].total)}`)),
    pericias: lista(HABILIDADES.filter(([k]) => h.habilidades[k].competente).map(([k, n]) => `${n} ${conSigno(h.habilidades[k].total)}`)),
    resistencias: lista(h.resistencias.map((e) => e.texto)),
    inmunidades: lista([...h.inmunidades, ...h.inmuneCondiciones].map((e) => e.texto)),
    vulnerabilidades: lista(h.vulnerabilidades.map((e) => e.texto)),
    sentidos: [...h.sentidos.map((s) => `${s.nombre} ${s.pies} pies`), `Percepción pasiva ${h.pasivas.percepcion.total}`].join(', '),
    habilidades,
    edicion: p.edicion,
    // Lo que lleva puesto o en la mano; la mochila (antorchas, raciones…) llenaría la carta de huecos
    botin: equipo.filter((o) => o.equipadoEn).map((o) => ({ nombre: o.nombre, cantidad: String(o.cantidad) })),
    notas: [lineaClases(p), p.trasfondo].filter(Boolean).join(' · ') || undefined,
    libro: 'dm',
    acceso: 'ninguno',
  };
}
