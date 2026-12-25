// Homebrew: una clase o subclase inventada por la mesa y sus rasgos, tal y como los escribe quien la crea. Los números van
// como fórmulas («1d8+nivel/2», «pb», «@sangre»: formulaCasera.ts) para que suban solos. Lo que hacen los rasgos está en
// rasgosCaseros.ts y cómo se convierte una clase en una entrada más del compendio, en clasesCaseras.ts. Sin imports.

/** Lo que un rasgo del manual trae ya hecho a la ficha. */
type DeFicha<K extends 'mecanicas' | 'modificadores' | 'resistenciaVariable'> = import('./tipos').HabilidadPj[K];

export type CarCasera = 'fue' | 'des' | 'con' | 'int' | 'sab' | 'car';

/** «1d8+pb», o por tramos de nivel: «1d6|5:2d6|11:3d6». */
export type FormulaCasera = string;

export type DuracionCasera =
  | { tipo: 'tiempo'; segundos: number }
  | { tipo: 'descanso'; descanso: 'corto' | 'largo' }
  | { tipo: 'indefinida' }
  | { tipo: 'turno'; momento: 'inicio' | 'fin' };

/** Algo que cambia en la hoja mientras se tiene el rasgo o dura su efecto: como `Modificador`, con fórmulas. */
export interface PasivaCasera {
  /** Un `ObjetivoMod`: «ca», «salv:sab», «danoExtra», «resistencia», «ventaja»… */
  objetivo: string;
  valor?: FormulaCasera;
  /** El valor pasa a ser al menos ese, en lugar de sumarse. */
  fijar?: boolean;
  /** Tipo de daño, condición, habilidad o texto libre, según el objetivo. */
  texto?: string;
  /** En ventaja y desventaja, las tiradas a las que se aplica sola. */
  aplicaA?: string[];
  /** Bono con dados junto al d20 (+1d4). */
  dado?: FormulaCasera;
  /** En la CA base: qué características suma. */
  sumaCars?: CarCasera[];
  sinEscudo?: boolean;
  sinArmadura?: boolean;
  /** En el daño adicional: no va siempre, se elige al tirarlo («una vez por turno»). */
  condicion?: string;
  hasta?: number;
  /** Desde qué nivel cuenta; sin él, desde que se tiene el rasgo. */
  desde?: number;
}

/** Lo que deja puesto una acción durante un rato. */
export interface EfectoCasero {
  /** Sin nombre, el del rasgo. */
  nombre?: string;
  modificadores: PasivaCasera[];
  duracion: DuracionCasera;
  concentracion?: boolean;
  porTurno?: { momento: 'inicio' | 'fin'; formula: FormulaCasera; que: 'dano' | 'curacion' | 'temporales'; tipoDano?: string };
  /** Se quita solo al atacar, o al atacar o lanzar (la invisibilidad). */
  acabaAl?: 'atacar' | 'atacar-o-lanzar';
}

export type ObjetivoCasero = 'yo' | 'aliado' | 'otro' | 'enemigo';

/** Una de las cosas que hace un rasgo al usarlo. Con varias, se elige cuál. */
export interface AccionCasera {
  id: string;
  /** Sin nombre, el del rasgo. */
  nombre?: string;
  descripcion?: string;
  objetivo: ObjetivoCasero;
  /** A cuántos como mucho; sin ella, a uno (o a los que pille el área). */
  cuantos?: FormulaCasera;
  /** Se apunta en el mapa. */
  area?: { forma: 'esfera' | 'cubo' | 'cono' | 'linea' | 'cilindro'; pies: number; ancho?: number };
  /** Alcanza a quienes tenga a estos pies: salen ya marcados. */
  radio?: number;
  soloContrarios?: boolean;
  dados?: FormulaCasera;
  tipoDados?: 'dano' | 'curacion' | 'temporales' | 'otra';
  /** «fuego», o para qué es el dado si no es daño. */
  etiqueta?: string;
  salvacion?: { car: CarCasera; cd: FormulaCasera; mitad?: boolean };
  condicion?: string;
  duracionCondicion?: DuracionCasera;
  repiteSalvacion?: boolean;
  /** En uno mismo o un aliado, se lo pone; en un enemigo, si falla (o siempre, sin salvación). */
  efecto?: EfectoCasero;
  /** Condición que gana quien lo usa mientras dure el efecto (Invisible). */
  condicionYo?: string;
  /** Lo que gasta de los usos o del recurso; sin él, lo que diga el rasgo (o uno). */
  coste?: number;
  /** Se gastan los puntos que se elijan, y se tira este dado por cada uno. */
  porPunto?: { dado: string; tope?: FormulaCasera };
  /** Condiciones que quita. */
  quita?: string[];
  mueve?: FormulaCasera;
  ataques?: FormulaCasera;
  comunes?: ('correr' | 'retirarse' | 'esquivar')[];
  /** Quien lo usa recupera el daño que hace. */
  drena?: boolean;
  turnoDeMas?: boolean;
  resucita?: boolean;
  /** Se paga además con un espacio de conjuro de este nivel o más. */
  espacio?: number;
  /** Devuelve puntos de un recurso. */
  repone?: { recurso: string; cantidad: FormulaCasera };
  /** Cuesta otra cosa que el rasgo. */
  gasta?: 'accion' | 'adicional' | 'reaccion' | 'nada';
  /** Entre qué niveles está. */
  desde?: number;
  hasta?: number;
}

