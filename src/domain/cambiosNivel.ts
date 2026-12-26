// Cambiar al subir de nivel algo que ya se tenía: una invocación, una metamagia, un truco, un conjuro conocido… Los
// manuales lo permiten en casi todas las clases, cada una con lo suyo y en su momento: a cada nivel, al aprender una opción
// nueva de la misma clase o en los niveles de mejora («Versatility», Tasha). La tabla de abajo lo recoge, leída del texto de
// cada rasgo en el compendio; aquí se decide qué puede salir, qué puede entrar en su lugar y cómo queda la ficha. Puro.
//
// Cambiar es siempre opcional: lo que no se toca se queda como estaba. Lo que sale se guarda en el nivel
// (`NivelGanado.quitados`) para devolverlo si ese nivel se baja o se rehace.
//
// Fuera, porque no se cambia al subir sino al descansar: los preparados del clérigo, el druida, el paladín, el explorador
// de 2024 y el mago, los trucos del mago de 2024 y las maestrías con armas.

import { NOMBRE_HAB } from './catalogo';
import { rasgoDeEntrada, type EleccionClase, type EntradaConjuro, type EntradaDote, type EntradaOpcion } from './compendio';
import { vaAparte } from './conjuros';
import { cumpleFiltro, rasgosDeConjuros, type ConConjuros, type FiltroConjuros } from './conjurosOtorgados';
import { comoConConjuros, CONJUROS_RASGO, idConjurosRasgo } from './conjurosRasgo';
import { conjuroPorNombre } from './conjurosSubclase';
import { opcionesExperto, rasgoExperto } from './decisiones';
import { LANZADORES_TERCIO, nivelMaxTercio } from './lanzadoresTercio';
import { REPLICAR } from './planesArtifice';
import type { Catalogo, DecisionesNivel, Ganancia, OpcionElegida } from './progresion';
import { nivelTotal } from './reglas';
import { elegiblesAlSubir } from './seleccionConjuros';
import type { Caracteristica, Habilidad, HabilidadPj, Personaje } from './tipos';

/** Lo que se cambia: `fuera` es la `claveDe` del rasgo que sale; entra una opción de clase, un conjuro o una pericia. */
export interface CambioElegido { fuera: string; opcion?: OpcionElegida; conjuro?: string; pericia?: Habilidad }

interface Regla {
  id: string;
  /** Clases o subclases que lo tienen. */
  de: string[];
  /** `subir`: a cada nivel de esa clase. `aprender`: solo cuando gana una opción nueva. `mejora`: en los niveles de mejora de característica. */
  cuando: 'subir' | 'aprender' | 'mejora';
  titulo: string;
  /** Las opciones de clase, por su tipo en el compendio («EI», «MM»…). */
  opcion?: string;
  /** Los trucos o los conjuros que aprende por su clase. */
  propios?: 'trucos' | 'conjuros';
  /** Los de un lanzador de un tercio. */
  tercio?: 'trucos' | 'conjuros';
  /** Los que da un rasgo de conjurosRasgo.ts, por su nombre: el nuevo, de su mismo nivel o de cualquiera que ya lance. */
  rasgo?: { nombre: RegExp; nivel: 'igual' | 'hasta' };
  /** Los que da la subclase siempre preparados: el nuevo, del mismo nivel y de estas escuelas y listas. */
  deTabla?: { escuelas: string[]; clases: string[] };
  /** Una de las habilidades de su Experto. */
  pericia?: true;
  /** Solo los rasgos de ese tipo: los planos de la clase y el de la subclase salen de la misma lista. */
  tipoPj?: 'clase' | 'subclase';
  /** Nivel de clase desde el que se puede. */
  desde?: number;
  /** De las que comparten grupo solo se hace una («you can do one of the following»). */
  grupo?: string;
}

const VERSATIL = 'versatilidad';

