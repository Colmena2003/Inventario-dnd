// Los rasgos de raza, las dotes y las opciones que cambian una tirada ya hecha: «when you fail a saving throw, roll 1d4 and
// add it», «you can roll 1d4 and add the number rolled to the ability check», ventaja en una prueba… Salen como botón en la
// tarjeta de la tirada, igual que la respuesta de un rasgo casero (atajosTirada.ts), y gastan lo suyo. Leídos del compendio
// de su edición.

import { DUENO } from './usoTexto';
import { HABILIDAD_INGLES, NOMBRE_HAB } from './catalogo';
import { dadoBardo, type ContextoTirada, type GastoAtajo } from './atajosTirada';
import { indiceD20 } from './ajustesTirada';
import { total } from './dados';
import { dadosGolpeDe } from './descanso';
import { contraCa } from './objetivos';
import { edicionPj, type Edicion } from './ediciones';
import { fichaDeActor } from './fichas';
import { danoFuria } from './golpesDeRasgo';
import { hoja } from './hoja';
import { dadoPsi, reservaSuperioridad } from './maniobras';
import { puntosHechiceria } from './metamagia';
import { piesActores } from './proteger';
import { clasesDeRegla, FURIA, bonoCompetencia, nivelTotal } from './reglas';
import { norm } from './texto';
import type { Caracteristica, Estado, Habilidad, HabilidadPj, Personaje, RespuestaRasgo } from './tipos';