/** Un ataque propio (garras, un rayo): sale con las armas de la hoja. */
export interface AtaqueCasero {
  id: string;
  nombre: string;
  dado: FormulaCasera;
  tipoDano: string;
  /** Usa la mejor. */
  cars: CarCasera[];
  /** «60/120 pies»: es a distancia. */
  rango?: string;
  /** Alcance cuerpo a cuerpo en pies, si pasa de 5. */
  alcance?: number;
  desde?: number;
}

/** Lo que hace a una tirada ya hecha (P4 de atajosTirada.ts). */
export interface RespuestaCasera {
  tirada: 'd20' | 'ataque' | 'salvacion' | 'prueba';
  de: 'mia' | 'aliado' | 'enemigo' | 'cualquiera';
  contra?: 'mi' | 'aliado';
  soloSiCambia?: boolean;
  pieza: 'sumar' | 'restar' | 'repetir' | 'repetir-mejor' | 'repetir-peor' | 'ventaja' | 'desventaja' | 'valor';
  cantidad?: FormulaCasera;
  reaccion?: boolean;
}

/** Lo que acompaña a sus ataques con armas: daño, una salvación, una condición o un empujón al impactar. */
export interface GolpeCasero {
  id: string;
  nombre?: string;
  cuando: 'impacto' | 'critico';
  con?: 'cac' | 'dist';
  dados?: FormulaCasera;
  tipoDano?: string;
  salvacion?: { car: CarCasera; cd: FormulaCasera; mitad?: boolean };
  condicion?: string;
  empuje?: number;
  desde?: number;
}

/** Un conjuro del compendio que da el rasgo: siempre preparado, a voluntad o tantas veces sin gastar espacio. */
export interface ConjuroCasero {
  id: string;
  nombre: string;
  modo: 'preparado' | 'voluntad' | 'usos';
  usos?: FormulaCasera;
  recarga?: string;
  desde?: number;
}

/** Lo que hace un rasgo, sin su nombre ni su texto. Va también en el rasgo de la ficha. */
export interface MecanicaCasera {
  usos?: { max: FormulaCasera; recarga: string };
  /** Se paga con un recurso: uno suyo (su id) o uno del manual («oficial:ki»). */
  recurso?: { id: string; coste: number };
  acciones?: AccionCasera[];
  pasivas?: PasivaCasera[];
  ataques?: AtaqueCasero[];
  golpes?: GolpeCasero[];
  respuestas?: RespuestaCasera[];
  conjuros?: ConjuroCasero[];
}

/** El rasgo en la ficha recuerda de qué clase o subclase viene: de ella salen su nivel y sus escalas. */
export interface CaseroEnFicha extends MecanicaCasera {
  dueno?: string;
  /** Es la reserva de un recurso de la clase, no un rasgo que se use. */
  esRecurso?: true;
  gana?: GanaCasera[];
  vacio?: true;
  /** Lo que trae del manual un rasgo al que además se le han añadido piezas. */
  fijas?: DeFicha<'mecanicas'>;
  /** El nivel lo pone la clase; en un rasgo suelto cuenta el del personaje. */
  rasgo?: string;
}

export interface RasgoCasero extends MecanicaCasera {
  id: string;
  nivel: number;
  nombre: string;
  /** Una línea de ambientación, aparte de la regla: sale en cursiva encima de ella. */
  sabor?: string;
  descripcion?: string;
  iconoUrl?: string;
  icono?: string;
  /**
   * Es un rasgo del manual, con su nombre de allí: la app hace con él lo mismo que en su clase. Lo que el compendio trae con el
   * rasgo (los de subclase) va aquí para que llegue a la ficha.
   */
  delManual?: { de: string; nombre: string; mecanicas?: DeFicha<'mecanicas'>; modificadores?: DeFicha<'modificadores'>; resistenciaVariable?: DeFicha<'resistenciaVariable'> };
  /** «Acción», «Acción adicional», «Reacción». Sin él, no gasta nada. */
  coste?: string;
}

/** Una columna de la tabla de la clase: su dado de sangre, el daño de su furia… Se nombra en las fórmulas con «@clave». */
export interface EscalaCasera { id: string; nombre: string; clave: string; valor: FormulaCasera }

/** Lo que llena un recurso sin descansar. */
export type CuandoGana = 'turno' | 'dano' | 'caida' | 'combate';
export interface GanaCasera { cuando: CuandoGana; cuanto: FormulaCasera }

