// Modelo de datos (HANDOFF §5), con los campos de arma, armadura y modificadores desglosados para que
// los objetos cambien de verdad las estadísticas del personaje (src/domain/hoja.ts).

import type { CritDano, EstiloDados, Modo, Tirada } from './dados';
import type { Edicion } from './ediciones';
import type { IdHerramienta } from './herramientas';
import type { Peticion } from './peticiones';
import type { NivelGanado } from './progresion';
import type { Records } from './records';
import type { Alcance } from './alcances';
import type { PorTurno } from './porTurno';
import type { Plantilla } from './areasMesa';
import type { PendienteObjetivo } from './salvacionesPendientes';
import type { AlImpactar } from './trasGolpe';
import type { Area } from './alcances';
import type { EsperaRespuesta } from './ventanaRespuesta';

/**
 * Los iconos de objeto que se pueden elegir. El dibujo de cada uno está en la interfaz (`ui/iconosObjeto.ts`, que
 * tiene que tener exactamente estas claves); aquí solo el nombre, para que el dominio no dependa de la interfaz.
 */
export type ClaveIcono =
  | 'sword' | 'axe' | 'bow' | 'staff' | 'dagger' | 'shield' | 'helm' | 'armor' | 'cloak' | 'gloves'
  | 'boots' | 'amulet' | 'ring' | 'potion' | 'scroll' | 'book' | 'key' | 'gem' | 'herb' | 'ore'
  | 'fang' | 'bread' | 'meat' | 'apple' | 'flask' | 'hammer' | 'bag' | 'torch' | 'drop' | 'mushroom';

export type Monedas = { ppt: number; po: number; pe: number; pp: number; pc: number };

export type Rareza = 'común' | 'poco común' | 'raro' | 'muy raro' | 'legendario' | 'artefacto';

export type Categoria =
  | 'Armas' | 'Armaduras' | 'Pociones' | 'Pergaminos' | 'Materiales' | 'Comida' | 'Llaves/misión' | 'Varios';

/** Lo que se elige en el primer paso de «Añadir objeto»; decide qué formulario se enseña. */
export type TipoObjeto =
  | 'arma' | 'municion' | 'armadura' | 'escudo' | 'equipable' | 'pocion' | 'pergamino' | 'comida' | 'material'
  | 'mision' | 'varios';

export type TipoRanura =
  | 'cabeza' | 'capa' | 'armadura' | 'guantes' | 'botas' | 'amuleto' | 'anillo' | 'cuerpoACuerpo' | 'distancia'
  /** Brazales y pulseras, aparte de los guantes (DMG 2014, «Multiple Items of the Same Kind»: «one pair of bracers»). */
  | 'brazales';

/** De quién es un objeto: de un personaje, del alijo o de nadie (en el suelo, en una casilla de una escena: cosasMapa.ts). */
export type Propietario = { tipo: 'personaje'; id: string } | { tipo: 'alijo' } | { tipo: 'suelo'; escenaId: string; x: number; y: number };

export type Equipado = { ranura: TipoRanura; indice: number };

export type Caracteristica = 'fue' | 'des' | 'con' | 'int' | 'sab' | 'car';

export type Habilidad =
  | 'acrobacias' | 'atletismo' | 'arcanos' | 'engano' | 'historia' | 'interpretacion' | 'intimidacion'
  | 'investigacion' | 'juegoDeManos' | 'medicina' | 'naturaleza' | 'percepcion' | 'perspicacia' | 'persuasion'
  | 'religion' | 'sigilo' | 'supervivencia' | 'tratoConAnimales';

export type Movimiento5e = 'caminar' | 'volar' | 'nadar' | 'trepar' | 'excavar';

export type Tamano = 'diminuto' | 'pequeño' | 'mediano' | 'grande' | 'enorme' | 'gargantuesco';

export interface Party {
  id: string;
  /** Nombre de la campaña: lo que sale en la pantalla de inicio. */
  nombre: string;
  /** Portada de la campaña en la pantalla de inicio. */
  imagenUrl?: string;
  /** De qué va la campaña, en un párrafo. */
  premisa?: string;
  /** Mundo o lugar donde se juega («Costa de la Espada», «Ravenloft»…). */
  ambientacion?: string;
  /** Nombre de quien dirige, para enseñarlo en la pantalla de inicio. */
  dirige?: string;
  /** Próxima sesión (AAAA-MM-DD). */
  proximaSesion?: string;
  /** Cuándo se creó la campaña (ms). */
  creada?: number;
  tesoro: Monedas;
  /** El calendario de la campaña (calendario.ts, A4.4); sin él, el reloj cuenta días. */
  calendario?: Calendario;
  /** Reglas con las que juega la mesa; las decide el DM (ediciones.ts). */
  reglas?: {
    edicion?: Edicion;
    /** Monedas que existen en la campaña (monedas.ts); si falta, las cinco. */
    monedas?: (keyof Monedas)[];
    /** Pestañas y sistemas que usa la campaña (herramientas.ts); lo que falta, su valor por defecto. */
    herramientas?: Partial<Record<IdHerramienta, boolean>>;
    /** Automatismos que no son automáticos (automatismos.ts): apagados (false) o que piden confirmación. */
    automatismos?: Partial<Record<import('./automatismos').IdAutomatismo, boolean | 'confirmar'>>;
    /** Reglas de mesa del tablero que dependen del gusto del Máster (reglasMesa.ts); lo que falta, por defecto. */
    mesa?: import('./reglasMesa').ReglasMesa;
    /** Tiendas (tiendas.ts): porcentajes de la reputación y la reputación de la party en cada ciudad. */
    tiendas?: import('./tiendas').ReglasTiendas;
  };
  /** La música de la mesa (musica.ts): listas de YouTube del Máster y lo que suena para todos. */
  musica?: import('./musica').MusicaMesa;
}

export type IconoRasgo = 'corazon' | 'rayo' | 'ojo' | 'espada' | 'escudo' | 'estrella' | 'libro' | 'mano';

export interface Rasgo {
  nombre: string;
  usos?: number;
  usosMax?: number;
  recarga?: string;
  detalle?: string; // texto corto cuando no hay usos: «Pasivo», «+1 CA», «3d6»
  icono?: IconoRasgo;
}

/**
 * Cuánto dura un efecto temporal. Las de tiempo cuentan en segundos de juego (una ronda son 6 s) y bajan
 * con «Pasa el tiempo»; las de descanso acaban con el siguiente descanso de ese tipo (o uno largo).
 */
export type Duracion =
  | { tipo: 'tiempo'; segundos: number }
  | { tipo: 'descanso'; descanso: 'corto' | 'largo' }
  | { tipo: 'indefinida' }
  /**
   * Hasta el inicio o el final del próximo turno de `de` (sin `de`, de quien lo lleva) en el combate (turnos.ts).
   * `enTurno`: el turno en que se puso (su `turnoDesde`; lo apunta el reductor). Un «hasta el final de su próximo
   * turno» puesto durante ese mismo turno no acaba al terminarlo, sino en el siguiente.
   */
  | { tipo: 'turno'; momento: 'inicio' | 'fin'; de?: string; enTurno?: number };

/** Un conjuro o una poción que cambia la hoja durante un rato: Bendecir, Fuerza de gigante… */
/** El daño que recibe quien golpea a quien lo lleva, sin reacción. `cac`: solo cuerpo a cuerpo; `pies`: solo a esa distancia; `conPvTemp`: mientras le queden PV temporales, y se va con ellos. */
export interface DevuelveGolpe { dados: string; tipo: string; cac?: true; pies?: number; conPvTemp?: true; /** Una vez por turno. */ unaVez?: true }

export interface EfectoTemporal {
  id: string;
  nombre: string;
  modificadores: Modificador[];
  duracion: Duracion;
  concentracion?: boolean;
  /** El daño no le hace perder esa concentración (Child of the Sun). Lo lleva el efecto de quien se concentra. */
  firme?: true;
  /** De dónde sale: el objeto usado o quién lo lanzó. */
  origen?: string;
  /** Personaje que lo lanzó: si pierde la concentración, se acaba en todos sus objetivos. */
  lanzadorId?: string;
  /** Mismo lanzamiento en varios objetivos: quitar el de quien se concentra los quita todos. */
  lanzamientoId?: string;
  /** [5e] Ayuda (Aid): al ponerlo, los PV actuales suben lo mismo que el máximo. Solo cuenta al aplicarlo; no se guarda. */
  subePvActual?: boolean;
  /** Lo que hace en cada turno de quien lo lleva (porTurno.ts): «2d6 de fuego al comienzo de sus turnos». */
  porTurno?: PorTurno;
  /** Lo que deja hacer mientras dura, cada cosa con su botón (accionesActivas.ts): otro rayo de Llamar al relámpago. */
  acciones?: HabilidadPj[];
  /** Las criaturas que trae (invocaciones.ts): la ventana del Máster las pone en el mapa y se van con él. */
  invoca?: InvocaDe;
  /** Espera al siguiente impacto con un arma de quien lo lleva (los castigos de 2014, Absorber elementos): trasGolpe.ts. */
  golpe?: GolpeEspera;
  /** El icono de lo que lo causa (el del conjuro o el rasgo), para verlo sobre el token y en el HUD. */
  iconoUrl?: string;
  /**
   * El área que deja en el mapa (Nube apestosa, Rayo de luna, Plaga de insectos…): la lleva el efecto de quien lo lanza
   * y se va con él (al perder la concentración o acabarse su duración). Quien lo lanza y el Máster la mueven.
   */
  area?: AreaEnMapa;
  /** La criatura en la que convierte a quien lo lleva (Polimorfar…): se transforma mientras dure (polimorfar.ts). */
  forma?: FormaDeConjuro;
  /** Lo que cambia los ataques de `lanzadorId` contra quien la lleva: la Maldición del filo, el Voto de enemistad (marcas.ts, apuntar.ts). */
  contra?: ContraMarcado;
  /** Un escudo que recibe el daño antes que sus PV: con sus propios PV (Arcane Ward) o con dados que se gastan (Bastion of Law). guardas.ts */
  guarda?: Guarda;
  /** Al acabar cada turno de quien lo lleva, este daño a cada criatura a esos pies (el Resplandor interior del aasimar). formasAasimar.ts */
  aura?: { pies: number; dano: number; tipo: string };
  /** Quien le golpea recibe este daño (Fire Shield, Armor of Agathys): devolverGolpe.ts. */
  devuelve?: DevuelveGolpe;
  /** El turno (su `turnoDesde`) en el que ya lo devolvió, si solo puede una vez. */
  devolvio?: number;
  /** Se va cuando a quien lo lleva se le acaba este otro efecto: las formas de la Furia salvaje de 2024, con la Furia (automatizacion.ts). */
  mientras?: string;
  /** Se va cuando a quien lo lleva se le quita esta condición: «While Poisoned, the target can't regain Hit Points» (secuelas.ts). */
  mientrasCondicion?: string;
  /** Es una maldición aunque no lo diga su nombre (el Rotting Fist de una momia): la quita Remove Curse (disipar.ts). */
  maldicion?: true;
  /** Se quita solo cuando quien lo lleva ataca, o cuando ataca o lanza un conjuro (Puntería firme, la invisibilidad de un rasgo). */
  acabaAl?: 'atacar' | 'atacar-o-lanzar';
  /** La salvación que repite quien lo lleva para librarse (turnos.ts); al superarla se va con las condiciones de su lanzamiento. */
  salvacion?: SalvacionRepetida;
  /** El turno (su `turnoDesde`) en el que ya la repitió y falló. */
  salvadaEn?: number;
  /** Al recibir daño se acaba (Patrón hipnótico) o le toca repetir la salvación (Dominar persona). */
  alDano?: 'acaba' | 'salva';
  /** Ha recibido daño y le debe esa salvación. */
  debeSalvar?: true;
  /** Está en otro plano (Banishment, Maze): su ficha no está en el mapa mientras dure (fichas.ts). */
  fuera?: true;
  /** Con qué prueba acaba el conjuro quien lo lleva, gastando su acción, cuando no hay una condición de por medio (Phantasmal Force). */
  zafar?: NonNullable<DetalleCondicion['zafar']>;
}

/** Las criaturas que trae un conjuro, con su ficha ya calculada para ese lanzamiento. */
export interface InvocaDe {
  /** La entrada del compendio de criaturas: «bestial spirit (land)|xphb». */
  clave: string;
  ficha: Omit<Criatura, 'id' | 'creada' | 'actualizada'>;
  cuantas: number;
  /** Al acabarse el conjuro no se van: se vuelven contra ellos (Conjurar elemental 2014). */
  hostil?: true;
  /** Ataca a todos desde que llega (Summon Lesser Demons): la lleva el Máster. */
  enemiga?: true;
  /** [5e] Tiran su propia iniciativa (las de un grupo, una vez para todas): «Roll initiative for the summoned creatures as a group». Sin él, comparten la de quien las trae y van detrás. */
  iniciativaPropia?: true;
  /** Ya han salido al mapa: no vuelven a salir aunque caigan. */
  puesta?: true;
  /** Adónde pide moverlas quien las trajo, por instancia. */
  pedidos?: Record<string, { x: number; y: number; en: number }>;
  // ── Los compañeros de clase (companeros.ts) ──
  /** Lo trae un rasgo: si cae, su efecto se acaba, y se recupera al descansar su dueño. */
  companero?: true;
  /** Lo que gasta su dueño al mandarle; sin él, nada. */
  orden?: OrdenCompanero;
  /** PV temporales con los que aparece. */
  temporales?: number;
  /** No puede atacar (un familiar sin el Pacto de la cadena). */
  sinAtaques?: true;
  /** Sus ataques dejan lo que diga esa regla (efectosConjuro.ts). */
  regla?: string;
  /** La primera orden va con la misma acción que lo trae. */
  primeraIncluida?: true;
  /** Solo al traerlo: lo que hace además de atacar y lo que gana su dueño. Pasan al efecto y no se guardan aquí. */
  botones?: BotonCompanero[];
  mods?: Modificador[];
  /** Su dueño ha acabado un descanso largo: la ventana del Máster le devuelve los PV. */
  descansa?: true;
}

/** Lo que cuesta darle una orden a un compañero (economia.ts, `gastarOrden`). */
export interface OrdenCompanero {
  que: 'accion' | 'adicional' | 'ataque';
  /** Sin la adicional, en vez de uno de los ataques de su acción de Atacar. */
  oAtaque?: true;
  /** Con esa acción, su dueño también ataca una vez. */
  masAtaque?: true;
  /** La misma orden vale para los demás de este rasgo. */
  juntos?: string;
}

/** Algo que hace un compañero además de atacar (Reparar, Protector, cambiarse de sitio): su botón en la barra de su dueño. */
export interface BotonCompanero {
  nombre: string;
  descripcion: string;
  coste?: string;
  tiradas?: TiradaHab[];
  conjuro?: Partial<DatosConjuro>;
  usosMax?: number;
  recarga?: string;
  regla?: string;
  /** Lo hace solo, sin gastar la orden de su dueño. */
  sinOrden?: true;
  /** Se cambia de sitio con su dueño: los pies de movimiento que gasta y a qué distancia como mucho. */
  cambia?: { pies: number; hasta?: number };
}

