// Hoja derivada: las estadísticas del personaje con todo lo que le cambian sus objetos activos, su hambre
// y su carga. Cada número lleva el desglose de dónde sale para enseñarlo en la interfaz.

import { garroteDe } from './trucosArma';
import { carDeConjuro, carsDeClases, lanzaConInt, lanzaConSab } from './carDeClase';
import { copiaMunicion, municionCargada, valeMunicion } from './municion';
import { competentePorObjeto, conArmasDeObjeto, conPasivas, datosArmadura, esArmaduraDemonio, modsDeObjeto, pideSoloEsta, soloADistancia, usaCarisma, vaSinCompetencia } from './pasivasObjeto';
import { CANTO, SERPIENTE } from './piezasRasgo';
import { datosDeClase, golpesCaseros } from './rasgosCaseros';
import { efectoMaestria, maestriaDeArma } from './maestrias';
import { textoEnPies } from './distancias';
import { alcanceArma, type AlcanceArma } from './alcances';
import { CRITICO_MIN, type AjusteDados, type CritDano, type Modo } from './dados';
import type { EfectoAtaque, MunicionTirada } from './tipos';
import { ABREV_CAR, DES_MAX_POR_TIPO, HABILIDADES, NOMBRE_TIPO_ARMADURA, PROPIEDADES, RAZA_LENTA, RAZA_PEQUENA } from './catalogo';
import { efectosCondiciones, esquivaCon, reglaDe, type EfectosCondiciones } from './condiciones';
import { ID_DESARMADO, NOMBRE_DESARMADO, reglasDesarmado } from './desarmado';
import { armaDeMonje, mediaDado } from './armasMonje';
import { armasDeRasgos, dadoDeArma, idArmaRasgo, PREFIJO_NATURAL } from './mecanicasRasgo';
import { automatizacionDe, modsPasivas } from './fichaCriatura';
import { sinRasgosPropios } from './transformaciones';
import { ataquesDeForma, competenciaBestia, conCuerpoDeForma, esLuna, lanzaEnForma, lunaDesde, habilidadBestia, salvacionBestia, sentidosForma, velocidadesForma } from './formaSalvaje';
import { edicionPj, type Edicion } from './ediciones';
import { rasgosIniciativa, type RasgoIniciativa } from './iniciativaRasgos';
import { usa } from './herramientas';
import { ajustesPasivas, pasivaActiva } from './pasivas';
import { armaDeObjeto, competenciasEquipo, competenteConArma, competenteConArmadura, type CompetenciasEquipo } from './competenciasEquipo';
import {
  activosDe, aplicar, caracteristica, marcar, modsDe, modsEfectos, modsHabilidades, sumar, valor, type Fuente, type ModActivo, type Valor,
} from './efectos';
import { conAjusteD20, conVentaja } from './efectos';
import { conDragon } from './circulosDruida';
import { clasesDeRegla,
  conArmaduraPesada, FURIA,
  aDosManos as esADosManos, bonoCompetencia, cargaMaxDe, conSigno, equipadoEn, esLuzDeMano, estadoSaciedad, modificador, SACIEDAD_MAX, nivelTotal, pesoPersonajeKg, tramoCarga,
  type EstadoSaciedad, type TramoCarga,
} from './reglas';
import type {
  Caracteristica, Estado, Habilidad, HabilidadCriatura, Movimiento5e, Objeto, ObjetivoMod, Personaje, Tamano,
} from './tipos';
import { norm, sinAcentos } from './texto';
import { estilosDe, NOMBRE_ESTILO, rasgosTiroConArco } from './estilosCombate';
import { fuerzaIndomable, modsPasivasNivel } from './pasivasNivel';
import { tieneMejora } from './elegirRaza';
import { armaduraMedia, concentracionDeConjuracion, critPerforante, dosArmasCualesquiera, esCimitarraDoble, modsEnsangrentado, doteDe, modsPasivasDote, precisionElfica } from './pasivasDote';
import { brazosDeGigante, extrasDeRasgo, lanzamientoGigante, raicesDe, type ExtraGolpe, type Golpe } from './golpesDeRasgo';
import { alasPlegadas, esRaza, rasgoRacial, sinFrenoPesada } from './pasivasRaza';
import { auraTormenta } from './opcionesSubclase';
import { auras, CONDICION_COLOSOS, CONDICION_FURTIVO, matacolosos, critExtraArma, danoExtraCac, furtivoAstuto, furtivoDe, mitadCompetencia, suerteMediano, talentoFiable, minimoHabilidad, modsPasivasClase, velocidadClase } from './pasivasClase';

export type { Fuente, Valor };
export type Efecto = { texto: string; origen: string };

const CARS: Caracteristica[] = ['fue', 'des', 'con', 'int', 'sab', 'car'];
const FISICAS: Caracteristica[] = ['fue', 'des', 'con'];
const MOVS: Movimiento5e[] = ['caminar', 'volar', 'nadar', 'trepar', 'excavar'];
const RAZA_OSCURIDAD = /elf|enan|gnom|semiorc|tiefling|drow|duergar/i;

export interface AtaqueArma {
  /** El arma, o solo id y nombre en el ataque desarmado. */
  objeto: Pick<Objeto, 'id' | 'nombre'>;
  ranura: 'cuerpoACuerpo' | 'distancia';
  indice: number;
  /** La munición cargada que dispara. */
  municion?: MunicionTirada;
  car: Caracteristica;
  bono: Valor;
  /** «1d8», o un número si no tira dados («1» en el golpe desarmado básico). */
  dado: string;
  danoMod: Valor;
  /** «1d8+5», o el total si no tira dados. */
  dano: string;
  tipo?: string;
  extras: ExtraGolpe[];
  critico: number;
  /** Cómo es el daño de su crítico (sin él, doble de dados). */
  critDano?: CritDano;
  /** [2014] Dados del arma de más en un crítico (Crítico brutal, Ataques salvajes): se suman a los doblados. */
  critExtra?: { dado: string; origen: string }[];
  /** Lo que se hace con sus dados de daño al tirarlos (estilo Armas a dos manos: repetir los 1 y 2, o contarlos como 3). */
  ajusteDados?: AjusteDados;
  /** Elven Accuracy: con ventaja tira tres d20 y cuenta el mejor. De dónde sale. */
  tresD20?: string;
  /** Ventaja o desventaja que el arma lleva siempre (se combina con la de la hoja). */
  modoBase?: Modo;
  /** Efectos que acompañan a sus ataques (efectosAtaque.ts). */
  efectos?: EfectoAtaque[];
  /** Hasta dónde llega: «5 pies», «10 pies» con la propiedad alcance o «80/320 pies» a distancia. */
  alcance?: string;
  /** Lo mismo con número (alcances.ts, A2.7), para el tablero: cuerpo a cuerpo, y normal y largo si se lanza o dispara. */
  alcancePies?: AlcanceArma;
  notas: string[];
  /** false si es la mano secundaria sin dos armas ligeras, o si no se puede atacar con ella (`bloqueo`). */
  valido: boolean;
  /** Por qué no se puede atacar con ella ahora (sale apagada en la barra y lo dice): una luz en la otra mano y el arma, a dos manos. */
  bloqueo?: string;
}

export interface Hoja {
  p: Personaje;
  nivel: number;
  tamano: Tamano;
  activos: Objeto[];
  /** La munición que tiene cargada (municion.ts). */
  municion: Objeto[];
  /** Los escudos que lleva en la mano, también los mágicos sin sintonizar (que solo pierden su magia). */
  escudos: Objeto[];
  /** CA de más solo contra ataques a distancia (Arrow-Catching Shield): no va en `ca`. */
  caDistancia?: { valor: number; origen: string };
  mods: ModActivo[];
  car: Record<Caracteristica, Valor>;
  mod: Record<Caracteristica, number>;
  competencia: Valor;
  ca: Valor;
  /** Armadura que da la CA base, si la hay. */
  armadura?: Objeto;
  iniciativa: Valor;
  /**
   * Los rasgos, dotes y objetos que tocan la iniciativa (iniciativaRasgos.ts). Las sumas y ventajas ya van en
   * `iniciativa`; lo que pide elegir o solo se recuerda, para la ventana de tirar.
   */
  iniciativaRasgos: RasgoIniciativa[];
  velocidad: Record<Movimiento5e, Valor>;
  pvMax: Valor;
  pvActual: number;
  salvaciones: Record<Caracteristica, Valor & { competente: boolean }>;
  habilidades: Record<Habilidad, Valor & { competente: boolean; pericia: boolean; car: Caracteristica }>;
  /** Pruebas de característica sin habilidad (FUE para empujar una puerta), con lo que suma o quita a todas. */
  pruebas: Record<Caracteristica, Valor>;
  pasivas: Record<'percepcion' | 'investigacion' | 'perspicacia', Valor>;
  conjuros: { car: Caracteristica; cd: Valor; ataque: Valor } | null;
  /** Lo mismo con cada característica con la que lanza algo: la de cada clase y la de los conjuros de su raza y sus dotes. */
  conjurosPorCar?: Partial<Record<Caracteristica, { cd: Valor; ataque: Valor }>>;
  cargaMax: number;
  carga: number;
  tramo: TramoCarga;
  sentidos: { nombre: string; pies: number; origen: string }[];
  resistencias: Efecto[];
  inmunidades: Efecto[];
  vulnerabilidades: Efecto[];
  inmuneCondiciones: Efecto[];
  ventajas: Efecto[];
  desventajas: Efecto[];
  notas: Efecto[];
  ataques: AtaqueArma[];
  /** Siempre disponible, lleve lo que lleve; no va en `ataques`, que son las armas equipadas. */
  desarmado: AtaqueArma;
  /** Las armas que dan sus rasgos (garras de la Bestia, Cuchilla psíquica): mecanicasRasgo.ts. */
  naturales: AtaqueArma[];
  saciedad: EstadoSaciedad;
  /** Reglas con las que se ha calculado (las de la party). */
  edicion: Edicion;
  /** Lo que le hacen sus condiciones y su agotamiento. */
  condiciones: EfectosCondiciones;
  /** Con qué armas, armaduras y herramientas es competente (competenciasEquipo.ts). */
  compEquipo: CompetenciasEquipo;
  /**
   * [5e] La armadura (o, en 2014, el escudo) que lleva sin competencia: desventaja en pruebas, salvaciones y ataques de
   * FUE y DES, y no puede lanzar conjuros. null si no hay.
   */
  armaduraSinComp: string | null;
  /** [5e] Long-Limbed: los pies de más que alcanzan sus golpes cuerpo a cuerpo, solo en su turno. */
  brazos: number;
  /** Pies de más solo con golpes desarmados (Elemental Attunement de 2024, Fangs of the Fire Snake). */
  punos: number;
  /** Battering Roots, si es su turno: +10 pies con un arma pesada o versátil. */
  raices?: string;
  avisos: string[];
}