const REGLAS: Regla[] = [
  // ── Opciones de clase ──
  { id: 'infusion', de: ['clase:artificer'], cuando: 'subir', titulo: 'Cambiar una infusión', opcion: 'AI' },
  { id: 'invocacion', de: ['clase:warlock', 'clase:warlock-2024'], cuando: 'subir', titulo: 'Cambiar una invocación', opcion: 'EI' },
  { id: 'metamagia', de: ['clase:sorcerer-2024'], cuando: 'subir', titulo: 'Cambiar una metamagia', opcion: 'MM' },
  { id: 'metamagia', de: ['clase:sorcerer'], cuando: 'mejora', titulo: 'Cambiar una metamagia', opcion: 'MM', grupo: VERSATIL },
  { id: 'estilo', de: ['clase:fighter-2024'], cuando: 'subir', titulo: 'Cambiar el estilo de combate', opcion: 'dote:FS' },
  { id: 'estilo', de: ['clase:fighter'], cuando: 'mejora', titulo: 'Cambiar un estilo de combate', opcion: 'FS:F', grupo: VERSATIL },
  { id: 'estilo', de: ['clase:ranger'], cuando: 'mejora', titulo: 'Cambiar el estilo de combate', opcion: 'FS:R' },
  { id: 'estilo', de: ['clase:paladin'], cuando: 'mejora', titulo: 'Cambiar el estilo de combate', opcion: 'FS:P' },
  { id: 'pacto', de: ['clase:warlock'], cuando: 'mejora', titulo: 'Cambiar el don del pacto', opcion: 'PB', grupo: VERSATIL },
  { id: 'maniobra', de: ['subclase:fighter-battle-master', 'subclase:fighter-battle-master-2024'], cuando: 'aprender', titulo: 'Cambiar una maniobra', opcion: 'MV:B' },
  { id: 'maniobra', de: ['subclase:fighter-battle-master'], cuando: 'mejora', titulo: 'Cambiar una maniobra', opcion: 'MV:B', grupo: VERSATIL },
  { id: 'runa', de: ['subclase:fighter-rune-knight-tce'], cuando: 'subir', titulo: 'Cambiar una runa', opcion: 'RN' },
  { id: 'disparo', de: ['subclase:fighter-arcane-archer-2024-au'], cuando: 'aprender', titulo: 'Cambiar un disparo arcano', opcion: 'AS' },
  { id: 'disciplina', de: ['subclase:monk-four-elements'], cuando: 'aprender', titulo: 'Cambiar una disciplina', opcion: 'ED' },
  { id: 'plano', de: ['clase:artificer-2024'], cuando: 'subir', titulo: 'Cambiar un plano', opcion: 'plano', tipoPj: 'clase', grupo: 'plano' },
  { id: 'plano-armadura', de: ['subclase:artificer-armorer-2024-efa'], cuando: 'subir', titulo: 'Cambiar el plano de armadura', opcion: 'plano-armadura', tipoPj: 'subclase', grupo: 'plano' },
  { id: 'pericia', de: ['clase:bard'], cuando: 'mejora', titulo: 'Cambiar una pericia', pericia: true, grupo: VERSATIL },
  // ── Trucos ──
  { id: 'truco', de: ['clase:artificer', 'clase:bard-2024', 'clase:cleric-2024', 'clase:druid-2024', 'clase:sorcerer-2024', 'clase:warlock-2024'], cuando: 'subir', titulo: 'Cambiar un truco', propios: 'trucos' },
  { id: 'truco', de: ['clase:cleric', 'clase:druid'], cuando: 'mejora', titulo: 'Cambiar un truco', propios: 'trucos' },
  { id: 'truco', de: ['clase:bard', 'clase:sorcerer', 'clase:warlock'], cuando: 'mejora', titulo: 'Cambiar un truco', propios: 'trucos', grupo: VERSATIL },
  { id: 'truco-tercio', de: ['subclase:fighter-eldritch-knight-2024', 'subclase:rogue-arcane-trickster-2024', 'subclase:monk-mystic-arts-2024-au'], cuando: 'subir', titulo: 'Cambiar un truco', tercio: 'trucos' },
  // ── Conjuros ──
  { id: 'conjuro', de: ['clase:bard', 'clase:ranger', 'clase:sorcerer', 'clase:warlock', 'clase:bard-2024', 'clase:sorcerer-2024', 'clase:warlock-2024'], cuando: 'subir', titulo: 'Cambiar un conjuro', propios: 'conjuros' },
  { id: 'conjuro-tercio', de: LANZADORES_TERCIO.map((l) => l.sub), cuando: 'subir', titulo: 'Cambiar un conjuro', tercio: 'conjuros' },
  { id: 'psionico', de: ['subclase:sorcerer-aberrant-mind-tce'], cuando: 'subir', titulo: 'Cambiar un conjuro psiónico', deTabla: { escuelas: ['Adivinación', 'Encantamiento'], clases: ['Hechicero', 'Brujo', 'Mago'] } },
  { id: 'mecanico', de: ['subclase:sorcerer-clockwork-soul-tce'], cuando: 'subir', titulo: 'Cambiar un conjuro mecánico', deTabla: { escuelas: ['Abjuración', 'Transmutación'], clases: ['Hechicero', 'Brujo', 'Mago'] } },
  { id: 'arcano', de: ['clase:warlock-2024'], cuando: 'subir', titulo: 'Cambiar un arcano místico', rasgo: { nombre: /^Mystic Arcanum/, nivel: 'igual' } },
  { id: 'arcano', de: ['clase:warlock'], cuando: 'mejora', titulo: 'Cambiar un arcano místico', rasgo: { nombre: /^Mystic Arcanum/, nivel: 'igual' }, desde: 12, grupo: VERSATIL },
  { id: 'descubrimiento', de: ['subclase:bard-lore-2024'], cuando: 'subir', titulo: 'Cambiar un descubrimiento mágico', rasgo: { nombre: /^Magical Discoveries/, nivel: 'hasta' } },
  { id: 'truco-rasgo', de: ['subclase:bard-moon-2024-frhof'], cuando: 'subir', titulo: 'Cambiar el truco de druida', rasgo: { nombre: /^Primal Lore/, nivel: 'igual' } },
  { id: 'truco-rasgo', de: ['subclase:cleric-arcana-2024-au'], cuando: 'subir', titulo: 'Cambiar un truco de mago', rasgo: { nombre: /^Student of Arcana/, nivel: 'igual' } },
  { id: 'maestria-magica', de: ['subclase:cleric-arcana-2024-au'], cuando: 'subir', titulo: 'Cambiar un conjuro de Maestría mágica', rasgo: { nombre: /^Magical Mastery/, nivel: 'igual' } },
];

