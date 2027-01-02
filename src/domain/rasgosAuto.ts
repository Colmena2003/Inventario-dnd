// Rasgos de clase que la app sabe resolver sola. Los rasgos se escriben a mano (nombre, texto y usos), así que se
// reconocen por su nombre: quien ya tiene «Imposición de manos» en la ficha no tiene que rehacerla. Una receta dice
// a quién afecta, cuánto gasta y qué hace; el resto de rasgos sigue funcionando como siempre. Además, cualquier
// rasgo con una sola tirada de curación se resuelve igual (cura al elegido y gasta su uso).
// Igual que los conjuros (lanzamiento.ts), se prepara un plan con los números ya sacados y `aplicarRasgo` lo repite
// sobre el estado que haya al guardar. Lo que cae sobre enemigos (Castigo divino, Ataque furtivo) deja los dados y la
// CD en la tarjeta y lo aplica la mesa.

import { curaAlMaximo, modsHabilidades } from './efectos';
import { igualDatos } from './igual';
import { recetaCasera } from './recetaCasera';
import { modsDeCar, rasgoAlDia } from './rasgosCaseros';
import { usosCanalizar } from './conjurosPagados';
import { gratisAlDia } from './conjurosGratis';
import { esRasgoForma, horasForma, nivelDruida, recargaForma, usosForma } from './formaSalvaje';
import { cambiarUsosForma } from './formasDruida';
import { costeDeRasgo } from './circulosDruida';
import { esRevelacion, recetaRevelacion } from './formasAasimar';
import type { Area } from './alcances';
import { recetaCirculo } from './recetasCirculo';
import { DUENO, esSubidaDeOtro } from './usoTexto';
import { parcheDeRasgo, recetaTexto, usosReglaDote, usosTextoDe } from './recetaTexto';
import { conPersonaje } from './conPersonaje';
import { dadoMonje } from './desarmado';
import { automatico } from './automatismos';
import { ABREV_CAR } from './catalogo';
import { costeMetamagia, dadoDisparo2024, esDisparoArcanoRasgo, esMetamagia, esOpcionDisparo, leerDisparo, usosDisparo } from './disparosArcanos';
import { dadoSuperioridad, dadosSuperioridad, esDadoSuelto, esManiobra, esSuperioridad, leerManiobra } from './maniobras';
import { condicionDe, descansarAgotamiento } from './condiciones';
import { empujeDeTexto } from './empuje';
import { fichaDeActor } from './fichas';
import { piesEntre } from './apuntar';
import { incapaz } from './pruebasActor';
import { darEspacio, gastarEspacio, gastarPacto, opcionesLanzamiento } from './conjuros';
import { espaciosDeObjetos } from './conjurosObjeto';
import { colchon, notaDados, reponerGuarda } from './guardas';
import { filaDeTabla } from './mejorasDeRasgo';
import { crearTirada, estiloDe, parsearFormula, CASEROS, textoCritico, total, type Tirada } from './dados';
import { reglasMesaDe } from './reglasMesa';
import { cambiarEdicion, edicionPj, type Edicion } from './ediciones';
import { mecanicaDe, tiradasDe, prepararTiradaHab, type BonosConjuro } from './habilidades';
import { hoja, type Hoja } from './hoja';
import { magicaDe } from './inspiracionMagica';
import { motaDe } from './mota';
import { infundidosDe, infusionDe, planoDe, quitarInfusion } from './infusiones';
import { dadosGolpeDe, gastarDadoGolpe } from './descanso';
import type { IdCompanero } from './companeros';
import { darAtaques, enTurnoDeCombate, hacerComunes, moverse, pagarOrdenes, turnoDeMas, type ComunDeRasgo } from './economia';
import { cambiarSitio, conInvocada, invocadaDe } from './invocaciones';
import { cambiarPv, estaMuerto } from './personajes';
import { temporalesGanados } from './pasivasDote';
import { danoFuria } from './golpesDeRasgo';
import { rasgoDe } from './pasivasNivel';
import { clasesDeRegla, ATAQUE_TEMERARIO, conArmaduraPesada, FURIA, nivelTotal, nuevoId, primerNombre } from './reglas';
import type { AccionPagada, Caracteristica, DetalleCondicion, Duracion, EfectoTemporal, Empuje, Estado, HabilidadPj, InvocaDe, Personaje, PlantillaEfecto, Tamano, TarjetaLanzamiento } from './tipos';
import { TAMANOS } from './agarres';
import { aplicarEfecto, HORA, MINUTO, quitarEfecto, quitarEfectosSi, terminarConcentracion } from './uso';
import { marcaUsado, ventaja } from './piezasRasgo';
import { norm } from './texto';
import { escalarDadosRaza, separarUsosRaza, usosPorCompetenciaDe, usosRazaDe } from './usosRaza';
import { actorDe, ajustarDano, cambiarCondicionesActor, danarActor, esActor, instancia, plantillaDe } from './actor';
import type { Actor } from './actor';
import { desafioNumero } from './fichaCriatura';
import { ventajaContraCondicion } from './resistenciaMagica';
import { tirarSalvacion, alSuperarDe } from './salvaciones';
import { salvacionesPedidas, type Consecuencia } from './salvacionesPendientes';
import { motivoTipo, motivoTipos, type TipoCriatura } from './tiposCriatura';
import { conTurno } from './turnos';
import { sinRasgosPropios } from './transformaciones';
import type { GolpeObjetivo, ObjetivoMod, ResultadoObjetivo, SalvacionTirada } from './tipos';

export type IdReceta = 'caparazon' | 'imposicion' | 'segundo-aliento' | 'oleada' | 'furia' | 'curacion' | 'castigo' | 'inspiracion' | 'canalizar' | 'furtivo' | 'ki' | 'hechiceria' | 'superioridad' | 'disparo-arcano' | 'revelacion' | 'temerario' | 'forma-salvaje' | 'circulo' | 'texto' | 'reserva' | 'infundir';

/** Sobre quién: un aliado (o sí mismo), solo sobre sí, otro que no sea él, o un enemigo (lo aplica la mesa). */
export type AlcanceRasgo = 'aliado' | 'yo' | 'otro' | 'enemigo';

/** Una de las cosas que permite hacer un rasgo con varios usos: Ráfaga de golpes, Chispa divina, crear un espacio… */
export interface OpcionRasgo {
  id: string;
  texto: string;
  lema: string;
  /** Lo que gasta de la reserva; sin él, uno. */
  coste?: number;
  /** Se gastan los puntos que se elijan (Metamagia). */
  libre?: boolean;
  objetivos?: AlcanceRasgo;
  dados?: string;
  /** `otra`: un dado que no cura ni daña (se suma al ataque, a la CA, a una prueba: maniobras). */
  tipoDados?: 'curacion' | 'dano' | 'otra';
  etiqueta?: string;
  salvacion?: { car: Caracteristica; cd?: number; exito?: string };
  pendiente?: string;
  /** Lo que sale en los dados es la fila de la tabla que lleva dentro el texto del rasgo: la tarjeta la enseña. */
  tabla?: true;
  /** Mueve su ficha hasta estos pies, sin gastar movimiento ni dar ataques de oportunidad. */
  mueve?: number;
  /** Empuja o atrae: a quien falla la salvación o, sin ella (`marca`), a quien se elija. Sin él, se lee de su texto (empuje.ts). */
  empuje?: Empuje;
  /** Teletransporta hasta estos pies a cada aliado elegido: su casilla se elige en el mapa. */
  teleporta?: number;
  /** Se cambia de sitio con quien elige o con su familiar, si está a estos pies como mucho. */
  cambiaSitio?: { hasta: number; con?: 'familiar' };
  /** Da una acción común ya pagada, que se abre en el mapa al usarlo (Shield Master de 2014: Empujar). */
  pide?: AccionPagada;
  /** Quita un nivel de agotamiento a cada uno. */
  quitaAgotamiento?: true;
  /** Los PV temporales son para quien lo usa, y el enemigo elegido recibe este daño: lo mismo, sin lo que suma `dadoGolpe.mas`. */
  tambienDana?: string;
  /** Al recibir daño, quien falló repite la salvación o se libra (Dragon Fear). */
  alDano?: 'salva' | 'acaba';
  /** Crear: los puntos vuelven a dar un espacio gastado. Convertir: un espacio se vuelve puntos. */
  accion?: 'crear' | 'convertir';
  nivelEspacio?: number;
  /** El efecto que deja en el objetivo (la constelación de la Forma estelar) y cómo lo cuenta la tarjeta. */
  efecto?: PlantillaEfecto;
  cambio?: string;
  /** Efectos suyos que acaban al ponerlo (la constelación anterior). */
  sustituye?: string[];
  /** Con otro objetivo, el efecto también se lo pone a sí mismo. */
  tambienYo?: boolean;
  /** Además de lo que hace a un enemigo, esto queda en quien lo usa; `suma`: lo que ha salido en los dados (la CA de Defensive Flourish). */
  efectoMio?: { plantilla: PlantillaEfecto; suma?: ObjetivoMod };
  /** Nombre (como en la wiki de BG3) del que sale su icono: con él, las opciones se eligen en cartas. */
  icono?: string;
  /** No gasta la acción del rasgo (cambiar de constelación, curar con el Cáliz). */
  sinAccion?: boolean;
  /** No cuesta lo del rasgo, sino esto: mirar por la prenda es una acción, y crearla, una adicional (Eerie Token). */
  recurso?: 'accion' | 'adicional' | 'reaccion';
  /** Se paga con un espacio de conjuro (Compañero salvaje de 2024). */
  conEspacio?: boolean;
  /** Contra enemigos con salvación: a todos los que quiera, no a uno. */
  varias?: boolean;
  /** Sale de quien lo usa y se apunta en el mapa (el aliento: un cono de 15 pies, una línea de 30). */
  area?: Area;
  /** A cuántas criaturas como mucho (Fey Step de otoño: dos). */
  maxCriaturas?: number;
  /** Alcanza a quienes tenga a estos pies: salen ya marcados. `soloContrarios`: sin los de su bando. */
  radio?: number;
  soloContrarios?: true;
  /** Con `libre`: un dado por cada punto que gasta (la Luz sanadora: «d6»), y cuántos caben como mucho. */
  dadoPorPunto?: string;
  tope?: number;
  /** Lo que sale en los dados son PV temporales para el objetivo. */
  temporales?: boolean;
  /** La condición que deja en quien falla la salvación. */
  condicion?: string;
  /** Esa condición, solo a quien sea de este tamaño o menor (Eldritch Smite: Enorme). */
  condicionHasta?: Tamano;
  /** El texto del rasgo que cuenta lo que hace, para la tarjeta (recetaTexto.ts). */
  descripcion?: string;
  /** Contra un enemigo sin salvación: el efecto se lo lleva él (Maldición del filo). */
  marca?: true;
  /** Los dados tirados se restan a esto en quien lleva la marca (Palabras inquietantes: a su salvación). */
  resta?: ObjetivoMod;
  /** A cuántos aliados como mucho, elegidos a la vez. */
  varios?: number;
  /** Al volver a usarlo, el que puso antes acaba. */
  unico?: boolean;
  /** Los PV temporales son el doble de lo que salga (Manto de inspiración de 2024). */
  doble?: true;
  /** Con un espacio, repone su Arcane Ward el doble del nivel («repone»); o deja un escudo de tantos d8 como puntos gaste. */
  guarda?: 'repone' | 'dados';
  /** Condición que gana quien lo usa mientras dure el efecto (Invisible), y cuándo acaba antes. */
  condicionYo?: string;
  acabaAl?: EfectoTemporal['acabaAl'];
  /** Efecto que le queda a quien falla, cuánto le dura la condición y si repite la salvación al final de sus turnos. */
  efectoFallo?: PlantillaEfecto;
  duracionFallo?: Duracion;
  repiteSalvacion?: true;
  /** Solo afecta a criaturas de estos tipos. */
  soloTipos?: TipoCriatura[];
  /** Lo que recupera: espacios gastados (sus niveles), espacios de pacto o puntos de otro rasgo. */
  repone?: Reposicion;
  /** Por qué esta opción no se puede usar ahora. */
  bloqueo?: string;
  /** Lo que hace a la vez con esa acción: correr, retirarse, esquivar (Paso del viento, Adrenaline Rush). Solo cuenta en combate. */
  comunes?: ComunDeRasgo[];
  /** Lo que sale en los dados se suma a esto en el efecto que deja (Evasive Footwork: a su CA). */
  suma?: ObjetivoMod;
  /** Los dados son un dado de golpe suyo, o de a quien se lo hace, y lo gasta (Durable, Healer de 2024); `mas`, lo que se suma. */
  dadoGolpe?: { de: 'yo' | 'objetivo'; mas?: number; /** Cuántos gasta a la vez, del mismo tipo; sin él, uno. */ n?: number };
  /** Condiciones que quita al objetivo (Boon of Speed: Agarrado). */
  quita?: string[];
  /** Quien lo usa recupera el daño que hace (Baleful Scion). */
  drena?: true;
  /** Suma a la cura el nivel de quien la recibe: sus dados de golpe (Healer de 2014). */
  masNivelObjetivo?: true;
  /** Solo a quien está a 0 PV (estabilizar con Healer de 2014). */
  soloCaidos?: true;
  /** Gasta pies de movimiento de este turno (Portal Jumper). */
  gastaPies?: number;
  /** Ataques que da: los siguientes que haga no gastan la acción de Atacar (Polearm Master, Ráfaga de golpes). */
  ataques?: number;
  /** Va en lugar de uno de esos ataques (una cura en la Ráfaga de golpes): lo gasta. */
  gastaSuelto?: true;
  /** Da un turno entero ya (Strength before Death). */
  turnoDeMas?: true;
  /** Dice las resistencias, inmunidades y vulnerabilidades de a quien marca, y se quedan escritas en la marca (Hunter's Sense). */
  revela?: true;
  /** Acaba con ese efecto de conjuro (Cleansing Touch). */
  acaba?: { de: string; efectoId: string };
  /** [2014] Destroy Undead: quien falla con este valor de desafío o menos queda destruido. */
  destruye?: number;
  /** Cura esa parte de los PV máximos de quien elija: 1, todos (Panacea). */
  curaParte?: number;
  /** Devuelve la vida a un muerto (Hand of Ultimate Mercy). */
  resucita?: true;
  /** Trae un compañero (companeros.ts): se elige su ficha y va en el efecto que deja. */
  trae?: IdCompanero;
  /** Con `conEspacio`: el nivel mínimo del espacio. */
  espacioMin?: number;
  /** Quien supera la salvación recibe igual el daño: solo se libra de lo demás (las maniobras). */
  exitoConDano?: true;
  /**
   * Además de los usos del rasgo, esta opción solo se puede una vez por turno (en combate) o por descanso: deja una marca
   * hasta entonces y mientras está bloqueada (la infusión de Gift of the Chromatic Dragon, que es aparte de su reacción).
   */
  unaVez?: 'turno' | 'corto' | 'largo';
  /** Varias opciones que gastan la misma vez (deshacer uno u otro de sus objetos): el nombre de esa marca, en lugar del de la opción. */
  mismaVez?: string;
  /** Lo que les pasa a objetos que ha creado o infundido: desaparecen o acaban, o recuperan tantas cargas como el nivel del espacio. */
  objetos?: { ids: string[]; hace: 'acabar' | 'cargar' };
}