const textos = (mods: ModActivo[], objetivo: ObjetivoMod): Efecto[] =>
  mods.filter((m) => m.objetivo === objetivo && m.texto?.trim()).map((m) => ({ texto: m.texto!.trim(), origen: m.origen }));

/** Sin duplicados por texto (sin mayúsculas ni tildes). */
function unicos(xs: Efecto[]): Efecto[] {
  const norm = sinAcentos;
  const vistos = new Set<string>();
  return xs.filter((x) => (vistos.has(norm(x.texto)) ? false : (vistos.add(norm(x.texto)), true)));
}

/** Los bonos mágicos de un objeto que requiere sintonización solo funcionan sintonizado. */
const magiaActiva = (o: Objeto) => !o.requiereSintonizacion || !!o.sintonizado;

/**
 * La hoja se pide muchas veces con el mismo estado (cada retrato, cada ficha, cada tarjeta del registro). El estado
 * no se modifica nunca, solo se sustituye: con el mismo estado y el mismo personaje, el resultado es el mismo.
 */
const hojas = new WeakMap<Estado, WeakMap<Personaje, Hoja>>();

export function hoja(e: Estado, p: Personaje): Hoja {
  let delEstado = hojas.get(e);
  if (!delEstado) hojas.set(e, delEstado = new WeakMap());
  let h = delEstado.get(p);
  if (!h) delEstado.set(p, h = calcularHoja(e, p));
  return h;
}

const sinForma = ({ forma: _f, ...p }: Personaje): Personaje => p;