export interface RespuestaAutomatica {
  m: Omit<RespuestaRasgo, 'tipo'>;
  /** No gasta los usos que cuenta el rasgo (son de otra cosa). */
  sinUso?: true;
  /** Lo que gasta en vez de sus usos: un dado de superioridad, un dado de golpe. */
  gastos?: GastoAtajo[];
  /** Cómo se llama lo que gasta: «una Inspiración bárdica». */
  deQue?: string;
  /** Una vez hasta el inicio de su próximo turno. */
  porRonda?: true;
  /** Una vez por Furia. */
  porFuria?: true;
  /** El ataque pasa a impactar: lo que le falta para la CA. */
  falta?: number;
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
const conReaccion = (r: RespuestaAutomatica | null): RespuestaAutomatica | null => r && { ...r, m: { ...r.m, reaccion: true } };
/** Quien tira está a esos pies, si los dos están en el mapa. */
const cerca = (pies: number) => ({ e, p, c }: Ctx) => c.de === p.id || (piesActores(e, p.id, c.atacanteId ?? c.de) ?? 0) <= pies;
const deOtroSigno = ({ e, c }: Ctx, cantidad: string): RespuestaAutomatica =>
  ({ m: { tirada: 'd20', de: 'cualquiera', soloSiCambia: true, pieza: e.personajes.some((q) => q.id === c.de) ? 'sumar' : 'restar', cantidad, reaccion: true } });
const conSuperioridad = ({ p }: Ctx): RespuestaAutomatica | null => {
  const s = reservaSuperioridad(p);
  if (!s || (s.h.usos ?? s.max) <= 0) return null;
  return prueba({ tirada: 'd20', cantidad: s.dado }, { gastos: [{ tipo: 'usos', habilidadId: s.h.id, max: s.max }] });
};
/** Un dado psiónico del Soulknife en una prueba. */
function conPsi({ p }: Ctx): RespuestaAutomatica | null {
  const g = deOtro(p, /^psionic power$/, 'un dado psiónico');
  return g && prueba({ cantidad: `1${dadoPsi(nivelEn(p, /^(?:picaro|picara|rogue)$/))}` }, { ...g, aviso: 'si has fallado con algo en lo que eres competente; si aun así falla, el dado no se gasta: devuélvelo' });
}
/** Convergent Future: lo que tiene que valer el d20 para que un aliado la supere por los pelos o un enemigo se quede a uno. */
function futuro({ e, c }: Ctx): number | null {
  const i = indiceD20(c.t);
  const meta = c.salvacion?.cd ?? (c.contra?.length ? contraCa(e, c.t, c.contra.slice(0, 1))[0]?.ca : undefined);
  if (i < 0 || meta == null) return null;
  const hace = meta - (total(c.t) - c.t.dados[i].valor), sale = total(c.t) >= meta;
  const v = e.personajes.some((q) => q.id === c.de) ? (sale ? 0 : hace) : sale ? hace - 1 : 0;
  return v >= 1 && v <= 20 ? v : null;
}
const tieneOtra = (p: Personaje, re: RegExp) => !!p.habilidades?.some((h) => re.test(norm(h.nombre)));
/** Un uso de otro rasgo suyo: la Inspiración bárdica (Peerless Skill), Indomable (Shared Resilience). */
const deOtro = (p: Personaje, re: RegExp, deQue: string): Pick<RespuestaAutomatica, 'gastos' | 'deQue'> | null => {
  const h = p.habilidades?.find((x) => !x.conjuro && re.test(norm(x.nombre)));
  return h?.usosMax && (h.usos ?? h.usosMax) > 0 ? { gastos: [{ tipo: 'usos', habilidadId: h.id, max: h.usosMax }], deQue } : null;
};
const nivelEn = (p: Personaje, re: RegExp) => clasesDeRegla(p).reduce((n, k) => (re.test(norm(k.clase)) ? n + k.nivel : n), 0);
const deQuien = ({ p, c }: Ctx) => (c.de === p.id ? 'mia' as const : 'aliado' as const);
const queEs = ({ c }: Ctx) => (c.salvacion ? 'salvacion' as const : 'prueba' as const);
const valorD20 = (c: ContextoTirada) => c.t.dados[indiceD20(c.t)]?.valor ?? 99;
const tiradaDeSalvacion = (c: ContextoTirada) => !!c.salvacion || /salvaci/i.test(c.t.motivo ?? '');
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
  { nombre: /^lethargy resilience$/, da: (x) => supera(x, 'solo contra Inconsciente') },
  // Dotes
  { nombre: /^aberrant dragonmark$/, ed: '2024', cars: ['con'], da: ({ p }) => salvo(tieneOtra(p, /^greater aberrant mark$/) ? '1d6' : '1d4', { reaccion: true }) },
  { nombre: /^arcane omens$/, da: ({ p, c }) => salvo('1d4', { de: c.de === p.id ? 'mia' : 'aliado', reaccion: true }) },
  { nombre: /^arcane undertaker$/, habs: ['historia', 'medicina'], da: () => prueba({ cantidad: '1d4' }, { sinUso: true }) },
  { nombre: /^spell resistant$/, da: () => salvo('1d6', {}, { aviso: 'contra un conjuro o un efecto mágico' }) },
  // Dos beneficios: «reroll the d20 if the number rolled is 9 or lower» en la iniciativa, sin gastar nada, y la salvación
  {
    nombre: /^survivor$/,
    da: ({ c, pb }) => (/iniciativa/.test(norm(c.t.motivo ?? '')) ? (valorD20(c) <= 9 ? prueba({ pieza: 'repetir' }, { sinUso: true, aviso: 'cuenta el nuevo' }) : null)
      : salvo(String(pb), { reaccion: true }, { aviso: 'solo contra Hechizado o Asustado' })),
  },
  // «When you make an attack roll or an ability check and roll a 9 or lower on the d20, you can… treat the roll as a 10»
  {
    nombre: /^adept of the red robes$/, si: ({ h, c, pb }) => !tiradaDeSalvacion(c) && valorD20(c) <= 9 && (h.usos ?? h.usosMax ?? pb) > 0,
    da: ({ h, pb }) => ({ m: { tirada: 'd20', de: 'mia', pieza: 'valor', cantidad: '10' }, gastos: [{ tipo: 'usos', habilidadId: h.id, max: h.usosMax ?? pb }], deQue: 'un uso' }),
  },
  { nombre: /^familiar friend$/, da: () => prueba({ pieza: 'ventaja' }, { aviso: 'con una habilidad en la que seas competente y tu familiar a 5 pies' }) },
  { nombre: /^arcane eloquence$/, habs: ['engano', 'intimidacion', 'persuasion'], da: () => prueba({ cantidad: '1d4' }, { sinUso: true }) },
  { nombre: /^boon of fortune's favor$/, da: () => salvo('', { pieza: 'repetir' }, { porRonda: true, aviso: 'cuenta el nuevo; una vez hasta tu próximo turno' }) },
  {
    nombre: /^boon of combat prowess$/,
    da: ({ e, p, c }) => {
      const r = c.de === p.id && c.objetivos?.length ? contraCa(e, c.t, [...c.objetivos].slice(0, 1))[0] : undefined;
      return r?.ca != null && r.impacta === false ? { m: { tirada: 'ataque', de: 'mia', pieza: 'sumar' }, falta: Math.max(1, r.ca - total(c.t)), porRonda: true, aviso: 'fallas y en su lugar impactas; una vez hasta tu próximo turno' } : null;
    },
  },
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
  // [2014, Tasha] «When you make an ability check that fails, you can spend 1 sorcery point to reroll the d20, and you must use the new roll»
  { nombre: /^magical guidance$/, da: ({ p }) => { const x = puntosHechiceria(p, 1); return x && prueba({ pieza: 'repetir' }, { gastos: [x.gasto], deQue: 'un punto de hechicería', aviso: 'solo si has fallado; cuenta el nuevo' }); } },
  // «if you fail an ability check using a skill or tool with which you have proficiency, you can roll one Psionic Energy die and add the number»: en 2014, dentro de Psionic Power
  { nombre: /^psi-bolstered knack$/, ed: '2024', da: conPsi },
  { nombre: /^psionic power$/, ed: '2014', si: ({ h }) => /psi-bolstered knack/i.test(h.descripcion ?? ''), da: conPsi },
  // Rasgos de clase de nivel 7 a 20
  { nombre: /^flash of genius$/, si: ({ e, p }) => hoja(e, p).mod.int > 0, da: (x) => ({ m: { tirada: queEs(x), de: deQuien(x), soloSiCambia: true, pieza: 'sumar', cantidad: 'int', reaccion: true } }) },
  {
    // 2014: solo pruebas; 2024: también ataques, y si aun así falla no se gasta
    nombre: /^peerless skill$/,
    da: ({ p, ed }) => {
      const g = deOtro(p, /^(?:inspiracion bardica|bardic inspiration)$/, 'una Inspiración bárdica');
      return g && { m: { tirada: 'prueba', de: 'mia', pieza: 'sumar', cantidad: `1d${dadoBardo(nivelEn(p, /^(?:bardo|bard)$/))}` }, ...g, ...(ed === '2024' ? { aviso: 'si aun así falla, no se gasta: devuélvela' } : {}) };
    },
  },
  // [2024] «If you or a creature within 30 feet of you fails a saving throw against an effect that applies the Charmed or Frightened condition»
  { nombre: /^countercharm$/, ed: '2024', da: (x) => (x.c.salvacion ? salvo('', { de: deQuien(x), pieza: 'repetir-mejor', reaccion: true }, { sinUso: true, aviso: 'solo contra Hechizado o Asustado, a 30 pies' }) : null) },
  // [EGW] «You can force the creature to reroll […] after you see whether the roll succeeds or fails»: lo de cualquiera
  { nombre: /^chronal shift$/, da: () => ({ m: { tirada: 'd20', de: 'cualquiera', pieza: 'repetir', reaccion: true }, aviso: 'a 30 pies; cuenta el nuevo' }) },
  // «You can use your reaction to prevent the roll from being affected by advantage and disadvantage»
  {
    nombre: /^restore balance$/, si: ({ c }) => c.t.modo === 'ventaja' || c.t.modo === 'desventaja',
    da: ({ c }) => ({ m: { tirada: 'd20', de: 'cualquiera', pieza: c.t.modo === 'ventaja' ? 'desventaja' : 'ventaja', reaccion: true }, aviso: `a 60 pies: la tirada se queda sin ${c.t.modo}` }),
  },
  { nombre: /^stroke of luck$/, ed: '2014', da: () => prueba({ pieza: 'valor', cantidad: '20' }) },
  { nombre: /^stroke of luck$/, ed: '2024', da: () => ({ m: { tirada: 'd20', de: 'mia', soloSiCambia: true, pieza: 'valor', cantidad: '20' } }) },
  { nombre: /^supernatural defense$/, da: () => salvo('1d6', {}, { sinUso: true, aviso: 'si te la pide tu presa' }) },
  // «If you fail a saving throw while you're raging, you can reroll it, and you must use the new roll»; [2024] «with a bonus equal to your Rage Damage bonus»
  {
    nombre: /^fanatical focus$/, si: ({ p }) => !!p.efectos?.some((ef) => ef.nombre === FURIA),
    da: ({ p, ed }) => salvo(ed === '2024' ? String(danoFuria(nivelEn(p, /^barbar/))) : '', { pieza: 'repetir' }, { porFuria: true, sinUso: true, aviso: 'cuenta el nuevo; una vez por Furia' }),
  },
  { nombre: /^living legend$/, si: ({ p }) => !!p.efectos?.some((ef) => ef.nombre === 'Leyenda viva'), da: () => salvo('', { pieza: 'repetir', reaccion: true }, { sinUso: true }) },
  {
    nombre: /^shared resilience$/, si: ({ p, c }) => c.de !== p.id,
    da: ({ p }) => { const g = deOtro(p, /^(?:indomitable|indomable)$/, 'un uso de Indomable'); return g && salvo(String(nivelEn(p, /^(?:guerrero|fighter)$/)), { de: 'aliado', pieza: 'repetir', reaccion: true }, g); },
  },
  // [2014] «You can spend 2 ki points to cancel the disadvantage for that roll»
  {
    nombre: /^drunkard's luck$/, si: ({ p, c }) => c.de === p.id && c.t.modo === 'desventaja',
    da: ({ p }) => {
      const h = p.habilidades?.find((x) => !x.conjuro && DUENO.ki.test(norm(x.nombre)));
      const max = h?.usosMax ?? nivelEn(p, /^(?:monje|monk)$/);
      return h && (h.usos ?? max) >= 2 ? { m: { tirada: 'd20', de: 'mia', pieza: 'ventaja' }, gastos: [{ tipo: 'usos', habilidadId: h.id, max, n: 2 }], deQue: '2 puntos de ki' } : null;
    },
  },
  // [2014] El d20 vale justo lo que hace falta, o uno menos: solo donde la app sabe el número (una salvación o un ataque contra la party)
  { nombre: /^convergent future$/, da: (x) => { const v = futuro(x); return v == null ? null : { m: { tirada: 'd20', de: 'cualquiera', pieza: 'valor', cantidad: String(v), reaccion: true }, gastos: [{ tipo: 'agotamiento' }], deQue: 'un nivel de agotamiento' }; } },
  { nombre: /^supreme sneak$/, ed: '2014', habs: ['sigilo'], da: () => prueba({ pieza: 'ventaja' }, { sinUso: true, aviso: 'si este turno no te mueves más de la mitad de tu velocidad' }) },
  { nombre: /^steady eye$/, habs: ['percepcion', 'investigacion'], da: () => prueba({ pieza: 'ventaja' }, { sinUso: true, aviso: 'si este turno no te mueves más de la mitad de tu velocidad' }) },
  // Opciones de clase: el talismán lo lleva él mientras no se lo dé a otro
  { nombre: /^pact of the talisman$/, da: () => prueba({ cantidad: '1d4' }, { aviso: 'si llevas tú el talismán' }) },
  { nombre: /^protection of the talisman$/, da: () => salvo('1d4', {}, { aviso: 'si llevas tú el talismán' }) },
  { nombre: /^ambush$/, habs: ['sigilo'], iniciativa: true, da: conSuperioridad },
  { nombre: /^tactical assessment$/, habs: ['investigacion', 'historia', 'perspicacia'], da: conSuperioridad },
  { nombre: /^commanding presence$/, habs: ['intimidacion', 'interpretacion', 'persuasion'], da: conSuperioridad },
  // Objetos mágicos
  // «When you fail a Dexterity saving throw while wearing it, you can use your reaction to expend 1 of its charges to succeed»
  { nombre: /^ring of evasion$/, cars: ['des'], da: (x) => conReaccion(supera(x)) },
  // «When you fail a Constitution saving throw to maintain Concentration, you can take a Reaction… to succeed instead»
  { nombre: /^(?:mind sharpener|single-minded focus)$/, si: (x) => !!x.c.salvacion?.concentracion, da: (x) => conReaccion(supera(x)) },
  // «against a necromancy spell or a harmful effect originating from an undead creature»: la app no siempre lo sabe
  { nombre: /^(?:scarab of protection|preservation)$/, da: (x) => conReaccion(supera(x, 'contra un conjuro de nigromancia o algo de un muerto viviente')) },
  // [2024] Staff of Charming: «an Enchantment spell that targets only you»
  { nombre: /^resist enchantment$/, da: (x) => supera(x, 'contra un conjuro de encantamiento que solo te apunte a ti') },
  // [CRCotN] «When another creature you can see within 60 feet of you fails a saving throw… reroll… must use the new roll»
  { nombre: /^jewel of three prayers \((?:awakened|exalted)\) · reaccion$/, si: cerca(60), da: () => salvo('', { de: 'aliado', pieza: 'repetir', reaccion: true }, { aviso: 'cuenta el nuevo' }) },
  // «Add or subtract the number rolled (your choice)»: suma a los suyos y resta a los demás
  { nombre: /^astromancy archive · reaccion$/, si: cerca(30), da: (x) => deOtroSigno(x, '1d4') },
  { nombre: /^portent of the stars$/, si: cerca(60), da: (x) => deOtroSigno(x, '1d10') },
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