export interface Reposicion { espacios?: number[]; pacto?: number; puntos?: { habilidadId: string; n: number }; /** PV de su Arcane Ward. */ guarda?: number }

export interface RecetaRasgo {
  id: IdReceta;
  /** Se elige a quién, o siempre sobre quien lo usa. */
  objetivos: AlcanceRasgo;
  /** Lo que hace, en una línea, con los números de este personaje. */
  lema: string;
  /** Sus usos o su reserva según el nivel; null si no depende del nivel o no se sabe. */
  usos: { max: number; recarga: string } | null;
  /** El botón solo gasta y deja su texto: si la app lo resuelve en otro sitio, lo cuenta `lemaDeRasgo` (misReacciones.ts). */
  soloTexto?: true;
  /** Se gastan los puntos que se elijan, y cada uno cura 1 PV. */
  reserva?: boolean;
  /** Cómo se llama lo que gasta en la tarjeta; sin él, la tarjeta no lo cuenta. */
  unidad?: string;
  /** Los dados que tira; de curación si no se dice otra cosa. */
  dados?: string;
  tipoDados?: 'curacion' | 'dano';
  etiqueta?: string;
  /** Puntos que cuesta quitar Envenenado; sin él, no puede. */
  costeVeneno?: number;
  efecto?: PlantillaEfecto;
  /** Otro efecto para quien lo usa, con su propia duración (Ataque temerario de 2014: la ventaja, solo este turno). */
  efectoYo?: PlantillaEfecto;
  /** Lo que cuenta la tarjeta de quien recibe el efecto; sin él, el lema. */
  cambio?: string;
  /** No gasta nada, aunque la ficha le haya puesto un contador. */
  sinUso?: boolean;
  /** Gasta un espacio y sus dados dependen de su nivel. `gratis`: en 2024 se puede una vez por descanso largo sin espacio. */
  castigo?: { tope: number | null; gratis: boolean; /** Solo vale un espacio de pacto (Eldritch Smite). */ pacto?: true };
  /** El daño se dobla si el ataque fue crítico. */
  critico?: boolean;
  /** Dados de más contra cierto tipo de enemigo. */
  extra?: { texto: string; dados: string };
  /** Dados que se pueden dejar de tirar para pagar otra cosa (Golpe astuto). */
  menosDados?: { max: number; texto: string };
  opciones?: OpcionRasgo[];
  /** Se paga con usos de Forma salvaje: los que le quedan (recetasCirculo.ts). */
  pagaForma?: number;
  /** Se paga con los usos de otro rasgo (Canalizar divinidad, Inspiración bárdica, ki…): cuál, cuánto y lo que le queda. */
  paga?: { habilidadId: string; coste: number; quedan: number; max: number; recarga: string; unidad: string; /** Los suyos se han acabado: paga para volver a usarlo. */ enVezDeUso?: true };
  /** PV temporales que da a quien lo usa. */
  temporales?: number;
  /** Además del daño, estos dados curan a quien se elija (Ayuda de la tierra). */
  cura?: string;
  /** El efecto que tiene activo, para poder terminarlo. */
  activo?: { id: string; nombre: string };
  /** Por qué no se puede usar ahora. */
  bloqueo?: string;
}

/** El efecto del tortle metido en su caparazón. */
const CAPARAZON = 'Dentro del caparazón';

const nivelDe = (p: Personaje, clase: RegExp) => clasesDeRegla(p).reduce((n, c) => (clase.test(norm(c.clase)) ? n + c.nivel : n), 0);

const PALADIN = /paladin/;
const GUERRERO = /guerrero|fighter/;
const BARBARO = /barbaro|barbarian/;
const BARDO = /bardo|bard\b/;
const CLERIGO = /clerig|cleric/;
const PICARO = /picaro|rogue/;
const MONJE = /monje|monk/;
const HECHICERO = /hechicer|sorcer/;

/** [5.5e] El descanso corto devuelve un uso y el largo, todos (uso.ts lee el «recupera 1»). */
const CORTO_DEVUELVE_UNO = 'Descanso corto (recupera 1)';

const conMod = (dados: string, mod: number) => (mod ? `${dados}${mod > 0 ? '+' : ''}${mod}` : dados);
/** Suma dados a una fórmula sencilla («3d8» +1 = «4d8»). */
const sumarDados = (f: string, n: number) => f.replace(/^(\d+)d/, (_, x: string) => `${Number(x) + n}d`);

/** [5e] Castigo divino: 2d8 con un espacio de nivel 1 y 1d8 más por nivel. En 2014, hasta 5d8 (sin contar el extra). */
const dadosCastigo = (nivel: number, tope: number | null) => `${tope == null ? nivel + 1 : Math.min(tope, nivel + 1)}d8`;

/** [5e] CD de un rasgo de clase: 8 + competencia + la característica. */
const cdCar = (hj: Hoja, car: Caracteristica) => 8 + hj.competencia.total + hj.mod[car];

/** [5e] Usos de Furia por nivel de bárbaro; el nivel 20 de 2014 es ilimitado y se deja en 99. */
function usosFuria(n: number, ed: Edicion) {
  if (n >= 20 && ed === '2014') return 99;
  return n >= 17 ? 6 : n >= 12 ? 5 : n >= 6 ? 4 : n >= 3 ? 3 : 2;
}

/** [5e] La Furia suma daño solo con Fuerza: en 2014, cuerpo a cuerpo; en 2024, cualquier ataque (también lanzando). */
function furia(n: number, ed: Edicion): PlantillaEfecto {
  return {
    nombre: FURIA,
    duracion: { tipo: 'tiempo', segundos: 60 },
    modificadores: [
      { objetivo: ed === '2014' ? 'dano:cac:fue' : 'dano:fue', valor: danoFuria(n) },
      { objetivo: 'resistencia', texto: 'contundente' }, { objetivo: 'resistencia', texto: 'perforante' }, { objetivo: 'resistencia', texto: 'cortante' },
      { objetivo: 'ventaja', texto: 'pruebas y salvaciones de Fuerza' },
    ],
  };
}

/** [5e] Canalizar divinidad: las opciones comunes de clérigo y paladín, más la de cada subclase. */
function recetaCanalizar(e: Estado, p: Personaje, ed: Edicion): RecetaRasgo {
  const cl = nivelDe(p, CLERIGO), pa = nivelDe(p, PALADIN);
  const max = usosCanalizar(cl, pa, ed);
  const hj = hoja(e, p);
  const cd = hj.conjuros?.cd.total ?? cdCar(hj, cl ? 'sab' : 'car');
  const sab = hj.mod.sab;
  const opciones: OpcionRasgo[] = [];
  if (cl && ed === '2024') {
    const n = cl >= 18 ? 4 : cl >= 13 ? 3 : cl >= 7 ? 2 : 1;
    const dados = conMod(`${n}d8`, sab);
    opciones.push(
      { id: 'chispa-cura', texto: 'Chispa divina: curar', lema: `Cura ${dados} a quien elijas`, objetivos: 'aliado', dados, tipoDados: 'curacion' },
      { id: 'chispa-dano', texto: 'Chispa divina: dañar', lema: `${dados} de daño radiante o necrótico`, objetivos: 'enemigo', dados, tipoDados: 'dano', etiqueta: 'radiante o necrótico', salvacion: { car: 'con', cd, exito: 'mitad de daño' } },
    );
  }
  if (cl) {
    const abrasa = ed === '2024' && cl >= 5;
    const vd = cl >= 17 ? 4 : cl >= 14 ? 3 : cl >= 11 ? 2 : cl >= 8 ? 1 : 0.5;
    opciones.push({
      id: 'expulsar', texto: 'Expulsar muertos vivientes', lema: 'Los muertos vivientes a 30 pies salvan o huyen durante 1 minuto', objetivos: 'enemigo',
      salvacion: { car: 'sab', cd, exito: 'no le afecta' },
      ...(abrasa ? { dados: `${Math.max(1, sab)}d8`, tipoDados: 'dano' as const, etiqueta: 'radiante' } : {}),
      ...(cl >= 5 && ed === '2014' ? { destruye: vd } : {}),
      pendiente: abrasa ? 'quien falla, huye y recibe ese daño.' : cl >= 5 && ed === '2014' ? `quien falla, huye durante 1 minuto; con VD ${vd === 0.5 ? '½' : vd} o menos, queda destruido.` : 'quien falla, huye durante 1 minuto.',
    });
  }
  if (pa && ed === '2024') {
    opciones.push({ id: 'sentido', texto: 'Sentido divino', lema: 'Durante 10 minutos, sabes dónde hay celestiales, infernales y muertos vivientes a 60 pies', objetivos: 'yo' });
  }
  opciones.push({ id: 'subclase', texto: 'De tu subclase', lema: 'Gasta un uso; lo que hace está en el texto del rasgo', objetivos: 'yo' });
  return {
    id: 'canalizar', objetivos: 'yo', unidad: 'usos', opciones,
    lema: `Una de sus opciones${ed === '2024' ? '; un descanso corto devuelve un uso y uno largo, todos' : ''}`,
    usos: max ? { max, recarga: ed === '2014' ? 'Descanso corto' : CORTO_DEVUELVE_UNO } : null,
  };
}

/** [5e] Puntos de ki (2014) o de concentración (2024): los usos básicos del monje y cualquier otro gasto. */
function recetaKi(e: Estado, p: Personaje, ed: Edicion): RecetaRasgo {
  const n = nivelDe(p, MONJE);
  const cd = cdCar(hoja(e, p), 'sab');
  const opciones: OpcionRasgo[] = ed === '2014' ? [
    { id: 'rafaga', texto: 'Ráfaga de golpes', lema: 'Tras atacar, dos golpes sin armas como acción adicional', objetivos: 'yo', ataques: 2 },
    { id: 'paciente', texto: 'Defensa paciente', lema: 'Esquivar como acción adicional', objetivos: 'yo', comunes: ['esquivar'] },
    { id: 'viento', texto: 'Paso del viento: correr', lema: 'Correr como acción adicional, y salta el doble este turno', objetivos: 'yo', comunes: ['correr'] },
    { id: 'viento-retirarse', texto: 'Paso del viento: retirarse', lema: 'Retirarse como acción adicional, y salta el doble este turno', objetivos: 'yo', comunes: ['retirarse'] },
  ] : [
    { id: 'rafaga', texto: 'Ráfaga de golpes', lema: `${n >= 10 ? 'Tres' : 'Dos'} golpes sin armas como acción adicional`, objetivos: 'yo', ataques: n >= 10 ? 3 : 2 },
    { id: 'paciente', texto: 'Defensa paciente', lema: `Retirarse y esquivar como acción adicional${n >= 10 ? ', y PV temporales' : ''}`, objetivos: 'yo', comunes: ['retirarse', 'esquivar'],
      // [2024] Heightened Focus: «Temporary Hit Points equal to two rolls of your Martial Arts die»
      ...(n >= 10 ? { dados: `2${dadoMonje(n, ed).replace(/^1/, '')}`, tipoDados: 'otra' as const, temporales: true, etiqueta: 'PV temporales' } : {}) },
    { id: 'viento', texto: 'Paso del viento', lema: 'Retirarse y correr como acción adicional, y salta el doble este turno', objetivos: 'yo', comunes: ['retirarse', 'correr'] },
  ];
  if (n >= 5) {
    opciones.push({
      id: 'aturdidor', texto: 'Golpe aturdidor', objetivos: 'enemigo',
      lema: ed === '2014' ? 'Al acertar cuerpo a cuerpo, salva o queda aturdido hasta el final de tu siguiente turno' : 'Una vez por turno, al acertar: salva o queda aturdido hasta el inicio de tu siguiente turno',
      salvacion: { car: 'con', cd, exito: ed === '2014' ? 'no le afecta' : 'su velocidad baja a la mitad y tu siguiente ataque contra él tiene ventaja' },
      condicion: 'Aturdido', duracionFallo: { tipo: 'turno', momento: ed === '2014' ? 'fin' : 'inicio', de: p.id },
    });
  }
  // [2024, Warrior of the Mystic Arts] Mystic Focus: espacios por puntos cuando quiera, y puntos por un espacio gastado al descansar
  if ((p.habilidades ?? []).some((x) => !x.conjuro && norm(x.nombre) === 'mystic focus')) {
    opciones.push({ id: 'convertir', texto: 'Espacio en foco', lema: 'Sin gastar acción: un espacio devuelve tantos puntos gastados como su nivel', objetivos: 'yo', accion: 'convertir', sinAccion: true });
    for (const [i, [coste, desde]] of ([[2, 6], [3, 7], [5, 13], [6, 19]] as const).entries()) {
      if (n >= desde) opciones.push({
        id: `crear-${i + 1}`, texto: `Recuperar espacio ${i + 1}`, lema: `Al terminar un descanso corto o al usar Uncanny Metabolism: ${coste} puntos devuelven un espacio de nivel ${i + 1}`,
        objetivos: 'yo', coste, accion: 'crear', nivelEspacio: i + 1, sinAccion: true, ...(p.espaciosUsados?.[i] ? {} : { bloqueo: `No ha gastado ningún espacio de nivel ${i + 1}` }),
      });
    }
  }
  opciones.push({ id: 'otro', texto: 'Otro gasto', lema: 'Gasta los puntos que elijas', objetivos: 'yo', libre: true });
  return {
    id: 'ki', objetivos: 'yo', unidad: 'puntos', opciones,
    lema: `Una acción del monje; la CD es ${cd}`,
    usos: n >= 2 ? { max: n, recarga: 'Descanso corto' } : null,
  };
}