/** Lo que espera a su siguiente impacto con un arma. El daño de más va en los `danoExtra` del efecto y se gasta con él. */
export interface GolpeEspera {
  /** Solo cuerpo a cuerpo o solo a distancia. */
  con?: 'cac' | 'dist';
  /** Lo que deja en el objetivo, o la salvación que tiene que hacer. */
  deja?: AlImpactar;
  /** El conjuro sigue tras el golpe (mantiene cegado al objetivo): lo que dice entonces su efecto. Sin él, se acaba. */
  sigue?: string;
  /** Es de un solo ataque: si falla, se pierde (Golpe del céfiro). Su ventaja se va al tirarlo. */
  unAtaque?: true;
  /** Ese ataque y su daño van con esta característica (True Strike 2024). */
  conCar?: Caracteristica;
  /** Lo que ofrece la tarjeta de ese ataque (la llama de Green-Flame Blade). */
  efectos?: EfectoAtaque[];
  /** El ataque que ya ha impactado con él: solo falta su daño. */
  en?: string;
}

/** La salvación que se repite para acabar con un efecto, y lo que le pasa cada vez que la falla. */
export interface SalvacionRepetida {
  car: Caracteristica;
  cd: number;
  /** `dano`: solo cuando recibe daño; `lanzador`: al empezar el turno de quien se lo puso. */
  cuando: 'inicio' | 'fin' | 'dano' | 'lanzador';
  /** Al fallar recibe este daño (Asesino fantasmal). */
  dano?: { formula: string; tipo?: string };
  /** Al fallar gana un nivel de agotamiento (Visión de eones). */
  agotamiento?: true;
  /** La que le toca por recibir daño se tira con ventaja (Tasha's Hideous Laughter). */
  ventajaAlDano?: true;
  /** Cuántas tiene que superar o fallar para que se decida (Carne a piedra: 3 y 3); sin él, una superada basta y no deja de repetirse. */
  hacen?: { exitos: number; fallos: number; /** Lo que le queda al llegar a los fallos. */ alFallar?: string[]; /** Al llegar a los fallos deja lo que tenía y se va a otro plano (Prismatic Spray: violeta). */ fuera?: true; exitosVan?: number; fallosVan?: number };
}

/** `pv`: absorbe solo, hasta 0, y se repone. `dados`: los d8 que le quedan, que se gastan al recibir daño. */
export type Guarda = { pv: number; max: number } | { dados: number; caras: number };

/** Lo que gana quien puso una marca al atacar a quien la lleva. */
export interface ContraMarcado {
  ventaja?: true;
  /** Crítico desde este número del d20. */
  critico?: number;
  /** Daño de más: «5», «1d6». Con `condicion`, se elige al tirarlo («una vez por turno»). */
  dano?: string;
  /** Su tipo; sin él, el del arma. */
  tipoDano?: string;
  condicion?: string;
  /** El marcado tiene desventaja contra quien lo marcó. */
  desventajaSuya?: true;
  /** El marcado tiene desventaja contra todos menos quien lo marcó (Duelo obligado). */
  desventajaOtros?: true;
  /** La ventaja es de cualquiera que le ataque, no solo de quien lo marcó (Fuego feérico). */
  deTodos?: true;
  /** Se gasta con el siguiente ataque contra él (Saeta guía). */
  unaVez?: true;
  /** Tiene desventaja al salvar contra los conjuros de quien lo marcó (Eldritch Strike, golpesDeClase.ts); con `unaVez`, solo en la siguiente. */
  salvaPeor?: true;
  /** No le vale ser invisible (Fuego feérico, Luz estelar). */
  sinInvisible?: true;
}

/** Una acción común que ha pagado un rasgo. `pies`: lo que retrocede si empuja más de 5 (Charger de 2014). */
export interface AccionPagada { comun: 'empujar' | 'derribar' | 'agarrar' | 'esconderse'; pies?: number }

/** En qué convierte un conjuro a su objetivo: la ficha copiada del compendio y las reglas con las que se lanzó. */
export interface FormaDeConjuro extends Pick<FormaSalvaje, 'clave' | 'ficha' | 'edicion'> {
  id: IdTransformacion;
}

/** Un área que se queda en el mapa mientras dura su conjuro (areasMesa.ts). En casillas de su escena. */
export interface AreaEnMapa {
  escenaId: string;
  plantilla: Plantilla;
  /** Cómo es el área del conjuro, para volver a ponerla con el ratón. */
  forma: Area;
  personal?: boolean;
  /** Va con quien lo lanza (Guardianes espirituales): su centro es el de su ficha. */
  sigue?: boolean;
  /** El alcance del conjuro en pies (a distancia), para no recolocarla más lejos. */
  alcancePies?: number;
  /** [5e] «You can designate creatures to be unaffected by it» (Guardianes espirituales): no les afecta a los del bando de quien lo lanza. */
  excluyeAliados?: boolean;
  color: string;
  /** Para repetirlo sobre quien esté dentro (al entrar o al empezar su turno): su salvación y su daño. */
  salvacion?: { car: Caracteristica; cd: number };
  dano?: { partes: ParteDano[]; alSuperar?: 'mitad' | 'nada' | 'todo' };
  /** Le toca a quien acaba su turno dentro, no a quien lo empieza (Rayo de luna 2024); con «entrar», solo a quien entra (abrojos); con «mano», no se repite sola (Patrón hipnótico). */
  cuando?: 'fin' | 'entrar' | 'mano';
  /** Los que ya estaban dentro al ponerla: con «entrar», no han entrado; en las demás, ya les ha tocado en ese turno (`puestaEn`, su `turnoDesde`). */
  yaDentro?: string[];
  puestaEn?: number;
  /** También le toca a quien entra en ella, aunque salga en el mismo movimiento («enters the area for the first time on a turn»). */
  cruzar?: true;
  /** También le toca a quien le cae encima al moverse («whenever the Emanation enters a creature's space»). */
  alLlegar?: true;
  /** A quiénes les ha caído encima, y en qué turno (`turnoDesde`). Va aquí y no en ellos: quien la mueve solo puede escribir en lo suyo. */
  barrido?: { turno: number; ids: string[] };
  /** Su daño es por cada 5 pies que se anda dentro (Spike Growth): lo que se anda lo cuenta `pisadas.ts`. */
  porPies?: true;
  /** Y además, lo de quien acaba su turno dentro, si es otra cosa (Hambre de Hadar: el ácido). */
  fin?: { salvacion?: { car: Caracteristica; cd: number }; dano: { partes: ParteDano[]; alSuperar?: 'mitad' | 'nada' | 'todo' } };
  /** Con qué espacio se lanzó: lo que deja al repetirse sube con él. */
  nivel?: number;
  /** Quien la lanzó ve a través de ella (la oscuridad de Eyes of the Dark y de Shadow Arts 2024). */
  veDentro?: true;
  /** Al empezar cada turno de quien lo lanzó se tira su tabla otra vez (Nathair's Mischief); `desde`: el turno en que lo lanzó, que ya la tiró. */
  tabla?: { cd: number; desde?: number };
  /** Su suelo es terreno difícil: para todos o solo para los enemigos de quien lo lanza. */
  dificil?: 'todos' | 'enemigos';
}

/** De dónde sale un rasgo o habilidad del personaje; decide su icono y su etiqueta. */
export type TipoHabilidadPj = 'raza' | 'clase' | 'subclase' | 'dote' | 'origen' | 'conjuro' | 'homebrew' | 'otro';

/** Qué hace al usarlo: solo se lee, tira quien lo usa, o el enemigo tiene que salvarse. */
export type MecanicaHabilidad = 'texto' | 'tirada' | 'salvacion';

export type TipoTiradaHab = 'ataque' | 'dano' | 'curacion' | 'otra';

/** Una tirada de un rasgo: «1d20 + ataque de conjuros», «8d6 fuego», «2d4+2 curación». */
export interface TiradaHab {
  tipo: TipoTiradaHab;
  formula: string;
  /** Tipo de daño o nota corta: «fuego», «radiante». */
  etiqueta?: string;
  /** Solo en el ataque: suma el bono de ataque de conjuros del personaje. */
  bonoConjuros?: boolean;
  /** Suma el modificador de lanzamiento del personaje (la curación de Curar heridas). */
  modConjuros?: boolean;
  /** No sube con el espacio aunque el conjuro tenga `porNivel` (el frío de Ice Storm). */
  sinEscala?: boolean;
  /** En un daño: de qué paso sale, si el conjuro tiene ataque y salvación. Sin ella, se deduce (habilidades.ts, faseDano). */
  fase?: 'ataque' | 'salvacion';
  /** En una tirada con d20: ventaja o desventaja que lleva siempre (se suma a las de la hoja; si chocan, se anulan). */
  modo?: Modo;
  /** Solo en el ataque: desde qué valor natural del d20 es crítico (19 = 19–20). Sin él, 20. */
  critMin?: number;
  /** Solo en el daño: cómo es su crítico. Sin él, el doble de dados [5e]. */
  critDano?: CritDano;
}

/** Cuándo se puede usar un efecto ligado a un ataque. */
export type DisparoEfecto = 'ataque' | 'impacto' | 'critico' | 'fallo' | 'dano' | 'uso';

/** Qué hace un efecto ligado a un ataque. */
export type TipoEfectoAtaque = 'dano' | 'curacion' | 'salvacion' | 'condicion' | 'otro';

/**
 * Un efecto que acompaña a un ataque, un conjuro o un rasgo (el veneno de una daga, el derribo de un Golpe de
 * maniobra, el 1d6 de fuego al impactar): sale en la tarjeta del ataque en el registro y se tira desde allí, cuando
 * se cumple su disparo. Va igual en armas (Objeto) y en rasgos y conjuros (HabilidadPj).
 */
export interface EfectoAtaque {
  id: string;
  nombre: string;
  descripcion?: string;
  disparo: DisparoEfecto;
  tipo: TipoEfectoAtaque;
  /** Dados del efecto: daño, curación u otra tirada. En `salvacion`, el daño que hace (opcional). */
  formula?: string;
  /** Solo la mitad de lo que salga, hacia abajo (Potent Cantrip al fallar). */
  mitad?: true;
  /** Tipo de daño o nota corta: «veneno», «fuego». */
  etiqueta?: string;
  /** Cómo es su daño si el ataque fue crítico; sin él, el doble de dados. */
  critDano?: CritDano;
  /** Salvación que tiene que hacer el objetivo (en `salvacion` y, si se quiere, en `condicion`). */
  salvacion?: {
    car: Caracteristica;
    cd?: number;
    /** Usa la CD de conjuros de quien ataca (se calcula al atacar y queda fija en la tarjeta). */
    cdConjuros?: boolean;
    /** Si la supera, el daño baja a la mitad (si no, no le hace nada). */
    mitad?: boolean;
    exito?: string;
    alFallar?: string;
  };
  /** Condición que causa: «Derribado», «Envenenado». */
  condicion?: string;
  /** Cuánto dura esa condición: segundos, o hasta el inicio o el final de su próximo turno, o el inicio o el final del de quien ataca. Sin él, hasta que se quite. */
  dura?: number | 'inicioSuyo' | 'finSuyo' | 'inicioTuyo' | 'finTuyo';
  /** Repite la salvación al final de cada uno de sus turnos. */
  repite?: true;
  /** Lo que le hace en cada turno mientras dure. */
  porTurno?: PorTurno;
  /** Empuja (o atrae) al objetivo en línea recta: la Mesa enseña adónde llega y el Máster lo aplica (empuje.ts). */
  empuje?: Empuje;
}

export interface Empuje {
  pies: number;
  atraer?: boolean;
  /** Solo si es de este tamaño o menor. */
  tamanoMax?: Tamano;
  /** Se elige si alejarlo o acercarlo (Telekinetic). */
  ambos?: true;
  /** A la casilla que se elija, no en línea recta (Crusher). */
  libre?: true;
}

export type ModificadorEscalado = Modificador & { escala?: Escala };

/** Lo que sube con el espacio: «+5 por nivel», «+1 objetivo», «+1 cada 2 niveles». */
export type Escala = { suma: number; cadaNiveles?: number; /** Los niveles de espacio en los que sube, si no es cada tantos (Arma mágica 2024: 3 y 6). */ tramos?: number[] };

export type TipoConjuro = 'curacion' | 'mejora' | 'dano' | 'control' | 'utilidad';

/**
 * A quién afecta. `aliado`: se eligen personajes de la party. `yo`: solo quien lo lanza. `enemigo`: criaturas
 * que no están en la party (la mesa aplica el resultado). `punto`: una zona; se pueden marcar aliados atrapados.
 */
export interface ObjetivosConjuro {
  tipo: 'aliado' | 'enemigo' | 'yo' | 'punto';
  base: number;
  escala?: Escala;
  /** Warding Bond: no se puede lanzar sobre uno mismo. */
  excluyeLanzador?: boolean;
}

/** Plantilla de un efecto de conjuro: al lanzarlo se convierte en un EfectoTemporal con los números del espacio usado. */
export interface EfectoConjuro extends Omit<PlantillaEfecto, 'modificadores'> {
  modificadores: ModificadorEscalado[];
  /** PV temporales que da al lanzarlo (False Life). `fijo` y `formula` se suman. */
  pvTemporales?: { formula?: string; fijo?: number; modConjuros?: boolean; escala?: Escala; /** Los vuelve a ganar al empezar cada turno (Heroísmo). */ cadaTurno?: true; /** Se reparten a partes iguales entre los objetivos (Power Word Fortify). */ reparte?: true };
  /** Aid: los PV actuales suben lo mismo que el máximo. */
  subePvActual?: boolean;
}

/**
 * Una forma de lanzar un conjuro (DatosConjuro.modos). Lo que trae sustituye a lo del conjuro; `tiradas: []` y
 * `salvacion: null` quitan las suyas.
 */
export interface ModoConjuro {
  nombre: string;
  /** Una línea con lo que hace esta forma, para la carta. */
  texto?: string;
  conjuro?: Partial<Omit<DatosConjuro, 'nivel' | 'escuela' | 'modos'>>;
  tiradas?: TiradaHab[];
  salvacion?: SalvacionHab | null;
}

