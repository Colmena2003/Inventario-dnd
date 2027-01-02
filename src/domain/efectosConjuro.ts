// Lo que un conjuro deja en quien falla su salvación o recibe su ataque, además del daño: la condición, lo que le resta, cuánto
// dura, si repite la salvación, si despierta al recibir daño, el terreno difícil de su área. El importador trae los dados y
// la salvación; esto añade lo que el texto dice sin números. Cada regla está leída en src/data/compendio/hechizos.json, en
// su edición. Se busca por el nombre del conjuro al lanzarlo, así que vale también para los que ya estaban en la ficha.
//
// Lo que la app no puede hacer cumplir (qué orden se le da, en qué dirección se mueve) va como nota en el efecto.

import { listaCon } from './texto';
import type { Edicion } from './ediciones';
import { TAMANOS } from './agarres';
import { SIN_RECURSO } from './describir';
import { datosDeEspacio } from './espacioMayor';
import { areaSuelta } from './alcances';
import { reglaPoder } from './poderesLanzables';
import { reglaConsumible } from './consumibles';
import type { Actor } from './actor';
import type { Consecuencia } from './salvacionesPendientes';
import type { Caracteristica, ContraMarcado, DatosConjuro, DevuelveGolpe, Duracion, EfectoTemporal, Modificador, ModificadorEscalado, ObjetivoMod, SalvacionHab, SalvacionRepetida, TiradaHab, DetalleCondicion, EfectoAtaque } from './tipos';

/** Hasta cuándo: `suyo`, el próximo turno de quien lo recibe; `tuyo`, el de quien lo lanza; un número, segundos. */
type Dura = 'inicio-suyo' | 'fin-suyo' | 'inicio-tuyo' | 'fin-tuyo' | 'este-turno' | 'siempre' | number;

/** Lo que deja en uno. */
export interface Deja {
  condiciones?: string[];
  /** Sin él, lo que dure el conjuro. */
  dura?: Dura;
  /** Las condiciones se quedan puestas y ya: caer derribado no acaba con el conjuro. */
  suelta?: true;
  /** De `condiciones`, las que se quedan al acabar el conjuro (Tasha 2014: sigue derribado y se levanta con su movimiento). */
  sueltas?: string[];
  mods?: Modificador[];
  contra?: ContraMarcado;
  /** Repite la salvación; `car`, si es otra que la del conjuro. */
  repite?: Omit<SalvacionRepetida, 'car' | 'cd'> & { car?: Caracteristica };
  alDano?: 'acaba' | 'salva';
  acabaAl?: EfectoTemporal['acabaAl'];
  porTurno?: EfectoTemporal['porTurno'];
  rompe?: true;
  /** Muere sin más (Palabra de poder: matar). */
  muere?: true;
  agotamiento?: number;
  /** Con qué se libra quien lo sufre, gastando su acción, contra la CD del conjuro (vacío: sin tirar). */
  zafar?: NonNullable<DetalleCondicion['zafar']>['pruebas'];
  /** La CD para librarse, si es fija (la red: 10) y no la del conjuro. */
  zafarCd?: number;
  /** Es un agarre que se suelta contra la CD del conjuro. */
  escape?: true;
  /** Se va a otro plano: su ficha deja el mapa mientras dure. */
  fuera?: true;
  /** Con qué prueba se acaba el conjuro entero, gastando su acción, sin que haya una condición de por medio. */
  descubre?: NonNullable<DetalleCondicion['zafar']>['pruebas'];
  /** Su ficha queda a esa altura (pies). */
  altura?: number;
  /** Quien falla la primera salvación hace otra, y esto es lo que le pasa si también la falla. */
  luego?: { car: Caracteristica; deja: Deja };
  /** Solo a los de este tipo (muerto viviente). */
  tipo?: RegExp;
  /** Lo que lee quien mira la tarjeta y su efecto. */
  nota?: string;
}

/** Con qué se ha lanzado: para lo que sube con el espacio y lo que depende de los PV del objetivo. */
export interface ContextoDeja { nivel: number; base: number; objetivo: Actor }
type Quizas<T> = T | ((x: ContextoDeja) => T | null);

/** El daño de un área a quien está dentro: con salvación (la mitad o nada) o sin ella. */
export interface GolpeArea { dano: (nivel: number) => string; tipo: string; car?: Caracteristica; mitad?: true }

export interface Rayo { nombre: string; tipo?: string; deja?: Deja }

export interface ReglaConjuro {
  falla?: Quizas<Deja>;
  supera?: Quizas<Deja>;
  /** Al impactar su ataque. */
  impacta?: Quizas<Deja>[];
  /** Si su ataque falla no queda nada que mantener: se acaba la concentración. */
  acabaSiFalla?: true;
  /** Al impactar, además tiene que salvar o le pasa esto. */
  impactaSalva?: { car: Caracteristica; deja: Deja };
  /** Espera al siguiente impacto con un arma de quien lo lanza (los castigos de 2014). El daño de más, en su efecto. */
  golpe?: {
    con?: 'cac' | 'dist';
    /** Con qué salva el objetivo; sin ella, `falla` le llega sin más. */
    car?: Caracteristica;
    falla?: (x: ContextoDeja) => Deja;
    empuje?: { pies: number };
    /** Lo que dice el efecto tras el golpe, si el conjuro no se acaba con él. */
    sigue?: string;
    /** Es de un solo ataque: si falla, se pierde (los trucos con arma: trucosArma.ts). */
    unAtaque?: true;
    /** Ese ataque y su daño van con esta característica (True Strike 2024). */
    conCar?: Caracteristica;
    /** Lo que ofrece la tarjeta de ese ataque (la llama de Green-Flame Blade). */
    efectos?: EfectoAtaque[];
    /** Va en un efecto propio, que dura otra cosa que el del conjuro (Absorber elementos). */
    aparte?: { duracion: Duracion; modificadores: ModificadorEscalado[] };
  };
  /** Según la forma con la que se lanza (modosConjuro.ts): en lugar de `falla`. */
  modos?: Record<string, Quizas<Deja>>;
  /** Su tabla: al lanzarlo (y al empezar cada turno de quien lo mantiene) se tira el dado y sale una de sus caras. */
  tabla?: { caras: { texto: string; regla: ReglaConjuro }[] };
  /** A cada objetivo le toca un rayo distinto, a 1d8 (Prismatic Spray): su tipo de daño o lo que le deja. Con un 8, dos. */
  rayos?: Rayo[];
  /** Con quién se tira la salvación, si el compendio trae otra (Terremoto) o ninguna (los castigos de 2024). */
  salva?: { car: Caracteristica; exito?: string } | null;
  /** La tira con ventaja si está en combate contra quien lo lanza (Hechizar persona). */
  ventajaEnCombate?: true;
  /** Empuja (o atrae) a quien falla. */
  empuje?: { pies: number; atraer?: boolean };
  /** Lo que hace el área que deja a quien empieza o acaba su turno dentro, si no es lo mismo que al lanzarlo. */
  area?: { empieza?: GolpeArea; acaba?: GolpeArea };
  /** Si falla el ataque, la mitad de su daño (Melf's Acid Arrow). */
  falloMitad?: true;
  /** Impacte o no su ataque, estalla en el objetivo: él y los que tiene a esos pies salvan contra este daño (Ice Knife). */
  explota?: { pies: number; car: Caracteristica; exito: string; tiradas: TiradaHab[] };
  /** Solo le pasa a quien entra en su área: ni al ponerla ni al empezar el turno dentro (abrojos, bolas de metal, trampa de caza). */
  soloAlEntrar?: true;
  /** Su daño es por cada 5 pies que se anda dentro: con `soloAlEntrar` (Spike Growth). */
  porPies?: true;
  /** El suelo de su área es terreno difícil; `dura`, si el conjuro es instantáneo y el suelo se queda así (Tierra en erupción). */
  dificil?: 'todos' | 'enemigos';
  dificilDura?: Dura;
  /** Sus dados son PV que reparte entre los de dentro, del que menos tiene al que más: a quien cubre entero, esto (Dormir 2014). */
  pozo?: { deja: Deja; inmune?: RegExp; sinHechizar?: true };
  /** Los dados que cambian si el objetivo ya está herido: de «d8» a «d12» (Tañido por los muertos). */
  heridos?: [string, string];
  /** Quien lo lanza pierde lo que sacan los dados y el objetivo recupera el doble (Transferencia de vida). */
  sacrificio?: true;
  /** Sus dados, si los del compendio juntan daños que no van a la vez (Esfera vitriólica: los 5d4 son del turno siguiente). */
  tiradas?: TiradaHab[];
  /** Acaba con los conjuros que lleva el objetivo, o con sus maldiciones (disipar.ts). */
  disipa?: 'conjuros' | 'maldiciones';
  /** Lo que lleva puesto quien recibe su mejora, además de su efecto: el estado (que se va con él) y si se acaba al atacar o al lanzar. */
  lleva?: { condiciones?: string[]; acabaAl?: EfectoTemporal['acabaAl'] };
  /** Lo que deja en quien lo lanza con su propio efecto, que puede acabar antes que el conjuro (la invisibilidad de Mislead). */
  aparte?: { nombre: string; deja: Deja };
  /** Quien lo lanza corre en el acto (Expeditious Retreat). */
  corre?: true;
  /** El daño que recibe quien le golpea mientras dura (devolverGolpe.ts), según el espacio y lo elegido. */
  devuelve?: (x: { nivel: number; elegido?: string }) => DevuelveGolpe;
  /** Lo demás del conjuro que hay que cambiar: a quién va, el efecto que deja en quien lo lanza. */
  conjuro?: Partial<DatosConjuro>;
  /** Lo que queda por hacer a mano, en lugar de lo que decía el compendio; `null`, nada. */
  queda?: string | null;
}

// ── Piezas ───────────────────────────────────────────────────────────

const nota = (texto: string): Modificador => ({ objetivo: 'nota', texto });
const desv = (texto: string, ...aplicaA: ObjetivoMod[]): Modificador => ({ objetivo: 'desventaja', texto, aplicaA });
const uno = (objetivo: ObjetivoMod): Modificador => ({ objetivo, valor: 1 });
const n = (objetivo: ObjetivoMod, valor: number): Modificador => ({ objetivo, valor });
const menosDado = (objetivo: ObjetivoMod, dado: string): Modificador => ({ objetivo, dado: `-${dado}` });

/** «It also subtracts 1d8 from all its damage rolls»: una criatura, en todo; un personaje, en sus armas, y el resto a mano. */
const restaDano = (dado: string, d: Deja) => ({ objetivo }: ContextoDeja): Deja => ({
  ...d, mods: [...(d.mods ?? []), menosDado('dano', dado)], ...(objetivo.tipo === 'personaje' ? { nota: `En el daño de sus conjuros y rasgos, el ${dado} se resta a mano` } : {}),
});
const veEnLaOscuridad = (pies: number): ReglaConjuro => ({ conjuro: { efecto: { nombre: 'Darkvision', duracion: { tipo: 'tiempo', segundos: 28800 }, modificadores: [{ objetivo: 'sentido:oscuridad', valor: pies, fijar: true }] } } });
const MITAD = uno('velocidadMitad');
const PARADO = uno('velocidadCero');
const SIN_REACCION = n('reacciones', SIN_RECURSO);
const SIN_ADICIONAL = n('adicionales', SIN_RECURSO);
const SIN_ACCION = n('acciones', SIN_RECURSO);
const SIN_CURA = uno('sinCuracion');
const DESV_ATAQUE = desv('sus ataques', 'ataque');
const DESV_PRUEBAS = desv('sus pruebas de característica', 'pruebas:todas');
const DESV_SALV = desv('sus salvaciones', 'salv:todas');
const UNA_COSA = nota('En su turno, o acción o acción adicional, no las dos');
const FIN = { cuando: 'fin' } as const;