function calcularHoja(e: Estado, p0: Personaje): Hoja {
  // En forma salvaje (formaSalvaje.ts), con el cuerpo de la bestia: su FUE, DES y CON, su velocidad y su tamaño
  const p = conCuerpoDeForma(p0);
  const forma = p0.forma;
  const bestia = forma?.ficha.nombre ?? '';
  const nivel = nivelTotal(p0);
  // Polimorfado: su equipo se funde con la nueva forma y no le da nada (transformaciones.ts)
  const ajeno = sinRasgosPropios(p0);
  const activos = ajeno ? [] : activosDe(e, p.id);
  // [5e] La Furia no da nada con armadura pesada (2014: sin sus beneficios; en 2024 ni siquiera se mantiene)
  const furiaSinEfecto = conArmaduraPesada(e, p.id) && (p.efectos ?? []).some((ef) => ef.nombre === FURIA);
  const conEfectos = furiaSinEfecto ? { ...p, efectos: (p.efectos ?? []).filter((ef) => ef.nombre !== FURIA) } : p;
  const edicion = edicionPj(e, p0);
  // Los pasivos de clase (Crítico mejorado, Alma de diamante…) y las auras de paladín cercanas (pasivasClase.ts)
  // En forma salvaje, también las pasivas de la bestia que la ficha sabe aplicar (Olfato agudo, Tácticas de manada…)
  const deObjetos = [...modsDe(activos), ...modsEfectos(conEfectos)];
  const mods = [...deObjetos, ...modsHabilidades(p, deObjetos), ...modsPasivasClase(p, edicion), ...modsPasivasNivel(e, p, edicion), ...modsPasivasDote(e, p, edicion), ...auras(e, p), ...auraTormenta(e, p), ...(forma ? modsPasivas({ ...forma.ficha, id: '', creada: 0, actualizada: 0, botin: [] }) : [])];
  // Las salvaciones salen solo de la primera clase (regla de multiclase); la defensa sin armadura y la característica
  // de conjuros, de cualquiera de ellas
  const clase = datosDeClase(p, p.clases[0]);
  const todasClases = p.clases.map((c) => datosDeClase(p, c)).filter((c) => c != null);
  const tamano: Tamano = p.tamano ?? (RAZA_PEQUENA.test(p.raza) ? 'pequeño' : 'mediano');
  // Sin la regla del hambre en la campaña, nadie pasa hambre
  const sac = estadoSaciedad(usa(e, 'hambre') ? p.saciedad : SACIEDAD_MAX);
  const avisos: string[] = [];
  // Condiciones y agotamiento con las reglas de la edición de la party; las inmunidades de objetos las anulan
  const cond = efectosCondiciones(p, edicion, textos(mods, 'inmuneCondicion').map((x) => x.texto));
  if (cond.muerto) avisos.push(`Agotamiento ${cond.agotamiento}: muere`);
  if (furiaSinEfecto) avisos.push('Furia sin efecto: armadura pesada');
  /** Las desventajas y ventajas de una lista de causas, y el −2 por nivel de agotamiento de 2024. */
  const marcarTodas = (v: Valor, tipo: 'vent' | 'desv', causas: string[]) => causas.reduce((r, c) => marcar(r, tipo, c), v);
  const penD20 = (v: Valor) => (cond.penD20 ? sumar(v, `Agotamiento ${cond.agotamiento}`, -cond.penD20) : v);

  // Características y competencia
  const car = Object.fromEntries(CARS.map((k) => [k, caracteristica(p, mods, k)])) as Record<Caracteristica, Valor>;
  const mod = Object.fromEntries(CARS.map((k) => [k, modificador(car[k].total)])) as Record<Caracteristica, number>;
  const competencia = aplicar(ajeno && forma ? valor(competenciaBestia(forma.ficha), bestia) : valor(bonoCompetencia(nivel), `Nivel ${nivel}`), mods, ['competencia']);
  const prof = competencia.total;

  // Carga (regla variante, herramienta «carga», que necesita «peso»): Cargado −10 pies; Sobrecargado −20 pies y desventaja en lo físico.
  // Apagada, el peso no tiene tramos (el máximo de FUE × 15 lb sigue valiendo: reglas.ts, `validarMovimiento`)
  const cargaMax = cargaMaxDe(e, p);
  const carga = pesoPersonajeKg(e, p);
  const tramo = tramoCarga(carga, usa(e, 'carga') ? cargaMax : Infinity);
  const sobrecargado = tramo.id === 'sobrecargado';

  // CA
  // [5e] En forma salvaje no lleva puesto lo suyo: la CA es la de la bestia
  const armadura = forma ? undefined : equipadoEn(e, p.id, 'armadura', 0);
  const datosArm = armadura?.armadura && armadura.armadura.tipo !== 'ropa' ? datosArmadura(armadura) : undefined;
  // [GGR] Simic Hybrid, Carapace: «You gain a +1 bonus to AC when you're not wearing heavy armor»
  if (datosArm?.tipo !== 'pesada' && tieneMejora(p, 'Carapace')) mods.push({ objetivo: 'ca', valor: 1, origen: 'Carapace', objetoId: 'habilidad:carapace' });
  // [5e] El escudo en la mano cuenta como escudo aunque sea mágico y no esté sintonizado: sin sintonía solo pierde la magia
  // (como la armadura). Así lo ven también las Bracers of Defense, la Defensa sin armadura y las Artes marciales
  const escudos = forma || ajeno ? [] : e.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === p.id && !!o.equipadoEn
    && (o.tipo === 'escudo' || (!!o.bonoCa && o.equipadoEn.ranura === 'cuerpoACuerpo')));
  // [5e] Armadura sin competencia (2014 y 2024: desventaja en lo de FUE y DES y sin conjuros). El escudo sin competencia:
  // en 2014 es una armadura más; en 2024 solo pierde su bonificador a la CA
  const compEquipo = conArmasDeObjeto(competenciasEquipo(p, edicion), activos);
  const escudoAjeno = escudos.find((o) => o.tipo === 'escudo' && !competenteConArmadura(compEquipo, 'escudo'));
  const armaduraSinComp = (datosArm && !vaSinCompetencia(armadura) && !competenteConArmadura(compEquipo, datosArm.tipo) ? armadura!.nombre : null)
    ?? (escudoAjeno && edicion === '2014' ? escudoAjeno.nombre : null);
  const causaArm = armaduraSinComp ? `${armaduraSinComp} sin competencia` : null;
  if (causaArm) avisos.push(`${causaArm}: desventaja en FUE y DES y no puede lanzar conjuros`);
  if (escudoAjeno && edicion === '2024') avisos.push(`${escudoAjeno.nombre} sin entrenamiento: no suma a la CA`);
  // Medium Armor Master: +3 de DES y, en 2014, sin desventaja en Sigilo (pasivasDote.ts)
  const experto = datosArm?.tipo === 'media' ? armaduraMedia(p, edicion) : null;
  let ca: Valor;
  if (armadura && datosArm) {
    const topeArm = datosArm.desMax !== undefined ? datosArm.desMax : DES_MAX_POR_TIPO[datosArm.tipo];
    const tope = topeArm != null && experto ? Math.max(topeArm, experto.tope) : topeArm;
    // [5e] La pesada no suma ni resta DES; la media suma hasta el tope (y resta si es negativa)
    const des = tope == null ? mod.des : tope === 0 ? 0 : Math.min(mod.des, tope);
    ca = valor(datosArm.caBase, `${armadura.nombre} (${NOMBRE_TIPO_ARMADURA[datosArm.tipo].toLowerCase()})`);
    ca = sumar(ca, tope == null ? 'DES' : `DES (máx. ${conSigno(tope)})`, des);
  } else {
    // [5e] La defensa sin armadura del monje no admite escudo. En multiclase (bárbaro y monje) solo cuenta la de la primera
    // clase: «If you already have the Unarmored Defense feature, you can't gain it again from another class» (PHB, Multiclassing)
    const primera = p.caSinArmadura !== undefined ? p.caSinArmadura : todasClases.find((c) => c.sinArmadura)?.sinArmadura ?? null;
    const extra = primera && !(primera === 'sab' && escudos.length > 0) ? primera : null;
    if (forma) {
      ca = valor(forma.ficha.ca ?? 10 + mod.des, forma.ficha.caNota ? `${bestia} (${forma.ficha.caNota})` : bestia);
      // [2024] Círculo de la Luna: «your AC equals 13 plus your Wisdom modifier if that total is higher»
      if (!forma.conjuro && forma.edicion === '2024' && esLuna(p) && 13 + mod.sab > ca.total) ca = sumar(valor(13, 'Círculo de la Luna'), 'SAB', mod.sab);
    } else {
      ca = sumar(valor(10, 'Sin armadura'), 'DES', mod.des);
      if (extra) ca = sumar(ca, `Defensa sin armadura (${ABREV_CAR[extra]})`, mod[extra]);
    }
    // [5e] Otra forma de calcular la CA (Mage Armour): cuenta si sale mejor; las fórmulas de CA no se suman entre sí
    for (const m of mods.filter((x) => x.objetivo === 'caBase' && x.valor != null && !(x.sinEscudo && escudos.length))) {
      const otra = [...(m.sumaCar ? [m.sumaCar] : []), ...(m.sumaCars ?? [])].reduce((v, c) => sumar(v, ABREV_CAR[c], mod[c]), valor(m.valor!, m.origen));
      const conTope = m.hasta != null && otra.total > m.hasta ? sumar(otra, 'Máximo', m.hasta - otra.total) : otra;
      if (conTope.total > ca.total) ca = conTope;
    }
  }
  if (armadura && magiaActiva(armadura)) ca = sumar(ca, `${armadura.nombre} (mágica)`, armadura.bonoMagico ?? 0);
  if (armadura && datosArm && armadura.corrosion?.ca) ca = sumar(ca, `${armadura.nombre} (corroída)`, -armadura.corrosion.ca);
  for (const o of forma ? [] : activos) {
    if (escudos.includes(o)) continue;
    if (o.bonoCa) ca = sumar(ca, o.nombre, o.bonoCa);
    if (o.tipo === 'armadura' && o.bonoMagico && o !== armadura && magiaActiva(o)) ca = sumar(ca, `${o.nombre} (mágico)`, o.bonoMagico);
  }
  // [5e] Arrow-Catching Shield: «+2 bonus to AC against ranged attacks», no a la CA de siempre (apuntar.ts, `caADistancia`)
  let caDistancia: Hoja['caDistancia'];
  for (const o of escudos) {
    if (o === escudoAjeno && edicion === '2024') continue;
    if (o.bonoCa) ca = sumar(ca, o.nombre, o.bonoCa);
    if (o.corrosion?.ca) ca = sumar(ca, `${o.nombre} (corroído)`, -o.corrosion.ca);
    if (!magiaActiva(o) || !o.bonoMagico) continue;
    if (soloADistancia(o)) caDistancia = { valor: (caDistancia?.valor ?? 0) + o.bonoMagico, origen: o.nombre };
    else ca = sumar(ca, `${o.nombre} (mágico)`, o.bonoMagico);
  }
  ca = sumar(ca, 'Rasgos', p.caExtra ?? 0);
  // Estilo de combate Defensa: +1 con armadura puesta (estilosCombate.ts)
  if (datosArm && estilosDe(p).has('defensa')) ca = sumar(ca, NOMBRE_ESTILO.defensa, 1);
  if (forma && nivel && !lanzaEnForma(p0)) avisos.push(`${forma.conjuro ? forma.conjuro.nombre : 'En forma salvaje'} (${bestia}): no puede lanzar conjuros`);
  ca = aplicar(ca, mods.filter((m) => !(m.sinArmadura && datosArm) && !(m.sinEscudo && escudos.length)), ['ca']);
  // [2014] El enano: «Your speed is not reduced by wearing heavy armor» (pasivasRaza.ts)
  const fueBaja = !!datosArm?.fueMin && car.fue.total < datosArm.fueMin && !(datosArm.tipo === 'pesada' && sinFrenoPesada(p));
  if (fueBaja) avisos.push(`${armadura!.nombre} pide FUE ${datosArm.fueMin}: −10 pies de velocidad`);

  // Suerte del mediano: repite los 1 del d20 (pruebas, salvaciones y ataques)
  const suerte = suerteMediano(p);
  // Trance of Order: el d20 no baja de 10 en ninguna tirada; Indomitable Might: en las de Fuerza, ni el total de su Fuerza
  const minimo = mods.find((x) => x.objetivo === 'minimoD20' && x.valor && !x.aplicaA);
  // Glibness, solo en las de Carisma: «when you make a Charisma check, you can replace the number you roll with a 15»
  const minimoDe = (k: Caracteristica) => mods.find((x) => x.objetivo === 'minimoD20' && x.valor && x.aplicaA?.includes(`prueba:${k}`));
  const conMinimoDe = (v: Valor, k: Caracteristica): Valor => {
    const m = minimoDe(k);
    return m && m.valor! > (v.ajusteD20?.minimo ?? 0) ? conAjusteD20(v, { minimo: m.valor!, origen: m.origen }) : v;
  };
  const conMinimo = (v: Valor): Valor => (minimo ? conAjusteD20(v, { minimo: Math.max(minimo.valor!, v.ajusteD20?.minimo ?? 0), origen: minimo.origen }) : v);
  const indomable = fuerzaIndomable(p, edicion);
  const conFuerza = (v: Valor): Valor => (indomable ? conAjusteD20(v, { minimo: Math.min(20, Math.max(1, car.fue.total - v.total)), origen: indomable.origen }) : v);
  // Pruebas: desventajas comunes
  const desvPrueba = (k: Caracteristica, v: Valor) => {
    let r = v;
    if (sac.desvPruebas) r = marcar(r, 'desv', 'Hambre');
    if (sobrecargado && FISICAS.includes(k)) r = marcar(r, 'desv', 'Sobrecargado');
    if (causaArm && (k === 'fue' || k === 'des')) r = marcar(r, 'desv', causaArm);
    if (suerte) r = conAjusteD20(r, suerte);
    return penD20(marcarTodas(r, 'desv', cond.desvPruebas));
  };

  let iniciativa = desvPrueba('des', aplicar(valor(mod.des, 'DES'), mods, ['iniciativa', 'pruebas:todas', 'prueba:des']));
  iniciativa = marcarTodas(marcarTodas(iniciativa, 'desv', cond.desvIniciativa), 'vent', cond.ventIniciativa);
  // Los rasgos de iniciativa con la regla de la edición del personaje; los «puedes sumar» que restarían, no se suman
  const nivelGuerrero = clasesDeRegla(p).filter((c) => /guerrer|fighter/i.test(c.clase)).reduce((t, c) => t + c.nivel, 0);
  const iniciativaRasgos = rasgosIniciativa(p, { edicion, mod, prof, activos, ...(nivelGuerrero ? { nivelGuerrero } : {}) });
  for (const r of iniciativaRasgos) {
    if (r.efecto === 'suma' && r.valor && !(r.opcional && r.valor < 0)) iniciativa = sumar(iniciativa, r.origen, r.valor);
    if (r.efecto === 'ventaja') iniciativa = marcar(iniciativa, 'vent', r.origen);
  }

  // Velocidad
  // [5e] Enanos, medianos y gnomos: 25 pies en 2014 y 30 en 2024 (si la ficha no trae la suya)
  const base = p.velocidad ?? (RAZA_LENTA.test(p.raza) && edicion === '2014' ? 25 : 30);
  const velForma = forma ? velocidadesForma(forma.ficha.velocidad) : null;
  let caminar = base;
  const alas = alasPlegadas(p, datosArm?.tipo);
  const deRaza = new Set((p.habilidades ?? []).filter(esRaza).map((x) => `habilidad:${x.id}`));
  if (alas) avisos.push(`Con ${armadura!.nombre} no puede volar (${alas})`);
  const velocidad = Object.fromEntries(MOVS.map((m) => {
    // Las alas de la raza, plegadas bajo una armadura que no las deja (pasivasRaza.ts): lo demás que le haga volar sigue
    const plegadas = m === 'volar' && !forma && alas ? mods.filter((x) => !(x.objetivo === 'vel:volar' && deRaza.has(x.objetoId))) : mods;
    let v = aplicar(velForma ? valor(velForma[m] ?? 0, bestia) : m === 'caminar' ? valor(base, p.raza) : valor(0, ''), plegadas, [`vel:${m}`]);
    // Lo que un conjuro le quita (o da) a todas (Rayo de escarcha: −10)
    if (v.total > 0) v = aplicar(v, mods, ['velocidad']);
    // Movimiento rápido, Movimiento sin armadura y Deambular, según lo que lleve puesto
    if (m === 'caminar') for (const x of velocidadClase(p, { armadura: datosArm?.tipo, escudo: escudos.some((o) => o.tipo === 'escudo') }, edicion)) v = sumar(v, x.origen, x.valor);
    if (v.total > 0) {
      if (m === 'caminar' && fueBaja) v = sumar(v, `FUE baja para ${armadura!.nombre}`, -10);
      if (tramo.id === 'cargado') v = sumar(v, 'Cargado', -10);
      if (sobrecargado) v = sumar(v, 'Sobrecargado', -20);
      // [5e] A la mitad, redondeando hacia abajo (round down): 25 → 12
      const mitad = (n: number) => Math.ceil(Math.max(0, n) / 2);
      if (sac.velMitad) v = sumar(v, 'Hambre (mitad)', -mitad(v.total));
      const aMitad = mods.find((x) => x.objetivo === 'velocidadMitad');
      if (aMitad && v.total > 0) v = sumar(v, `${aMitad.origen} (mitad)`, -mitad(v.total));
      for (const c of cond.velocidadMitad) v = sumar(v, `${c} (mitad)`, -mitad(v.total));
      if (cond.penVelocidad) v = sumar(v, `Agotamiento ${cond.agotamiento}`, -cond.penVelocidad);
      // [5e] Acelerar dobla la velocidad que tenga (un enano con 25 pasa a 50); dos efectos no la cuadruplican
      const doble = mods.find((x) => x.objetivo === 'velocidadDoble');
      if (doble && v.total > 0) v = sumar(v, `${doble.origen} (×2)`, v.total);
      const tope = mods.filter((x) => x.objetivo === 'velocidadMax' && (x.valor ?? 0) < v.total).sort((a, b) => (a.valor ?? 0) - (b.valor ?? 0))[0];
      if (tope) v = sumar(v, `${tope.origen} (${tope.valor} como mucho)`, (tope.valor ?? 0) - v.total);
      const aCero = mods.find((x) => x.objetivo === 'velocidadCero');
      if (aCero && v.total > 0) v = sumar(v, `${aCero.origen} (velocidad 0)`, -v.total);
      if (cond.velocidadCero.length && v.total > 0) v = sumar(v, `${cond.velocidadCero.join(', ')} (velocidad 0)`, -v.total);
      v = { ...v, total: Math.max(0, v.total) };
    }
    if (m === 'caminar') caminar = v.total;
    // «A flying speed equal to your walking speed», «twice your walking speed»: la de caminar ya con todo lo suyo
    const igual = m === 'caminar' ? undefined : plegadas.find((x) => x.objetivo === `vel:${m}` && /^caminar(?: ×2)?$/.test(x.texto ?? ''));
    const comoCaminar = igual?.texto === 'caminar' ? caminar : 2 * caminar;
    if (igual && comoCaminar > v.total) v = sumar(v, igual.origen, comoCaminar - v.total);
    return [m, v];
  })) as Record<Movimiento5e, Valor>;

  // PV máximos: la CON de los objetos cuenta por nivel
  let pvMax = valor(p.pvMax, 'Base');
  const dCon = mod.con - modificador(p.con);
  pvMax = sumar(pvMax, `CON ${conSigno(dCon)} × nivel ${nivel}`, dCon * nivel);
  pvMax = aplicar(pvMax, mods, ['pvMax']);
  for (const m of mods.filter((x) => x.objetivo === 'pvNivel' && !x.fijar)) pvMax = sumar(pvMax, `${m.origen} (× nivel${m.nivelClase ? ' de clase' : ''})`, (m.valor ?? 0) * (m.nivelClase ?? nivel));
  if (sac.pvMitad) pvMax = sumar(pvMax, 'Hambre (mitad)', -Math.ceil(pvMax.total / 2));
  if (cond.pvMitad) pvMax = sumar(pvMax, `Agotamiento ${cond.agotamiento} (mitad)`, -Math.ceil(pvMax.total / 2));
  // [2014] En forma salvaje usa los PV de la bestia
  if (forma?.edicion === '2014' && forma.pvMax) pvMax = valor(forma.pvMax, bestia);
  // [2024] Polimorfado conserva sus PV: los máximos de siempre, con los rasgos y objetos que se los dan
  else if (ajeno) pvMax = valor(calcularHoja(e, sinForma(p0)).pvMax.total, 'Tus PV');
  pvMax = { ...pvMax, total: Math.max(1, pvMax.total) };
  // Lo que dan las dotes estando ensangrentado: aquí ya se sabe cuántos PV son la mitad
  mods.push(...modsEnsangrentado(e, p, edicion, pvMax.total));

  // Salvaciones
  const compSalv = new Set<string>([...(clase?.salvaciones ?? []), ...(p.competencias?.salvaciones ?? []), ...mods.filter((m) => m.objetivo === 'compSalv').map((m) => m.texto ?? '')]);
  const salvaciones = Object.fromEntries(CARS.map((k) => {
    let v = valor(mod[k], ABREV_CAR[k]);
    const competente = compSalv.has(k);
    if (competente) v = sumar(v, 'Competencia', prof);
    // [5e] En forma salvaje, si la bestia tiene más en esa salvación, se usa la suya
    const deBestia = forma ? salvacionBestia(forma.ficha, k) : null;
    if (deBestia != null && deBestia > v.total) v = sumar(v, bestia, deBestia - v.total);
    // [2024] Círculo de la Luna 6 (Improved Circle Forms): «add your Wisdom modifier to your Constitution saving throws»
    if (k === 'con' && lunaDesde(p0, '2024', 6)) v = sumar(v, 'Formas del círculo mejoradas (SAB)', mod.sab);
    v = aplicar(v, mods, ['salv:todas', `salv:${k}`]);
    if (sac.desvAtaquesSalv) v = marcar(v, 'desv', 'Hambre');
    if (sobrecargado && FISICAS.includes(k)) v = marcar(v, 'desv', 'Sobrecargado');
    if (causaArm && (k === 'fue' || k === 'des')) v = marcar(v, 'desv', causaArm);
    if (k === 'des' && p.economia?.esquivando && p.pvActual > 0 && e.encuentro?.activo && e.encuentro.orden.some((x) => x.id === p.id) && esquivaCon(cond, edicion)) v = marcar(v, 'vent', 'Esquivar');
    v = marcarTodas(v, 'desv', [...cond.desvSalv, ...(k === 'des' ? cond.desvSalvDes : [])]);
    v = penD20(v);
    if (suerte) v = conAjusteD20(v, suerte);
    if (k === 'fue' && indomable?.salvaciones) v = conFuerza(v);
    return [k, { ...conMinimo(v), competente }];
  })) as Hoja['salvaciones'];

  // Habilidades
  const compHab = new Set<string>([...(p.competencias?.habilidades ?? []), ...mods.filter((m) => m.objetivo === 'compHab').map((m) => m.texto ?? '')]);
  const pericia = new Set<string>([...(p.competencias?.pericia ?? []), ...mods.filter((m) => m.objetivo === 'pericia').map((m) => m.texto ?? '')]);
  const fiable = talentoFiable(p);
  const dragon = conDragon(p);
  const habilidades = Object.fromEntries(HABILIDADES.map(([k, , c]) => {
    let v = valor(mod[c], ABREV_CAR[c]);
    const esPericia = pericia.has(k);
    const competente = esPericia || compHab.has(k);
    if (competente) v = sumar(v, esPericia ? 'Pericia' : 'Competencia', esPericia ? prof * 2 : prof);
    // Aprendiz de mucho y Atleta excepcional: media competencia en lo que no domina
    const media = competente ? null : mitadCompetencia(p, edicion, prof, { car: c, habilidad: true });
    if (media) v = sumar(v, media.origen, media.valor);
    // [5e] En forma salvaje, si la bestia tiene más en esa habilidad, se usa la suya
    const deBestia = forma ? habilidadBestia(forma.ficha, k, c) : null;
    if (deBestia != null && deBestia > v.total) v = sumar(v, bestia, deBestia - v.total);
    v = desvPrueba(c, aplicar(v, mods, ['pruebas:todas', `prueba:${c}`, `hab:${k}`]));
    if (k === 'sigilo' && datosArm?.sigiloDesventaja && !experto?.sigilo) v = marcar(v, 'desv', armadura!.nombre);
    // Talento fiable: con competencia, el d20 no baja de 10
    if (competente && fiable) v = conAjusteD20(v, { minimo: fiable.valor, origen: fiable.origen });
    else if (dragon && (c === 'int' || c === 'sab')) v = conAjusteD20(v, DRAGON);
    const deRasgo = minimoHabilidad(p, k);
    if (deRasgo && deRasgo.valor > (v.ajusteD20?.minimo ?? 0)) v = conAjusteD20(v, { minimo: deRasgo.valor, origen: deRasgo.origen });
    if (c === 'fue') v = conFuerza(v);
    return [k, { ...conMinimoDe(conMinimo(v), c), competente, pericia: esPericia, car: c }];
  })) as Hoja['habilidades'];

  const pruebas = Object.fromEntries(CARS.map((k) => {
    const media = mitadCompetencia(p, edicion, prof, { car: k, habilidad: false });
    const v = valor(mod[k], ABREV_CAR[k]);
    const r = desvPrueba(k, aplicar(media ? sumar(v, media.origen, media.valor) : v, mods, ['pruebas:todas', `prueba:${k}`]));
    return [k, conMinimoDe(conMinimo(dragon && (k === 'int' || k === 'sab') ? conAjusteD20(r, DRAGON) : k === 'fue' ? conFuerza(r) : r), k)];
  })) as Hoja['pruebas'];

  // [5e] Pasiva = 10 + la habilidad; ventaja +5 y desventaja −5
  const pasiva = (k: 'percepcion' | 'investigacion' | 'perspicacia') => {
    const h = habilidades[k];
    let v: Valor = { base: 10, total: 10 + h.total, fuentes: [{ origen: 'Base', valor: 10 }, ...h.fuentes] };
    if (h.vent?.length && !h.desv?.length) v = sumar(v, `Ventaja (${h.vent.join(', ')})`, 5);
    if (h.desv?.length && !h.vent?.length) v = sumar(v, `Desventaja (${h.desv.join(', ')})`, -5);
    return aplicar(v, mods, [`pasiva:${k}`]);
  };
  const pasivas = { percepcion: pasiva('percepcion'), investigacion: pasiva('investigacion'), perspicacia: pasiva('perspicacia') };

  // Conjuros
  // [5e] Caballero sobrenatural y Embaucador arcano: «Intelligence is your spellcasting ability for your wizard spells»
  // (2014 y 2024). Su clase (Guerrero, Pícaro) no lanza: la característica la da la subclase.
  // La primera clase lanzadora (Guerrero 2 / Mago 3 lanza con INT). Cada conjuro puede llevar la suya (DatosConjuro.caracteristica)
  const carConj = p.caracteristicaConjuros !== undefined
    ? p.caracteristicaConjuros
    : todasClases.find((c) => c.conjuros)?.conjuros ?? (p.clases.some(lanzaConInt) ? 'int' : p.clases.some(lanzaConSab) ? 'sab' : null);
  const lanzaCon = (car: Caracteristica) => {
    const cd = aplicar(sumar(sumar(valor(8, 'Base'), 'Competencia', prof), ABREV_CAR[car], mod[car]), mods, ['cdConjuros']);
    let ataque = aplicar(sumar(valor(prof, 'Competencia'), ABREV_CAR[car], mod[car]), mods, ['ataque', 'ataque:conjuro']);
    if (sac.desvAtaquesSalv) ataque = marcar(ataque, 'desv', 'Hambre');
    // [5e] La carga variante solo afecta a las tiradas de FUE, DES o CON
    if (sobrecargado && FISICAS.includes(car)) ataque = marcar(ataque, 'desv', 'Sobrecargado');
    ataque = penD20(marcarTodas(marcarTodas(ataque, 'desv', cond.desvAtaques), 'vent', cond.ventAtaques));
    return { cd, ataque: conMinimo(ataque) };
  };
  const conjuros: Hoja['conjuros'] = carConj ? { car: carConj, ...lanzaCon(carConj) } : null;
  // Con varias clases que lanzan, y con los conjuros de raza y de dote, cada uno va con la suya
  const otrasCar = new Set([...carsDeClases(p).map((x) => x.car), ...(p.habilidades ?? []).flatMap((h) => (h.conjuro ? carDeConjuro(p, h) ?? [] : []))]);
  const conjurosPorCar = Object.fromEntries([...otrasCar].map((car) => [car, car === conjuros?.car ? { cd: conjuros.cd, ataque: conjuros.ataque } : lanzaCon(car)]));

  // Sentidos
  const sentForma = forma ? sentidosForma(forma.ficha) : {};
  const sentido = (k: 'oscuridad' | 'ciega' | 'temblor' | 'verdadera', nombre: string, base = 0) => {
    const v = aplicar((sentForma[k] ?? 0) > base ? valor(sentForma[k]!, bestia) : valor(base, p.raza), mods, [`sentido:${k}`]);
    const origen = v.fuentes.filter((f) => f.valor).map((f) => f.origen).join(', ');
    return v.total > 0 ? [{ nombre, pies: v.total, origen }] : [];
  };
  const sentidos = [
    // Una raza del compendio trae su propia visión: no se deduce además del nombre
    ...sentido('oscuridad', 'Visión en la oscuridad', RAZA_OSCURIDAD.test(p.raza) && !p.habilidades?.some((x) => x.compendioId?.startsWith('raza:')) ? 60 : 0),
    ...sentido('ciega', 'Vista ciega'), ...sentido('temblor', 'Sentido de la vibración'), ...sentido('verdadera', 'Visión verdadera'),
  ];

  // Efectos de texto
  const resistencias = unicos([
    ...p.resistencias.map((r) => ({ texto: r.split('·')[0].trim(), origen: 'Personaje' })), ...textos(mods, 'resistencia'),
    ...cond.resistenciaTodo.map((c) => ({ texto: 'todo el daño', origen: c })),
  ]);
  // Lo que dicen las condiciones y no se puede calcular (quién te ataca, a quién ves) va como nota
  const notasCond: Efecto[] = [
    ...cond.activas.flatMap((id) => reglaDe(id, edicion).texto.map((t) => ({ texto: t, origen: id[0].toUpperCase() + id.slice(1) }))),
    ...(cond.fallaFueDes.length ? [{ texto: 'Falla sin tirar las salvaciones de FUE y DES', origen: cond.fallaFueDes.join(', ') }] : []),
  ];
  const desventajas: Efecto[] = [
    ...sac.efectos.map((t) => ({ texto: t, origen: `Hambre (${sac.nivel}/7)` })),
    ...(sobrecargado ? [{ texto: 'Pruebas, ataques y salvaciones de FUE, DES y CON', origen: 'Sobrecargado' }] : []),
    ...(datosArm?.sigiloDesventaja ? [{ texto: 'Sigilo', origen: armadura!.nombre }] : []),
    ...(causaArm ? [{ texto: 'Pruebas, ataques y salvaciones de FUE y DES; no puede lanzar conjuros', origen: causaArm }] : []),
    ...textos(mods, 'desventaja'),
  ];

  const h: Omit<Hoja, 'ataques' | 'desarmado' | 'naturales'> = {
    p: p0, nivel, tamano, activos, municion: ajeno ? [] : municionCargada(e, p), escudos, ...(caDistancia ? { caDistancia } : {}), mods, car, mod, competencia, ca, pruebas, armadura: datosArm ? armadura : undefined, iniciativa, iniciativaRasgos, velocidad,
    pvMax, pvActual: Math.min(p.pvActual, pvMax.total), salvaciones, habilidades, pasivas, conjuros, conjurosPorCar, cargaMax, carga, tramo, sentidos,
    resistencias,
    inmunidades: unicos([...textos(mods, 'inmunidad'), ...cond.inmuneDano.map((x) => ({ texto: x.tipo, origen: x.origen }))]),
    vulnerabilidades: unicos(textos(mods, 'vulnerabilidad')),
    inmuneCondiciones: unicos(textos(mods, 'inmuneCondicion')),
    ventajas: textos(mods, 'ventaja'),
    desventajas,
    // En forma salvaje, los rasgos de la bestia que no hacen nada solos se leen como nota
    notas: [...textos(mods, 'nota'), ...notasCond, ...(forma ? rasgosDeTexto(forma.ficha.habilidades) : [])],
    saciedad: sac,
    edicion,
    condiciones: cond,
    compEquipo,
    armaduraSinComp,
    // «When you make a melee attack on your turn»: en el turno de otro (un ataque de oportunidad), lo de siempre
    brazos: (rasgoRacial(p, /^long-limbed$/) && !(e.encuentro?.activo && e.encuentro.turno !== p.id) ? 5 : 0) + alargan(p, ALARGA) + brazosDeGigante(p),
    punos: alargan(p, ALARGA_PUNOS),
    raices: e.encuentro?.activo && e.encuentro.turno !== p.id ? undefined : raicesDe(p, edicion),
    avisos,
  };
  // En forma salvaje, sin sus armas: las de la bestia (su mordisco, sus garras)
  if (forma) return { ...h, ataques: [], desarmado: ataqueDesarmado(e, h), naturales: ataquesDeBestia(h) };
  return { ...h, ataques: ataquesDe(e, h), desarmado: ataqueDesarmado(e, h), naturales: ataquesNaturales(h) };
}

