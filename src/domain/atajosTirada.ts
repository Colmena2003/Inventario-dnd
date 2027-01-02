// P3 (docs/hoja-de-ruta/ANALISIS-AUTOMATIZACIONES.md): los rasgos que cambian una tirada ya hecha, hechos con las
// piezas de P2 (ajustesTirada.ts). La app enseña su botón solo cuando se puede usar en esa tirada y gasta lo suyo en la
// misma acción (la reacción, un uso, puntos, un espacio); quien juega decide si lo usa (automatizar los números, no las
// decisiones). Es una tabla: cada rasgo dice cuándo sale, qué hace y qué gasta (el formato que usará P4 para los
// rasgos caseros).
//
// Dónde salen:
//   · en la tarjeta de una tirada del registro (ui/mesa/AtajosTirada.tsx);
//   · en la ventana de respuesta del golpe de una criatura (P1, ventanaRespuesta.ts): quien tiene un atajo que sirve
//     contra ese golpe (Suerte, Destello protector, Protección para un aliado, Púas plateadas…) hace que el golpe espere;
//   · al fallar una salvación pendiente (salvacionesPendientes.ts): Indomable, Alma de diamante, Suerte, Inspiración.
//
// Lo que sube la CA del objetivo (Duelista defensivo, Defensa gloriosa) se hace restando al ataque: da lo mismo para
// saber si impacta y la nota lo dice («Duelista defensivo: −3»).

import { temporalesGanados } from './pasivasDote';
import { inspiracionMagica } from './inspiracionMagica';
import { estallaMota, leerMota } from './mota';
import { DUENO } from './usoTexto';
import { normalizar } from './actor';
import { indiceD20, type AjusteTirada } from './ajustesTirada';
import { cambiarCondiciones } from './condiciones';
import { lanzarConjuro } from './conjuros';
import { espaciosDeObjetos } from './conjurosObjeto';
import { total, type Seleccion, type Tirada } from './dados';
import { conTurno } from './duracionTurno';
import { agotadoRecurso, enTurnoDeCombate, gastar } from './economia';
import { edicionPj, type Edicion } from './ediciones';
import { hoja } from './hoja';
import { piesActores } from './proteger';
import { pagoDeConjuro } from './reacciones';
import { clasesDeRegla, FURIA } from './reglas';
import { costeDe, puntosHechiceria } from './metamagia';
import { esPresagio, gastarDadoGolpe } from './descanso';
import { atajosDano } from './atajosDano';
import { deIdHabilidadObjeto, habilidadesDeObjetos, usarHabilidadObjeto } from './habilidadesObjeto';
import { respuestaDeRasgo, type RespuestaAutomatica } from './respuestasRasgo';
import { heroicaDe, textoHeroica } from './inspiracionHeroica';
import { familiarDe } from './companeros';
import { hastaTurno, marcaUsado, nota } from './piezasRasgo';
import type { Caracteristica, EfectoTemporal, Estado, HabilidadPj, Personaje, RespuestaRasgo } from './tipos';
import { aplicarEfecto, quitarEfecto } from './uso';

export type IdAtajo =
  | 'inspiracion' | 'cortantes' | 'suerte' | 'puas' | 'doblar' | 'augurio' | 'indomable' | 'diamante' | 'pies' | 'presciencia'
  | 'destello' | 'sombra' | 'entropica' | 'proteccion' | 'duelista' | 'gloriosa' | 'alas' | 'grito' | 'cola' | 'segunda' | 'desvio' | 'maniobra' | 'runico' | 'buscador' | 'presagio' | 'heroica' | 'familiar' | 'defensor' | 'medalla' | 'giro' | 'calaveras' | 'bengala';

/** Lo que gasta: la marca (un efecto), usos o puntos de un rasgo, o un espacio para un conjuro. */
export type GastoAtajo =
  | { tipo: 'efecto'; efectoId: string }
  | { tipo: 'usos'; habilidadId: string; max: number; n?: number }
  | { tipo: 'conjuro'; habilidadId: string; nivel: number }
  /** Un dado guardado (Presagio): se quita uno con ese valor. */
  | { tipo: 'dado'; habilidadId: string; valor: number }
  /** Un dado de golpe suyo de esas caras. */
  | { tipo: 'golpe'; caras: number }
  /** Un nivel de agotamiento (Convergent Future). */
  | { tipo: 'agotamiento' };

/** Lo que va en la acción: quién lo usa, qué gasta y si gasta su reacción. */
export type UsoAtajo = { personajeId: string; gastos: GastoAtajo[]; reaccion?: true;
  /** El efecto que deja, y en quién (en 2024, la Parada de Duelista defensivo y Protección duran hasta su próximo turno). */
  deja?: { id: string; efecto: EfectoTemporal };
  /** PV temporales que gana quien lo usa. */
  temporales?: number };

export interface Atajo {
  /** El de la tabla o, en uno casero (P4), `casero-<id del rasgo>`. */
  id: IdAtajo | `casero-${string}`;
  nombre: string;
  /** Lo que sale en el botón: «Inspiración +1d8». */
  etiqueta: string;
  titulo: string;
  /** Los dados que hay que tirar (en la mesa) antes de ajustar; sin ellos, el número ya se sabe (Duelista defensivo). */
  seleccion?: Seleccion;
  /** El ajuste con lo que salió en esos dados (0 si no hay dados); `dados`, cada uno por separado. */
  ajuste: (n: number, dados?: readonly number[]) => AjusteTirada;
  uso: UsoAtajo;
  /** Lo que además deja, según lo que ha salido. */
  tras?: (n: number) => Partial<UsoAtajo>;
}

/** De quién es la tirada y para qué, para saber qué atajos salen. */
export interface ContextoTirada {
  t: Tirada;
  /** Quién la ha tirado (id de personaje o «dm»). */
  de: string;
  /** El ataque de una criatura que espera reacciones: a quién va. */
  contra?: string[];
  /** Ese ataque es cuerpo a cuerpo (Duelista defensivo). */
  cac?: boolean;
  /** Quién ataca, si se sabe: para medir hasta él. */
  atacanteId?: string;
  /** No le afecta lo que pide oír o poder quedar hechizado (Cutting Words, 2014). */
  sinEncanto?: true;
  /** Es una salvación con esta CD (Indomable, Alma de diamante: solo si falla). */
  salvacion?: { cd: number; car?: Caracteristica; /** La de concentración (Mind Sharpener). */ concentracion?: true };
  /** En un ataque suyo, a quién apunta. */
  objetivos?: readonly string[];
}

// ── Utilidades ──