const cond = (...condiciones: string[]): Deja => ({ condiciones });
/** Apresado, y con qué prueba se suelta gastando su acción (forcejeo.ts). En 2014 es de Fuerza a secas; en 2024, de Atletismo. */
const preso = (...zafar: NonNullable<Deja['zafar']>): Deja => ({ condiciones: ['Apresado'], zafar });
/** Cae al suelo: la condición se queda hasta que se levante. */
const DERRIBA: ReglaConjuro = { falla: { condiciones: ['Derribado'], suelta: true }, queda: null };
const hechizado = (mas: Partial<Deja> = {}): Deja => ({ condiciones: ['Hechizado'], ...mas });
const dano = (formula: string, etiqueta?: string, mas: Partial<TiradaHab> = {}): TiradaHab => ({ tipo: 'dano', formula, ...(etiqueta ? { etiqueta } : {}), ...mas });
const ATAQUE: TiradaHab = { tipo: 'ataque', formula: '1d20', bonoConjuros: true };
const MITAD_DANO = 'mitad de daño';
/** Al lanzarlo no hace daño: deja en quien lo lanza su efecto y lo que puede hacer mientras dura (accionesActivas.ts). */
const solo = (nombre: string, segundos: number, modificadores: Modificador[], mas: Partial<ReglaConjuro> = {}): ReglaConjuro => ({
  tiradas: [], salva: null, queda: null, conjuro: { tipo: 'mejora', objetivos: { tipo: 'yo', base: 1 }, efecto: { nombre, duracion: { tipo: 'tiempo', segundos }, modificadores } }, ...mas,
});
const armaMagica = (tramos: number[]): ReglaConjuro => ({
  conjuro: { efecto: {
    nombre: 'Magic Weapon', duracion: { tipo: 'tiempo', segundos: 3600 },
    modificadores: (['ataque:cac', 'ataque:dist', 'dano:cac', 'dano:dist'] as const).map((objetivo) => ({ objetivo, valor: 1, escala: { suma: 1, tramos } })),
  } }, queda: null,
});
const defensa = (objetivo: 'resistencia' | 'inmunidad', texto: string): Modificador => ({ objetivo, texto });
const HECHIZO_SOCIAL: ReglaConjuro = { falla: hechizado({ alDano: 'acaba' }), ventajaEnCombate: true, queda: 'Al acabar, sabe que le has hechizado' };
const DOMINA: ReglaConjuro = {
  falla: hechizado({ repite: { cuando: 'dano' }, alDano: 'salva', nota: 'Obedece las órdenes de quien lo lanzó' }), ventajaEnCombate: true, queda: 'Dale las órdenes por telepatía: obedece lo mejor que puede',
};
/** Un muro: se dibuja en el mapa desde un punto a otro, hasta lo que mide (en pies). */
const muro = (pies: number, largo: number, ancho = 5): { conjuro: Partial<DatosConjuro> } => ({ conjuro: { alcancePies: { tipo: 'distancia', pies, area: { forma: 'linea', pies: largo, ancho } } } });
const GUARDIAN: ReglaConjuro = {
  tiradas: [dano('20', 'radiante')], conjuro: { alcancePies: { tipo: 'distancia', pies: 30, area: { forma: 'radio', pies: 15 } } }, queda: 'Desaparece cuando ha hecho 60 de daño en total: quítalo entonces',
};
const HADAR = (frio: (nivel: number) => number): ReglaConjuro => ({
  tiradas: [], dificil: 'todos', area: { empieza: { dano: (nv) => `${frio(nv)}d6`, tipo: 'frío' }, acaba: { dano: () => '2d6', tipo: 'ácido', car: 'des' } }, queda: 'Dentro no hay luz: quien está entero dentro está cegado',
});
/** Devuelto a su plano, o enviado a otro: no vuelve al acabar el conjuro. */
const EXPULSADO: Deja = { fuera: true, dura: 'siempre', nota: 'Enviado a otro plano: no vuelve por sí solo' };
/** Desterrado: su ficha desaparece y vuelve sola a su sitio al acabar. */
const DESTIERRO: Deja = { condiciones: ['Incapacitado'], fuera: true, nota: 'Fuera de este plano: nada le alcanza ni alcanza a nadie' };
/** Los siete rayos de Prismatic Spray, iguales en 2014 y en 2024 salvo los dados. */
const RAYOS: Rayo[] = [
  { nombre: 'rojo', tipo: 'fuego' }, { nombre: 'naranja', tipo: 'ácido' }, { nombre: 'amarillo', tipo: 'relámpago' }, { nombre: 'verde', tipo: 'veneno' }, { nombre: 'azul', tipo: 'frío' },
  { nombre: 'índigo', deja: { condiciones: ['Apresado'], dura: 'siempre', repite: { car: 'con', cuando: 'fin', hacen: { exitos: 3, fallos: 3, alFallar: ['Petrificado'] } } } },
  { nombre: 'violeta', deja: { condiciones: ['Cegado'], dura: 'siempre', repite: { car: 'sab', cuando: 'lanzador', hacen: { exitos: 1, fallos: 1, fuera: true } } } },
];
/** La travesura de Nathair: dura hasta el siguiente turno de quien lo lanzó, que es cuando se vuelve a tirar. */
const travesura = (car: Caracteristica, deja: Deja): ReglaConjuro => ({ salva: { car, exito: 'no le afecta' }, falla: { ...deja, dura: 'inicio-tuyo' } });
const cabe = (o: Actor, max: number) => !o.tamano || TAMANOS.indexOf(o.tamano) <= max;
const pilar = (deja: Deja) => ({ objetivo }: ContextoDeja): Deja => (cabe(objetivo, 2) ? { dura: 'siempre', altura: 30, ...deja } : { dura: 'siempre', nota: 'Es demasiado grande para el pilar' });
const orden = (nota: string): Deja => ({ dura: 'fin-suyo', nota: `En su turno ${nota}` });
const ORDENES: Record<string, Deja> = {
  Acércate: orden('va hacia quien lo lanzó por el camino más corto, y lo acaba si llega a 5 pies'), Suelta: orden('suelta lo que lleve en las manos y lo acaba'), Huye: orden('se aleja por el medio más rápido'),
  'De rodillas': orden('cae derribado y lo acaba'), Quieto: orden('no se mueve ni hace nada'),
};
const SOLO_DIFICIL: ReglaConjuro = { dificil: 'todos', queda: null };

/** «El castigo ya ha dado»: los de 2024 se lanzan tras impactar y solo falta la salvación del objetivo. */
const castigo = (car: Caracteristica, falla: Deja, mas: Partial<ReglaConjuro> = {}): ReglaConjuro => ({ salva: { car, exito: 'recibe el daño igual' }, falla, queda: null, ...mas });

/** «En tu siguiente impacto con un arma»: los castigos de 2014 y los suyos. El daño de más va en el efecto y sube con el espacio. */
const alGolpear = (nombre: string, mas: string | null, golpe: NonNullable<ReglaConjuro['golpe']>, sube = false, resto: Partial<ReglaConjuro> = {}): ReglaConjuro => solo(
  nombre, 60, [mas
    ? { objetivo: 'danoExtra', texto: mas, ...(golpe.con ? { aplicaA: [golpe.con === 'cac' ? 'dano:cac' : 'dano:dist'] } : {}), ...(sube ? { escala: { suma: 1 } } : {}) } as Modificador
    : nota('En tu siguiente impacto con un arma')], { golpe, ...resto },
);

// ── La tabla ─────────────────────────────────────────────────────────

type Entrada = ReglaConjuro | { 2014?: ReglaConjuro; 2024?: ReglaConjuro };

