// Los rasgos de raza, las dotes y las opciones que cambian una tirada ya hecha: «when you fail a saving throw, roll 1d4 and
// add it», «you can roll 1d4 and add the number rolled to the ability check», ventaja en una prueba… Salen como botón en la
// tarjeta de la tirada, igual que la respuesta de un rasgo casero (atajosTirada.ts), y gastan lo suyo. Leídos del compendio
// de su edición.

import { HABILIDAD_INGLES, NOMBRE_HAB } from './catalogo';
import type { ContextoTirada, GastoAtajo } from './atajosTirada';
import { indiceD20 } from './ajustesTirada';
import { total } from './dados';
import { dadosGolpeDe } from './descanso';
import { edicionPj, type Edicion } from './ediciones';
import { fichaDeActor } from './fichas';
import { dadoSuperioridad } from './maniobras';
import { superioridad } from './mejorasAtaque';
import { piesActores } from './proteger';
import { bonoCompetencia, nivelTotal } from './reglas';
import { norm } from './texto';
import type { Caracteristica, Estado, Habilidad, HabilidadPj, Personaje, RespuestaRasgo } from './tipos';

export interface RespuestaAutomatica {
  m: Omit<RespuestaRasgo, 'tipo'>;
  /** No gasta los usos que cuenta el rasgo (son de otra cosa). */
  sinUso?: true;
  /** Lo que gasta en vez de sus usos: un dado de superioridad, un dado de golpe. */
  gastos?: GastoAtajo[];
  /** Lo que la app no puede comprobar: «solo contra un conjuro». */
  aviso?: string;
}

interface Ctx { e: Estado; p: Personaje; h: HabilidadPj; ed: Edicion; c: ContextoTirada; pb: number }
interface Def {
  nombre: RegExp;
  ed?: Edicion;
  /** Solo la salvación de estas características. */
  cars?: Caracteristica[];
  /** Solo la prueba de estas habilidades. */
  habs?: Habilidad[];
  /** También la iniciativa. */
  iniciativa?: true;
  si?: (x: Ctx) => boolean;
  da: (x: Ctx) => RespuestaAutomatica | null;
}

const salvo = (cantidad: string, mas: Partial<RespuestaRasgo> = {}, resto: Omit<RespuestaAutomatica, 'm'> = {}): RespuestaAutomatica =>
  ({ m: { tirada: 'salvacion', de: 'mia', soloSiCambia: true, pieza: 'sumar', cantidad, ...mas }, ...resto });
const prueba = (mas: Partial<RespuestaRasgo>, resto: Omit<RespuestaAutomatica, 'm'> = {}): RespuestaAutomatica =>
  ({ m: { tirada: 'prueba', de: 'mia', pieza: 'sumar', ...mas }, ...resto });
/** «You succeed instead»: lo que le falta para superar la CD. */
const supera = ({ c }: Ctx, aviso?: string) => (c.salvacion && total(c.t) < c.salvacion.cd ? salvo(String(c.salvacion.cd - total(c.t)), {}, aviso ? { aviso } : {}) : null);
const conSuperioridad = ({ p }: Ctx): RespuestaAutomatica | null => {
  const s = superioridad(p);
  if (!s || (s.h.usos ?? s.max) <= 0) return null;
  const n = p.clases.reduce((x, k) => (/^(?:guerrero|fighter)$/.test(norm(k.clase)) ? x + k.nivel : x), 0);
  return prueba({ tirada: 'd20', cantidad: dadoSuperioridad(n) }, { gastos: [{ tipo: 'usos', habilidadId: s.h.id, max: s.max }] });
};
const tieneOtra = (p: Personaje, re: RegExp) => !!p.habilidades?.some((h) => re.test(norm(h.nombre)));
const esUno = ({ c }: Ctx) => { const i = indiceD20(c.t); return i >= 0 && c.t.dados[i]?.valor === 1; };