/** Si sus conjuros se cambian de uno en uno al subir de nivel (bardo, hechicero, brujo…) y no al descansar. */
export const cambiaAlSubir = (claseId: string) => REGLAS.some((x) => x.propios === 'conjuros' && x.de.includes(claseId));

/** Algo que ese nivel deja cambiar. */
export interface CambioPosible {
  id: string;
  titulo: string;
  /** Con las del mismo grupo, solo una. */
  grupo?: string;
  /** Lo que puede salir; con `motivo`, se ve pero no se puede. */
  salen: { h: HabilidadPj; motivo?: string }[];
  /** Entre qué opciones de clase se elige lo que entra… */
  eleccion?: EleccionClase;
  /** …o entre qué conjuros, según el que salga. */
  conjuros?: (fuera: HabilidadPj) => EntradaConjuro[];
  /** …o entre qué habilidades, si lo que se cambia es una pericia (`salen` lleva una por habilidad, no el rasgo entero). */
  pericias?: Habilidad[];
  /** La dote que dio lo que sale (Eldritch Adept, Metamagic Adept…). */
  dote?: string;
}

/** Con qué se reconoce un rasgo de la ficha aunque se rehaga y cambie de id; dos veces la misma opción se distinguen por lo elegido. */
export const claveDe = (h: Pick<HabilidadPj, 'compendioId' | 'nombre' | 'opcionElegida'>) => [h.compendioId ?? '', h.nombre, ...(h.opcionElegida ? [h.opcionElegida] : [])].join('|');