export const nivelClase = (p: Personaje, clase: RegExp) => clasesDeRegla(p).reduce((n, c) => (clase.test(normalizar(c.clase)) ? n + c.nivel : n), 0);
const BARDO = /^(bardo|bard)$/;
const GUERRERO = /^(guerrero|fighter)$/;
const MONJE = /^(monje|monk)$/;
export const HECHICERO = /^(hechicero|sorcerer)$/;
const CLERIGO = /^(clerigo|cleric)$/;
/** El dado de inspiración del bardo: d6, d8 a nivel 5, d10 a 10, d12 a 15. */
export const dadoBardo = (nivel: number) => (nivel >= 15 ? 12 : nivel >= 10 ? 10 : nivel >= 5 ? 8 : 6);
const es = (re: RegExp) => (h: Pick<HabilidadPj, 'nombre'>) => re.test(normalizar(h.nombre));
const esInspiracion = (nombre: string) => /^(inspiracion bardica|bardic inspiration)/.test(normalizar(nombre));
const quedan = (h: HabilidadPj, max: number) => h.usos ?? h.usosMax ?? max;
const mod = (e: Estado, p: Personaje, c: Caracteristica) => hoja(e, p).mod[c];
const tiradaSalvacion = (c: ContextoTirada) => !!c.salvacion || /salvaci|saving throw/i.test(c.t.motivo ?? '');
const esPj = (e: Estado, id: string) => e.personajes.some((p) => p.id === id);

/** Un rasgo con usos propios (Destello protector: SAB veces): el rasgo, cuántos le quedan y el gasto. */
function conUsos(p: Personaje, re: RegExp, max: number): { h: HabilidadPj; q: number; gasto: GastoAtajo } | null {
  const h = (p.habilidades ?? []).find(es(re));
  if (!h) return null;
  const q = quedan(h, max);
  return q > 0 ? { h, q, gasto: { tipo: 'usos', habilidadId: h.id, max } } : null;
}

/** Los puntos de un recurso (hechicería, ki o foco): el rasgo que los cuenta, si le quedan `n`. */
export function conPuntos(p: Personaje, re: RegExp, max: number, n: number): { q: number; gasto: GastoAtajo } | null {
  const h = (p.habilidades ?? []).find(es(re));
  if (!h) return null;
  const q = quedan(h, max);
  return q >= n ? { q, gasto: { tipo: 'usos', habilidadId: h.id, max, n } } : null;
}
export const PUNTOS_HECHICERIA = /^(puntos? de hechiceria|sorcery points?|fuente de magia|font of magic)/;
/** En 2024 se llama «Monk's Focus». */
export const PUNTOS_KI = DUENO.ki;

const sel = (caras: number) => ({ [`d${caras}`]: 1 }) as Seleccion;
const desventaja = (n: number): AjusteTirada => ({ tipo: 'modo', modo: 'desventaja', valor: n });

// ── Cuándo y qué ──

/** El Steel Defender de ese personaje, si puede usar su reacción contra quien ataca: en pie, sin gastarla y a 5 pies (si los dos están en el mapa). */
function defensorListo(e: Estado, p: Personaje, atacanteId?: string): { nombre: string } | null {
  const ef = p.efectos?.find((x) => x.invoca?.companero && normalizar(x.nombre) === 'steel defender');
  const i = ef && (e.instancias ?? []).find((x) => x.invocada?.efectoId === ef.id && x.pvActual > 0);
  if (!i || agotadoRecurso(e, i.id, 'reaccion') || p.efectos?.some((x) => x.nombre === marcaUsado('Deflect Attack', 'Deflect Attack'))) return null;
  return atacanteId && (piesActores(e, i.id, atacanteId) ?? 0) > 5 ? null : { nombre: i.nombre };
}