/** Lo que hace de un rasgo un conjuro: se lanza gastando un espacio (conjuros.ts) y escala con su nivel. */
export interface DatosConjuro {
  /** 0 = truco, sin espacio. */
  nivel: number;
  escuela?: string;
  concentracion?: boolean;
  /** «You can cast … but only as a ritual» (Spirit Seeker, Knightly Envoy): sin espacios, aunque los tenga de otra clase. */
  soloRitual?: true;
  /** Dados que añade cada nivel por encima del suyo («1d6»). */
  porNivel?: string;
  /** `porNivel` se suma cada tantos niveles (Spiritual Weapon: +1d8 cada 2). */
  porNivelCada?: number;
  /** Truco cuyos dados crecen con el nivel del personaje (5, 11 y 17). */
  escalaTruco?: boolean;
  /** Qué clase de conjuro es: sin él, se deduce de lo que tira (lanzamiento.ts). */
  tipo?: TipoConjuro;
  objetivos?: ObjetivosConjuro;
  /** Efecto temporal que deja: en los objetivos elegidos o, si van a enemigos o a una zona, en quien lo lanza. */
  efecto?: EfectoConjuro;
  /** Cuánto se concentra quien lo lanza si no hay efecto que lo diga (Hold Person). */
  duracion?: Duracion;
  /** Curación sin dados: Heal cura 70; Revivify deja a 1 PV a quien está caído. */
  curaFija?: { base: number; escala?: Escala; soloCaidos?: boolean };
  /** Deja estable a un aliado a 0 PV que está tirando salvaciones de muerte (Spare the Dying). */
  estabiliza?: boolean;
  /** Condiciones que quita al objetivo (la primera que tenga) y si baja un nivel de agotamiento. */
  quita?: { condiciones: string[]; agotamiento?: boolean };
  /** Varias tiradas de ataque de un solo lanzamiento: rayos de Scorching Ray, o Eldritch Blast por tramos de nivel. */
  ataques?: { base: number; escala?: Escala; porTramo?: boolean };
  /** Ataques con arma que da al lanzarlo, sin gastar la acción de Atacar (Swift Quiver). */
  daAtaques?: number;
  /** Algo a elegir al lanzarlo: «{elegido}» se sustituye en sus efectos y etiquetas de daño. */
  elige?: { titulo: string; opciones: string[] };
  /**
   * Formas distintas de lanzarlo, cada una con lo suyo (Agrandar o Reducir, Ceguera o Sordera, las maldiciones de
   * Imponer maldición): se elige al lanzarlo y sus datos sustituyen a los del conjuro (modosConjuro.ts).
   */
  modos?: ModoConjuro[];
  /** Convierte a sus objetivos en otra criatura: se elige al lanzarlo (transformaciones.ts lo pone; no se guarda). */
  transforma?: { id: IdTransformacion; edicion: import('./ediciones').Edicion };
  /** Las condiciones que deja a quien falla la salvación, si no son las de su nombre (condicionesConjuro.ts). */
  condiciones?: { condiciones: string[]; repiteAlFinal?: boolean };
  /** Lo que la app no puede resolver sola y queda en manos de la mesa: sale en la tarjeta. */
  pendiente?: string;
  /** Cuántos dados de golpe gasta quien lo lanza para curarse, o todos los que deje el espacio (dadosVitales.ts). */
  gastaDados?: number | 'todos';
  /** «60 pies», «Toque», «Personal». */
  alcance?: string;
  /** Con número (A2.7): lo copia del compendio al aprenderlo; si falta, se lee del texto (alcanceDe en alcances.ts). */
  alcancePies?: Alcance;
  componentes?: { v?: boolean; s?: boolean; m?: boolean; material?: string };
  /** Se puede lanzar como ritual: sin gastar espacio y 10 minutos más lento. */
  ritual?: boolean;
  /** Se lanza con los usos del rasgo (`usosMax`) en lugar de espacios; sin usos, a voluntad. */
  innato?: boolean;
  /** No es un conjuro: ácido, una red, un veneno (consumibles.ts). Ni cuenta como truco ni se contrarresta. Con 'magico', el poder de un objeto mágico: su daño sí lo es (poderesLanzables.ts). */
  equipo?: true | 'magico';
  /** Una criatura solo lo lanza con esa acción de su ficha («The dragon casts Fear», una legendaria): no sale entre sus conjuros. */
  soloAccion?: true;
  /** Es algo que deja hacer un conjuro ya lanzado (accionesActivas.ts): el efecto del que sale, su regla y su nivel. */
  repite?: { efectoId: string; conjuro: string; base: number; /** El conjuro sigue aunque se gasten sus botones (Golpe del céfiro). */ sigue?: true; /** Con este botón se acaba aunque queden otros (Disipar el bien y el mal). */ acaba?: true; /** Se mide desde la criatura que trajo (invocaciones.ts), no desde quien lo lanza. */ desde?: true; /** Lo que cuesta mandarle (companeros.ts). */ orden?: OrdenCompanero; /** Se queda en la barra aunque se gasten sus usos: vuelven con un descanso. */ fijo?: true; /** Pasa la marca del conjuro a otro (Hunter's Mark, Hex). */ mueveMarca?: true };
  /**
   * Solo en los innatos: cada uso de más lo lanza un nivel más alto, hasta estos usos de una vez (las cargas de una
   * Wand of Fireballs: 1 carga, nivel 3; 2 cargas, nivel 4…).
   */
  subeConUsos?: number;
  /** Característica propia con la que se lanza (los conjuros de raza o de dote); sin ella, la del personaje. */
  caracteristica?: Caracteristica;
  /** Innato que se lanza como si fuera de ese nivel (el Hellish Rebuke del tiefling de 2014, a nivel 2). */
  aNivel?: number;
}

/** La salvación que tiene que hacer el objetivo. */
export interface SalvacionHab {
  car: Caracteristica;
  cd?: number;
  /** Usa la CD de conjuros del personaje en lugar de `cd`. */
  cdConjuros?: boolean;
  /** Qué pasa si la supera: «mitad de daño», «no le afecta». */
  exito?: string;
  /** Qué pasa si la falla, además del daño: «queda apresado 1 minuto». */
  alFallar?: string;
  /** Con ataque y salvación: el objetivo solo se salva si el ataque impacta. */
  soloSiImpacta?: boolean;
}

/**
 * Lo que un rasgo hace por sí solo, además de su texto (mecanicasRasgo.ts). Cada tipo tiene su motor: las armas
 * salen como ataques en la hoja (hoja.ts, `naturales`) y los disparadores se aplican al lanzar conjuros
 * (lanzamiento.ts). Un tipo nuevo es una variante más de esta unión y su motor; los datos viven en el rasgo.
 */
/**
 * Un efecto que el rasgo pone en los ataques de unos conjuros (Explosión repulsiva: empuja 10 pies a quien impacta
 * Eldritch Blast). Sale en el mensaje de cada ataque como los de un arma (efectosAtaque.ts).
 */
export interface EfectoConjuroRasgo {
  tipo: 'efecto-conjuro';
  /** Los conjuros, por su nombre en inglés; o el truco elegido (`opcionElegida`) y, sin elegir, estos. */
  conjuros?: string[];
  conjuroElegido?: string[];
  efecto: EfectoAtaque;
}

export type MecanicaRasgo = ArmaRasgo | DisparadorRasgo | RespuestaRasgo | EfectoConjuroRasgo;

/**
 * P4: lo que un rasgo (casero o no) hace a una tirada ya hecha, con las piezas de P2 (ajustesTirada.ts). Sale como botón
 * de un clic donde vale (atajosTirada.ts): en el registro, en el aviso del golpe que espera y al fallar una salvación.
 * Gasta solo lo suyo: la reacción si se marca, un uso si el rasgo tiene usos y un espacio si es un conjuro con nivel.
 */
export interface RespuestaRasgo {
  tipo: 'respuesta';
  /** Qué tirada: cualquiera con d20 (ataque, prueba o salvación) o solo una clase. */
  tirada: 'd20' | 'ataque' | 'salvacion' | 'prueba';
  /** De quién: tuya, de un aliado, de un enemigo o de cualquiera. */
  de: 'mia' | 'aliado' | 'enemigo' | 'cualquiera';
  /** El ataque de un enemigo: solo contra ti, o contra ti o un aliado (sin él, contra quien sea). */
  contra?: 'mi' | 'aliado';
  /** Solo si cambia algo: lo tuyo o de un aliado, cuando falla una salvación; lo de un enemigo, cuando acierta. */
  soloSiCambia?: boolean;
  /** Sumar o restar dados o un número, repetir el d20 (el nuevo, el mejor o el peor), ventaja, desventaja o fijar el d20. */
  pieza: 'sumar' | 'restar' | 'repetir' | 'repetir-mejor' | 'repetir-peor' | 'ventaja' | 'desventaja' | 'valor';
  /** «1d8», «2», «1d4+prof», «car» (su modificador), «nivel». En `valor`: lo que pasa a valer el d20. */
  cantidad?: string;
  /** Gasta la reacción. */
  reaccion?: boolean;
}

/**
 * Un arma que da el rasgo (las garras de la Senda de la Bestia, la Cuchilla psíquica): un ataque más en la hoja,
 * siempre con competencia, que suma la mejor de `cars` al ataque y al daño.
 */
export interface ArmaRasgo {
  tipo: 'arma';
  /** Único dentro del rasgo: «garras». */
  id: string;
  /** «Garras». */
  nombre: string;
  /** «1d6», o `artes-marciales`: el dado de Artes marciales del monje según su nivel (los brazos del yo astral). */
  dado: string;
  /** El dado cambia desde ese nivel de la clase del rasgo (Perfected Armor: 2d6 desde el 15). */
  dadoDesde?: { nivel: number; dado: string }[];
  /** Tipo de daño en español: «cortante». */
  dano: string;
  /** Características entre las que elige la mejor; sin ellas, Fuerza. */
  cars?: Caracteristica[];
  distancia?: boolean;
  /** «60/120 pies» en las de distancia o arrojadizas. */
  rango?: string;
  /** Alcance cuerpo a cuerpo en pies, si es mayor de 5. */
  alcance?: number;
  /** Cuándo existe: «Mientras estás en furia». Sale como nota. */
  requisito?: string;
  notas?: string[];
  efectos?: EfectoAtaque[];
}

/** Cuándo salta un disparador: al curar o al dañar con un conjuro. */
export type EventoRasgo = 'curacion-conjuro' | 'dano-conjuro';

/** Una cantidad que sale de quien lo lanza: fijo + niveles del espacio + su modificador de una característica. */
export interface CantidadRasgo {
  fijo?: number;
  /** Veces el nivel del espacio con que se lanza (Discípulo de la vida: 1). */
  porNivelEspacio?: number;
  /** Suma el modificador de esa característica (mínimo 0 en los daños: Lanzamiento potente). */
  mod?: Caracteristica;
  /** Lo menos que suma (Alchemical Savant: 1). */
  minimo?: number;
  /** Un dado que se tira con lo demás (Arcane Firearm: «1d8»). */
  dado?: string;
}

/**
 * Una pasiva que cambia lo que hace un conjuro al lanzarlo (Discípulo de la vida: +2 + nivel a la curación). Se
 * comprueba `si` y se aplica `efecto` a la tirada sin que el jugador haga nada; la tarjeta dice de dónde sale.
 */
export interface DisparadorRasgo {
  tipo: 'disparador';
  evento: EventoRasgo;
  si?: {
    /** Nivel mínimo del conjuro (1: no los trucos). */
    nivelMin?: number;
    /** Solo trucos (Lanzamiento potente). */
    soloTrucos?: boolean;
    /** Escuela, como la guarda el compendio: «Evocación». */
    escuela?: string;
    /** Una de estas escuelas (Arcane Conduit: Evocación o Nigromancia). */
    escuelas?: string[];
    /** Solo estos conjuros, por su nombre en inglés (la lista de la subclase: Guided Precision). */
    conjuros?: string[];
    /** El truco elegido al coger el rasgo (`opcionElegida`, Explosión agonizante de 2024); sin elegir, estos. */
    conjuroElegido?: string[];
    /** Solo si el daño es de uno de estos tipos («radiante», «fuego»). */
    tiposDano?: string[];
    /** Solo si cura a alguien que no es quien lo lanza (Sanador bendito). */
    otroObjetivo?: boolean;
    /** Solo con los objetivos que están a 0 PV (Círculo de mortalidad): a los demás, la curación normal. */
    objetivoA0?: boolean;
    /** Solo al gastar un espacio: ni trucos, ni rituales, ni los que lanza gratis (Power from Beyond). */
    conEspacio?: boolean;
    /** Desde ese nivel en la clase del rasgo (Spiritual Focus: 6). */
    nivelRasgo?: number;
    /** Mientras lleve ese efecto (Enhanced Bond: el espíritu de fuego invocado). */
    conEfecto?: string;
  };
  /** `sumar`: a la primera tirada que encaje. `maximizar`: sus dados dan el máximo. `curar-lanzador`: cura a quien lo lanza. */
  efecto: 'sumar' | 'maximizar' | 'curar-lanzador';
  cantidad?: CantidadRasgo;
}

/**
 * Un rasgo o habilidad de la ficha (raza, clase, subclase, dote, conjuro, algo casero…), con su texto
 * completo y, si hace falta, tiradas, una salvación del enemigo y usos que vuelven con un descanso.
 */
/**
 * Una resistencia a un tipo de daño que el personaje elige y puede cambiar (A2.12): al descansar (Fiendish Resilience,
 * Planar Wanderer) o al empezar su turno (Elemental Epitome). Se elige en la ficha; la hoja aplica la elegida.
 */
export interface ResistenciaVariable {
  /** Los tipos que se pueden elegir, en español (TIPOS_DANO). */
  de: string[];
  cambia: 'descanso-largo' | 'descanso' | 'turno' | 'conjuro-transmutacion';
  /** Lo que hay que recordar: «Solo mientras dure tu Sintonía elemental». */
  nota?: string;
  /** Además de las resistencias, otros beneficios a elegir (Transmuter's Stone: visión en la oscuridad, velocidad…). */
  beneficios?: BeneficioVariable[];
  /** Lo que se gana siempre que haya algo elegido (Transmuter's Stone de 2024: competencia en salvaciones de CON). */
  comun?: Modificador[];
}

/** Un beneficio a elegir que no es una resistencia: su nombre y lo que cambia en la hoja. */
export interface BeneficioVariable {
  nombre: string;
  mods: Modificador[];
}

export interface HabilidadPj {
  id: string;
  nombre: string;
  tipo?: TipoHabilidadPj;
  /** «Acción adicional», «Reacción», «Nivel 3 · concentración». */
  coste?: string;
  descripcion?: string;
  /** Sin ella, solo texto. */
  mecanica?: MecanicaHabilidad;
  tiradas?: TiradaHab[];
  salvacion?: SalvacionHab;
  usos?: number;
  usosMax?: number;
  /** De un compañero: se cambia de sitio con su dueño (companeros.ts). */
  cambia?: BotonCompanero['cambia'];
  /** «Descanso corto» o «Descanso largo» (como la recarga de los objetos). */
  recarga?: string;
  /** De un rasgo que vuelve «tras 1d4 descansos largos», ya gastado y tirado el dado: los que le faltan (uso.ts). */
  descansosFaltan?: number;
  /** Antes de la versión 7: una sola tirada (se pasa a `tiradas` al migrar). */
  tirada?: string;
  efectoTirada?: EfectoTirada;
  /** Lo que cambia en la hoja mientras lo tiene (una dote, un rasgo de raza). Al borrarlo, deja de contar. */
  modificadores?: Modificador[];
  /** Es un conjuro y se lanza gastando espacios. */
  conjuro?: DatosConjuro;
  /** Un conjuro aprendido que tiene preparado hoy (no cuenta para quien no prepara: conjuros.ts, preparadosMax). */
  preparado?: boolean;
  /** Entrada del compendio de la que sale. */
  compendioId?: string;
  /** El rasgo que originó esta elección (una opción de espíritu totémico viene de «Path of the Totem Warrior»). */
  origen?: string;
  /** Imagen subida o elegida en el compendio. */
  iconoUrl?: string;
  /** Icono general elegido cuando el rasgo no tiene imagen. */
  icono?: string;
  /** Efectos que acompañan a sus ataques o a su uso (efectosAtaque.ts). */
  efectosAtaque?: EfectoAtaque[];
  /**
   * Quién da el conjuro, para pintarlo aparte en la ficha: un rasgo de su clase o su subclase (siempre preparado) o un
   * objeto (mientras haga efecto, o elegido de la lista que amplía).
   */
  fuente?: FuenteConjuro;
  /** Sus usos (`usos`/`usosMax`) son lanzamientos gratis, sin espacio, además de poder lanzarlo con espacios. */
  usosGratis?: boolean;
  /** Tiene tantos usos como su bonificador por competencia: suben solos con el nivel (usosRaza.ts, `usosPorCompetenciaDe`). */
  usosPb?: boolean;
  /** Sus usos se han leído de su texto (recetaTexto.ts) y suben con el nivel; sin ella, los ha puesto alguien a mano. */
  usosTexto?: boolean;
  /** Lo que hace solo: armas que añade a la hoja y pasivas que se aplican al lanzar conjuros (mecanicasRasgo.ts). */
  mecanicas?: MecanicaRasgo[];
  /** Una resistencia que se elige y se puede cambiar (Fiendish Resilience, A2.12): de qué tipos y cuándo se cambia. */
  resistenciaVariable?: ResistenciaVariable;
  /** El tipo elegido ahora (de `resistenciaVariable.de`); sin él, ninguna. */
  resistenciaElegida?: string;
  /** Dados guardados para usar más tarde: los d20 de Presagio (Portent) del último descanso largo. */
  dadosGuardados?: number[];
  /** El conjuro que daba su subclase (su id del compendio) y al que sustituye este: aquel no vuelve a la ficha solo (cambiosNivel.ts). */
  enLugarDe?: string;
  /** La opción elegida al coger la dote (Strike of the Giants: «Fire Strike»); limita su «Al usarlo, elige». */
  opcionElegida?: string;
  /** Lo que se vuelve a elegir tras cada descanso largo: el segundo del reloj en que se cambió. Un descanso largo lo borra (elegirRaza.ts). */
  elegidaEn?: number;
  /** De una raza o una dote que deja elegir con qué característica se lanzan sus conjuros: entre cuáles y la elegida (conjurosOtorgados.ts). */
  carConjuros?: { de: Caracteristica[]; elegida?: Caracteristica };
  /** Homebrew: lo que hace, con fórmulas que suben con el nivel (rasgosCaseros.ts, recetaCasera.ts). */
  casero?: import('./tiposCasero').CaseroEnFicha;
}