const esConjuroPj = (h: HabilidadPj) => !!h.conjuro || h.tipo === 'conjuro';
const fichaDe = (cat: Pick<Catalogo, 'conjuros'>, h: HabilidadPj) => cat.conjuros.find((x) => x.id === h.compendioId) ?? conjuroPorNombre(cat.conjuros, h.nombre);
const LANZAN = (cat: Catalogo, p: Personaje) => p.clases.filter((c) => cat.clases.some((x) => x.nombre === c.clase && x.conjuros)).length;

/** La regla de conjurosRasgo.ts que dio ese conjuro (el segundo menú del mismo rasgo lleva «:2» detrás). */
const reglaDeOrigen = (origen: string | undefined) => (origen ? CONJUROS_RASGO.filter((r) => { const id = idConjurosRasgo(r); return origen === id || origen.startsWith(`${id}:`); }) : []);

/** Las dotes y opciones que dejan cambiar uno de sus conjuros al subir (Iniciado en la magia de 2024, Blessed Warrior…). */
const CAMBIA_AL_SUBIR = /(?:when(?:ever)? you gain|each time you gain) (a new level|a level|a level in this class|an? (\w+) level),? you can replace one/i;
function dejaCambiar(x: EntradaDote | EntradaOpcion, g: Ganancia): boolean {
  const m = x.conjuros?.length ? CAMBIA_AL_SUBIR.exec(x.descripcion) : null;
  if (!m) return false;
  if (/in this class/i.test(m[1])) return x.categoria === 'opcion' && x.clases.includes(g.clase.nombre);
  return !m[2] || m[2].toLowerCase() === 'new' || m[2] === g.clase.ingles;
}

/** Fighting Initiate, Eldritch Adept y Metamagic Adept: «Whenever you gain a level, you can replace the invocation…». */
const OPCION_AL_SUBIR = /Whenever you (?:gain a level|reach a level that grants the Ability Score Improvement feature), you can replace [^.]*?(?:invocation|style|Metamagic)/;

/** Las opciones de clase entre las que deja elegir una dote, con las cartas de la clase a la que pertenecen. */
function eleccionDeDote(cat: Catalogo, x: EntradaDote): EleccionClase | undefined {
  const van = x.eligeOpcion!.opciones;
  const deClase = cat.clases.flatMap((c) => c.elecciones ?? []).find((e) => van.every((n) => e.opciones?.some((o) => o.nombre === n)));
  return deClase && { ...deClase, nombre: x.nombre, opciones: deClase.opciones!.filter((o) => van.includes(o.nombre)) };
}

/** La característica con la que lanza lo que da esa dote: la de sus conjuros o, si no tenía, la que se eligió con ella. */
export function carDeDote(p: Personaje, dote: string, sale: HabilidadPj): Caracteristica | undefined {
  return (p.habilidades ?? []).find((h) => h.origen === sale.compendioId && h.conjuro?.caracteristica)?.conjuro?.caracteristica
    ?? p.niveles?.find((n) => n.d.mejora?.doteId === dote)?.d.mejora?.carOpcion;
}

/** Las habilidades de un rasgo de Experto, cada una como si fuera un rasgo: así se elige cuál sale. */
const habsDeExperto = (h: HabilidadPj) => (h.modificadores ?? []).filter((m) => m.objetivo === 'pericia' && m.texto).map((m) => m.texto as Habilidad);
const periciasDe = (h: HabilidadPj): HabilidadPj[] => habsDeExperto(h).map((x) => ({ id: `${h.id}:${x}`, nombre: NOMBRE_HAB[x], tipo: 'clase', mecanica: 'texto', ...(h.compendioId ? { compendioId: h.compendioId } : {}) }));
const expertoCon = (habs: HabilidadPj[], sale: HabilidadPj) => habs.find((h) => sale.id.startsWith(`${h.id}:`));