/** Cobertura media. */
const MEDIA: Modificador[] = [n('ca', 2), n('salv:des', 2)];
const VENT_SALV_DES: Modificador = { objetivo: 'ventaja', texto: 'salvaciones de Destreza', aplicaA: ['salv:des'] };
const VENT_SALV_SAB: Modificador = { objetivo: 'ventaja', texto: 'salvaciones de Sabiduría', aplicaA: ['salv:sab'] };
const TIPOS = ['ácido', 'contundente', 'cortante', 'frío', 'fuego', 'fuerza', 'necrótico', 'perforante', 'psíquico', 'radiante', 'relámpago', 'trueno', 'veneno'];
const GOLPES = ['contundente', 'perforante', 'cortante'];
const efectoDe = (nombre: string, segundos: number, modificadores: Modificador[]) => ({ nombre, duracion: { tipo: 'tiempo' as const, segundos }, modificadores });
/** Hecho niebla: solo vuela. */
const NIEBLA = (pies: number): Modificador[] => [
  { objetivo: 'vel:volar', valor: pies, fijar: true }, { objetivo: 'velocidadMax', valor: pies },
  { objetivo: 'ventaja', texto: 'salvaciones de Fuerza, Destreza y Constitución', aplicaA: ['salv:fue', 'salv:des', 'salv:con'] }, nota('No ataca, no lanza conjuros, no habla ni usa objetos; pasa por rendijas'),
];
/** Parece muerto: ciego, incapacitado, sin moverse y resistente a todo salvo al psíquico. */
const INERTE = (...mas: Modificador[]): ReglaConjuro => ({
  conjuro: aliados('Feign Death', 3600, 1, [PARADO, ...TIPOS.filter((t) => t !== 'psíquico').map((t) => defensa('resistencia', t)), ...mas, nota('Parece muerto')]),
  lleva: { condiciones: ['Cegado', 'Incapacitado'] }, queda: null,
});
const NUBE: Modificador[] = [{ objetivo: 'vel:volar', valor: 300, fijar: true }];
/** Una mejora sobre aliados: cuántos (y cuántos más por nivel) y qué les da. */
const aliados = (nombre: string, segundos: number, base: number, modificadores: Modificador[], suma = 0): Partial<DatosConjuro> => ({
  tipo: 'mejora', objetivos: { tipo: 'aliado', base, ...(suma ? { escala: { suma } } : {}) }, efecto: { nombre, duracion: { tipo: 'tiempo', segundos }, modificadores },
});
const TABLA: Record<string, Entrada> = {
  // ── Los que la app dejaba en «está en el texto» ──
  "abi-dalzim's horrid wilting": { queda: 'Constructos y muertos vivientes, inmunes; plantas y elementales de agua salvan con desventaja' },
  "alustriel's mooncloak": solo("Alustriel's Mooncloak", 60, MEDIA, { conjuro: aliados("Alustriel's Mooncloak", 60, 10, [...MEDIA, ...['frío', 'relámpago', 'radiante'].map((t) => defensa('resistencia', t))]), queda: 'Vale a 20 pies de ti: elige a quién cubre. Liberation: con tu reacción superas una salvación contra asustado, agarrado o apresado, y el conjuro acaba' }),
  antagonize: { falla: { mods: [SIN_REACCION], dura: 'inicio-suyo', nota: 'Ataca con su reacción a quien elija el lanzador' }, queda: 'Si no puede atacar, tiene desventaja en su siguiente ataque' },
  "ashardalon's stride": solo("Ashardalon's Stride", 60, [{ objetivo: 'velocidad', valor: 20, escala: { suma: 5 } } as Modificador, uno('noProvoca')]),
  'aura of evasion': solo('Aura of Evasion', 60, [], { conjuro: aliados('Aura of Evasion', 60, 10, [VENT_SALV_DES]), queda: 'Vale a 30 pies de ti: elige a quién cubre' }),
  'beast bond': { conjuro: aliados('Beast Bond', 600, 1, [{ objetivo: 'ventaja', texto: 'ataques contra quien esté a 5 pies de quien lanzó el conjuro' }]), queda: null },
  'bones of the earth': {
    modos: { 'Al aire libre': pilar({ nota: 'Sube 30 pies en el pilar' }), 'Contra un techo': pilar({ condiciones: ['Apresado'], zafar: ['fue', 'des'], nota: 'Atrapado entre el pilar y el techo' }) },
    conjuro: { objetivos: { tipo: 'enemigo', base: 6, escala: { suma: 2 } }, alcancePies: { tipo: 'distancia', pies: 120 } },
    queda: 'Ajusta la altura si el techo está más bajo. Cada pilar: CA 5 y 30 PV; al romperse deja terreno difícil a 10 pies',
  },
  "mordenkainen's faithful hound": { 2024: solo("Mordenkainen's Faithful Hound", 28800, [nota('Perro invisible que vigila a 30 pies y muerde (4d8 de fuerza, salva DES) a quien tenga a 5; con tu acción de Magia lo mueves 30 pies')]) },
  // «immune to psychic damage […] and the charmed condition»
  'mind blank': { conjuro: { efecto: efectoDe('Mind Blank', 86400, [defensa('inmunidad', 'psíquico'), { objetivo: 'inmuneCondicion', texto: 'hechizado' }, nota('No le leen la mente ni lo localizan con adivinación')]) } },
  // En 2024, resistencia al daño mágico también
  stoneskin: { 2024: { conjuro: { efecto: efectoDe('Stoneskin', 3600, GOLPES.map((t) => defensa('resistencia', t))) } } },
  // 2024: «Resistance to Poison damage», y ya no da ventaja en Sabiduría
  "heroes' feast": { 2024: { conjuro: { efecto: { ...efectoDe("Heroes' Feast", 86400, [
    defensa('resistencia', 'veneno'), { objetivo: 'inmuneCondicion', texto: 'envenenado' }, { objetivo: 'inmuneCondicion', texto: 'asustado' }, { objetivo: 'pvMax', dado: '2d10' },
  ]), subePvActual: true } } } },
  'gaseous form': {
    2014: { conjuro: { efecto: efectoDe('Gaseous Form', 3600, [...NIEBLA(10), ...TIPOS.map((t) => defensa('resistencia', `${t} no mágico`))]) } },
    2024: { conjuro: { efecto: efectoDe('Gaseous Form', 3600, [...NIEBLA(10), ...GOLPES.map((t) => defensa('resistencia', t)), { objetivo: 'inmuneCondicion', texto: 'derribado' }]) } },
  },
  'wind walk': {
    2014: { conjuro: { tipo: 'mejora', efecto: efectoDe('Wind Walk', 28800, [...NUBE, ...GOLPES.map((t) => defensa('resistencia', `${t} no mágico`)), nota('Solo puede Correr o volver a su forma (1 minuto incapacitado y sin moverse)')]) }, queda: null },
    2024: { conjuro: { efecto: efectoDe('Wind Walk', 28800, [...NUBE, ...GOLPES.map((t) => defensa('resistencia', t)), { objetivo: 'inmuneCondicion', texto: 'derribado' }, nota('Solo puede Correr o volver a su forma (1 minuto aturdido)')]) } },
  },
  'spider climb': { conjuro: { efecto: efectoDe('Spider Climb', 3600, [{ objetivo: 'vel:trepar', texto: 'caminar' }, nota('Trepa por paredes y techos con las manos libres')]) } },
  // 2024: «has a Swim Speed equal to its Speed»
  'freedom of movement': { 2024: { conjuro: { efecto: efectoDe('Freedom of Movement', 3600, [{ objetivo: 'vel:nadar', texto: 'caminar' }, nota('Su velocidad no baja por terreno difícil; la magia no puede paralizarlo ni apresarlo. Con 5 pies de movimiento se libra de ataduras no mágicas')]) } } },
  // «When you cast the spell and as a Bonus Action until it ends, you can make two attacks» (2024); en 2014, desde el turno siguiente
  'swift quiver': { 2024: { conjuro: { daAtaques: 2 } } },
  'dispel evil and good': { 2024: { queda: null } },
  // «You can use this spell to banish an unwilling creature to another plane»: solo en 2014; en 2024 solo viaja
  'plane shift': {
    2014: { impactaSalva: { car: 'car', deja: EXPULSADO } },
    2024: { conjuro: { tipo: 'utilidad', objetivos: { tipo: 'aliado', base: 9 } }, queda: 'El Máster os lleva al otro plano' },
  },
  'borrowed knowledge': { conjuro: { tipo: 'mejora' }, queda: null },
  'skill empowerment': { conjuro: { tipo: 'mejora' }, queda: null },
  catnap: { conjuro: aliados('Catnap', 600, 3, [nota('Inconsciente: despierta si recibe daño o alguien gasta su acción. Si aguanta los 10 minutos, descanso corto')], 1), queda: null },
  'conjure animals': { 2024: { tiradas: [], salva: null, conjuro: { tipo: 'dano', objetivos: { tipo: 'punto', base: 1 }, porNivel: '1d10', alcancePies: { tipo: 'distancia', pies: 60, area: { forma: 'esfera', pies: 10 } } }, area: { acaba: { dano: (nv) => `${Math.max(3, nv)}d10`, tipo: 'cortante', car: 'des' } }, queda: 'A 5 pies de la manada tienes ventaja en salvaciones de Fuerza. Al moverte, muévela hasta 30 pies' } },
  'control winds': { queda: 'Ráfagas: desventaja a distancia · Hacia abajo: igual, y quien vuele salva FUE o cae · Hacia arriba: caen más despacio y saltan 10 pies más' },
  'death armor': solo('Death Armor', 3600, [], { conjuro: aliados('Death Armor', 3600, 1, [{ objetivo: 'ventaja', texto: 'salvaciones de muerte', aplicaA: ['salv:muerte'] }, nota('Quien le golpee cuerpo a cuerpo a 5 pies recibe 2d4 necrótico, una vez por turno')]),
    // «once per turn, when a creature within 5 feet of the target hits it with a melee attack roll, the attacker takes 2d4 Necrotic damage»
    devuelve: () => ({ dados: '2d4', tipo: 'necrótico', cac: true, pies: 5, unaVez: true }) }),
  detonate: { queda: 'Luego estalla: quien esté a 60 pies de él salva DES (con desventaja si ha caído a 0 PV) o recibe 10d10 de fuego; la mitad si la supera' },
  "elminster's effulgent spheres": solo("Elminster's Effulgent Spheres", 3600, [nota('Seis esferas (una más por nivel de espacio): lanzarlas y absorber gastan de las mismas')]),
  "elminster's elusion": solo("Elminster's Elusion", 600, [{ objetivo: 'ventaja', texto: 'salvaciones contra conjuros y efectos mágicos' }, nota('Si supera una salvación mágica que deja en la mitad, no recibe daño')]),
  "fizban's platinum shield": solo("Fizban's Platinum Shield", 60, [], { conjuro: aliados("Fizban's Platinum Shield", 60, 1, [...MEDIA, ...['ácido', 'frío', 'fuego', 'relámpago', 'veneno'].map((t) => defensa('resistencia', t))]), queda: 'Con tu acción adicional lo pasas a otro a 60 pies' }),
  "fortune's favor": { conjuro: aliados("Fortune's Favor", 3600, 1, [nota('Una vez: tira otro d20 en un ataque, prueba o salvación suya, o en un ataque contra él, y elige')], 1), queda: null },
  'gift of alacrity': { conjuro: aliados('Gift of Alacrity', 28800, 1, [{ objetivo: 'iniciativa', dado: '1d8' }]), queda: null },
  'gravity fissure': { queda: 'Quien esté a 10 pies de la línea, sin estar en ella, salva CON o recibe el mismo daño y es arrastrado hasta ella' },
  'gravity sinkhole': { queda: 'Arrastra al centro a quien falle' },
  'healing spirit': solo('Healing Spirit', 60, [nota('El espíritu cura a quien entre o empiece su turno en su casilla: 1 + tu modificador veces, mínimo 2')]),
  infestation: { 2014: { queda: 'Quien falle se mueve 5 pies al azar (1d4: norte, sur, este, oeste)' } },
  'intellect fortress': { conjuro: aliados('Intellect Fortress', 3600, 1, [defensa('resistencia', 'psíquico'), { objetivo: 'ventaja', texto: 'salvaciones de INT, SAB y CAR', aplicaA: ['salv:int', 'salv:sab', 'salv:car'] }], 1), queda: null },
  invulnerability: solo('Invulnerability', 600, TIPOS.map((t) => defensa('inmunidad', t))),
  'iron body': { conjuro: aliados('Iron Body', 3600, 1, [...['contundente', 'fuego', 'perforante', 'cortante'].map((t) => defensa('resistencia', t)), defensa('inmunidad', 'veneno'), ...['paralizado', 'petrificado', 'envenenado'].map((texto): Modificador => ({ objetivo: 'inmuneCondicion', texto }))]), queda: null },
  "jallarzi's storm of radiance": { queda: 'Dentro, todos están cegados y ensordecidos y no lanzan conjuros con componente verbal' },
  'kinetic jaunt': solo('Kinetic Jaunt', 60, [n('velocidad', 10), uno('noProvoca'), nota('Atraviesa casillas ocupadas; si acaba el turno en una, vuelve atrás y recibe 1d8 de fuerza')]),
  'lightning lure': { empuje: { pies: 10, atraer: true }, queda: 'El daño, solo si acaba a 5 pies de ti' },
  'maddening darkness': { tiradas: [], salva: null, conjuro: { tipo: 'dano', objetivos: { tipo: 'punto', base: 1 } }, area: { empieza: { dano: () => '8d8', tipo: 'psíquico', car: 'sab', mitad: true } }, queda: 'Dentro no se ve ni con visión en la oscuridad' },
  "melf's minute meteors": { queda: 'Cada vez puedes lanzar uno o dos meteoros' },
  'motivational speech': { conjuro: { ...aliados('Motivational Speech', 3600, 5, [VENT_SALV_SAB, nota('Si le dan, ventaja en su siguiente ataque. Acaba al quedarse sin los PV temporales')]), efecto: { nombre: 'Motivational Speech', duracion: { tipo: 'tiempo', segundos: 3600 }, modificadores: [VENT_SALV_SAB, nota('Si le dan, ventaja en su siguiente ataque. Acaba al quedarse sin los PV temporales')], pvTemporales: { fijo: 5, escala: { suma: 5 } } } }, queda: null },
  "nathair's mischief": {
    tiradas: [], salva: null, conjuro: { objetivos: { tipo: 'punto', base: 1 } }, queda: 'Antes de cada tirada puedes mover el cubo 10 pies: arrastra su área',
    tabla: { caras: [
      { texto: 'huele a tarta de manzana', regla: travesura('sab', { condiciones: ['Hechizado'] }) },
      { texto: 'flores que escupen agua', regla: travesura('des', { condiciones: ['Cegado'] }) },
      { texto: 'risa tonta', regla: travesura('sab', { condiciones: ['Incapacitado'], nota: 'Gasta todo su movimiento en una dirección al azar' }) },
      { texto: 'gotas de melaza: terreno difícil', regla: { dificil: 'todos' } },
    ] },
  },
  'negative energy flood': {
    2014: { queda: 'Si muere, se alza como zombi. A un muerto viviente no le hace daño: gana la mitad en PV temporales' },
    2024: { queda: 'Un humanoide que muera se alza como zombi a tus órdenes. A un muerto viviente no le hace daño: gana 3d10 PV temporales' },
  },
  'primordial ward': solo('Primordial Ward', 60, ['ácido', 'frío', 'fuego', 'relámpago', 'trueno'].map((t) => defensa('resistencia', t))),
  "simbul's synostodweomer": { conjuro: aliados("Simbul's Synostodweomer", 3600, 1, [nota('Al lanzar un conjuro con espacio puede gastar tantos dados de golpe como el nivel para curarse')]), queda: null },
  'spirit lantern': solo('Spirit Lantern', 600, [nota('Cuando muere un enemigo a 60 pies, la linterna guarda un fragmento de su alma')]),
  'soul cage': solo('Soul Cage', 28800, [nota('Un alma, hasta seis usos: robar vida, una pregunta, ventaja en tu próxima tirada o ver por ella')]),
  "syluné's viper": solo("Syluné's Viper", 3600, [{ objetivo: 'vel:trepar', texto: 'caminar' }, nota('Acaba al quedarse sin los PV temporales')], { conjuro: { tipo: 'mejora', objetivos: { tipo: 'yo', base: 1 }, efecto: { nombre: "Syluné's Viper", duracion: { tipo: 'tiempo', segundos: 3600 }, modificadores: [{ objetivo: 'vel:trepar', texto: 'caminar' }, nota('Acaba al quedarse sin los PV temporales')], pvTemporales: { fijo: 15, escala: { suma: 5 } } } } }),
  "tasha's otherworldly guise": { conjuro: { tipo: 'mejora' }, queda: 'Puedes atacar con armas con tu característica de conjuros, y dos veces con la acción de Atacar' },
  "tenser's transformation": solo("Tenser's Transformation", 600, [], { queda: 'No puedes lanzar conjuros y atacas dos veces con la acción de Atacar. Al acabar, CON CD 15 o un nivel de agotamiento', conjuro: { tipo: 'mejora', objetivos: { tipo: 'yo', base: 1 }, efecto: {
    nombre: "Tenser's Transformation", duracion: { tipo: 'tiempo', segundos: 600 }, pvTemporales: { fijo: 50 },
    modificadores: [{ objetivo: 'ventaja', texto: 'ataques con armas', aplicaA: ['ataque:cac', 'ataque:dist'] }, { objetivo: 'danoExtra', texto: '2d12 fuerza' }, { objetivo: 'compSalv', texto: 'fue' }, { objetivo: 'compSalv', texto: 'con' }],
  } } }),
  'tether essence': { falla: { nota: 'Unidos: el daño y la curación de uno los recibe también el otro' }, conjuro: { objetivos: { tipo: 'enemigo', base: 2 } }, queda: 'Si uno de los dos la supera, no pasa nada. A 30 pies uno de otro, salvan con desventaja' },
  'warding wind': solo('Warding Wind', 600, [nota('Los ataques a distancia con arma contra ti tienen desventaja desde más de 10 pies'), desv('ataques a distancia con arma', 'ataque:dist'), nota('A 10 pies: ensordece y es terreno difícil para los demás')]),
  'watery sphere': { falla: { condiciones: ['Apresado'], repite: FIN }, queda: 'Con tu acción mueves la esfera 30 pies, y a quien lleve dentro' },
  whirlwind: {
    falla: ({ objetivo }) => (cabe(objetivo, 3) ? { luego: { car: 'fue', deja: { condiciones: ['Apresado'], zafar: ['fue', 'des'], nota: 'Dentro del remolino: sube 5 pies al empezar su turno y va con él' } } } : null),
    queda: 'Con tu acción lo mueves 30 pies: arrastra su área. Quien se libra sale lanzado 3d6 × 10 pies, y quien siga dentro cae al acabar',
  },
  'phantasmal force': {
    tiradas: [], conjuro: { alcancePies: { tipo: 'distancia', pies: 60 } }, falla: { nota: 'Toma por real la ilusión', descubre: ['investigacion'] },
    queda: 'Describe la ilusión (10 pies como mucho). Si puede hacer daño, su botón lo tira una vez en cada turno tuyo',
  },
  'prismatic spray': { 2014: { tiradas: [dano('10d6', 'según el rayo')], rayos: RAYOS, queda: null }, 2024: { tiradas: [dano('12d6', 'según el rayo')], rayos: RAYOS, queda: null } },
  // La invisibilidad: el estado de verdad. La mayor aguanta los ataques; las otras acaban al atacar o al lanzar un conjuro
  invisibility: { lleva: { condiciones: ['Invisible'], acabaAl: 'atacar-o-lanzar' }, queda: null },
  'greater invisibility': { conjuro: aliados('Greater Invisibility', 60, 1, [nota('Invisible: atacar no la rompe')]), lleva: { condiciones: ['Invisible'] }, queda: null },
  mislead: {
    conjuro: { tipo: 'mejora', objetivos: { tipo: 'yo', base: 1 }, efecto: { nombre: 'Mislead', duracion: { tipo: 'tiempo', segundos: 3600 }, modificadores: [nota('Un doble ilusorio actúa por ti: con tu acción lo mueves hasta el doble de tu velocidad, y ves y oyes a través de él')] } },
    aparte: { nombre: 'Invisible (Mislead)', deja: { condiciones: ['Invisible'], acabaAl: 'atacar-o-lanzar' } }, queda: null,
  },
  'feign death': { 2014: INERTE(), 2024: INERTE({ objetivo: 'inmuneCondicion', texto: 'envenenado' }) },
  'time stop': { tiradas: [{ tipo: 'otra', formula: '1d4+1', etiqueta: 'turnos seguidos' }], queda: 'Juega esos turnos seguidos: el tuyo no pasa hasta acabarlos. Termina si afectas a otra criatura o a lo que lleva' },
  'expeditious retreat': { corre: true, queda: null },
  // Sin salvación: sale con su acción, y al acabar vuelve a su sitio
  maze: {
    2014: { falla: { fuera: true, nota: 'En un laberinto, fuera de este plano', descubre: ['int'] }, queda: null },
    2024: { falla: { fuera: true, nota: 'En un laberinto, fuera de este plano', descubre: ['investigacion'] }, queda: null },
  },
  'animal friendship': { falla: hechizado({ alDano: 'acaba' }), queda: null },
  'arms of hadar': { falla: { mods: [SIN_REACCION], dura: 'inicio-suyo' }, queda: null },
  'absorb elements': {
    conjuro: { efecto: { nombre: 'Absorb Elements', duracion: { tipo: 'turno', momento: 'inicio' }, modificadores: [defensa('resistencia', '{elegido}')] } }, queda: null,
    golpe: { con: 'cac', aparte: { duracion: { tipo: 'turno', momento: 'fin' }, modificadores: [{ objetivo: 'danoExtra', texto: '1d6 {elegido}', aplicaA: ['dano:cac'], escala: { suma: 1 } }] } },
  },
  'banishing smite': {
    2014: alGolpear('Banishing Smite', '5d10 fuerza', { sigue: 'Si el golpe le ha dejado con 50 PV o menos, usa el botón «Desterrar»' }),
    2024: { salva: null, falla: { mods: [nota('Golpeado por Banishing Smite')], dura: 6 }, queda: 'Si el golpe le ha dejado con 50 PV o menos, usa el botón «Desterrar»' },
  },
  'branding smite': { 2014: alGolpear('Branding Smite', '2d6 radiante', { falla: () => ({ contra: { sinInvisible: true }, nota: 'Brilla: no le vale ser invisible' }), sigue: 'Mantiene brillando a quien golpeó' }, true) },
  'elemental weapon': { conjuro: { efecto: {
    nombre: 'Elemental Weapon', duracion: { tipo: 'tiempo', segundos: 3600 },
    modificadores: [...(['ataque:cac', 'ataque:dist'] as const).map((objetivo) => ({ objetivo, valor: 1, escala: { suma: 1, tramos: [5, 7] } })), { objetivo: 'danoExtra' as const, texto: '1d4 {elegido}', escala: { suma: 1, tramos: [5, 7] } }],
  } }, tiradas: [], queda: null },
  'magic weapon': { 2014: armaMagica([4, 6]), 2024: armaMagica([3, 6]) },
  'flame arrows': solo('Flame Arrows', 3600, [{ objetivo: 'danoExtra', texto: '1d6 fuego', aplicaA: ['dano:dist'] }, nota('Doce proyectiles (dos más por nivel de espacio por encima del 3)')]),
  'divine favor': { tiradas: [], queda: null },
  heroism: { conjuro: { efecto: { nombre: 'Heroism', duracion: { tipo: 'tiempo', segundos: 60 }, modificadores: [{ objetivo: 'inmuneCondicion', texto: 'asustado' }], pvTemporales: { modConjuros: true, cadaTurno: true } } }, queda: null },
  'hail of thorns': solo('Hail of Thorns', 60, [nota('En tu siguiente impacto a distancia, usa su botón: estalla en espinas')]),
  'lightning arrow': solo('Lightning Arrow', 60, [nota('Con tu siguiente ataque a distancia, usa sus botones en lugar del daño del arma')]),
  'zephyr strike': solo('Zephyr Strike', 60, [uno('noProvoca')]),
  bane: { falla: { mods: [menosDado('ataque', '1d4'), menosDado('salv:todas', '1d4')] }, queda: null },
  banishment: {
    falla: DESTIERRO,
    queda: 'Si es de otro plano y mantienes el conjuro el minuto entero, no vuelve: quita su ficha',
  },
  befuddlement: { falla: { dura: 'siempre', mods: [nota('No puede lanzar conjuros ni usar la acción de Magia'), nota('Repite la salvación cada 30 días')] }, queda: null },
  feeblemind: {
    falla: { dura: 'siempre', mods: [nota('INT y CAR 1: ni conjuros, ni objetos mágicos, ni hablar'), nota('Repite la salvación cada 30 días')] }, queda: null,
  },
  'bestow curse': {
    modos: {
      'Contra ti': { contra: { desventajaSuya: true }, nota: 'Desventaja en sus ataques contra quien lo maldijo' },
      'Daño necrótico': { contra: { dano: '1d8' }, nota: '+1d8 necrótico cuando quien lo maldijo le daña' },
    },
    queda: 'Con espacio de nivel 5 o más dura más y no pide concentración',
  },
  'blinding smite': { 2014: alGolpear('Blinding Smite', '3d8 radiante', { con: 'cac', car: 'con', falla: () => ({ condiciones: ['Cegado'], repite: FIN }), sigue: 'Mantiene cegado a quien golpeó' }), 2024: castigo('con', { condiciones: ['Cegado'], dura: 60, repite: FIN }) },
  'blindness/deafness': {
    modos: { Cegado: { condiciones: ['Cegado'], repite: FIN }, Ensordecido: { condiciones: ['Ensordecido'], repite: FIN } }, queda: null,
  },
  'cacophonic shield': { falla: { condiciones: ['Ensordecido'], dura: 'inicio-tuyo' }, queda: null },
  'cause fear': { falla: { condiciones: ['Asustado'], repite: FIN }, queda: null },
  'charm monster': HECHIZO_SOCIAL,
  'charm person': HECHIZO_SOCIAL,
  'chill touch': {
    2014: {
      impacta: [{ mods: [SIN_CURA], dura: 'inicio-tuyo' }, { tipo: /undead|muerto/i, contra: { desventajaSuya: true }, dura: 'fin-tuyo', nota: 'Desventaja en sus ataques contra quien se lo lanzó' }], queda: null,
    },
    2024: { impacta: [{ mods: [SIN_CURA], dura: 'fin-tuyo' }], queda: null },
  },
  'color spray': { 2014: { pozo: { deja: { condiciones: ['Cegado'], dura: 'fin-tuyo' } }, queda: null }, 2024: { falla: { condiciones: ['Cegado'], dura: 'fin-tuyo' }, queda: null } },
  command: { 2014: { modos: { ...ORDENES, Otra: orden('cumple la orden como diga el Máster') }, queda: null }, 2024: { modos: ORDENES, queda: null } },
  imprisonment: {
    modos: {
      Entierro: { fuera: true, nota: 'Encerrado bajo tierra en una esfera de fuerza' }, Cadenas: { condiciones: ['Apresado'], mods: [PARADO], nota: 'Encadenado al suelo: nada lo mueve' }, 'Prisión oculta': { fuera: true, nota: 'Encerrado en un semiplano' },
      Gema: { fuera: true, nota: 'Mide 1 pulgada y está dentro de una gema indestructible' }, Sueño: { condiciones: ['Inconsciente'], nota: 'Nada lo despierta' },
    },
    queda: 'Di qué lo liberará: el Máster tiene que aceptarlo. También lo acaba Dispel Magic con un espacio de nivel 9',
  },
  symbol: { tiradas: [], salva: null, conjuro: { tipo: 'utilidad', objetivos: { tipo: 'yo', base: 1 }, duracion: { tipo: 'indefinida' } }, queda: 'Di qué lo activa. Cuando pase, usa su botón; al acabar, quita el efecto' },
  'antipathy/sympathy': { tiradas: [], salva: null, conjuro: { tipo: 'utilidad', objetivos: { tipo: 'yo', base: 1 } }, queda: 'Di a qué o a quién va y a qué tipo de criatura afecta; cuando una se acerque, usa su botón' },
  'compelled duel': { falla: { contra: { desventajaOtros: true }, nota: 'Desventaja al atacar a otros; no se aleja más de 30 pies de quien le retó' }, queda: 'Acaba si atacas a otro o si un aliado tuyo le daña' },
  compulsion: {
    2014: { falla: { repite: FIN, nota: 'En su turno se mueve en la dirección que digas' }, queda: 'Con tu acción adicional eliges hacia dónde se mueven' },
    2024: { falla: hechizado({ repite: FIN, nota: 'En su turno se mueve en la dirección que digas' }), queda: 'Con tu acción adicional eliges hacia dónde se mueven' },
  },
  confusion: {
    2014: { falla: { mods: [SIN_REACCION], repite: FIN, nota: 'Al empezar su turno tira 1d10: 1 anda al azar; 2-6 no hace nada; 7-8 golpea a uno al azar; 9-10 actúa normal' }, queda: null },
    2024: { falla: { mods: [SIN_REACCION, SIN_ADICIONAL], repite: FIN, nota: 'Al empezar su turno tira 1d10: 1 anda al azar; 2-6 no hace nada; 7-8 golpea a uno al azar; 9-10 actúa normal' }, queda: null },
  },
  contagion: {
    2014: {
      impacta: [{ condiciones: ['Envenenado'], repite: { car: 'con', cuando: 'fin', hacen: { exitos: 3, fallos: 3 } }, nota: 'Con 3 salvaciones falladas, coge la enfermedad elegida' }],
      queda: 'Elige la enfermedad: empieza al fallar la tercera salvación',
    },
    2024: { falla: { condiciones: ['Envenenado'], dura: 7 * 86400, repite: { cuando: 'fin', hacen: { exitos: 3, fallos: 3 } } }, queda: 'Desventaja en las salvaciones de la característica que elijas' },
  },
  'crown of madness': { falla: hechizado({ repite: FIN, nota: 'En su turno ataca antes de moverse a quien digas' }), queda: 'Cada turno gastas tu acción para mantener el control' },
  'dark star': SOLO_DIFICIL,
  'destructive wave': DERRIBA,
  dirge: { falla: { condiciones: ['Derribado'], suelta: true }, queda: 'Dentro del área no se recuperan PV' },
  'disruptive tune': { falla: { rompe: true, nota: 'Desventaja en CON para mantener la concentración' }, queda: null },
  'dissonant whispers': { falla: { mods: [SIN_REACCION], dura: 'inicio-suyo', nota: 'Gasta su reacción en alejarse todo lo que pueda' }, queda: 'Mueve al que falla lo más lejos que pueda de ti' },
  'divine word': {
    falla: ({ objetivo: o }) => (o.pvActual <= 20 ? { muere: true }
      : o.pvActual <= 30 ? { condiciones: ['Cegado', 'Ensordecido', 'Aturdido'], dura: 3600 }
        : o.pvActual <= 40 ? { condiciones: ['Cegado', 'Ensordecido'], dura: 600 } : o.pvActual <= 50 ? { condiciones: ['Ensordecido'], dura: 60 } : null),
    queda: 'Celestiales, elementales, feéricos e infernales que fallen vuelven a su plano',
  },
  'dominate beast': DOMINA, 'dominate person': DOMINA, 'dominate monster': DOMINA,
  doomtide: { falla: { mods: [menosDado('salv:todas', '1d6')], dura: 'fin-suyo' }, queda: null },
  'dust devil': { empuje: { pies: 10 }, queda: 'Con tu acción adicional lo mueves hasta 30 pies' },
  'aura of vitality': { queda: null, conjuro: { efecto: undefined } },
  "bigby's hand": {
    2014: { tiradas: [ATAQUE, dano('4d8', 'fuerza')], queda: 'La mano también te cubre: media cobertura contra quien elijas' },
    2024: { tiradas: [ATAQUE, dano('5d8', 'fuerza')], queda: 'La mano también te cubre: media cobertura contra quien elijas' },
  },
  'blade of disaster': {
    2014: { tiradas: [ATAQUE, dano('4d12', 'fuerza')], conjuro: { ataques: { base: 2 } }, queda: 'Es crítico con 18, 19 o 20, y entonces hace 12d12' },
    2024: { conjuro: { ataques: { base: 2 } } },
  },
  'call lightning': { tiradas: [dano('3d10', 'relámpago')], conjuro: { alcancePies: { tipo: 'distancia', pies: 120, area: { forma: 'esfera', pies: 5 } } }, queda: 'Si ya había tormenta, 1d10 más' },
  'conjure fey': { 2024: { tiradas: [ATAQUE, dano('3d12', 'psíquico', { modConjuros: true })], impacta: [{ condiciones: ['Asustado'], dura: 'inicio-tuyo' }], queda: null } },
  // «Choose one creature, object, or magical effect within range»: sin nadie marcado, un área o un objeto, a mano
  'dispel magic': { disipa: 'conjuros', conjuro: { objetivos: { tipo: 'enemigo', base: 1 } }, queda: null },
  'remove curse': { disipa: 'maldiciones', queda: 'Un objeto maldito sigue maldito, pero deja de estar vinculado' },
  'conjure constructs': { 2024: { conjuro: { objetivos: { tipo: 'enemigo', base: 1 } }, queda: null } },
  'crown of stars': solo('Crown of Stars', 3600, [nota('Siete estrellas: con tu acción adicional lanzas una (4d12 radiante)')]),
  'delayed blast fireball': { tiradas: [dano('12d6', 'fuego')], queda: 'Suma 1d6 por cada turno tuyo que hayas esperado antes de que estalle' },
  "dragon's breath": solo("Dragon's Breath", 60, [], { conjuro: { tipo: 'mejora', objetivos: { tipo: 'aliado', base: 1 }, alcancePies: { tipo: 'toque' }, efecto: { nombre: "Dragon's Breath", duracion: { tipo: 'tiempo', segundos: 60 }, modificadores: [nota('Con su acción exhala un cono de 15 pies ({elegido})')] } } }),
  'divine smite': { 2024: { tiradas: [dano('2d8', 'radiante')], queda: 'A un infernal o a un muerto viviente, 1d8 más' } },
  'draconic transformation': solo('Draconic Transformation', 60, [{ objetivo: 'vel:volar', valor: 60, fijar: true }, { objetivo: 'sentido:ciega', valor: 30, fijar: true }], { queda: 'Al lanzarlo también puedes exhalar: usa su botón' }),
  enervation: {
    2014: { tiradas: [dano('4d8', 'necrótico')], salva: { car: 'des', exito: MITAD_DANO }, falla: { nota: 'Drenado: recibe daño cada vez que se repite' }, queda: null },
    2024: { tiradas: [dano('6d8', 'necrótico')], salva: { car: 'des', exito: MITAD_DANO }, falla: { nota: 'Drenado: recibe daño cada vez que se repite' }, conjuro: { porNivel: '1d8' }, queda: null },
  },
  // «whenever a creature within 5 feet of you hits you with a melee attack… 2d8 fire damage from a warm shield, or 2d8 cold damage from a cold shield»: el cálido resiste el frío
  'fire shield': { tiradas: [], devuelve: ({ elegido }) => ({ dados: '2d8', tipo: elegido === 'fuego' ? 'frío' : 'fuego', cac: true, pies: 5 }) },
  // «If a creature hits you with a melee attack while you have these hit points, the creature takes 5 cold damage… increase by 5 for each slot level above 1st»
  'armor of agathys': { devuelve: ({ nivel }) => ({ dados: String(5 * Math.max(1, nivel)), tipo: 'frío', cac: true, conPvTemp: true }) },
  'shadow of moil': solo('Shadow of Moil', 60, [defensa('resistencia', 'radiante'), nota('Los demás no te ven bien: muy oscurecido'), nota('Quien te golpee a 10 pies o menos recibe 2d8 necrótico')], { devuelve: () => ({ dados: '2d8', tipo: 'necrótico', pies: 10 }) }),
  'flame blade': {
    2014: solo('Flame Blade', 600, [nota('Hoja de fuego: ataque cuerpo a cuerpo de conjuro con tu acción')]),
    2024: solo('Flame Blade', 600, [nota('Hoja de fuego: ataque cuerpo a cuerpo de conjuro con tu acción')], { conjuro: { tipo: 'mejora', porNivelCada: 1, objetivos: { tipo: 'yo', base: 1 }, efecto: { nombre: 'Flame Blade', duracion: { tipo: 'tiempo', segundos: 600 }, modificadores: [nota('Hoja de fuego: ataque cuerpo a cuerpo de conjuro con tu acción')] } } }),
  },
  // La esfera mide 5 pies: a 5 pies de ella son 7,5 desde su centro
  'flaming sphere': { tiradas: [], conjuro: { alcancePies: { tipo: 'distancia', pies: 60, area: { forma: 'esfera', pies: 7.5 } } }, area: { acaba: { dano: (nv) => `${nv}d6`, tipo: 'fuego', car: 'des', mitad: true } }, queda: null },
  'holy star of mystra': { queda: 'Mientras dure, cobertura de tres cuartos y puede devolver un conjuro de nivel 7 o menos' },
  'holy weapon': solo('Holy Weapon', 3600, [{ objetivo: 'danoExtra', texto: '2d8 radiante' }], { conjuro: { tipo: 'mejora', objetivos: { tipo: 'aliado', base: 1 }, efecto: { nombre: 'Holy Weapon', duracion: { tipo: 'tiempo', segundos: 3600 }, modificadores: [{ objetivo: 'danoExtra', texto: '2d8 radiante' }] } } }),
  'investiture of flame': solo('Investiture of Flame', 600, [defensa('inmunidad', 'fuego'), defensa('resistencia', 'frío'), nota('Quien se acerca a 5 pies o acaba ahí su turno recibe 1d10 de fuego')], { queda: 'El 1d10 de fuego a quien se acerque, a mano' }),
  'investiture of ice': solo('Investiture of Ice', 600, [defensa('inmunidad', 'frío'), defensa('resistencia', 'fuego'), nota('El suelo a 10 pies es difícil para los demás')]),
  // El compendio lo trae en metros (18): son pies, y en 2024 más
  darkvision: { 2014: veEnLaOscuridad(60), 2024: veEnLaOscuridad(150) },
  glibness: { conjuro: { efecto: { nombre: 'Glibness', duracion: { tipo: 'tiempo', segundos: 3600 }, modificadores: [
    { objetivo: 'minimoD20', valor: 15, aplicaA: ['prueba:car'], texto: 'Tus pruebas de Carisma sacan al menos 15 en el d20' }, nota('La magia no descubre tus mentiras'),
  ] } } },
  // En 2014 es para una criatura, con el espacio que sea; en 2024 ya no triplica el salto
  jump: { 2014: { conjuro: { objetivos: { tipo: 'aliado', base: 1 } } }, 2024: { conjuro: { efecto: { nombre: 'Jump', duracion: { tipo: 'tiempo', segundos: 60 }, modificadores: [nota('Una vez en cada turno suyo, salta hasta 30 pies gastando 10 de movimiento')] } } } },
  "songal's elemental suffusion": { conjuro: { efecto: { nombre: "Songal's Elemental Suffusion", duracion: { tipo: 'tiempo', segundos: 60 }, modificadores: [
    { objetivo: 'resistencia', texto: '{elegido}' }, { objetivo: 'vel:volar', valor: 30, fijar: true }, nota('Puede flotar'),
  ] } } },
  'investiture of wind': solo('Investiture of Wind', 600, [{ objetivo: 'vel:volar', valor: 60, fijar: true }, nota('Los ataques a distancia con arma contra ti tienen desventaja')]),
  "jim's magic missile": { tiradas: [ATAQUE, dano('2d4', 'fuerza')], queda: 'Con un crítico, 5d4 en lugar de doblar los dados' },
  'produce flame': { 2024: solo('Produce Flame', 600, [nota('Llama en la mano: con tu acción la lanzas a 60 pies')]) },
  'spiritual weapon': { conjuro: { duracion: { tipo: 'tiempo', segundos: 60 } } },
  'vampiric touch': { conjuro: { alcancePies: { tipo: 'toque' } }, queda: null },
  'vitriolic sphere': { tiradas: [dano('10d4', 'ácido')], salva: { car: 'des', exito: MITAD_DANO }, falla: { dura: 'fin-suyo', porTurno: { momento: 'fin', formula: '5d4', tipoDano: 'acido' } }, queda: null },
  'wall of ice': { tiradas: [dano('10d6', 'frío')], ...muro(120, 100), area: {}, queda: 'Cruzar lo que quede del muro: 5d6 de frío' },
  'wall of light': { tiradas: [dano('4d8', 'radiante')], salva: { car: 'con', exito: MITAD_DANO }, falla: { condiciones: ['Cegado'], dura: 60, repite: FIN }, ...muro(120, 60), area: { acaba: { dano: (nv) => `${nv - 1}d8`, tipo: 'radiante' } }, queda: null },
  'wall of thorns': { tiradas: [dano('7d8', 'perforante')], ...muro(120, 60), area: { acaba: { dano: (nv) => `${nv + 1}d8`, tipo: 'cortante', car: 'des', mitad: true } }, queda: 'Cada pie que se avanza por el muro cuesta 4' },
  'wall of fire': { ...muro(120, 60), area: { acaba: { dano: (nv) => `${nv + 1}d8`, tipo: 'fuego' } }, queda: 'También a quien acabe su turno a 10 pies del lado que elijas' },
  'wall of stone': { ...muro(120, 100), area: {} }, 'wall of force': muro(120, 100), 'wall of water': { ...muro(60, 30), dificil: 'todos' },
  'wall of sand': muro(90, 30, 10), 'wind wall': { ...muro(120, 50), area: {} }, 'blade barrier': { ...muro(90, 100), dificil: 'todos', queda: null }, 'prismatic wall': muro(60, 90),
  tsunami: { tiradas: [dano('6d10', 'contundente')] },
  'wrath of nature': { tiradas: [dano('4d6', 'cortante')], salva: { car: 'des', exito: 'no le afecta' }, dificil: 'enemigos', queda: 'Las raíces: al final de cada turno tuyo, una criatura salva FUE o queda apresada' },
  'earth tremor': { ...DERRIBA, dificil: 'todos', dificilDura: 'siempre' },
  earthbind: { falla: { mods: [n('vel:volar', -999)], nota: 'Si volaba, baja 60 pies por ronda' }, queda: null },
  earthquake: {
    2014: { dificil: 'todos', falla: { rompe: true, condiciones: ['Derribado'], suelta: true }, queda: 'La concentración se salva con CON y no caer, con DES: aquí se tira una vez. Grietas y derrumbes, a mano' },
    2024: { dificil: 'todos', salva: { car: 'des' }, falla: { rompe: true, condiciones: ['Derribado'], suelta: true }, queda: 'Grietas y derrumbes, a mano' },
  },
  'enemies abound': { falla: { repite: { cuando: 'dano' }, alDano: 'salva', nota: 'No distingue amigos de enemigos: elige sus objetivos al azar' }, queda: null },
  'ensnaring strike': {
    2014: alGolpear('Ensnaring Strike', null, {
      car: 'fue', sigue: 'Mantiene las zarzas sobre quien golpeó',
      falla: ({ nivel }) => ({ condiciones: ['Apresado'], porTurno: { momento: 'inicio', formula: `${Math.max(1, nivel)}d6`, tipoDano: 'perforante' }, zafar: ['fue'] }),
    }, false, { queda: 'Una criatura Grande o mayor tira la salvación con ventaja' }),
    2024: castigo('fue', preso('atletismo'), { queda: null }) },
  entangle: { 2014: { falla: preso('fue'), dificil: 'todos', queda: null }, 2024: { falla: preso('atletismo'), dificil: 'todos', queda: null } },
  enthrall: {
    2014: { falla: { mods: [desv('Percepción para ver a otros', 'hab:percepcion')] }, ventajaEnCombate: true, queda: null },
    2024: { falla: { mods: [n('hab:percepcion', -10)] }, queda: null },
  },
  'entrancing mirrors': { falla: { condiciones: ['Aturdido'], mods: [MITAD], repite: FIN }, queda: null },
  'erupting earth': { dificil: 'todos', dificilDura: 'siempre', queda: null },
  "evard's black tentacles": { 2014: { falla: preso('fue', 'des'), dificil: 'todos', queda: null }, 2024: { falla: preso('atletismo'), dificil: 'todos', queda: null } },
  eyebite: {
    2014: {
      modos: { Dormido: { condiciones: ['Inconsciente'], alDano: 'acaba' }, Aterrado: cond('Asustado'), Enfermo: { mods: [DESV_ATAQUE, DESV_PRUEBAS], repite: FIN } },
    },
    2024: { modos: { Dormido: { condiciones: ['Inconsciente'], alDano: 'acaba' }, Aterrado: cond('Asustado'), Enfermo: cond('Envenenado') } },
  },
  'faerie fire': { falla: { contra: { ventaja: true, deTodos: true, sinInvisible: true }, nota: 'Los ataques contra él tienen ventaja y no le vale ser invisible' }, queda: null },
  'fast friends': { falla: hechizado(), queda: 'Si le haces daño o le pides algo suicida, acaba' },
  fear: { falla: { condiciones: ['Asustado'], nota: 'Suelta lo que lleva y en su turno corre lejos de quien lo lanzó' }, queda: 'Si acaba su turno sin verte, repite la salvación' },
  'festering blast': {
    tiradas: [dano('4d10', 'necrótico')],
    falla: { condiciones: ['Envenenado'], dura: 60, repite: FIN, porTurno: { momento: 'inicio', formula: '2d10', tipoDano: 'veneno' } }, queda: null,
  },
  'flesh to stone': {
    2014: { falla: { condiciones: ['Apresado'], repite: { cuando: 'fin', hacen: { exitos: 3, fallos: 3, alFallar: ['Petrificado'] } } }, queda: 'Si mantienes la concentración hasta el final, queda petrificado para siempre' },
    2024: {
      falla: { condiciones: ['Apresado'], repite: { cuando: 'fin', hacen: { exitos: 3, fallos: 3, alFallar: ['Petrificado'] } } }, supera: { mods: [PARADO], dura: 'inicio-tuyo' },
      queda: 'Si mantienes la concentración hasta el final, queda petrificado para siempre',
    },
  },
  'fractured awareness': { falla: { mods: [DESV_ATAQUE, DESV_PRUEBAS, DESV_SALV], repite: FIN }, queda: null },
  friends: { 2024: { falla: hechizado({ alDano: 'acaba' }), queda: 'Acaba si atacas o haces daño a alguien; al acabar sabe que le has hechizado' } },
  frostbite: { falla: { mods: [DESV_ATAQUE], acabaAl: 'atacar', dura: 'fin-suyo' }, queda: null },
  geas: { falla: hechizado({ nota: '5d10 psíquico, una vez al día, si hace lo contrario de lo que le has ordenado' }), queda: null },
  'grasping vine': { 2014: { empuje: { pies: 20, atraer: true }, queda: null }, 2024: { impacta: [{ ...cond('Agarrado'), escape: true }] } },
  'grave ground': { dificil: 'enemigos', falla: restaDano('1d6', { dura: 'fin-suyo' }), queda: null },
  'guiding bolt': { impacta: [{ contra: { ventaja: true, deTodos: true, unaVez: true }, dura: 'fin-tuyo', nota: 'El siguiente ataque contra él tiene ventaja' }], queda: null },
  gust: { empuje: { pies: 5 }, queda: null },
  'gust of wind': { empuje: { pies: 15 }, queda: 'Acercarse a ti dentro de la línea cuesta el doble' },
  'heat metal': { falla: { mods: [DESV_ATAQUE, DESV_PRUEBAS], dura: 'inicio-tuyo', nota: 'Si no puede soltarlo, desventaja; si puede, lo suelta' }, queda: null },
  // [5e] «advantage on the saving throw if it's triggered by damage» (2014 y 2024). 2014: «fall prone … unable to stand up for
  // the duration»: al acabar sigue en el suelo; 2024: «can't end the Prone condition on itself» mientras dura, y se va con él
  "tasha's hideous laughter": {
    2014: { falla: { condiciones: ['Derribado', 'Incapacitado'], sueltas: ['Derribado'], repite: { cuando: 'fin', ventajaAlDano: true }, alDano: 'salva', nota: 'No puede levantarse mientras dure; al acabar sigue derribado' }, queda: null },
    2024: { falla: { condiciones: ['Derribado', 'Incapacitado'], repite: { cuando: 'fin', ventajaAlDano: true }, alDano: 'salva' }, queda: null },
  },
  'hold monster': { falla: { condiciones: ['Paralizado'], repite: FIN }, queda: null },
  'hold person': { falla: { condiciones: ['Paralizado'], repite: FIN }, queda: null },
  'hunger of hadar': { 2014: HADAR(() => 2), 2024: HADAR((nv) => nv - 1) },
  'hypnotic pattern': { falla: { condiciones: ['Hechizado', 'Incapacitado'], mods: [PARADO], alDano: 'acaba' }, queda: 'Otro puede gastar su acción en espabilarle' },
  'ice storm': { dificil: 'todos', dificilDura: 'fin-tuyo', queda: null },
  immolation: { tiradas: [dano('8d6', 'fuego')], falla: { repite: { cuando: 'fin', dano: { formula: '4d6', tipo: 'fuego' } }, nota: 'Arde: da luz brillante a 30 pies' }, queda: null },
  'incite greed': { falla: hechizado({ repite: FIN, alDano: 'acaba', nota: 'En su turno solo se acerca a la gema' }), queda: null },
  'inflict doubt': { falla: { mods: [DESV_ATAQUE, DESV_PRUEBAS, DESV_SALV], repite: FIN }, queda: null },
  'insect plague': SOLO_DIFICIL,
  'investiture of stone': solo('Investiture of Stone', 600, [defensa('resistencia', 'contundente, perforante y cortante no mágicos'), nota('Cruza tierra y piedra sin gastar de más')]),
  "jim's glowing coin": { falla: { mods: [desv('Percepción', 'hab:percepcion'), desv('Iniciativa', 'iniciativa')] }, queda: null },
  "laeral's silver lance": DERRIBA,
  levitate: { falla: { nota: 'Flota hasta a 20 pies: solo se mueve agarrándose a algo' }, queda: 'Sube o baja su ficha con el botón de altura' },
  'lightning ring': { falla: { condiciones: ['Ensordecido'], dura: 60 }, queda: null },
  maelstrom: { dificil: 'todos', queda: 'Arrastra 10 pies hacia el centro a quien falle' },
  'magnify gravity': { falla: { mods: [MITAD], dura: 'fin-suyo' }, queda: null },
  suggestion: { 2024: { falla: hechizado({ alDano: 'acaba', nota: 'Hace lo que le has sugerido' }), queda: null } },
  'mass suggestion': { 2014: { falla: { nota: 'Hace lo que le has sugerido' }, queda: null }, 2024: { falla: hechizado({ alDano: 'acaba', nota: 'Hace lo que le has sugerido' }), queda: null } },
  "maximilian's earthen grasp": { salva: { car: 'fue', exito: 'no le afecta' }, falla: preso('fue'), queda: null },
  "melf's acid arrow": {
    tiradas: [ATAQUE, dano('4d4', 'ácido')],
    impacta: [({ nivel }) => ({ dura: 'fin-suyo', porTurno: { momento: 'fin', formula: `${Math.max(2, nivel)}d4`, tipoDano: 'acido' } })], falloMitad: true, queda: null,
  },
  'mental prison': { tiradas: [dano('5d10', 'psíquico')], salva: { car: 'int', exito: 'recibe el daño igual' }, falla: { condiciones: ['Apresado'], nota: 'Si sale de la ilusión o ataca a través de ella, 10d10 psíquico y acaba' }, queda: null },
  'mind spike': { falla: { contra: { sinInvisible: true }, nota: 'Quien lo lanzó siempre sabe dónde está' }, queda: null },
  'modify memory': { falla: { condiciones: ['Hechizado', 'Incapacitado'], alDano: 'acaba' }, ventajaEnCombate: true, queda: 'Cuenta el recuerdo nuevo antes de que acabe' },
  "otto's irresistible dance": {
    2014: {
      salva: null,
      falla: { mods: [DESV_ATAQUE, desv('salvaciones de Destreza', 'salv:des'), PARADO], contra: { ventaja: true, deTodos: true }, repite: { car: 'sab', cuando: 'fin' }, nota: 'Baila: con su acción repite la salvación de SAB' },
      queda: 'Repetir la salvación le cuesta su acción',
    },
    2024: {
      falla: { condiciones: ['Hechizado'], mods: [DESV_ATAQUE, desv('salvaciones de Destreza', 'salv:des'), PARADO], contra: { ventaja: true, deTodos: true }, repite: FIN },
      supera: { mods: [PARADO], dura: 'fin-suyo', nota: 'Baila hasta el final de su próximo turno' }, queda: 'Repetir la salvación le cuesta su acción',
    },
  },
  'phantasmal killer': {
    2014: { falla: ({ nivel }) => ({ condiciones: ['Asustado'], repite: { cuando: 'fin', dano: { formula: `${Math.max(4, nivel)}d10`, tipo: 'psiquico' } } }), queda: null },
    2024: { falla: ({ nivel }) => ({ mods: [DESV_ATAQUE, DESV_PRUEBAS], repite: { cuando: 'fin', dano: { formula: `${Math.max(4, nivel)}d10`, tipo: 'psiquico' } } }), queda: null },
  },
  'power word kill': {
    2014: { salva: null, falla: ({ objetivo: o }) => (o.pvActual <= 100 ? { muere: true } : { nota: 'No le afecta: tiene más de 100 PV' }), queda: null },
    2024: { salva: null, falla: ({ objetivo: o }) => (o.pvActual <= 100 ? { muere: true } : null), queda: null },
  },
  'wail of the banshee': {
    2024: {
      falla: ({ objetivo: o }) => (o.pvActual <= 50 ? { muere: true } : { condiciones: ['Ensordecido'], dura: 3600 }), supera: ({ objetivo: o }) => (o.pvActual <= 50 ? { muere: true } : null), queda: null,
    },
  },
  'toll the dead': { heridos: ['d8', 'd12'], queda: null },
  'life transference': { tiradas: [{ tipo: 'curacion', formula: '4d8' }], sacrificio: true, conjuro: { tipo: 'curacion', objetivos: { tipo: 'aliado', base: 1, excluyeLanzador: true } }, queda: null },
  harm: { queda: null },
  'misty step': { queda: null }, 'dimension door': { queda: 'Puedes llevar a un acompañante: que mueva su ficha' }, 'far step': { queda: null }, 'thunder step': { queda: 'Puedes llevar a un acompañante: que mueva su ficha' },
  'vortex warp': { queda: null }, scatter: { queda: null },
  'power word pain': {
    2014: {
      salva: null,
      falla: ({ objetivo: o }) => (o.pvActual > 100 ? null : { dura: 'siempre', mods: [n('velocidadMax', 10), DESV_ATAQUE, DESV_PRUEBAS, desv('salvaciones que no sean de CON', 'salv:fue', 'salv:des', 'salv:int', 'salv:sab', 'salv:car')], repite: { car: 'con', cuando: 'fin' }, nota: 'Para lanzar un conjuro, antes salva CON' }),
      queda: null,
    },
    2024: {
      salva: null,
      falla: ({ objetivo: o }) => (o.pvActual > 100 ? null : { condiciones: ['Hechizado'], dura: 60, mods: [n('velocidadMax', 10), DESV_ATAQUE, DESV_PRUEBAS, desv('salvaciones que no sean de CON', 'salv:fue', 'salv:des', 'salv:int', 'salv:sab', 'salv:car')], repite: { car: 'con', cuando: 'fin' }, nota: 'Para lanzar un conjuro, antes salva CON' }),
      queda: null,
    },
  },
  'power word stun': {
    2014: { falla: ({ objetivo: o }) => (o.pvActual > 150 ? null : { condiciones: ['Aturdido'], dura: 'siempre', repite: { car: 'con', cuando: 'fin' } }), queda: null },
    2024: { falla: ({ objetivo: o }) => (o.pvActual > 150 ? { mods: [PARADO], dura: 'inicio-tuyo' } : { condiciones: ['Aturdido'], dura: 'siempre', repite: { car: 'con', cuando: 'fin' } }), queda: null },
  },
  'psychic scream': { falla: { condiciones: ['Aturdido'], dura: 'siempre', repite: FIN }, queda: null },
  'pulse wave': { empuje: { pies: 15 }, queda: 'También puedes atraerlos 15 pies en vez de empujarlos' },
  pyrotechnics: { falla: { condiciones: ['Cegado'], dura: 'fin-tuyo' }, queda: 'Si haces humo en vez de fuegos artificiales, no ciega: tapa 20 pies' },
  "raulothim's psychic lance": { falla: { condiciones: ['Incapacitado'], dura: 'inicio-tuyo' }, queda: null },
  'ravenous void': { falla: preso('fue'), dificil: 'todos', queda: 'Arrastra al centro a quien falle' },
  'ray of enfeeblement': {
    2014: { acabaSiFalla: true, impacta: [{ repite: { car: 'con', cuando: 'fin' }, nota: 'Hace la mitad de daño con armas que usen Fuerza' }], queda: 'Aplica la mitad de su daño con armas de Fuerza' },
    2024: {
      falla: restaDano('1d8', { mods: [desv('pruebas de Fuerza', 'prueba:fue', 'hab:atletismo'), desv('salvaciones de Fuerza', 'salv:fue'), desv('ataques con Fuerza', 'ataque:cac:fue')], repite: FIN }),
      supera: { mods: [DESV_ATAQUE], acabaAl: 'atacar', dura: 'inicio-tuyo' }, queda: null,
    },
  },
  'ray of frost': { impacta: [{ mods: [n('velocidad', -10)], dura: 'inicio-tuyo' }], queda: null },
  'ray of sickness': {
    2014: { impactaSalva: { car: 'con', deja: { condiciones: ['Envenenado'], dura: 'fin-tuyo' } }, salva: null, queda: null },
    2024: { impacta: [{ condiciones: ['Envenenado'], dura: 'fin-tuyo' }], queda: null },
  },
  'reality break': { falla: { mods: [SIN_REACCION], repite: FIN, nota: 'Al empezar su turno tira 1d10 en la tabla del conjuro' }, queda: 'Al empezar su turno tira 1d10 en la tabla del texto' },
  "rime's binding ice": { falla: { mods: [PARADO], dura: 60, nota: 'Se suelta si él u otro gasta una acción en romper el hielo' }, queda: null },
  'sapping sting': DERRIBA,
  'searing smite': {
    2014: alGolpear('Searing Smite', '1d6 fuego', {
      con: 'cac', sigue: 'Mantiene ardiendo a quien golpeó',
      falla: () => ({ mods: [nota('Arde: él o alguien a 5 pies puede gastar su acción en apagarlo')], repite: { car: 'con', cuando: 'inicio', dano: { formula: '1d6', tipo: 'fuego' } } }),
    }, true),
    2024: {
      salva: null,
      falla: ({ nivel }) => ({ dura: 60, porTurno: { momento: 'inicio', formula: `${Math.max(1, nivel)}d6`, tipoDano: 'fuego' }, repite: { car: 'con', cuando: 'inicio' } }), queda: null,
    },
  },
  'shining smite': { 2024: { falla: { contra: { ventaja: true, deTodos: true, sinInvisible: true }, nota: 'Brilla: los ataques contra él tienen ventaja y no le vale ser invisible' }, queda: null } },
  'shocking grasp': {
    2014: { impacta: [{ mods: [SIN_REACCION], dura: 'inicio-suyo' }], queda: null },
    2024: { impacta: [{ mods: [uno('sinOportunidad')], dura: 'inicio-suyo' }], queda: null },
  },
  'sickening radiance': { falla: { agotamiento: 1, contra: { sinInvisible: true }, nota: 'Brilla: no le vale ser invisible' }, queda: 'Al acabar el conjuro se va el agotamiento que dio' },
  sleep: {
    2014: { pozo: { deja: { condiciones: ['Inconsciente'], alDano: 'acaba' }, inmune: /muerto viviente|undead/i, sinHechizar: true }, queda: 'Otro puede gastar su acción en despertarle' },
    2024: { falla: { condiciones: ['Incapacitado'], alDano: 'acaba', repite: { cuando: 'fin', hacen: { exitos: 1, fallos: 1, alFallar: ['Inconsciente'] } } }, queda: 'Los que no duermen (elfos) la superan solos' },
  },
  'sleet storm': { dificil: 'todos', falla: { condiciones: ['Derribado'], suelta: true, rompe: true }, queda: null },
  slow: {
    falla: { mods: [MITAD, n('ca', -2), n('salv:des', -2), SIN_REACCION, UNA_COSA, nota('Como mucho un ataque por turno')], repite: FIN },
    queda: null,
  },
  snare: { soloAlEntrar: true, falla: { ...preso('arcanos'), repite: FIN, nota: 'Cuelga boca abajo a 3 pies del suelo' }, queda: null },
  shillelagh: { queda: null },
  // Lo que decían que quedaba a mano ya lo hace la app: sus avisos de área, su botón o su empujón
  moonbeam: { queda: 'Con tu acción la mueves hasta 60 pies: arrastra su área' },
  'cloud of daggers': { 2014: { queda: null }, 2024: { queda: 'Con una acción de Magia la llevas hasta 30 pies: arrastra su área' } },
  cloudkill: { queda: 'Al empezar tu turno se aleja 10 pies de ti: arrastra su área' },
  'power word fortify': { conjuro: { tipo: 'mejora', efecto: { nombre: 'Power Word Fortify', duracion: { tipo: 'indefinida' }, modificadores: [], pvTemporales: { fijo: 120, reparte: true } } }, queda: 'Van a partes iguales: si los queréis de otra forma, cambiadlos en su vida' },
  'ice knife': { tiradas: [ATAQUE, dano('1d10', 'perforante', { sinEscala: true })], explota: { pies: 5, car: 'des', exito: 'no le afecta', tiradas: [dano('2d6', 'frío')] }, queda: null },
  'incendiary cloud': { queda: 'Dentro no se ve. Al empezar tu turno se aleja 10 pies de ti: arrastra su área' },
  thunderwave: { queda: null }, 'thorn whip': { queda: null }, 'witch bolt': { 2014: { acabaSiFalla: true, queda: null }, 2024: { queda: null } }, 'warding bond': { queda: null },
  goodberry: solo('Goodberry', 86400, [nota('Diez bayas: cada una cura 1 PV y alimenta un día entero')]),
  // Ocupa 2 × 2 casillas: 10 pies desde su borde son 15 desde su centro
  'guardian of faith': {
    2014: { ...GUARDIAN, soloAlEntrar: true },
    2024: GUARDIAN,
  },
  grease: { ...DERRIBA, dificil: 'todos' },
  'spike growth': { dificil: 'todos', soloAlEntrar: true, porPies: true, queda: null },
  'spirit guardians': { dificil: 'enemigos', queda: null },
  'spray of cards': { falla: { condiciones: ['Cegado'], dura: 'fin-suyo' }, queda: null },
  'staggering smite': { 2014: alGolpear('Staggering Smite', '4d6 psíquico', { con: 'cac', car: 'sab', falla: () => ({ mods: [DESV_ATAQUE, DESV_PRUEBAS, SIN_REACCION], dura: 'fin-suyo' }) }), 2024: castigo('sab', { condiciones: ['Aturdido'], dura: 'fin-tuyo' }) },
  'starry wisp': { impacta: [{ contra: { sinInvisible: true }, dura: 'fin-tuyo', nota: 'Brilla: no le vale ser invisible' }], queda: null },
  'stinking cloud': {
    2014: { falla: { mods: [SIN_ACCION], dura: 'este-turno', nota: 'Pasa el turno con arcadas' }, queda: 'Los que no respiran o son inmunes al veneno la superan solos' },
    2024: { falla: { condiciones: ['Envenenado'], mods: [SIN_ACCION, SIN_ADICIONAL], dura: 'este-turno' }, queda: null },
  },
  'storm of vengeance': { 2014: { tiradas: [dano('2d6', 'trueno')], falla: { condiciones: ['Ensordecido'], dura: 300 } }, 2024: { tiradas: [dano('2d6', 'trueno')], falla: cond('Ensordecido') } },
  'storm sphere': { dificil: 'todos', tiradas: [dano('2d6', 'contundente')], salva: { car: 'fue', exito: 'no le afecta' }, queda: null },
  sunbeam: { falla: { condiciones: ['Cegado'], dura: 'inicio-tuyo' }, queda: null },
  sunburst: { falla: { condiciones: ['Cegado'], dura: 60, repite: FIN }, queda: null },
  'synaptic static': { falla: { mods: [menosDado('ataque', '1d6'), menosDado('pruebas:todas', '1d6'), nota('−1d6 a CON para mantener la concentración')], dura: 60, repite: FIN }, queda: null },
  "tasha's caustic brew": { falla: ({ nivel }) => ({ porTurno: { momento: 'inicio', formula: `${2 * Math.max(1, nivel)}d4`, tipoDano: 'acido' }, nota: 'Se quita el ácido con una acción' }), queda: null },
  "tasha's mind whip": { falla: { mods: [SIN_REACCION, nota('En su turno, solo una cosa: moverse, una acción o una acción adicional')], dura: 'fin-suyo' }, queda: null },
  telekinesis: { falla: { condiciones: ['Apresado'], dura: 'fin-tuyo' }, queda: 'Mueve su ficha hasta 30 pies' },
  'temporal shunt': { falla: { condiciones: ['Incapacitado'], fuera: true, dura: 'inicio-suyo', nota: 'Fuera del tiempo: su ataque o conjuro se pierde' }, queda: null },
  'thunderous smite': { 2014: alGolpear('Thunderous Smite', '2d6 trueno', { con: 'cac', car: 'fue', empuje: { pies: 10 }, falla: () => ({ condiciones: ['Derribado'], suelta: true }) }), 2024: castigo('fue', { condiciones: ['Derribado'], suelta: true }, { empuje: { pies: 10 } }) },
  'tidal wave': DERRIBA,
  'time ravage': { falla: { dura: 'siempre', mods: [MITAD, DESV_ATAQUE, DESV_PRUEBAS, DESV_SALV], nota: 'Le quedan 30 días de vida' }, queda: null },
  transfix: { falla: { condiciones: ['Hechizado', 'Incapacitado'], nota: 'En su turno va hacia quien lo lanzó; si acaba a 5 pies, 4d8 psíquico' }, queda: 'Con tu acción de Magia, en cada turno, puedes elegir a otro' },
  'transmute rock': { falla: { ...preso(), dura: 'siempre' }, dificil: 'todos', queda: 'En el barro cada pie cuesta 4' },
  'uncertain footing': { falla: { mods: [MITAD, nota('No puede correr')], repite: FIN }, queda: null },
  'vicious mockery': { falla: { mods: [DESV_ATAQUE], acabaAl: 'atacar', dura: 'fin-suyo' }, queda: null },
  'vision of elapsing eons': { falla: { condiciones: ['Paralizado'], dura: 60, repite: { cuando: 'fin', agotamiento: true } }, queda: null },
  wardaway: { falla: { mods: [MITAD, UNA_COSA], dura: 'inicio-tuyo' }, queda: null },
  'waves of exhaustion': { falla: { agotamiento: 1 }, queda: null },
  web: { 2014: { falla: preso('fue'), dificil: 'todos', queda: null }, 2024: { falla: preso('atletismo'), dificil: 'todos', queda: null } },
  weird: {
    2014: { falla: { condiciones: ['Asustado'], repite: { cuando: 'fin', dano: { formula: '4d10', tipo: 'psiquico' } } }, queda: null },
    2024: { tiradas: [dano('10d10', 'psíquico')], falla: { condiciones: ['Asustado'], repite: { cuando: 'fin', dano: { formula: '5d10', tipo: 'psiquico' } } }, queda: null },
  },
  'wrathful smite': { 2014: alGolpear('Wrathful Smite', '1d6 psíquico', { con: 'cac', car: 'sab', sigue: 'Mantiene asustado a quien golpeó', falla: () => ({ condiciones: ['Asustado'], nota: 'Con su acción, una prueba de Sabiduría contra la CD del conjuro lo acaba' }) }), 2024: castigo('sab', { condiciones: ['Asustado'], dura: 60, repite: FIN }) },
  "yolande's regal presence": { falla: { condiciones: ['Derribado'], suelta: true }, empuje: { pies: 10 }, queda: null },
  'zone of truth': { falla: { nota: 'No puede mentir dentro de la zona' }, queda: null },
};