export type FuenteConjuro = { tipo: 'clase' | 'subclase' | 'objeto'; nombre: string };

/**
 * Un conjuro que da un objeto (conjurosObjeto.ts). `aprender`: lo tiene en la ficha mientras el objeto hace efecto;
 * `lista`: se suma a los conjuros que puede elegir. Con `gratis`, además se lanza esas veces sin espacio.
 */
export interface ConjuroDeObjeto {
  /** El conjuro tal cual, copiado del compendio o escrito a mano (su id no se usa). */
  hechizo: HabilidadPj;
  modo: 'aprender' | 'lista';
  gratis?: { usos: number; descanso: 'largo' | 'corto' };
}

/**
 * Una capacidad propia de un objeto (el aliento de fuego de una espada, el paso brumoso de unas botas): un rasgo como los
 * de la ficha (tiradas, salvación, efectos, usos que vuelven con un descanso) con lo que solo tiene un objeto. Mientras
 * el objeto hace efecto, sale en la barra de quien lo lleva y se usa desde allí (habilidadesObjeto.ts). Sus
 * `modificadores` no se usan: lo que cambia en la hoja va en los del propio objeto.
 */
export interface HabilidadObjeto extends HabilidadPj {
  /** «30 pies», «Toque», «Personal». */
  alcance?: string;
  /** «Una criatura que puedas ver». */
  objetivo?: string;
  /** «Cono de 15 pies», «Esfera de 20 pies de radio». */
  area?: string;
  /** «1 minuto», «Hasta el final de tu siguiente turno». */
  duracion?: string;
  /** Cuándo se puede usar: «Solo con la espada desenvainada», «Al quedarte a 0 PV». */
  requisito?: string;
  /**
   * Un conjuro que lanza, por su nombre («Misty Step»). Con sus datos en `conjuro` (innato: gasta las cargas o los usos
   * del objeto) se lanza entero, con objetivos y plantilla. Los que enseña de verdad van en `Objeto.conjuros`.
   */
  conjuroAsociado?: string;
  /** Gasta esas cargas del objeto en vez de tener usos propios. */
  cargas?: number;
  /** Lo que le pone a quien lo usa mientras dura (volar 10 minutos, resistencia al fuego 1 hora). */
  alUsar?: PlantillaEfecto;
  /** Devuelve un espacio de conjuro gastado, el más alto hasta ese nivel (Pearl of Power: 3). */
  recuperaEspacio?: number;
  /** Lo que sube para siempre a quien la usa (un manual que se lee: +2 CON, hasta 30): queda como un rasgo en su ficha. */
  paraSiempre?: Modificador[];
  /** Gasta el propio objeto: al usarla se va una unidad (un pergamino se deshace al leerlo). */
  consume?: boolean;
}

/** Lo que un objeto aplica a quien lo usa (sin id: se crea al usarlo). */
export type PlantillaEfecto = Omit<EfectoTemporal, 'id'>;

export interface Personaje {
  id: string;
  nombre: string;
  raza: string;
  trasfondo?: string;
  /** Edición de las reglas con las que se creó; si falta, la de la party (ediciones.ts, `edicionPj`). */
  edicion?: Edicion;
  /** Ids de la munición que tiene cargada, una de cada clase (municion.ts). */
  municion?: string[];
  /** La munición corriente que ha disparado en este combate, para recoger la mitad al acabar (municion.ts). */
  disparada?: { objeto: Objeto; n: number }[];
  /** Edición del catálogo de conjuros que usa, aparte de la de las reglas; si falta, la de `edicion`. */
  edicionConjuros?: Edicion;
  /** Se creó con las reglas opcionales de Tasha (origen personalizado), que son aparte de la edición. */
  tasha?: boolean;
  /** Descripción física y de aspecto. */
  descripcion?: string;
  /** Cada clase con su nivel y, si ya la eligió, su subclase (nombre del manual e id del compendio). */
  clases: { clase: string; nivel: number; subclase?: string; subclaseId?: string; /** Es una clase casera (su id en `clasesCaseras`), y de qué clase del manual hace para los rasgos oficiales. */ casera?: string; cuentaComo?: string }[];
  /** Los niveles subidos con el compendio, en orden: qué se eligió y qué dio cada uno (rehacerNivel.ts). Los de antes de guardarlo no están. */
  niveles?: NivelGanado[];
  px?: number;
  pvActual: number;
  /** PV temporales: el daño los gasta antes que los normales y no se suman entre sí. */
  pvTemporales?: number;
  /** PV máximos sin objetos ni hambre. */
  pvMax: number;
  fue: number; des: number; con: number; int: number; sab: number; car: number;
  /** Condiciones activas: las de D&D (CONDICIONES, en minúscula) o cualquier otra escrita a mano. El agotamiento va aparte. */
  condiciones: string[];
  /** Quién puso cada condición, cuánto dura y cómo se quita (actor.ts), con la clave de la condición en minúscula. */
  detalleCondiciones?: Record<string, DetalleCondicion>;
  /** Nivel de agotamiento de 0 a 6 (condiciones.ts); qué hace cada nivel depende de la edición. */
  agotamiento?: number;
  resistencias: string[];
  /** Antes de la versión 7: rasgos cortos con usos. Al migrar pasan a `habilidades`. */
  rasgos?: Rasgo[];
  imagenUrl?: string;
  /** Su token para la Mesa (A5.1): otra imagen, aparte del retrato, que trae el jugador con su propio marco. */
  tokenUrl?: string;
  monedas: Monedas;
  /** [casera] Saciedad de 0 a 7 (SACIEDAD_MAX). */
  saciedad: number;
  color: string;
  /** Cómo son sus dados en las tiradas; si falta, salen de su color (dados.ts). */
  dados?: EstiloDados;
  // Datos de la ficha que las reglas necesitan; si faltan, se deducen de la clase y la raza (hoja.ts)
  competencias?: {
    salvaciones?: Caracteristica[]; habilidades?: Habilidad[]; pericia?: Habilidad[];
    /** Competencias con armas, armaduras y herramientas añadidas a mano o elegidas; el resto sale de sus rasgos (competenciasEquipo.ts). */
    armas?: string[]; armaduras?: ('ligera' | 'media' | 'pesada' | 'escudos')[]; herramientas?: string[];
  };
  /**
   * Idiomas elegidos o añadidos a mano (C-6). Los fijos (raza, trasfondo, clase) no se guardan: salen de lo que es el
   * personaje (idiomas.ts, `idiomasDe`).
   */
  idiomas?: string[];
  /** Velocidad a pie en pies. */
  velocidad?: number;
  tamano?: Tamano;
  /**
   * Espacio propio en pies («15», «20 × 40»), si no es el de su tamaño (Agrandar, una forma salvaje grande): manda
   * sobre `tamano` en el tablero (distancias.ts, `espacioDeTexto`).
   */
  espacio?: string;
  /** Característica de lanzamiento de conjuros; null si no lanza. */
  caracteristicaConjuros?: Caracteristica | null;
  /** Defensa sin armadura del bárbaro (con) o del monje (sab): 10 + DES + esa característica. */
  caSinArmadura?: Caracteristica | null;
  /** Bonos de CA que no vienen de objetos (estilo de combate Defensa, conjuros…). */
  caExtra?: number;
  /** Efectos temporales activos. */
  efectos?: EfectoTemporal[];
  /** Espacios de conjuro gastados por nivel (índice 0 = nivel 1). Se recuperan con un descanso largo. */
  espaciosUsados?: number[];
  /**
   * [5e] Espacios creados con puntos de hechicería por encima de los suyos (índice 0 = nivel 1). Se gastan los
   * primeros y desaparecen con el descanso largo.
   */
  espaciosCreados?: number[];
  /** Espacios máximos puestos a mano (subclases como el Caballero arcano); si faltan, salen de la clase. */
  espaciosMax?: number[];
  /** Espacios de magia del pacto (brujo) gastados. Se recuperan con un descanso corto. */
  pactoUsados?: number;
  /** Dados de golpe gastados por caras («8»: d8). Se gastan en los descansos cortos y vuelven con los largos (descanso.ts). */
  dadosGolpeUsados?: Partial<Record<string, number>>;
  /** Salvaciones de muerte a 0 PV (automatizacion.ts). Se reinician al recuperar PV. */
  /** Lo que lleva gastado en el turno del combate (economia.ts). */
  economia?: Economia;
  /** `enTurno`: el turno del combate (su `turnoDesde`) en que tiró la última salvación de muerte (turnos.ts). */
  muerte?: { exitos: number; fallos: number; enTurno?: number };
  /** Lo de cada turno ya resuelto en este turno (porTurno.ts): el daño continuo de un efecto, por ejemplo. */
  turnoHecho?: Record<string, number>;
  /** Rasgos y habilidades, en el orden en que se enseñan (desde la versión 7 incluyen los antiguos `rasgos`). */
  habilidades?: HabilidadPj[];
  /** La bestia en la que está transformado con Forma salvaje (formaSalvaje.ts); sin ella, en su forma de siempre. */
  forma?: FormaSalvaje;
  /** [2024] Sus formas conocidas para Forma salvaje: las claves del compendio de criaturas («wolf|xmm»). */
  formasConocidas?: string[];
  /**
   * Bestias añadidas a mano a su Forma salvaje, aunque se pasen de su nivel o no vuelen aún (lo que le deje el Máster),
   * y las que ha quitado de su lista porque no le interesan o no las ha visto (formasDruida.ts).
   */
  formasExtra?: string[];
  formasOcultas?: string[];
  /** [2024] Tras un descanso largo puede cambiar una de sus formas conocidas: true mientras no la haya cambiado. */
  formaCambiable?: boolean;
  /**
   * [2024] Los canjes de Forma salvaje por espacios que ya ha hecho y no puede repetir hasta el descanso largo:
   * «resurgimiento» (Resurgimiento salvaje, un uso por un espacio de nivel 1) y «mago» (Archidruida, Mago de la naturaleza).
   */
  formaCanjes?: ('resurgimiento' | 'mago')[];
  /** Los interruptores de la barra que ha tocado (pasivas.ts). */
  pasivas?: Record<string, boolean>;
  /** Qué hace la app con cada una de sus reacciones; la que no está, se pregunta (preferencias.ts). */
  reacciones?: Record<string, 'sola' | 'nunca'>;
  /** Lo que ha explorado en cada escena con la visión encendida, para verlo igual desde cualquier dispositivo (explorado.ts). */
  explorado?: import('./explorado').Explorado;
  /** Homebrew: las clases y subclases caseras que lleva, enteras (clasesCaseras.ts). */
  clasesCaseras?: import('./tiposCasero').ClaseCasera[];
  subclasesCaseras?: import('./tiposCasero').SubclaseCasera[];
}

// ── Objetos ────────────────────────────────────────────────────────

/** [5e] Propiedades de arma del Manual del Jugador, más los materiales que importan en reglas. */
export type PropiedadArma =
  | 'ligera' | 'sutil' | 'pesada' | 'dosManos' | 'versatil' | 'alcance' | 'arrojadiza' | 'municion' | 'recarga'
  | 'especial' | 'plateada' | 'adamantina';

export type TipoArmadura = 'ligera' | 'media' | 'pesada' | 'ropa';

export interface DatosArmadura {
  tipo: TipoArmadura;
  /** CA base: 11 el cuero, 18 las placas. */
  caBase: number;
  /** Tope del modificador de DES; null = sin tope. Por defecto: ligera sin tope, media 2, pesada 0. */
  desMax?: number | null;
  /** [5e] Con menos FUE, −10 pies de velocidad. */
  fueMin?: number;
  sigiloDesventaja?: boolean;
}

export type DanoExtra = { dado: string; tipo?: string; condicion?: string };

/**
 * Qué cambia un modificador. Los numéricos suman `valor` (o lo fijan como mínimo con `fijar`, como el
 * Guantelete de poder de ogro que deja la FUE en 19). Los de texto usan `texto`.
 */
export type ObjetivoMod =
  | `car:${Caracteristica}`
  | 'ca' | 'caBase' | 'iniciativa' | 'competencia' | 'pvMax' | 'pvNivel' | 'carga'
  | 'ataque' | 'ataque:cac' | 'ataque:dist' | 'ataque:conjuro'
  // Solo cuerpo a cuerpo con Fuerza (Ataque temerario de 2014); con Fuerza, también lanzando (el de 2024)
  | 'ataque:cac:fue' | 'ataque:fue'
  // Solo el golpe desarmado (Wraps of Unarmed Power)
  | 'ataque:desarmado' | 'dano:desarmado'
  | 'dano' | 'dano:cac' | 'dano:dist' | 'danoExtra' | 'critico'
  // Solo con Fuerza (la Furia [5e]): en cualquier ataque, o solo cuerpo a cuerpo
  | 'dano:fue' | 'dano:cac:fue'
  | 'cdConjuros'
  | 'salv:todas' | `salv:${Caracteristica}`
  // [5e] Las salvaciones de muerte (la ventaja de Durable o Faro de esperanza va con `aplicaA: ['salv:muerte']`)
  | 'salv:muerte'
  // [5e] Solo la salvación de CON para mantener la concentración (War Caster, Eldritch Mind)
  | 'salv:concentracion'
  | 'pruebas:todas' | `prueba:${Caracteristica}` | `hab:${Habilidad}`
  | 'pasiva:percepcion' | 'pasiva:investigacion' | 'pasiva:perspicacia'
  | `vel:${Movimiento5e}`
  | 'sentido:oscuridad' | 'sentido:ciega' | 'sentido:temblor' | 'sentido:verdadera'
  | 'resistencia' | 'inmunidad' | 'vulnerabilidad' | 'inmuneCondicion'
  | 'compSalv' | 'compHab' | 'pericia'
  | 'ventaja' | 'desventaja' | 'nota'
  // Economía de acción (economia.ts): acciones, adicionales y reacciones de más (Acelerar, un rasgo, un objeto)
  | 'acciones' | 'adicionales' | 'reacciones'
  // [5e] Acelerar (Haste): dobla todas sus velocidades
  | 'velocidadDoble'
  // Lo que dejan los conjuros en quien falla (efectosConjuro.ts): suma o resta a todas sus velocidades, a la mitad, a 0, un
  // tope, y sin recuperar PV o sin ataques de oportunidad
  | 'velocidad' | 'velocidadMitad' | 'velocidadCero' | 'velocidadMax' | 'sinCuracion' | 'sinOportunidad' | 'noProvoca'
  // [5e] Trance of Order: su d20 no baja de `valor` en ataques, pruebas y salvaciones, y nadie le ataca con ventaja
  | 'minimoD20' | 'sinVentajaContra'
  // Al caer a 0 PV sin morir se queda con `valor` y el efecto se acaba (Death Ward); CA de más solo contra ataques cuerpo a
  // cuerpo (la Parada de Duelista defensivo en 2024); y el arma principal es la del pacto (hoja.ts)
  | 'noCae' | 'ca:cac' | 'armaPacto';