/** Puntos, dados o cargas de la clase, con su contador. */
export interface RecursoCasero {
  id: string;
  nombre: string;
  iconoUrl?: string;
  icono?: string;
  max: FormulaCasera;
  recarga: string;
  /** Se llena jugando, además de con el descanso (ganaRecursos.ts). */
  gana?: GanaCasera[];
  /** Empieza a 0 y vuelve a 0 al acabar el combate y al descansar: solo se llena jugando. */
  vacio?: true;
  desde?: number;
  descripcion?: string;
}

export interface EleccionCasera {
  id: string;
  nombre: string;
  /** Cuántas se tienen en total a cada nivel en que cambia: { 2: 2, 5: 3 }. */
  porNivel: Record<number, number>;
  opciones: RasgoCasero[];
  /** Una lista del manual (invocaciones, maniobras, estilos…): el nombre de la elección en esa clase, además de las suyas. */
  oficial?: { clase: string; eleccion: string };
}

/** Lo que se cuenta de una clase o subclase además de sus reglas. */
export interface Ambientacion {
  /** Una frase, como la diría alguien de esa clase. */
  lema?: string;
  /** Qué es, en dos o tres líneas. */
  descripcion?: string;
  /** De dónde viene, quién la lleva y qué piensa el mundo de ella. */
  historia?: string;
  /** Cómo se juega en la mesa. */
  comoSeJuega?: string;
  /** Preguntas para quien se haga un personaje de esta clase. */
  preguntas?: string[];
  /** Una ilustración apaisada, para su página y su carta. */
  imagenUrl?: string;
}

interface ConRasgos extends Ambientacion {
  id: string;
  nombre: string;
  iconoUrl?: string;
  icono?: string;
  rasgos: RasgoCasero[];
  escalas?: EscalaCasera[];
  recursos?: RecursoCasero[];
  elecciones?: EleccionCasera[];
}

export interface SubclaseCasera extends ConRasgos {
  /** De una clase del manual: su nombre en inglés («Fighter»). Las de una clase casera van dentro de ella. */
  deClase?: string;
}

export interface MagiaCasera {
  car: CarCasera;
  /** `propia`: los espacios los dice `espacios`. */
  progresion: 'completo' | 'medio' | 'tercio' | 'artifice' | 'pacto' | 'propia';
  /** Por nivel de clase (20 filas), los espacios de cada nivel de conjuro. */
  espacios?: number[][];
  /** `libro`: apunta seis conjuros al empezar y dos más por nivel, y de ellos prepara. */
  modo: 'conocidos' | 'preparados' | 'lista' | 'libro';
  trucos?: FormulaCasera;
  /** Cuántos conoce o prepara a cada nivel. */
  conjuros?: FormulaCasera;
  /** De qué listas del manual elige (en español: «Mago») y qué conjuros sueltos se añaden o se quitan (sus ids). */
  listas: string[];
  mas?: string[];
  menos?: string[];
}

export interface ClaseCasera extends ConRasgos {
  /** Color de su pantalla de subir de nivel. */
  color?: string;
  dadoGolpe: 4 | 6 | 8 | 10 | 12 | 20;
  principal: CarCasera;
  salvaciones: CarCasera[];
  competencias: { armaduras: string[]; armas: string[]; herramientas: string[]; habilidades: { elige: number; de: string[] } };
  multiclase?: { cars: CarCasera[]; cualquiera?: boolean; minimo: number; competencias?: string };
  /** Defensa sin armadura: 10 + DES + esta. */
  sinArmadura?: CarCasera;
  magia?: MagiaCasera;
  /** Niveles con mejora de característica o dote. */
  mejoras: number[];
  /** No tiene subclases. Las que se hubieran escrito se guardan por si vuelve a tenerlas. */
  sinSubclases?: true;
  nivelSubclase?: number;
  tituloSubclase?: string;
  subclases?: SubclaseCasera[];
  /** También se puede elegir una subclase del manual de esta clase (su nombre en inglés: «Fighter»). */
  subclasesDe?: string;
  /** Lo que hace en el grupo (PAPELES en ambientacionCasera.ts) y lo que cuesta llevarla, de 1 a 3. */
  papeles?: string[];
  dificultad?: 1 | 2 | 3;
  /** El id de la clase del manual de la que se copió: los menús de sus rasgos («Divine Order», «Expertise») siguen valiendo. */
  copiaDe?: string;
  /** Clase del manual (en inglés) cuyo equipo inicial recibe al crear el personaje. */
  equipoComo?: string;
  /**
   * Cuenta como esta clase del manual («Guerrero») para los rasgos oficiales que lleve: con ella, Oleada de acción o Ataque
   * furtivo saben a qué nivel van. Sin ella, no hereda nada aunque se llame parecido.
   */
  cuentaComo?: string;
  /** `entera`: ya está escrita y se gana al subir; `poco`: cada nivel se escribe al llegar a él. */
  modo: 'entera' | 'poco';
}
