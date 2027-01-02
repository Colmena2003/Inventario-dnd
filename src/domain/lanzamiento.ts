// Lanzar un conjuro de verdad: gasta el espacio, tira los dados y aplica lo que hace a los objetivos elegidos.
// Va en dos pasos, como usar un objeto (uso.ts): `prepararLanzamiento` lo decide todo y tira los dados una sola
// vez; `aplicarLanzamiento` es puro y repetible, para que la sincronización pueda rehacerlo sobre un estado más
// nuevo sin que cambien los números. Los enemigos no tienen PV en la app: su resultado queda en la tarjeta del
// registro, con el total y la CD, y lo aplica la mesa.

import { esTrucoDeArma, reglaTrucoArma } from './trucosArma';
import { conModo } from './modosConjuro';
import { lanzaEnForma } from './formaSalvaje';
import { motivoFormas, motivoNoAfecta, notaForma, textoForma } from './polimorfar';
import { transformacionDe } from './transformaciones';
import { ADIVINO, espacioDeAdivino } from './adivino';
import { conTrucoPotente, ESCULPIR, esculpe, esculpidos, falloMitad, falloPotente } from './evocador';
import { alSuperarDe, tirarSalvacion } from './salvaciones';
import { aplicarConsecuencia, pendienteLuego, salvacionesPedidas, type Consecuencia } from './salvacionesPendientes';
import { desventajaContraConjurosDe, gastarSalvaPeor } from './golpesDeClase';
import type { AlImpactar } from './trasGolpe';
import { incapaz } from './pruebasActor';
import { inmuneAlConjuro, superaLosConjuros } from './defensaCriatura';
import { condicionesDe, inmuneAlSueno, ventajaContraCondicion, ventajaContraConjuros } from './resistenciaMagica';
import { absorbe, actorDe, ajustarDano, cambiarCondicionesActor, curarActor, danarActor, esActor, fijarPvTemporalesActor, rasgosDe, tipoDano } from './actor';
import { evitaMitad } from './rasgosCriatura';
import { ABREV_CAR } from './catalogo';
import { carDeConjuro } from './carDeClase';
import { textoEnPies } from './distancias';
import { apuntarArma, bonoCobertura, contraObjetivo, fuentesApunte, modoConMapa, textoContra, type Contra } from './apuntar';
import { fuentesDeValor, tiradaDeValor } from './ataques';
import { criticoContra } from './marcas';
import { cdPorDano, estadoMuerte, fijarSalvacionesMuerte, recibirDano, SALVACIONES_MUERTE } from './automatizacion';
import { formulaLanzada, gastarEspacio, lanzarConjuro, opcionesDe } from './conjuros';
import { espaciosDeObjetos } from './conjurosObjeto';
import { colchon, pvGuarda } from './guardas';
import { azar, CASEROS, crearTirada, ESTILO_DM, estiloDe, parsearFormula, QUIEN_DM, tirar, total, type Tirada } from './dados';
import { describirEfecto } from './describir';
import { edicionDe, edicionDeActor, edicionPj } from './ediciones';
import { escenaDe } from './escenas';
import { conAjusteD20, conVentaja, curaAlMaximo, sumar, valor } from './efectos';
import { suerteMediano } from './pasivasClase';
import { efectosDeTarjeta, efectosParaTarjeta } from './efectosAtaque';
import { faseDano, formulaConMod, mecanicaDe, prepararTiradaHab, siguienteAtaque, tiradasDe, type BonosConjuro } from './habilidades';
import { hoja, type Hoja } from './hoja';
import { efectosDeConjuro, temporalesAlLanzar, pasivasCuracion, pasivasDano, type ContextoLanzamiento } from './mecanicasRasgo';
import { EFECTO_EMPUJE_CONJURO, EMPUJE_AL_FALLAR, escenaDeAmbos } from './empuje';
import { cambiarPv, estaMuerto, fijarPvTemporales } from './personajes';
import { anotar, DESCRIPCION_MAX } from './registro';
import { conjuroTurnoDe, conjurosDelTurno, darAtaques, motivoConjuroEnTurno } from './economia';
import { aplicarMetamagia, potenciar, type IdMetamagia } from './metamagia';
import type { UsoAtajo } from './atajosTirada';
import { alLanzarGratis, gratisDeDote, hablaConMonstruos, monstruosidadTonta } from './conjurosDeDote';
import type { PagoDote } from './pagosDote';
import { ajusteCura, alcanceConDotes, ajusteDanoConjuro, conAjuste, precisionElfica, resistenciasIgnoradas, temporalesGanados } from './pasivasDote';
import { nivelTotal, primerNombre } from './reglas';
import { gastarSobrecanal, type Sobrecanalizado } from './sobrecanalizar';
import { aplicarEfecto, concentracionDe, quitarEfecto, MINUTO, terminarConcentracion, textoDuracion } from './uso';
import type {
  DanoPendiente, DatosConjuro, EfectoAtaque, EfectoTemporal, GolpeEspera, InvocaDe, EntradaRegistro, Escala, Estado, HabilidadPj, Modificador, ObjetivosConjuro, ParteDano, Personaje, ResultadoObjetivo,
  FormaDeConjuro, SiguienteDano, TarjetaLanzamiento, TiradaHab, TipoConjuro, AreaEnMapa, SalvacionTirada, GolpeObjetivo, Caracteristica,
} from './tipos';
import { alcanceDe } from './alcances';
import { objetivosDeRasgo } from './mejorasDeRasgo';
import { salvacionRepetida } from './condicionesConjuro';
import { accionesDe, montarAcciones } from './accionesActivas';
import { botonesInvocada, controlInstantaneo, invocadaDe, traeCriaturas } from './invocaciones';
import { inspiracionAlLanzar } from './inspiracionMagica';
import { nivelEfectivo, subeNivel } from './nivelEfectivo';
import { acabarConjuroEn, conjurosSobre, maldicionesDe, noGastaSiFalla, pruebaDeConjuro } from './disipar';
import { conReglaConjuro, consecuenciaDe, dejaAlFallar, dejaAlImpactar, dejaAlSuperar, duracionDeja, reglaDeConjuro, type Deja, type LanzadoCon, type GolpeArea, type Rayo, type ReglaConjuro } from './efectosConjuro';
import { condicionDe, efectosCondiciones, reglaDe } from './condiciones';
import { conAreaDeEspacio, conDuracionDeEspacio } from './espacioMayor';
import { veSuOscuridad } from './conjurosPagados';
import { conDadosVitales, gastoVital, motivoSinDados, pagarDadosVitales, type GastoVital } from './dadosVitales';
import { conPersonaje as conPj } from './conPersonaje';
import { motivoTipo, requisitoTipo } from './tiposCriatura';
import { alrededorDe, dentroDeArea, designaInafectados, esperaDentro, seRepite, tocaAlAcabar, tocaAlEntrar, tocaAlLlegar, type Plantilla } from './areasMesa';
import { reglasMesaDe } from './reglasMesa';
import { listaCon, norm as normal } from './texto';

type ConTiradas = Pick<HabilidadPj, 'conjuro' | 'mecanica' | 'tiradas' | 'tirada' | 'efectoTirada'>;

/** Si el rasgo es de antes de la automatización, toma los datos de su ficha del compendio. */
export function hechizoResuelto<H extends HabilidadPj>(h: H, entrada?: { conjuro: DatosConjuro; tiradas?: TiradaHab[]; salvacion?: HabilidadPj['salvacion']; mecanica?: HabilidadPj['mecanica']; iconoUrl?: string }): H {
  if (!entrada || h.conjuro?.tipo) return h;
  return { ...h, conjuro: entrada.conjuro, mecanica: entrada.mecanica ?? h.mecanica, tiradas: entrada.tiradas, salvacion: entrada.salvacion, ...(!h.iconoUrl && entrada.iconoUrl ? { iconoUrl: entrada.iconoUrl } : {}) };
}

/** La clase de conjuro: la que dice su ficha o la que se deduce de lo que tira (conjuros caseros). */
export function tipoDe(h: ConTiradas): TipoConjuro {
  if (h.conjuro?.tipo) return h.conjuro.tipo;
  const t = tiradasDe(h);
  if (t.some((x) => x.tipo === 'curacion')) return 'curacion';
  if (t.some((x) => x.tipo === 'dano' || x.tipo === 'ataque')) return 'dano';
  if (h.conjuro?.efecto) return 'mejora';
  return mecanicaDe(h) === 'salvacion' ? 'control' : 'utilidad';
}

/** A quién afecta: lo que dice su ficha o, en un conjuro casero, lo que se deduce de su clase. */
export function objetivosDe(h: ConTiradas): ObjetivosConjuro {
  if (h.conjuro?.objetivos) return h.conjuro.objetivos;
  const tipo = tipoDe(h);
  if (tipo === 'curacion') return { tipo: 'aliado', base: 1 };
  if (tipo === 'dano' || tipo === 'control') return { tipo: 'enemigo', base: 1 };
  return { tipo: 'yo', base: 1 };
}

const conEscala = (base: number, e: Escala | undefined, nivelEspacio: number, nivelConjuro: number) =>
  base + (e ? e.suma * (e.tramos ? e.tramos.filter((n) => nivelEspacio >= n).length : Math.floor(Math.max(0, nivelEspacio - nivelConjuro) / (e.cadaNiveles ?? 1))) : 0);

/** Cuántos objetivos admite con ese espacio: Bless a nivel 2 son 4; Aid siempre 3. */
export function objetivosPermitidos(h: ConTiradas, nivelEspacio: number): number {
  const o = objetivosDe(h);
  return conEscala(o.base, o.escala, nivelEspacio, h.conjuro?.nivel ?? 0);
}

/** Cuántas tiradas de ataque hace un lanzamiento: rayos, o haces por tramos de nivel. */
export function ataquesDe(c: DatosConjuro | undefined, nivelEspacio: number, nivelPersonaje: number): number {
  const a = c?.ataques;
  if (!a) return 1;
  const tramo = a.porTramo ? (nivelPersonaje >= 17 ? 3 : nivelPersonaje >= 11 ? 2 : nivelPersonaje >= 5 ? 1 : 0) : 0;
  return conEscala(a.base, a.escala, nivelEspacio, c!.nivel) + tramo;
}

const ponerElegido = (s: string, elegido: string | undefined) => (elegido ? s : s.replace(/\bde \{elegido\}/g, 'de lo que elijas')).replace(/\{elegido\}/g, elegido ?? 'a elegir');

/** Los dados de una tirada al lanzarla, con lo elegido puesto en su etiqueta. */
/** Lo que se puede elegir contra enemigos: con varios haces, tantos como haces («you can direct the beams at the same target or at different ones»). */
export const maximoObjetivos = (h: ConTiradas, nivelEspacio: number, nivelPersonaje: number): number =>
  (objetivosDe(h).tipo === 'enemigo' ? Math.max(objetivosPermitidos(h, nivelEspacio), ataquesDe(h.conjuro, nivelEspacio, nivelPersonaje)) : objetivosPermitidos(h, nivelEspacio));

/** Con lo que dejen sus rasgos (Reaper, Moon Fire…): uno más en los de un solo objetivo. */
const conObjetivosDeRasgo = (e: Estado, p: Personaje, h: HabilidadPj, maximo: number): number => maximo + objetivosDeRasgo(p, edicionPj(e, p), h, maximo);

/** Proyectil mágico: «you can direct them to hit one creature or several». Los demás que reparten tiran un ataque por cada uno. */
const sonDardos = (h: ConTiradas & Pick<HabilidadPj, 'descripcion'>) => !!h.conjuro?.porNivel && /direct them to hit one creature or several/i.test(h.descripcion ?? '');

/** «1d4+1» tres veces: «3d4+3». */
const veces = (formula: string, k: number) => formula.replace(/(\d+)(d\d+)?/g, (_, n: string, dado = '') => `${Number(n) * k}${dado}`);

/** Cuántos rayos, haces o dardos se reparten entre los objetivos, repitiendo si se quiere; 0 si no es de esos. */
export function rayosDeConjuro(h: ConTiradas & Pick<HabilidadPj, 'descripcion'>, nivelEspacio: number, nivelPersonaje: number): number {
  if (objetivosDe(h).tipo !== 'enemigo') return 0;
  const n = sonDardos(h) ? objetivosPermitidos(h, nivelEspacio) : ataquesDe(h.conjuro, nivelEspacio, nivelPersonaje);
  return n > 1 ? n : 0;
}

/** A quién va cada rayo: los que se han dicho y, los que sobran, primero a quien aún no tiene ninguno y luego por turnos. */
export function repartirRayos(n: number, objetivos: readonly string[], dichos: readonly string[] = []): string[] {
  const r = dichos.filter((id) => objetivos.includes(id)).slice(0, n);
  const orden = [...objetivos.filter((id) => !r.includes(id)), ...objetivos];
  for (let i = 0; objetivos.length && r.length < n; i++) r.push(i < orden.length ? orden[i] : objetivos[i % objetivos.length]);
  return r;
}

function tiradaLanzada(h: HabilidadPj, t: TiradaHab, nivelEspacio: number, nivelPj: number, elegido?: string): TiradaHab {
  return { ...t, formula: formulaLanzada(h, t, nivelEspacio, nivelPj), ...(t.etiqueta ? { etiqueta: ponerElegido(t.etiqueta, elegido) } : {}) };
}

export interface OpcionesEfecto {
  id: string;
  nombre: string;
  nivelEspacio: number;
  lanzadorId?: string;
  lanzamientoId?: string;
  origen?: string;
  elegido?: string;
  /** El icono del conjuro: el efecto lo lleva para verse sobre el token. */
  iconoUrl?: string;
  /** Para los PV máximos con dados; null: sin tirarlos, para enseñarlos. */
  generar?: ((caras: number) => number) | null;
}

/** El efecto temporal que deja el conjuro con ese espacio: plano, con los números ya calculados. */
export function efectoLanzado(c: DatosConjuro, op: OpcionesEfecto): EfectoTemporal | null {
  const ef = c.efecto;
  if (!ef) return null;
  const modificadores = ef.modificadores.map(({ escala, ...m }): Modificador => {
    const r: Modificador = { ...m };
    if (m.valor != null) r.valor = conEscala(m.valor, escala, op.nivelEspacio, c.nivel);
    if (m.texto) r.texto = ponerElegido(m.texto, op.elegido);
    // Los dados de más que suben con el espacio: «1d6 fuego» a nivel 3 son 3d6
    if (escala && m.objetivo === 'danoExtra' && r.texto) r.texto = r.texto.replace(/^\d+(?=d)/, (n) => String(conEscala(Number(n), escala, op.nivelEspacio, c.nivel)));
    // Unos PV máximos con dados (Heroes' Feast: 2d10) se tiran una vez al lanzarlo
    if (m.dado && m.objetivo === 'pvMax' && op.generar !== null) {
      const f = parsearFormula(m.dado, CASEROS);
      delete r.dado;
      r.valor = (r.valor ?? 0) + (f ? tirar(f.seleccion, op.generar ?? azar).reduce((s, d) => s + d.valor, 0) + f.modificador : 0);
    }
    return r;
  });
  return {
    id: op.id, nombre: ef.nombre || op.nombre, modificadores, duracion: ef.duracion,
    ...(c.concentracion || ef.concentracion ? { concentracion: true } : {}),
    ...(op.origen ? { origen: op.origen } : {}), ...(op.lanzadorId ? { lanzadorId: op.lanzadorId } : {}), ...(op.lanzamientoId ? { lanzamientoId: op.lanzamientoId } : {}),
    ...(op.iconoUrl ? { iconoUrl: op.iconoUrl } : {}), ...(ef.golpe ? { golpe: ef.golpe } : {}),
  };
}

/** Lo que sube el máximo un efecto, para los PV actuales de Aid. */
const pvMaxDe = (ef: Pick<EfectoTemporal, 'modificadores'> | undefined) => (ef?.modificadores ?? []).filter((m) => m.objetivo === 'pvMax').reduce((s, m) => s + (m.valor ?? 0), 0);

/**
 * Ataque, CD y modificador de conjuros de una hoja. Con un conjuro que tiene su propia característica (los de raza o
 * de dote: el yuan-ti lanza con INT, SAB o CAR aunque sea guerrero; con varias clases, la de la suya), se calculan con ella.
 */