/** Lo que se puede cambiar al ganar ese nivel. `p` es el personaje antes de subir; vacío en su primer nivel. */
export function cambiosDeNivel(cat: Catalogo, g: Ganancia, p: Personaje | undefined): CambioPosible[] {
  if (!p || !nivelTotal(p)) return [];
  const habs = p.habilidades ?? [];
  const r: CambioPosible[] = [];
  const poner = (x: CambioPosible) => { if (x.salen.length) r.push(x); };
  // En multiclase cada clase cambia solo lo suyo («one of the spells you know from this class»): lo que dio otra no sale
  const deOtra = new Set((p.niveles ?? []).filter((n) => n.claseId !== g.clase.id).flatMap((n) => n.nuevos));
  const base = (x: Regla) => ({ id: x.id, titulo: x.titulo, ...(x.grupo ? { grupo: x.grupo } : {}) });
  for (const x of REGLAS) {
    // Una subclase recién elegida aún no tiene nada que cambiar
    if (!x.de.includes(g.clase.id) && !(g.subclase && !g.eligeSubclase && x.de.includes(g.subclase.id))) continue;
    // En su primer nivel tampoco hay aún nada de esa clase
    if (g.nivel < (x.desde ?? 2) || (x.cuando === 'mejora' && !g.mejora)) continue;
    if (x.opcion) {
      if (x.cuando === 'aprender' && !g.elecciones.some((e) => e.eleccion.tipo.includes(x.opcion!))) continue;
      const eleccion = [...(g.clase.elecciones ?? []), ...(g.subclase?.elecciones ?? [])].find((e) => e.tipo.includes(x.opcion!));
      if (!eleccion) continue;
      const suyas = habs.filter((h) => !h.origen && !deOtra.has(h.id) && !esConjuroPj(h) && (eleccion.opciones?.some((o) => o.nombre === h.nombre) || (x.id === 'infusion' && h.compendioId === REPLICAR)) && (!x.tipoPj || h.tipo === x.tipoPj));
      poner({
        ...base(x), eleccion,
        // [5.5e] «You can't replace an invocation if it's a prerequisite for another invocation that you have»; en 2014, al
        // cambiar el pacto habría que cambiar también las que lo piden: primero se cambian esas
        salen: suyas.map((h) => {
          const pide = habs.find((o) => o !== h && opcionPide(g, o.nombre)?.includes(h.nombre) && !suyas.some((y) => y !== h && y.nombre === h.nombre));
          return { h, ...(pide ? { motivo: `La pide ${pide.nombre}` } : {}) };
        }),
      });
      continue;
    }
    if (x.pericia) {
      poner({ ...base(x), salen: habs.filter((h) => h.origen === `${g.clase.id}:expertise`).flatMap(periciasDe).map((h) => ({ h })), pericias: opcionesExperto(p, false).habilidades });
      continue;
    }
    if (x.deTabla) {
      const { escuelas, clases } = x.deTabla;
      poner({
        ...base(x), salen: habs.filter((h) => esConjuroPj(h) && h.fuente?.tipo === 'subclase' && x.de.includes(h.origen ?? '')).map((h) => ({ h })),
        conjuros: (fuera) => { const f = fichaDe(cat, fuera); return f ? cat.conjuros.filter((y) => cumpleFiltro(y, { niveles: [f.conjuro.nivel], clases, escuelas })) : []; },
      });
      continue;
    }
    if (x.propios) {
      const trucos = x.propios === 'trucos';
      const nivelMax = trucos ? 0 : g.conjuros?.nivelMax ?? 0;
      const total = elegiblesAlSubir(cat, g.clase, g.nivel, g.subclase, 9, 'nuevos', p).lista, entran = elegiblesAlSubir(cat, g.clase, g.nivel, g.subclase, nivelMax, 'cambio', p).lista;
      const una = LANZAN(cat, p) <= 1;
      poner({
        ...base(x),
        salen: habs.filter((h) => esConjuroPj(h) && !h.origen && !h.fuente && !h.conjuro?.innato && !deOtra.has(h.id)).flatMap((h) => {
          const f = fichaDe(cat, h);
          if (!f || (f.conjuro.nivel === 0) !== trucos || !(una || total.includes(f))) return [];
          const pide = trucos ? habs.find((o) => opcionPide(g, o.nombre)?.includes(f.nombre)) : undefined;
          return [{ h, ...(pide ? { motivo: `Lo pide ${pide.nombre}` } : {}) }];
        }),
        conjuros: () => entran.filter((y) => (y.conjuro.nivel === 0) === trucos),
      });
      continue;
    }
    if (x.tercio) {
      const l = LANZADORES_TERCIO.find((y) => y.sub === g.subclase?.id);
      if (!l) continue;
      const trucos = x.tercio === 'trucos';
      const niveles = trucos ? [0] : Array.from({ length: nivelMaxTercio(g.nivel) }, (_, i) => i + 1);
      poner({
        ...base(x),
        salen: habs.filter((h) => reglaDeOrigen(h.origen).some((y) => y.sub === l.sub && y.rasgo === 'Spellcasting')).flatMap((h) => {
          const f = fichaDe(cat, h);
          return f && (f.conjuro.nivel === 0) === trucos && !l.fijos?.includes(f.nombre) ? [{ h }] : [];
        }),
        conjuros: (fuera) => {
          // [5e] De sus dos escuelas, salvo que salga uno de los que podían ser de cualquiera (niveles 3, 8, 14 y 20)
          const f = fichaDe(cat, fuera);
          const libre = !l.escuelas || trucos || !l.escuelas.includes(f?.conjuro.escuela ?? '') || /:conjuros:(8|14|20):/.test(fuera.origen ?? '');
          return cat.conjuros.filter((y) => cumpleFiltro(y, { niveles, clases: [l.lista], ...(libre ? {} : { escuelas: l.escuelas }) }));
        },
      });
      continue;
    }
    if (x.rasgo) {
      const de = (h: HabilidadPj) => reglaDeOrigen(h.origen).filter((y) => x.de.includes(y.sub) && x.rasgo!.nombre.test(y.rasgo));
      poner({
        ...base(x), salen: habs.filter((h) => esConjuroPj(h) && de(h).length).map((h) => ({ h })),
        conjuros: (fuera) => {
          const f = fichaDe(cat, fuera), filtro = de(fuera)[0]?.conjuros[0]?.elige;
          if (!f || !filtro) return [];
          const niveles = x.rasgo!.nivel === 'igual' ? [f.conjuro.nivel] : Array.from({ length: (g.conjuros?.nivelMax ?? 0) + 1 }, (_, i) => i);
          return cat.conjuros.filter((y) => cumpleFiltro(y, { ...filtro, niveles }));
        },
      });
    }
  }
  // Las dotes que dan opciones de clase: a cada nivel, o al llegar a uno con mejora de característica
  for (const x of cat.dotes) {
    const m = x.eligeOpcion?.deClase ? OPCION_AL_SUBIR.exec(x.descripcion) : null;
    if (!m || (/Ability Score/.test(m[0]) && !g.mejora)) continue;
    const eleccion = eleccionDeDote(cat, x);
    if (eleccion) poner({ id: `de:${x.id}`, titulo: `${x.nombre}: cambiar ${/invocation/.test(m[0]) ? 'la invocación' : /style/.test(m[0]) ? 'el estilo' : 'una metamagia'}`, dote: x.id, eleccion, salen: habs.filter((h) => h.origen === x.id && !esConjuroPj(h)).map((h) => ({ h })) });
  }
  // Las dotes y los estilos cuyo texto deja cambiar uno de sus conjuros
  for (const x of [...cat.dotes, ...cat.opciones]) {
    if (!habs.some((h) => h.compendioId === x.id && !esConjuroPj(h)) || !dejaCambiar(x, g)) continue;
    poner({
      id: `de:${x.id}`, titulo: `${x.nombre}: cambiar un conjuro`,
      salen: habs.filter((h) => h.origen === x.id && esConjuroPj(h) && huecoDe(cat, x, h)).map((h) => ({ h })),
      conjuros: (fuera) => {
        const f = fichaDe(cat, fuera), h = huecoDe(cat, x, fuera);
        return f && h ? cat.conjuros.filter((y) => cumpleFiltro(y, { ...h.filtro, niveles: [f.conjuro.nivel] })) : [];
      },
    });
  }
  return r;
}