/**
 * [5e, las dos ediciones] Superioridad en combate del Maestro de batalla: los dados de superioridad como reserva y cada
 * maniobra que tiene como opción, leída de su texto (maniobras.ts). CD de las maniobras: 8 + competencia + FUE o DES.
 */
function recetaSuperioridad(e: Estado, p: Personaje, suelto = false): RecetaRasgo {
  const n = nivelDe(p, GUERRERO);
  // Martial Adept y Superior Technique: un dado aparte, siempre d6
  const dado = suelto ? '1d6' : dadoSuperioridad(n);
  const hj = hoja(e, p);
  const cd = Math.max(cdCar(hj, 'fue'), cdCar(hj, 'des'));
  const opciones: OpcionRasgo[] = (p.habilidades ?? []).filter(esManiobra).map((m) => {
    const l = leerManiobra(m.descripcion ?? '');
    const salv = l.salvacion ? { salvacion: { car: l.salvacion, cd, exito: 'no le afecta' }, ...(l.alFallar ? { pendiente: `si falla: ${l.alFallar}` } : {}) } : {};
    return {
      id: m.id, texto: m.nombre, objetivos: l.objetivos, dados: dado, tipoDados: l.dado,
      lema: `${l.dado === 'dano' ? `Suma ${dado} al daño` : `Tira ${dado} y súmalo donde dice la maniobra`}${l.salvacion ? `; salvación de ${ABREV_CAR[l.salvacion]} CD ${cd}` : ''}`,
      ...salv, ...parcheDeRasgo(e, p, m, dado),
    };
  });
  opciones.push({ id: 'otra', texto: 'Otra maniobra', lema: `Gasta un dado de superioridad (${dado})`, objetivos: 'yo', dados: dado, tipoDados: 'otra' });
  return {
    id: 'superioridad', objetivos: 'enemigo', unidad: 'dados', opciones,
    lema: `Dados de superioridad de ${dado.slice(1)}; CD de las maniobras ${cd}`,
    usos: suelto ? { max: 1, recarga: 'Descanso corto' } : n >= 3 ? { max: dadosSuperioridad(n), recarga: 'Descanso corto' } : null,
  };
}

/** Disparo arcano del Arquero arcano (disparosArcanos.ts): sus usos por edición y cada opción que tiene, con su daño y su salvación. */
function recetaDisparo(e: Estado, p: Personaje, ed: Edicion): RecetaRasgo {
  const n = nivelDe(p, GUERRERO);
  const hj = hoja(e, p);
  const cd = cdCar(hj, 'int');
  const opciones: OpcionRasgo[] = (p.habilidades ?? []).filter(esOpcionDisparo).map((o) => {
    const l = leerDisparo(o.descripcion ?? '', ed, n);
    return {
      id: o.id, texto: o.nombre, objetivos: 'enemigo' as const,
      ...(l.dados ? { dados: l.dados, tipoDados: 'dano' as const, ...(l.tipoDano ? { etiqueta: l.tipoDano } : {}) } : {}),
      ...(l.salvacion ? { salvacion: { car: l.salvacion, cd, exito: l.mitad ? 'mitad de daño' : 'no le afecta' }, ...(l.alFallar ? { pendiente: `si falla: ${l.alFallar}` } : {}) } : {}),
      // Banishing Arrow: desaparece hasta el final de su próximo turno y vuelve solo a su sitio
      ...(/^banishing /i.test(o.nombre.trim()) ? { marca: true as const, condicion: 'Incapacitado', duracionFallo: { tipo: 'turno' as const, momento: 'fin' as const }, efecto: { nombre: o.nombre, duracion: { tipo: 'turno' as const, momento: 'fin' as const }, lanzadorId: p.id, fuera: true as const, modificadores: [{ objetivo: 'nota' as const, texto: 'En el Feywild: fuera del mapa hasta entonces' }] } } : {}),
      lema: [l.dados ? `${l.dados}${l.tipoDano ? ` ${l.tipoDano}` : ''} de más` : '', l.salvacion ? `salvación de ${ABREV_CAR[l.salvacion]} CD ${cd}` : ''].filter(Boolean).join('; ') || 'Lo que dice la opción',
    };
  });
  return {
    id: 'disparo-arcano', objetivos: 'enemigo', unidad: 'usos', opciones,
    lema: `Una vez por turno, al acertar con un arco${ed === '2024' ? ` (dado de disparo ${dadoDisparo2024(n)})` : ''}; CD ${cd}`,
    usos: n >= 3 ? { max: usosDisparo(ed, hj.mod.int), recarga: 'Descanso corto' } : null,
  };
}

/** [5e] Coste en puntos de crear un espacio de nivel 1 a 5; es igual en las dos ediciones. */
const COSTE_ESPACIO = [2, 3, 5, 6, 7];
/** [5e] Nivel de hechicero que hace falta para crear un espacio de nivel 1 a 5 (la misma tabla en las dos ediciones). */
const NIVEL_CREAR = [2, 3, 5, 7, 9];

/** [5e] Puntos de hechicería: crear espacios, convertirlos en puntos y la metamagia. */
function recetaHechiceria(p: Personaje, ed: Edicion): RecetaRasgo {
  const n = nivelDe(p, HECHICERO);
  const opciones: OpcionRasgo[] = [
    // Cada metamagia que conoce, con lo que cuesta (disparosArcanos.ts, costeMetamagia); lo que hace al conjuro, la mesa
    ...(p.habilidades ?? []).filter(esMetamagia).map((m): OpcionRasgo => {
      const coste = costeMetamagia(m.descripcion ?? '');
      return coste ? { id: m.id, texto: m.nombre, lema: `Gasta ${coste} ${coste === 1 ? 'punto' : 'puntos'}`, objetivos: 'yo', coste }
        : { id: m.id, texto: m.nombre, lema: 'Gasta tantos puntos como el nivel del conjuro (1 un truco)', objetivos: 'yo', libre: true };
    }),
    { id: 'metamagia', texto: 'Metamagia u otro gasto', lema: 'Gasta los puntos que elijas', objetivos: 'yo', libre: true },
    // Si tiene uno de ese nivel gastado, lo recupera; si no, crea uno de más que se va con el descanso largo
    ...COSTE_ESPACIO.flatMap((coste, i) => (n >= NIVEL_CREAR[i] ? [{
      id: `crear-${i + 1}`, texto: `Crear espacio ${i + 1}`, lema: `Acción adicional: ${coste} puntos crean un espacio de nivel ${i + 1} (se va con el descanso largo)`,
      objetivos: 'yo' as const, coste, accion: 'crear' as const, nivelEspacio: i + 1,
    }] : [])),
    { id: 'convertir', texto: 'Espacio en puntos', lema: `${ed === '2014' ? 'Acción adicional' : 'Sin gastar acción'}: un espacio da tantos puntos como su nivel`, objetivos: 'yo', accion: 'convertir' },
  ];
  return {
    id: 'hechiceria', objetivos: 'yo', unidad: 'puntos', opciones,
    lema: 'Metamagia, crear espacios o convertirlos en puntos',
    usos: n >= 2 ? { max: n, recarga: 'Descanso largo' } : null,
  };
}