export function bonosDeHoja(h: Hoja | null, conjuro?: Pick<HabilidadPj, 'conjuro'> & Partial<Pick<HabilidadPj, 'id' | 'origen' | 'tiradas' | 'salvacion'>>): BonosConjuro {
  // El ataque de una criatura invocada lleva sus propios números: ni el Agotamiento ni la suerte de quien la trajo le tocan
  if (conjuro?.conjuro?.repite?.desde) {
    const n = conjuro.tiradas?.find((t) => t.tipo === 'ataque')?.formula.match(/[+−-]\d+$/)?.[0];
    return { ...(n ? { ataque: Number(n.replace('−', '-')) } : {}), ...(conjuro.salvacion?.cd ? { cd: conjuro.salvacion.cd } : {}) };
  }
  const r = bonosSinSuerte(h, conjuro);
  // Suerte del mediano: también repite los 1 de sus ataques de conjuro
  const suerte = h ? suerteMediano(h.p) : null;
  return suerte && r.valorAtaque ? { ...r, valorAtaque: conAjusteD20(r.valorAtaque, suerte) } : r;
}

function bonosSinSuerte(h: Hoja | null, conjuro?: Pick<HabilidadPj, 'conjuro'> & Partial<Pick<HabilidadPj, 'id' | 'origen'>>): BonosConjuro {
  const c = h?.conjuros;
  const propia = h && conjuro && carDeConjuro(h.p, conjuro);
  if (h && propia && propia !== c?.car) {
    const suyos = h.conjurosPorCar?.[propia];
    if (suyos) return { ataque: suyos.ataque.total, cd: suyos.cd.total, mod: h.mod[propia], valorAtaque: suyos.ataque };
    const prof = h.competencia.total;
    const mod = h.mod[propia];
    return { ataque: prof + mod, cd: 8 + prof + mod, mod, valorAtaque: sumar(valor(prof, 'Competencia'), ABREV_CAR[propia], mod) };
  }
  return h && c ? { ataque: c.ataque.total, cd: c.cd.total, mod: h.mod[c.car], valorAtaque: c.ataque } : {};
}

// ── Resistencias y salvaciones de los aliados atrapados ────────────


/**
 * [5e] Lo que le llega del daño de un conjuro con sus inmunidades, resistencias y vulnerabilidades. Es el mismo cálculo
 * que el del registro o el daño a mano (actor.ts, `ajustarDano`), con el daño mágico: viene de un conjuro.
 */
export function danoRecibido(h: Pick<Hoja, 'resistencias' | 'inmunidades' | 'vulnerabilidades'>, tipo: string | undefined, n: number, ignora: readonly string[] = []): number {
  const textos = (xs: { texto: string }[]) => xs.map((x) => x.texto);
  return ajustarDano({ resistencias: textos(h.resistencias), inmunidades: textos(h.inmunidades), vulnerabilidades: textos(h.vulnerabilidades) }, n, tipo, true, false, true, ignora).dano;
}

/** [5e] Lo que hace al que supera la salvación: la mitad si lo dice el conjuro; si no, nada. */

/** «V, S, M (polvo de rubí)». */
export function textoComponentes(c: DatosConjuro['componentes']): string {
  if (!c) return '';
  const letras = [c.v && 'V', c.s && 'S', c.m && 'M'].filter(Boolean).join(', ');
  return c.m && c.material?.trim() ? `${letras} (${c.material.trim()})` : letras;
}

/** Alcance, componentes y duración de un conjuro, en piezas cortas para la tarjeta. */
export function detallesConjuro(c: DatosConjuro): string[] {
  const dura = c.efecto?.duracion ?? c.duracion;
  return [textoEnPies(c.alcance ?? ''), textoComponentes(c.componentes), dura ? textoDuracion(dura) : ''].filter(Boolean);
}


export const resumenEfecto = (ef: Pick<EfectoTemporal, 'modificadores' | 'duracion' | 'golpe'>) =>
  [describirEfecto(ef).join(' · '), textoDuracion(ef.duracion)].filter(Boolean).join(' · ');

// ── Vista previa ───────────────────────────────────────────────────

/** Lo que cambia con el espacio elegido, para enseñarlo antes de lanzar. */
export interface VistaLanzamiento {
  tipo: TipoConjuro;
  objetivos: ObjetivosConjuro;
  maximo: number;
  /** «Curación 3d4+3», «Daño 9d6 fuego», «Salvación de DES · CD 15». */
  lineas: string[];
  /** Lo que deja el efecto: «CA 16 · 1 h». */
  efecto?: string;
  /** Conjuro en el que dejará de concentrarse. */
  termina?: string;
  /** Pasivas de quien lo lanza que cambian la tirada: «Disciple of Life: +4 a la curación». */
  pasivas?: string[];
}

export function vistaLanzamiento(e: Estado, p: Personaje, h0: HabilidadPj, nivelEspacio: number, elegido?: string): VistaLanzamiento {
  const h = conDuracionDeEspacio(conTrucoPotente(p, conDadosVitales(p, h0, nivelEspacio)), edicionPj(e, p), nivelEspacio);
  const c = h.conjuro;
  const nivelPj = nivelTotal(p);
  const bonos = bonosDeHoja(hoja(e, p), h);
  const lineas: string[] = [];
  const n = ataquesDe(c, nivelEspacio, nivelPj);
  // Las mismas pasivas que al lanzarlo (sin objetivos aún: Sanador bendito se ve en la tarjeta)
  const cx: ContextoLanzamiento = { lanzadorId: p.id, nivelConjuro: c?.nivel ?? 0, ...(c?.equipo ? { equipo: true } : {}), nivelEspacio: c?.nivel ? nivelEspacio : 0, gastaEspacio: !!c?.nivel && !c.innato, escuela: c?.escuela, conjuro: h.nombre, objetivos: [], mod: hoja(e, p).mod };
  const conPasivas = pasivasDano(p, cx, tiradasDe(h).map((t) => tiradaLanzada(h, t, nivelEspacio, nivelPj, elegido)), n);
  const cura = tiradasDe(h).some((t) => t.tipo === 'curacion') || c?.curaFija ? pasivasCuracion(p, cx).notas : [];
  const pasivas = [...conPasivas.notas, ...cura];
  for (const l of conPasivas.tiradas) {
    const t = l;
    if (t.tipo === 'ataque') {
      // El de una criatura invocada o el de un rasgo lleva el número en su fórmula: «1d20+8»
      const b = (t.bonoConjuros ? bonos.ataque ?? 0 : 0) + (parsearFormula(t.formula, CASEROS)?.modificador ?? 0);
      lineas.push(`${n > 1 ? `${n} ataques` : 'Ataque'} ${b >= 0 ? '+' : '−'}${Math.abs(b)}`);
    } else lineas.push(`${t.tipo === 'curacion' ? 'Curación' : t.tipo === 'dano' ? 'Daño' : 'Tirada'} ${formulaConMod(l, bonos)}${l.etiqueta ? ` ${l.etiqueta}` : ''}`);
  }
  if (c?.curaFija) lineas.push(`Curación ${conEscala(c.curaFija.base, c.curaFija.escala, nivelEspacio, c.nivel)} PV${c.curaFija.soloCaidos ? ' (solo a caídos)' : ''}`);
  const temp = c?.efecto?.pvTemporales;
  if (c && temp) {
    const fijo = conEscala(temp.fijo ?? 0, temp.escala, nivelEspacio, c.nivel) + (temp.modConjuros ? bonos.mod ?? 0 : 0);
    lineas.push(`PV temporales ${[temp.formula, fijo ? String(fijo) : ''].filter(Boolean).join('+') || '0'}`);
  }
  if (h.salvacion) {
    const cd = h.salvacion.cdConjuros ? bonos.cd : h.salvacion.cd;
    lineas.push(`Salvación de ${ABREV_CAR[h.salvacion.car]} · CD ${cd ?? '?'}${h.salvacion.alFallar ? ` · si la falla: ${h.salvacion.alFallar}` : ''}${h.salvacion.exito ? ` · si la supera: ${h.salvacion.exito}` : ''}`);
  }
  if (c && esculpe(p, h)) lineas.push(`${ESCULPIR}: hasta ${1 + (c.nivel ? nivelEspacio : 0)} de los tuyos, a salvo`);
  const ef = c ? efectoLanzado(c, { id: 'vista', nombre: h.nombre, nivelEspacio, elegido, generar: null }) : null;
  const termina = c?.concentracion ? concentracionDe(e, p.id) : null;
  return {
    tipo: tipoDe(h), objetivos: objetivosDe(h), maximo: conObjetivosDeRasgo(e, p, h, maximoObjetivos(h, nivelEspacio, nivelPj)), lineas,
    ...(ef?.modificadores.length ? { efecto: resumenEfecto(ef) } : {}), ...(termina ? { termina } : {}), ...(pasivas.length ? { pasivas } : {}),
  };
}

// ── Preparar ───────────────────────────────────────────────────────

/**
 * Lo que cambia un ataque de conjuro según a quién va: cómo está el objetivo y, con las dos fichas en el mapa, un enemigo
 * pegado y la cobertura. El alcance no se impide aquí (lo dice el diálogo).
 */
export function contraConjuro(e: Estado, quienLanza: string, objetivoId: string, h: HabilidadPj): Contra & { cobertura: number } {
  // El ataque de una criatura invocada se mide desde ella
  const lanzadorId = (h.conjuro?.repite?.desde && invocadaDe(e, h.conjuro.repite.efectoId)) || quienLanza;
  return contraDesde(e, lanzadorId, objetivoId, h);
}

/** Por qué ese conjuro no le hace nada a esa criatura (defensaCriatura.ts), o null. */
export function inmuneA(e: Estado, quienLanza: string, objetivoId: string, h: HabilidadPj, nivel: number): string | null {
  if (!h.conjuro || h.conjuro.equipo) return null;
  const alc = alcanceDe(h.conjuro, h.descripcion), ataque = !!h.tiradas?.some((t) => t.tipo === 'ataque');
  return inmuneAlConjuro(e, objetivoId, quienLanza, { nombre: h.nombre, nivel, base: h.conjuro.repite?.base ?? h.conjuro.nivel, ataque, aDistancia: alc.tipo === 'distancia', linea: alc.area?.forma === 'linea' });
}

function contraDesde(e: Estado, lanzadorId: string, objetivoId: string, h: HabilidadPj): Contra & { cobertura: number } {
  const alc = alcanceConDotes(e.personajes.find((p) => p.id === lanzadorId), edicionDeActor(e, lanzadorId), h, alcanceDe(h.conjuro, h.descripcion));
  const cac = alc.tipo === 'toque' || alc.tipo === 'personal' || /melee spell attack|ataque de conjuro cuerpo a cuerpo/i.test(h.descripcion ?? '');
  const ap = apuntarArma(e, escenaDe(e, lanzadorId)?.id ?? e.mesa?.activa, lanzadorId, objetivoId, cac ? { cuerpo: alc.pies ?? 5 } : { normal: alc.pies ?? Infinity }, undefined, true);
  return ap ? { vent: ap.vent, desv: ap.motivos, autoCrit: !!ap.autoCrit, ...(ap.ayuda ? { ayuda: ap.ayuda } : {}), cobertura: bonoCobertura(ap.cobertura) } : { ...contraObjetivo(e, objetivoId, { cac, atacante: lanzadorId, conjuro: true }), cobertura: 0 };
}

export interface EleccionLanzamiento {
  lanzadorId: string;
  /** El rasgo tal como se lanza, ya con los datos del compendio si era antiguo (`hechizoResuelto`). */
  hechizo: HabilidadPj;
  nivel: number;
  pacto?: boolean;
  /** Como ritual: no gasta espacio. */
  ritual?: boolean;
  /** Con uno de sus lanzamientos gratis (los de un objeto): no gasta espacio. */
  gratis?: boolean;
  /** Lo paga una dote: el espacio de Potent Dragonmark o el ritual rápido (pagosDote.ts). */
  dote?: PagoDote;
  /** Personajes elegidos: los objetivos o, en una zona, los aliados atrapados. */
  objetivos: string[];
  /**
   * Las demás criaturas elegidas (del tablero o del combate): en un conjuro que ayuda, las aliadas que no son de la party;
   * en uno contra enemigos, sus objetivos (criaturas o personajes). Reciben su efecto y se ve sobre su token.
   */
  criaturas?: string[];
  /** A quién va cada rayo, haz o dardo, en orden (de `criaturas`, y se puede repetir). Los que falten se reparten: `repartirRayos`. */
  rayos?: string[];
  elegido?: string;
  /** La forma de lanzarlo, si tiene varias (modosConjuro.ts): sus datos sustituyen a los del conjuro. */
  modo?: string;
  /** Dónde se ha puesto su área en el mapa (mesa/AreaMesa.tsx): si dura, se queda ahí con el efecto de quien lo lanza. */
  area?: { escenaId: string; plantilla: Plantilla; color: string; sigue?: boolean };
  /** En qué se convierte cada objetivo (Polimorfar…: polimorfar.ts), por su id. */
  formas?: Record<string, FormaDeConjuro>;
  /** Qué criatura trae (Convocar bestia…: invocaciones.ts). */
  invoca?: InvocaDe;
  /** Quienes se dejan transformar: no tiran la salvación. Quien lo lanza sobre sí mismo, siempre. */
  voluntarios?: string[];
  /** Metamagia elegida (metamagia.ts) y, con Transmutado, el tipo de daño nuevo. */
  metamagia?: IdMetamagia[];
  transmutarA?: string;
  /** Gasta la Inspiración bárdica que lleva para sumar su dado a un objetivo (inspiracionMagica.ts). */
  inspiracion?: boolean;
}

export interface AtaqueLanzado {
  tirada: Tirada; siguiente?: SiguienteDano; efectos?: EfectoAtaque[]; alcance?: string;
  /** A quién va (si se sabe), su cobertura y lo que cambia la tirada, como en un ataque con arma. */
  objetivos?: string[]; cobertura?: Record<string, number>; nota?: string; criticoSiImpacta?: true; ayuda?: string;
  /** Lo que deja en su objetivo si impacta (Rayo de escarcha). */
  alImpactar?: AlImpactar[];
}

export interface PlanLanzamiento {
  id: string;
  lanzadorId: string;
  habilidadId: string;
  nombre: string;
  nivel: number;
  pacto?: boolean;
  ritual?: boolean;
  gratis?: boolean;
  dote?: PagoDote;
  /** El efecto que le sube el nivel y se gasta al lanzarlo (nivelEfectivo.ts). */
  subeNivel?: string;
  /** La Inspiración bárdica que gasta al lanzarlo (inspiracionMagica.ts). */
  inspiracion?: string;
  /** Los conjuros y maldiciones que acaba en cada uno (Dispel Magic, Remove Curse: disipar.ts). */
  disipa?: { personajeId: string; lanzamientoId?: string; efectoId?: string }[];
  /** El nivel del espacio que recupera al lanzarlo (Expert Divination: adivino.ts). */
  recupera?: number;
  /** Los dados de golpe con los que se cura (Arcane Vigor: dadosVitales.ts). */
  dadosGolpe?: GastoVital[];
  /** Una criatura lo lanza con una acción de su ficha (una legendaria), que es lo que gasta: su id. */
  conAccion?: string;
  concentracion: boolean;
  curas: { personajeId: string; n: number; soloCaidos?: boolean }[];
  temporales: { personajeId: string; n: number }[];
  efectos: { personajeId: string; efecto: EfectoTemporal; subePv?: boolean }[];
  quitar: { personajeId: string; condicion?: string; agotamiento?: boolean }[];
  /** Ataques con arma ya pagados que le quedan a quien lo lanza (Swift Quiver). */
  daAtaques?: number;
  /** Condiciones que pone a quien falla la salvación (condicionesConjuro.ts), ligadas al lanzamiento. */
  condiciones?: { actorId: string; condiciones: string[]; salvacion?: { car: Caracteristica; cd: number; cuando: 'fin' } }[];
  /** Lo que deja en cada uno según su salvación (efectosConjuro.ts), en los que ya la han tirado. */
  consecuencias?: { actorId: string; consecuencia: Consecuencia }[];
  /** Quien lo lanza corre en el acto (Expeditious Retreat). */
  corre?: true;
  /** Aliados a 0 PV que quedan estables (Spare the Dying). */
  estabilizar?: string[];
  /** Dados que salen a la mesa antes de aplicar nada. */
  dados: Tirada[];
  /** Ataques que se tiran después, cada uno con su botón de daño y sus efectos en el registro. */
  ataques: AtaqueLanzado[];
  /** Null en un truco de ataque sin nada más que contar: basta con el mensaje del ataque. */
  tarjeta: TarjetaLanzamiento | null;
  /** Con ataque y salvación: la tarjeta de la salvación, que sale después del ataque. */
  tarjetaTras?: TarjetaLanzamiento;
  iconoUrl?: string;
  texto: string;
  /** Los puntos de hechicería que gasta su metamagia y si va con la acción adicional (Acelerado). */
  metamagia?: { uso: UsoAtajo; acelerado?: true; gratis?: true };
  /** Overchannel: gasta lo preparado, cuenta el uso y cobra su daño. */
  sobrecanal?: Sobrecanalizado;
}