/** El prerrequisito de una opción de esa clase o subclase, por su nombre. */
const opcionPide = (g: Ganancia, nombre: string) => [...(g.clase.elecciones ?? []), ...(g.subclase?.elecciones ?? [])].flatMap((e) => e.opciones ?? []).find((o) => o.nombre === nombre)?.prerrequisito;

/** De qué lista y qué hueco de esa dote (o rasgo) salió un conjuro elegido. */
function huecoDe(cat: Pick<Catalogo, 'conjuros'>, x: ConConjuros, h: HabilidadPj): { lista: number; hueco: number; filtro: FiltroConjuros } | undefined {
  const f = fichaDe(cat, h);
  if (!f) return undefined;
  const hermanos = (l: number) => (x.conjuros?.[l].conjuros ?? []);
  for (let lista = 0; lista < (x.conjuros?.length ?? 0); lista++) {
    if (hermanos(lista).some((c) => c.nombre && conjuroPorNombre([f], c.nombre))) continue;
    // Los de un mismo uso: el truco es `conocido` y el de nivel 1, `largo`
    const hueco = hermanos(lista).findIndex((c) => c.elige && cumpleFiltro(f, c.elige));
    if (hueco >= 0) return { lista, hueco, filtro: hermanos(lista)[hueco].elige! };
  }
  return undefined;
}