/** La receta de ese rasgo para ese personaje, o null si se usa a mano (o la campaña no quiere automatización). */
export function recetaDe(e: Estado, p: Personaje, h: HabilidadPj): RecetaRasgo | null {
  if (h.conjuro || !automatico(e, 'recetas')) return null;
  if (h.casero) return recetaCasera(e, p, h, recetaDe);
  if (esSubidaDeOtro(h, p.habilidades)) return null;
  // Los rasgos de clase son del personaje: cuentan con su edición (si no la trae, la de la campaña)
  const ed = edicionPj(e, p);
  const nombre = norm(h.nombre);
  // Se pone en un objeto al terminar un descanso largo: tiene su ventana (ui/Infundir.tsx)
  const inf = infusionDe(h);
  if (inf) return { id: 'infundir', objetivos: 'yo', lema: `Al terminar un descanso largo, en ${inf.en} sin magia`, usos: null, sinUso: true };
  const plano = planoDe(h);
  if (plano) return { id: 'infundir', objetivos: 'yo', lema: `Al terminar un descanso largo, hace ${plano.objeto}`, usos: null, sinUso: true };
  if (nombre.startsWith('imposicion de manos') || nombre.startsWith('lay on hands')) {
    const n = nivelDe(p, PALADIN);
    return {
      id: 'imposicion', objetivos: 'aliado', reserva: true, unidad: 'puntos',
      lema: 'Cada punto de la reserva cura 1 PV a quien elijas',
      usos: n ? { max: 5 * n, recarga: 'Descanso largo' } : null,
      // [5e] Quitar Envenenado por 5 puntos es parte del rasgo en las dos ediciones (en 2024 Toque restaurador añade otras condiciones)
      costeVeneno: 5,
    };
  }
  // [2024] «You must expend 5 Hit Points from the healing pool of Lay On Hands for each of these conditions»
  if (nombre === 'restoring touch') {
    const manos = p.habilidades?.find((x) => !x.conjuro && /^(?:imposicion de manos|lay on hands)/.test(norm(x.nombre)));
    const max = manos?.usosMax ?? 5 * nivelDe(p, PALADIN);
    if (!manos || !max) return null;
    return {
      id: 'texto', objetivos: 'aliado', lema: 'Quita una condición a quien tocas por 5 puntos de Imposición de manos', usos: null,
      paga: { habilidadId: manos.id, quedan: manos.usos ?? max, max, recarga: 'Descanso largo', coste: 5, unidad: 'puntos de Imposición de manos' },
      opciones: ['Cegado', 'Hechizado', 'Ensordecido', 'Asustado', 'Paralizado', 'Aturdido'].map((c) => ({
        id: norm(c), texto: c, objetivos: 'aliado', coste: 5, sinAccion: true, quita: [c], lema: `Deja de estar ${c.toLowerCase()}; va con la misma acción adicional de Imposición de manos`, pendiente: `deja de estar ${c.toLowerCase()}.`,
      })),
    };
  }
  if (nombre.startsWith('segundo aliento') || nombre.startsWith('second wind')) {
    const n = nivelDe(p, GUERRERO) || nivelTotal(p);
    return {
      id: 'segundo-aliento', objetivos: 'yo', dados: `1d10+${n}`,
      lema: `Recupera 1d10 + ${n} PV`,
      usos: ed === '2014' ? { max: 1, recarga: 'Descanso corto' } : { max: n >= 10 ? 4 : n >= 4 ? 3 : 2, recarga: CORTO_DEVUELVE_UNO },
    };
  }
  // [MPMM, Tortle] Se mete en el caparazón con una acción y sale con una adicional; dentro no puede hacer otra cosa
  if (nombre.startsWith('shell defense') || nombre.startsWith('defensa del caparazon')) {
    const dentro = p.efectos?.find((x) => x.nombre === CAPARAZON);
    const base = { id: 'caparazon' as const, objetivos: 'yo' as const, sinUso: true, usos: null };
    if (dentro) {
      const lema = 'Sales del caparazón como acción adicional: vuelves a estar en pie y pierdes el +4 a la CA';
      return { ...base, lema, opciones: [{ id: 'salir', texto: 'Salir del caparazón', lema, objetivos: 'yo', recurso: 'adicional', acaba: { de: p.id, efectoId: dentro.id }, quita: ['Derribado'] }] };
    }
    const lema = '+4 a la CA y ventaja en salvaciones de FUE y CON hasta que salgas; mientras, derribado, velocidad 0, desventaja en salvaciones de DES y sin acciones ni reacciones';
    return {
      ...base, lema,
      opciones: [{
        id: 'entrar', texto: 'Meterse en el caparazón', lema, objetivos: 'yo', condicionYo: 'Derribado', cambio: 'Se mete en el caparazón: +4 a la CA',
        efecto: {
          nombre: CAPARAZON, duracion: { tipo: 'indefinida' },
          modificadores: [
            { objetivo: 'ca', valor: 4 },
            { objetivo: 'ventaja', texto: 'salvaciones de Fuerza y Constitución', aplicaA: ['salv:fue', 'salv:con'] },
            { objetivo: 'desventaja', texto: 'salvaciones de Destreza', aplicaA: ['salv:des'] },
            { objetivo: 'velocidadCero' }, { objetivo: 'acciones', valor: -1 }, { objetivo: 'reacciones', valor: -1 },
            { objetivo: 'nota', texto: 'Solo puede salir, con su acción adicional: pulsa otra vez Shell Defense' },
          ],
        },
      }],
    };
  }
  // [5e] Ataque temerario. [2014] «advantage on melee weapon attack rolls using Strength during this turn, but attack rolls
  // against you have advantage until your next turn»: la ventaja propia, aparte y solo este turno. [2024] «Advantage on
  // attack rolls using Strength until the start of your next turn» (lanzando también), con los ataques contra él igual.
  // Los ataques contra él los mira apuntar.ts por el nombre del efecto.
  if (nombre.startsWith('ataque temerario') || nombre.startsWith('reckless attack')) {
    // [SCAG] Reckless Abandon: «when you use Reckless Attack while raging, you also gain temporary hit points equal to your Constitution modifier»
    const abandono = p.efectos?.some((x) => x.nombre === FURIA) && rasgoDe(p, /^reckless abandon$/);
    const contra = { objetivo: 'nota' as const, texto: 'Los ataques contra ti tienen ventaja hasta el inicio de tu próximo turno' };
    return {
      id: 'temerario', objetivos: 'yo', sinUso: true, usos: null,
      ...(abandono ? { temporales: Math.max(1, hoja(e, p).mod.con) } : {}),
      ...(ed === '2014' ? {
        lema: 'Ventaja en tus ataques cuerpo a cuerpo con Fuerza este turno; los ataques contra ti la tienen hasta tu próximo turno',
        efecto: { nombre: ATAQUE_TEMERARIO, duracion: { tipo: 'turno', momento: 'inicio' }, modificadores: [contra] },
        efectoYo: { nombre: `${ATAQUE_TEMERARIO} (ventaja)`, duracion: { tipo: 'turno', momento: 'fin', enTurno: -1 }, modificadores: [ventaja('ataques cuerpo a cuerpo con Fuerza este turno', 'ataque:cac:fue')] },
      } : {
        lema: 'Ventaja en tus ataques con Fuerza hasta tu próximo turno; los ataques contra ti también la tienen',
        efecto: { nombre: ATAQUE_TEMERARIO, duracion: { tipo: 'turno', momento: 'inicio' }, modificadores: [ventaja('ataques con Fuerza', 'ataque:fue'), contra] },
      }),
    };
  }
  if (esRevelacion(h.nombre)) return recetaRevelacion(e, p, h, ed);
  // [5e] Forma salvaje: se elige la bestia en su ventana (formaSalvaje.ts, la acción `forma-salvaje`); aquí, sus usos
  if (esRasgoForma(h.nombre)) {
    const n = nivelDruida(p);
    // [2024] Sin usos, con Resurgimiento salvaje (nivel 5) y algún espacio, su ventana deja recuperar uno
    const resurge = ed === '2024' && n >= 5 && opcionesLanzamiento(p, 1, [], ed).length > 0;
    return {
      // Transformado, pulsarlo es volver a su forma: no hace falta que le queden usos
      id: 'forma-salvaje', objetivos: 'yo', ...(p.forma || resurge ? { sinUso: true } : {}),
      lema: p.forma ? `Transformado en ${p.forma.ficha.nombre}: pulsa para volver a tu forma (acción adicional)`
        : `Te transformas en una bestia durante ${horasForma(n)} ${horasForma(n) === 1 ? 'hora' : 'horas'}`,
      usos: n >= 2 ? { max: usosForma(n, ed), recarga: recargaForma(ed) } : null,
    };
  }
  if (nombre.startsWith('oleada de accion') || nombre.startsWith('action surge')) {
    // [5e] Una acción más en este turno (economia.ts la cuenta por el modificador `acciones`); en 2024, no para Magia
    const n = nivelDe(p, GUERRERO) || nivelTotal(p);
    return {
      id: 'oleada', objetivos: 'yo',
      efecto: { nombre: 'Oleada de acción', duracion: { tipo: 'turno', momento: 'inicio' }, modificadores: [{ objetivo: 'acciones', valor: 1 }] },
      lema: ed === '2014' ? 'Una acción más en este turno' : 'Una acción más en este turno (salvo para la acción Magia)',
      usos: { max: n >= 17 ? 2 : 1, recarga: 'Descanso corto' },
    };
  }
  if (nombre === 'furia' || nombre === 'rage' || nombre.startsWith('furia ') || /^rage (?!of the (?:wilds|gods)|beyond death)/.test(nombre)) {
    const n = nivelDe(p, BARBARO) || nivelTotal(p);
    // [2024] Vitality of the Tree: «When you activate your Rage, you gain a number of Temporary Hit Points equal to your Barbarian level»
    const arbol = rasgoDe(p, /^vitality of the tree$/);
    return {
      id: 'furia', objetivos: 'yo', efecto: furia(n, ed), ...(arbol ? { temporales: n } : {}),
      lema: `+${danoFuria(n)} al daño ${ed === '2014' ? 'cuerpo a cuerpo con Fuerza' : 'con Fuerza'}, resistencia a golpes físicos y ventaja en Fuerza durante 1 minuto${arbol ? `, y ${n} PV temporales` : ''}. No se puede mantener concentración.`,
      // [5e] En 2024 el descanso corto devuelve un uso
      usos: { max: usosFuria(n, ed), recarga: ed === '2024' ? CORTO_DEVUELVE_UNO : 'Descanso largo' },
    };
  }
  // [2014 y 2024] «Once per turn when you hit a creature with your pact weapon, you can expend a Pact Magic spell slot to deal an extra 1d8 Force
  // damage, plus another 1d8 per level of the spell slot, and you can give the target the Prone condition if it is Huge or smaller»
  if (/(?:^|: )eldritch smite$/.test(nombre)) {
    const una = { objetivos: 'enemigo' as const, marca: true as const, sinAccion: true, unaVez: 'turno' as const, tipoDados: 'dano' as const, etiqueta: 'fuerza' };
    return {
      id: 'castigo', objetivos: 'enemigo', tipoDados: 'dano', etiqueta: 'fuerza', critico: true, castigo: { tope: null, gratis: false, pacto: true }, usos: null,
      lema: 'Una vez por turno, al acertar con el arma del pacto: gasta un espacio de pacto, 1d8 de fuerza y 1d8 más por nivel',
      opciones: [
        { id: 'derribar', texto: 'Con derribo', lema: 'El daño y, si es Enorme o menor, queda derribado', condicion: 'Derribado', condicionHasta: 'enorme', ...una },
        { id: 'dano', texto: 'Solo el daño', lema: 'El daño, y sigue en pie', ...una },
      ],
    };
  }
  if (/^(castigo divino|divine smite|castigo del? paladin|paladin'?s smite)/.test(nombre)) {
    const n = nivelDe(p, PALADIN);
    return {
      id: 'castigo', objetivos: 'enemigo', tipoDados: 'dano', etiqueta: 'radiante', critico: true,
      castigo: { tope: ed === '2014' ? 5 : null, gratis: ed === '2024' && n >= 2 },
      extra: { texto: 'Contra un muerto viviente o infernal (+1d8)', dados: '1d8' },
      lema: ed === '2014'
        ? 'Al acertar cuerpo a cuerpo, gasta un espacio: 2d8 radiante y 1d8 más por nivel, hasta 5d8'
        : 'Acción adicional al acertar cuerpo a cuerpo o sin armas: gasta un espacio, 2d8 radiante y 1d8 más por nivel',
      usos: ed === '2024' && n >= 2 ? { max: 1, recarga: 'Descanso largo' } : null,
    };
  }
  if (nombre.startsWith('inspiracion bardica') || nombre.startsWith('bardic inspiration')) {
    const n = nivelDe(p, BARDO) || nivelTotal(p);
    const dado = `1d${n >= 15 ? 12 : n >= 10 ? 10 : n >= 5 ? 8 : 6}`;
    // [5e] 2014: 10 minutos y una prueba, ataque o salvación. 2024: 1 hora y al fallar una prueba d20
    const texto = ed === '2014' ? `Suma ${dado} a una prueba, ataque o salvación` : `Al fallar una prueba d20, suma ${dado}`;
    return {
      id: 'inspiracion', objetivos: 'otro',
      lema: `Da ${dado} a otra criatura durante ${ed === '2014' ? '10 minutos' : '1 hora'}`, cambio: `Gana ${dado} de inspiración`,
      efecto: { nombre: 'Inspiración bárdica', duracion: { tipo: 'tiempo', segundos: ed === '2014' ? 10 * MINUTO : HORA }, modificadores: [{ objetivo: 'nota', texto }, ...motaDe(e, p), ...magicaDe(p)] },
      usos: nivelDe(p, BARDO) ? { max: Math.max(1, hoja(e, p).mod.car), recarga: n >= 5 ? 'Descanso corto' : 'Descanso largo' } : null,
    };
  }
  // «Channel Divinity: Radiance of the Dawn» no es la reserva, sino una de las cosas que la gastan (recetaTexto.ts)
  if (/^(canalizar divinidad|channel divinity)(?!:)/.test(nombre)) return recetaCanalizar(e, p, ed);
  if (nombre.startsWith('ataque furtivo') || nombre.startsWith('sneak attack')) {
    const n = nivelDe(p, PICARO) || nivelTotal(p);
    const dados = Math.ceil(n / 2);
    return {
      id: 'furtivo', objetivos: 'enemigo', sinUso: true, dados: `${dados}d6`, tipoDados: 'dano', critico: true,
      lema: `Una vez por turno, ${dados}d6 de más con ventaja o un aliado junto al objetivo (arma sutil o a distancia)`,
      // [5.5e] Golpe astuto (nivel 5): se renuncia a dados a cambio de un efecto
      ...(ed === '2024' && n >= 5 ? { menosDados: { max: dados - 1, texto: `Dados que gasta en Golpe astuto (CD ${cdCar(hoja(e, p), 'des')})` } } : {}),
      usos: null,
    };
  }
  // «Concentración» o «Foco» a secas pueden ser otra cosa: solo se reconocen como «Puntos de…»
  if (DUENO.ki.test(nombre)) return recetaKi(e, p, ed);
  if (/^(puntos? de hechiceria|sorcery points?|fuente de magia|font of magic)/.test(nombre)) return recetaHechiceria(p, ed);
  const circulo = recetaCirculo(e, p, h);
  if (circulo) return circulo;
  if (esSuperioridad(h.nombre)) return recetaSuperioridad(e, p);
  if (esDadoSuelto(h.nombre)) return recetaSuperioridad(e, p, true);
  if (esDisparoArcanoRasgo(h.nombre)) return recetaDisparo(e, p, ed);
  const tiradas = tiradasDe(h);
  if (mecanicaDe(h) === 'tirada' && tiradas.length === 1 && tiradas[0].tipo === 'curacion' && parsearFormula(tiradas[0].formula, CASEROS)) {
    return { id: 'curacion', objetivos: 'aliado', dados: tiradas[0].formula, lema: `Cura ${tiradas[0].formula} a quien elijas`, usos: null };
  }
  return recetaTexto(e, p, h, recetaDe);
}

/** Lo que le queda: lo apuntado en la ficha o, en un rasgo sin contador, lo que le da su nivel. */
export function quedanDe(h: HabilidadPj, r: RecetaRasgo): number | null {
  if (r.paga) return r.paga.quedan;
  return r.pagaForma ?? h.usos ?? h.usosMax ?? r.usos?.max ?? null;
}

/** Lo que se sabe de sus defensas. Una criatura «solo de vista» no trae sus datos al navegador del jugador: lo dice el Máster. */
function defensasDe(e: Estado, a: Actor): string[] {
  const ficha = a.tipo === 'personaje' ? undefined : e.instancias?.find((i) => i.id === a.id)?.criaturaId;
  if (ficha && e.bestiario?.find((c) => c.id === ficha)?.acceso === 'limitado') return ['Sus defensas te las dice el Máster'];
  const l = ([['Inmune a', a.inmunidades], ['Resiste', a.resistencias], ['Vulnerable a', a.vulnerabilidades]] as const)
    .filter(([, xs]) => xs.length).map(([que, xs]) => `${que}: ${[...new Set(xs)].join(', ')}`);
  return l.length ? l : ['Sin resistencias, inmunidades ni vulnerabilidades'];
}

/** Si ya no se puede usar por falta de usos. Lo que gasta espacios o no gasta nada no depende del contador. */
export const agotado = (h: HabilidadPj, r: RecetaRasgo) =>
  !r.sinUso && !r.castigo && !r.opciones?.some((o) => o.accion === 'convertir' || o.coste === 0) && (quedanDe(h, r) ?? 1) < (r.id === 'texto' ? Math.min(...(r.opciones ?? [{}]).map((o: { coste?: number }) => o.coste ?? 1)) : 1);

export interface EleccionRasgo {
  personajeId: string;
  habilidadId: string;
  /** A quién; sin él, a quien lo usa. */
  objetivoId?: string;
  /** Puntos de la reserva que se gastan. */
  puntos?: number;
  /** Gasta además lo que cuesta quitar Envenenado. */
  quitarVeneno?: boolean;
  /** Cuál de sus opciones; sin ella, la primera. */
  opcion?: string;
  /** El espacio que gasta; sin él, el más bajo que quede. */
  espacio?: { nivel: number; pacto?: boolean };
  /** Sin gastar espacio (Castigo divino en 2024). */
  gratis?: boolean;
  /** El ataque fue crítico: se doblan los dados. */
  critico?: boolean;
  /** Se aplican los dados de más de `extra`. */
  extra?: boolean;
  /** Dados de menos (`menosDados`). */
  menos?: number;
  /** Contra enemigos con salvación (Golpe aturdidor, Expulsar muertos vivientes…): las criaturas que tiran la suya. */
  criaturas?: string[];
  /** Los demás aliados a los que alcanza, además de `objetivoId` (`varios`). */
  tambien?: string[];
  /** El compañero elegido (`OpcionRasgo.trae`). */
  invoca?: InvocaDe;
  /** Dónde se ha apuntado (`OpcionRasgo.area`): destella en el mapa de todos. */
  estallido?: TarjetaLanzamiento['estallido'];
}

export interface PlanRasgo {
  personajeId: string;
  habilidadId: string;
  nombre: string;
  /** Lo que sale de la reserva; negativo si la llena (un espacio convertido en puntos). */
  gasta: number;
  usosMax?: number;
  recarga?: string;
  objetivoId: string;
  cura: number;
  /** Lo que cura a otro, aparte del daño (Ayuda de la tierra). */
  curaA?: { id: string; n: number };
  /** `gasta` sale de sus usos de Forma salvaje, no de un contador del rasgo. */
  pagaForma?: true;
  temporales?: number;
  sustituye?: string[];
  efectoYo?: EfectoTemporal;
  /** `gasta` sale de los usos de otro rasgo. */
  pagaDe?: { habilidadId: string; max: number; recarga: string };
  /** PV temporales para el objetivo. */
  temporalesA?: number;
  /** Los usos salen de su texto (no de una receta por su nombre): si alguien los cambia a mano, se respetan. */
  usosTexto?: true;
  /** No gasta la acción del rasgo. */
  sinAccion?: true;
  recurso?: OpcionRasgo['recurso'];
  quitaVeneno: boolean;
  efecto?: EfectoTemporal;
  terminaConcentracion: boolean;
  /** Espacio de conjuro que gasta. */
  espacio?: { nivel: number; pacto?: boolean };
  /** Nivel del espacio gastado que recupera. */
  recuperaEspacio?: number;
  /** Sus objetos de artífice que acaban o recuperan cargas. */
  objetos?: { ids: string[]; cargas?: number };
  /** Los demás aliados: lo que le toca a cada uno. */
  aliados?: { id: string; cura?: number; temporales?: number; efecto?: EfectoTemporal }[];
  /** Lo que recupera quien lo usa. */
  repone?: Reposicion;
  /** Al ponerlo, se quita el que ese personaje tuviera puesto en otro. */
  unico?: { nombre: string; lanzadorId: string };
  condicionYo?: { condicion: string; detalle: DetalleCondicion };
  comunes?: ComunDeRasgo[];
  /** El dado de golpe que gasta: de quién y de cuántas caras. */
  dadoGolpe?: { id: string; caras: number; n?: number };
  /** Lo que recuerda que ya lo ha usado (OpcionRasgo.unaVez). */
  usado?: EfectoTemporal;
  quita?: string[];
  quitaAgotamiento?: true;
  /** El familiar con el que se cambia de sitio: su ficha la mueve la ventana del Máster. */
  cambiaCon?: string;
  /** Devuelve la vida al objetivo, que está muerto. */
  resucita?: true;
  /** PV que recupera quien lo usa, por el daño que ha hecho. */
  drena?: number;
  gastaPies?: number;
  ataques?: number;
  gastaSuelto?: true;
  turnoDeMas?: true;
  acaba?: { de: string; efectoId: string };
  /** Los dados que va a tirar, para enseñarlos antes: «3d8 radiante». */
  formula?: string;
  tirada?: Tirada;
  tarjeta: TarjetaLanzamiento;
  texto: string;
  /** Las salvaciones de las criaturas, para enseñarlas en la mesa antes de aplicar. */
  dados?: Tirada[];
  /** Lo que les pasa a las que fallan (o el daño a cada una), ya decidido. */
  criaturas?: { id: string; dano?: number; condicion?: string; detalle?: DetalleCondicion; efecto?: EfectoTemporal }[];
}

export type ResultadoRasgo = { ok: true; plan: PlanRasgo } | { ok: false; motivo: string };

const veneno = (p: Personaje) => p.condiciones.find((c) => condicionDe(c) === 'envenenado');

export const RECURSO_TEXTO = { accion: 'Acción', adicional: 'Acción adicional', reaccion: 'Reacción' };

/** Comprueba la elección y saca los números. `bonos`: para las curaciones que suman el modificador de conjuros. */
export function prepararRasgo(e: Estado, el: EleccionRasgo, bonos: BonosConjuro = {}, generar?: (caras: number) => number): ResultadoRasgo {
  const p = e.personajes.find((x) => x.id === el.personajeId);
  const h = p?.habilidades?.find((x) => x.id === el.habilidadId);
  if (!p || !h) return { ok: false, motivo: 'Ese rasgo ya no está en la ficha' };
  const r = recetaDe(e, p, h);
  if (!r) return { ok: false, motivo: `${h.nombre} se usa a mano` };
  const op = r.opciones ? r.opciones.find((o) => o.id === el.opcion) ?? (el.opcion ? null : r.opciones[0]) : undefined;
  if (op === null) return { ok: false, motivo: `${h.nombre} no tiene esa opción` };
  const noPuede = op?.bloqueo ?? r.bloqueo;
  if (noPuede) return { ok: false, motivo: noPuede };
  if (sinRasgosPropios(p)) return { ok: false, motivo: `Convertido en ${p.forma!.ficha.nombre} no tiene sus rasgos` };
  // [5.5e] Con armadura pesada no se puede entrar en Furia (en 2014 sí, pero no da nada: hoja.ts)
  if (r.id === 'furia' && edicionPj(e, p) === '2024' && conArmaduraPesada(e, p.id)) return { ok: false, motivo: 'No puedes entrar en Furia con armadura pesada' };
  const alcance = op?.objetivos ?? r.objetivos;
  const objetivo = alcance === 'yo' || alcance === 'enemigo' ? p : e.personajes.find((x) => x.id === (el.objetivoId ?? p.id));
  if (!objetivo) return { ok: false, motivo: 'Elige a quién' };
  if (alcance === 'otro' && objetivo.id === p.id) return { ok: false, motivo: 'Tiene que ser otra criatura' };
  // Una marca va a una criatura concreta: sin elegirla, no hay a quién ponérsela
  const marcados = op?.marca ? (el.criaturas ?? []).filter((x) => x !== p.id && esActor(e, x)).slice(0, op.varias ? undefined : 1).flatMap((x) => actorDe(e, x) ?? []) : [];
  const marcado = marcados[0] ?? null;
  if (op?.marca && !marcado) return { ok: false, motivo: 'Elige a la criatura' };
  // Cambiarse de sitio: con quien elige o con su familiar, si los dos están en el mapa y a su alcance
  const familiar = op?.cambiaSitio?.con === 'familiar' ? p.efectos?.find((x) => x.invoca && /familiar/.test(norm(x.nombre))) : undefined;
  const cambiaCon = op?.cambiaSitio ? (op.cambiaSitio.con === 'familiar' ? familiar && invocadaDe(e, familiar.id) : objetivo.id !== p.id ? objetivo.id : undefined) : undefined;
  if (op?.cambiaSitio?.con === 'familiar' && !cambiaCon) return { ok: false, motivo: 'Tu familiar no está en juego' };
  if (cambiaCon) {
    if (!familiar && incapaz(e, cambiaCon)) return { ok: false, motivo: `${primerNombre(objetivo.nombre)} no puede moverse ahora mismo` };
    const f = e.mesa?.activa ? fichaDeActor(e, e.mesa.activa, p.id) : undefined, g = f && fichaDeActor(e, f.escenaId, cambiaCon);
    const pies = f && g ? piesEntre(e, f, g) : 0;
    if (pies > op!.cambiaSitio!.hasta) return { ok: false, motivo: `Está a ${pies} pies: tiene que estar a ${op!.cambiaSitio!.hasta} o menos` };
  }
  if (op?.maxCriaturas && (el.criaturas?.length ?? 0) > op.maxCriaturas) return { ok: false, motivo: `Como mucho, a ${op.maxCriaturas === 1 ? 'una criatura' : `${op.maxCriaturas} criaturas`}` };
  const tambien = op?.varios ? [...new Set(el.tambien ?? [])].filter((id) => id !== objetivo.id && !(alcance === 'otro' && id === p.id)).flatMap((id) => e.personajes.find((x) => x.id === id) ?? []) : [];
  if (op?.varios && tambien.length + 1 > op.varios) return { ok: false, motivo: `Como mucho, a ${op.varios}` };

  if (op?.trae && !el.invoca) return { ok: false, motivo: 'Elige qué compañero traes' };

  const quedan = quedanDe(h, r);
  const gratis = !!el.gratis && !!r.castigo?.gratis;
  const convierte = op?.accion === 'convertir';
  let espacio: PlanRasgo['espacio'];
  if ((r.castigo && !gratis) || convierte || op?.conEspacio) {
    const libres = opcionesLanzamiento(p, op?.espacioMin ?? 1, espaciosDeObjetos(e, p), edicionPj(e, p)).filter((x) => x.pacto || !r.castigo?.pacto);
    const o = el.espacio ? libres.find((x) => x.nivel === el.espacio!.nivel && !!x.pacto === !!el.espacio!.pacto) : libres[0];
    if (!o) return { ok: false, motivo: el.espacio ? `No quedan espacios de nivel ${el.espacio.nivel}` : 'No quedan espacios de conjuro' };
    espacio = { nivel: o.nivel, ...(o.pacto ? { pacto: true } : {}) };
  }
  if (convierte) {
    const max = h.usosMax ?? r.usos?.max;
    if (max == null) return { ok: false, motivo: 'Este personaje no tiene esa reserva' };
    // [2024] Mystic Focus: «regain a number of expended Focus Points equal to the slot's level»: los que le falten
    if (r.id === 'ki') { if ((quedan ?? max) >= max) return { ok: false, motivo: 'No ha gastado puntos de foco' }; }
    else if ((quedan ?? 0) + espacio!.nivel > max) return { ok: false, motivo: `Se pasaría de sus ${max} puntos` };
  }

  const quiereVeneno = !!el.quitarVeneno && r.costeVeneno != null;
  if (quiereVeneno && !veneno(objetivo)) return { ok: false, motivo: `${primerNombre(objetivo.nombre)} no está envenenado` };
  const eligePuntos = !!r.reserva || !!op?.libre;
  const puntos = eligePuntos ? Math.max(0, Math.floor(el.puntos ?? 0)) : 0;
  const gasta = r.sinUso ? 0
    : r.castigo ? (gratis ? 1 : 0)
    : convierte ? -(r.id === 'ki' ? Math.min(espacio!.nivel, (h.usosMax ?? r.usos!.max) - (quedan ?? 0)) : espacio!.nivel)
    : eligePuntos ? puntos + (quiereVeneno ? r.costeVeneno! : 0)
    : quedan == null ? 0 : op?.coste ?? 1;
  if (op?.tope != null && puntos > op.tope) return { ok: false, motivo: `Como mucho, ${op.tope} cada vez` };
  if (eligePuntos && !gasta) return { ok: false, motivo: 'Elige cuántos puntos gastar' };
  if (quedan != null && gasta > quedan) return { ok: false, motivo: quedan ? `Solo quedan ${quedan}` : `${h.nombre}: no quedan usos${h.recarga ? ` (vuelve con un ${h.recarga.toLowerCase()})` : ''}` };

  // Los dados: los de la opción o la receta, los del espacio gastado y lo que se añada o se quite
  const tipoDados = op?.tipoDados ?? r.tipoDados ?? 'curacion';
  const etiqueta = op?.etiqueta ?? r.etiqueta;
  let formula = r.castigo ? dadosCastigo(espacio?.nivel ?? 1, r.castigo.tope) : op?.dadoPorPunto ? (puntos ? `${puntos}${op.dadoPorPunto}` : undefined) : op?.curaParte ? String(Math.floor(hoja(e, objetivo).pvMax.total * op.curaParte)) : op ? op.dados : r.dados;
  let dadoGolpe: PlanRasgo['dadoGolpe'];
  if (op?.dadoGolpe) {
    const paga = op.dadoGolpe.de === 'yo' ? p : objetivo;
    const cuantos = op.dadoGolpe.n ?? 1;
    const g = dadosGolpeDe(paga).find((x) => x.total - x.usados >= cuantos);
    if (!g) return { ok: false, motivo: `${primerNombre(paga.nombre)} no tiene ${cuantos > 1 ? `${cuantos} ` : ''}dados de golpe${cuantos > 1 ? ' iguales' : ''} sin gastar` };
    dadoGolpe = { id: paga.id, caras: g.caras, ...(cuantos > 1 ? { n: cuantos } : {}) };
    formula = conMod(`${cuantos}d${g.caras}`, op.dadoGolpe.mas ?? 0);
  }
  if (formula && el.extra && r.extra) formula = sumarDados(formula, 1);
  if (formula && r.menosDados) formula = sumarDados(formula, -Math.max(0, Math.min(r.menosDados.max, Math.floor(el.menos ?? 0))));
  const curaDados = !!formula && tipoDados === 'curacion';

  const hj = hoja(e, objetivo);
  const falta = Math.max(0, hj.pvMax.total - objetivo.pvActual);
  const cura = (!!r.reserva && puntos > 0) || curaDados;
  if (op?.resucita && !estaMuerto(objetivo)) return { ok: false, motivo: `${primerNombre(objetivo.nombre)} no está muerto` };
  if (op?.soloCaidos && objetivo.pvActual > 0) return { ok: false, motivo: `${primerNombre(objetivo.nombre)} no está a 0 PV` };
  if (cura && estaMuerto(objetivo) && !op?.resucita) return { ok: false, motivo: `${primerNombre(objetivo.nombre)} ha muerto: una curación normal no le hace efecto` };
  if (cura && !falta && !quiereVeneno && r.id !== 'texto') return { ok: false, motivo: `${primerNombre(objetivo.nombre)} ya tiene todos sus PV` };
  const plantilla = op?.efecto ?? r.efecto;
  const cambio = op?.trae && el.invoca ? `Trae: ${el.invoca.cuantas > 1 ? `${el.invoca.cuantas} × ` : ''}${el.invoca.ficha.nombre}` : op?.cambio ?? r.cambio;
  if (plantilla && !op?.marca && !op?.varios && !op?.sustituye?.includes(plantilla.nombre) && objetivo.efectos?.some((x) => x.nombre === plantilla.nombre)) return { ok: false, motivo: `${primerNombre(objetivo.nombre)} ya tiene ${plantilla.nombre}` };

  let tirada: Tirada | undefined;
  // Las dos veces que se tira en una tabla no se suman: cada una es su tirada
  const vecesTabla = op?.tabla ? Number(/^(\d+)d/.exec(formula ?? '')?.[1] ?? 1) : 1;
  const otrasTabla: Tirada[] = [];
  // «PV temporales iguales a tu nivel»: una cantidad fija no tira nada
  const fijo = formula && /^\d+$/.test(formula) ? Number(formula) : undefined;
  if (formula && fijo == null) {
    const prep = prepararTiradaHab(h, { tipo: tipoDados, formula: vecesTabla > 1 ? formula.replace(/^\d+/, '1') : formula, ...(etiqueta ? { etiqueta } : {}), ...(r.id === 'curacion' && tiradasDe(h)[0]?.modConjuros ? { modConjuros: true } : {}) }, bonos, { critico: !!el.critico && !!r.critico, mesa: reglasMesaDe(e).critico });
    if (!prep) return { ok: false, motivo: `${h.nombre}: la tirada «${formula}» no se entiende` };
    const una = () => crearTirada({ quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p), ...prep }, tipoDados === 'curacion' && curaAlMaximo(objetivo) ? (caras: number) => caras : generar);
    tirada = una();
    while (otrasTabla.length < vecesTabla - 1) otrasTabla.push(una());
  }
  const cantidad = (tirada ? Math.max(0, total(tirada)) : fijo ?? 0) * (op?.doble ? 2 : 1) + (op?.masNivelObjetivo ? nivelTotal(objetivo) : 0);
  // Contra enemigos con salvación: cada criatura elegida tira la suya con su bono y le pasa lo que le toque
  const salvR = op?.salvacion && op.exitoConDano ? { ...op.salvacion, exito: 'recibe el daño igual' } : op?.salvacion;
  const contraCriaturas = alcance === 'enemigo' && !!salvR && salvR.cd != null;
  const objetivosSalv: ResultadoObjetivo[] = [];
  const golpes: GolpeObjetivo[] = [];
  const dadosSalv: Tirada[] = [];
  const criaturas: NonNullable<PlanRasgo['criaturas']> = [];
  if (contraCriaturas) {
    const cd = salvR!.cd!;
    const alSuperar = alSuperarDe(salvR!.exito);
    const conDano = !!formula && tipoDados === 'dano';
    for (const id of (el.criaturas ?? []).filter((x) => x !== p.id && esActor(e, x))) {
      const a = actorDe(e, id)!;
      const nombre = a.tipo === 'personaje' ? primerNombre(a.nombre) : a.nombre;
      // Expulsar muertos vivientes solo afecta a muertos vivientes
      const noTipo = op?.id === 'expulsar' ? motivoTipo(e, id, { solo: 'muerto viviente' }) : null;
      const deOtroTipo = noTipo ?? motivoTipos(e, id, op?.soloTipos);
      if (deOtroTipo) { objetivosSalv.push({ personajeId: id, nombre, cambios: [`No le afecta: ${deOtroTipo}`] }); continue; }
      if (salvacionesPedidas(e)) {
        // Cada uno tira la suya con su botón (salvacionesPendientes.ts): lo que le pasa según salga, ya calculado
        const destruido = destruyeA(e, id, op);
        const fallo = destruido ? undefined : falloDe(e, p, h, op, cd);
        const bruto = conDano ? cantidad : 0;
        const danoSi = (supera: boolean) => (conDano ? { dano: ajustarDano(a, !supera ? bruto : alSuperar === 'todo' ? bruto : alSuperar === 'mitad' ? Math.floor(bruto / 2) : 0, etiqueta, true).dano } : {});
        const falla: Consecuencia = {
          ...danoSi(false),
          ...(fallo?.condicion ? { condiciones: { anadir: [fallo.condicion], detalle: fallo.detalle } } : {}),
          ...(fallo?.efecto ? { efectos: [fallo.efecto] } : {}),
          ...(destruido ? { muere: true as const } : {}),
          cambios: [fallo?.condicion, fallo?.efecto?.nombre, destruido ? 'Queda destruido' : undefined].filter((x): x is string => !!x),
        };
        objetivosSalv.push({ personajeId: id, nombre, cambios: [], pendiente: { tipo: 'salvacion', car: salvR!.car, cd, falla, supera: danoSi(true) } });
        continue;
      }
      const enJuego = falloDe(e, p, h, op, cd).condicion;
      const s = tirarSalvacion(e, id, salvR!.car, cd, `Salvación de ${ABREV_CAR[salvR!.car]} · ${h.nombre} (CD ${cd})`, generar, undefined,
        ventajaContraCondicion(e, id, enJuego ? [enJuego] : [], conDano ? [etiqueta] : []));
      if (!s) continue;
      dadosSalv.push(s.tirada);
      const vista: SalvacionTirada = { car: salvR!.car, cd, total: s.total, supera: s.supera, dados: s.tirada.dados.filter((d) => d.tipo === 'd20').map((d) => d.valor), mod: s.tirada.modificador, ...(s.tirada.modo ? { modo: s.tirada.modo } : {}) };
      const cambiosC: string[] = [];
      const plan: NonNullable<PlanRasgo['criaturas']>[number] = { id };
      const destruido = !s.supera && destruyeA(e, id, op);
      if (destruido) { plan.dano = a.pvActual + (a.pvTemporales ?? 0); cambiosC.push('Queda destruido'); }
      if (!s.supera && !destruido) {
        const fallo = falloDe(e, p, h, op, cd);
        if (fallo.condicion) { plan.condicion = fallo.condicion; plan.detalle = fallo.detalle; cambiosC.push(fallo.condicion); }
        if (fallo.efecto) { plan.efecto = fallo.efecto; cambiosC.push(fallo.efecto.nombre); }
      }
      if (destruido) golpes.push({ personajeId: id, nombre, n: plan.dano!, pvAntes: a.pvActual, pvDespues: 0, pvMax: a.pvMax });
      else if (conDano) {
        const bruto = cantidad;
        const n = ajustarDano(a, !s.supera ? bruto : alSuperar === 'todo' ? bruto : alSuperar === 'mitad' ? Math.floor(bruto / 2) : 0, etiqueta, true).dano;
        if (n > 0) plan.dano = n;
        golpes.push({ personajeId: id, nombre, n, ...(s.supera ? { supera: true } : {}), pvAntes: a.pvActual, pvDespues: Math.max(0, a.pvActual - Math.max(0, n - colchon(a))), pvMax: a.pvMax });
      }
      criaturas.push(plan);
      objetivosSalv.push({ personajeId: id, nombre, cambios: cambiosC, salvacion: vista });
    }
  }

  // Ayuda de la tierra: además del daño, cura a uno
  const curado = r.cura && el.objetivoId ? e.personajes.find((x) => x.id === el.objetivoId) : undefined;
  if (curado && estaMuerto(curado)) return { ok: false, motivo: `${primerNombre(curado.nombre)} ha muerto: una curación normal no le hace efecto` };
  const prepCura = curado && prepararTiradaHab(h, { tipo: 'curacion', formula: r.cura! }, bonos);
  const tiradaCura = prepCura ? crearTirada({ quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p), ...prepCura }, curado && curaAlMaximo(curado) ? (caras: number) => caras : generar) : undefined;
  const curaA = curado && tiradaCura ? { id: curado.id, n: Math.max(0, total(tiradaCura)) } : undefined;
  const trasCura = curaA && cambiarPv(e, curaA.id, curaA.n);
  const curados = curaDados ? cantidad : r.reserva ? puntos : 0;
  const despues = curados ? cambiarPv(e, objetivo.id, curados, { resucita: op?.resucita }) : null;
  const quien = primerNombre(objetivo.nombre);
  // [5e] Los PV temporales no se suman: se queda con los que más den
  const danTemp = op?.temporales ? cantidad : 0;
  const temporalesA = danTemp > (objetivo.pvTemporales ?? 0) ? danTemp : undefined;
  // Lo que les pasa a todos los que alcanza además de dados y efectos
  const deMas = (q: Personaje) => [...(op?.quitaAgotamiento && q.agotamiento ? ['Pierde un nivel de agotamiento'] : []), ...(op?.teleporta ? [`Se teletransporta hasta ${op.teleporta} pies`] : [])];
  const cambios = [
    ...(danTemp ? [temporalesA ? `Gana ${danTemp} PV temporales` : `Ya tiene ${objetivo.pvTemporales} PV temporales: se queda con ellos`] : []),
    ...(despues ? [`Recupera ${despues.despues - despues.antes} PV (${despues.antes} → ${despues.despues})`] : []),
    ...(quiereVeneno ? ['Deja de estar envenenado'] : []),
    ...deMas(objetivo), ...(cambiaCon && !familiar ? [`Cambia de sitio con ${primerNombre(p.nombre)}`] : []),
    ...(plantilla && !marcado ? [cambio ?? r.lema] : []),
  ];
  const lanzamientoId = op?.condicionYo ? nuevoId('lz') : undefined;
  const nuevoEfecto = (): EfectoTemporal => ({
    ...plantilla!, id: nuevoId('ef'), origen: primerNombre(p.nombre), ...(op?.unico ? { lanzadorId: p.id } : {}), ...(lanzamientoId ? { lanzamientoId } : {}), ...(op?.acabaAl ? { acabaAl: op.acabaAl } : {}), ...(op?.marca && h.iconoUrl ? { iconoUrl: h.iconoUrl } : {}),
    // Palabras inquietantes: lo que ha salido en el dado, restado mientras dure la marca
    ...(op?.guarda === 'dados' ? { guarda: { dados: gasta, caras: 8 }, modificadores: notaDados(gasta, 8) } : {}),
    ...(op?.resta && cantidad ? { modificadores: [{ objetivo: op.resta, valor: -cantidad }, ...plantilla!.modificadores] } : {}),
    ...(op?.suma && cantidad ? { modificadores: [{ objetivo: op.suma, valor: cantidad }, ...plantilla!.modificadores] } : {}),
  });
  const base = plantilla && !marcado ? nuevoEfecto() : undefined;
  const efecto = base && op?.trae && el.invoca ? conInvocada(base, el.invoca, h.nombre) : base;
  let drenado = 0, revelado = '';
  for (const marcado of marcados) {
    // Los golpes que añaden daño a quien ya se ha herido (Fire's Burn, Astral Spark): va directo, con sus resistencias
    const herida = op?.tambienDana ? ajustarDano(marcado, Math.max(0, cantidad - (op.dadoGolpe?.mas ?? 0)), op.tambienDana, true).dano
      : formula && tipoDados === 'dano' ? ajustarDano(marcado, cantidad, etiqueta, true).dano : 0;
    const quienEs = marcado.tipo === 'personaje' ? primerNombre(marcado.nombre) : marcado.nombre;
    const sabe = op?.revela ? defensasDe(e, marcado) : undefined;
    if (sabe) revelado = `${quienEs}. ${sabe.join('. ')}`;
    const cabe = !op?.condicionHasta || !marcado.tamano || TAMANOS.indexOf(marcado.tamano) <= TAMANOS.indexOf(op.condicionHasta);
    const cond = op?.condicion && cabe && !marcado.inmuneCondiciones?.some((x) => condicionDe(x) === condicionDe(op.condicion!)) ? op.condicion : undefined;
    criaturas.push({ id: marcado.id, ...(cond ? { condicion: cond, detalle: { origen: p.id, fuente: h.nombre, desde: 0, ...(op!.duracionFallo ? { duracion: op!.duracionFallo } : {}) } } : {}), ...(plantilla ? { efecto: sabe ? { ...nuevoEfecto(), modificadores: sabe.map((texto) => ({ objetivo: 'nota' as const, texto })) } : nuevoEfecto() } : {}), ...(herida ? { dano: herida } : {}) });
    if (herida && op?.drena) drenado += herida;
    if (herida) golpes.push({ personajeId: marcado.id, nombre: quienEs, n: herida, pvAntes: marcado.pvActual, pvDespues: Math.max(0, marcado.pvActual - Math.max(0, herida - colchon(marcado))), pvMax: marcado.pvMax });
    objetivosSalv.push({ personajeId: marcado.id, nombre: quienEs, cambios: [...(sabe ?? (plantilla ? [plantilla.nombre] : [])), ...(cond ? [cond] : []), ...(herida && op?.drena ? [`${primerNombre(p.nombre)} recupera ${herida} PV`] : []), ...(op?.resta && cantidad ? [`−${cantidad} a su próxima salvación`] : [])] });
  }
  // Los demás a los que alcanza: a cada uno, lo mismo que al primero
  const vistasAliados: ResultadoObjetivo[] = [];
  const aliados = tambien.filter((q) => !(curaDados && estaMuerto(q))).map((q): NonNullable<PlanRasgo['aliados']>[number] => {
    const pv = curaDados ? cambiarPv(e, q.id, cantidad) : null;
    const temp = danTemp > (q.pvTemporales ?? 0) ? danTemp : undefined;
    vistasAliados.push({ personajeId: q.id, nombre: primerNombre(q.nombre), cambios: [
      ...(danTemp ? [temp ? `Gana ${danTemp} PV temporales` : `Ya tiene ${q.pvTemporales} PV temporales: se queda con ellos`] : []),
      ...(pv ? [`Recupera ${pv.despues - pv.antes} PV (${pv.antes} → ${pv.despues})`] : []), ...(plantilla ? [cambio ?? r.lema] : []), ...deMas(q),
    ] });
    return { id: q.id, ...(curaDados ? { cura: cantidad } : {}), ...(temp ? { temporales: temp } : {}), ...(plantilla ? { efecto: nuevoEfecto() } : {}) };
  });
  // Lo que empuja: lo que diga su regla o, si es lo único que hace, su texto
  const empuje = op?.empuje ?? (salvR && (r.opciones?.length ?? 0) <= 1 ? empujeDeTexto(op?.descripcion ?? h.descripcion) : undefined);
  const repone: Reposicion | undefined = op?.guarda === 'repone' && espacio ? { guarda: 2 * espacio.nivel } : op?.repone;
  const temporales = r.temporales && r.temporales > (p.pvTemporales ?? 0) ? r.temporales : undefined;
  const recuperaEspacio = op?.accion === 'crear' ? op.nivelEspacio : undefined;
  const gastos = [
    ...(espacio ? [`Gasta un espacio de nivel ${espacio.nivel}${espacio.pacto ? ' del pacto' : ''}`] : []),
    ...(gratis ? ['Sin gastar espacio'] : []),
    ...(gasta > 0 && (r.unidad || r.paga) && quedan != null ? [`Gasta ${gasta} de ${quedan} ${r.paga?.unidad ?? r.unidad}`] : []),
    ...(gasta < 0 ? [`Gana ${-gasta} ${r.unidad ?? 'usos'}`] : []),
    ...(recuperaEspacio ? [p.espaciosUsados?.[recuperaEspacio - 1] ? `Recupera un espacio de nivel ${recuperaEspacio}` : `Crea un espacio de nivel ${recuperaEspacio} hasta el descanso largo`] : []),
  ];
  if (repone) gastos.push(...textoRepone(p, repone));
  for (const id of op?.objetos?.ids ?? []) gastos.push(textoObjeto(e, id, op!.objetos!.hace === 'cargar' ? espacio?.nivel ?? 0 : undefined));
  const conEtiqueta = formula ? `${formula}${etiqueta ? ` ${etiqueta}` : ''}` : undefined;
  const regala = op?.ataques && enTurnoDeCombate(e, p.id) ? `${op.ataques === 1 ? 'el siguiente ataque no gasta' : `los ${op.ataques} siguientes ataques no gastan`} la acción` : undefined;
  const resumen = revelado || (regala && !plantilla) ? revelado || regala! : marcado ? `${plantilla?.nombre ?? conEtiqueta ?? op!.texto} en ${marcados.length > 1 ? `${marcados.length} criaturas` : marcado.nombre}`
    : aliados.length ? `${op!.lema.split(';')[0]} (${aliados.length + 1})`
    : op?.objetos && !despues ? op.objetos.ids.map((id) => textoObjeto(e, id, op.objetos!.hace === 'cargar' ? espacio?.nivel ?? 0 : undefined)).join(', ')
    : repone && !despues ? textoRepone(p, repone).join(', ').toLowerCase()
    : despues ? `${quien} recupera ${despues.despues - despues.antes} PV`
    : quiereVeneno ? `${quien} deja de estar envenenado`
    : r.id === 'furia' ? `${quien} entra en furia`
    : op?.trae && el.invoca ? `${quien} trae ${el.invoca.cuantas > 1 ? `${el.invoca.cuantas} × ` : ''}${el.invoca.ficha.nombre}`
    : plantilla ? `${quien}: ${(cambio ?? r.lema).replace(/^\p{Lu}(?!\p{Lu})/u, (x) => x.toLowerCase())}`
    : conEtiqueta ?? (r.id === 'texto' ? 'usado' : op?.texto) ?? 'usado';
  // Una opción puede gastar otra cosa que el rasgo (salir del caparazón, volver a su aspecto) o nada
  const filas = op?.tabla && tirada ? [tirada, ...otrasTabla].flatMap((t) => t.dados).map((d) => `${d.valor}: ${filaDeTabla(h.descripcion, d.valor) ?? 'mira la fila en el texto del rasgo'}`).join('\n') : '';
  const costeTarjeta = op?.sinAccion ? undefined : op?.recurso ? RECURSO_TEXTO[op.recurso] : costeDeRasgo(h);
  return {
    ok: true,
    plan: {
      personajeId: p.id, habilidadId: h.id, nombre: h.nombre, gasta,
      ...(h.usosMax == null && r.usos ? { usosMax: r.usos.max, recarga: r.usos.recarga, ...(r.id === 'texto' ? { usosTexto: true as const } : {}) } : {}),
      ...(r.paga ? { pagaDe: { habilidadId: r.paga.habilidadId, max: r.paga.max, recarga: r.paga.recarga } } : {}), ...(temporalesA ? { temporalesA } : {}),
      objetivoId: objetivo.id, cura: curados, quitaVeneno: quiereVeneno, efecto, terminaConcentracion: r.id === 'furia' || !!plantilla?.concentracion, tirada,
      ...(aliados.length ? { aliados } : {}), ...(repone ? { repone } : {}), ...(op?.unico && plantilla ? { unico: { nombre: plantilla.nombre, lanzadorId: p.id } } : {}),
      ...(op?.condicionYo && plantilla ? { condicionYo: { condicion: op.condicionYo, detalle: { origen: p.id, fuente: h.nombre, desde: 0, duracion: plantilla.duracion, lanzamientoId } } } : {}),
      ...(op?.unaVez && (op.unaVez !== 'turno' || enTurnoDeCombate(e, p.id)) ? { usado: { id: nuevoId('ef'), nombre: marcaUsado(h.nombre, op.unaVez === 'turno' ? h.nombre : op.mismaVez ?? op.texto), modificadores: [], duracion: op.unaVez === 'turno' ? { tipo: 'turno' as const, momento: 'fin' as const, enTurno: -1 } : { tipo: 'descanso' as const, descanso: op.unaVez } } } : {}),
      ...(drenado ? { drena: drenado } : {}), ...(op?.gastaPies ? { gastaPies: op.gastaPies } : {}), ...(op?.ataques ? { ataques: op.ataques } : {}),
      ...(op?.gastaSuelto ? { gastaSuelto: true as const } : {}), ...(op?.turnoDeMas ? { turnoDeMas: true as const } : {}), ...(op?.quitaAgotamiento ? { quitaAgotamiento: true as const } : {}), ...(familiar && cambiaCon ? { cambiaCon } : {}), ...(op?.acaba ? { acaba: op.acaba } : {}),
      ...(op?.comunes ? { comunes: op.comunes } : {}), ...(dadoGolpe ? { dadoGolpe } : {}), ...(op?.quita ? { quita: op.quita } : {}), ...(op?.resucita ? { resucita: true as const } : {}),
      ...(r.pagaForma != null ? { pagaForma: true as const } : {}), ...(temporales ? { temporales } : {}), ...(op?.sustituye ? { sustituye: op.sustituye } : {}),
      ...(op?.tambienYo && efecto && objetivo.id !== p.id ? { efectoYo: { ...efecto, id: nuevoId('ef') } } : {}), ...(op?.efectoMio ? { efectoYo: efectoMioDe(p, op.efectoMio, cantidad) } : r.efectoYo ? { efectoYo: { ...r.efectoYo, id: nuevoId('ef') } } : {}), ...(op?.sinAccion ? { sinAccion: true as const } : {}), ...(op?.recurso ? { recurso: op.recurso } : {}), ...(curaA ? { curaA } : {}),
      ...(espacio ? { espacio } : {}), ...(recuperaEspacio ? { recuperaEspacio } : {}),
      ...(op?.objetos ? { objetos: { ids: op.objetos.ids, ...(op.objetos.hace === 'cargar' ? { cargas: espacio?.nivel ?? 0 } : {}) } } : {}),
      ...(conEtiqueta ? { formula: `${conEtiqueta}${el.critico && r.critico ? ` (crítico: ${textoCritico(undefined, reglasMesaDe(e).critico)})` : ''}` } : {}),
      tarjeta: {
        // Si la opción es un rasgo suyo (una maniobra, un disparo arcano, una metamagia), la tarjeta dice cuál
        rasgo: true, habilidadId: h.id, nombre: op && p.habilidades?.some((x) => x.id === op.id) ? `${op.texto} (${h.nombre})` : h.nombre,
        ...(h.iconoUrl ? { iconoUrl: h.iconoUrl } : {}),
        tipo: efecto || marcado ? 'mejora' : cura ? 'curacion' : formula ? 'dano' : 'utilidad', nivel: 0, nivelEspacio: espacio?.nivel ?? 0,
        ...(espacio?.pacto ? { pacto: true } : {}),
        ...(costeTarjeta ? { coste: costeTarjeta } : {}), ...(gastos.length ? { gasto: gastos.join(' · ') } : {}),
        tiradas: [...(tirada ? [tirada, ...otrasTabla].map((t) => ({ tipo: tipoDados, ...(etiqueta ? { etiqueta } : {}), tirada: t })) : []), ...(tiradaCura ? [{ tipo: 'curacion' as const, tirada: tiradaCura }] : [])],
        objetivos: [...(cambios.length ? [{ personajeId: objetivo.id, nombre: quien, cambios }] : []), ...(curado && trasCura ? [{ personajeId: curado.id, nombre: primerNombre(curado.nombre), cambios: [`Recupera ${trasCura.despues - trasCura.antes} PV (${trasCura.antes} → ${trasCura.despues})`] }] : []), ...vistasAliados, ...objetivosSalv],
        ...(salvR ? { salvacion: salvR } : {}),
        ...(op?.area && el.estallido ? { estallido: el.estallido } : {}),
        ...(golpes.length ? { golpes } : {}),
        ...(op && !cambios.length && !objetivosSalv.length && !op.descripcion ? { efecto: op.lema } : {}),
        ...(filas || op?.descripcion ? { descripcion: filas || op!.descripcion } : {}),
        ...(op?.pendiente && !objetivosSalv.some((o) => o.salvacion) ? { pendiente: op.pendiente } : {}),
        ...(op?.mueve ? { mueve: op.mueve } : {}),
        ...(empuje ? { [salvR ? 'empujeAlFallar' : 'empuje']: empuje } : {}), ...(op?.teleporta ? { teleporta: op.teleporta } : {}),
        ...(cambiaCon && !familiar ? { cambiaSitio: cambiaCon } : {}), ...(op?.pide ? { pide: op.pide } : {}),
      },
      texto: `${h.nombre}: ${resumen}`,
      ...(dadosSalv.length || tiradaCura || otrasTabla.length ? { dados: [...otrasTabla, ...(tiradaCura ? [tiradaCura] : []), ...dadosSalv] } : {}),
      ...(criaturas.length ? { criaturas } : {}),
    },
  };
}