export type ResultadoLanzamiento = { ok: true; plan: PlanLanzamiento } | { ok: false; motivo: string };

/**
 * ¿El área de un conjuro es a quién apunta (una esfera, un cubo, un cono, una línea, un cilindro)? El «radio» y la
 * «emanación» que lee alcances.ts de un conjuro de un objetivo suelen ser otra cosa (la luz de Producir llama, el
 * estallido de Hoja de fuego verde…): esos siguen con su límite de objetivos.
 */
export const areaApunta = (area: { forma: string } | undefined | null): boolean => !!area && area.forma !== 'radio' && area.forma !== 'emanacion';

/** La regla de ese conjuro en la edición de quien lo lanza; la de los trucos con arma, con sus números (trucosArma.ts). */
export function reglaAlLanzar(e: Estado, p: Personaje, h: Pick<HabilidadPj, 'nombre' | 'conjuro'> & Partial<Pick<HabilidadPj, 'id' | 'origen'>>): ReglaConjuro | null {
  const ed = edicionPj(e, p);
  if (!esTrucoDeArma(h.nombre, ed)) return reglaDeConjuro(h.nombre, ed);
  const hj = hoja(e, p), car = carDeConjuro(p, h) ?? hj.conjuros?.car;
  return reglaTrucoArma(h.nombre, ed, { nivel: nivelTotal(p), mod: bonosDeHoja(hj, h).mod ?? 0, ...(car ? { car } : {}) });
}

/** Por qué no se puede lanzar así (o null). */
export function motivoNoLanzar(e: Estado, el: EleccionLanzamiento): string | null {
  const p = e.personajes.find((x) => x.id === el.lanzadorId);
  const h0 = conModo(el.hechizo, el.modo);
  const h = p ? conReglaConjuro(h0, reglaAlLanzar(e, p, h0)) : h0;
  if (!p || !h.conjuro) return 'Ese conjuro ya no está en la ficha';
  // [5e] Forma salvaje (2014 y 2024): «You can't cast spells»
  // salvo desde el nivel 18 de druida (Beast Spells)
  if (p.forma && !lanzaEnForma(p)) return `${p.forma.conjuro ? 'Convertido en' : 'En forma salvaje:'} ${p.forma.ficha.nombre} no se pueden lanzar conjuros`;
  if ((h.conjuro.nivel > 0 || h.conjuro.innato) && !opcionesDe(p, h, espaciosDeObjetos(e, p), edicionPj(e, p)).some((o) => o.nivel === el.nivel && o.pacto === !!el.pacto && !!o.ritual === !!el.ritual && !!o.gratis === !!el.gratis && o.dote === el.dote)) {
    if (h.conjuro.innato || el.gratis || el.dote) return `${h.nombre}: sin usos`;
    return el.pacto ? 'No te queda magia del pacto' : `No te quedan espacios de nivel ${el.nivel}`;
  }
  // Lo que ya ha lanzado este turno: la acción adicional en 2014 y el Hechizo acelerado en 2024 (economia.ts)
  if (!h.conjuro.repite && !h.conjuro.equipo) {
    const enTurno = motivoConjuroEnTurno(conjurosDelTurno(e, p.id), conjuroTurnoDe(h, h.conjuro.nivel > 0 ? el.nivel : 0, !!el.metamagia?.includes('acelerado')), edicionPj(e, p));
    if (enTurno) return enTurno;
  }
  const o = objetivosDe(h);
  // Gemelo: [2014] un objetivo más; [2024] el nivel efectivo sube 1, y con él los objetivos (Bless a nivel 1, como a nivel 2)
  const gemelo = !!el.metamagia?.includes('gemelo'), ed = edicionPj(e, p);
  const cuenta = nivelEfectivo(p, h, el.nivel, !el.ritual && !el.gratis && !el.dote);
  const max = gemelo && ed === '2024' ? maximoObjetivos(h, cuenta + 1, nivelTotal(p)) : conObjetivosDeRasgo(e, p, h, maximoObjetivos(h, cuenta, nivelTotal(p))) + (gemelo ? 1 : 0);
  const otros = el.criaturas ?? [];
  if (o.tipo === 'aliado') {
    const n = el.objetivos.length + otros.length;
    if (!n) return 'Elige al menos un objetivo';
    if (n > max) return `${h.nombre} afecta como mucho a ${max} ${max === 1 ? 'objetivo' : 'objetivos'}`;
    if (o.excluyeLanzador && el.objetivos.includes(p.id)) return `${h.nombre} no se puede lanzar sobre uno mismo`;
  }
  // Con la plantilla en el tablero (Confusión, Remolino de polvo…) le llega a todos los que pilla: el límite es el área
  if (o.tipo === 'enemigo' && !(el.area && areaApunta(alcanceDe(h.conjuro, h.descripcion).area)) && otros.length > max) return `${h.nombre} afecta como mucho a ${max} ${max === 1 ? 'objetivo' : 'objetivos'}`;
  if (o.tipo === 'yo' && otros.length) return `${h.nombre} no se lanza sobre otras criaturas`;
  if (el.objetivos.some((id) => !e.personajes.some((x) => x.id === id))) return 'Uno de los objetivos ya no está en la party';
  if (otros.some((id) => !esActor(e, id))) return 'Uno de los objetivos ya no está en la mesa';
  if (new Set([...el.objetivos, ...otros]).size !== el.objetivos.length + otros.length) return 'Un objetivo está repetido';
  // [5e] El Healer's Kit solo vale a 0 PV: en quien está en pie se perdían la acción y el uso
  if (h.conjuro.estabiliza && h.conjuro.equipo && !otros.length) {
    const enPie = el.objetivos.map((id) => e.personajes.find((x) => x.id === id)!).filter((x) => x.pvActual > 0);
    if (enPie.length === el.objetivos.length) return `${listaCon(enPie.map((x) => primerNombre(x.nombre)))} no ${enPie.length === 1 ? 'está' : 'están'} a 0 puntos de golpe`;
  }
  if (h.conjuro.modos?.length) return h.conjuro.modos.length === 2 ? `Elige cómo lanzarlo: ${h.conjuro.modos.map((m) => m.nombre).join(' o ')}` : 'Elige cómo lanzarlo';
  const sinDados = motivoSinDados(p, h.conjuro);
  if (sinDados) return sinDados;
  const tr = transformacionDe(h);
  if (tr) {
    const ids = o.tipo === 'yo' ? [p.id] : [...el.objetivos, ...otros];
    // Contra un enemigo que no está en la mesa se puede lanzar igual: la tarjeta lleva la CD y lo aplica el Máster
    const falta = motivoFormas(e, tr, ids, el.formas);
    if (falta) return falta;
  }
  if (h.conjuro.elige && !el.elegido) return `Elige: ${h.conjuro.elige.titulo}`;
  if (!h.conjuro.repite && !el.invoca && traeCriaturas(h.nombre, edicionPj(e, p))) return 'Elige qué criatura traes';
  return null;
}

/** Una salvación tirada, como la enseña la tarjeta: sus d20, su bono y si supera la CD. */
export function salvacionDeTirada(t: Tirada, car: Caracteristica, cd: number): SalvacionTirada {
  const n = total(t);
  return { car, cd, total: n, supera: n >= cd, dados: t.dados.filter((d) => d.tipo === 'd20').map((d) => d.valor), mod: t.modificador, ...(t.modo ? { modo: t.modo } : {}) };
}

const textoEfecto = (ef: EfectoTemporal) => `${describirEfecto(ef).join(' · ') || ef.nombre} (${textoDuracion(ef.duracion)})`;

/** Tira en la tabla de un conjuro: el dado y la regla con lo que dice la cara que ha salido. */
function tirarTabla(regla: ReglaConjuro, quien: { quien: string; nombre: string; estilo: ReturnType<typeof estiloDe> }, nombre: string, generar: (caras: number) => number) {
  const { caras } = regla.tabla!;
  const tirada = crearTirada({ ...quien, ...parsearFormula(`1d${caras.length}`)!, motivo: nombre, sinCritico: true }, generar);
  const cara = caras[total(tirada) - 1];
  return { tirada, cara, regla: { ...regla, ...cara.regla } };
}

/** El rayo de Prismatic Spray que le toca a uno: 1d8; con un 8, dos más, repitiendo los 8. */
function tirarRayos(rayos: Rayo[], quien: { quien: string; nombre: string; estilo: ReturnType<typeof estiloDe> }, aQuien: string, generar: (caras: number) => number): { tiradas: Tirada[]; rayos: Rayo[] } {
  const d8 = (g: (caras: number) => number) => crearTirada({ ...quien, ...parsearFormula('1d8')!, motivo: `Rayo para ${aQuien}`, sinCritico: true }, g);
  const primera = d8(generar);
  if (total(primera) < 8) return { tiradas: [primera], rayos: [rayos[total(primera) - 1]] };
  const sinOcho = (caras: number) => { for (let i = 0; i < 50; i++) { const n = generar(caras); if (n < 8) return n; } return 1; };
  const otras = [d8(sinOcho), d8(sinOcho)];
  return { tiradas: [primera, ...otras], rayos: otras.map((t) => rayos[total(t) - 1]) };
}