/** Los que se cambian de verdad: los que siguen siendo posibles en ese nivel y ya tienen qué sale. */
const elegidos = (d: DecisionesNivel) => Object.entries(d.cambios ?? {});

/** El rasgo que sale con ese cambio. */
export const saleDe = (c: CambioPosible, e: CambioElegido | undefined) => (e ? c.salen.find((x) => claveDe(x.h) === e.fuera) : undefined);

/** Lo que falta o sobra en los cambios elegidos, menos lo que pida la opción que entra (progresion.ts). */
export function faltaEnCambios(cat: Catalogo, g: Ganancia, d: DecisionesNivel, p: Personaje | undefined): string[] {
  if (!elegidos(d).length) return [];
  const falta: string[] = [];
  const posibles = cambiosDeNivel(cat, g, p);
  const grupos = new Set<string>();
  const tiene = new Set((p?.habilidades ?? []).filter((h) => !vaAparte(h)).map((h) => h.compendioId));
  const entran = new Set(d.conjuros ?? []);
  for (const [id, e] of elegidos(d)) {
    const c = posibles.find((x) => x.id === id);
    if (!c) { falta.push('En este nivel no se puede cambiar eso'); continue; }
    if (c.grupo) { if (grupos.has(c.grupo)) falta.push(`${c.titulo}: en este nivel solo puedes hacer uno de esos cambios`); grupos.add(c.grupo); }
    const sale = saleDe(c, e);
    if (!sale) { falta.push(`${c.titulo}: lo que querías cambiar (${e.fuera.split('|')[1] ?? '?'}) ya no está en la ficha`); continue; }
    if (sale.motivo) { falta.push(`${c.titulo}: ${sale.h.nombre} no se puede cambiar. ${sale.motivo}`); continue; }
    if (c.eleccion) { if (!e.opcion) falta.push(`${c.titulo}: elige la que entra por ${sale.h.nombre}`); continue; }
    if (c.pericias) { if (!e.pericia || !c.pericias.includes(e.pericia)) falta.push(`${c.titulo}: elige la que entra por ${sale.h.nombre}`); continue; }
    const x = e.conjuro ? cat.conjuros.find((y) => y.id === e.conjuro) : undefined;
    if (!x) falta.push(`${c.titulo}: elige el que entra por ${sale.h.nombre}`);
    else if (!c.conjuros!(sale.h).includes(x)) falta.push(`${c.titulo}: ${x.nombre} no puede entrar por ${sale.h.nombre}`);
    else if (tiene.has(x.id) || entran.has(x.id)) falta.push(`${c.titulo}: ${x.nombre} ya está en la ficha`);
    else entran.add(x.id);
  }
  return falta;
}