/** Lo que le queda a quien lo usa, con lo que ha salido en los dados si lo suma. */
const efectoMioDe = (p: Personaje, { plantilla, suma }: NonNullable<OpcionRasgo['efectoMio']>, cantidad: number): EfectoTemporal =>
  ({ ...plantilla, id: nuevoId('ef'), origen: primerNombre(p.nombre), modificadores: [...(suma && cantidad ? [{ objetivo: suma, valor: cantidad }] : []), ...plantilla.modificadores] });

/** «Wand of Magic Missiles recupera 2 cargas», «Bag of Holding desaparece». */
const textoObjeto = (e: Estado, id: string, cargas?: number): string => {
  const o = e.objetos.find((x) => x.id === id), nombre = o?.nombre ?? 'El objeto';
  if (cargas == null) return o?.infusion?.creado ? `${nombre} desaparece` : `Acaba la infusión de ${nombre}`;
  const n = Math.min(cargas, (o?.cargasMax ?? 0) - (o?.cargas ?? o?.cargasMax ?? 0));
  return `${nombre} recupera ${n} ${n === 1 ? 'carga' : 'cargas'}`;
};

/** «Recupera un espacio de nivel 2, 3 puntos». */
const textoRepone = (p: Personaje, r: Reposicion): string[] => [
  ...(r.espacios?.length ? [`Recupera ${r.espacios.length === 1 ? 'un espacio' : 'espacios'} de nivel ${r.espacios.join(', ')}`] : []),
  ...(r.guarda ? [`Su Arcane Ward recupera ${r.guarda} PV`] : []),
  ...(r.pacto ? [`Recupera ${r.pacto} ${r.pacto === 1 ? 'espacio' : 'espacios'} de pacto`] : []),
  ...(r.puntos ? [`Recupera ${r.puntos.n} de ${p.habilidades?.find((x) => x.id === r.puntos!.habilidadId)?.nombre ?? 'sus puntos'}`] : []),
];