/** Prepara el lanzamiento: comprueba que se pueda, tira todos los dados y decide qué le pasa a cada uno. */
export function prepararLanzamiento(e: Estado, eleccion: EleccionLanzamiento, generar: (caras: number) => number = azar): ResultadoLanzamiento {
  const el0 = { ...eleccion, hechizo: gratisDeDote(eleccion.hechizo, eleccion.gratis) };
  const motivo = motivoNoLanzar(e, el0);
  if (motivo) return { ok: false, motivo };
  // Con la forma elegida, el conjuro ya es el de esa forma
  const p = e.personajes.find((x) => x.id === el0.lanzadorId)!;
  // Lo que deja además del daño (condiciones, terreno difícil…), en la edición de quien lo lanza
  const activa = el0.hechizo.conjuro?.repite;
  const regla0 = activa ? reglaDeConjuro(activa.conjuro ?? el0.hechizo.nombre, edicionPj(e, p)) : reglaAlLanzar(e, p, el0.hechizo);
  // Los que tiran en una tabla (Nathair's Mischief): la cara que sale dice con qué se salva y qué deja
  const sorteo = regla0?.tabla ? tirarTabla(regla0, { quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p) }, el0.hechizo.nombre, generar) : null;
  const regla = sorteo?.regla ?? regla0;
  // Un área que solo daña a quien entra o empieza el turno dentro: en combate, nada al ponerla (su turno ya lo pide).
  // Fuera de combate no hay turnos: se tira al lanzarlo, como si pasara un asalto
  const espera = !!el0.area && !activa && !!e.encuentro?.activo && !regla?.area && !regla?.tabla && esperaDentro(el0.hechizo.descripcion);
  const el = { ...el0, ...(regla?.soloAlEntrar || espera ? { objetivos: [], criaturas: [] } : {}), hechizo: conDuracionDeEspacio(conReglaConjuro(conDadosVitales(p, conModo(el0.hechizo, el0.modo), el0.nivel), regla), edicionPj(e, p), el0.nivel) };
  // La metamagia puede cambiar el conjuro (tipo de daño, duración) y cómo se tiran las salvaciones
  const meta = aplicarMetamagia(e, p, el.hechizo, el.nivel, el.metamagia, el.transmutarA);
  if (!meta.ok) return meta;
  const mm = meta.r;
  const h = conTrucoPotente(p, mm.hechizo);
  const c = h.conjuro!;
  // Split Enchantment y Empowered Transmutation (2024): cuenta como uno más, y el espacio es el mismo (nivelEfectivo.ts)
  const sube = c.nivel && !activa ? subeNivel(p, h, el.nivel, !el.ritual && !el.gratis && !el.dote) : null;
  const nivel = c.nivel ? el.nivel + (sube ? 1 : 0) : 0;
  /** Cuántos de la party quedan por cuidar (Hechizo cuidadoso). */
  let cuidar = mm.cuidados;
  /** Quién le protege a él, y si así no recibe daño cuando superar es la mitad. */
  const cuida = (id: string): { por: string; sinDano: boolean } | null => {
    if (protegidos.has(id)) return { por: ESCULPIR, sinDano: true };
    if (cuidar <= 0 || !e.personajes.some((x) => x.id === id)) return null;
    cuidar--;
    return { por: 'Hechizo cuidadoso', sinDano: mm.cuidadoSinDano };
  };
  const nivelPj = nivelTotal(p);
  const hj = hoja(e, p);
  const bonos = bonosDeHoja(hj, h);
  const quien = { quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p) };
  const obj = objetivosDe(h);
  const fueraDeParty = obj.tipo === 'enemigo' || obj.tipo === 'punto';
  const lanzamientoId = `lz-${crypto.randomUUID().slice(0, 12)}`;
  const elegidos = obj.tipo === 'yo' ? [p.id] : obj.tipo === 'enemigo' ? [] : el.objetivos;
  const dePj = (id: string) => e.personajes.find((x) => x.id === id)!;
  // Las criaturas (o, contra enemigos, también personajes) que reciben su efecto además de los personajes elegidos
  const requisito = requisitoTipo(h.descripcion), monstruos = hablaConMonstruos(p, h.nombre);
  const candidatos = (el.criaturas ?? []).filter((id) => esActor(e, id));
  const tr = transformacionDe(h);
  const sinEfecto = candidatos.map((id) => [id, (monstruos && monstruosidadTonta(e, id) ? null : motivoTipo(e, id, requisito)) ?? (tr ? motivoNoAfecta(e, tr, id) : null) ?? inmuneA(e, p.id, id, h, nivel)] as const).filter(([, m]) => !!m);
  const otros = candidatos.filter((id) => !sinEfecto.some(([x]) => x === id));
  // Solo al lanzarlo («when you cast»), no en los turnos siguientes
  const protegidos = activa ? new Set<string>() : esculpidos(e, p, h, nivel, [...elegidos, ...otros]);
  // De un personaje, su nombre de pila; de una criatura, el entero («Lobo 2»), que si no se confunden
  const nombreDe = (id: string) => { const a = actorDe(e, id); return a?.tipo === 'personaje' ? primerNombre(a.nombre) : a?.nombre ?? '?'; };
  const icono = h.iconoUrl ? { iconoUrl: h.iconoUrl } : {};

  const plan: PlanLanzamiento = {
    id: lanzamientoId, lanzadorId: p.id, habilidadId: h.id, nombre: h.nombre, nivel: c.nivel ? el.nivel : 0, ...(sube ? { subeNivel: sube.efectoId } : {}), ...(el.pacto ? { pacto: true } : {}), ...(el.ritual ? { ritual: true } : {}), ...(el.gratis ? { gratis: true } : {}), ...(el.dote ? { dote: el.dote } : {}), concentracion: !!c.concentracion,
    curas: [], temporales: [], efectos: [], quitar: [], dados: [], ataques: [], tarjeta: null, ...(h.iconoUrl ? { iconoUrl: h.iconoUrl } : {}), texto: '',
    ...(mm.uso ? { metamagia: { uso: mm.uso, ...(mm.acelerado ? { acelerado: true as const } : {}), ...(mm.gratis ? { gratis: true as const } : {}) } } : {}),
  };
  const tiradasTarjeta: TarjetaLanzamiento['tiradas'] = [];
  const cambios = new Map<string, string[]>(elegidos.map((id) => [id, []]));
  const anotarCambio = (id: string, t: string) => { if (!cambios.has(id)) cambios.set(id, []); cambios.get(id)!.push(t); };
  /** La salvación de cada uno, con su dado (la tarjeta la enseña aparte). */
  const salvs = new Map<string, SalvacionTirada>();
  for (const [id, m] of sinEfecto) anotarCambio(id, `No le afecta: ${m}`);

  // Los dados, una sola vez. El daño no se tira aquí: lleva su botón en el registro, tras el ataque o la salvación
  // Las pasivas de quien lo lanza (Discípulo de la vida, Lanzamiento potente…) cambian sus tiradas: mecanicasRasgo.ts
  const gastaEspacio = nivel > 0 && !activa && !c.innato && !el.ritual && !el.gratis && !el.dote;
  const cx: ContextoLanzamiento = { lanzadorId: p.id, nivelConjuro: c.nivel, ...(c.equipo ? { equipo: true } : {}), nivelEspacio: nivel, gastaEspacio, escuela: c.escuela, conjuro: h.nombre, objetivos: elegidos, mod: hj.mod };
  // Tañido por los muertos: otros dados si a quien va ya le falta vida
  const unico = regla?.heridos && candidatos.length === 1 ? actorDe(e, candidatos[0]) : null;
  const herido = (f: string) => (regla?.heridos && unico && unico.pvActual < unico.pvMax ? f.replace(regla.heridos[0], regla.heridos[1]) : f);
  // Hechizo gemelo sobre un conjuro de un solo ataque: uno a cada uno
  const nAtaques = Math.max(ataquesDe(c, nivel, nivelPj), mm.gemelo ? otros.length : 0);
  const conPasivas = pasivasDano(p, cx, tiradasDe(h).map((t) => tiradaLanzada(h, t, nivel, nivelPj, el.elegido)).map((t) => ({ ...t, formula: herido(t.formula) })), nAtaques);
  const tiradas = conPasivas.tiradas;
  const pasivas = [...(sube ? [`${sube.nombre}: cuenta como de nivel ${nivel}`] : []), ...mm.notas, ...conPasivas.notas, ...(espera ? [`Al ponerlo no pasa nada: le toca a quien entre o ${tocaAlAcabar(h.descripcion) ? 'acabe' : 'empiece'} su turno dentro`] : [])];
  const vuelve = gastaEspacio ? espacioDeAdivino(p, c, nivel) : null;
  const vitales = gastoVital(p, c, nivel);
  if (vitales.length) plan.dadosGolpe = vitales;
  if (vuelve) { plan.recupera = vuelve; pasivas.push(`${ADIVINO}: recuperas un espacio de nivel ${vuelve}`); }
  const curaPasiva = tiradas.some((t) => t.tipo === 'curacion') || c.curaFija ? pasivasCuracion(p, cx) : null;
  const conAtaque = tiradas.some((t) => t.tipo === 'ataque');
  const salv = h.salvacion;
  const inspira = el.inspiracion && !activa ? inspiracionAlLanzar(p, h) : null;
  let cura = 0;
  // Lo que curarían los dados con su máximo: para quien esté a 0 PV (Círculo de la mortalidad) o lleve Beacon of Hope
  let curaMaxima = 0;
  const pendientes: string[] = c.pendiente ? [c.pendiente] : [];
  for (const t of tiradas) {
    if (t.tipo === 'ataque' || t.tipo === 'dano') continue;
    const masDados = t.tipo === 'curacion' && !cura ? curaPasiva?.dados ?? [] : [];
    const prep = prepararTiradaHab(h, masDados.length ? { ...t, formula: [t.formula, ...masDados].join('+') } : t, bonos);
    if (!prep) { pendientes.push(`Tira ${t.formula} a mano: no cabe en la mesa`); continue; }
    // Curación suprema: los dados de curación salen con su máximo
    const maximo = t.tipo === 'curacion' && !!curaPasiva?.maximizar;
    const ajuste = t.tipo === 'curacion' ? ajusteCura(p, edicionPj(e, p), h.nombre) : undefined;
    const tirada = crearTirada({ ...quien, ...prep, ...(ajuste ? { ajusteDados: ajuste } : {}) }, maximo ? (caras: number) => caras : generar);
    plan.dados.push(tirada);
    tiradasTarjeta.push({ tipo: t.tipo, ...(t.etiqueta ? { etiqueta: t.etiqueta } : {}), tirada });
    if (t.tipo === 'curacion') {
      cura += total(tirada);
      curaMaxima += maximo ? total(tirada) : total(crearTirada({ ...quien, ...prep }, (caras: number) => caras));
    }
  }

  // El daño que tira la tarjeta (no el del ataque, que va en su mensaje): el de la salvación o el que siempre acierta
  const partes: ParteDano[] = [];
  for (const t of regla?.rayos ? [] : tiradas) {
    if (t.tipo !== 'dano' || faseDano(t, { tiradas, conSalvacion: !!salv }) === 'ataque') continue;
    const prep = prepararTiradaHab(h, t);
    if (!prep) { pendientes.push(`Tira ${t.formula} a mano: no cabe en la mesa`); continue; }
    partes.push({ formula: formulaConMod(t, bonos), ...(t.etiqueta ? { etiqueta: t.etiqueta } : {}), motivo: prep.motivo });
  }

  if (sorteo) {
    plan.dados.push(sorteo.tirada);
    tiradasTarjeta.push({ tipo: 'otra', etiqueta: sorteo.cara.texto, tirada: sorteo.tirada });
  }
  // Proyectil mágico repartido entre varios: a cada uno, el daño de sus dardos. Lo que suma a una tirada, solo en la primera
  const repartidas = new Map<string, number[]>();
  if (otros.length > 1 && partes.length === 1 && sonDardos(h)) {
    const todo = partes[0], base = tiradaLanzada(h, tiradasDe(h).find((t) => t.tipo === 'dano')!, nivel, nivelPj).formula;
    const suma = todo.formula.startsWith(base) ? todo.formula.slice(base.length) : '';
    const cuantos = new Map<string, number>();
    for (const id of repartirRayos(objetivosPermitidos(h, nivel), otros, el.rayos)) cuantos.set(id, (cuantos.get(id) ?? 0) + 1);
    partes.length = 0;
    for (const [id, k] of cuantos) {
      repartidas.set(id, [partes.length]);
      partes.push({ ...todo, formula: `${veces(c.porNivel!, k)}${partes.length ? '' : suma}`, motivo: `${todo.motivo} · ${nombreDe(id)}`.slice(0, 120) });
    }
  }
  // A cada uno, su rayo: qué partes del daño le llegan y qué le deja
  const rayosDe = new Map<string, Rayo[]>();
  const soloPartes = repartidas;
  const danoRayo = tiradas.find((t) => t.tipo === 'dano');
  if (regla?.rayos && danoRayo) {
    for (const id of new Set([...elegidos, ...otros])) {
      const r = tirarRayos(regla.rayos, quien, nombreDe(id), generar);
      plan.dados.push(...r.tiradas);
      tiradasTarjeta.push(...r.tiradas.map((tirada, i) => ({ tipo: 'otra' as const, etiqueta: `${nombreDe(id)}: ${r.tiradas.length > 1 && !i ? 'dos rayos' : `rayo ${r.rayos[Math.max(0, i - (r.tiradas.length > 1 ? 1 : 0))].nombre}`}`, tirada })));
      rayosDe.set(id, r.rayos);
      // Todos los del mismo color comparten la tirada de daño; si a uno le dan dos iguales, el segundo se tira aparte
      const suyas: number[] = [];
      for (const { tipo } of r.rayos) {
        if (!tipo) continue;
        let k = partes.findIndex((x, i) => x.etiqueta === tipo && !suyas.includes(i));
        if (k < 0) k = partes.push({ formula: formulaConMod(danoRayo, bonos), etiqueta: tipo, motivo: `${h.nombre} · daño ${tipo}` }) - 1;
        suyas.push(k);
      }
      soloPartes.set(id, suyas);
    }
  }

  // Curación: dados y curación fija, a cada objetivo
  if (c.curaFija) { const fija = conEscala(c.curaFija.base, c.curaFija.escala, nivel, c.nivel); cura += fija; curaMaxima += fija; }
  if (cura > 0 && curaPasiva) {
    cura += curaPasiva.suma;
    curaMaxima += curaPasiva.suma;
    pasivas.push(...curaPasiva.notas.filter((x) => !x.includes('recuperas')));
  }
  if (cura > 0 && !fueraDeParty) {
    const destinatarios = [...new Set([...elegidos, ...(obj.tipo === 'aliado' ? otros : [])])];
    const inspirar = (id: string) => {
      if (!inspira || plan.inspiracion) return 0;
      const tirada = crearTirada({ ...quien, seleccion: { [`d${inspira.caras}`]: 1 }, modificador: 0, motivo: `${h.nombre} · curación, inspiración`, sinCritico: true }, generar);
      plan.dados.push(tirada);
      tiradasTarjeta.push({ tipo: 'otra', etiqueta: `Inspiración, a ${nombreDe(id)}`, tirada });
      plan.inspiracion = inspira.efectoId;
      const q = actorDe(e, id);
      return q && curaAlMaximo(q) ? inspira.caras : total(tirada);
    };
    for (const id of destinatarios) {
      const actor = actorDe(e, id);
      if (!actor) continue;
      const q = e.personajes.find((x) => x.id === id);
      if (c.curaFija?.soloCaidos && actor.pvActual > 0) { anotarCambio(id, 'Sigue en pie: no le hace efecto'); continue; }
      if (q && !c.curaFija?.soloCaidos && estaMuerto(q)) { anotarCambio(id, 'Ha muerto: una curación normal no le hace efecto'); continue; }
      const n = ((curaPasiva?.maximizarCaidos && actor.pvActual <= 0) || curaAlMaximo({ efectos: actor.efectos }) ? curaMaxima : cura) + inspirar(id);
      plan.curas.push({ personajeId: id, n, ...(c.curaFija?.soloCaidos ? { soloCaidos: true } : {}) });
      const max = q ? hoja(e, q).pvMax.total : actor.pvMax;
      anotarCambio(id, `PV ${actor.pvActual} → ${Math.max(actor.pvActual, Math.min(max, actor.pvActual + n))}`);
    }
    // Sanador bendito: quien lo lanza también se cura si ha curado a otro
    const propia = curaPasiva?.curaLanzador ?? 0;
    if (propia > 0 && plan.curas.some((x) => x.personajeId !== p.id) && !estaMuerto(p)) {
      plan.curas.push({ personajeId: p.id, n: propia });
      pasivas.push(...curaPasiva!.notas.filter((x) => x.includes('recuperas')));
      anotarCambio(p.id, `Recupera ${propia} PV`);
    }
  }

  if (regla?.sacrificio && cura > 0) {
    for (const x of plan.curas) {
      x.n *= 2;
      const a = actorDe(e, x.personajeId)!;
      cambios.set(x.personajeId, [`PV ${a.pvActual} → ${Math.min(a.pvMax, a.pvActual + x.n)}`]);
    }
    if (plan.curas.length) { (plan.consecuencias ??= []).push({ actorId: p.id, consecuencia: { dano: cura } }); anotarCambio(p.id, `Pierde ${cura} PV`); }
  }

  // PV temporales: una tirada para todos; no se suman, se queda el mayor [5e]
  const temp = c.efecto?.pvTemporales;
  if (temp) {
    let n = conEscala(temp.fijo ?? 0, temp.escala, nivel, c.nivel) + (temp.modConjuros ? bonos.mod ?? 0 : 0);
    const prep = temp.formula ? prepararTiradaHab(h, { tipo: 'otra', formula: temp.formula, etiqueta: 'PV temporales' }) : null;
    if (prep) {
      const tirada = crearTirada({ ...quien, ...prep }, generar);
      plan.dados.push(tirada);
      tiradasTarjeta.push({ tipo: 'otra', etiqueta: 'PV temporales', tirada });
      n += total(tirada);
    }
    n = Math.max(0, n);
    const destinatarios = fueraDeParty ? [p.id] : [...new Set([...elegidos, ...(obj.tipo === 'aliado' ? otros : [])])];
    const entre = temp.reparte ? destinatarios.length : 1, todos = n;
    for (const [i, id] of destinatarios.entries()) {
      // Lo que sobra al repartir, un punto a cada uno de los primeros
      n = Math.floor(todos / entre) + (i < todos % entre ? 1 : 0);
      plan.temporales.push({ personajeId: id, n });
      const antes = actorDe(e, id)?.pvTemporales ?? 0;
      anotarCambio(id, antes >= n ? `Se queda con sus ${antes} PV temporales` : `${n} PV temporales`);
    }
  }

  // Los que gana quien lo lanza por un rasgo suyo (Hunter's Rime, Grasping Tentacles)
  const deRasgo = !activa ? temporalesAlLanzar(p, h.nombre) : null;
  if (deRasgo) {
    // Uno es un número a secas, sin dados
    const f = parsearFormula(deRasgo.formula, CASEROS);
    const tirada = crearTirada({ ...quien, seleccion: f?.seleccion ?? {}, modificador: f ? f.modificador : Number(deRasgo.formula), motivo: `${deRasgo.origen} · PV temporales`, sinCritico: true }, generar);
    if (f) { plan.dados.push(tirada); tiradasTarjeta.push({ tipo: 'otra', etiqueta: `PV temporales, ${deRasgo.origen}`, tirada }); }
    const n = total(tirada), antes = p.pvTemporales ?? 0;
    plan.temporales.push({ personajeId: p.id, n });
    anotarCambio(p.id, antes >= n ? `Se queda con sus ${antes} PV temporales` : `${n} PV temporales (${deRasgo.origen})`);
  }

  // Overchannel preparado en la barra: este conjuro de daño lo gasta
  const sobrecanal = !activa && h.tiradas?.some((t) => t.tipo === 'dano') ? gastarSobrecanal(p, nivel, lanzamientoId, generar) : null;
  if (sobrecanal) {
    plan.sobrecanal = sobrecanal;
    if (sobrecanal.tirada) { plan.dados.push(sobrecanal.tirada); tiradasTarjeta.push({ tipo: 'otra', etiqueta: 'Overchannel, daño que recibe', tirada: sobrecanal.tirada }); }
    const conc = sobrecanal.dano ? cdPorDano(e, p.id, sobrecanal.dano - pvGuarda(p)) : null;
    pasivas.push(`Overchannel: daño al máximo${sobrecanal.dano ? `; recibe ${sobrecanal.dano} necrótico${conc && !c.concentracion ? ` y tira Constitución para no perder la concentración (CD ${conc})` : ''}` : ''}`);
  }

  // Las criaturas elegidas (y, contra enemigos, cualquiera) tiran ya su salvación con su propio bono, el de su token: la
  // tarjeta lo cuenta y su efecto y su daño dependen de ella. No si solo cuenta al impactar (va después del ataque).
  const cd = salv ? (salv.cdConjuros ? bonos.cd ?? 8 + hj.competencia.total : salv.cd) : undefined;
  const salvaron = new Map<string, boolean>();
  // Con «Cada uno tira su salvación», no se tira ninguna: cada objetivo queda pendiente (salvacionesPendientes.ts)
  const pedir = salvacionesPedidas(e) && !!salv && cd != null && !salv.soloSiImpacta && !conAtaque;
  const pend = new Set<string>();
  /** Los que protege el Hechizo cuidadoso o Sculpt Spells (superan solos) y no reciben daño si superar era la mitad. */
  const ilesos = new Set<string>();
  let intensificar = mm.intensificado;
  /** Con las salvaciones pendientes, a quién le toca tirarla con desventaja. */
  const peor = new Map<string, string>();
  /** Lo que se juega en la salvación: la condición que deja al fallar y su daño, para la Ascendencia feérica, la resistencia enana… */
  const contraEsto = (id: string): string | undefined => {
    const a = regla && actorDe(e, id);
    const deja = a ? dejaAlFallar(regla, { nivel, base: activa?.base ?? c.nivel, objetivo: a }, el.modo) : null;
    return ventajaContraCondicion(e, id, deja?.condiciones ?? [], (h.tiradas ?? []).filter((t) => t.tipo === 'dano').map((t) => t.etiqueta));
  };
  /** «Magic can't put you to sleep»: los elfos y los que no duermen superan Dormir solos. */
  const sinSueno = (id: string) => (normal(h.nombre) === 'sleep' ? inmuneAlSueno(e, id) : null);
  if (salv && cd != null && !salv.soloSiImpacta && !conAtaque) {
    for (const id of otros) {
      const despierto = sinSueno(id);
      if (despierto) {
        salvaron.set(id, true);
        salvs.set(id, { car: salv.car, cd, total: cd, supera: true, dados: [], mod: 0 });
        anotarCambio(id, `La magia no puede dormirle (${despierto})`);
        continue;
      }
      const entera = c.equipo ? null : superaLosConjuros(e, id);
      if (entera) {
        salvaron.set(id, true);
        salvs.set(id, { car: salv.car, cd, total: cd, supera: true, dados: [], mod: 0 });
        anotarCambio(id, `${entera}: la supera sola`);
        continue;
      }
      // Polimorfar a quien se deja («an unwilling creature must make…»): no hay salvación que tirar
      if (tr && (id === p.id || el.voluntarios?.includes(id))) { salvaron.set(id, false); anotarCambio(id, 'Se deja transformar'); continue; }
      const cuidado = cuida(id);
      if (cuidado) {
        if (cuidado.sinDano) ilesos.add(id);
        salvaron.set(id, true);
        salvs.set(id, { car: salv.car, cd, total: cd, supera: true, dados: [], mod: 0 });
        anotarCambio(id, `${cuidado.por}: la supera sola`);
        continue;
      }
      const desv = intensificar ? 'Hechizo intensificado' : activa ? undefined : desventajaContraConjurosDe(e, p.id, id);
      // [5e] «It does so with advantage if you or your companions are fighting it»
      const vent = regla?.ventajaEnCombate && e.encuentro?.activo ? 'Está en combate contra quien lo lanza' : ventajaContraConjuros(e, id, salv.car, p.id) ?? contraEsto(id);
      intensificar = false;
      if (pedir) { if (actorDe(e, id)) { pend.add(id); if (desv) peor.set(id, desv); } continue; }
      const s = tirarSalvacion(e, id, salv.car, cd, `Salvación de ${ABREV_CAR[salv.car]} · ${h.nombre} (CD ${cd})`, generar, desv, vent);
      if (!s) continue;
      plan.dados.push(s.tirada);
      salvaron.set(id, s.supera);
      salvs.set(id, salvacionDeTirada(s.tirada, salv.car, cd));
    }
  }
  // Aliados atrapados en una zona: cada uno tira ya su salvación con lo que lleve encima; el daño llega con el botón
  const atrapados: NonNullable<DanoPendiente['atrapados']> = [];
  if (obj.tipo === 'punto') {
    for (const id of elegidos) {
      const q = dePj(id);
      const hq = hoja(e, q);
      let supera = false;
      const cuidado = salv && cd != null ? cuida(id) : null;
      if (salv && cd != null && cuidado) {
        salvs.set(id, { car: salv.car, cd, total: cd, supera: true, dados: [], mod: 0 });
        anotarCambio(id, `${cuidado.por}: la supera sola`);
        atrapados.push({ personajeId: id, supera: true, ...(cuidado.sinDano ? { cuidado: true as const } : {}) });
        continue;
      }
      const despierto = salv && cd != null ? sinSueno(id) : null;
      if (despierto) {
        salvs.set(id, { car: salv!.car, cd: cd!, total: cd!, supera: true, dados: [], mod: 0 });
        anotarCambio(id, `La magia no puede dormirle (${despierto})`);
        atrapados.push({ personajeId: id, supera: true });
        continue;
      }
      if (pedir) { pend.add(id); atrapados.push({ personajeId: id, supera: false, pendiente: true }); continue; }
      if (salv && cd != null) {
        const falla = (salv.car === 'fue' || salv.car === 'des') && hq.condiciones.fallaFueDes.length > 0;
        if (falla) salvs.set(id, { car: salv.car, cd, total: 0, supera: false, falla: true });
        else {
          const tirada = crearTirada({ quien: q.id, nombre: primerNombre(q.nombre), estilo: estiloDe(q), ...tiradaDeValor(conVentaja(hq.salvaciones[salv.car], ventajaContraConjuros(e, id, salv.car, p.id) ?? contraEsto(id)), `Salvación de ${ABREV_CAR[salv.car]} · ${h.nombre}`, { salvacion: true }) }, generar);
          plan.dados.push(tirada);
          const sacado = total(tirada);
          supera = sacado >= cd;
          salvs.set(id, salvacionDeTirada(tirada, salv.car, cd));
        }
      }
      atrapados.push({ personajeId: id, supera });
    }
  }
  /** Las criaturas a las que les llega su efecto: las que no han superado la salvación. */
  const afectados = otros.filter((id) => !salvaron.get(id));
  /** Y los de la party atrapados en una zona que la han fallado (Enmarañar, Patrón hipnótico): les llega igual. */
  const partyFalla = obj.tipo === 'punto' && salv ? atrapados.filter((x) => !x.supera && (salvs.has(x.personajeId) || pend.has(x.personajeId))).map((x) => x.personajeId) : [];
  /** Lo que ya se había anotado de cada pendiente: lo de después es lo que le pasa si falla. */
  const cambiosAntes = new Map([...pend].map((id) => [id, cambios.get(id)?.length ?? 0]));

  // Lo que el conjuro deja en quien falla (y en quien la supera), leído de su texto: efectosConjuro.ts
  const z: LanzadoCon = {
    nombre: c.efecto?.nombre || h.nombre, ...icono, lanzadorId: p.id, origen: primerNombre(p.nombre), lanzamientoId, ...(salv ? { car: salv.car } : {}), cd: cd ?? bonos.cd ?? 8 + hj.competencia.total,
    duracion: c.efecto?.duracion ?? c.duracion ?? (c.concentracion ? { tipo: 'tiempo', segundos: MINUTO } : undefined), concentracion: !!c.concentracion, descubreCd: h.nombre === 'Maze' ? 20 : cd ?? bonos.cd,
    ...(e.encuentro?.activo && e.encuentro.turnoDesde !== undefined ? { turno: e.encuentro.turnoDesde } : {}),
  };
  // Lo que se repite con un conjuro ya lanzado (Mal de ojo: otro objetivo) es de aquel: se va con él
  const origen = activa && p.efectos?.find((x) => x.id === activa.efectoId);
  if (origen) Object.assign(z, { nombre: origen.nombre, lanzadorId: origen.lanzadorId ?? p.id, lanzamientoId: origen.lanzamientoId ?? lanzamientoId, duracion: origen.duracion, concentracion: !!origen.concentracion });
  const contexto = (id: string) => ({ nivel, base: activa?.base ?? c.nivel, objetivo: actorDe(e, id)! });
  const reglaFalla = new Map<string, Consecuencia>();
  const reglaSupera = new Map<string, Consecuencia>();
  /** Los rayos que dejan algo, cada uno con su propio efecto: librarse de uno no quita el otro. */
  const dejaRayos = (id: string): Consecuencia | null => {
    const l = (rayosDe.get(id) ?? []).flatMap((x, i) => (x.deja ? [consecuenciaDe(x.deja, { ...z, nombre: `${h.nombre} (${x.nombre})`, lanzamientoId: `${lanzamientoId}-${x.nombre}` }, `ef-${lanzamientoId}-${id}-${i}`)] : []));
    // Dos veces el mismo color deja lo mismo una vez
    const [uno, ...mas] = l.filter((x, i) => l.findIndex((y) => y.efectos?.[0]?.nombre === x.efectos?.[0]?.nombre) === i);
    return uno ? { ...uno, ...(mas.length ? { mas, cambios: [uno, ...mas].flatMap((x) => x.cambios ?? []) } : {}) } : null;
  };
  if (regla && !tr && !conAtaque) {
    const poner = (mapa: Map<string, Consecuencia>, id: string, d: Deja | null) => { if (d) mapa.set(id, consecuenciaDe(d, z, `ef-${lanzamientoId}-${id}`)); };
    for (const id of new Set([...afectados, ...partyFalla])) {
      const rayo = dejaRayos(id);
      if (rayo) reglaFalla.set(id, rayo); else poner(reglaFalla, id, dejaAlFallar(regla, contexto(id), el.modo));
    }
    for (const id of new Set([...pend, ...salvaron.keys(), ...atrapados.map((x) => x.personajeId)])) {
      if (pend.has(id) || salvaron.get(id) || (salvs.get(id)?.supera ?? false)) poner(reglaSupera, id, dejaAlSuperar(regla, contexto(id)));
    }
    for (const [mapa, falla] of [[reglaFalla, true], [reglaSupera, false]] as const) {
      for (const [id, consecuencia] of mapa) {
        if (pend.has(id) || (!falla && !salvaron.get(id) && !salvs.get(id)?.supera)) continue;
        (plan.consecuencias ??= []).push({ actorId: id, consecuencia });
        for (const x of consecuencia.cambios ?? []) anotarCambio(id, x);
      }
    }
  }
  // Dormir y Rociada de color de 2014: del que menos PV tiene al que más, mientras queden
  if (regla?.pozo) {
    let quedan = tiradasTarjeta.filter((t) => t.tipo === 'otra').reduce((s, t) => s + total(t.tirada), 0);
    const { deja, inmune, sinHechizar } = regla.pozo;
    const dentro = [...new Set([...elegidos, ...otros])].flatMap((id) => actorDe(e, id) ?? []).filter((a) => a.pvActual > 0 && !efectosCondiciones(a, edicionDeActor(e, a.id), a.inmuneCondiciones).activas.includes('inconsciente'));
    for (const a of dentro.sort((x, y) => x.pvActual - y.pvActual)) {
      if (inmune?.test(a.plantilla?.tipo ?? '') || (sinHechizar && a.inmuneCondiciones?.some((x) => condicionDe(x) === 'hechizado'))) { anotarCambio(a.id, 'Es inmune'); continue; }
      const despierto = sinSueno(a.id);
      if (despierto) { anotarCambio(a.id, `La magia no puede dormirle (${despierto})`); continue; }
      if (a.pvActual > quedan) { quedan = 0; anotarCambio(a.id, 'No le alcanza'); continue; }
      quedan -= a.pvActual;
      const consecuencia = consecuenciaDe(deja, z, `ef-${lanzamientoId}-${a.id}`);
      (plan.consecuencias ??= []).push({ actorId: a.id, consecuencia });
      for (const x of consecuencia.cambios ?? []) anotarCambio(a.id, x);
    }
  }
  // Quien muere en el acto no tira ni recibe el daño (Palabra de poder: matar 2024)
  const muertos = new Set((plan.consecuencias ?? []).filter((x) => x.consecuencia.muere).map((x) => x.actorId));
  if (muertos.size && [...otros, ...atrapados.map((x) => x.personajeId)].every((id) => muertos.has(id))) partes.length = 0;
  /** Con regla propia, a los que fallan les llega la suya y no la marca general. */
  const conRegla = !!regla && !tr && !conAtaque && !!(regla.falla || regla.modos || regla.tabla || regla.rayos);

  // El efecto: en los objetivos elegidos (personajes y criaturas que fallan) o, si va a enemigos o a una zona y no se ha
  // elegido a nadie, en quien lo lanza
  const tieneMods = !!c.efecto?.modificadores.length;
  const vistaEfecto = tieneMods ? efectoLanzado(c, { id: 'vista', nombre: h.nombre, nivelEspacio: nivel, elegido: el.elegido, generar: null }) : null;
  if (tr) {
    // Polimorfar y los suyos: el efecto lleva dentro la criatura en la que se convierte (polimorfar.ts)
    for (const id of new Set(obj.tipo === 'enemigo' ? afectados : [...elegidos, ...otros])) {
      const forma = el.formas?.[id];
      if (!forma || motivoNoAfecta(e, tr, id)) { anotarCambio(id, 'No le afecta'); continue; }
      plan.efectos.push({
        personajeId: id,
        efecto: {
          id: `ef-${lanzamientoId}-${id}`, nombre: h.nombre, modificadores: [{ objetivo: 'nota', texto: notaForma(forma) }], forma,
          duracion: c.duracion ?? { tipo: 'tiempo', segundos: MINUTO }, ...(c.concentracion ? { concentracion: true } : {}), lanzadorId: p.id, lanzamientoId, origen: primerNombre(p.nombre), ...icono,
        },
      });
      anotarCambio(id, textoForma(forma));
    }
  } else if (c.efecto && tieneMods && !(conRegla && obj.tipo === 'enemigo' && otros.length)) {
    for (const id of obj.tipo === 'enemigo' ? (otros.length ? afectados : [p.id]) : fueraDeParty ? [p.id] : [...elegidos, ...(conRegla ? [] : afectados)]) {
      const efecto = efectoLanzado(c, {
        id: `ef-${lanzamientoId}-${id}`, nombre: h.nombre, nivelEspacio: nivel, lanzadorId: p.id, lanzamientoId, origen: primerNombre(p.nombre), elegido: el.elegido, generar, ...icono,
      })!;
      // Heroísmo: los vuelve a ganar al empezar cada turno
      const cada = c.efecto.pvTemporales?.cadaTurno && plan.temporales.find((x) => x.personajeId === id)?.n;
      if (cada) efecto.porTurno = { momento: 'inicio', formula: String(cada), temporales: true };
      if (regla?.lleva?.acabaAl) efecto.acabaAl = regla.lleva.acabaAl;
      if (regla?.devuelve) efecto.devuelve = regla.devuelve({ nivel, ...(el.elegido ? { elegido: el.elegido } : {}) });
      if (regla?.lleva?.condiciones) (plan.condiciones ??= []).push({ actorId: id, condiciones: regla.lleva.condiciones });
      plan.efectos.push({ personajeId: id, efecto, ...(c.efecto.subePvActual ? { subePv: true } : {}) });
      const q = e.personajes.find((x) => x.id === id);
      const previo = actorDe(e, id)?.efectos.find((x) => x.nombre === efecto.nombre);
      const sube = q && c.efecto.subePvActual ? Math.max(0, pvMaxDe(efecto) - pvMaxDe(previo)) : 0;
      anotarCambio(id, textoEfecto(regla?.golpe && !regla.golpe.aparte ? { ...efecto, golpe: {} } : efecto));
      if (q && sube) anotarCambio(id, `PV ${q.pvActual} → ${q.pvActual + sube}`);
    }
  } else if (c.concentracion && !conRegla && (afectados.length || partyFalla.length)) {
    // Sin modificadores que poner (Hold Person, Dominate, Faerie Fire…): quien falla la salvación lleva su marca mientras
    // dure, con su icono, y se acaba con la concentración de quien lo lanzó.
    const cond = c.condiciones;
    for (const id of [...afectados, ...partyFalla]) {
      if (cond && salv) {
        const repite = salvacionRepetida(cond, salv.car, cd);
        (plan.condiciones ??= []).push({ actorId: id, condiciones: cond.condiciones, ...(repite ? { salvacion: repite } : {}) });
        anotarCambio(id, `Queda ${listaCon(cond.condiciones.map((x) => x.toLowerCase()))}${repite ? ` (repite la salvación de ${ABREV_CAR[salv.car]} al final de sus turnos)` : ''}`);
      }
      plan.efectos.push({
        personajeId: id,
        efecto: {
          id: `ef-${lanzamientoId}-${id}`, nombre: c.efecto?.nombre || h.nombre,
          modificadores: [{ objetivo: 'nota', texto: `Bajo ${h.nombre} de ${primerNombre(p.nombre)}${salv && !salvaron.has(id) && !pend.has(id) ? ` (salvación de ${ABREV_CAR[salv.car]}: si la supera, se le quita)` : ''}` }],
          duracion: c.efecto?.duracion ?? c.duracion ?? { tipo: 'tiempo', segundos: MINUTO }, concentracion: true, lanzadorId: p.id, lanzamientoId, origen: primerNombre(p.nombre), ...icono,
        },
      });
      anotarCambio(id, `Bajo ${h.nombre}`);
    }
  }
  // [5e] Mover la marca (Hunter's Mark, Hex): la de quien ha caído pasa al nuevo, igual que estaba (la característica de Hex),
  // y se sigue yendo con la concentración
  if (activa?.mueveMarca && origen?.lanzamientoId) {
    const viejas = [...e.personajes, ...(e.instancias ?? [])].flatMap((a) => (a.id === p.id ? [] : (a.efectos ?? []).filter((x) => x.lanzamientoId === origen.lanzamientoId).map((ef) => ({ a, ef }))));
    const nuevo = [...elegidos, ...otros].find((id) => id !== p.id);
    if (viejas.some(({ a }) => a.pvActual > 0)) return { ok: false, motivo: `${origen.nombre}: solo pasa a otro cuando quien la lleva cae a 0 PV` };
    // Si la ficha del caído ya no está, la marca se rehace con lo que lleva quien se concentra
    const { acciones: _a, ...conc } = origen;
    const molde = viejas[0]?.ef ?? { ...conc, modificadores: [{ objetivo: 'nota' as const, texto: `Marcado con ${origen.nombre}` }] };
    if (nuevo) {
      plan.efectos.push({ personajeId: nuevo, efecto: { ...molde, id: `ef-${lanzamientoId}-${nuevo}` } });
      plan.disipa = [...(plan.disipa ?? []), ...viejas.map(({ a, ef }) => ({ personajeId: a.id, efectoId: ef.id }))];
      anotarCambio(nuevo, `Lleva ${origen.nombre}`);
    }
  }
  if (regla?.aparte) {
    const consecuencia = consecuenciaDe(regla.aparte.deja, { ...z, nombre: regla.aparte.nombre, lanzamientoId: `${lanzamientoId}-aparte` }, `ef-${lanzamientoId}-${p.id}-aparte`);
    (plan.consecuencias ??= []).push({ actorId: p.id, consecuencia });
    for (const x of consecuencia.cambios ?? []) anotarCambio(p.id, x);
  }
  if (regla?.corre) { plan.corre = true; anotarCambio(p.id, 'Corre: este turno se mueve otra vez su velocidad'); }
  // Sin efecto en quien lo lanza, su concentración también tiene que verse y poder acabarse
  if (c.concentracion && !plan.efectos.some((x) => x.personajeId === p.id)) {
    plan.efectos.push({
      personajeId: p.id,
      efecto: {
        id: `ef-${lanzamientoId}-${p.id}`, nombre: c.efecto?.nombre || h.nombre, modificadores: [{ objetivo: 'nota', texto: `Concentrado en ${h.nombre}` }],
        duracion: c.efecto?.duracion ?? c.duracion ?? { tipo: 'tiempo', segundos: MINUTO }, concentracion: true, lanzadorId: p.id, lanzamientoId, origen: primerNombre(p.nombre), ...icono,
      },
    });
  }

  // Los pendientes: su efecto, su condición y lo anotado no se aplican ya, sino si fallan su salvación
  const alFallar = new Map<string, Consecuencia>();
  for (const id of pend) {
    const deRegla = reglaFalla.get(id);
    if (deRegla) { alFallar.set(id, deRegla); continue; }
    if (id === p.id) continue;
    const efectos = plan.efectos.filter((x) => x.personajeId === id).map((x) => x.efecto);
    plan.efectos = plan.efectos.filter((x) => x.personajeId !== id);
    const conds = (plan.condiciones ?? []).filter((x) => x.actorId === id);
    if (plan.condiciones) plan.condiciones = plan.condiciones.filter((x) => x.actorId !== id);
    const anadir = conds.flatMap((x) => x.condiciones);
    const repite = conds.find((x) => x.salvacion)?.salvacion;
    const anotados = (cambios.get(id) ?? []).splice(cambiosAntes.get(id) ?? 0);
    alFallar.set(id, {
      ...(efectos.length ? { efectos } : {}),
      ...(anadir.length ? { condiciones: { anadir, detalle: { origen: p.id, fuente: h.nombre, desde: 0, lanzamientoId, ...(repite ? { salvacion: repite } : {}) } } } : {}),
      ...(anotados.length ? { cambios: anotados } : {}),
    });
  }

  // Dispel Magic y Remove Curse: lo que lleva encima cada uno (disipar.ts)
  if (regla?.disipa) {
    let acabados = 0;
    const disipa: NonNullable<PlanLanzamiento['disipa']> = [];
    for (const id of [...elegidos, ...otros]) {
      if (regla.disipa === 'maldiciones') {
        const suyas = maldicionesDe(e, id);
        disipa.push(...suyas.map((ef) => ({ personajeId: id, ...(ef.lanzamientoId ? { lanzamientoId: ef.lanzamientoId } : { efectoId: ef.id }) })));
        anotarCambio(id, suyas.length ? `Se acaba ${listaCon(suyas.map((ef) => ef.nombre))}` : 'No lleva ninguna maldición');
        continue;
      }
      const lleva = conjurosSobre(e, id);
      if (!lleva.length) anotarCambio(id, 'No lleva ningún conjuro');
      for (const x of lleva) {
        if (x.nivel === undefined) { anotarCambio(id, `${x.nombre}: no se sabe a qué nivel se lanzó; quítalo a mano si es de nivel ${Math.max(3, nivel)} o menos`); continue; }
        let acaba = x.nivel <= Math.max(3, nivel);
        if (!acaba) {
          const cd = 10 + x.nivel, tirada = crearTirada({ ...quien, ...tiradaDeValor(pruebaDeConjuro(e, p, h), `${h.nombre} · ${x.nombre} (CD ${cd})`, { salvacion: true }) }, generar);
          acaba = total(tirada) >= cd;
          plan.dados.push(tirada);
          tiradasTarjeta.push({ tipo: 'otra', etiqueta: `${x.nombre}, nivel ${x.nivel} (CD ${cd})`, tirada });
        }
        if (acaba) { acabados++; disipa.push({ personajeId: id, lanzamientoId: x.lanzamientoId }); }
        anotarCambio(id, acaba ? `Se acaba ${x.nombre}` : `${x.nombre} sigue: no supera la prueba`);
      }
    }
    if (!elegidos.length && !otros.length) pasivas.push('Sin nadie marcado: el conjuro de un área o de un objeto lo quita el Máster');
    if (disipa.length) plan.disipa = disipa;
    if (regla.disipa === 'conjuros' && gastaEspacio && !el.pacto && !acabados && elegidos.length + otros.length && noGastaSiFalla(e, p)) { plan.recupera = el.nivel; pasivas.push('Spell Breaker: no gasta el espacio'); }
  }

  if (c.daAtaques) {
    plan.daAtaques = c.daAtaques;
    anotarCambio(p.id, `${c.daAtaques} ataques con arma, ya pagados`);
  }
  // Lo que quita: la primera condición que tenga y, si no, un nivel de agotamiento
  if (c.quita) {
    for (const id of elegidos) {
      const q = dePj(id);
      const condicion = c.quita.condiciones.find((x) => q.condiciones.some((y) => normal(y) === normal(x)));
      const agotamiento = !condicion && !!c.quita.agotamiento && (q.agotamiento ?? 0) > 0;
      if (condicion || agotamiento) {
        plan.quitar.push({ personajeId: id, ...(condicion ? { condicion } : {}), ...(agotamiento ? { agotamiento } : {}) });
        anotarCambio(id, condicion ? `Ya no está ${condicion}` : `Agotamiento ${q.agotamiento} → ${(q.agotamiento ?? 1) - 1}`);
      } else if (!cura) anotarCambio(id, 'No tenía nada que quitarle');
    }
  }

  // [5e] Estabilizar: quien está cayendo deja de tirar salvaciones de muerte
  if (c.estabiliza && !fueraDeParty) {
    for (const id of elegidos) {
      const q = dePj(id);
      if (estadoMuerte(q) === 'cayendo') { (plan.estabilizar ??= []).push(id); anotarCambio(id, 'Queda estable a 0 PV'); }
      else anotarCambio(id, q.pvActual > 0 ? 'Sigue en pie: no le hace efecto' : 'Ya estaba estable');
    }
  }

  // Las criaturas (las del área o los enemigos elegidos) reciben el daño de la tarjeta según su salvación
  if (partes.length) for (const id of otros) if (!muertos.has(id)) atrapados.push({ personajeId: id, supera: salvaron.get(id) ?? false, ...(pend.has(id) ? { pendiente: true as const } : {}), ...(ilesos.has(id) ? { cuidado: true as const } : {}) });

  // Magical Inspiration: el dado, una parte más del daño que solo le llega a uno (un enemigo, si lo hay)
  const inspirado = inspira && partes.length ? atrapados.find((x) => !e.personajes.some((q) => q.id === x.personajeId)) ?? atrapados[0] : undefined;
  if (inspira && inspirado) {
    const todas = partes.map((_, i) => i);
    for (const x of atrapados) soloPartes.set(x.personajeId, [...(soloPartes.get(x.personajeId) ?? todas), ...(x === inspirado ? [partes.length] : [])]);
    partes.push({ formula: `1d${inspira.caras}`, ...(partes[0].etiqueta ? { etiqueta: partes[0].etiqueta } : {}), motivo: `${h.nombre} · daño${partes[0].etiqueta ? ` ${partes[0].etiqueta}` : ''}, inspiración a ${nombreDe(inspirado.personajeId)}`.slice(0, 120) });
    plan.inspiracion = inspira.efectoId;
    pasivas.push(`Inspiración mágica: +1d${inspira.caras} a ${nombreDe(inspirado.personajeId)}`);
  }

  for (const x of atrapados) { const solo = soloPartes.get(x.personajeId); if (solo) x.solo = solo; }

  // Los ataques se tiran después de aplicar el lanzamiento, cada uno con su botón de daño
  if (conAtaque) {
    const atq = tiradas.find((t) => t.tipo === 'ataque')!;
    const prepAtq = prepararTiradaHab(h, atq, bonos);
    const siguiente = siguienteAtaque(h, tiradas, bonos, lanzamientoId);
    // Los del conjuro y los que le ponen los rasgos de quien lo lanza (Explosión repulsiva): mecanicasRasgo.ts
    const propio = EFECTO_EMPUJE_CONJURO[h.nombre];
    const efectos = efectosParaTarjeta([...(h.efectosAtaque ?? []), ...(propio ? [propio] : []), ...efectosDeConjuro(p, h.nombre), ...falloPotente(p, edicionPj(e, p), h, tiradas), ...(regla?.falloMitad ? falloMitad(h, tiradas) : [])], bonos);
    // Si a ninguno de los elegidos le hace nada, no hay a quién atacar
    const n = candidatos.length && !otros.length ? 0 : nAtaques, aQuien = repartirRayos(n, otros, el.rayos);
    const dejaAtaque = (id: string, i: number): { alImpactar?: AlImpactar[] } => {
      const deja = dejaAlImpactar(regla, contexto(id));
      const cual = (j: number) => ({ ...z, nombre: j ? `${z.nombre} (${j + 1})` : z.nombre });
      const s = regla?.impactaSalva;
      const l: AlImpactar[] = [
        ...deja.map((d, j) => ({ nombre: h.nombre, ...icono, consecuencia: consecuenciaDe(d, cual(j), `ef-${lanzamientoId}-${i}-${j}`) })),
        ...(s ? [{ nombre: h.nombre, ...icono, salva: { car: s.car, cd: z.cd!, falla: consecuenciaDe(s.deja, z, `ef-${lanzamientoId}-${i}`) } }] : []),
      ];
      return l.length ? { alImpactar: l } : {};
    };
    for (let i = 0; prepAtq && i < n; i++) {
      // Sin nadie elegido, no se sabe a quién va
      const id: string | undefined = aQuien[i];
      const contra = id ? contraConjuro(e, p.id, id, h) : null;
      const modo = contra ? modoConMapa(undefined, bonos.valorAtaque ? fuentesDeValor(bonos.valorAtaque, prepAtq.modo) : prepAtq.modo, ...fuentesApunte({ vent: contra.vent, motivos: contra.desv })) ?? undefined : prepAtq.modo;
      const { modo: _m, seleccion, ...restoAtq } = prepAtq;
      const conD20 = seleccion.d20 ? { ...seleccion, d20: modo === 'ventaja' && precisionElfica(p, carDeConjuro(p, h) ?? hj.conjuros?.car) ? 3 : modo ? 2 : 1 } : seleccion;
      plan.ataques.push({
        ...(id ? { objetivos: [id] } : {}), ...(id && regla ? dejaAtaque(id, i) : {}), ...(id && contra?.cobertura ? { cobertura: { [id]: contra.cobertura } } : {}),
        ...(contra && textoContra(contra) ? { nota: textoContra(contra) } : {}), ...(contra?.autoCrit ? { criticoSiImpacta: true as const } : {}), ...(contra?.ayuda ? { ayuda: contra.ayuda } : {}),
        tirada: crearTirada({ ...quien, ...restoAtq, seleccion: conD20, ...(modo ? { modo } : {}), ...(criticoContra(e, p.id, id) < (prepAtq.critMin ?? 20) ? { critMin: criticoContra(e, p.id, id) } : {}), motivo: `${prepAtq.motivo}${n > 1 ? ` ${i + 1}/${n}` : ''}`.slice(0, 120) }, generar),
        ...(siguiente ? { siguiente } : {}), ...(efectos ? { efectos } : {}), ...(c.alcance ? { alcance: textoEnPies(c.alcance) } : {}),
      });
    }
  }

  const termina = c.concentracion ? concentracionDe(e, p.id) : null;
  // El área que se queda en el mapa: va en el efecto de quien lo lanza (su concentración o su marca), y se va con él
  const alc = conAreaDeEspacio(h.nombre, alcanceDe(c, h.descripcion), nivel);
  const golpeDeArea = (g: GolpeArea) => ({
    ...(g.car ? { salvacion: { car: g.car, cd: z.cd! } } : {}),
    dano: { partes: [{ formula: g.dano(nivel), etiqueta: g.tipo, motivo: `${h.nombre} · daño ${g.tipo}` }], ...(g.car ? { alSuperar: g.mitad ? 'mitad' as const : 'nada' as const } : {}) },
  });
  // De un conjuro instantáneo, lo que queda es el suelo (Tierra en erupción): sin repetir su daño
  const soloSuelo = !c.duracion && !c.concentracion;
  if (el.area && alc.area && (!soloSuelo || regla?.dificilDura !== undefined)) {
    const area: AreaEnMapa = {
      escenaId: el.area.escenaId, plantilla: el.area.plantilla, forma: alc.area, color: el.area.color,
      ...(alc.tipo === 'personal' ? { personal: true } : {}), ...(el.area.sigue ? { sigue: true } : {}),
      ...(alc.tipo === 'distancia' && alc.pies ? { alcancePies: alc.pies } : {}),
      ...(designaInafectados(h.descripcion) ? { excluyeAliados: true } : {}),
      ...(regla?.dificil ? { dificil: regla.dificil } : {}), ...(nivel ? { nivel } : {}), ...(veSuOscuridad(h) ? { veDentro: true as const } : {}),
      ...(sorteo ? { tabla: { cd: z.cd!, ...(z.turno !== undefined ? { desde: z.turno } : {}) } } : {}),
      ...(regla?.area || sorteo ? {} : {
        ...(!soloSuelo && salv && cd != null && !salv.soloSiImpacta ? { salvacion: { car: salv.car, cd } } : {}),
        ...(!soloSuelo && partes.length ? { dano: { partes, ...(salv ? { alSuperar: alSuperarDe(salv.exito) } : {}) } } : {}),
        ...(regla?.soloAlEntrar ? { cuando: 'entrar' as const } : !soloSuelo && tocaAlAcabar(h.descripcion) ? { cuando: 'fin' as const } : h.compendioId && !seRepite(h.descripcion) ? { cuando: 'mano' as const } : {}),
        ...(regla?.porPies ? { porPies: true as const } : !soloSuelo && tocaAlEntrar(h.descripcion) ? { cruzar: true as const } : {}),
        ...(!soloSuelo && tocaAlLlegar(h.descripcion) ? { alLlegar: true as const } : {}),
      }),
      ...(regla?.area?.empieza ? golpeDeArea(regla.area.empieza) : {}),
      ...(regla?.area?.acaba ? { fin: golpeDeArea(regla.area.acaba) } : {}),
    };
    if (area.cuando === 'entrar' || area.cruzar || area.alLlegar) {
      area.yaDentro = dentroDeArea(e, p.id, area, reglasMesaDe(e).plantillas);
      if (e.encuentro?.activo && e.encuentro.turnoDesde !== undefined) area.puestaEn = e.encuentro.turnoDesde;
    }
    const propio = plan.efectos.find((x) => x.personajeId === p.id);
    if (propio) propio.efecto = { ...propio.efecto, area };
    else {
      plan.efectos.push({
        personajeId: p.id,
        efecto: {
          id: `ef-${lanzamientoId}-${p.id}`, nombre: h.nombre, modificadores: [{ objetivo: 'nota', texto: `${h.nombre} sigue en el mapa` }],
          duracion: (soloSuelo ? duracionDeja(regla?.dificilDura, z) : c.duracion) ?? { tipo: 'tiempo', segundos: MINUTO }, lanzadorId: p.id, lanzamientoId, origen: primerNombre(p.nombre), ...icono, area,
        },
      });
    }
  }

  // Lo que espera a su siguiente impacto con un arma (los castigos de 2014): va en el efecto de quien lo lanza
  const golpe = regla?.golpe;
  if (golpe && !activa) {
    const d = golpe.falla?.(contexto(p.id));
    const espera: GolpeEspera = {
      ...(golpe.con ? { con: golpe.con } : {}), ...(golpe.sigue ? { sigue: golpe.sigue } : {}), ...(golpe.unAtaque ? { unAtaque: true as const } : {}),
      ...(golpe.conCar ? { conCar: golpe.conCar } : {}), ...(golpe.efectos?.length ? { efectos: golpe.efectos } : {}),
      ...(d ? { deja: { nombre: h.nombre, ...icono, ...(golpe.empuje ? { empuje: golpe.empuje } : {}), ...(golpe.car ? { salva: { car: golpe.car, cd: z.cd!, falla: consecuenciaDe(d, { ...z, car: golpe.car }, `ef-${lanzamientoId}-golpe`) } } : { consecuencia: consecuenciaDe(d, z, `ef-${lanzamientoId}-golpe`) }) } } : {}),
    };
    if (golpe.aparte) {
      const e2 = efectoLanzado({ ...c, concentracion: undefined, efecto: { nombre: `${h.nombre}: golpe`, ...golpe.aparte } }, { id: `ef-${lanzamientoId}-golpe`, nombre: h.nombre, nivelEspacio: nivel, lanzadorId: p.id, lanzamientoId, origen: primerNombre(p.nombre), elegido: el.elegido, ...icono })!;
      plan.efectos.push({ personajeId: p.id, efecto: { ...e2, golpe: espera } });
    } else {
      const suyo = plan.efectos.find((x) => x.personajeId === p.id);
      if (suyo) suyo.efecto = { ...suyo.efecto, golpe: espera };
    }
  }

  // Lo que le deja hacer mientras dura (otro rayo, el puño de la mano): sus botones van en su efecto
  // Las criaturas que trae y sus ataques: van en el efecto de quien lo lanza (invocaciones.ts)
  if (el.invoca && !activa) {
    let suyo = plan.efectos.find((x) => x.personajeId === p.id);
    if (!suyo) {
      suyo = {
        personajeId: p.id,
        efecto: { id: `ef-${lanzamientoId}-${p.id}`, nombre: h.nombre, modificadores: [], duracion: c.duracion ?? controlInstantaneo(h.nombre) ?? { tipo: 'indefinida' }, lanzadorId: p.id, lanzamientoId, origen: primerNombre(p.nombre), ...icono },
      };
      plan.efectos.push(suyo);
    }
    const { cuantas, ficha } = el.invoca;
    const que = `${cuantas > 1 ? `${cuantas} × ` : ''}${ficha.nombre}`;
    suyo.efecto = {
      ...suyo.efecto, modificadores: [{ objetivo: 'nota', texto: que }], invoca: el.invoca,
      acciones: botonesInvocada(el.invoca, { efectoId: suyo.efecto.id, conjuro: h.nombre, base: c.nivel, ...icono }),
    };
    anotarCambio(p.id, `Trae ${que}`);
  }
  const botones = !activa ? accionesDe(h.nombre, edicionPj(e, p)) : null;
  if (botones) {
    const deQuien = botones.enObjetivo ? [...elegidos, ...otros][0] ?? p.id : p.id;
    let suyo = plan.efectos.find((x) => x.personajeId === deQuien);
    const duracion = c.efecto?.duracion ?? c.duracion;
    if (!suyo && duracion) {
      suyo = {
        personajeId: deQuien,
        efecto: { id: `ef-${lanzamientoId}-${deQuien}`, nombre: h.nombre, modificadores: [{ objetivo: 'nota', texto: `${h.nombre} sigue activo` }], duracion, ...(c.concentracion ? { concentracion: true } : {}), lanzadorId: p.id, lanzamientoId, origen: primerNombre(p.nombre), ...icono },
      };
      plan.efectos.push(suyo);
    }
    if (suyo) suyo.efecto = { ...suyo.efecto, acciones: montarAcciones(h, edicionPj(e, p), { efectoId: suyo.efecto.id, nivel, nivelPj, ...(el.elegido ? { elegido: el.elegido } : {}), ...(el.modo ? { modo: el.modo } : {}), ...(z.cd != null ? { cd: z.cd } : {}) }) };
  }

  /** Con las salvaciones ya tiradas, la segunda de quien falló la primera (Whirlwind) se queda en su tarjeta. */
  const segunda = (id: string) => pendienteLuego(plan.consecuencias?.find((x) => x.actorId === id)?.consecuencia);
  const objetivosTarjeta: ResultadoObjetivo[] = [...new Set([...cambios.keys(), ...salvs.keys(), ...pend])]
    .filter((id) => (cambios.get(id)?.length ?? 0) > 0 || salvs.has(id) || pend.has(id))
    .map((id) => ({
      personajeId: id, nombre: nombreDe(id), cambios: cambios.get(id) ?? [], ...(salvs.has(id) ? { salvacion: salvs.get(id)! } : {}), ...(segunda(id) ? { pendiente: segunda(id) } : {}),
      ...(pend.has(id) && salv && cd != null ? { pendiente: { tipo: 'salvacion' as const, car: salv.car, cd, ...(alFallar.get(id) ? { falla: alFallar.get(id) } : {}), ...(reglaSupera.get(id) ? { supera: reglaSupera.get(id) } : {}), ...(regla?.ventajaEnCombate && e.encuentro?.activo ? { ventaja: 'Está en combate contra quien lo lanza' } : {}), ...(peor.has(id) ? { desventaja: peor.get(id) } : {}) } } : {}),
    }));
  /** A ninguno de los elegidos le hace nada: se dice, y no queda daño por tirar. */
  const aNadie = !!sinEfecto.length && !otros.length && !atrapados.length && !elegidos.length;
  const sinMasQueContar = !aNadie && conAtaque && nivel === 0 && !pendientes.length && !c.efecto && !c.concentracion && !salv;
  const comun = {
    habilidadId: h.id, nombre: h.nombre, ...(h.iconoUrl ? { iconoUrl: h.iconoUrl } : {}), tipo: tipoDe(h), nivel: c.nivel, nivelEspacio: nivel, ...(activa ? { repeticion: true as const } : {}), ...(c.equipo ? { equipo: c.equipo } : {}),
    lanzamientoId,
    // Un área instantánea (Bola de fuego) no se queda en el mapa: la tarjeta lleva dónde fue, para que el tablero de
    // todos la enseñe estallar un momento
    ...(el.area && !c.duracion && !c.concentracion ? { estallido: { escenaId: el.area.escenaId, plantilla: el.area.plantilla, color: el.area.color } } : {}),
  };
  const empujeAlFallar = salv ? regla?.empuje ?? EMPUJE_AL_FALLAR[h.nombre] : undefined;
  const sigueConDano = plan.efectos.some((x) => x.efecto.area?.dano);
  const pasoSalvacion: Pick<TarjetaLanzamiento, 'salvacion' | 'danoPendiente' | 'empujeAlFallar' | 'empuje'> = {
    ...(empujeAlFallar ? { empujeAlFallar } : !salv && !conAtaque && regla?.empuje ? { empuje: regla.empuje } : {}),
    ...(salv ? { salvacion: {
      car: salv.car, ...(cd != null ? { cd } : {}), ...(salv.exito ? { exito: salv.exito } : {}), ...(salv.alFallar ? { alFallar: salv.alFallar } : {}), ...(salv.soloSiImpacta ? { soloSiImpacta: true } : {}),
    } } : {}),
    // Lo que solo le pasa a quien entra no se tira al ponerlo; ni lo de un área que se queda puesta sin nadie dentro: a quien entre, su aviso
    ...(partes.length && !aNadie && !regla?.soloAlEntrar && !(sigueConDano && !atrapados.length && !conAtaque) ? { danoPendiente: {
      partes, ...(salv ? { alSuperar: alSuperarDe(salv.exito), car: salv.car } : {}), ...(atrapados.length ? { atrapados } : {}),
      ...(mm.potenciado ? { potenciado: mm.potenciado } : {}), ...(sobrecanal ? { maximo: true as const } : {}),
    } } : {}),
  };
  // Con ataque y salvación van por orden: primero el ataque y, en otra tarjeta, la salvación con su daño
  const dosPasos = conAtaque && !!salv;
  if (!sinMasQueContar) {
    // Lo elegido al lanzarlo, delante: «Reducir», «Tipo de daño: fuego»
    const detalles = [...(el.modo ? [el.modo] : []), ...(c.elige && el.elegido ? [`${c.elige.titulo}: ${el.elegido}`] : []), ...detallesConjuro(c)];
    const efectosTarjeta = efectosDeTarjeta(efectosParaTarjeta(h.efectosAtaque, bonos), conAtaque);
    plan.tarjeta = {
      ...comun,
      ...(el.pacto ? { pacto: true } : {}), ...(h.coste ? { coste: h.coste } : {}), ...(c.concentracion ? { concentracion: true } : {}),
      ...(h.descripcion ? { descripcion: h.descripcion.slice(0, DESCRIPCION_MAX) } : {}), ...(detalles.length ? { detalles } : {}),
      tiradas: tiradasTarjeta, objetivos: objetivosTarjeta,
      ...(obj.tipo === 'enemigo' && !otros.length && !aNadie ? { enemigos: conObjetivosDeRasgo(e, p, h, maximoObjetivos(h, nivel, nivelPj)) } : {}),
      ...(dosPasos ? {} : pasoSalvacion),
      ...(vistaEfecto ? { efecto: resumenEfecto(vistaEfecto) } : {}),
      ...(pendientes.length ? { pendiente: pendientes.join(' · ') } : {}),
      ...(pasivas.length ? { pasivas } : {}),
      ...(termina ? { terminaConcentracion: termina } : {}),
      ...(efectosTarjeta ? { efectosAtaque: efectosTarjeta } : {}),
    };
  }
  // Impacte o no, estalla: es otro lanzamiento, sin ataque, sobre el objetivo y los que tiene al lado (Ice Knife)
  if (regla?.explota && conAtaque) {
    const { pies, car, exito, tiradas: danos } = regla.explota;
    const escenaId = otros[0] ? escenaDeAmbos(e, p.id, otros[0]) : undefined;
    const ids = otros.flatMap((id) => [id, ...alrededorDe(e, escenaId, id, pies, reglasMesaDe(e).plantillas)]).filter((id, i, l) => l.indexOf(id) === i);
    const esPj = (id: string) => e.personajes.some((x) => x.id === id);
    const { efecto: _e, pendiente: _p, elige: _l, ...resto } = c;
    const x = prepararLanzamiento(e, {
      ...el0, objetivos: ids.filter(esPj), criaturas: ids.filter((id) => !esPj(id)), area: undefined,
      hechizo: { ...h, nombre: `${h.nombre} (explosión)`, tiradas: danos, salvacion: { car, cdConjuros: true, exito }, conjuro: { ...resto, tipo: 'dano', objetivos: { tipo: 'punto', base: 1 } } },
    }, generar);
    if (x.ok && x.plan.tarjeta) {
      plan.dados.push(...x.plan.dados);
      if (x.plan.consecuencias) (plan.consecuencias ??= []).push(...x.plan.consecuencias);
      const { descripcion: _d, coste: _c, ...tras } = x.plan.tarjeta;
      plan.tarjetaTras = { ...tras, ...comun, paso: 'salvacion' };
    }
  }
  if (dosPasos) plan.tarjetaTras = { ...comun, tiradas: [], objetivos: [], paso: 'salvacion', ...pasoSalvacion };
  const nombres = objetivosTarjeta.map((x) => x.nombre);
  plan.texto = `${h.nombre}${el.modo ? ` (${el.modo}${el.elegido ? `, ${el.elegido}` : ''})` : el.elegido ? ` (${el.elegido})` : ''}${nivel && !activa ? ` a nivel ${nivel}` : ''}${el.ritual ? ' como ritual' : ''}${nombres.length ? `: ${nombres.join(', ')}` : ''}`;
  alLanzarGratis(plan, h, p);
  return { ok: true, plan };
}