/** Los que traen criaturas (invocaciones.ts): al lanzarlos se elige cuál, con su ficha; lo demás lo hace ella. */
const trae = (queda: string | null = null): ReglaConjuro => ({ tiradas: [], salva: null, queda, conjuro: { tipo: 'utilidad', objetivos: { tipo: 'yo', base: 1 }, elige: undefined, efecto: undefined } });
for (const n of [
  'summon aberration', 'summon beast', 'summon celestial', 'summon construct', 'summon dinosaur', 'summon draconic spirit', 'summon dragon', 'summon elemental', 'summon fey', 'summon fiend', 'summon plant',
  'summon shadowspawn', 'summon undead', 'spirit of death', 'battle familiar', 'homunculus servant', 'giant insect', 'animate objects', 'animate dead', 'create undead', 'danse macabre', 'find familiar', 'find steed',
  'find greater steed', 'phantom steed',
]) TABLA[n] = trae();
for (const n of ['conjure animals', 'conjure minor elementals', 'conjure woodland beings', 'conjure celestial', 'conjure elemental', 'conjure fey']) {
  const x = TABLA[n] as { 2024?: ReglaConjuro } | undefined;
  TABLA[n] = { ...x, 2014: trae(n === 'conjure elemental' || n === 'conjure fey' ? 'Si pierdes la concentración se vuelve contra vosotros y se va una hora después de llamarlo' : null) };
}
TABLA['summon greater demon'] = trae('Al acabar cada turno suyo, el demonio salva CAR (con desventaja si sabes su nombre verdadero): si la supera, ya no te obedece');
TABLA['summon lesser demons'] = trae('Son hostiles a todos, también a ti');
TABLA['infernal calling'] = trae('Si no quiere cumplir una orden: tu Carisma (Engaño, Intimidación o Persuasión) contra su Perspicacia');