export interface Modificador {
  objetivo: ObjetivoMod;
  valor?: number;
  /** Solo numéricos: el valor pasa a ser al menos `valor` en lugar de sumarse. */
  fijar?: boolean;
  /** Tipo de daño, condición, habilidad, característica o texto libre, según el objetivo. */
  texto?: string;
  /** Solo en ventaja y desventaja: las tiradas de la hoja a las que se aplica sola (sin él, es un aviso de texto). */
  aplicaA?: ObjetivoMod[];
  /** Solo los que suman: no sube el total por encima de esto («hasta un máximo de 20»). */
  hasta?: number;
  /** Bono con dados en lugar de `valor` (Bless: +1d4): se tira junto al d20. En `pvMax` se tira al lanzarlo. */
  dado?: string;
  /** Solo en `caBase`: característica que se suma a la CA base (Mage Armour: 13 + DES). */
  sumaCar?: Caracteristica;
  /** Solo en `caBase`: más características que se suman (Bardo de la Danza: 10 + DES + CAR). */
  sumaCars?: Caracteristica[];
  /** Solo en `caBase` y `ca`: no vale con escudo (Dazzling Footwork, Bracers of Defense). */
  sinEscudo?: boolean;
  /** Solo en `ca`: no vale con armadura puesta (Bracers of Defense). */
  sinArmadura?: boolean;
  /** Solo en `danoExtra`: no va siempre, se elige al tirar el daño («una vez por turno»: Revelación celestial). */
  condicion?: string;
}

/** Qué hace la tirada de un objeto al usarlo: curar a quien lo usa, daño que se anuncia o solo el número. */
export type EfectoTirada = 'curacion' | 'dano' | 'otro';

/** Dados que tira un objeto al usarlo (Poción de curación: 2d4+2, curación). */
export interface TiradaUso {
  /** «2d4+2», «1d6 + 1d4» */
  formula: string;
  efecto: EfectoTirada;
}

/**
 * Lo que hace de un objeto una bolsa, alforja o cofre pequeño: ocupa una casilla y guarda otros objetos en
 * su propia rejilla (los de dentro llevan `dentroDe` con su id). Una bolsa no puede ir dentro de otra.
 */
export interface DatosContenedor {
  /** Color del borde de su casilla, para reconocerla de un vistazo. */
  color?: string;
  /** Cuántas casillas tiene como máximo; sin él, no tiene límite. */
  capacidad?: number;
  /** Bolsa mágica (de contención): lo de dentro no pesa, o pesa siempre `pesoFijoKg`. */
  magica?: boolean;
  /** Solo en la mágica: peso fijo del contenido (0 o vacío = no pesa). */
  pesoFijoKg?: number;
}

export interface Objeto {
  id: string;
  /** Es un puñado de monedas dejado en el suelo (cosasMapa.ts): al cogerlo van a una bolsa, nunca al inventario. */
  monedas?: Monedas;
  nombre: string;
  imagenUrl?: string;
  icono: ClaveIcono;
  /** Edición de D&D a la que pertenece (para filtrar en la biblioteca); si falta, vale para las dos. */
  edicion?: Edicion;
  tipo?: TipoObjeto;
  categoria: Categoria;
  subtipo?: string;
  rareza: Rareza;
  cantidad: number;
  pesoKg: number;
  valorPo: number;
  requiereSintonizacion?: boolean;
  /** Maldito: una vez equipado no se puede desequipar (ni moverlo, darlo, borrarlo o romper su sintonía) hasta que el DM levante la maldición. */
  maldito?: boolean;
  sintonizado?: boolean;
  /** Lo que le ha quitado la corrosión, en positivo (corrosion.ts): a la CA que da, al ataque (2024) o al daño (2014). */
  corrosion?: { ca?: number; ataque?: number; dano?: number };
  /** Una luz de mano (antorcha, lámpara, linterna) equipada pero apagada: no alumbra (luzMano.ts). */
  apagada?: boolean;
  ranuraEquipo?: TipoRanura | null;
  /** Objetos sin ranura (piedras, varitas…) que hacen efecto con solo llevarlos encima. */
  funcionaSinEquipar?: boolean;
  modificadores?: Modificador[];
  // Armas
  tipoArma?: 'sencilla' | 'marcial';
  dado?: string;          // «1d8»
  dadoVersatil?: string;  // «1d10»
  tipoDano?: string;      // «cortante»
  /** +X al ataque y al daño de esta arma, o a la CA de una armadura o escudo. */
  bonoMagico?: number;
  bonoAtaque?: number;
  bonoDano?: number;
  propiedades?: PropiedadArma[];
  /** Propiedades caseras sin regla automática. */
  otrasPropiedades?: string[];
  rango?: string;         // «20/60 pies» de arrojadiza o munición
  /** Rango de crítico: 19 = crítico con 19 y 20. */
  critico?: number;
  /** Cómo es el daño de su crítico; sin él, el doble de dados [5e]. */
  critDano?: CritDano;
  /** Ventaja o desventaja que lleva siempre su ataque (se suma a las de la hoja; si chocan, se anulan). */
  modoAtaque?: Modo;
  danosExtra?: DanoExtra[];
  /** Efectos que acompañan a sus ataques: veneno al impactar, derribo en un crítico… (efectosAtaque.ts). */
  efectosAtaque?: EfectoAtaque[];
  // Armaduras y escudos
  armadura?: DatosArmadura;
  /** CA que da un escudo (2 en uno normal). */
  bonoCa?: number;
  cargas?: number;
  cargasMax?: number;
  recarga?: string;
  efectos?: string;
  /** Efecto temporal que aplica a quien lo usa (Poción de fuerza de gigante: FUE 21 durante 1 hora). */
  alUsar?: PlantillaEfecto;
  /** Dados que tira al usarlo; si falta, se buscan en el texto de los efectos («Recuperas 2d4+2 PV»). */
  tiradaUso?: TiradaUso;
  descripcion?: string;
  notas?: string;
  /** [casera] Puntos de saciedad que da cada unidad de comida (0 = no se come sola). */
  saciedad?: number;
  propietario: Propietario;
  equipadoEn: Equipado | null;
  creadoPor?: string;
  /** Ficha de la biblioteca de la que sale (biblioteca.ts). */
  fichaId?: string;
  /** Celda que ocupa en la rejilla de su dueño (o de su bolsa); sin ella, va al primer hueco. */
  posicion?: number;
  /** Es una bolsa: guarda otros objetos. */
  contenedor?: DatosContenedor;
  /** Lo que le ha puesto un artífice (infusiones.ts): qué, quién, cuándo y cómo era antes, para deshacerlo. `creado`: lo ha hecho entero y al acabar desaparece. */
  infusion?: { nombre: string; de: string; fecha: number; dano?: string; creado?: true; antes: { campos: Partial<Objeto>; quitar?: (keyof Objeto)[] } };
  /** Conjuros que enseña o que suma a la lista de quien lo lleva, mientras haga efecto (conjurosObjeto.ts). */
  conjuros?: ConjuroDeObjeto[];
  /** Espacios de conjuro de más que da mientras hace efecto, por nivel (índice 0 = nivel 1). */
  espaciosExtra?: number[];
  /** Sus capacidades propias, cada una con su nombre, su uso y sus datos (habilidadesObjeto.ts). */
  habilidades?: HabilidadObjeto[];
  /** Lanzamientos gratis gastados de cada conjuro de `conjuros`, por su índice; vuelven con su descanso. */
  usosConjuros?: Record<string, number>;
  /** Id de la bolsa en la que está. Tiene el mismo dueño que la bolsa y nunca es otra bolsa. */
  dentroDe?: string;
  /** Bolsa privada: id del personaje cuyo jugador es el único que ve lo que hay dentro. */
  privadaPara?: string;
  /** Oculto en la biblioteca: id del personaje cuyo jugador es el único que lo ve allí. */
  ocultoPara?: string;
  /**
   * Qué ven de él los jugadores (A1.3; visibilidad.ts). Sin él, a la vista. «ninguno»: oculto, solo lo ve el DM (botín
   * preparado que aún no han encontrado). «limitado»: sin identificar, ven su `aspecto` y no lo que es de verdad.
   */
  acceso?: 'ninguno' | 'limitado';
  /** Solo lo ven (además del DM) los jugadores de estos personajes. Sin él, todos. */
  loVen?: string[];
  /** Lo que ven los jugadores de un objeto sin identificar: «Poción desconocida» y su dibujo. */
  aspecto?: AspectoObjeto;
  /**
   * [2024] Qué tipo de arma es, en inglés como en el compendio («Longsword»), para la maestría con armas (maestrias.ts).
   * Lo pone el compendio al crearla; sin él, se mira el nombre.
   */
  armaBase?: string;
}

/** La cara de un objeto sin identificar (A1.3). */
export interface AspectoObjeto {
  nombre: string;
  icono?: ClaveIcono;
  imagenUrl?: string;
  descripcion?: string;
}

/** Campos que describen un objeto y no dependen de quién lo tiene ni cuántos hay: lo que guarda la biblioteca. */
export const CAMPOS_FICHA = [
  'nombre', 'imagenUrl', 'icono', 'edicion', 'tipo', 'categoria', 'subtipo', 'rareza', 'pesoKg', 'valorPo', 'requiereSintonizacion',
  'ranuraEquipo', 'funcionaSinEquipar', 'maldito', 'modificadores', 'tipoArma', 'dado', 'dadoVersatil', 'tipoDano', 'bonoMagico', 'bonoAtaque',
  'bonoDano', 'propiedades', 'otrasPropiedades', 'rango', 'critico', 'critDano', 'modoAtaque', 'danosExtra', 'efectosAtaque', 'armadura', 'bonoCa', 'cargasMax', 'recarga',
  'efectos', 'alUsar', 'tiradaUso', 'descripcion', 'notas', 'saciedad', 'contenedor', 'conjuros', 'espaciosExtra', 'armaBase',
  'habilidades',
] as const;

export type DatosFicha = Pick<Objeto, (typeof CAMPOS_FICHA)[number]>;

/** Un objeto conocido por la party, lo tenga alguien o no. Se guarda solo al crear o editar objetos. */
export interface FichaObjeto extends DatosFicha {
  id: string;
  creada: number;
  actualizada: number;
  creadaPor?: string;
  /** Quién lo tenía la última vez que alguien lo llevaba: «Murdok», «Alijo de la party». */
  ultimoDueno?: string;
  /** Oculta: solo la ve en la biblioteca el jugador de este personaje. */
  ocultaPara?: string;
  /**
   * Reservada (visibilidad.ts, la pone sincronizarBiblioteca): todos sus objetos están en bolsas privadas de este
   * personaje, así que solo su jugador la ve en la biblioteca.
   */
  soloPara?: string;
  /** Reservada al DM: todos sus objetos están ocultos, sin identificar o a la vista de solo algunos. */
  soloDm?: true;
  /** Carpeta del Máster, con ruta «Arco 2/Cripta de Vell» (bibliotecaMaster.ts). */
  carpeta?: string;
  /** Etiquetas del Máster, en minúsculas: «veneno», «élfico». */
  etiquetas?: string[];
}

// ── Bestiario ──────────────────────────────────────────────────────

export type Actitud = 'agresiva' | 'no agresiva' | 'desconocida';
export type TipoHabilidad = 'rasgo' | 'accion' | 'reaccion' | 'legendaria';

export interface HabilidadCriatura {
  id: string;
  tipo: TipoHabilidad;
  /** Sin nombre ni descripción: la party sabe que tiene algo, pero no qué. */
  nombre?: string;
  /** «+5, 2d6+3 perforante» */
  detalle?: string;
  descripcion?: string;
  // Lo mismo que un rasgo de la ficha (HabilidadPj), para tirarlo desde el bestiario y, más adelante, desde la Mesa
  /** «Recarga 5-6», «3/día», «Cuesta 2 acciones». */
  coste?: string;
  /** Sin ella, solo texto. */
  mecanica?: MecanicaHabilidad;
  tiradas?: TiradaHab[];
  salvacion?: SalvacionHab;
  efectosAtaque?: EfectoAtaque[];
  usosMax?: number;
  recarga?: string;
  /**
   * Comparte la recarga con las de su mismo grupo (los dos alientos de un dragón metálico de 2014): mientras una se
   * recarga, las demás tampoco se pueden usar.
   */
  recargaGrupo?: string;
  // ── Ficha estructurada (fichaCriatura.ts): lo que la Mesa usa sola en combate ──
  /** Lo que gasta usarla en combate. Sin él, se deduce de su tipo (acción, reacción, legendaria) o de `coste`. */
  gasto?: GastoCriatura;
  /** En una acción legendaria: cuántas acciones legendarias cuesta (1 si falta). */
  gastoLegendario?: number;
  /** El ataque o la acción con daño, con sus números: la Mesa lo tira y lo aplica sola (ataqueCriatura.ts). */
  ataque?: AtaqueCriatura;
  /** Icono propio (clave de iconosBg3 o una imagen); sin él, el de su clase de ataque o de su tipo. */
  iconoUrl?: string;
  /** Cuándo se puede usar (acciones legendarias, reacciones): «Al final del turno de otra criatura». */
  condicionUso?: string;
  /**
   * Solo en los rasgos (pasivas): `texto` solo se lee; `auto` hace efecto siempre (sus modificadores y disparos);
   * `manual` se enciende y se apaga a mano desde la ficha o el tablero (un efecto con sus modificadores).
   */
  automatizacion?: 'texto' | 'auto' | 'manual';
  /** Lo que cambia mientras hace efecto (ventaja en salvaciones, resistencia, +CA…): el mismo sistema que las dotes. */
  modificadores?: Modificador[];
  /** Lo que hace sola en un momento del combate (al empezar su turno, al impactar…). */
  disparos?: DisparoPasiva[];
}

/** Lo que gasta una acción de criatura en su turno. */
export type GastoCriatura = 'accion' | 'adicional' | 'reaccion' | 'legendaria' | 'libre';

/** Una parte del daño de un ataque de criatura: «2d6 + FUE cortante», «1d6 frío». */
export interface ParteDanoCriatura {
  /** Cuántos dados (0: solo el bono). */
  cantidad: number;
  /** Caras del dado: 4, 6, 8, 10, 12 o 20. */
  caras: number;
  /** Suma el modificador de esa característica (o el de lanzamiento, `magia`). */
  car?: Caracteristica | 'magia';
  /** Bono fijo de más (mágico, otros). */
  bono?: number;
  /** Tipo de daño, en la clave de siempre (TIPOS_DANO: «fuego»). */
  tipo?: string;
  /** Dados de más en un crítico, además de doblar los suyos: «1d8». */
  critExtra?: string;
}

/** La salvación que pide una acción de criatura. */
export interface SalvacionCriatura {
  car: Caracteristica;
  /** CD fija; sin ella, 8 + competencia + el modificador de `cdDe`. */
  cd?: number;
  cdDe?: Caracteristica | 'magia';
  /** Qué le llega si la supera. */
  alSuperar: 'mitad' | 'nada';
  /** Solo la tira quien recibe el impacto (el veneno de la araña). */
  soloSiImpacta?: boolean;
  /** Condición que sufre si la falla: «envenenado». */
  condicion?: string;
  /** Lo que pasa si la falla, en texto: «queda apresado 1 minuto». */
  alFallar?: string;
  /** Si la condición es un agarre, la CD fija para escapar («escape DC 12»). */
  escapeCd?: number;
  /** Lo que dura la condición; sin ella, hasta que se quite. */
  duracion?: Duracion;
  /** Repite la salvación al final de cada uno de sus turnos. */
  repite?: true;
  /** Daño propio de la salvación; sin él, el de la acción. */
  danos?: ParteDanoCriatura[];
}