/** [2014] ¿Queda destruido si falla? Por su valor de desafío (Destroy Undead). */
function destruyeA(e: Estado, id: string, op: OpcionRasgo | undefined): boolean {
  const i = op?.destruye == null ? undefined : instancia(e, id);
  const vd = i && desafioNumero(plantillaDe(e, i)?.desafio);
  return vd != null && Number.isFinite(vd) && vd <= op!.destruye!;
}

/** Lo que le toca a quien falla: la condición con su duración (y si repite la salvación) y el efecto que le queda. */
function falloDe(e: Estado, p: Personaje, h: HabilidadPj, op: OpcionRasgo | undefined, cd: number): { condicion?: string; detalle: DetalleCondicion; efecto?: EfectoTemporal } {
  const f = FALLO_RASGO[op?.id ?? ''];
  const condicion = op?.condicion ?? f?.condicion;
  const plantilla: PlantillaEfecto | undefined = op?.efectoFallo ?? (f?.efecto && !op?.condicion
    ? { nombre: f.efecto, modificadores: [{ objetivo: 'nota', texto: `${f.efecto} por ${primerNombre(p.nombre)}` }], duracion: { tipo: 'tiempo', segundos: MINUTO } } : undefined);
  // Lo que se quita al recibir daño va en un efecto con la misma marca que la condición: al acabar uno, acaba la otra
  const alDano: EfectoTemporal | undefined = op?.alDano && condicion && op.salvacion ? {
    id: nuevoId('ef'), nombre: h.nombre, origen: primerNombre(p.nombre), modificadores: [], duracion: conTurno(op.duracionFallo ?? { tipo: 'indefinida' }, e), lanzamientoId: nuevoId('lz'), alDano: op.alDano,
    ...(op.alDano === 'salva' ? { salvacion: { car: op.salvacion.car, cd, cuando: 'dano' as const } } : {}), ...(h.iconoUrl ? { iconoUrl: h.iconoUrl } : {}),
  } : undefined;
  return {
    ...(condicion ? { condicion } : {}),
    detalle: {
      ...(alDano ? { lanzamientoId: alDano.lanzamientoId } : {}), origen: p.id, fuente: h.nombre, desde: 0, ...(op?.duracionFallo ? { duracion: conTurno(op.duracionFallo, e) } : {}),
      ...(op?.repiteSalvacion && op.salvacion ? { salvacion: { car: op.salvacion.car, cd, cuando: 'fin' as const } } : {}),
    },
    ...(alDano ? { efecto: alDano } : plantilla ? { efecto: { ...plantilla, duracion: conTurno(plantilla.duracion, e), id: nuevoId('ef'), origen: primerNombre(p.nombre), ...(h.iconoUrl ? { iconoUrl: h.iconoUrl } : {}) } } : {}),
  };
}