// ── Ataques con armas ─────────────────────────────────────────────

/** Lo que los ataques necesitan de la hoja. */
type BaseAtaque = Omit<Hoja, 'ataques' | 'desarmado' | 'naturales'>;

/**
 * Los pies de alcance cuerpo a cuerpo que da un efecto mientras dura, por su nombre: Living Shadow y Boon of Looming Shadows
 * (2024), Dreadnaught («your reach increases by 5 feet»), Lunging Attack (2014) y la Potion of Giant Size.
 */
const ALARGA: Record<string, number> = { 'Golpe alargado': 10, 'Estirón sombrío': 10, 'Estatura de gigante': 5, Estocada: 5, 'Tamaño de gigante': 5 };
/** Los que solo alargan el golpe desarmado. */
const ALARGA_PUNOS: Record<string, number> = { 'Sintonía elemental': 10, [SERPIENTE]: 10 };
const alargan = (p: Personaje, tabla: Record<string, number>) => Object.entries(tabla).reduce((s, [n, pies]) => s + (p.efectos?.some((x) => x.nombre === n) ? pies : 0), 0);
const conBrazos = (h: Pick<BaseAtaque, 'brazos'>, a: AlcanceArma): AlcanceArma => (h.brazos && a.cuerpo !== undefined ? { ...a, cuerpo: a.cuerpo + h.brazos } : a);