/** Los atajos que este personaje puede usar ahora en esa tirada. */
export function atajosPara(e: Estado, personajeId: string, c: ContextoTirada): Atajo[] {
  const p = e.personajes.find((x) => x.id === personajeId);
  if (!p || p.pvActual <= 0) return [];
  const ed: Edicion = edicionPj(e, p);
  const mia = c.de === p.id;
  const contraMi = !!c.contra?.includes(p.id);
  const contraAliado = !!c.contra?.length && !contraMi && c.contra.some((id) => esPj(e, id));
  const deCriatura = !esPj(e, c.de);
  const d20 = indiceD20(c.t) >= 0;
  const salv = tiradaSalvacion(c);
  const falla = !!c.salvacion && total(c.t) < c.salvacion.cd;
  const reaccion = !agotadoRecurso(e, p.id, 'reaccion');
  const habs = p.habilidades ?? [];
  const r: Atajo[] = [];
  const sumar = (n: number, dados?: string): AjusteTirada => ({ tipo: 'sumar', n, ...(dados ? { dados } : {}) });
  const uso = (gastos: GastoAtajo[], conReaccion = false): UsoAtajo => ({ personajeId: p.id, gastos, ...(conReaccion ? { reaccion: true as const } : {}) });
  // Contra el golpe que espera, a quién protege (para el texto)
  const aQuien = contraMi ? 'a ti' : 'a tu aliado';

  // Inspiración bárdica que lleva encima: en una tirada suya con d20
  const insp = (p.efectos ?? []).find((x) => esInspiracion(x.nombre));
  if (insp && mia && d20) {
    const mota = leerMota(insp), ataque = !!c.objetivos?.length || /· ataque/i.test(c.t.motivo ?? '');
    const caras = Number(insp.modificadores.map((m) => ('texto' in m ? m.texto ?? '' : '')).join(' ').match(/1d(\d+)/)?.[1] ?? 6);
    r.push({
      id: 'inspiracion', nombre: 'Inspiración bárdica', etiqueta: `Inspiración +1d${caras}`, titulo: `Gasta tu inspiración bárdica: suma 1d${caras}`,
      seleccion: sel(caras), ajuste: (n) => sumar(n, `1d${caras}`), uso: uso([{ tipo: 'efecto', efectoId: insp.id }]),
      ...(mota && salv ? { tras: (n) => ({ temporales: Math.max(1, n + mota.car) }) } : {}),
      ...(mota && ataque ? { ajuste: (n) => sumar(n, `1d${caras}; ${estallaMota(mota.cd, n)}`) } : {}),
      ...(mota && !salv && !ataque ? { seleccion: { [`d${caras}`]: 2 } as Seleccion, ajuste: (n, dados) => sumar(dados?.length ? Math.max(...dados) : n, `1d${caras}, el mejor de dos`) } : {}),
    });
  }

  // Magical Inspiration: el mismo dado, en la cura o el daño de un conjuro suyo
  const magica = mia && !d20 && c.t.dados.length ? inspiracionMagica(p) : null;
  const [fuente, que] = (c.t.motivo ?? '').split(' · ');
  if (magica && /^(?:da[nñ]o|curaci[oó]n)/i.test(que ?? '') && habs.some((h) => h.conjuro && normalizar(h.nombre) === normalizar(fuente))) {
    const dado = `1d${magica.caras}`;
    r.push({
      id: 'inspiracion', nombre: 'Inspiración mágica', etiqueta: `Inspiración +${dado}`, titulo: `Gasta tu inspiración bárdica: suma ${dado} a uno de los objetivos del conjuro`,
      seleccion: sel(magica.caras), ajuste: (n) => sumar(n, dado), uso: uso([{ tipo: 'efecto', efectoId: magica.efectoId }]),
    });
  }

  // Inspiración heroica (inspiracionHeroica.ts): 2024 repite el dado; 2014, ventaja si no la tenía ya
  const heroica = heroicaDe(p);
  if (heroica && mia && d20 && (ed === '2024' || c.t.modo !== 'ventaja')) {
    r.push({
      id: 'heroica', nombre: 'Inspiración heroica', etiqueta: ed === '2024' ? 'Inspiración heroica ↻' : `Inspiración (${c.t.modo ? 'sin desventaja' : 'ventaja'})`, titulo: `Gasta tu inspiración: ${textoHeroica(ed)}`,
      seleccion: { d20: 1 },
      // Con ventaja se repite el dado bajo: queda el mejor de los dos
      ajuste: (n) => (ed === '2024' ? { tipo: 'repetir', valor: n, quedar: c.t.modo === 'ventaja' ? 'mayor' : 'nuevo' } : { tipo: 'modo', modo: 'ventaja', valor: n }),
      uso: uso([{ tipo: 'efecto', efectoId: heroica.id }]),
    });
  }

  // Palabras cortantes (reacción, un uso de Inspiración bárdica): ataque, prueba o daño de una criatura, no salvaciones
  const bardica = habs.find((h) => esInspiracion(h.nombre));
  const nb = nivelClase(p, BARDO);
  const oye = !(ed === '2014' && c.sinEncanto) && !(c.atacanteId && (piesActores(e, p.id, c.atacanteId) ?? 0) > 60);
  if (reaccion && deCriatura && !salv && oye && bardica && nb && habs.some(es(/^(cutting words|palabras cortantes|palabras hirientes)$/))) {
    const max = Math.max(1, mod(e, p, 'car'));
    const q = quedan(bardica, max);
    if (q > 0) {
      const caras = dadoBardo(nb);
      r.push({
        id: 'cortantes', nombre: 'Palabras cortantes', etiqueta: `Palabras cortantes −1d${caras}`, titulo: `Reacción: gasta una Inspiración bárdica (te quedan ${q}) y resta 1d${caras}`,
        seleccion: sel(caras), ajuste: (n) => sumar(-n, `1d${caras}`), uso: uso([{ tipo: 'usos', habilidadId: bardica.id, max }], true),
      });
    }
  }

  // Suerte (la dote; no el rasgo del mediano, que no gasta nada): en lo suyo con d20 o en el ataque contra él
  const suerte = habs.find((h) => es(/^(lucky|suerte|afortunado)$/)(h) && (h.tipo === 'dote' || h.usosMax !== undefined));
  if (suerte && d20 && (mia || contraMi)) {
    const max = ed === '2024' ? hoja(e, p).competencia.total : 3;
    const q = quedan(suerte, max);
    const yaTiene = ed === '2024' && c.t.modo === (mia ? 'ventaja' : 'desventaja');
    if (q > 0 && !yaTiene) {
      r.push({
        id: 'suerte', nombre: 'Suerte', etiqueta: `Suerte (${q})`,
        titulo: `Gasta un punto de suerte (te quedan ${q}): ${ed === '2024' ? (mia ? 'ventaja' : 'desventaja a quien te ataca') : (mia ? 'otro d20, te quedas el mejor' : 'otro d20, se queda el peor')}`,
        seleccion: { d20: 1 },
        ajuste: (n) => (ed === '2024' ? { tipo: 'modo', modo: mia ? 'ventaja' : 'desventaja', valor: n } : { tipo: 'repetir', valor: n, quedar: mia ? 'mayor' : 'menor' }),
        uso: uso([{ tipo: 'usos', habilidadId: suerte.id, max }]),
      });
    }
  }

  // Púas plateadas (conjuro de nivel 1, reacción): una criatura acierta o supera; repite y se queda el peor
  const puas = habs.find((h) => h.conjuro && es(/^(silvery barbs|puas plateadas|puas de plata)$/)(h));
  if (puas && reaccion && deCriatura && d20) {
    const espacio = pagoDeConjuro(p, puas, espaciosDeObjetos(e, p), edicionPj(e, p));
    if (espacio) {
      r.push({
        id: 'puas', nombre: 'Púas plateadas', etiqueta: 'Púas plateadas', titulo: 'Reacción y un espacio de nivel 1: repite el d20 y se queda el peor',
        seleccion: { d20: 1 }, ajuste: (n) => ({ tipo: 'repetir', valor: n, quedar: 'menor' }), uso: uso([{ tipo: 'conjuro', habilidadId: puas.id, nivel: 1 }], true),
      });
    }
  }

  // Doblar la suerte (Magia salvaje, reacción y puntos de hechicería): ±1d4 a la tirada de otro
  if (reaccion && !mia && d20 && habs.some(es(/^(bend luck|doblar la suerte|torcer la suerte)$/))) {
    const coste = ed === '2024' ? 1 : 2;
    const pts = conPuntos(p, PUNTOS_HECHICERIA, nivelClase(p, HECHICERO), coste);
    if (pts) {
      const signo = esPj(e, c.de) ? 1 : -1;
      r.push({
        id: 'doblar', nombre: 'Doblar la suerte', etiqueta: `Doblar la suerte ${signo > 0 ? '+' : '−'}1d4`, titulo: `Reacción y ${coste} ${coste === 1 ? 'punto' : 'puntos'} de hechicería (te quedan ${pts.q}): ${signo > 0 ? 'suma' : 'resta'} 1d4`,
        seleccion: sel(4), ajuste: (n) => sumar(signo * n, '1d4'), uso: uso([pts.gasto], true),
      });
    }
  }

  // Augurio cósmico (Círculo de las estrellas, reacción, SAB veces): ±1d6 a cualquier tirada con d20
  const augurio = reaccion && d20 ? conUsos(p, /^(cosmic omen|augurio cosmico|presagio cosmico)$/, Math.max(1, mod(e, p, 'sab'))) : null;
  if (augurio) {
    const signo = mia || esPj(e, c.de) ? 1 : -1;
    r.push({
      id: 'augurio', nombre: 'Augurio cósmico', etiqueta: `Augurio ${signo > 0 ? '+' : '−'}1d6`, titulo: `Reacción (te quedan ${augurio.q}): ${signo > 0 ? 'suma' : 'resta'} 1d6`,
      seleccion: sel(6), ajuste: (n) => sumar(signo * n, '1d6'), uso: uso([augurio.gasto], true),
    });
  }

  // Indomable (guerrero): repite una salvación fallada; 2024 suma su nivel de guerrero
  if (mia && falla) {
    const ng = nivelClase(p, GUERRERO);
    const ind = conUsos(p, /^(indomitable|indomable)$/, ng >= 17 ? 3 : ng >= 13 ? 2 : 1);
    if (ind) {
      const mas = ed === '2024' ? ng : 0;
      r.push({
        id: 'indomable', nombre: 'Indomable', etiqueta: `Indomable (${ind.q})`, titulo: `Repite la salvación${mas ? ` y suma ${mas}` : ''} (te quedan ${ind.q}); cuenta la nueva`,
        seleccion: { d20: 1 }, ajuste: (n) => ({ tipo: 'repetir', valor: n, quedar: 'nuevo', ...(mas ? { mas } : {}) }), uso: uso([ind.gasto]),
      });
    }
  }

  // Alma de diamante (2014) / Superviviente disciplinado (2024): un punto de ki o foco, repite la salvación fallada
  if (mia && falla && habs.some(es(/^(diamond soul|alma de diamante|disciplined survivor|superviviente disciplinado)$/))) {
    const pts = conPuntos(p, PUNTOS_KI, nivelClase(p, MONJE), 1);
    if (pts) {
      r.push({
        id: 'diamante', nombre: ed === '2024' ? 'Superviviente disciplinado' : 'Alma de diamante', etiqueta: `Repetir (1 ${ed === '2024' ? 'foco' : 'ki'})`,
        titulo: `Gasta 1 punto (te quedan ${pts.q}) y repite la salvación; cuenta la nueva`,
        seleccion: { d20: 1 }, ajuste: (n) => ({ tipo: 'repetir', valor: n, quedar: 'nuevo' }), uso: uso([pts.gasto]),
      });
    }
  }

  // Pies afortunados (harengon, reacción): +1d4 a una salvación de DES fallada
  const harengon = habs.some(es(/^(lucky footwork|pies afortunados|paso afortunado)$/)) || /harengon/.test(normalizar(p.raza));
  if (harengon && reaccion && mia && falla && c.salvacion?.car === 'des') {
    r.push({ id: 'pies', nombre: 'Pies afortunados', etiqueta: 'Pies afortunados +1d4', titulo: 'Reacción: suma 1d4 a la salvación de DES', seleccion: sel(4), ajuste: (n) => sumar(n, '1d4'), uso: uso([], true) });
  }

  // Momento de presciencia (conjuro de nivel 8, reacción): tu d20 fallado pasa a 20, o el ataque contra ti a 1
  const presciencia = habs.find((h) => h.conjuro && es(/^(moment of prescience|momento de presciencia)$/)(h));
  if (presciencia && reaccion && d20 && ((mia && (falla || !c.salvacion)) || contraMi)) {
    const hay = pagoDeConjuro(p, presciencia, espaciosDeObjetos(e, p), edicionPj(e, p));
    if (hay) {
      r.push({
        id: 'presciencia', nombre: 'Momento de presciencia', etiqueta: mia ? 'Presciencia: 20' : 'Presciencia: 1', titulo: `Reacción y un espacio de nivel 8: ${mia ? 'tu d20 pasa a 20' : 'el d20 del ataque pasa a 1'}`,
        ajuste: () => ({ tipo: 'valor', valor: mia ? 20 : 1 }), uso: uso([{ tipo: 'conjuro', habilidadId: presciencia.id, nivel: 8 }], true),
      });
    }
  }

  // Presagio (adivino): cualquier d20 que vea, el suyo o el de otro, pasa a valer uno de sus dados guardados
  const presagio = habs.find((h) => esPresagio(h.nombre) && h.dadosGuardados?.length);
  if (presagio && d20) {
    for (const v of [...new Set(presagio.dadosGuardados)].sort((a, b) => b - a)) {
      r.push({ id: 'presagio', nombre: 'Presagio', etiqueta: 'Presagio ' + v, titulo: 'Gasta tu dado de Presagio: el d20 pasa a ser ' + v, ajuste: () => ({ tipo: 'valor', valor: v }), uso: uso([{ tipo: 'dado', habilidadId: presagio.id, valor: v }]) });
    }
  }
  // Hechizo buscador (metamagia): tu ataque de conjuro se repite y cuenta el nuevo
  const buscador = habs.find(es(/^seeking spell$/));
  const ataqueConjuro = mia && d20 && habs.some((h) => h.conjuro && normalizar(c.t.motivo ?? '').startsWith(normalizar(`${h.nombre} · ataque`)));
  if (buscador && ataqueConjuro) {
    const coste = costeDe('buscador', buscador, 0, ed);
    const pts = puntosHechiceria(p, coste);
    if (pts) {
      r.push({ id: 'buscador', nombre: 'Hechizo buscador', etiqueta: `Buscador (${coste} pt)`, titulo: `Gasta ${coste} ${coste === 1 ? 'punto' : 'puntos'} de hechicería (te quedan ${pts.q}): repite el ataque y cuenta el nuevo`, seleccion: { d20: 1 }, ajuste: (n) => ({ tipo: 'repetir', valor: n, quedar: 'nuevo' }), uso: uso([pts.gasto]) });
    }
  }
  // Las razas, dotes y opciones que cambian una tirada (respuestasRasgo.ts)
  // y los poderes de los objetos mágicos que lleva puestos (un Ring of Evasion)
  const deObjetos = habilidadesDeObjetos(e, p);
  for (const h of [...habs, ...deObjetos]) {
    if (h.mecanicas?.some((m) => m.tipo === 'respuesta')) continue;
    const x = respuestaDeRasgo(e, p, h, c);
    const a = x && atajoCasero(e, p, h, { tipo: 'respuesta', ...x.m }, c, { mia, contraMi, deCriatura, d20, salv, falla, reaccion }, x);
    if (a) r.push(a);
  }
  r.push(...atajosDano(e, p, c));
  // P4: los rasgos caseros (o cualquiera) con su respuesta escrita en la ficha
  for (const h of [...habs, ...deObjetos]) {
    for (const m of h.mecanicas ?? []) {
      if (m.tipo !== 'respuesta') continue;
      const a = atajoCasero(e, p, h, m, c, { mia, contraMi, deCriatura, d20, salv, falla, reaccion });
      if (a) r.push(a);
    }
  }

  // [2024] Warlike Familiar: la reacción es de su familiar, no suya. «The bonus is equal to your Proficiency Bonus»
  if (d20 && (contraMi || contraAliado) && habs.some(es(/^warlike familiar$/)) && familiarDe(p)) {
    const b = hoja(e, p).competencia.total;
    r.push({ id: 'familiar', nombre: 'Familiar guerrero', etiqueta: `Familiar +${b} CA`, titulo: `Reacción de tu familiar, si está a 5 pies: +${b} a la CA ${aQuien} contra este ataque`, ajuste: () => sumar(-b), uso: uso([]) });
  }

  // Deflect Attack del Steel Defender: la reacción es del defensor. «Imposes disadvantage on the attack roll of one creature it
  // can see that is within 5 feet of it, provided the attack roll is against a creature other than the defender»
  const defensor = d20 && deCriatura && (contraMi || contraAliado) && c.t.modo !== 'desventaja' ? defensorListo(e, p, c.atacanteId) : null;
  if (defensor) {
    const nombre = 'Deflect Attack', usado = marcaUsado(nombre, nombre);
    r.push({
      id: 'defensor', nombre, etiqueta: 'Defensor: desventaja', titulo: `Reacción de ${defensor.nombre}, a 5 pies de quien ataca: desventaja al ataque ${aQuien}`,
      seleccion: { d20: 1 }, ajuste: desventaja,
      uso: { ...uso([]), ...(enTurnoDeCombate(e, p.id) ? { deja: { id: p.id, efecto: { id: `ef-defensor-${c.t.id}`, nombre: usado, modificadores: [], duracion: conTurno(hastaTurno('inicio'), e) } } } : {}) },
    });
  }

  // ── Contra el golpe de una criatura que espera ──
  if (!reaccion || !d20 || (!contraMi && !contraAliado)) return r;

  // Destello protector (dominio de la Luz, SAB veces): desventaja al ataque; a un aliado, 2024 o el Destello mejorado
  const nc = nivelClase(p, CLERIGO);
  const destello = conUsos(p, /^(warding flare|destello protector|destello de proteccion)$/, Math.max(1, mod(e, p, 'sab')));
  if (destello && c.t.modo !== 'desventaja' && (contraMi || ed === '2024' || nc >= 6)) {
    r.push({
      id: 'destello', nombre: 'Destello protector', etiqueta: `Destello (${destello.q})`, titulo: `Reacción (te quedan ${destello.q}): desventaja al ataque ${aQuien}`,
      seleccion: { d20: 1 }, ajuste: desventaja, uso: uso([destello.gasto], true),
    });
  }
  // Esquiva sombría (Acechador en la penumbra) y Guarda entrópica (Primigenio, una por descanso): desventaja al de ti
  if (contraMi && c.t.modo !== 'desventaja' && habs.some(es(/^(shadowy dodge|esquiva sombria|esquiva umbria)$/))) {
    r.push({ id: 'sombra', nombre: 'Esquiva sombría', etiqueta: 'Esquiva sombría', titulo: 'Reacción: desventaja a este ataque', seleccion: { d20: 1 }, ajuste: desventaja, uso: uso([], true) });
  }
  const entropica = contraMi && c.t.modo !== 'desventaja' ? conUsos(p, /^(entropic ward|guarda entropica|proteccion entropica)$/, 1) : null;
  if (entropica) {
    r.push({ id: 'entropica', nombre: 'Guarda entrópica', etiqueta: 'Guarda entrópica', titulo: 'Reacción (una por descanso): desventaja a este ataque', seleccion: { d20: 1 }, ajuste: desventaja, uso: uso([entropica.gasto], true) });
  }
  // Estilo de combate Protección: con escudo, desventaja al ataque a un aliado a 5 pies
  // [2024] «and all other attack rolls against the target until the start of your next turn»
  if (contraAliado && c.t.modo !== 'desventaja' && habs.some(es(/^(protection|proteccion)$/))) {
    const aliado = c.contra!.find((id) => id !== p.id && esPj(e, id))!;
    const deja = ed === '2024' ? { deja: { id: aliado, efecto: { id: `ef-proteccion-${c.t.id}`, nombre: 'Protección', origen: p.nombre, lanzadorId: p.id, duracion: hastaTurno('inicio', p.id), modificadores: [nota('Los ataques contra ti tienen desventaja'), nota('Se acaba si quien te protege se aleja más de 5 pies')] } } } : {};
    r.push({
      id: 'proteccion', nombre: 'Protección', etiqueta: 'Protección', titulo: `Reacción (con escudo, a 5 pies): desventaja al ataque a tu aliado${ed === '2024' ? ' y a los demás hasta tu próximo turno' : ''}`,
      seleccion: { d20: 1 }, ajuste: desventaja, uso: { ...uso([], true), ...deja },
    });
  }
  // Duelista defensivo: +competencia a la CA contra un ataque cuerpo a cuerpo
  if (contraMi && c.cac && habs.some(es(/^(defensive duelist|duelista defensivo)$/))) {
    const b = hoja(e, p).competencia.total;
    // [2024] «You gain this bonus to your AC against melee attacks until the start of your next turn»
    const deja = ed === '2024' ? { deja: { id: p.id, efecto: { id: `ef-parada-${c.t.id}`, nombre: 'Parada', duracion: hastaTurno('inicio'), modificadores: [{ objetivo: 'ca:cac' as const, valor: b }] } } } : {};
    r.push({ id: 'duelista', nombre: 'Duelista defensivo', etiqueta: `Duelista +${b} CA`, titulo: `Reacción (con un arma sutil): +${b} a la CA contra este ataque${ed === '2024' ? ' y los demás cuerpo a cuerpo hasta tu próximo turno' : ''}`, ajuste: () => sumar(-b), uso: { ...uso([], true), ...deja } });
  }
  // Defensa gloriosa (Juramento de gloria, CAR veces): +CAR a la CA, a ti o a un aliado a 10 pies
  const gloriosa = conUsos(p, /^(glorious defense|defensa gloriosa)$/, Math.max(1, mod(e, p, 'car')));
  if (gloriosa) {
    const b = Math.max(1, mod(e, p, 'car'));
    r.push({ id: 'gloriosa', nombre: 'Defensa gloriosa', etiqueta: `Defensa gloriosa +${b} CA`, titulo: `Reacción (te quedan ${gloriosa.q}): +${b} a la CA ${aQuien} contra este ataque`, ajuste: () => sumar(-b), uso: uso([gloriosa.gasto], true) });
  }
  // Gift of the Metallic Dragon (competencia veces): +competencia a la CA, a ti o a un aliado a 5 pies
  const pb = () => hoja(e, p).competencia.total;
  const alas = conUsos(p, /^gift of the metallic dragon$/, pb());
  if (alas) r.push({ id: 'alas', nombre: 'Alas protectoras', etiqueta: `Alas +${pb()} CA`, titulo: `Reacción (te quedan ${alas.q}): +${pb()} a la CA ${aQuien} contra este ataque`, ajuste: () => sumar(-pb()), uso: uso([alas.gasto], true) });
  // [2024] Gathered Whispers, Unearthly Scream (competencia veces): +competencia a tu CA contra este ataque
  const grito = contraMi ? conUsos(p, /^gathered whispers$/, pb()) : null;
  if (grito) r.push({ id: 'grito', nombre: 'Grito sobrenatural', etiqueta: `Grito +${pb()} CA`, titulo: `Reacción (te quedan ${grito.q}): +${pb()} a tu CA contra este ataque`, ajuste: () => sumar(-pb()), uso: uso([grito.gasto], true) });
  // Form of the Beast, la cola: +1d8 a la CA mientras dure la Furia
  if (contraMi && (p.efectos ?? []).some((x) => x.nombre === FURIA) && habs.some(es(/^form of the beast$/))) {
    r.push({ id: 'cola', nombre: 'Cola', etiqueta: 'Cola +1d8 CA', titulo: 'Reacción (si has elegido la cola, a 10 pies): +1d8 a tu CA contra este ataque', seleccion: sel(8), ajuste: (n) => sumar(-n, '1d8'), uso: uso([], true) });
  }
  // Second Chance (mediano, una por descanso): el atacante repite la tirada
  const segunda = contraMi ? conUsos(p, /^second chance$/, 1) : null;
  if (segunda) r.push({ id: 'segunda', nombre: 'Segunda oportunidad', etiqueta: 'Segunda oportunidad', titulo: 'Reacción (una por descanso): el atacante repite el d20', seleccion: { d20: 1 }, ajuste: (n) => ({ tipo: 'repetir', valor: n, quedar: 'nuevo' }), uso: uso([segunda.gasto], true) });
  // Desvío arcano (Magia de guerra): +2 a la CA
  if (contraMi && habs.some(es(/^(arcane deflection|desvio arcano)$/))) {
    r.push({ id: 'desvio', nombre: 'Desvío arcano', etiqueta: 'Desvío arcano +2 CA', titulo: 'Reacción: +2 a la CA contra este ataque (hasta tu próximo turno, solo trucos)', ajuste: () => sumar(-2), uso: uso([], true) });
  }
  // Objetos mágicos: +5 a la CA. El medallón, hasta su próximo turno y una sola vez; el bastón, contra este ataque
  for (const h of contraMi ? deObjetos : []) {
    const n = normalizar(h.nombre), medalla = n === 'medal of the horizonback';
    if ((!medalla && !n.startsWith('attack deflection')) || quedan(h, 1) <= 0) continue;
    r.push({
      id: medalla ? 'medalla' : 'giro', nombre: h.nombre, etiqueta: `${medalla ? 'Medalla' : 'Bastón'} +5 CA`,
      titulo: medalla ? 'Reacción: +5 a tu CA hasta tu próximo turno, también contra este ataque. Una sola vez: la medalla deja de ser mágica' : 'Reacción (una por descanso, en forma de bastón): +5 a tu CA contra este ataque',
      ajuste: () => sumar(-5),
      uso: { ...uso([{ tipo: 'usos', habilidadId: h.id, max: h.usosMax ?? 1 }], true), ...(medalla ? { deja: { id: p.id, efecto: { id: `ef-medalla-${c.t.id}`, nombre: h.nombre, duracion: hastaTurno('inicio', p.id), modificadores: [{ objetivo: 'ca' as const, valor: 5 }] } } } : {}) },
    });
  }
  // Chattering (Staff of Skulls): desventaja al ataque contra cualquiera; Skyblinder Staff, al de una criatura voladora contra ti
  for (const h of c.t.modo !== 'desventaja' ? deObjetos : []) {
    const n = normalizar(h.nombre), calaveras = n === 'chattering';
    if (!calaveras && !(contraMi && n.startsWith('skyblinder staff') && /disadvantage on the attack roll/i.test(h.descripcion ?? ''))) continue;
    r.push({
      id: calaveras ? 'calaveras' : 'bengala', nombre: calaveras ? 'Chattering' : 'Skyblinder Staff', etiqueta: calaveras ? 'Calaveras: desventaja' : 'Destello: desventaja',
      titulo: calaveras ? `Reacción, si quien ataca está a 30 pies: desventaja al ataque ${aQuien}` : 'Reacción, si quien ataca vuela y está a 30 pies: desventaja a este ataque. Después salva CON CD 15 o queda cegado hasta su próximo turno (a mano)',
      seleccion: { d20: 1 }, ajuste: desventaja, uso: uso([], true),
    });
  }
  // Maniobra protectora (Caballero, CON veces): +1d8 a la CA, a ti o a un aliado a 5 pies
  const maniobra = conUsos(p, /^(warding maneuver|maniobra protectora|maniobra defensiva)$/, Math.max(1, mod(e, p, 'con')));
  if (maniobra) {
    r.push({ id: 'maniobra', nombre: 'Maniobra protectora', etiqueta: 'Maniobra +1d8 CA', titulo: `Reacción (te quedan ${maniobra.q}): +1d8 a la CA ${aQuien}`, seleccion: sel(8), ajuste: (n) => sumar(-n, '1d8'), uso: uso([maniobra.gasto], true) });
  }
  // Escudo rúnico (Caballero rúnico, competencia veces): el ataque a un aliado se repite y cuenta el nuevo
  const runico = contraAliado ? conUsos(p, /^(runic shield|escudo runico)$/, hoja(e, p).competencia.total) : null;
  if (runico) {
    r.push({ id: 'runico', nombre: 'Escudo rúnico', etiqueta: `Escudo rúnico (${runico.q})`, titulo: 'Reacción: el ataque a tu aliado se repite y cuenta el nuevo', seleccion: { d20: 1 }, ajuste: (n) => ({ tipo: 'repetir', valor: n, quedar: 'nuevo' }), uso: uso([runico.gasto], true) });
  }
  return r;
}