/** Lo que le pasa a una criatura que falla la salvación de un rasgo: una condición o una marca con su icono. */
const FALLO_RASGO: Record<string, { condicion?: string; efecto?: string }> = {
  aturdidor: { condicion: 'Aturdido' },
  expulsar: { efecto: 'Expulsado' },
};

/** Aplica el plan sobre el estado que haya al guardar; si ya no quedan usos (otro navegador), no se hace. */
export function aplicarRasgo(e: Estado, plan: PlanRasgo, fecha = 0): Estado {
  const p = e.personajes.find((x) => x.id === plan.personajeId);
  const h = p?.habilidades?.find((x) => x.id === plan.habilidadId);
  if (!p || !h) throw new Error('Ese rasgo ya no está en la ficha');
  // Lo que se paga con Forma salvaje no toca el contador del rasgo
  const max = plan.pagaForma || plan.pagaDe ? undefined : h.usosMax ?? plan.usosMax;
  const quedan = h.usos ?? max;
  // Lo que se paga con la reserva de otro rasgo (Canalizar divinidad, ki…) baja de ese
  const reserva = plan.pagaDe && p.habilidades?.find((x) => x.id === plan.pagaDe!.habilidadId);
  if (plan.pagaDe && plan.gasta > 0 && (!reserva || (reserva.usos ?? reserva.usosMax ?? plan.pagaDe.max) < plan.gasta)) throw new Error(`${reserva?.nombre ?? h.nombre}: no quedan usos`);
  if (!plan.pagaDe && plan.gasta > 0 && quedan != null && quedan < plan.gasta) throw new Error(`${h.nombre}: no quedan usos`);
  let r: Estado = {
    ...e,
    personajes: e.personajes.map((x) => (x.id !== p.id ? x : {
      ...x,
      habilidades: x.habilidades!.map((y) => (reserva && y.id === reserva.id ? {
        ...y, usosMax: y.usosMax ?? plan.pagaDe!.max, usos: Math.max(0, (y.usos ?? y.usosMax ?? plan.pagaDe!.max) - plan.gasta), recarga: y.recarga ?? plan.pagaDe!.recarga,
      } : y.id !== h.id || max == null ? y : {
        ...y, usosMax: max, usos: Math.min(max, (quedan ?? max) - plan.gasta), ...(y.recarga || !plan.recarga ? {} : { recarga: plan.recarga }), ...(plan.usosTexto ? { usosTexto: true } : {}),
      })),
    })),
  };
  if (plan.pagaForma && plan.gasta > 0) r = cambiarUsosForma(r, p.id, -plan.gasta);
  if (plan.sustituye) r = conPersonaje(r, p.id, (x) => (x.efectos ? { ...x, efectos: x.efectos.filter((y) => !plan.sustituye!.includes(y.nombre)) } : x));
  if (plan.temporales) r = conPersonaje(r, p.id, (x) => ({ ...x, pvTemporales: Math.max(x.pvTemporales ?? 0, temporalesGanados(x, plan.temporales!)) }));
  if (plan.temporalesA) r = conPersonaje(r, plan.objetivoId, (x) => ({ ...x, pvTemporales: Math.max(x.pvTemporales ?? 0, temporalesGanados(x, plan.temporalesA!)) }));
  if (plan.espacio) r = plan.espacio.pacto ? gastarPacto(r, p.id, 1) : gastarEspacio(r, p.id, plan.espacio.nivel, 1);
  // Uno gastado vuelve; si no hay, se crea uno de más (dura hasta el descanso largo)
  if (plan.recuperaEspacio) r = darEspacio(r, p.id, plan.recuperaEspacio);
  if (plan.terminaConcentracion) r = terminarConcentracion(r, p.id);
  // «Until you use this feature again»: el que puso antes, en quien sea, acaba
  if (plan.unico) r = quitarEfectosSi(r, (_q, ef) => ef.nombre === plan.unico!.nombre && ef.lanzadorId === plan.unico!.lanzadorId);
  const enTurno = <T extends { duracion: Duracion }>(ef: T): T => ({ ...ef, duracion: conTurno(ef.duracion, e) });
  if (plan.efecto && r.personajes.some((x) => x.id === plan.objetivoId)) r = aplicarEfecto(r, [plan.objetivoId], enTurno(plan.efecto));
  if (plan.condicionYo) {
    const { duracion } = plan.condicionYo.detalle;
    r = cambiarCondicionesActor(r, p.id, { anadir: [plan.condicionYo.condicion], detalle: { ...plan.condicionYo.detalle, ...(duracion ? { duracion: conTurno(duracion, e) } : {}) } });
  }
  for (const a of plan.aliados ?? []) {
    if (!r.personajes.some((x) => x.id === a.id)) continue;
    if (a.temporales) r = conPersonaje(r, a.id, (x) => ({ ...x, pvTemporales: Math.max(x.pvTemporales ?? 0, temporalesGanados(x, a.temporales!)) }));
    if (a.cura) r = cambiarPv(r, a.id, a.cura).estado;
    if (a.efecto) r = aplicarEfecto(r, [a.id], enTurno(a.efecto));
  }
  // El tentáculo golpea con la misma acción que lo crea: esa primera orden ya está pagada
  if (plan.efecto?.invoca?.primeraIncluida && enTurnoDeCombate(r, p.id)) r = pagarOrdenes(r, p.id, [plan.efecto.id]);
  if (plan.dadoGolpe) r = gastarDadoGolpe(r, plan.dadoGolpe.id, plan.dadoGolpe.caras, plan.dadoGolpe.n ?? 1);
  if (plan.usado) r = aplicarEfecto(r, [p.id], enTurno(plan.usado));
  if (plan.quita?.length) r = cambiarCondicionesActor(r, plan.objetivoId, { quitar: plan.quita });
  for (const a of plan.quita?.length ? plan.aliados ?? [] : []) if (esActor(r, a.id)) r = cambiarCondicionesActor(r, a.id, { quitar: plan.quita! });
  if (plan.quitaAgotamiento) r = descansarAgotamiento(r, [plan.objetivoId, ...(plan.aliados ?? []).map((a) => a.id)]);
  if (plan.cambiaCon) r = cambiarSitio(r, p.id, plan.cambiaCon, fecha);
  if (plan.drena) r = cambiarPv(r, p.id, plan.drena).estado;
  if (plan.gastaPies && enTurnoDeCombate(r, p.id)) r = moverse(r, p.id, plan.gastaPies);
  if (plan.gastaSuelto) r = darAtaques(r, p.id, -1);
  if (plan.turnoDeMas) r = turnoDeMas(r, p.id);
  if (plan.acaba) r = quitarEfecto(r, plan.acaba.de, plan.acaba.efectoId);
  if (plan.ataques) r = darAtaques(r, p.id, plan.ataques);
  if (plan.comunes) r = hacerComunes(r, p.id, plan.comunes);
  if (plan.objetos) {
    const { ids, cargas } = plan.objetos;
    // Otro navegador ha podido acabarlo antes: se paga igual con lo que aún tiene
    if (ids.some((id) => !infundidosDe(r, p.id).some((o) => o.id === id))) throw new Error('Ese objeto ya no es obra tuya');
    r = cargas == null ? ids.reduce(quitarInfusion, r)
      : { ...r, objetos: r.objetos.map((o) => (ids.includes(o.id) && o.cargasMax != null ? { ...o, cargas: Math.min(o.cargasMax, (o.cargas ?? o.cargasMax) + cargas) } : o)) };
  }
  if (plan.repone) {
    // Sobre lo que haya al guardar: un espacio que ya ha vuelto no crea otro de más
    for (const n of plan.repone.espacios ?? []) if (r.personajes.find((x) => x.id === p.id)?.espaciosUsados?.[n - 1]) r = gastarEspacio(r, p.id, n, -1);
    for (let i = 0; i < (plan.repone.pacto ?? 0); i++) r = gastarPacto(r, p.id, -1);
    if (plan.repone.guarda) r = reponerGuarda(r, p.id, plan.repone.guarda);
    const pts = plan.repone.puntos;
    if (pts) r = conPersonaje(r, p.id, (x) => ({ ...x, habilidades: (x.habilidades ?? []).map((y) => (y.id === pts.habilidadId && y.usosMax != null ? { ...y, usos: Math.min(y.usosMax, (y.usos ?? y.usosMax) + pts.n) } : y)) }));
  }
  if (plan.efectoYo) r = aplicarEfecto(r, [p.id], enTurno(plan.efectoYo));
  if (plan.curaA && r.personajes.some((x) => x.id === plan.curaA!.id)) r = cambiarPv(r, plan.curaA.id, plan.curaA.n).estado;
  if (plan.quitaVeneno) r = { ...r, personajes: r.personajes.map((x) => (x.id === plan.objetivoId ? { ...x, condiciones: x.condiciones.filter((c) => condicionDe(c) !== 'envenenado') } : x)) };
  if (plan.cura && r.personajes.some((x) => x.id === plan.objetivoId)) r = cambiarPv(r, plan.objetivoId, plan.cura, { resucita: plan.resucita }).estado;
  // Las criaturas que han tirado su salvación: su daño, su condición o su marca
  for (const c of plan.criaturas ?? []) {
    if (!esActor(r, c.id)) continue;
    if (c.dano) r = danarActor(r, c.id, c.dano).estado;
    if (c.condicion) r = cambiarCondicionesActor(r, c.id, { anadir: [c.condicion], ...(c.detalle ? { detalle: { ...c.detalle, ...(c.detalle.duracion ? { duracion: conTurno(c.detalle.duracion, e) } : {}) } } : {}) });
    if (c.efecto) r = aplicarEfecto(r, [c.id], enTurno(c.efecto));
  }
  return r;
}