/** Un ataque de criatura con sus números (la tercera captura de Roll20, en estructurado). */
export interface AtaqueCriatura {
  /** La tirada de ataque; sin ella, no tira ataque (un aliento, una explosión con salvación). */
  tirada?: {
    alcance: 'cac' | 'distancia';
    clase: 'arma' | 'conjuro';
    /** Característica del ataque; `magia`, la de lanzamiento. */
    car: Caracteristica | 'magia';
    competente: boolean;
    /** Bono de más (mágico u otros). */
    bono?: number;
    /** Desde qué natural es crítico (19 = 19–20). */
    critMin?: number;
  };
  /** Alcance cuerpo a cuerpo en pies (5 si falta). */
  alcancePies?: number;
  /** A distancia: normal y largo, en pies. */
  rango?: { normal: number; largo?: number };
  /** El daño de este ataque cuenta como mágico frente a resistencias a ataques no mágicos. */
  magico?: boolean;
  /** El daño cuenta como plateado frente a resistencias a ataques no mágicos o no plateados. */
  plateada?: boolean;
  /** Cuántos objetivos (1 si falta). 0: todos los del área. */
  objetivos?: number;
  /** El área, en texto: «cono de 60 pies». */
  area?: string;
  danos: ParteDanoCriatura[];
  salvacion?: SalvacionCriatura;
  /**
   * Lo que le pasa a quien recibe el impacto, sin salvación: «queda agarrado (escapar CD 13)», «queda derribado si es
   * Mediano o más pequeño» (el lobo de 2024). Solo si el ataque impacta.
   */
  impacto?: ImpactoCriatura[];
}

/** Una condición que pone un ataque de criatura al impactar, sin salvación. */
export interface ImpactoCriatura {
  /** La condición, en la clave de siempre: «agarrado». */
  condicion: string;
  /** Solo si el objetivo es de este tamaño o menor. */
  tamanoMax?: Tamano;
  /** Lo que recuerda en el registro: «escapar CD 13». */
  nota?: string;
  /** Si es un agarre, la CD fija para escapar («escape DC 13»). */
  escapeCd?: number;
}

/** Cuándo salta lo que hace sola una pasiva. */
export type CuandoPasiva = 'inicio-turno' | 'fin-turno' | 'al-impactar' | 'al-recibir-dano';

/**
 * Lo que hace sola una pasiva de criatura en un momento del combate: regenerarse al empezar su turno, 1d10 de fuego de
 * más al impactar, quemar a quien la golpea… Todo configurado, nada leído del texto.
 */
export interface DisparoPasiva {
  cuando: CuandoPasiva;
  /** Dados o número: «1d10», «10». */
  formula?: string;
  /** Tipo del daño (sin `cura`). */
  tipo?: string;
  /** Solo a quien esté a estos pies («while within 5 feet of it»). */
  pies?: number;
  /** Es curación (regeneración), a sí misma. */
  cura?: boolean;
  /** Condición que pone (al impactar, al objetivo). */
  condicion?: string;
  /** Salvación para librarse (la condición o el daño entero). */
  salvacion?: { car: Caracteristica; cd: number };
  /** Lo que recuerda en el registro. */
  nota?: string;
}

/** La magia de una criatura lanzadora (fichaCriatura.ts): con ella, sus conjuros salen en su barra y gastan sus espacios. */
export interface LanzadorCriatura {
  /** Característica mágica. */
  car: Caracteristica;
  /** Nivel de lanzador (para los trucos que escalan); sin él, el desafío. */
  nivel?: number;
  /** CD propia; sin ella, 8 + competencia + mod. */
  cd?: number;
  /** Bono de ataque propio; sin él, competencia + mod. */
  ataque?: number;
  /** Espacios por nivel (índice 0 = nivel 1). */
  espacios: number[];
  /** Sus conjuros, copiados del compendio con todos sus datos (los que no tienen nivel son trucos). */
  conjuros: HabilidadPj[];
}

/** Lo que suelta: una ficha de la biblioteca o un nombre libre. */
export interface BotinCriatura {
  fichaId?: string;
  nombre?: string;
  /** «1», «2d4» */
  cantidad?: string;
  nota?: string;
}

/** Una criatura con la que se ha cruzado la party. Lo que no se sabe se queda vacío («sin descubrir»). */
export interface Criatura {
  id: string;
  nombre: string;
  actitud: Actitud;
  imagenUrl?: string;
  /** Su token para la Mesa, aparte de la imagen: con su propio marco. */
  tokenUrl?: string;
  tipo?: string;
  tamano?: string;
  /**
   * Espacio en pies si no es el de su tamaño: «30» (6×6 casillas), «20 × 40». El gargantuesco es «20 pies o más»: la
   * Tarasca o el Kraken ocupan más. Si falta, se busca en sus rasgos («occupies a 30-by-30-foot space») y si no, el
   * de su tamaño (distancias.ts).
   */
  espacio?: string;
  alineamiento?: string;
  /** Valor de desafío: «1/2», «3». */
  desafio?: string;
  ca?: number;
  /** «armadura natural» */
  caNota?: string;
  pv?: number;
  pvDados?: string;
  velocidad?: string;
  px?: number;
  caracteristicas?: Partial<Record<Caracteristica, number>>;
  salvaciones?: string;
  pericias?: string;
  resistencias?: string;
  inmunidades?: string;
  vulnerabilidades?: string;
  sentidos?: string;
  idiomas?: string;
  // ── Ficha estructurada (fichaCriatura.ts). Si están, mandan sobre el texto de arriba; el editor escribe los dos. ──
  /** «demonio», «cambiaformas». */
  subtipo?: string;
  /** Bonificación por competencia propia; sin ella, la de su desafío. */
  competencia?: number;
  /** Competencia y bono de más en cada salvación. */
  salvacionesFicha?: Partial<Record<Caracteristica, { comp?: boolean; bono?: number }>>;
  /** Competencia (1), pericia (2) y bono de más en cada habilidad. */
  habilidadesFicha?: Partial<Record<Habilidad, { nivel?: 1 | 2; bono?: number }>>;
  /** Condiciones a las que es inmune (CONDICIONES): no se le pueden poner. */
  inmuneCondiciones?: string[];
  /** Cuántas tiene de cada en su turno (1 si falta) y legendarias por ronda (0 si falta, 3 si tiene alguna). */
  recursos?: { acciones?: number; adicionales?: number; reacciones?: number; legendarias?: number };
  /** Lanzadora de conjuros: sin ella, no lo es. */
  lanzador?: LanzadorCriatura;
  /**
   * [5e] Su Ataque múltiple (Multiattack): cuántos ataques hace con una acción. El primero gasta la acción y los
   * demás van dentro de ella, como el Ataque extra de un personaje (economia.ts). Sin él, uno.
   */
  ataquesPorAccion?: number;
  /**
   * Las acciones que no son ataques pero entran en su Ataque múltiple («makes one Bite attack and uses Constrict», «can
   * replace one attack with a use of Roar»): sus nombres en minúsculas.
   */
  multiataque?: string[];
  /** De qué criatura del compendio sale («wolf|xmm»), para reconocerla y ponerla al día sin duplicarla. */
  compendio?: string;
  habilidades: HabilidadCriatura[];
  /** Edición de D&D de su ficha (para filtrar en el bestiario); si falta, vale para las dos. */
  edicion?: Edicion;
  botin: BotinCriatura[];
  lugar?: string;
  notas?: string;
  /** Notas que solo ve el DM (con cuentas, el servidor no se las manda a los jugadores). */
  notasDm?: string;
  /**
   * Qué ven los jugadores de ella (acceso.ts): `ninguno` (no la ven), `limitado` (nombre, imagen y actitud) u
   * `observador` (todo lo apuntado). Si falta, `observador`, como antes. El DM la ve siempre entera.
   */
  acceso?: 'ninguno' | 'limitado' | 'observador';
  /**
   * En qué bestiario está (bestiario.ts, `libroDe`): el del Máster (`dm`, en la Mesa; la party no lo ve) o el de la
   * party (`party`, en el cofre; lo que los jugadores saben y apuntan). Si falta, lo dice su acceso.
   */
  libro?: 'dm' | 'party';
  /** En el bestiario de la party: la criatura del Máster de la que se pasó (para actualizarla sin duplicarla). */
  origen?: string;
  encuentros?: number;
  derrotadas?: number;
  creada: number;
  actualizada: number;
  creadaPor?: string;
}

// ── Combate: actores e instancias ──────────────────────────────────

/** La condición que viene detrás de otra. */
export interface CondicionQueSigue { condicion: string; duracion?: Duracion; salvacion?: DetalleCondicion['salvacion']; alDano?: 'acaba' }

/**
 * Lo que se sabe de una condición puesta (docs/vtt/ANALISIS.md, A2.4): quién o qué la puso, desde cuándo, cuánto dura
 * y si se repite una salvación para quitársela. La condición en sí sigue en `condiciones` (su texto); esto va aparte,
 * en `detalleCondiciones`, con la clave de la condición en minúscula.
 */
export interface DetalleCondicion {
  /** Id del actor que la causó (un personaje o una instancia), si lo hay. */
  origen?: string;
  /** El conjuro, rasgo u objeto que la causa: «Hold Person», «Veneno de araña». */
  fuente?: string;
  /** Cuándo se puso (hora de la acción). */
  desde: number;
  duracion?: Duracion;
  /** [5e] «Repite la salvación al final de cada uno de sus turnos». */
  salvacion?: { car: Caracteristica; cd: number; cuando: 'inicio' | 'fin' };
  /** El turno (su `turnoDesde`) en el que ya repitió la salvación y la falló: no se le vuelve a pedir en ese turno. */
  salvadaEn?: number;
  /** El lanzamiento que la pone (Inmovilizar persona): se va con su concentración, y al superarla se va su marca. */
  lanzamientoId?: string;
  /**
   * [5e] Un agarre con su CD fija para escapar («escape DC 13» del bloque de la criatura que agarra): soltarse se mide
   * contra ella en vez de contra la de la fórmula (forcejeo.ts).
   */
  escapeCd?: number;
  /** Se acaba con esta otra (su clave): apresado mientras lo tengan agarrado, paralizado mientras dure el veneno. */
  mientras?: string;
  /** Si falla la salvación que repite, esto en su lugar: el gorgón apresa y, a la segunda, petrifica. */
  alFallar?: CondicionQueSigue[];
  /** Recibir daño la acaba («wakes up if it takes damage»). */
  alDano?: 'acaba';
  /** Lo que le hace en cada turno mientras la tenga (el ácido del estómago); con `deQuien`, en los turnos de quien se la puso. */
  porTurno?: PorTurno & { deQuien?: 'criatura' };
  /** [5e] Lo que se tira, con una acción, para librarse de lo que puso un conjuro (Telaraña: Fuerza contra su CD). Vacío: sale solo. */
  zafar?: { cd: number; pruebas: ('atletismo' | 'acrobacias' | 'arcanos' | 'investigacion' | 'fue' | 'des' | 'int')[] };
}

/**
 * Una criatura en un encuentro (A2.2): la del bestiario es la plantilla y cada una que entra en combate es una instancia
 * con sus PV, condiciones y efectos («Goblin 1», «Goblin 2»). Lo que no cambia en combate (características,
 * resistencias, velocidad) se lee de la plantilla; aquí solo lo propio. Sin plantilla, es un PNJ suelto.
 */
export interface Instancia {
  id: string;
  /** Criatura del bestiario de la que sale. */
  criaturaId?: string;
  nombre: string;
  /** Su número entre las de la misma plantilla (el 2 de «Goblin 2»). */
  numero?: number;
  pvActual: number;
  pvMax: number;
  /** Lo que ya va en `pvMax` por sus efectos (Aid, el mordisco de un vampiro): maximoCriatura.ts. */
  pvMaxEfectos?: number;
  pvTemporales?: number;
  /** CA propia; si falta, la de la plantilla. */
  ca?: number;
  /** Espacio propio en pies (Agrandar, una de más tamaño que las demás); si falta, el de la plantilla. */
  espacio?: string;
  condiciones: string[];
  detalleCondiciones?: Record<string, DetalleCondicion>;
  agotamiento?: number;
  efectos?: EfectoTemporal[];
  /** Oculta a los jugadores (emboscada): con cuentas, el servidor no se la manda. */
  oculta?: boolean;
  /** Con el nombre escondido: se llama «Criatura desconocida N» hasta que el Máster la revele (encuentro.ts). */
  desconocida?: number;
  /** Ya ha dejado su botín en el suelo (cosasMapa.ts): no se le vuelve a sacar. */
  botinSuelto?: true;
  /** Notas del DM sobre esta en concreto («la que lleva la llave»). Con cuentas, solo le llegan al DM. */
  notasDm?: string;
  /** Lo que lleva gastado en el turno (economia.ts). */
  economia?: Economia;
  /** Acciones legendarias (monstruo.ts): las gastadas esta ronda y, si no son las 3 de siempre, cuántas tiene. */
  legendarias?: { usadas?: number; max?: number; /** Las que no puede repetir hasta su próximo turno (ids de su ficha). */ hechas?: string[] };
  /** Lo que el DM le marca a mano en cada turno (porTurno.ts): sangra, arde… */
  porTurno?: PorTurno[];
  /** Acciones de su bloque que ha usado y esperan a recargarse con el d6 («Recharge 5–6»). */
  recargando?: string[];
  /** Lo de cada turno ya resuelto en este turno (porTurno.ts). */
  turnoHecho?: Record<string, number>;
  /** Espacios de conjuro gastados por nivel (índice 0 = nivel 1), si su plantilla es lanzadora. Vuelven con un descanso largo. */
  espaciosGastados?: number[];
  /** Usos gastados de sus acciones con usos («3/día»), por id de la habilidad. */
  usosGastados?: Record<string, number>;
  /** Ha caído a 0 PV y le queda por tirar su salvación de Constitución para quedarse a 1 (aguante.ts): la CD. */
  aguanta?: number;
  /** Se ha partido en dos (divide.ts): cuántas veces, que son los tamaños que ha perdido, y cuándo fue la última. */
  dividida?: { veces: number; fecha: number };
  /** Ha caído y estalla al morir: el rasgo que aún no ha salido (rafagas.ts). */
  explota?: string;
  /** Convertida en otra criatura por un conjuro (polimorfar.ts): mientras dure, su plantilla es la de esa. */
  forma?: FormaSalvaje;
  /** Quién la ha traído y con qué efecto (invocaciones.ts): se va con él. */
  invocada?: { personajeId: string; efectoId: string; hostil?: true; enemiga?: true };
  /**
   * Las resistencias e inmunidades que ven los jugadores sobre su token (con la regla de mesa «a la vista»). Las pone la
   * mesa al crearla y al cambiar la ficha; nunca las vulnerabilidades, que son solo del Máster.
   */
  defensasVistas?: { resistencias?: string[]; inmunidades?: string[]; condiciones?: string[] };
  creada: number;
}

/**
 * Un documento del diario (diario.ts, A4.1): un texto del DM con su carpeta e imagen, que comparte con toda la party,
 * con algunos personajes o con nadie. Con tablas, el servidor solo se lo manda a quien lo puede ver.
 */