// ── El daño que se tira desde la tarjeta ───────────────────────────

/** «8d6 fuego + 4d6 frío»: lo que pone el botón. */
export const formulaPlana = (d: DanoPendiente) => d.partes.map((x) => `${x.formula}${x.etiqueta ? ` ${x.etiqueta}` : ''}`).join(' + ');

export interface PlanDano {
  tiradas: { parte: ParteDano; tirada: Tirada }[];
  danos: { personajeId: string; n: number; /** Parte del daño es radiante (Undead Fortitude no vale). */ radiante?: true }[];
  /** Las criaturas que se curan con ese daño (Absorción: rasgosCriatura.ts). */
  curas?: { personajeId: string; n: number }[];
  /** Lo que le pasa a cada aliado atrapado. */
  nota?: string;
  golpes: GolpeObjetivo[];
}

/** Tira el daño pendiente de una tarjeta y decide lo que le llega a cada aliado atrapado, con sus resistencias. */
/**
 * [5e] Evasión (pícaro y monje de nivel 7, 2014 y 2024): ante un efecto con salvación de Destreza que deja en la mitad
 * al que la supera, no recibe nada si la supera y la mitad si la falla. En 2024, no con la condición Incapacitado. Un
 * personaje la tiene si lleva un rasgo «Evasion» / «Evasión»; una criatura, si su ficha tiene esa habilidad.
 */