// ── P4: la respuesta de un rasgo casero ──

const CAR_CORTA: Record<string, Caracteristica> = { fue: 'fue', des: 'des', con: 'con', int: 'int', sab: 'sab', car: 'car', str: 'fue', dex: 'des', wis: 'sab', cha: 'car' };

/** Lee «1d8», «2», «1d4+prof», «−car», «nivel»: los dados que hay que tirar y lo fijo. Null si no se entiende. */
export function leerCantidad(e: Estado, p: Personaje, texto: string | undefined): { dados?: string; seleccion?: Seleccion; fijo: number } | null {
  const s = normalizar(texto ?? '').replace(/\s+/g, '').replace(/−/g, '-');
  if (!s) return { fijo: 0 };
  const sel: Record<string, number> = {};
  const dados: string[] = [];
  let fijo = 0;
  let resto = s;
  for (const m of s.matchAll(/([+-]?)(\d*d\d+|\d+|prof|comp|competencia|nivel|fue|des|con|int|sab|car|str|dex|wis|cha)/g)) {
    resto = resto.replace(m[0], '');
    const signo = m[1] === '-' ? -1 : 1;
    const x = m[2];
    const d = x.match(/^(\d*)d(\d+)$/);
    if (d) {
      if (signo < 0) return null;
      const n = Number(d[1] || 1);
      sel[`d${d[2]}`] = (sel[`d${d[2]}`] ?? 0) + n;
      dados.push(`${n}d${d[2]}`);
    } else if (/^\d+$/.test(x)) fijo += signo * Number(x);
    else if (/^(prof|comp|competencia)$/.test(x)) fijo += signo * hoja(e, p).competencia.total;
    else if (x === 'nivel') fijo += signo * p.clases.reduce((t, c) => t + c.nivel, 0);
    else fijo += signo * hoja(e, p).mod[CAR_CORTA[x]];
  }
  if (resto.replace(/[+]/g, '')) return null;
  return { ...(dados.length ? { dados: dados.join(' + '), seleccion: sel as Seleccion } : {}), fijo };
}