/** Ventaja, desventaja y penalizaciones que el estado del personaje pone a cualquier ataque. */
function conEstado(h: BaseAtaque, v: Valor, car?: Caracteristica): Valor {
  let bono = v;
  if (h.armaduraSinComp && (car === 'fue' || car === 'des')) bono = marcar(bono, 'desv', `${h.armaduraSinComp} sin competencia`);
  if (h.saciedad.desvAtaquesSalv) bono = marcar(bono, 'desv', 'Hambre');
  if (h.tramo.id === 'sobrecargado') bono = marcar(bono, 'desv', 'Sobrecargado');
  for (const c of h.condiciones.desvAtaques) bono = marcar(bono, 'desv', c);
  for (const c of h.condiciones.ventAtaques) bono = marcar(bono, 'vent', c);
  if (h.condiciones.penD20) bono = sumar(bono, `Agotamiento ${h.condiciones.agotamiento}`, -h.condiciones.penD20);
  const suerte = suerteMediano(h.p);
  if (suerte) bono = conAjusteD20(bono, suerte);
  const minimo = h.mods.find((x) => x.objetivo === 'minimoD20' && x.valor && !x.aplicaA);
  if (minimo) bono = conAjusteD20(bono, { minimo: minimo.valor!, origen: minimo.origen });
  return bono;
}

/** El texto con que se guardaba la ventaja para mantener la concentración, antes de `salv:concentracion`. */
const ANTIGUA_CONCENTRACION = /mantener la concentracion/;
/** Forma estelar, Dragón (circulosDruida.ts): en sus pruebas de INT y SAB, un d20 de 9 o menos cuenta como 10. */
const DRAGON = { minimo: 10, origen: 'Dragón' };
/** Su salvación de CON para mantener la concentración: la de siempre, con el Dragón si brilla; `conjuro`: en el que se concentra. */
export function salvacionConcentracion(p: Personaje, h: Hoja, conjuro?: string | null): Valor {
  const x = concentracionDeConjuracion(p, h.mod, conjuro);
  let v = aplicar(x ? sumar(h.salvaciones.con, x.origen, x.valor) : h.salvaciones.con, h.mods, ['salv:concentracion']);
  // Una ficha de antes guarda la ventaja de War Caster o Eldritch Mind sin `aplicaA`: se reconoce por su texto
  for (const m of h.mods) if (m.objetivo === 'ventaja' && !m.aplicaA && m.texto && ANTIGUA_CONCENTRACION.test(norm(m.texto)) && !v.vent?.includes(m.origen)) v = marcar(v, 'vent', m.origen);
  return conDragon(p) ? conAjusteD20(v, DRAGON) : v;
}

/** Daños extra de los objetos y efectos activos, salvo los del propio objeto y, a distancia, los que son solo cuerpo a cuerpo. */
const extrasActivos = (h: BaseAtaque, distancia: boolean, objetoId?: string) => h.mods.filter((x) => x.objetivo === 'danoExtra' && x.texto && x.objetoId !== objetoId && !x.aplicaA?.includes(distancia ? 'dano:cac' : 'dano:dist')).map((x) => {
  const [dadoX, ...tipo] = x.texto!.trim().split(/\s+/);
  return { dado: dadoX, tipo: tipo.join(' ') || undefined, origen: x.origen, ...(x.condicion ? { condicion: x.condicion } : {}) };
});

/** «Reducir: −1d4 al daño»: se tira y se resta al tirar el daño (ataques.ts). */
const notasResta = (danoMod: Valor) => (danoMod.dados ?? []).filter((x) => x.dado.startsWith('-')).map((x) => `${x.origen}: −${x.dado.slice(1)} al daño`);
const deRasgo = (h: BaseAtaque, g: Golpe) => extrasDeRasgo(h.p, h.edicion, (k) => h.mod[k], g);

/**
 * A qué bonos al daño responde un ataque: los de todos, los de cuerpo a cuerpo o a distancia y, si se hace con Fuerza,
 * los que piden Fuerza (la Furia [5e]: en 2014 solo cuerpo a cuerpo, en 2024 también las armas lanzadas).
 */
const objetivosDano = (distancia: boolean, car: Caracteristica): ObjetivoMod[] => [
  'dano', distancia ? 'dano:dist' : 'dano:cac',
  ...(car === 'fue' ? ['dano:fue' as const, ...(distancia ? [] : ['dano:cac:fue' as const])] : []),
];

/** Lo que los objetos y efectos activos bajan el crítico. */
const rebajaCritico = (h: BaseAtaque) => h.mods.filter((x) => x.objetivo === 'critico' && !x.fijar).reduce((s, x) => s + (x.valor ?? 0), 0);