export function evasionDe(e: Estado, actorId: string, car: Caracteristica = 'des'): boolean {
  // Avoidance (demilich, bestia trémula): en cualquier salvación con mitad; en 2024, no si está incapacitada
  if (evitaMitad(rasgosDe(e, actorId)) && !(edicionDe(e) === '2024' && incapaz(e, actorId))) return true;
  if (car !== 'des') return false;
  // [2024] Leading Evasion (Colegio de la Danza): lo mismo
  const es = (n: string) => /^(?:(?:defensa superior del cazador: )?evasi[oó]n|leading evasion)$/i.test(n.trim());
  // La que da un conjuro (Aura of Evasion, Fizban's Platinum Shield)
  const deConjuro = (l?: { nombre: string }[]) => !!l?.some((x) => /^(aura of evasion|fizban's platinum shield)$/i.test(x.nombre));
  const p = e.personajes.find((x) => x.id === actorId);
  if (p) {
    if (!(p.habilidades ?? []).some((h) => es(h.nombre)) && !deConjuro(p.efectos)) return false;
    const ed = edicionPj(e, p);
    return !(ed === '2024' && hoja(e, p).condiciones.activas.some((c) => !!reglaDe(c, ed).mecanica?.incapacitado));
  }
  const a = actorDe(e, actorId);
  return deConjuro(a?.efectos) || !!a?.plantilla?.habilidades?.some((h) => es(h.nombre ?? ''));
}

/**
 * [5e] La mitad de un daño de varios tipos se saca del total, no de cada tipo: 7 de fuego y 7 de frío hacen 7, no
 * 3 + 3. Cada parte pierde su mitad hacia abajo y el punto que sobra va a las partes impares, en orden, hasta
 * llegar a la mitad del total; así las resistencias se siguen aplicando a cada tipo por separado.
 */
export function mitadDelTotal(ns: number[]): number[] {
  const r = ns.map((n) => Math.floor(n / 2));
  let falta = Math.floor(ns.reduce((s, n) => s + n, 0) / 2) - r.reduce((s, n) => s + n, 0);
  for (let i = 0; i < ns.length && falta > 0; i++) if (ns[i] % 2) { r[i]++; falta--; }
  return r;
}

/** Lo que le llega de cada parte del daño de un conjuro con salvación según la supere, y con la Evasión si la tiene y vale aquí. */
function factorDano(d: DanoPendiente, supera: boolean, evasion: boolean, cuidado = false): (ns: number[]) => number[] {
  const nada = (ns: number[]) => ns.map(() => 0);
  // [2024] Hechizo cuidadoso: «if a creature would take half damage on a successful save, it instead takes no damage»
  if (cuidado && supera && d.alSuperar === 'mitad') return nada;
  if (evasion && d.alSuperar === 'mitad') return supera ? nada : mitadDelTotal;
  return !supera || d.alSuperar === 'todo' ? (ns) => ns : d.alSuperar === 'mitad' ? mitadDelTotal : nada;
}

export function prepararDanoConjuro(e: Estado, quien: { quien: string; nombre: string; estilo: ReturnType<typeof estiloDe> }, d: DanoPendiente, generar: (caras: number) => number = azar): PlanDano {
  // Las dotes de quien lo lanza: resistencias que ignora y dados que repite o no bajan de 2 (pasivasDote.ts). El motivo
  // empieza por el nombre del conjuro
  const suyo = e.personajes.find((x) => x.id === quien.quien);
  const ignora = suyo ? resistenciasIgnoradas(suyo, d.partes[0]?.motivo?.split(' · ')[0] ?? '') : [];
  const tiradas0 = d.partes.flatMap((parte) => {
    // Un daño fijo, sin dados (los abrojos: 1)
    const f = /^\d+$/.test(parte.formula.trim()) ? { seleccion: {}, modificador: Number(parte.formula) } : parsearFormula(parte.formula, CASEROS);
    const aj = ajusteDanoConjuro(suyo, parte.etiqueta);
    return f ? [{ parte, tirada: crearTirada({ ...quien, seleccion: f.seleccion, modificador: f.modificador, motivo: conAjuste(parte.motivo, aj), ...(aj ? { ajusteDados: aj } : {}) }, d.maximo ? (caras) => caras : generar) }] : [];
  });
  // Hechizo potenciado: los dados más bajos se repiten antes de que lleguen a la mesa
  const pot = potenciar(tiradas0.map((x) => x.tirada), d.potenciado ?? 0, generar);
  const tiradas = tiradas0.map((x, i) => ({ ...x, tirada: pot.tiradas[i] }));
  const danos: PlanDano['danos'] = [];
  let curas: PlanDano['curas'];
  const notas: string[] = pot.nota ? [pot.nota] : [];
  const golpes: GolpeObjetivo[] = [];
  for (const { personajeId, supera, cuidado, solo } of d.atrapados ?? []) {
    // Prismatic Spray: a cada uno, solo su rayo
    const suyas = solo ? tiradas.filter(({ parte }) => solo.includes(d.partes.indexOf(parte))) : tiradas;
    if (solo && !suyas.length) continue;
    const q = e.personajes.find((x) => x.id === personajeId);
    if (!q) {
      // Una criatura: con sus resistencias de bestiario
      const a = actorDe(e, personajeId);
      if (!a) continue;
      const llegan = factorDano(d, supera, evasionDe(e, personajeId, d.car), cuidado)(suyas.map(({ tirada }) => Math.max(0, total(tirada))));
      const n = suyas.reduce((s, { parte }, i) => s + ajustarDano(a, llegan[i], parte.etiqueta, true, false, true, ignora).dano, 0);
      golpes.push({ personajeId, nombre: a.nombre, n: Math.max(0, n), ...(supera ? { supera } : {}), pvAntes: a.pvActual, pvDespues: Math.max(0, a.pvActual - Math.max(0, n - colchon(a))), pvMax: a.pvMax });
      const cura = absorbe(e, personajeId, suyas.map(({ parte }, i) => ({ tipo: parte.etiqueta, n: llegan[i] })));
      if (cura) { (curas ??= []).push({ personajeId, n: cura.n }); notas.push(`${a.nombre}: recupera ${cura.n} PV (${cura.nombre})`); }
      if (n <= 0) { if (!cura) notas.push(`${a.nombre}: sin daño`); continue; }
      danos.push({ personajeId, n, ...(suyas.some(({ parte }, i) => llegan[i] > 0 && tipoDano(parte.etiqueta) === 'radiante') ? { radiante: true as const } : {}) });
      notas.push(`${a.nombre}: ${n} de daño${supera ? ' (superó la salvación)' : ''}`);
      continue;
    }
    const hq = hoja(e, q);
    const evade = evasionDe(e, personajeId, d.car);
    const llegan = factorDano(d, supera, evade, cuidado)(suyas.map(({ tirada }) => Math.max(0, total(tirada))));
    const n = suyas.reduce((s, { parte }, i) => s + danoRecibido(hq, parte.etiqueta, llegan[i], ignora), 0);
    const quienEs = primerNombre(q.nombre);
    const despues = Math.max(0, q.pvActual - Math.max(0, n - colchon(q)));
    const cdConc = cdPorDano(e, personajeId, n - pvGuarda(q));
    golpes.push({ personajeId, nombre: quienEs, n: Math.max(0, n), ...(supera ? { supera } : {}), pvAntes: q.pvActual, pvDespues: despues, pvMax: hq.pvMax.total, ...(cdConc ? { concentracion: cdConc } : {}) });
    const conEvasion = evade && d.car === 'des' && d.alSuperar === 'mitad' ? ' (Evasión)' : '';
    if (n <= 0) { notas.push(`${quienEs}: sin daño${conEvasion}`); continue; }
    danos.push({ personajeId, n });
    // [5e] Concentración: CD 10 o la mitad del daño, lo que sea mayor
    const conc = cdConc ? ` · tira Constitución para no perder la concentración (CD ${cdConc})` : '';
    notas.push(`${quienEs}: ${n} de daño${conEvasion} · PV ${q.pvActual} → ${Math.max(0, q.pvActual - Math.max(0, n - colchon(q)))}${conc}`);
  }
  return { tiradas, danos, ...(curas ? { curas } : {}), golpes, ...(notas.length ? { nota: notas.join('\n') } : {}) };
}

/** Anota el daño en su tarjeta y lo aplica. Puro y repetible; si otro ya lo ha tirado, no hace nada. */
export function aplicarDanoConjuro(e: Estado, entradaId: string, respuestas: EntradaRegistro[], plan: PlanDano): Estado {
  // Las tiradas de sus efectos también cuelgan de la tarjeta, pero no son su daño
  if ((e.registro ?? []).some((x) => x.tipo === 'tirada' && x.respondeA === entradaId && !x.efectoId)) return e;
  // A un personaje, su daño; a una criatura, el mismo número (sus resistencias ya están contadas en el plan)
  const conDano = plan.danos.reduce((r, { personajeId, n, radiante }) => (r.personajes.some((x) => x.id === personajeId) ? recibirDano(r, personajeId, n)
    : esActor(r, personajeId) ? danarActor(r, personajeId, n, { tipos: radiante ? ['radiante'] : [] }).estado : r), e);
  const conCuras = (plan.curas ?? []).reduce((r, { personajeId, n }) => (esActor(r, personajeId) ? curarActor(r, personajeId, n) : r), conDano);
  return respuestas.reduce(anotar, conCuras);
}

// ── Aplicar ────────────────────────────────────────────────────────


/** Aplica un lanzamiento preparado. Puro y repetible; falla si ya no queda el espacio (otro cambio lo gastó antes). */
export function aplicarLanzamiento(e: Estado, plan: PlanLanzamiento): Estado {
  let r = lanzarConjuro(e, plan.lanzadorId, plan.habilidadId, { nivel: plan.nivel, pacto: plan.pacto, ritual: plan.ritual, gratis: plan.gratis, dote: plan.dote });
  if (plan.dadosGolpe) r = pagarDadosVitales(r, plan.lanzadorId, plan.dadosGolpe);
  if (plan.recupera) r = gastarEspacio(r, plan.lanzadorId, plan.recupera, -1);
  // La desventaja que era para su siguiente salvación contra un conjuro suyo (Eldritch Strike) se gasta con esta
  r = gastarSalvaPeor(r, plan.lanzadorId, [plan.tarjeta, plan.tarjetaTras].flatMap((t) => (t && !t.repeticion ? t.objetivos.filter((x) => x.salvacion || x.pendiente).map((x) => x.personajeId) : [])));
  // [5e] Una concentración nueva acaba con la anterior, en todos sus objetivos
  if (plan.concentracion) r = terminarConcentracion(r, plan.lanzadorId);

  if (plan.daAtaques) r = darAtaques(r, plan.lanzadorId, plan.daAtaques);
  if (plan.subeNivel) r = quitarEfecto(r, plan.lanzadorId, plan.subeNivel);
  if (plan.inspiracion) r = quitarEfecto(r, plan.lanzadorId, plan.inspiracion);
  for (const x of plan.disipa ?? []) r = x.lanzamientoId ? acabarConjuroEn(r, x.personajeId, x.lanzamientoId) : quitarEfecto(r, x.personajeId, x.efectoId!);
  for (const { personajeId, condicion, agotamiento } of plan.quitar) {
    r = conPj(r, personajeId, (p) => ({
      ...p,
      condiciones: condicion ? p.condiciones.filter((x) => normal(x) !== normal(condicion)) : p.condiciones,
      ...(agotamiento ? { agotamiento: Math.max(0, (p.agotamiento ?? 0) - 1) } : {}),
    }));
  }
  for (const id of plan.estabilizar ?? []) {
    const p = r.personajes.find((x) => x.id === id);
    if (p && estadoMuerte(p) === 'cayendo') r = fijarSalvacionesMuerte(r, id, { exitos: SALVACIONES_MUERTE });
  }
  for (const { personajeId, efecto, subePv } of plan.efectos) {
    const antes = r.personajes.find((p) => p.id === personajeId);
    if (!antes) {
      // Una criatura (del tablero o del combate): solo su efecto
      if (esActor(r, personajeId)) r = aplicarEfecto(r, [personajeId], efecto);
      continue;
    }
    // Solo sube lo que no daba ya el mismo conjuro: relanzarlo no suma dos veces
    const sube = subePv ? Math.max(0, pvMaxDe(efecto) - pvMaxDe(antes.efectos?.find((x) => x.nombre === efecto.nombre))) : 0;
    r = aplicarEfecto(r, [personajeId], efecto);
    if (sube) {
      const conEfecto = r;
      r = conPj(conEfecto, personajeId, (p) => ({ ...p, pvActual: Math.min(p.pvActual + sube, hoja(conEfecto, p).pvMax.total) }));
    }
  }
  // Las condiciones de quien falló (Inmovilizar persona: Paralizado), ligadas al lanzamiento: se van con él
  for (const { actorId, condiciones, salvacion } of plan.condiciones ?? []) {
    if (!actorDe(r, actorId)) continue;
    r = cambiarCondicionesActor(r, actorId, {
      anadir: condiciones, detalle: { origen: plan.lanzadorId, fuente: plan.nombre, desde: 0, lanzamientoId: plan.id, ...(salvacion ? { salvacion } : {}) },
    });
  }
  for (const { actorId, consecuencia } of plan.consecuencias ?? []) r = aplicarConsecuencia(r, actorId, consecuencia);
  for (const { personajeId, n, soloCaidos } of plan.curas) {
    const p = r.personajes.find((x) => x.id === personajeId);
    if (p) {
      if (soloCaidos && p.pvActual > 0) continue;
      r = cambiarPv(r, personajeId, n, { resucita: !!soloCaidos }).estado;
    } else if (esActor(r, personajeId)) {
      const a = actorDe(r, personajeId)!;
      if (!soloCaidos || a.pvActual <= 0) r = curarActor(r, personajeId, n);
    }
  }
  for (const { personajeId, n } of plan.temporales) {
    const p = r.personajes.find((x) => x.id === personajeId);
    if (p) r = fijarPvTemporales(r, personajeId, Math.max(p.pvTemporales ?? 0, temporalesGanados(p, n)));
    else if (esActor(r, personajeId)) r = fijarPvTemporalesActor(r, personajeId, Math.max(actorDe(r, personajeId)?.pvTemporales ?? 0, n));
  }
  if (plan.sobrecanal) {
    const { listo, marca, dano } = plan.sobrecanal;
    r = quitarEfecto(r, plan.lanzadorId, listo);
    if (marca) r = aplicarEfecto(r, [plan.lanzadorId], marca);
    if (dano) r = recibirDano(r, plan.lanzadorId, dano);
  }
  return r;
}

// ── Repetir un área puesta ─────────────────────────────────────────

/**
 * Repite el área que un conjuro ha dejado en el mapa sobre quien está dentro ahora (al entrar o al empezar su turno ahí):
 * cada uno tira su salvación y la tarjeta lleva el botón del daño, que les llega según la suya. No gasta nada.
 */
export function prepararRepeticion(e: Estado, efecto: EfectoTemporal, ids: string[], generar: (caras: number) => number = azar, alAcabar = false): { tarjeta: TarjetaLanzamiento; dados: Tirada[]; suelo?: 'todos' | null } | null {
  const puesta = efecto.area;
  if (!puesta || (alAcabar && !puesta.fin)) return null;
  const lanzador = efecto.lanzadorId ? e.personajes.find((x) => x.id === efecto.lanzadorId) : undefined;
  const regla0 = reglaDeConjuro(efecto.nombre, efecto.lanzadorId ? edicionDeActor(e, efecto.lanzadorId) : edicionDe(e));
  // El que tira en su tabla cada turno: la salvación es la de la cara que salga
  const sorteo = puesta.tabla && regla0?.tabla
    ? tirarTabla(regla0, { quien: lanzador?.id ?? QUIEN_DM, nombre: lanzador ? primerNombre(lanzador.nombre) : 'DM', estilo: lanzador ? estiloDe(lanzador) : ESTILO_DM }, efecto.nombre, generar) : null;
  const regla = sorteo?.regla ?? regla0;
  const area = sorteo ? { ...puesta, salvacion: sorteo.regla.salva ? { car: sorteo.regla.salva.car, cd: puesta.tabla!.cd } : undefined } : alAcabar ? { ...puesta, salvacion: puesta.fin!.salvacion, dano: puesta.fin!.dano } : puesta;
  const dados: Tirada[] = sorteo ? [sorteo.tirada] : [];
  const objetivos: ResultadoObjetivo[] = [];
  const atrapados: NonNullable<DanoPendiente['atrapados']> = [];
  const s = area.salvacion;
  const dentro = s ? [] : dentroDeArea(e, efecto.lanzadorId ?? '', puesta, reglasMesaDe(e).plantillas);
  // Lo que deja al fallar (Enmarañar: Apresado). Con ello, cada uno la tira con su botón: es lo que lo aplica
  const falla = (id: string, objetivo: NonNullable<ReturnType<typeof actorDe>>): Consecuencia | undefined => {
    const d = s && !alAcabar && dejaAlFallar(regla, { nivel: area.nivel ?? 0, base: area.nivel ?? 0, objetivo });
    return d ? consecuenciaDe(d, {
      nombre: efecto.nombre, ...(efecto.iconoUrl ? { iconoUrl: efecto.iconoUrl } : {}), lanzadorId: efecto.lanzadorId ?? '', origen: efecto.origen ?? (lanzador ? primerNombre(lanzador.nombre) : ''),
      lanzamientoId: efecto.lanzamientoId ?? efecto.id, car: s.car, cd: s.cd, duracion: efecto.duracion, concentracion: !!efecto.concentracion,
    }, `ef-${efecto.lanzamientoId ?? efecto.id}-${id}`) : undefined;
  };
  for (const id of ids) {
    const a = actorDe(e, id);
    if (!a) continue;
    const nombre = a.tipo === 'personaje' ? primerNombre(a.nombre) : a.nombre;
    let supera = false;
    const siFalla = falla(id, a);
    if (s && (siFalla || salvacionesPedidas(e))) {
      // Cada uno tira la suya con su botón (salvacionesPendientes.ts); el daño espera a que estén todas
      objetivos.push({ personajeId: id, nombre, cambios: [], pendiente: { tipo: 'salvacion', car: s.car, cd: s.cd, ...(siFalla ? { falla: siFalla } : {}) } });
      atrapados.push({ personajeId: id, supera: false, pendiente: true });
      continue;
    }
    if (s) {
      const t = tirarSalvacion(e, id, s.car, s.cd, `Salvación de ${ABREV_CAR[s.car]} · ${efecto.nombre} (CD ${s.cd})`, generar, undefined, ventajaContraConjuros(e, id, s.car, efecto.lanzadorId) ?? ventajaContraCondicion(e, id, condicionesDe(siFalla)));
      if (!t) continue;
      dados.push(t.tirada);
      supera = t.supera;
      objetivos.push({ personajeId: id, nombre, cambios: [], salvacion: salvacionDeTirada(t.tirada, s.car, s.cd) });
    } else objetivos.push({ personajeId: id, nombre, cambios: [dentro.includes(id) ? 'Está dentro' : 'Ha pasado por dentro'] });
    atrapados.push({ personajeId: id, supera });
  }
  const alSuperar = area.dano?.alSuperar;
  return {
    dados, ...(sorteo ? { suelo: sorteo.regla.dificil === 'todos' ? 'todos' as const : null } : {}),
    tarjeta: {
      habilidadId: efecto.id, nombre: efecto.nombre, ...(efecto.iconoUrl ? { iconoUrl: efecto.iconoUrl } : {}), tipo: area.dano ? 'dano' : 'control',
      nivel: 0, nivelEspacio: 0, repeticion: true, tiradas: sorteo ? [{ tipo: 'otra', etiqueta: sorteo.cara.texto, tirada: sorteo.tirada }] : [], objetivos,
      ...(s ? { salvacion: { car: s.car, cd: s.cd, ...(alSuperar === 'mitad' ? { exito: 'mitad de daño' } : alSuperar === 'nada' ? { exito: 'no le afecta' } : {}) } } : {}),
      ...(area.dano && atrapados.length ? { danoPendiente: { partes: area.dano.partes, ...(alSuperar ? { alSuperar } : {}), ...(s ? { car: s.car } : {}), atrapados } } : {}),
      ...(efecto.lanzamientoId ? { lanzamientoId: efecto.lanzamientoId } : {}),
      ...(!ids.length ? { pendiente: 'No hay nadie dentro del área' } : {}),
    },
  };
}