interface Situacion { mia: boolean; contraMi: boolean; deCriatura: boolean; d20: boolean; salv: boolean; falla: boolean; reaccion: boolean }

function atajoCasero(e: Estado, p: Personaje, h: HabilidadPj, m: RespuestaRasgo, c: ContextoTirada, s: Situacion, auto?: RespuestaAutomatica): Atajo | null {
  if (!s.d20) return null;
  if (m.reaccion && !s.reaccion) return null;
  // De quién es la tirada
  const deAliado = !s.mia && !s.deCriatura;
  if (m.de === 'mia' && !s.mia) return null;
  if (m.de === 'aliado' && !deAliado) return null;
  if (m.de === 'enemigo' && !s.deCriatura) return null;
  // Qué tirada es
  const ataque = !!c.contra?.length || /(^| · )ataque\b|attack/i.test(c.t.motivo ?? '');
  if (m.tirada === 'ataque' && !ataque) return null;
  if (m.tirada === 'salvacion' && !s.salv) return null;
  if (m.tirada === 'prueba' && (ataque || s.salv)) return null;
  // Contra quién va el ataque que espera
  if (m.contra && c.contra?.length) {
    if (m.contra === 'mi' && !s.contraMi) return null;
    if (m.contra === 'aliado' && !c.contra.some((id) => esPj(e, id))) return null;
  }
  // Solo si cambia algo: una salvación propia o de un aliado que falla (lo del enemigo lo filtra la ventana del golpe)
  if (m.soloSiCambia && !s.deCriatura && c.salvacion && !s.falla) return null;
  // Lo que gasta
  const gastos: GastoAtajo[] = [...(auto?.gastos ?? [])];
  // Los usos de un conjuro que también va por espacios son sus lanzamientos gratis: los gasta al lanzarlo
  const cuentaUsos = h.usosMax != null && !auto?.sinUso && !auto?.gastos && !(h.conjuro?.nivel && h.usosGratis);
  if (h.usosMax != null && cuentaUsos) {
    if (quedan(h, h.usosMax) <= 0) return null;
    gastos.push({ tipo: 'usos', habilidadId: h.id, max: h.usosMax });
  }
  if (h.conjuro?.nivel && !h.conjuro.innato) {
    if (!pagoDeConjuro(p, h, espaciosDeObjetos(e, p), edicionPj(e, p))) return null;
    gastos.push({ tipo: 'conjuro', habilidadId: h.id, nivel: h.conjuro.nivel });
  }
  const usado = marcaUsado(h.nombre, h.nombre);
  if ((auto?.porRonda || auto?.porFuria) && p.efectos?.some((x) => x.nombre === usado)) return null;
  const deja: Pick<UsoAtajo, 'deja'> = auto?.porRonda && enTurnoDeCombate(e, p.id)
    ? { deja: { id: p.id, efecto: { id: `ef-usado-${h.id}-${c.t.id}`, nombre: usado, modificadores: [], duracion: conTurno(hastaTurno('inicio'), e) } } }
    // «You can use this ability only once per rage»: la marca se va con la Furia
    : auto?.porFuria ? { deja: { id: p.id, efecto: { id: `ef-usado-${h.id}-${c.t.id}`, nombre: usado, modificadores: [], duracion: { tipo: 'indefinida' }, mientras: FURIA } } } : {};
  if (auto?.falta) {
    return { id: `casero-${h.id}`, nombre: h.nombre, etiqueta: `${h.nombre}: impacta`, titulo: `${h.nombre}${auto.aviso ? ` (${auto.aviso})` : ''}`, ajuste: () => ({ tipo: 'impacta', falta: auto.falta! }), uso: { personajeId: p.id, gastos, ...deja } };
  }
  const q = leerCantidad(e, p, m.cantidad);
  if (!q) return null;
  const fijo = q.fijo;
  const masFijo = fijo ? `${fijo > 0 ? '+' : '−'}${Math.abs(fijo)}` : '';
  const que = (q.dados ?? '') + (q.dados && fijo ? ` ${masFijo}` : q.dados ? '' : String(Math.abs(fijo)));
  let ajuste: (n: number) => AjusteTirada;
  let seleccion: Seleccion | undefined;
  let etiqueta: string;
  switch (m.pieza) {
    case 'sumar': case 'restar': {
      const signo = m.pieza === 'restar' ? -1 : 1;
      seleccion = q.seleccion;
      ajuste = (n) => ({ tipo: 'sumar', n: signo * (n + fijo), ...(q.dados ? { dados: q.dados } : {}) });
      etiqueta = `${h.nombre} ${signo < 0 ? '−' : '+'}${que}`;
      if (!q.dados && !fijo) return null;
      break;
    }
    case 'repetir': case 'repetir-mejor': case 'repetir-peor': {
      const quedar = m.pieza === 'repetir' ? 'nuevo' : m.pieza === 'repetir-mejor' ? 'mayor' : 'menor';
      seleccion = { d20: 1 } as Seleccion;
      ajuste = (n) => ({ tipo: 'repetir', valor: n, quedar, ...(fijo ? { mas: fijo } : {}) });
      etiqueta = `${h.nombre} ↻${fijo ? ` ${masFijo}` : ''}`;
      break;
    }
    case 'ventaja': case 'desventaja': {
      const modo = m.pieza;
      if (c.t.modo === modo) return null;
      // Con la contraria puesta se anulan: no hay otro d20 que tirar
      if (!c.t.modo) seleccion = { d20: 1 } as Seleccion;
      ajuste = (n) => ({ tipo: 'modo', modo, valor: n });
      etiqueta = `${h.nombre} (${c.t.modo ? `sin ${c.t.modo}` : modo})`;
      break;
    }
    case 'valor': {
      const v = Math.min(20, Math.max(1, fijo || 20));
      ajuste = () => ({ tipo: 'valor', valor: v });
      etiqueta = `${h.nombre} → ${v}`;
      break;
    }
  }
  const gasta = [m.reaccion ? 'reacción' : '', cuentaUsos ? `un uso (te quedan ${quedan(h, h.usosMax!)})` : '', auto?.gastos?.[0]?.tipo === 'golpe' ? 'un dado de golpe' : auto?.gastos?.length ? auto.deQue ?? 'un dado de superioridad' : '', h.conjuro?.nivel ? `un espacio de nivel ${h.conjuro.nivel}` : ''].filter(Boolean);
  return {
    id: `casero-${h.id}`, nombre: h.nombre, etiqueta, seleccion, ajuste,
    titulo: `${h.nombre}${gasta.length ? ` · gasta ${gasta.join(', ')}` : ''}${auto?.aviso ? ` (${auto.aviso})` : ''}`,
    uso: { personajeId: p.id, gastos, ...(m.reaccion ? { reaccion: true as const } : {}), ...deja },
  };
}