/** [5e] Golpe desarmado: siempre con competencia, con las reglas que le dan su clase, raza y rasgos (desarmado.ts). */
function ataqueDesarmado(e: Estado, h: BaseAtaque): AtaqueArma {
  const conEscudo = h.escudos.length > 0;
  const manosOcupadas = !!equipadoEn(e, h.p.id, 'cuerpoACuerpo', 0) || !!equipadoEn(e, h.p.id, 'cuerpoACuerpo', 1);
  const r = reglasDesarmado(h.p, h.edicion, { conArmadura: !!h.armadura, conEscudo, manosLibres: !manosOcupadas && !conEscudo, guanteletes: activosDe(e, h.p.id).find(esArmaduraDemonio)?.nombre }, h.conjuros?.car);
  // En un empate, la primera: la Fuerza
  const car = r.cars.reduce((a, b) => (h.mod[b] > h.mod[a] ? b : a));
  const bono = conEstado(h, aplicar(sumar(valor(h.mod[car], ABREV_CAR[car]), 'Competencia', h.competencia.total), h.mods, ['ataque', 'ataque:cac', 'ataque:desarmado', ...conFuerza(car, false)]), car);
  const danoMod = aplicar(valor(h.mod[car], ABREV_CAR[car]), h.mods, [...objetivosDano(false, car), 'dano:desarmado']);
  const n = danoMod.total;
  const fijo = /^\d+$/.test(r.dado);
  // [2024] Tavern Brawler: «you can reroll the die if it rolls a 1»
  const camorrista = h.edicion === '2024' && !fijo ? doteDe(h.p, /^tavern brawler$/) : undefined;
  const elfica = precisionElfica(h.p, car);
  const notas = [...(r.origen ? [`Dado: ${r.origen}`] : []), ...r.notas, ...notasResta(danoMod)];
  // [5e 2024] El golpe desarmado también puede agarrar o empujar
  if (h.edicion === '2024') notas.push(`También agarra o empuja: salvación CD ${8 + h.mod[car] + h.competencia.total}`);
  return {
    objeto: { id: ID_DESARMADO, nombre: NOMBRE_DESARMADO }, ranura: 'cuerpoACuerpo', indice: 0, car, bono, dado: r.dado, danoMod,
    dano: fijo ? String(Math.max(0, Number(r.dado) + n)) : r.dado + (n === 0 ? '' : (n > 0 ? '+' : '−') + Math.abs(n)),
    tipo: pasivaActiva(h.p, 'golpe-fuerza', h.edicion) ? 'fuerza' : h.p.efectos?.some((x) => x.nombre === SERPIENTE) ? 'fuego' : r.tipo, extras: [...extrasActivos(h, false), ...deRasgo(h, { con: 'desarmado', distancia: false, car, dado: r.dado })], critico: Math.max(CRITICO_MIN, 20 - rebajaCritico(h)), notas, valido: true, alcance: `${5 + h.brazos} pies`,
    ...(camorrista ? { ajusteDados: { repetir: 1, origen: camorrista.nombre } } : {}), ...(elfica ? { tresD20: elfica } : {}),
    ...(h.brazos + h.punos ? { alcance: `${5 + h.brazos + h.punos} pies`, alcancePies: { cuerpo: 5 + h.brazos + h.punos } } : {}),
  };
}

/** Las de los modelos de la armadura arcana (decisiones.ts). */
/** Los objetivos de los ataques con Fuerza: `ataque:fue` en cualquiera (lanzando también), `ataque:cac:fue` solo cuerpo a cuerpo. */
const conFuerza = (car: Caracteristica, dist: boolean): ObjetivoMod[] => (car !== 'fue' ? [] : dist ? ['ataque:fue'] : ['ataque:fue', 'ataque:cac:fue']);
const ARMAS_ARMORER = new Set(['demoledor', 'pulso', 'lanzador']);

/**
 * [5e] Las armas que dan los rasgos: siempre con competencia (cuentan como armas sencillas para quien las tiene) y
 * con la mejor característica de las que admiten (Fuerza si el rasgo no dice otra). Suman lo que sumen los ataques
 * cuerpo a cuerpo o a distancia de la hoja.
 */
function ataquesNaturales(h: BaseAtaque): AtaqueArma[] {
  return armasDeRasgos(h.p).map(({ rasgo, arma }, i) => {
    const cars = arma.cars?.length ? arma.cars : (['fue'] as Caracteristica[]);
    const car = cars.reduce((a, b) => (h.mod[b] > h.mod[a] ? b : a));
    const dist = !!arma.distancia;
    // [2014] Vampiric Bite: «While you are missing half or more of your hit points, you have advantage on attack rolls you make with this bite»
    const conSed = h.edicion === '2014' && arma.id === 'mordisco' && norm(rasgo.nombre) === 'vampiric bite' && h.pvActual <= h.pvMax.total / 2;
    // [2024] Improved Armorer: «a +1 bonus to attack and damage rolls made with the special weapon of your Arcane Armor model»
    const arsenal = ARMAS_ARMORER.has(arma.id) && h.p.habilidades?.some((x) => norm(x.nombre) === 'improved armorer') ? 1 : 0;
    const base = sumar(sumar(valor(h.mod[car], ABREV_CAR[car]), 'Competencia', h.competencia.total), 'Improved Armorer', arsenal);
    const bono = conVentaja(conEstado(h, aplicar(base, h.mods, ['ataque', dist ? 'ataque:dist' : 'ataque:cac', ...conFuerza(car, dist)]), car), conSed ? 'Con la mitad de tus PV o menos' : undefined);
    const danoMod = aplicar(sumar(valor(h.mod[car], ABREV_CAR[car]), 'Improved Armorer', arsenal), h.mods, objetivosDano(dist, car));
    const n = danoMod.total;
    const dado = dadoDeArma(h.p, rasgo, arma, h.edicion);
    const efectos = [...(arma.efectos ?? []), ...golpesCaseros(h.p, h.mod, dist)];
    const notas = [
      ...(arma.requisito ? [arma.requisito] : []),
      ...(arma.alcance && arma.alcance > 5 ? [`Alcance ${arma.alcance} pies`] : []),
      ...(arma.rango ? [`Distancia ${arma.rango}`] : []),
      ...(arma.notas ?? []),
      `De ${rasgo.nombre}`,
    ];
    return {
      objeto: { id: idArmaRasgo(rasgo, arma), nombre: arma.nombre }, ranura: dist ? 'distancia' : 'cuerpoACuerpo', indice: i, car, bono, dado, danoMod,
      dano: dado + (n === 0 ? '' : (n > 0 ? '+' : '−') + Math.abs(n)), tipo: arma.dano, extras: [...extrasActivos(h, dist), ...deRasgo(h, { ...(arma.id === 'brazos' ? { con: 'desarmado', astral: true } : { con: 'arma' }), distancia: dist, car, dado })],
      critico: Math.max(CRITICO_MIN, 20 - rebajaCritico(h)), notas, valido: true, ...(efectos.length ? { efectos } : {}),
      ...(arma.rango ? { alcance: textoEnPies(arma.rango) } : dist ? {} : { alcance: `${Math.max(5, arma.alcance ?? 5) + h.brazos} pies` }),
      alcancePies: conBrazos(h, alcanceArma({ rango: arma.rango, distancia: dist, alcance: arma.alcance })),
    } satisfies AtaqueArma;
  });
}

/** Los rasgos de la bestia que son solo texto (o se encienden a mano), para leerlos en su hoja. */
const rasgosDeTexto = (hs: readonly HabilidadCriatura[]): Efecto[] => hs
  .filter((x) => x.tipo === 'rasgo' && x.nombre && automatizacionDe(x) !== 'auto')
  .map((x) => ({ texto: `${x.nombre}: ${(x.descripcion ?? x.detalle ?? '').slice(0, 300)}`, origen: 'Forma salvaje' }));

/**
 * [5e] Los ataques de la bestia en forma salvaje (formaSalvaje.ts): su bono de ataque es el de su ficha (su competencia
 * y la FUE o DES de la bestia, que ya son las de la hoja) y suman lo que sumen los ataques del personaje (Bendecir,
 * Furia…). Lo que hacen al impactar (derribar, agarrar, el veneno con salvación) va como efecto del ataque.
 */
function ataquesDeBestia(h: BaseAtaque): AtaqueArma[] {
  const f = h.p.forma;
  if (!f) return [];
  const nombre = f.ficha.nombre;
  // [2024] Círculo de la Luna 14 (Lunar Form): una vez por turno, 2d10 radiante de más al impactar con la forma
  const lunar = lunaDesde(h.p, '2024', 14) ? [{ dado: '2d10', tipo: 'radiante', condicion: 'una vez por turno', origen: 'Forma lunar' }] : [];
  const armas = ataquesDeForma(f.ficha).map((x, i) => {
    const { car, distancia: dist } = x;
    const base = sumar(valor(h.mod[car], ABREV_CAR[car]), `${nombre} (competencia)`, x.bonoAtaque);
    const bono = conEstado(h, aplicar(base, h.mods, ['ataque', dist ? 'ataque:dist' : 'ataque:cac', ...conFuerza(car, dist)]), car);
    let danoMod = aplicar(valor(x.sumaCar ? h.mod[car] : 0, ABREV_CAR[car]), h.mods, objetivosDano(dist, car));
    if (x.bonoDano) danoMod = sumar(danoMod, nombre, x.bonoDano);
    const n = danoMod.total;
    const rango = x.rango ? `${x.rango.normal}${x.rango.largo ? `/${x.rango.largo}` : ''} pies` : undefined;
    return {
      objeto: { id: `${PREFIJO_NATURAL}forma:${x.habilidad.id}`, nombre: x.habilidad.nombre ?? 'Ataque' }, ranura: dist ? 'distancia' : 'cuerpoACuerpo', indice: i, car, bono,
      dado: x.dado, danoMod, dano: x.dado === '0' ? String(Math.max(0, n)) : x.dado + (n === 0 ? '' : (n > 0 ? '+' : '−') + Math.abs(n)), ...(x.tipo ? { tipo: x.tipo } : {}),
      extras: [...x.extras.map((d) => ({ ...d, origen: nombre })), ...lunar, ...extrasActivos(h, dist), ...deRasgo(h, { con: 'bestia', distancia: dist, car, dado: x.dado })],
      critico: Math.max(CRITICO_MIN, x.critMin - rebajaCritico(h)),
      ...(x.critExtra.length ? { critExtra: x.critExtra.map((dado) => ({ dado, origen: nombre })) } : {}),
      ...(x.efectos.length ? { efectos: x.efectos } : {}),
      notas: [...x.notas, `De ${nombre}`], valido: true,
      alcance: rango ?? `${Math.max(5, x.alcancePies)} pies`,
      alcancePies: alcanceArma({ ...(rango ? { rango } : {}), distancia: dist, alcance: x.alcancePies }),
    } satisfies AtaqueArma;
  });
  // [2024] Círculo de la Luna 6 (Lunar Radiance): cada ataque puede hacer su daño normal o radiante. Va como otra casilla
  // del mismo ataque, «(radiante)», que no cuenta aparte para el Ataque múltiple
  if (!lunaDesde(h.p, '2024', 6)) return armas;
  return armas.flatMap((a) => (a.tipo ? [a, { ...a, objeto: { id: `${a.objeto.id}:rad`, nombre: `${a.objeto.nombre} (radiante)` }, tipo: 'radiante', notas: ['Luz lunar: el daño del ataque, radiante', ...a.notas] }] : [a]));
}