export interface Documento {
  id: string;
  titulo: string;
  /** «Lugares», «PNJ», «Cartas»… */
  carpeta?: string;
  texto: string;
  imagenUrl?: string;
  /** Además del DM, quién lo ve: todos, nadie o esos personajes. */
  compartido: 'todos' | 'nadie' | string[];
  /** Si es una tabla aleatoria (tablasAleatorias.ts): el dado y sus filas. */
  tabla?: TablaAleatoria;
  /** Si es un recurso de la biblioteca de recursos (recursos.ts, A4.2): un mapa, una ficha, un retrato… */
  recurso?: Recurso;
  /** Si es una nota de un jugador (diario.ts): el personaje que la escribió. Sin él, es del DM. */
  autor?: string;
  creado: number;
  actualizado: number;
}

/** Un mes del calendario (calendario.ts, A4.4); los festivos son meses de un día. */
export interface MesCalendario {
  nombre: string;
  dias: number;
  festivo?: boolean;
  /** Solo en los años bisiestos (el Encuentro de Escudos de Harptos). */
  bisiesto?: boolean;
}

/** Qué fecha es cada día del reloj: el calendario y en qué fecha cae el día 1 de la campaña. */
export interface Calendario {
  tipo: 'dias' | 'harptos' | 'propio';
  meses?: MesCalendario[];
  /** El año del día 1 de la campaña. */
  anyo?: number;
  /** «DR», «CA»… */
  era?: string;
  /** El día 1 de la campaña es este día del año (0 = el primero del primer mes). */
  inicio?: number;
}

export type TipoRecurso = 'mapa' | 'ficha' | 'retrato' | 'otro';

/** Una imagen de la biblioteca de recursos (A4.2): qué es, su tamaño guardado y, si es un mapa, su cuadrícula. */
export interface Recurso {
  tipo: TipoRecurso;
  /** Píxeles de la imagen guardada. */
  ancho: number;
  alto: number;
  /** El ancho del archivo original, si se ha reducido al guardarlo (para pasar su «DPI» a la imagen guardada). */
  anchoOriginal?: number;
  /** Píxeles que mide una casilla de 5 pies en la imagen guardada. */
  pxCasilla?: number;
  etiquetas?: string[];
  /** Miniatura para las listas (A1.10): así no se baja el mapa entero para verlo en pequeño. */
  miniatura?: string;
  /** Lo que ocupa la imagen guardada, en bytes. */
  bytes?: number;
}

/** Una tabla aleatoria (A4.3): «1d8», y qué sale con cada resultado. */
export interface TablaAleatoria {
  dado: string;
  filas: { desde: number; hasta: number; texto: string }[];
}

/** Lo que lleva gastado un actor en el turno (economia.ts, A2.6). Se recupera al empezar su turno. */
export interface Economia {
  /** Cuántas lleva gastadas (`true`, de antes, es una). Cuántas tiene lo dice economia.ts (`maximoRecurso`). */
  accion?: true | number;
  adicional?: true | number;
  reaccion?: true | number;
  objeto?: true;
  /** Las que le han dado de más solo este turno (Oleada de acción: una acción más). */
  extra?: { accion?: number; adicional?: number; reaccion?: number };
  /** Pies que lleva movidos. */
  pies?: number;
  // ── Las acciones comunes del tablero (M-3, domain/movimiento.ts); se van con lo demás al empezar su turno ──
  /** Una criatura: desde dónde viene en línea recta (casillas), para su embestida (embestida.ts). */
  recta?: { x: number; y: number };
  /** Veces que ha corrido (Dash): cada una, otra vez su velocidad. */
  carreras?: number;
  /** Se ha retirado (Disengage): no provoca ataques de oportunidad. */
  retirado?: true;
  /** Esquiva (Dodge) hasta su próximo turno. */
  esquivando?: true;
  /** Tiene una acción preparada, a la espera de que pase algo: al hacerla gasta la reacción. */
  preparada?: true;
  /** Escondido, con ese Sigilo, desde esa hora: se acaba al atacar o lanzar (economia.ts, `escondido`). No se va al empezar su turno. */
  escondido?: { total: number; desde: number };
  /** Ayuda (Help) contra ese enemigo: el próximo ataque de un aliado contra él tiene ventaja. Gastada si un ataque lleva su `id`. */
  ayuda?: { id: string; objetivo: string };
  /** Ataques que le ha dado un rasgo con su acción adicional o su reacción (Polearm Master, Ráfaga de golpes): los siguientes no gastan nada. */
  sueltos?: number;
  /** Los segundos ataques sin coste que ya ha hecho este turno (otroAtaque.ts). */
  otros?: OtroAtaque[];
  /** Ya ha hecho este turno el ataque extra de la propiedad Ligera dentro de Atacar (maestría Nick). */
  nick?: true;
  /** Ha lanzado un conjuro que le deja atacar con la acción adicional (War Magic 2014, Battle Magic: magiaDeGuerra.ts). */
  trasConjuro?: true;
  /** En qué acción de Atacar de este turno ha cambiado ya ataques por un conjuro (la primera es la 1). */
  conjuroEnAtaque?: number;
  /** Ha usado la metamagia sin puntos de este turno (Arcane Apotheosis, metamagia.ts). */
  metaGratis?: true;
  /** Órdenes a un compañero ya pagadas este turno, por el id de su efecto (companeros.ts). */
  ordenes?: string[];
  /** Lo que una criatura lleva hecho de su Ataque múltiple de ahora: los ids de sus acciones (multiataque.ts). */
  multi?: string[];
  /** Ataques con arma hechos este turno: el primero gasta la acción de Atacar; los demás van en ella (economia.ts). */
  ataques?: number;
  /** Los conjuros que ha lanzado en este turno suyo: su nivel y con qué (economia.ts, `motivoConjuroEnTurno`). */
  conjuros?: ConjuroTurno[];
}

/** Un puesto en el orden de iniciativa (iniciativa.ts, A3.2). */
export interface PuestoIniciativa {
  /** Id del actor: un personaje o una criatura en combate. */
  id: string;
  tipo: 'personaje' | 'criatura';
  iniciativa: number;
  /** Para deshacer empates: el modificador de DES (gana el más alto). */
  desempate: number;
  /** [5e 2014] Sorprendido: no actúa en la primera ronda. En 2024 ya tiró con desventaja. */
  sorprendido?: boolean;
  /**
   * De dónde sale el número (iniciativaDetalle.ts): los d20, los modificadores con su origen, los ajustes del Máster,
   * las repeticiones… Las criaturas ocultas no lo llevan (su tirada es privada y el orden lo reciben todos).
   */
  detalle?: DetalleIniciativa;
}

/** Cómo salió una iniciativa (iniciativaDetalle.ts). El total siempre cuadra: lo comprueba `validarDetalle`. */
export interface DetalleIniciativa {
  /** `app`: tirada con los dados de la web; `mano`: los d20 tirados fuera y escritos; `total`: solo el resultado final. */
  como: 'app' | 'mano' | 'total';
  /** Los d20 tirados (dos con ventaja o desventaja). Nada con `total`. */
  d20?: number[];
  modo?: 'ventaja' | 'desventaja';
  /** Por qué hubo ventaja o desventaja (aunque se anulen): «Instinto salvaje», «Sorprendido». */
  causas?: { vent?: string[]; desv?: string[] };
  /** El modificador que se suma al d20 y sus partes (DES +2, Alerta +3…). */
  mod?: number;
  fuentes?: { origen: string; valor: number }[];
  /** Dados de bonificación que acompañaron al d20 (1d8 de Emboscada), ya tirados. */
  dados?: { dado: string; valor: number; origen: string }[];
  /** Con `total`: el número escrito a mano. */
  base?: number;
  /** Lo que el Máster suma o resta después, con su motivo; se puede quitar sin perder lo demás. */
  ajustes?: { valor: number; motivo: string }[];
  /** Rasgos que se usaron al tirar (Emboscada, Alerta: no sorprendido…). */
  usos?: string[];
  /** Si se repitió el d20: los de antes y el motivo (Afortunado, decisión del Máster…). */
  antes?: number[];
  repetida?: string;
  /** Quién la puso. */
  por: 'dm' | 'jugador';
}

/** El combate en marcha (iniciativa.ts, A3.2 y A3.3): el orden de iniciativa, la ronda y a quién le toca. */
export interface Encuentro {
  /** Empezado: hay ronda y turno. Antes, solo se van apuntando las iniciativas. */
  activo: boolean;
  ronda: number;
  /** Id del actor al que le toca. */
  turno: string | null;
  /** De más a menos iniciativa. */
  orden: PuestoIniciativa[];
  /** Cuándo empezó el turno actual (hora de la acción): marca qué es «su próximo turno» y qué se tiró ya en este. */
  turnoDesde?: number;
  /** El `turnoDesde` del último turno de cada uno: al volver atrás, el turno recupera el suyo (y lo ya tirado en él). */
  inicios?: Record<string, number>;
  /** Lo que acabó con el último cambio de turno («Bendecir (Aldric)»), con de quién es, para enseñarlo a quien lo ve. */
  avisos?: { id: string; texto: string }[];
  /** [Mesa, M-4] Metidos en el combate desde el mapa que aún no han tirado la iniciativa (combateMesa.ts). */
  esperando?: string[];
  /** [Mesa, M-4] Segundos del reloj de cada turno; sin él, no hay reloj. Solo avisa: no pasa el turno. */
  reloj?: number;
  /**
   * El turno más adelantado al que se ha llegado. Tras volver atrás, avanzar hasta él solo corrige el turno: no se
   * recupera otra vez la acción ni acaba de nuevo lo de cada turno (iniciativa.ts, `pasarTurno`).
   */
  cumbre?: { ronda: number; turno: string };
  /**
   * El orden con el que se juega la ronda en curso, si alguien cambió su iniciativa a mitad de ronda: el cambio cuenta
   * desde la ronda siguiente, así nadie repite turno ni se lo salta (iniciativa.ts, `secuenciaRonda`). Solo vale para
   * su `ronda`; después se ignora.
   */
  rondaFija?: { ronda: number; ids: string[] };
  /**
   * [Reglas de la mesa] Qué puede cambiar un jugador de su iniciativa ya puesta (reglasMesa.ts, `iniciativaJugadores`).
   * Lo copia el Máster aquí para que el servidor lo compruebe (supabase/27-iniciativa.sql). Sin él, 'antes'.
   */
  permisoJugadores?: 'antes' | 'siempre' | 'nunca';
}

export interface Movimiento {
  id: string;
  objetoId: string;
  objetoNombre: string;
  rareza: Rareza;
  icono: ClaveIcono;
  cantidad: number;
  origen: Propietario;
  destino: Propietario;
  actor: string;
  fecha: number;
}

// ── Registro de partida (chat) ─────────────────────────────────────

/** El ataque de un arma que se tiró, para poder tirar su daño desde el chat. */
export interface RefAtaque {
  personajeId: string;
  objetoId: string;
  ranura: 'cuerpoACuerpo' | 'distancia';
  indice: number;
  /** Su daño no suma el modificador positivo: el segundo golpe de Cleave (otroAtaque.ts). */
  sinMod?: true;
  /** La munición con la que se disparó (municion.ts). */
  municion?: MunicionTirada;
}

export type MunicionTirada = Pick<Objeto, 'id' | 'nombre' | 'edicion' | 'bonoMagico'>;

/** El segundo ataque que regala un golpe, una vez por turno: la maestría Cleave o Horde Breaker (otroAtaque.ts). */
export type OtroAtaque = 'cleave' | 'horda';

/**
 * Copia de una habilidad tal como se envió al chat (aunque luego se edite o se borre). La CD de la salvación
 * va ya calculada; `tirada` y `efectoTirada` son de las tarjetas de antes de la versión 7.
 */
export type TarjetaHabilidad = Pick<HabilidadPj, 'nombre' | 'tipo' | 'coste' | 'descripcion' | 'mecanica' | 'tiradas' | 'salvacion' | 'tirada' | 'efectoTirada' | 'iconoUrl' | 'icono' | 'efectosAtaque'> & { habilidadId?: string };

/** Una tirada de daño que espera su botón en el registro. */
export interface ParteDano {
  formula: string;
  etiqueta?: string;
  motivo: string;
}

/** El daño de un conjuro que no se tira al lanzarlo, sino con un botón de su tarjeta. */
export interface DanoPendiente {
  partes: ParteDano[];
  /** Lo que hace al que supera la salvación. */
  alSuperar?: 'mitad' | 'nada' | 'todo';
  /** La característica de la salvación (la Evasión solo vale con la de Destreza). */
  car?: Caracteristica;
  /** Aliados atrapados: ya han tirado su salvación y el daño se les aplica al tirarlo. */
  atrapados?: { personajeId: string; supera: boolean; pendiente?: true; cuidado?: true; /** Solo le llegan estas partes, por su posición (Prismatic Spray: el rayo que le ha tocado). */ solo?: number[] }[];
  /** Hechizo potenciado (metamagia.ts): cuántos dados bajos se repiten al tirarlo. */
  potenciado?: number;
  /** Overchannel (sobrecanalizar.ts): cada dado sale en su máximo. */
  maximo?: true;
}

/** Lo que le ha pasado a un personaje en un lanzamiento: «PV 12 → 19», «CA mínima 16». */
export interface ResultadoObjetivo {
  personajeId: string;
  nombre: string;
  cambios: string[];
  /** Su salvación, para enseñarla con su dado: los d20 que salieron, su bono y si la supera. */
  salvacion?: SalvacionTirada;
  /** Aún tiene que tirar su salvación (o decidir si reacciona a un ataque): salvacionesPendientes.ts. */
  pendiente?: PendienteObjetivo;
}

/** Una salvación ya tirada, tal como sale en la tarjeta. `falla`: la falla sin tirar (paralizado contra DES). */
export interface SalvacionTirada {
  car: Caracteristica;
  cd: number;
  total: number;
  supera: boolean;
  dados?: number[];
  mod?: number;
  modo?: Modo;
  falla?: true;
  /** No es una salvación, sino una prueba enfrentada o contra una CD (forcejeo.ts): «Atletismo», «Acrobacias». */
  prueba?: string;
}

/** El daño que le ha llegado a cada uno de un área o de un conjuro con objetivos: ya aplicado. */
export interface GolpeObjetivo {
  personajeId: string;
  nombre: string;
  n: number;
  /** Superó la salvación (la mitad o nada). */
  supera?: boolean;
  pvAntes?: number;
  pvDespues?: number;
  pvMax?: number;
  /** CD de la salvación de concentración que tiene que tirar. */
  concentracion?: number;
}