/** Las de lo que deja hacer un conjuro ya lanzado, cuando no es lo del propio conjuro (accionesActivas.ts, `regla`). */
const DE_ACCIONES: Record<string, Entrada> = {
  // El golpe del tentáculo (companeros.ts), no un conjuro
  'Tentacle of the Deeps': { impacta: [{ mods: [n('velocidad', -10)], dura: 'inicio-tuyo' }], queda: null },
  'mordisco de la víbora': { impacta: [{ condiciones: ['Envenenado', 'Incapacitado'], dura: 'inicio-tuyo' }] },
  'destierro del castigo': { falla: DESTIERRO },
  'expulsión': { falla: EXPULSADO },
  'expulsión tras el golpe': { impactaSalva: { car: 'car', deja: EXPULSADO } },
  'ceguera de luna': { falla: { condiciones: ['Cegado'], dura: 'fin-tuyo' } },
  'destello del aura': { falla: { condiciones: ['Cegado'] } },
  'destello breve del aura': { falla: { condiciones: ['Cegado'], dura: 'fin-suyo' } },
  // Symbol: lo que hace el glifo al activarse
  'glifo: Muerte': {},
  'glifo: Discordia': { falla: { mods: [DESV_ATAQUE, DESV_PRUEBAS], dura: 60, nota: 'Discute con todos: no puede comunicarse' } },
  'glifo: Miedo': { falla: { condiciones: ['Asustado'], dura: 60, nota: 'En cada turno se aleja al menos 30 pies del glifo' } },
  'glifo: Desesperanza': { falla: { dura: 60, nota: 'No puede atacar ni dañar a nadie con conjuros o rasgos' } },
  'glifo: Locura': { falla: { dura: 60, nota: 'No puede usar acciones ni entender a nadie; el Máster mueve su ficha' } },
  'glifo: Dolor': { falla: { condiciones: ['Incapacitado'], dura: 60 } },
  'glifo: Sueño': { falla: { condiciones: ['Inconsciente'], dura: 600, alDano: 'acaba', nota: 'Otro puede gastar su acción en despertarle' } },
  'glifo: Aturdimiento': { falla: { condiciones: ['Aturdido'], dura: 60 } },
  'aura: Antipatía': { falla: { condiciones: ['Asustado'], nota: 'Se aleja del objetivo todo lo que pueda; lejos de él, repite la salvación al final de su turno' } },
  'aura: Simpatía': {
    2014: { falla: { nota: 'Va hacia el objetivo y no se aleja; lejos de él, repite la salvación al final de su turno' } },
    2024: { falla: { condiciones: ['Hechizado'], nota: 'Va hacia el objetivo y no se aleja; lejos de él, repite la salvación al final de su turno' } },
  },
  'agarre de bigby': { falla: { ...cond('Agarrado'), escape: true } },
  'empujon de bigby': { empuje: { pies: 25 } },
  'estallido de arma sagrada': { falla: { condiciones: ['Cegado'], dura: 60, repite: FIN } },
  'cono de hielo': { falla: { mods: [MITAD], dura: 'inicio-tuyo' } },
  'temblor de piedra': DERRIBA,
  'remolino de viento': { empuje: { pies: 10 } },
  'piedra de la naturaleza': { impactaSalva: { car: 'fue', deja: { condiciones: ['Derribado'], suelta: true } } },
};