/** Los rasgos que se van de la ficha con esos cambios: el que sale y lo que cuelga de él (los conjuros de una invocación). */
export function quitadosPorCambios(cat: Catalogo, g: Ganancia, d: DecisionesNivel, p: Personaje | undefined): HabilidadPj[] {
  if (!elegidos(d).length || !p) return [];
  const habs = p.habilidades ?? [];
  const fuera = cambiosDeNivel(cat, g, p).flatMap((c) => { const x = saleDe(c, d.cambios?.[c.id])?.h; return !x ? [] : c.pericias ? expertoCon(habs, x) ?? [] : [x]; });
  const ids = new Set(fuera.map((h) => h.id));
  const cuelga = new Set(fuera.filter((h) => !esConjuroPj(h) && h.compendioId && !habs.some((o) => !ids.has(o.id) && !esConjuroPj(o) && o.compendioId === h.compendioId)).map((h) => h.compendioId!));
  return habs.filter((h) => ids.has(h.id) || (h.origen && cuelga.has(h.origen)));
}

/** Los conjuros y las pericias que entran. El conjuro de un rasgo o una dote conserva de dónde viene, su característica y sus usos. */
export function rasgosDeCambios(cat: Catalogo, g: Ganancia, d: DecisionesNivel, p: Personaje, ids: () => string): HabilidadPj[] {
  const r: HabilidadPj[] = [];
  for (const c of cambiosDeNivel(cat, g, p)) {
    const e = d.cambios?.[c.id], sale = saleDe(c, e)?.h, x = e?.conjuro ? cat.conjuros.find((y) => y.id === e.conjuro) : undefined;
    if (sale && c.pericias && e?.pericia) {
      // El rasgo de Experto de aquel nivel, con una habilidad en el sitio de la otra
      const h = expertoCon(p.habilidades ?? [], sale), entra = e.pericia;
      if (h) r.push(rasgoExperto(g.clase, Number(h.compendioId?.split(':').pop()), habsDeExperto(h).map((y) => (sale.id === `${h.id}:${y}` ? entra : y)), ids()));
      continue;
    }
    if (!sale || !x) continue;
    if (sale.fuente?.tipo === 'subclase') {
      const daba = sale.enLugarDe ?? fichaDe(cat, sale)?.id;
      r.push({ ...rasgoDeEntrada(x, ids()), origen: sale.origen, fuente: sale.fuente, ...(x.conjuro.nivel > 0 ? { preparado: true } : {}), ...(daba && daba !== x.id ? { enLugarDe: daba } : {}) });
      continue;
    }
    if (!sale.origen) { r.push({ ...rasgoDeEntrada(x, ids()), ...(x.conjuro.nivel > 0 && g.conjuros?.modo === 'preparados' ? { preparado: true } : {}) }); continue; }
    const fuente: ConConjuros | undefined = [...cat.dotes, ...cat.opciones].find((y) => y.id === sale.origen) ?? reglaDeOrigen(sale.origen).map(comoConConjuros).find((y) => huecoDe(cat, y, sale));
    const hueco = fuente && huecoDe(cat, fuente, sale);
    if (!fuente || !hueco) continue;
    const car = sale.conjuro?.caracteristica;
    const [nuevo] = rasgosDeConjuros({ ...fuente, id: sale.origen }, { conjuros: { lista: hueco.lista, ...(car ? { car } : {}), elegidos: { [hueco.hueco]: [x.id] } } }, nivelTotal(p) + 1, cat.conjuros, ids).filter((h) => h.compendioId === x.id);
    if (nuevo) r.push({ ...nuevo, ...(car && nuevo.conjuro ? { conjuro: { ...nuevo.conjuro, caracteristica: car } } : {}) });
  }
  return r;
}