/** Bono y daño de cada arma equipada, aplicando sus propiedades [5e] y los modificadores activos. */
function ataquesDe(e: Estado, h: BaseAtaque): AtaqueArma[] {
  const r: AtaqueArma[] = [];
  for (const ranura of ['cuerpoACuerpo', 'distancia'] as const) {
    const principal = equipadoEn(e, h.p.id, ranura, 0);
    const secundaria = equipadoEn(e, h.p.id, ranura, 1);
    // D-4 (la dueña, 2026-12-26): con una luz en la otra mano se lleva el arma a dos manos, pero no se ataca con ella.
    // [5e] La propiedad Two-Handed pide las dos manos al atacar, no para llevarla (el texto de la propiedad no está en el
    // compendio local, que solo guarda la etiqueta; sí lo dicen Great Weapon Fighting, «holding with two hands», y la Lance)
    const bloqueo = ranura === 'cuerpoACuerpo' && esADosManos(principal) && secundaria && esLuzDeMano(secundaria.nombre)
      ? `${secundaria.nombre} en la otra mano: ${principal!.nombre} pide las dos manos para atacar. Suelta la luz para atacar con ella`
      : undefined;
    const conBloqueo = (a: AtaqueArma): AtaqueArma => (bloqueo ? { ...a, valido: false, bloqueo } : a);
    for (const [indice, o] of [[0, principal], [1, secundaria]] as const) {
      if (!o?.dado) continue;
      r.push(indice === 0 ? conBloqueo(ataqueCon(h, o, ranura, indice, secundaria)) : ataqueCon(h, o, ranura, indice, principal));
      const extremo = ranura === 'cuerpoACuerpo' && indice === 0 ? otroExtremo(h, o, secundaria) : null;
      if (extremo) r.push(conBloqueo(ataqueCon(h, extremo, ranura, indice)));
    }
  }
  return r;
}

/**
 * Polearm Master: el arma con la que se golpea con el otro extremo, si la lleva. [2014] «attack with only a glaive, halberd,
 * quarterstaff, or spear… The weapon's damage die for this attack is a d4, and the attack deals bludgeoning damage».
 * [2024] Pole Strike: «a Quarterstaff, a Spear, or a weapon that has the Heavy and Reach properties», igual de 1d4
 * contundente. Es la misma arma (su magia y su característica), con otro dado y otro tipo de daño.
 */
const SUFIJO_EXTREMO = ':extremo';
/** El id del objeto de un ataque de la hoja: el del golpe con el otro extremo (Polearm Master) es el de su arma. */
export const idObjetoDeAtaque = (id: string) => (id.endsWith(SUFIJO_EXTREMO) ? id.slice(0, -SUFIJO_EXTREMO.length) : id);

function otroExtremo(h: BaseAtaque, o: Objeto, otra: Objeto | undefined): Objeto | null {
  if (!doteDe(h.p, /^polearm master$/)) return null;
  const base = armaDeObjeto(o), props = o.propiedades ?? [];
  const vale = h.edicion === '2014'
    ? ['glaive', 'halberd', 'quarterstaff', 'spear'].includes(base ?? '') && !otra?.dado
    : ['quarterstaff', 'spear'].includes(base ?? '') || (props.includes('pesada') && props.includes('alcance'));
  if (!vale) return null;
  return { ...o, id: `${o.id}${SUFIJO_EXTREMO}`, nombre: `${o.nombre} (otro extremo)`, dado: '1d4', tipoDano: 'contundente', propiedades: props.filter((x) => x !== 'versatil'), dadoVersatil: undefined };
}