const clave = (nombre: string) => nombre.trim().toLowerCase().replace(/[’`]/g, "'");

/** La regla de un conjuro en esa edición (si solo está en la otra, la de la otra), o null. */
export function reglaDeConjuro(nombre: string, ed: Edicion): ReglaConjuro | null {
  const regla = reglaPropia(nombre, ed), espacio = datosDeEspacio(nombre, ed), alcancePies = areaSuelta(nombre, ed);
  const mas = espacio || alcancePies ? { ...espacio, ...(alcancePies ? { alcancePies } : {}) } : null;
  return mas ? { ...regla, conjuro: { ...regla?.conjuro, ...mas } } : regla;
}

function reglaPropia(nombre: string, ed: Edicion): ReglaConjuro | null {
  const x = TABLA[clave(nombre)] ?? DE_ACCIONES[nombre];
  if (!x) return reglaConsumible(nombre, ed) ?? reglaPoder(nombre, ed);
  if ('2014' in x || '2024' in x) {
    const y = x as { 2014?: ReglaConjuro; 2024?: ReglaConjuro };
    return y[ed] ?? null;
  }
  return x as ReglaConjuro;
}

/** Los nombres de la tabla, para la prueba que los comprueba contra el compendio. */
export const conjurosConRegla = () => Object.entries(TABLA).map(([nombre, x]) => ({ nombre, ediciones: ('2014' in x || '2024' in x ? Object.keys(x) : ['2014', '2024']) as Edicion[] }));

const resolver = (q: Quizas<Deja> | undefined, x: ContextoDeja): Deja | null => (typeof q === 'function' ? q(x) : q ?? null);

/** Con qué se construye lo que deja: quién lo lanza, con qué CD y cuánto dura el conjuro. */
export interface LanzadoCon {
  nombre: string;
  iconoUrl?: string;
  lanzadorId: string;
  origen: string;
  lanzamientoId: string;
  car?: Caracteristica;
  cd?: number | null;
  duracion?: Duracion;
  concentracion?: boolean;
  /** Contra qué CD se acaba con una prueba, si no es la del conjuro (Maze: 20). */
  descubreCd?: number | null;
  /** El turno en que se lanza: lo que toca al empezar los de quien lo lanzó cuenta desde el siguiente. */
  turno?: number;
}

export function duracionDeja(d: Dura | undefined, z: LanzadoCon): Duracion | undefined {
  switch (d) {
    case undefined: return z.duracion;
    case 'inicio-suyo': return { tipo: 'turno', momento: 'inicio' };
    case 'fin-suyo': return { tipo: 'turno', momento: 'fin' };
    case 'inicio-tuyo': return { tipo: 'turno', momento: 'inicio', de: z.lanzadorId };
    case 'fin-tuyo': return { tipo: 'turno', momento: 'fin', de: z.lanzadorId };
    // Un turno que no es el de ahora: acaba en el primer final que llegue (turnos.ts)
    case 'este-turno': return { tipo: 'turno', momento: 'fin', enTurno: -1 };
    case 'siempre': return { tipo: 'indefinida' };
    default: return { tipo: 'tiempo', segundos: d };
  }
}

const enLista = (l: string[]) => listaCon(l.map((x) => x.toLowerCase()));

/**
 * Lo que le pasa a uno, listo para aplicar (salvacionesPendientes.ts, aplicarConsecuencia). El efecto lleva el lanzamiento:
 * al acabar se lleva sus condiciones. `id`: el del efecto, distinto en cada objetivo.
 */
export function consecuenciaDe(d: Deja, z: LanzadoCon, id: string): Consecuencia {
  const dur = duracionDeja(d.dura, z);
  const cs = d.condiciones ?? [];
  const mods = [...(d.mods ?? []), ...(d.nota ? [nota(d.nota)] : [])];
  const car = d.repite?.car ?? z.car;
  const repite = d.repite && car && z.cd != null ? { ...d.repite, car, cd: z.cd } : undefined;
  // Lo que dura menos que el conjuro no depende de su concentración (Rayo solar: cegado hasta tu turno)
  const conc = !!z.concentracion && d.dura === undefined;
  const zafar = d.descubre && (d.zafarCd ?? z.descubreCd) != null ? { cd: (d.zafarCd ?? z.descubreCd)!, pruebas: d.descubre } : undefined;
  const conEfecto = !!dur && !(d.suelta && !mods.length) && !(!cs.length && !mods.length && !d.contra && !repite && !d.porTurno && !d.fuera);
  const efecto: EfectoTemporal | null = conEfecto ? {
    id, nombre: z.nombre, modificadores: mods.length ? mods : [nota(cs.length ? `${listaCon(cs)} por ${z.nombre}` : `Bajo ${z.nombre} de ${z.origen}`)], duracion: dur,
    ...(conc ? { concentracion: true } : {}), lanzadorId: z.lanzadorId, lanzamientoId: z.lanzamientoId, origen: z.origen, ...(z.iconoUrl ? { iconoUrl: z.iconoUrl } : {}),
    ...(d.contra ? { contra: d.contra } : {}), ...(d.porTurno ? { porTurno: d.porTurno } : {}), ...(repite ? { salvacion: repite, ...(repite.cuando === 'lanzador' && z.turno !== undefined ? { salvadaEn: z.turno } : {}) } : {}), ...(d.fuera ? { fuera: true as const } : {}), ...(zafar ? { zafar } : {}), ...(d.alDano ? { alDano: d.alDano } : {}), ...(d.acabaAl ? { acabaAl: d.acabaAl } : {}),
  } : null;
  const ligada = !!efecto && !d.suelta;
  // Las que se quedan al acabar van aparte, sin su lanzamiento
  const sueltas = ligada ? cs.filter((c) => d.sueltas?.includes(c)) : [];
  const ligadas = cs.filter((c) => !sueltas.includes(c));
  const masSueltas: Consecuencia[] = sueltas.length ? [{ condiciones: { anadir: sueltas, detalle: { origen: z.lanzadorId, fuente: z.nombre, desde: 0 } } }] : [];
  return {
    ...(efecto ? { efectos: [efecto] } : {}),
    ...(masSueltas.length ? { mas: masSueltas } : {}),
    ...(ligadas.length ? { condiciones: { anadir: ligadas, detalle: { origen: z.lanzadorId, fuente: z.nombre, desde: 0, ...(ligada ? { lanzamientoId: z.lanzamientoId } : {}),
      ...(d.zafar && (d.zafarCd ?? z.cd) != null ? { zafar: { cd: (d.zafarCd ?? z.cd)!, pruebas: d.zafar } } : {}), ...(d.escape && z.cd != null ? { escapeCd: z.cd } : {}),
    } } } : {}),
    ...(d.rompe ? { rompe: true as const } : {}), ...(d.muere ? { muere: true as const } : {}), ...(d.agotamiento ? { agotamiento: d.agotamiento } : {}),
    ...(d.altura ? { altura: d.altura } : {}),
    ...(d.luego && z.cd != null ? { luego: { car: d.luego.car, cd: z.cd, falla: consecuenciaDe(d.luego.deja, z, id) } } : {}),
    cambios: textoDeja(d, !!repite),
  };
}

/** «Queda paralizado; repite la salvación al final de sus turnos». */
function textoDeja(d: Deja, repite: boolean): string[] {
  const r: string[] = [];
  if (d.muere) r.push('Muere');
  if (d.condiciones?.length) r.push(`Queda ${enLista(d.condiciones)}`);
  if (d.rompe) r.push('Pierde la concentración');
  if (d.agotamiento) r.push('Gana un nivel de agotamiento');
  if (d.nota) r.push(d.nota);
  if (d.porTurno) r.push(`${d.porTurno.formula} ${d.porTurno.tipoDano ?? ''} al ${d.porTurno.momento === 'inicio' ? 'empezar' : 'acabar'} su turno`.replace('  ', ' '));
  if (repite && d.repite) r.push(d.repite.cuando === 'dano' ? 'Repite la salvación si recibe daño' : d.repite.cuando === 'lanzador' ? 'Salva otra vez al empezar el próximo turno de quien lo lanzó' : `Repite la salvación al ${d.repite.cuando === 'fin' ? 'final' : 'inicio'} de sus turnos`);
  if (d.alDano === 'acaba') r.push('Acaba si recibe daño');
  return r;
}

/** Lo que deja en ese objetivo al fallar (según la forma elegida), o null si nada. */
export function dejaAlFallar(regla: ReglaConjuro | null, x: ContextoDeja, modo?: string): Deja | null {
  return resolver((modo && regla?.modos?.[modo]) || regla?.falla, x);
}
export const dejaAlSuperar = (regla: ReglaConjuro | null, x: ContextoDeja) => resolver(regla?.supera, x);

/** Lo que deja su ataque al impactar, para ese objetivo. */
export function dejaAlImpactar(regla: ReglaConjuro | null, x: ContextoDeja): Deja[] {
  return (regla?.impacta ?? []).map((q) => resolver(q, x)).filter((d): d is Deja => !!d && (!d.tipo || d.tipo.test(x.objetivo.plantilla?.tipo ?? '')));
}

/** El conjuro con lo que dice su regla en lugar de lo del compendio: otra salvación (o ninguna) y lo que queda a mano. */
export function conReglaConjuro<H extends { conjuro?: DatosConjuro; salvacion?: SalvacionHab; tiradas?: TiradaHab[] }>(h: H, regla: ReglaConjuro | null): H {
  if (!regla || !h.conjuro || h.conjuro.repite) return h;
  const r: H = { ...h, conjuro: { ...h.conjuro, ...regla.conjuro } };
  if (regla.tiradas) { if (regla.tiradas.length) r.tiradas = regla.tiradas; else delete r.tiradas; }
  if (regla.salva === null) delete r.salvacion;
  else if (regla.salva) r.salvacion = { ...(h.salvacion ?? { cdConjuros: true }), ...regla.salva };
  if (regla.queda === null) delete r.conjuro!.pendiente;
  else if (regla.queda) r.conjuro!.pendiente = regla.queda;
  return r;
}