// ── Gastar ──

/** Gasta lo del atajo (y la reacción). Falla si ya no está: la marca se usó, no quedan usos, ni espacio, ni reacción. */
export function gastarAtajo(e: Estado, u: UsoAtajo): Estado {
  const id = u.personajeId;
  const p0 = e.personajes.find((x) => x.id === id);
  if (!p0) throw new Error('Ese personaje ya no está');
  let r = e;
  if (u.reaccion) {
    if (agotadoRecurso(r, id, 'reaccion')) throw new Error(`${p0.nombre} ya ha gastado su reacción`);
    r = gastar(r, id, 'reaccion');
  }
  for (const g of u.gastos) {
    const p = r.personajes.find((x) => x.id === id)!;
    if (g.tipo === 'efecto') {
      if (!(p.efectos ?? []).some((x) => x.id === g.efectoId)) throw new Error('Esa inspiración ya se ha usado');
      r = quitarEfecto(r, id, g.efectoId);
      continue;
    }
    if (g.tipo === 'agotamiento') { r = cambiarCondiciones(r, id, { agotamiento: (p.agotamiento ?? 0) + 1 }); continue; }
    if (g.tipo === 'golpe') { r = gastarDadoGolpe(r, id, g.caras, 1); continue; }
    // Los usos o las cargas de un objeto mágico
    if (g.tipo === 'usos' && deIdHabilidadObjeto(g.habilidadId)) {
      for (let k = 0; k < (g.n ?? 1); k++) r = usarHabilidadObjeto(r, id, g.habilidadId, -1);
      continue;
    }
    const h = (p.habilidades ?? []).find((x) => x.id === g.habilidadId);
    if (!h) throw new Error('Ese rasgo ya no está');
    if (g.tipo === 'dado') {
      const i = (h.dadosGuardados ?? []).indexOf(g.valor);
      if (i < 0) throw new Error('Ese dado de ' + h.nombre + ' ya se ha usado');
      r = { ...r, personajes: r.personajes.map((x) => (x.id !== id ? x : { ...x, habilidades: (x.habilidades ?? []).map((y) => (y.id === h.id ? { ...y, dadosGuardados: (y.dadosGuardados ?? []).filter((_, j) => j !== i) } : y)) })) };
      continue;
    }
    if (g.tipo === 'conjuro') {
      const espacio = pagoDeConjuro(p, h, espaciosDeObjetos(r, p), edicionPj(r, p));
      if (!espacio && !h.conjuro?.innato) throw new Error(`No te quedan espacios para ${h.nombre}`);
      r = lanzarConjuro(r, id, h.id, espacio ?? { nivel: 0 });
      continue;
    }
    const n = g.n ?? 1;
    const q = quedan(h, g.max);
    if (q < n) throw new Error(`No te quedan ${n > 1 ? 'puntos' : 'usos'} de ${h.nombre}`);
    r = {
      ...r,
      personajes: r.personajes.map((x) => (x.id !== id ? x
        : { ...x, habilidades: (x.habilidades ?? []).map((y) => (y.id === h.id ? { ...y, usosMax: y.usosMax ?? g.max, usos: q - n } : y)) })),
    };
  }
  if (u.deja) r = aplicarEfecto(r, [u.deja.id], u.deja.efecto);
  if (u.temporales) r = { ...r, personajes: r.personajes.map((x) => (x.id === id ? { ...x, pvTemporales: Math.max(x.pvTemporales ?? 0, temporalesGanados(x, u.temporales!)) } : x)) };
  return r;
}

/** Los rasgos que esta tabla resuelve por su nombre, sin receta: su botón sale en la tirada que toca. */
const CON_ATAJO = /^(?:lucky footwork|protection|defensive duelist|gift of the metallic dragon|second chance|warlike familiar)$/;
export const tieneAtajo = (h: Pick<HabilidadPj, 'nombre'>) => CON_ATAJO.test(normalizar(h.nombre));

/** Los que tienen aquí su atajo y también una receta que solo gasta la reacción: su ficha dice dónde salen (misReacciones.ts). */
export const SALE_EN_LA_TIRADA = /^(?:warding flare|entropic ward|shadowy dodge|indomitable|indomable|warding maneuver|runic shield|arcane deflection|glorious defense)$/;