/** Aliados a 30 pies, para Fortune from the Many: los que están en el mapa; sin mapa, los demás del grupo. Como mucho 3. */
function aliadosCerca({ e, p }: Ctx): number {
  const otros = e.personajes.filter((q) => q.id !== p.id && q.pvActual > 0);
  const escena = e.escenas?.find((s) => fichaDeActor(e, s.id, p.id));
  const n = escena ? otros.filter((q) => { const pies = fichaDeActor(e, escena.id, q.id) ? piesActores(e, p.id, q.id) : undefined; return pies !== undefined && pies <= 30; }).length : otros.length;
  return Math.min(3, n);
}

const BUSCAR: Habilidad[] = ['percepcion', 'perspicacia', 'medicina', 'supervivencia', 'arcanos', 'historia', 'investigacion', 'naturaleza', 'religion'];

const TABLA: Def[] = [
  // Razas
  { nombre: /^built for success$/, da: () => ({ m: { tirada: 'd20', de: 'mia', soloSiCambia: true, pieza: 'sumar', cantidad: '1d4' } }) },
  { nombre: /^fortune from the many$/, si: (x) => aliadosCerca(x) > 0, da: (x) => ({ m: { tirada: 'd20', de: 'mia', soloSiCambia: true, pieza: 'sumar', cantidad: String(aliadosCerca(x)) } }) },
  { nombre: /^knowledge from a past life$/, da: () => prueba({ cantidad: '1d6' }) },
  { nombre: /^kenku recall$/, da: () => prueba({ pieza: 'ventaja' }, { aviso: 'con una habilidad en la que seas competente' }) },
  { nombre: /^forceful presence$/, habs: ['intimidacion', 'persuasion'], da: () => prueba({ pieza: 'ventaja' }) },
  { nombre: /^svirfneblin camouflage$/, habs: ['sigilo'], da: () => prueba({ pieza: 'ventaja' }) },
  { nombre: /^fearless$/, da: (x) => supera(x, 'solo contra Asustado') },
  // Dotes
  { nombre: /^aberrant dragonmark$/, ed: '2024', cars: ['con'], da: ({ p }) => salvo(tieneOtra(p, /^greater aberrant mark$/) ? '1d6' : '1d4', { reaccion: true }) },
  { nombre: /^arcane omens$/, da: ({ p, c }) => salvo('1d4', { de: c.de === p.id ? 'mia' : 'aliado', reaccion: true }) },
  { nombre: /^arcane undertaker$/, habs: ['historia', 'medicina'], da: () => prueba({ cantidad: '1d4' }, { sinUso: true }) },
  { nombre: /^spell resistant$/, da: () => salvo('1d6', {}, { aviso: 'contra un conjuro o un efecto mágico' }) },
  { nombre: /^survivor$/, da: ({ pb }) => salvo(String(pb), { reaccion: true }, { aviso: 'solo contra Hechizado o Asustado' }) },
  { nombre: /^transmuted anatomy$/, cars: ['con'], da: () => salvo('1d4', { reaccion: true }) },
  {
    nombre: /^symbiotic being$/,
    da: ({ p }) => { const g = dadosGolpeDe(p).find((x) => x.usados < x.total); return g ? salvo(`1d${g.caras}`, { reaccion: true }, { gastos: [{ tipo: 'golpe', caras: g.caras }] }) : null; },
  },
  { nombre: /^divination adept$/, da: ({ e, c }) => { const amigo = e.personajes.some((q) => q.id === c.de); return { m: { tirada: 'd20', de: amigo ? 'aliado' : 'enemigo', pieza: amigo ? 'ventaja' : 'desventaja', reaccion: true } }; } },
  { nombre: /^greater mark of warding$/, da: () => ({ m: { tirada: 'ataque', de: 'enemigo', contra: 'aliado', pieza: 'desventaja', reaccion: true } }) },
  { nombre: /^bountiful luck$/, si: esUno, da: () => ({ m: { tirada: 'd20', de: 'aliado', pieza: 'repetir', reaccion: true }, sinUso: true }) },
  { nombre: /^mage slayer$/, ed: '2024', cars: ['int', 'sab', 'car'], da: (x) => supera(x) },
  { nombre: /^sharp eye$/, habs: BUSCAR, da: () => prueba({ pieza: 'ventaja' }, { aviso: 'si falla, el uso no se gasta: devuélvelo' }) },
  { nombre: /^boon of fate$/, da: ({ e, c }) => { const amigo = e.personajes.some((q) => q.id === c.de); return { m: { tirada: 'd20', de: 'cualquiera', pieza: amigo ? 'sumar' : 'restar', cantidad: '2d4' } }; } },
  // Opciones de clase: el talismán lo lleva él mientras no se lo dé a otro
  { nombre: /^pact of the talisman$/, da: () => prueba({ cantidad: '1d4' }, { aviso: 'si llevas tú el talismán' }) },
  { nombre: /^protection of the talisman$/, da: () => salvo('1d4', {}, { aviso: 'si llevas tú el talismán' }) },
  { nombre: /^ambush$/, habs: ['sigilo'], iniciativa: true, da: conSuperioridad },
  { nombre: /^tactical assessment$/, habs: ['investigacion', 'historia', 'perspicacia'], da: conSuperioridad },
  { nombre: /^commanding presence$/, habs: ['intimidacion', 'interpretacion', 'persuasion'], da: conSuperioridad },
];