/** Copia de un lanzamiento tal como ocurrió, con sus números: la tarjeta del registro no cambia después. */
export interface TarjetaLanzamiento {
  /** Es un rasgo de clase resuelto solo (rasgosAuto.ts), no un conjuro. */
  rasgo?: boolean;
  /** Es equipo que se tira o un veneno (consumibles.ts), no un conjuro. */
  equipo?: true | 'magico';
  /** Lo que ha gastado de su reserva: «Gasta 7 de 25 puntos». */
  gasto?: string;
  habilidadId: string;
  nombre: string;
  iconoUrl?: string;
  tipo: TipoConjuro;
  /** Nivel del conjuro y del espacio gastado; 0 en los trucos. */
  nivel: number;
  nivelEspacio: number;
  pacto?: boolean;
  coste?: string;
  concentracion?: boolean;
  /** Dados sin salvación ni objetivo propios: la curación, el daño, los PV temporales… */
  tiradas: { tipo: TipoTiradaHab; etiqueta?: string; tirada: Tirada }[];
  objetivos: ResultadoObjetivo[];
  /** Criaturas fuera de la party a las que puede afectar: la mesa aplica el resultado. */
  enemigos?: number;
  salvacion?: { car: Caracteristica; cd?: number; exito?: string; alFallar?: string; soloSiImpacta?: boolean };
  /** Daño que falta por tirar: la tarjeta lleva el botón. */
  danoPendiente?: DanoPendiente;
  /** Lo que se lee del conjuro. */
  descripcion?: string;
  /** Alcance, componentes y duración, en piezas cortas. */
  detalles?: string[];
  /** Segunda tarjeta de un conjuro con ataque y salvación: sale después del ataque. */
  paso?: 'salvacion';
  /** Lo que deja el efecto, en una línea, con su duración. */
  efecto?: string;
  pendiente?: string;
  /** Mueve la ficha hasta estos pies sin gastar movimiento ni dar ataques de oportunidad: la casilla se elige en el mapa. */
  mueve?: number;
  /** Pasivas de quien lo lanza que han cambiado la tirada: «Discípulo de la vida: +3 a la curación». */
  pasivas?: string[];
  /** El conjuro que deja de concentrar al lanzar este. */
  terminaConcentracion?: string;
  /** Efectos del conjuro sin tirada de ataque (con ataque, van en el mensaje de cada ataque). CD ya calculada. */
  efectosAtaque?: EfectoAtaque[];
  /** Empuja o atrae a quien falla la salvación (Onda atronadora): la tarjeta lo enseña junto a cada uno (empuje.ts). */
  empujeAlFallar?: Empuje;
  /** Empuja o atrae a quien se ha elegido, sin salvación (Crusher): sale junto a cada uno. */
  empuje?: Empuje;
  /** Teletransporta hasta estos pies a cada uno de los que recibe el rasgo (Greater Mark of Passage). */
  teleporta?: number;
  /** Cambia su sitio con este actor (Bait and Switch): el Máster mueve las dos fichas con un clic. */
  cambiaSitio?: string;
  /** La acción común que da ya pagada y se abre al usarlo: Empujar, Derribar, Agarrar o Esconderse (accionesComunes.ts). */
  pide?: AccionPagada;
  /** Lo lanza una criatura en combate (id de su instancia): el DM lo anuncia desde su panel (A2.9). */
  criatura?: string;
  /** La ayuda de un aliado que ha aprovechado este ataque (Economia.ayuda). */
  ayuda?: string;
  /** Dónde cayó un área instantánea (Bola de fuego): el tablero la enseña estallar un momento (mesa/EstallidosArea.tsx). */
  estallido?: { escenaId: string; plantilla: Plantilla; color: string };
  /** El id del lanzamiento: lo llevan los efectos que deja (EfectoTemporal.lanzamientoId), para quitarlos si se contrarresta. */
  lanzamientoId?: string;
  /** Alguien lo ha contrarrestado (Contrahechizo, reacciones.ts): quién y si el conjuro falla. */
  contrarrestado?: { por: string; exito: boolean };
  /** El daño que ya ha llegado a cada objetivo (un rasgo que tira el daño al usarlo). */
  golpes?: GolpeObjetivo[];
  /** Se repite sobre quien está dentro de su área (no se gasta nada). */
  repeticion?: true;
  /** El ataque de una criatura: a quién ha atacado, si impacta y si es cuerpo a cuerpo (para contraatacar: contraataque.ts). */
  ataques?: { actorId: string; impacta: boolean; cac: boolean }[];
  /** El golpe de una criatura aún sin aplicar: espera las reacciones de sus objetivos (ventanaRespuesta.ts, P1). */
  espera?: EsperaRespuesta;
}

/** Una parte del daño que sigue a un ataque, con cómo es su crítico. */
export type ParteSiguiente = {
  formula: string; motivo: string; crit?: CritDano;
  /** Lo que se suma a una sola tirada de daño de un conjuro con varios ataques (Empowered Evocation en Scorching Ray): a la primera que se tire. */
  unaVez?: { id: string; suma: string };
};

/** El daño que sigue a un ataque; `mas`: otros tipos que se tiran a la vez (1d10 perforante y 1d6 frío). */
export type SiguienteDano = ParteSiguiente & { mas?: ParteSiguiente[] };

/** Una línea del registro de partida que ve toda la party. */
export type EntradaRegistro = {
  id: string;
  fecha: number;
  /** Nombre que se enseña: el del personaje o el que eligió el jugador. */
  autor: string;
  /** Personaje que habla o tira (su color), o «dm». */
  quien?: string;
} & (
  | {
    tipo: 'mensaje'; texto: string; emote?: boolean;
    /** Alguien ha salido del alcance de otro en el tablero: quién puede atacarle con su reacción (oportunidad.ts). */
    oportunidad?: { atacante: string; objetivo: string };
    /** Un rasgo susurrado usa la misma fila privada y el mismo remitente que cualquier mensaje. */
    rasgo?: { personajeId: string; nombrePersonaje: string; habilidad: TarjetaHabilidad };
    /** Privado: solo lo ven quien lo escribe y este personaje (o «dm»). */
    para?: string;
  }
  | {
    tipo: 'tirada'; tirada: Tirada; ataque?: RefAtaque; respondeA?: string; nota?: string;
    /** El daño de un conjuro ya aplicado a cada uno (prepararDanoConjuro): la tarjeta lo enseña en filas. */
    golpes?: GolpeObjetivo[];
    /** Ataque de un rasgo: el daño que se puede tirar desde el mismo mensaje (doblado si fue crítico). */
    siguiente?: SiguienteDano;
    /** Icono del conjuro o rasgo que tira, si tiene. */
    icono?: string;
    /** El arma u objeto con el que se tira (su dibujo sale en el mensaje); un ataque lo lleva en `ataque`. */
    objetoId?: string;
    /** En un ataque: sus efectos, copiados al atacar (con la CD ya calculada). */
    efectos?: EfectoAtaque[];
    /** Tirada de un efecto de la entrada `respondeA`; «id:salv» es la salvación del objetivo contra ese efecto. */
    efectoId?: string;
    /** A quién apunta (A2.8): el objetivo que tenía marcado quien tiró. */
    objetivos?: string[];
    /** Lo que suma a la CA de cada objetivo su cobertura en el tablero al atacar (2 o 5; apuntar.ts, M-6). */
    cobertura?: Record<string, number>;
    /** Lo que ha sumado a la CA de su objetivo, solo contra este ataque, una reacción suya (el Parry de una criatura). */
    masCa?: Record<string, number>;
    /** Lo que le quita al daño de este ataque una reacción de su objetivo (la Uncanny Dodge de una criatura): la mitad, o un número. */
    menosDano?: Record<string, { mitad?: true; resta?: number }>;
    /** En un ataque: si impacta es crítico, sea cual sea el dado (paralizado o inconsciente a 5 pies). */
    criticoSiImpacta?: true;
    /** Es la salvación de concentración en ese conjuro, fallada, y quien la tiró aún puede evitarlo (concentracionFallada.ts). */
    concentracion?: { conjuro: string; cd: number };
    /** En un ataque: la ayuda de un aliado que ha aprovechado (Economia.ayuda). */
    ayuda?: string;
    /** En un ataque: hasta dónde llega el arma o el conjuro («5 pies», «80/320 pies»), en pequeño en el mensaje. */
    alcance?: string;
    /** En un ataque cuerpo a cuerpo: va sin intención de matar (pasivas.ts); a 0 PV, la criatura queda inconsciente. */
    noLetal?: true;
    /** En un ataque: lo que deja en su objetivo si impacta (Rayo de escarcha, los castigos): trasGolpe.ts. */
    alImpactar?: AlImpactar[];
  }
  /** Quien ataca (o el DM) confirma si el ataque `respondeA` impacta. No sale suelta: la enseña su ataque. */
  | { tipo: 'impacto'; respondeA: string; impacta: boolean }
  | { tipo: 'habilidad'; habilidad: TarjetaHabilidad; soloMostrar?: true }
  | { tipo: 'lanzamiento'; lanzamiento: TarjetaLanzamiento }
  /** `token`: el Máster enseña ese token en grande a los jugadores (Mayús + Z, ui/mesa/TokenAmpliado.tsx). */
  | { tipo: 'accion'; texto: string; icono?: 'pv' | 'cura' | 'uso' | 'comer' | 'descanso' | 'efecto' | 'tiempo'; token?: string }
  /**
   * Una tirada que pide el DM a varios personajes (pedidas.ts): «Salvación de DES CD 15». Cada uno responde con su
   * tirada. `oculta`: la tira el DM sin que la vean (con tablas, el servidor no se la manda a los jugadores). `grupo`:
   * prueba de grupo [5e]: la superan si la supera al menos la mitad.
   */
  | {
    tipo: 'pedida'; que: QueTirada; cd?: number; a: string[]; oculta?: boolean; grupo?: boolean; motivo?: string;
    /** Es la salvación de concentración en ese conjuro (A5.7, «pedir confirmación»): si la falla, el conjuro acaba. */
    concentracion?: string;
    respuestas?: Record<string, { tirada: Tirada; total: number }>;
  }
  /** Daño o curación aplicados desde el registro (aplicar.ts), o propuestos por un jugador al DM. */
  | {
    tipo: 'aplicacion';
    estado: 'propuesta' | 'hecha' | 'deshecha' | 'descartada';
    /** Quién hizo la tirada (para los récords de combate: daño hecho y abatidos). */
    de?: string;
    /** La tirada de la que sale (para enseñarla en su tarjeta) y la entrada que la lleva. */
    tiradaId?: string;
    respondeA?: string;
    cura?: boolean;
    tipoDano?: string;
    objetivos: ObjetivoAplicado[];
  }
);

/** Qué tirada se pide: una salvación, una prueba de característica o una habilidad. */
export type QueTirada = { tipo: 'salvacion'; car: Caracteristica } | { tipo: 'prueba'; car: Caracteristica } | { tipo: 'habilidad'; habilidad: Habilidad } | { tipo: 'herramienta'; herramienta: string; car: Caracteristica };

/** Lo que se aplica de un tipo de daño y, una vez hecho, lo que le entró. */
export interface ParteAplicada { tipoDano?: string; cantidad: number; hecho?: number; defensa?: 'inmune' | 'resistente' | 'vulnerable' }

/** A quién se aplica y, una vez hecho, qué le ha pasado (lo que hace falta para deshacerlo). */
export interface ObjetivoAplicado {
  id: string;
  nombre: string;
  /** Lo que se le aplica, antes de sus resistencias. */
  cantidad: number;
  /** Una criatura escondida: los jugadores no lo ven. */
  oculto?: boolean;
  /** Lo que le ha entrado de verdad y por qué. */
  hecho?: number;
  defensa?: 'inmune' | 'resistente' | 'vulnerable';
  /**
   * Un daño de varios tipos: lo que se aplica de cada uno (`cantidad` es la suma) y, una vez hecho, lo que entró de
   * cada uno con sus defensas (la resistencia al relámpago solo parte el relámpago).
   */
  partes?: ParteAplicada[];
  /** PV y temporales antes y después. */
  pv?: [number, number];
  /** Su salvación, si la tiró (A2.8, salvaciones.ts): lo que sacó y si la superó (entonces la cantidad ya es la mitad o 0). */
  salvacion?: { car: Caracteristica; cd: number; total: number; supera: boolean };
  temp?: [number, number];
  /** Los PV de su escudo (Arcane Ward) antes y después, si se llevó parte del golpe. */
  guarda?: [number, number];
  /** El golpe no era letal: ha quedado inconsciente en vez de morir. */
  noqueado?: true;
  /** Un personaje: sus salvaciones de muerte antes y después (un golpe a 0 PV suma fallos). */
  muerte?: [Personaje['muerte'] | null, Personaje['muerte'] | null];
}

export interface Estado {
  version?: number;
  party: Party;
  personajes: Personaje[];
  objetos: Objeto[];
  movimientos: Movimiento[];
  /**
   * Historial de monedas. `mov`: lo que entró (+) o salió (−) de cada bolsa ('tesoro' es la bolsa común; si no, el id del
   * personaje). Los apuntes de antes de la bolsa de monedas no lo llevan: se ven en la bolsa común como historial anterior.
   */
  registroMonedas?: { id: string; fecha: number; actor: string; texto: string; mov?: { b: string; d: Monedas }[] }[];
  biblioteca?: FichaObjeto[];
  bestiario?: Criatura[];
  /** Criaturas en combate, sacadas del bestiario (encuentro.ts). */
  instancias?: Instancia[];
  /** El diario del DM: documentos compartidos o no (diario.ts). */
  documentos?: Documento[];
  /** El reloj de la campaña: segundos desde el principio del día 1 (reloj.ts). */
  reloj?: { segundos: number };
  /** Iniciativa, ronda y turno del combate (iniciativa.ts). */
  encuentro?: Encuentro;
  /** Registro de partida: tiradas y tarjetas de rasgos, el más reciente primero. */
  registro?: EntradaRegistro[];
  /** Peticiones de objetos entre jugadores (peticiones.ts), la más reciente primero. */
  peticiones?: Peticion[];
  /** Récords de cada personaje (records.ts). */
  records?: Records;
  /** Las escenas del tablero, en su orden (escenas.ts, B1). */
  escenas?: import('./escenas').Escena[];
  /** Qué escena ve cada uno: la del grupo y a quién ha llevado el Máster a otra (escenas.ts). */
  mesa?: import('./escenas').MesaEscenas;
  /** Las fichas puestas en las escenas, de abajo arriba (fichas.ts, B2). */
  fichas?: import('./fichas').Ficha[];
  /** El Atlas: los mapas del mundo y sus marcas (atlas.ts, herramienta atlas). */
  atlas?: import('./atlas').ElementoAtlas[];
  /** El registro de PNJ de la party, «Personajes conocidos» (conocidos.ts, C-5). */
  conocidos?: import('./conocidos').Conocido[];
  /** Las tiendas y los tratos con ellas (tiendas.ts, C-7). */
  tiendas?: import('./tiendas').Tienda[];
  tratos?: import('./tiendas').Trato[];
  /** El tablero de investigación: tableros, pergaminos y cordeles (investigacion.ts, C2). */
  investigacion?: import('./investigacion').ElementoInv[];
  /** Los cofres de botín que prepara el Máster y sus categorías (cofres.ts, herramienta cofres): `cofresDe` y `tiposCofreDe`. */
  cofres?: import('./cofres').ElementoCofre[];
}

/**
 * Una forma salvaje (formaSalvaje.ts): la ficha de la bestia copiada del compendio al transformarse, para que todos
 * los navegadores la vean igual aunque no hayan cargado el compendio y aunque el Máster no la tenga en su bestiario.
 */
export interface FormaSalvaje {
  /** De qué criatura del compendio sale: «wolf|xmm». */
  clave: string;
  ficha: Omit<Criatura, 'id' | 'creada' | 'actualizada' | 'botin'>;
  /** Con las reglas de qué edición se transformó (la del personaje). */
  edicion: Edicion;
  /** [2014] Los PV que tenía antes de transformarse: vuelven al volver a su forma. Mientras, usa los de la bestia. */
  pvPropio?: number;
  /** [2014] Los PV máximos de la bestia. */
  pvMax?: number;
  /** El rasgo con el que se transformó (su id en `habilidades`). */
  habilidadId?: string;
  /** Si no es Forma salvaje, el conjuro que lo ha transformado y el efecto que lo mantiene (polimorfar.ts). */
  conjuro?: { id: IdTransformacion; nombre: string; efectoId: string };
  /** [2014] En una criatura: sus PV máximos de siempre (en un personaje los calcula su hoja). */
  pvMaxPropio?: number;
}

/** Los conjuros que transforman (transformaciones.ts). `objeto`: Polimorfar verdadero con un objeto; lo lleva la mesa. */
export type IdTransformacion = 'polimorfar' | 'masa' | 'animales' | 'cambio' | 'verdadero' | 'objeto';

/** Un conjuro lanzado en su turno: el nivel al que salió (0, truco) y si fue con la acción, la adicional o con Hechizo acelerado. */
export interface ConjuroTurno { nivel: number; accion?: true; adicional?: true; acelerado?: true }