/**
 * Al subir de nivel, las reservas y usos que dependen de él se ponen al día y se gana la diferencia. También su
 * recarga: Inspiración bárdica pasa a volver con un descanso corto al llegar a nivel 5.
 */
export function ajustarUsosPorNivel(e: Estado, personajeId: string): Estado {
  const antes = e.personajes.find((x) => x.id === personajeId);
  if (!antes?.habilidades?.length) return e;
  // Los rasgos raciales de usos limitados van cada uno con su contador, y sus dados suben con el nivel (usosRaza.ts)
  const p = escalarDadosRaza(separarUsosRaza(antes));
  let cambia = p !== antes;
  const habilidades = p.habilidades!.map((h) => {
    // Hasta diciembre de 2026 estos rasgos salían con los usos de la Furia, como si fueran otra
    if (h.usosMax != null && /^rage (?:of the wilds|beyond death)$/.test(norm(h.nombre)) && !h.casero) { const { usosMax: _m, usos: _u, recarga: _r, ...resto } = h; cambia = true; return resto; }
    // Hasta diciembre de 2026 «Bardic Inspiration (d8)» llevaba sus propios usos, aparte de los de Bardic Inspiration
    if (esSubidaDeOtro(h, p.habilidades)) { if (h.usosMax == null) return h; const { usosMax: _m, usos: _u, recarga: _r, ...resto } = h; cambia = true; return resto; }
    // Lo que se gasta es su conjuro, que ya va en la ficha con sus usos (conjurosGratis.ts); Magic Item Tinker lleva una cuenta por opción
    if (h.usosTexto && /^(?:refined reanimation|walker in dreams|magic item tinker)$/.test(norm(h.nombre))) { const { usosMax: _m, usos: _u, recarga: _r, usosTexto: _t, ...resto } = h; cambia = true; return resto; }
    if (h.conjuro && h.origen) { const x = gratisAlDia(p, h); if (x !== h) { cambia = true; return x; } }
    if (h.casero) { const x = rasgoAlDia(p, h, modsDeCar(p, modsHabilidades(p))); if (x.usosMax === h.usosMax && x.recarga === h.recarga && igualDatos(x.mecanicas, h.mecanicas)) return h; cambia = true; return x; }
    const dote = usosReglaDote(e, p, h);
    if (dote === null) return h;
    const rec = recetaDe(e, p, h);
    const receta = dote ?? (rec?.id === 'texto' ? null : rec?.usos) ?? usosRazaDe(p, h);
    // Las dotes y opciones con usos por competencia (usosRaza.ts): sin receta, cuentan su bonificador
    const pb = receta ? null : usosPorCompetenciaDe(p, h);
    // Los que solo salen de su texto (recetaTexto.ts) no pisan unos usos puestos a mano
    const texto = receta || pb || (h.usosMax != null && !h.usosTexto) ? null : usosTextoDe(e, p, h);
    const u = receta ?? pb ?? texto;
    if (!u || (h.usosMax === u.max && h.recarga === u.recarga && (!pb || h.usosPb))) return h;
    cambia = true;
    const antes = h.usosMax ?? 0;
    return { ...h, usosMax: u.max, usos: Math.max(0, Math.min(u.max, (h.usos ?? antes) + u.max - antes)), recarga: u.recarga, ...(pb ? { usosPb: true } : {}), ...(texto ? { usosTexto: true } : {}) };
  });
  return cambia ? { ...e, personajes: e.personajes.map((x) => (x.id === p.id ? { ...x, habilidades } : x)) } : e;
}

/** Cambia la edición y pone al día los usos de todos los personajes (Segundo aliento, Furia… cambian de usos y recarga). */
export function cambiarEdicionYUsos(e: Estado, edicion: Edicion): Estado {
  const r = cambiarEdicion(e, edicion);
  return r.personajes.reduce((acc, p) => ajustarUsosPorNivel(acc, p.id), r);
}