/**
 * Las intuiciones de las marcas del dragón: «When you make a Wisdom (Insight or Perception) check, you can roll 1d4 and
 * add…». Las habilidades salen del texto, igual en la raza (2014) y en la dote (2024). Con la marca mayor, 1d6.
 */
const INTUICION = /when you make an? ([^.]*?check[^.]*?),? you can roll (?:a|1)\s?d4 and add/i;
function intuicion(p: Personaje, h: HabilidadPj): { habs: Habilidad[]; dado: string } | null {
  const marca = (h.tipo === 'raza' || h.tipo === 'dote') && /mark of (\w+)/i.exec(h.nombre)?.[1];
  const m = marca && h.descripcion?.match(INTUICION);
  if (!m) return null;
  const habs = Object.entries(HABILIDAD_INGLES).filter(([ing]) => new RegExp(`\\b${ing}\\b`, 'i').test(m[1])).map(([, k]) => k);
  return habs.length ? { habs, dado: tieneOtra(p, new RegExp(`^greater mark of ${marca}$`, 'i')) ? '1d6' : '1d4' } : null;
}

const esDe = (motivo: string, habs: readonly Habilidad[]) => habs.some((k) => motivo.includes(norm(NOMBRE_HAB[k])));

/** Lo que ese rasgo puede hacer con esa tirada. La tabla dice cuándo; atajosTirada.ts comprueba de quién es y si le quedan usos. */
export function respuestaDeRasgo(e: Estado, p: Personaje, h: HabilidadPj, c: ContextoTirada): RespuestaAutomatica | null {
  if (h.conjuro) return null;
  const n = norm(h.nombre), motivo = norm(c.t.motivo ?? ''), ed = edicionPj(e, p);
  const i = intuicion(p, h);
  if (i) return esDe(motivo, i.habs) ? prueba({ cantidad: i.dado }, { sinUso: true }) : null;
  const d = TABLA.find((x) => x.nombre.test(n) && (!x.ed || x.ed === ed));
  if (!d) return null;
  if (d.cars && !(c.salvacion?.car && d.cars.includes(c.salvacion.car))) return null;
  if (d.habs && !esDe(motivo, d.habs) && !(d.iniciativa && /iniciativa/.test(motivo))) return null;
  const x: Ctx = { e, p, h, ed, c, pb: bonoCompetencia(nivelTotal(p)) };
  return d.si && !d.si(x) ? null : d.da(x);
}

/** ¿Lo que hace ese rasgo es cambiar una tirada? (para la auditoría: no es un botón vacío). */
export const cambiaTirada = (p: Personaje, h: HabilidadPj, ed: Edicion): boolean =>
  !!intuicion(p, h) || TABLA.some((d) => d.nombre.test(norm(h.nombre)) && (!d.ed || d.ed === ed));