function ataqueCon(h: BaseAtaque, o: Objeto, ranura: 'cuerpoACuerpo' | 'distancia', indice: number, otra?: Objeto): AtaqueArma {
  const props = new Set(o.propiedades ?? []);
  const armaDist = props.has('municion');
  const lanzada = ranura === 'distancia' && !armaDist && props.has('arrojadiza');
  const distancia = armaDist || ranura === 'distancia';
  let car: Caracteristica = armaDist ? 'des' : 'fue';
  // Revenant Blade: la cimitarra de doble hoja es sutil en sus manos
  if (esCimitarraDoble(o) && doteDe(h.p, /^revenant blade$/)) props.add('sutil');
  if (props.has('sutil')) car = h.mod.fue >= h.mod.des ? 'fue' : 'des';
  // [5e] Arma de monje (o kensei) sin armadura ni escudo: puede usar DES y el dado de Artes marciales (armasMonje.ts)
  const monje = o.dado ? armaDeMonje(h.p, o, o.dado, h.edicion, { conArmadura: !!h.armadura, conEscudo: h.escudos.some((x) => x.tipo === 'escudo') }) : null;
  if (monje && h.mod.des > h.mod[car]) car = 'des';
  // Pacto de la hoja: es competente con el arma del pacto y, en 2024, «you can use your Charisma modifier for the attack and
  // damage rolls instead of using Strength or Dexterity». Hex Warrior (Hexblade, 2014): lo mismo con un arma de una mano
  const pacto = indice === 0 && !lanzada && !armaDist && h.mods.some((x) => x.objetivo === 'armaPacto');
  const maldito = indice === 0 && h.edicion === '2014' && (pacto || !props.has('dosManos')) && !!h.p.habilidades?.some((x) => !x.conjuro && norm(x.nombre) === 'hex warrior');
  if (((pacto && h.edicion === '2024') || maldito) && h.mod.car > h.mod[car]) car = 'car';
  const magia = magiaActiva(o);
  // Snicker-Snack: «you can use your Charisma modifier instead of your Strength modifier for attack and damage rolls»
  if (magia && usaCarisma(o) && h.mod.car > h.mod[car]) car = 'car';
  const competente = pacto || competenteConArma(h.compEquipo, o) || (magia && competentePorObjeto(h.compEquipo, o));
  // [2024] Bladework: «Whenever you attack with a weapon with which you have proficiency, you can use your Intelligence modifier»
  const canto = competente && h.edicion === '2024' && h.mod.int > h.mod[car] ? h.p.efectos?.find((x) => x.nombre === CANTO) : undefined;
  if (canto) car = 'int';
  const garrote = distancia || lanzada ? null : garroteDe(h.p, h.edicion, o, otra, indice, h.conjuros?.car);
  if (garrote?.car && h.mod[garrote.car] > h.mod[car]) car = garrote.car;
  // Un truco que ataca con el arma puede cambiar su característica (True Strike 2024: trucosArma.ts)
  const delTruco = (h.p.efectos ?? []).filter((x) => x.golpe?.unAtaque && (!x.golpe.con || (x.golpe.con === 'dist') === distancia));
  const guiado = delTruco.find((x) => x.golpe!.conCar);
  if (guiado) car = guiado.golpe!.conCar!;
  const m = h.mod[car];
  // Lo que hace siempre por ser la que es: su 20, su daño contra gigantes… (pasivasObjeto.ts)
  const suyo = magia ? conPasivas(o) : o;
  const notas: string[] = guiado ? [`${guiado.nombre}: ataca con ${ABREV_CAR[car]}`] : canto && car === 'int' ? [`${canto.nombre}: ataca con INT`] : [];

  // Mano secundaria [5e]: dos armas ligeras; el daño no suma el modificador si es positivo
  const secundaria = indice === 1;
  // Dual Wielder deja que no lo sean (pasivasDote.ts)
  const dosArmas = secundaria ? dosArmasCualesquiera(h.p, h.edicion, o, otra) : null;
  const valido = !secundaria || (props.has('ligera') && !!otra?.propiedades?.includes('ligera')) || !!dosArmas;
  if (secundaria) notas.push(valido ? 'Mano secundaria: acción adicional' : 'Para atacar con la mano secundaria las dos armas deben ser ligeras');

  // [5e] Sin competencia con el arma no se suma el bonificador por competencia (ni, en 2024, su maestría)
  if (pacto) notas.push(h.edicion === '2024' ? 'Arma del pacto: puede hacer necrótico, psíquico o radiante en vez de su daño' : 'Arma del pacto: cuenta como mágica');
  let bono = competente ? sumar(valor(m, ABREV_CAR[car]), 'Competencia', h.competencia.total) : valor(m, ABREV_CAR[car]);
  if (!competente) notas.push('Sin competencia: no suma tu bonificador por competencia');
  if (magia) {
    bono = sumar(bono, `${o.nombre} (mágica)`, o.bonoMagico ?? 0);
    bono = sumar(bono, o.nombre, o.bonoAtaque ?? 0);
  }
  if (o.corrosion?.ataque) bono = sumar(bono, `${o.nombre} (corroída)`, -o.corrosion.ataque);
  // La munición cargada suma lo suyo además de lo del arma
  const carga = armaDist ? h.municion.find((x) => valeMunicion(o, x)) : undefined;
  const muni = carga && conPasivas(carga);
  if (muni) {
    bono = sumar(bono, muni.nombre, muni.bonoMagico ?? 0);
    notas.push(`Munición: ${muni.nombre} (${carga!.cantidad === 1 ? 'queda 1' : `quedan ${carga!.cantidad}`})`, ...modsDeObjeto(muni).flatMap((x) => (x.objetivo === 'nota' && x.texto ? [x.texto] : [])));
  }
  // [5e] Un arma a distancia (con munición, o el dardo) no es lo mismo que un ataque a distancia: la jabalina, el hacha de mano o
  // la daga lanzadas atacan a distancia, pero siguen siendo armas cuerpo a cuerpo (sin Tiro con arco ni Ataque furtivo si no son sutiles)
  const armaADistancia = armaDist || (distancia && armaDeObjeto(o) === 'dart');
  const arco = distancia && !armaADistancia ? rasgosTiroConArco(h.p) : null;
  const modsAtaque = arco?.size ? h.mods.filter((x) => !(x.objetivo === 'ataque:dist' && x.objetoId && arco.has(x.objetoId))) : h.mods;
  bono = aplicar(bono, modsAtaque, ['ataque', distancia ? 'ataque:dist' : 'ataque:cac', ...conFuerza(car, distancia)]);
  if (props.has('pesada')) {
    // [5e] 2014: desventaja a las criaturas Pequeñas; 2024: FUE < 13 (cuerpo a cuerpo) o DES < 13 (a distancia)
    if (h.edicion === '2024') {
      const c: Caracteristica = distancia ? 'des' : 'fue';
      if (h.car[c].total < 13) bono = marcar(bono, 'desv', `Pesada con ${ABREV_CAR[c]} menor de 13`);
    } else if (h.tamano === 'pequeño' || h.tamano === 'diminuto') bono = marcar(bono, 'desv', 'Pesada en criatura Pequeña');
  }
  const maldita = h.activos.find((x) => x.id !== o.id && x.equipadoEn && pideSoloEsta(x));
  if (maldita) bono = marcar(bono, 'desv', `${maldita.nombre}: solo quiere que ataques con ella`);
  bono = conEstado(h, bono, car);

  // Estilos de combate que cambian el daño (estilosCombate.ts)
  const estilos = estilosDe(h.p);
  const conEscudo = h.escudos.some((x) => x.tipo === 'escudo');
  // Duelo: en una mano y sin otra arma (sin «a dos manos» y sin la versátil a dos manos, que con Duelo sale peor)
  const duelo = estilos.has('duelo') && ranura === 'cuerpoACuerpo' && !secundaria && !otra?.dado && !props.has('dosManos');

  // Versátil a dos manos si la otra mano está libre (con Duelo, a una mano: 1d8 + 2 sale mejor que 1d10)
  let dado = o.dado!;
  if (duelo && props.has('versatil') && o.dadoVersatil && !conEscudo) {
    notas.push(`A una mano por el estilo Duelo (a dos manos sería ${o.dadoVersatil} sin el +2)`);
  } else if (props.has('versatil') && o.dadoVersatil && ranura === 'cuerpoACuerpo' && !secundaria && !otra) {
    dado = o.dadoVersatil;
    notas.push(`A dos manos (versátil ${o.dadoVersatil})`);
  } else if (props.has('versatil') && o.dadoVersatil) {
    notas.push(`Versátil ${o.dadoVersatil} con la otra mano libre`);
  }
  if (monje && mediaDado(monje.dado) > mediaDado(dado)) { dado = monje.dado; notas.push(`Dado de Artes marciales (${dado})`); }
  if (monje) notas.push(...monje.notas);
  // A dos manos de verdad (Armas a dos manos): se mira antes de que un truco cambie el dado
  const versatilADos = !!o.dadoVersatil && dado === o.dadoVersatil;
  if (garrote && !(monje && mediaDado(dado) > mediaDado(garrote.dado))) { dado = garrote.dado; notas.push(garrote.nota); }

  // Mano secundaria: sin su modificador si es positivo, salvo con el estilo Dos armas
  let danoMod = secundaria && m > 0 && !estilos.has('dosArmas') ? valor(0, '') : valor(m, ABREV_CAR[car]);
  if (duelo) danoMod = sumar(danoMod, NOMBRE_ESTILO.duelo, 2);
  if (lanzada && estilos.has('arrojadizas')) danoMod = sumar(danoMod, NOMBRE_ESTILO.arrojadizas, 2);
  if (magia) {
    danoMod = sumar(danoMod, `${o.nombre} (mágica)`, o.bonoMagico ?? 0);
    danoMod = sumar(danoMod, o.nombre, o.bonoDano ?? 0);
  }
  if (o.corrosion?.dano) danoMod = sumar(danoMod, `${o.nombre} (corroída)`, -o.corrosion.dano);
  if (muni) danoMod = sumar(danoMod, muni.nombre, muni.bonoMagico ?? 0);
  danoMod = aplicar(danoMod, h.mods, objetivosDano(distancia, car));
  // Giant's Havoc: lanzada con Fuerza y en Furia, suma también su bono (en 2014 la Furia solo lo da cuerpo a cuerpo)
  const gigante = lanzada && car === 'fue' ? lanzamientoGigante(h.p, h.edicion) : null;
  if (gigante) danoMod = sumar(danoMod, gigante.origen, gigante.valor);
  // Los interruptores de la barra: Great Weapon Master y Sharpshooter (pasivas.ts)
  const aDistancia = armaADistancia;
  for (const x of ajustesPasivas(h.p, h.edicion, { pesada: props.has('pesada'), distancia, aDistancia, competente }, h.competencia.total)) {
    if (x.ataque) bono = sumar(bono, x.origen, x.ataque);
    danoMod = sumar(danoMod, x.origen, x.dano);
  }
  const furtivo = furtivoDe(h.p), colosos = matacolosos(h.p);

  const extras: ExtraGolpe[] = [
    ...(magia ? (suyo.danosExtra ?? []).map((x) => ({ ...x, origen: o.nombre })) : []),
    ...extrasActivos(h, distancia, o.id),
    // Castigo divino mejorado / Golpes radiantes: +1d8 radiante cuerpo a cuerpo (pasivasClase.ts)
    ...(distancia ? [] : danoExtraCac(h.p)),
    // Colossus Slayer: contra quien ya haya perdido PV, una vez por turno (la tarjeta solo lo ofrece entonces)
    ...(colosos ? [{ dado: '1d8', ...(o.tipoDano ? { tipo: o.tipoDano } : {}), condicion: CONDICION_COLOSOS, origen: 'Colossus Slayer' }] : []),
    // Ataque furtivo: «a finesse or a ranged weapon», a elegir al tirar (la tarjeta lo ofrece si se cumple)
    ...(furtivo && (armaADistancia || props.has('sutil')) ? [{ dado: furtivo.dado, ...(o.tipoDano ? { tipo: o.tipoDano } : {}), condicion: CONDICION_FURTIVO, origen: furtivo.origen, grupo: furtivo.origen }] : []),
    // [2024] Golpe astuto: el mismo, con menos dados
    ...(furtivo && (armaADistancia || props.has('sutil')) ? furtivoAstuto(h.p, h.edicion).map((x) => ({ ...x, ...(o.tipoDano ? { tipo: o.tipoDano } : {}) })) : []),
  ];

  extras.push(...deRasgo(h, { con: 'arma', distancia, car, dado, pacto, furtivo: !!furtivo && (armaADistancia || props.has('sutil')) }));

  const critico = Math.max(CRITICO_MIN, (magia ? o.critico ?? 20 : 20) - rebajaCritico(h));
  if (!magia && o.requiereSintonizacion) notas.push('Sin sintonizar: no suma sus bonos mágicos');
  if (lanzada) notas.push('Lanzada');
  if (props.has('alcance')) notas.push('Alcance 10 pies');
  if (o.rango && (props.has('municion') || props.has('arrojadiza'))) notas.push(`Distancia ${textoEnPies(o.rango)}`);
  if (props.has('recarga')) notas.push(PROPIEDADES.recarga.regla);
  if (props.has('dosManos')) notas.push('A dos manos');
  if (props.has('plateada')) notas.push('Plateada');
  if (props.has('adamantina')) notas.push('Adamantina');

  // [2024] Maestría con armas: su efecto en la tarjeta si ha elegido este tipo de arma (maestrias.ts)
  const prop = competente ? maestriaDeArma(h.p, o) : null;
  const efMaestria = prop ? efectoMaestria(prop, { mod: m, competencia: h.competencia.total, tipoDano: o.tipoDano }) : null;
  const efectos = [...(suyo.efectosAtaque ?? []), ...(muni?.efectosAtaque ?? []), ...(efMaestria ? [efMaestria] : []), ...(monje?.efectos ?? []), ...golpesCaseros(h.p, h.mod, distancia), ...delTruco.flatMap((x) => x.golpe!.efectos ?? [])];
  if (prop) notas.push(`Maestría: ${prop}`);

  // Battering Roots: en su turno, con un arma cuerpo a cuerpo pesada o versátil
  const largo = h.raices && !distancia && (props.has('pesada') || props.has('versatil')) ? { ...h, brazos: h.brazos + 10 } : h;
  if (largo !== h) notas.push(`${h.raices}: +10 pies de alcance en tu turno`);

  const elfica = precisionElfica(h.p, car);
  if (elfica) notas.push(`${elfica}: con ventaja, tres d20`);
  const n = danoMod.total;
  notas.push(...notasResta(danoMod));
  // [2014] Crítico brutal y Ataques salvajes: solo en los ataques cuerpo a cuerpo
  const critExtra = [...(distancia ? [] : critExtraArma(h.p, h.edicion, dado)), ...critPerforante(h.p, o.tipoDano, dado)];
  for (const x of critExtra) notas.push(`${x.origen}: +${x.dado} en crítico`);
  // Armas a dos manos: a dos manos de verdad (o la versátil a dos manos), cuerpo a cuerpo
  const aDosManos = ranura === 'cuerpoACuerpo' && !secundaria && !lanzada && (props.has('dosManos') || versatilADos);
  const ajusteDados: AjusteDados | undefined = aDosManos && estilos.has('granArma')
    ? (h.edicion === '2024' ? { minimo: 3, origen: NOMBRE_ESTILO.granArma } : { repetir: 2, origen: NOMBRE_ESTILO.granArma }) : undefined;
  if (ajusteDados) notas.push(h.edicion === '2024' ? 'Los 1 y 2 del daño cuentan como 3' : 'Repite los 1 y 2 del daño');
  return {
    objeto: o, ranura, indice, car, bono, dado, danoMod, ...(critExtra.length ? { critExtra } : {}), ...(ajusteDados ? { ajusteDados } : {}), ...(elfica ? { tresD20: elfica } : {}),
    dano: dado + (n === 0 ? '' : (n > 0 ? '+' : '−') + Math.abs(n)),
    tipo: o.tipoDano, extras, critico, notas, valido, ...(carga ? { municion: copiaMunicion(carga) } : {}),
    ...(distancia ? (o.rango ? { alcance: textoEnPies(o.rango) } : {}) : { alcance: `${(props.has('alcance') ? 10 : 5) + largo.brazos} pies` }),
    alcancePies: conBrazos(largo, alcanceArma({ rango: o.rango, propiedades: o.propiedades, distancia: !!distancia })),
    ...(o.critDano ? { critDano: o.critDano } : {}), ...(o.modoAtaque ? { modoBase: o.modoAtaque } : {}), ...(efectos.length ? { efectos } : {}),
  };
}

/** El ataque de un arma suelta como si la llevara equipada (para tooltips y vista previa). */
export function ataqueDeObjeto(e: Estado, p: Personaje, o: Objeto): AtaqueArma | null {
  if (!o.dado) return null;
  const h = hoja(e, p);
  const ya = h.ataques.find((a) => a.objeto.id === o.id);
  if (ya) return ya;
  return ataqueCon(h, o, o.ranuraEquipo === 'distancia' ? 'distancia' : 'cuerpoACuerpo', 0);
}

/** Texto corto de un modificador: «+2 FUE», «FUE 19», «Resistencia: fuego». */
export { describirMod } from './describir';
