// Cómo funciona cada conjuro del compendio al lanzarlo, con los valores del Manual del Jugador de 2014 aunque el
// texto de la ficha venga de bg3.wiki. Es una tabla curada a mano, por nombre, que se aplica sobre lo que extrae el
// scraper (scripts/scraper-bg3.ts) o sobre el JSON ya generado (scripts/aplicar-lanzamientos.ts). Lo que la app no
// puede resolver sola va en `pendiente` y sale en la tarjeta del registro; un test exige que ningún conjuro se quede fuera.

import type { DatosConjuro, Duracion, EfectoConjuro, Escala, HabilidadPj, Modificador, ObjetivosConjuro, SalvacionHab, TiradaHab, TipoConjuro } from '../../src/domain/tipos';

const rondas = (n: number): Duracion => ({ tipo: 'tiempo', segundos: n * 6 });
const min = (n: number): Duracion => ({ tipo: 'tiempo', segundos: n * 60 });
const horas = (n: number): Duracion => ({ tipo: 'tiempo', segundos: n * 3600 });

const sube1: Escala = { suma: 1 };
/** Tantos como se quiera: en la práctica, toda la party. */
const TODOS = 99;
const aliado = (base = 1, escala?: Escala): ObjetivosConjuro => ({ tipo: 'aliado', base, ...(escala ? { escala } : {}) });
const YO: ObjetivosConjuro = { tipo: 'yo', base: 1 };
const enemigo = (base = 1, escala?: Escala): ObjetivosConjuro => ({ tipo: 'enemigo', base, ...(escala ? { escala } : {}) });
const ZONA: ObjetivosConjuro = { tipo: 'punto', base: 1 };

const nota = (texto: string): Modificador => ({ objetivo: 'nota', texto });
const vent = (texto: string, aplicaA?: Modificador['aplicaA']): Modificador => ({ objetivo: 'ventaja', texto, ...(aplicaA ? { aplicaA } : {}) });
const res = (texto: string): Modificador => ({ objetivo: 'resistencia', texto });
const FISICO = ['contundente', 'perforante', 'cortante'];

const ataque: TiradaHab = { tipo: 'ataque', formula: '1d20', bonoConjuros: true };
const dano = (formula: string, etiqueta?: string, extra: Partial<TiradaHab> = {}): TiradaHab => ({ tipo: 'dano', formula, ...(etiqueta ? { etiqueta } : {}), ...extra });
const cura = (formula: string): TiradaHab => ({ tipo: 'curacion', formula, modConjuros: true });
const salva = (car: SalvacionHab['car'], exito?: string): SalvacionHab => ({ car, cdConjuros: true, ...(exito ? { exito } : {}) });
const MITAD = 'mitad de daño';
const NADA = 'no le afecta';

export interface FichaLanzamiento extends Partial<Omit<DatosConjuro, 'nivel' | 'escuela' | 'efecto' | 'tipo' | 'objetivos'>> {
  tipo: TipoConjuro;
  objetivos: ObjetivosConjuro;
  efecto?: Omit<EfectoConjuro, 'nombre'>;
  /** Sustituyen a lo que traiga la wiki; `null` en la salvación la quita. */
  tiradas?: TiradaHab[];
  salvacion?: SalvacionHab | null;
  mecanica?: HabilidadPj['mecanica'];
  coste?: string;
  alcance?: string;
}

const ef = (duracion: Duracion, ...modificadores: EfectoConjuro['modificadores']): Omit<EfectoConjuro, 'nombre'> => ({ duracion, modificadores });

/** Lo sufre alguien fuera de la party: la tarjeta deja la CD y la mesa aplica el resultado. */
const control = (car: SalvacionHab['car'], base = 1, escala?: Escala, duracion?: Duracion, pendiente?: string): FichaLanzamiento => ({
  tipo: 'control', objetivos: enemigo(base, escala), salvacion: salva(car, NADA), ...(duracion ? { duracion } : {}), ...(pendiente ? { pendiente } : {}),
});
/** Una zona de control: sin daño, afecta a quien esté dentro. */
const zona = (duracion: Duracion, pendiente: string, salvacion?: SalvacionHab): FichaLanzamiento => ({
  tipo: 'control', objetivos: ZONA, duracion, pendiente, ...(salvacion ? { salvacion } : {}),
});
/** Cosas que no cambian ningún número: se cuenta en la tarjeta. */
const util = (pendiente: string, objetivos: ObjetivosConjuro = YO, extra: Partial<FichaLanzamiento> = {}): FichaLanzamiento => ({ tipo: 'utilidad', objetivos, pendiente, salvacion: null, ...extra });
/** Golpes que van en tu siguiente impacto con arma: se lanzan como acción adicional. */
const golpe = (formula: string, etiqueta: string, pendiente: string, salvacion?: SalvacionHab, porNivel?: string): FichaLanzamiento => ({
  tipo: 'dano', objetivos: enemigo(), tiradas: [dano(formula, etiqueta)], salvacion: salvacion ?? null, coste: 'Acción adicional', pendiente, duracion: min(1), concentracion: true,
  ...(porNivel ? { porNivel } : {}),
});

const ELEMENTOS = ['ácido', 'frío', 'fuego', 'relámpago', 'trueno'];

export const LANZAMIENTOS: Record<string, FichaLanzamiento> = {
  // ── Trucos ──
  'Acid Splash': { tipo: 'dano', objetivos: enemigo(2), salvacion: salva('des', NADA) },
  'Blade Ward': { tipo: 'mejora', objetivos: YO, efecto: ef(rondas(1), ...FISICO.map(res)) },
  'Bone Chill': { tipo: 'dano', objetivos: enemigo(), pendiente: 'El objetivo no recupera PV hasta tu siguiente turno' },
  'Booming Blade': { tipo: 'dano', objetivos: enemigo(), pendiente: 'Ataque con tu arma; si el objetivo se mueve antes de tu turno, recibe el trueno' },
  'Bursting Sinew': { tipo: 'dano', objetivos: enemigo(), salvacion: salva('des', NADA) },
  'Dancing Lights': util('Hasta cuatro luces que mueves como acción adicional', ZONA, { duracion: min(1) }),
  'Eldritch Blast': { tipo: 'dano', objetivos: enemigo(), escalaTruco: false, ataques: { base: 1, porTramo: true } },
  'Fire Bolt': { tipo: 'dano', objetivos: enemigo() },
  Friends: { tipo: 'utilidad', objetivos: YO, efecto: ef(min(1), vent('pruebas de Carisma contra el objetivo')), pendiente: 'Al acabar, el objetivo sabe que le has hechizado' },
  Guidance: { tipo: 'mejora', objetivos: aliado(), efecto: ef(min(1), { objetivo: 'pruebas:todas', dado: '1d4' }), pendiente: 'Vale para una sola prueba: quita el efecto al usarlo' },
  Light: util('Un objeto da luz durante 1 hora', ZONA),
  'Mage Hand': util('Una mano espectral durante 1 minuto', ZONA),
  'Minor Illusion': util('Un sonido o una imagen durante 1 minuto', ZONA),
  'Poison Spray': { tipo: 'dano', objetivos: enemigo(), salvacion: salva('con', NADA) },
  'Produce Flame': { tipo: 'dano', objetivos: enemigo(), tiradas: [ataque, dano('1d8', 'fuego')] },
  'Ray of Frost': { tipo: 'dano', objetivos: enemigo(), pendiente: 'Si impacta, −10 pies de velocidad al objetivo hasta tu siguiente turno' },
  'Resistance (Cantrip)': { tipo: 'mejora', objetivos: aliado(), efecto: ef(min(1), { objetivo: 'salv:todas', dado: '1d4' }), pendiente: 'Vale para una sola salvación: quita el efecto al usarlo' },
  'Sacred Flame': { tipo: 'dano', objetivos: enemigo(), salvacion: salva('des', NADA) },
  Shillelagh: { tipo: 'mejora', objetivos: YO, efecto: ef(min(1), nota('Bastón o clava: daño 1d8 y usa la característica de lanzamiento')), pendiente: 'El arma no cambia sola: tira 1d8 con tu característica de lanzamiento' },
  'Shocking Grasp': { tipo: 'dano', objetivos: enemigo(), pendiente: 'Ventaja contra armadura de metal; si impacta, sin reacciones hasta su turno' },
  Thaumaturgy: util('Una pequeña maravilla durante 1 minuto'),
  'Thorn Whip': { tipo: 'dano', objetivos: enemigo(), pendiente: 'Si impacta, acerca al objetivo hasta 10 pies' },
  'Toll the Dead': { tipo: 'dano', objetivos: enemigo(), salvacion: salva('sab', NADA), pendiente: 'Tira d12 si el objetivo ya está herido; si no, d8' },
  'True Strike': { tipo: 'utilidad', objetivos: YO, efecto: ef(rondas(1), vent('tu primer ataque contra el objetivo')) },
  'Vicious Mockery': { tipo: 'dano', objetivos: enemigo(), salvacion: salva('sab', NADA), pendiente: 'Si falla, desventaja en su siguiente ataque' },

  // ── Nivel 1 ──
  'Animal Friendship': control('sab', 1, sube1, horas(24), 'Solo bestias con INT inferior a 4'),
  'Armour of Agathys': { tipo: 'mejora', objetivos: YO, efecto: { ...ef(horas(1), nota('Quien te golpee cuerpo a cuerpo recibe frío: 5 por nivel del espacio')), pvTemporales: { fijo: 5, escala: { suma: 5 } } } },
  'Arms of Hadar': { tipo: 'dano', objetivos: ZONA, salvacion: salva('fue', MITAD), pendiente: 'Si falla, sin reacciones hasta su turno' },
  'Bane (spell)': control('car', 3, sube1, min(1), 'Los que fallan restan 1d4 a ataques y salvaciones'),
  Bless: { tipo: 'mejora', objetivos: aliado(3, sube1), efecto: ef(min(1), { objetivo: 'ataque', dado: '1d4' }, { objetivo: 'salv:todas', dado: '1d4' }) },
  'Burning Hands': { tipo: 'dano', objetivos: ZONA },
  'Charm Person': control('sab', 1, sube1, horas(1), 'Hechizado; ventaja en la salvación si estás luchando contra él'),
  'Chromatic Orb': { tipo: 'dano', objetivos: enemigo(), tiradas: [ataque, dano('3d8', '{elegido}')], elige: { titulo: 'Tipo de daño', opciones: [...ELEMENTOS, 'veneno'] } },
  'Colour Spray': { tipo: 'control', objetivos: ZONA, tiradas: [{ tipo: 'otra', formula: '6d10', etiqueta: 'PV que ciega' }], porNivel: '2d10', pendiente: 'Ciega hasta tu siguiente turno a los de menos PV, hasta sumar el total' },
  Command: control('sab', 1, sube1, rondas(1), 'Cumple la orden de una palabra en su turno'),
  'Compelled Duel': control('sab', 1, undefined, min(1), 'Desventaja al atacar a otros; le cuesta alejarse de ti'),
  'Create or Destroy Water': util('Crea o destruye agua', ZONA),
  'Cure Wounds': { tipo: 'curacion', objetivos: aliado(), porNivel: '1d8', tiradas: [cura('1d8')] },
  'Disguise Self': util('Cambia tu aspecto durante 1 hora'),
  'Dissonant Whispers': { tipo: 'dano', objetivos: enemigo(), salvacion: salva('sab', MITAD), pendiente: 'Si falla, gasta su reacción en huir' },
  'Divine Favour': { tipo: 'mejora', objetivos: YO, efecto: ef(min(1), { objetivo: 'danoExtra', texto: '1d4 radiante' }) },
  'Enhance Leap': { tipo: 'mejora', objetivos: aliado(1, sube1), efecto: ef(min(1), nota('Distancia de salto ×3')) },
  'Ensnaring Strike': golpe('1d6', 'perforante', 'En tu siguiente impacto; si falla, queda apresado y recibe el daño cada turno', salva('fue', NADA), '1d6'),
  Entangle: zona(min(1), 'Terreno difícil; los que fallan quedan apresados', salva('fue', NADA)),
  'Expeditious Retreat': { tipo: 'mejora', objetivos: YO, efecto: ef(min(10), nota('Correr como acción adicional')) },
  'Faerie Fire': zona(min(1), 'Los que fallan dan ventaja a quien les ataque y no pueden ser invisibles', salva('des', NADA)),
  'False Life': { tipo: 'mejora', objetivos: YO, efecto: { ...ef(horas(1)), pvTemporales: { formula: '1d4+4', escala: { suma: 5 } } } },
  'Feather Fall': { tipo: 'mejora', objetivos: aliado(5), coste: 'Reacción', efecto: ef(min(1), nota('Cae despacio y no recibe daño de la caída')) },
  'Find Familiar': util('Convoca un familiar', ZONA),
  'Fog Cloud': zona(horas(1), 'Niebla: zona muy oscurecida'),
  Goodberry: util('10 bayas: cada una cura 1 PV y alimenta durante un día'),
  Grease: zona(min(1), 'Terreno difícil; los que fallan caen derribados', salva('des', NADA)),
  'Guiding Bolt': { tipo: 'dano', objetivos: enemigo(), pendiente: 'El siguiente ataque contra el objetivo tiene ventaja' },
  'Hail of Thorns': { tipo: 'dano', objetivos: ZONA, tiradas: [dano('1d10', 'perforante')], salvacion: salva('des', MITAD), coste: 'Acción adicional', concentracion: true, duracion: min(1), pendiente: 'Con tu siguiente impacto a distancia' },
  'Healing Word': { tipo: 'curacion', objetivos: aliado(), porNivel: '1d4', tiradas: [cura('1d4')] },
  'Hellish Rebuke': { tipo: 'dano', objetivos: enemigo(), salvacion: salva('des', MITAD), coste: 'Reacción' },
  Heroism: { tipo: 'mejora', objetivos: aliado(1, sube1), pendiente: 'Al empezar cada turno vuelve a ganar estos PV temporales', efecto: { ...ef(min(1), { objetivo: 'inmuneCondicion', texto: 'asustado' }), pvTemporales: { modConjuros: true } } },
  Hex: { tipo: 'dano', objetivos: enemigo(), tiradas: [], efecto: ef(horas(1), nota('Cada impacto al objetivo maldito: +1d6 necrótico (se suma solo al tirar el daño contra él)')), pendiente: 'Desventaja del objetivo en las pruebas de una característica' },
  "Hunter's Mark": { tipo: 'dano', objetivos: enemigo(), tiradas: [], efecto: ef(horas(1), nota('Cada impacto al objetivo marcado (en 2014, solo con armas): +1d6 (se suma solo al tirar el daño contra él)')) },
  'Ice Knife': { tipo: 'dano', objetivos: enemigo(), tiradas: [ataque, dano('1d10', 'perforante', { sinEscala: true }), dano('2d6', 'frío')], porNivel: '1d6', salvacion: null, pendiente: 'Impacte o no, explota: frío a todos a 5 pies (DES, CD de conjuros, niega)' },
  'Inflict Wounds': { tipo: 'dano', objetivos: enemigo() },
  Longstrider: { tipo: 'mejora', objetivos: aliado(1, sube1), efecto: ef(horas(1), { objetivo: 'vel:caminar', valor: 10 }) },
  'Mage Armour': { tipo: 'mejora', objetivos: aliado(), efecto: ef(horas(8), { objetivo: 'caBase', valor: 13, sumaCar: 'des' }) },
  'Magic Missile': { tipo: 'dano', objetivos: enemigo(3, sube1), tiradas: [dano('3d4+3', 'fuerza')], porNivel: '1d4+1' },
  'Protection from Evil and Good': { tipo: 'mejora', objetivos: aliado(), efecto: ef(min(10), nota('Aberraciones, celestiales, elementales, feéricos, infernales y muertos vivientes le atacan con desventaja y no pueden hechizarlo, asustarlo ni poseerlo')) },
  'Ray of Sickness': { tipo: 'dano', objetivos: enemigo(), tiradas: [ataque, dano('2d8', 'veneno')], salvacion: null, pendiente: 'Si impacta: salvación de CON o envenenado hasta tu siguiente turno' },
  Sanctuary: { tipo: 'mejora', objetivos: aliado(), efecto: ef(min(1), nota('Quien quiera atacarlo salva SAB o cambia de objetivo; acaba si ataca')) },
  'Searing Smite': golpe('1d6', 'fuego', 'En tu siguiente impacto; arde cada turno hasta salvar CON', undefined, '1d6'),
  'Shield (spell)': { tipo: 'mejora', objetivos: YO, coste: 'Reacción', efecto: ef(rondas(1), { objetivo: 'ca', valor: 5 }, nota('Inmune a Proyectil mágico')) },
  'Shield of Faith': { tipo: 'mejora', objetivos: aliado(), efecto: ef(min(10), { objetivo: 'ca', valor: 2 }) },
  Sleep: { tipo: 'control', objetivos: ZONA, tiradas: [{ tipo: 'otra', formula: '5d8', etiqueta: 'PV que duerme' }], porNivel: '2d8', pendiente: 'Duerme a los de menos PV hasta sumar el total' },
  'Speak with Animals': util('Hablas con bestias durante 10 minutos'),
  "Tasha's Hideous Laughter": control('sab', 1, undefined, min(1), 'Derribado e incapacitado; repite la salvación al recibir daño'),
  'Thunderous Smite': golpe('2d6', 'trueno', 'En tu siguiente impacto; si falla, sale despedido 10 pies y cae derribado', salva('fue', 'no cae ni se aleja')),
  Thunderwave: { tipo: 'dano', objetivos: ZONA, pendiente: 'Si falla, sale despedido 10 pies' },
  'Witch Bolt': { tipo: 'dano', objetivos: enemigo(), pendiente: 'Cada turno, como acción, 1d12 sin tirar ataque' },
  'Wrathful Smite': golpe('1d6', 'psíquico', 'En tu siguiente impacto; si falla, asustado hasta salvar', salva('sab', 'no queda asustado')),

  // ── Nivel 2 ──
  Aid: { tipo: 'mejora', objetivos: aliado(3), alcance: '30 pies', efecto: { ...ef(horas(8), { objetivo: 'pvMax', valor: 5, escala: { suma: 5 } }), subePvActual: true } },
  'Arcane Lock': util('Cierra un objeto; solo tú lo abres', ZONA),
  Barkskin: { tipo: 'mejora', objetivos: aliado(), efecto: ef(horas(1), { objetivo: 'ca', valor: 16, fijar: true }) },
  Blindness: control('con', 1, sube1, min(1), 'Cegado o ensordecido; repite la salvación cada turno'),
  Blur: { tipo: 'mejora', objetivos: YO, efecto: ef(min(1), nota('Le atacan con desventaja si dependen de la vista')) },
  'Branding Smite': golpe('2d6', 'radiante', 'En tu siguiente impacto; el objetivo brilla y no puede ser invisible', undefined, '1d6'),
  'Calm Emotions': zona(min(1), 'Quita hechizado y asustado, o vuelve indiferentes a los que fallan', salva('car', NADA)),
  'Cloud of Daggers': { tipo: 'dano', objetivos: ZONA, duracion: min(1), porNivel: '2d4', pendiente: 'Vuelve a hacer el daño a quien entre o empiece el turno dentro' },
  'Crown of Madness': control('sab', 1, undefined, min(1), 'Ataca a quien tú elijas; repite la salvación cada turno'),
  Darkness: zona(min(10), 'Oscuridad mágica de 15 pies'),
  'Darkvision (spell)': { tipo: 'mejora', objetivos: aliado(), efecto: ef(horas(8), { objetivo: 'sentido:oscuridad', valor: 18, fijar: true }) },
  'Detect Thoughts': { tipo: 'utilidad', objetivos: YO, efecto: ef(min(1), nota('Lee pensamientos superficiales')) },
  'Enhance Ability': { tipo: 'mejora', objetivos: aliado(1, sube1), elige: { titulo: 'Característica', opciones: ['Fuerza', 'Destreza', 'Constitución', 'Inteligencia', 'Sabiduría', 'Carisma'] }, efecto: ef(horas(1), vent('pruebas de {elegido}')) },
  'Enlarge/Reduce': { tipo: 'mejora', objetivos: aliado(), efecto: ef(min(1), vent('pruebas y salvaciones de Fuerza', ['salv:fue', 'prueba:fue']), { objetivo: 'danoExtra', texto: '1d4' }), pendiente: 'Son los datos de Agrandar; para Reducir, quita el efecto y aplica −1d4 y desventaja a mano' },
  Enthrall: zona(min(1), 'Desventaja en Percepción para notar a otros', salva('sab', NADA)),
  'Flame Blade': { tipo: 'dano', objetivos: enemigo(), concentracion: true, tiradas: [ataque, dano('3d6', 'fuego')], porNivel: '1d6', porNivelCada: 2, efecto: ef(min(10), nota('Espada de fuego: ataque cuerpo a cuerpo de conjuro como acción')) },
  'Flaming Sphere': { tipo: 'dano', objetivos: ZONA, duracion: min(1), pendiente: 'Puedes moverla como acción adicional; vuelve a hacer daño' },
  'Gust of Wind': zona(min(1), 'Los que fallan se alejan 15 pies', salva('fue', 'no le empuja')),
  'Heat Metal': { tipo: 'dano', objetivos: enemigo(), duracion: min(1), salvacion: salva('con', 'no suelta el objeto'), pendiente: 'Daño cada turno como acción adicional; desventaja si no lo suelta' },
  'Hold Person': control('sab', 1, sube1, min(1), 'Paralizado; repite la salvación cada turno'),
  'Invisibility (spell)': { tipo: 'mejora', objetivos: aliado(1, sube1), efecto: ef(horas(1), nota('Invisible: ataca con ventaja y le atacan con desventaja; se rompe al atacar o lanzar')) },
  Knock: util('Abre una cerradura; se oye a 300 pies', ZONA),
  'Lesser Restoration': { tipo: 'curacion', objetivos: aliado(), quita: { condiciones: ['cegado', 'ensordecido', 'paralizado', 'envenenado'] }, pendiente: 'Quita también una enfermedad; si tiene varias condiciones, solo una' },
  'Magic Weapon': { tipo: 'mejora', objetivos: aliado(), efecto: ef(horas(1), ...(['ataque:cac', 'ataque:dist', 'dano:cac', 'dano:dist'] as const).map((objetivo) => ({ objetivo, valor: 1, escala: { suma: 1, cadaNiveles: 2 } }))) },
  "Melf's Acid Arrow": { tipo: 'dano', objetivos: enemigo(), porNivel: '1d4', pendiente: 'Si impacta, 2d4 de ácido más al final de su turno; si falla, la mitad' },
  'Mirror Image': { tipo: 'mejora', objetivos: YO, efecto: ef(min(1), nota('3 dobles: pueden recibir los ataques')) },
  'Misty Step': util('Te teletransportas hasta 30 pies'),
  Moonbeam: { tipo: 'dano', objetivos: ZONA, duracion: min(1), pendiente: 'Vuelve a hacer el daño a quien entre o empiece el turno dentro' },
  'Pass Without Trace': { tipo: 'mejora', objetivos: aliado(TODOS), efecto: ef(horas(1), { objetivo: 'hab:sigilo', valor: 10 }) },
  'Phantasmal Force': { tipo: 'control', objetivos: enemigo(), duracion: min(1), tiradas: [dano('1d6', 'psíquico')], salvacion: salva('int', NADA), pendiente: 'Ilusión que cree real; el daño se repite cada turno' },
  'Prayer of Healing': { tipo: 'curacion', objetivos: aliado(6), alcance: '30 pies', coste: '10 minutos', porNivel: '1d8', tiradas: [cura('2d8')] },
  'Protection from Poison': { tipo: 'mejora', objetivos: aliado(), quita: { condiciones: ['envenenado'] }, efecto: ef(horas(1), res('veneno'), vent('salvaciones contra envenenado')) },
  'Ray of Enfeeblement': { tipo: 'control', objetivos: enemigo(), duracion: min(1), salvacion: null, pendiente: 'Si impacta, hace la mitad de daño con armas de FUE; salva CON cada turno' },
  'Scorching Ray': { tipo: 'dano', objetivos: enemigo(3, sube1), ataques: { base: 3, escala: sube1 } },
  'See Invisibility': { tipo: 'utilidad', objetivos: YO, salvacion: null, efecto: ef(horas(1), nota('Ve criaturas invisibles y en el plano etéreo')) },
  'Shadow Blade': { tipo: 'dano', objetivos: enemigo(), concentracion: true, tiradas: [dano('2d8', 'psíquico')], porNivel: '1d8', porNivelCada: 2, efecto: ef(min(1), nota('Espada de sombras: arma sutil y ligera')), pendiente: 'El ataque se tira con tu bono de arma' },
  Shatter: { tipo: 'dano', objetivos: ZONA },
  Silence: zona(min(10), 'Nadie oye ni lanza conjuros con voz dentro'),
  'Spike Growth': { tipo: 'dano', objetivos: ZONA, duracion: min(10), pendiente: 'Este daño es por cada 5 pies que se avanza dentro' },
  'Spiritual Weapon': { tipo: 'dano', objetivos: enemigo(), tiradas: [ataque, dano('1d8', 'fuerza', { modConjuros: true })], porNivel: '1d8', porNivelCada: 2, efecto: ef(min(1), nota('Arma espiritual: ataca de nuevo como acción adicional')) },
  'Warding Bond': { tipo: 'mejora', objetivos: { tipo: 'aliado', base: 1, excluyeLanzador: true }, efecto: ef(horas(1), { objetivo: 'ca', valor: 1 }, { objetivo: 'salv:todas', valor: 1 }, res('todo el daño')), pendiente: 'Quien lo lanza recibe el mismo daño que el objetivo' },
  Web: zona(horas(1), 'Terreno difícil; los que fallan quedan apresados', salva('des', NADA)),

  // ── Nivel 3 ──
  'Animate Dead': util('Levanta un muerto viviente a tus órdenes', ZONA),
  'Beacon of Hope': { tipo: 'mejora', objetivos: aliado(TODOS), efecto: ef(min(1), vent('salvaciones de Sabiduría y de muerte', ['salv:sab', 'salv:muerte']), nota('La curación que recibe es la máxima')) },
  'Bestow Curse': control('sab', 1, undefined, min(1), 'Elige la maldición: desventaja, daño extra…'),
  'Blinding Smite': golpe('3d8', 'radiante', 'En tu siguiente impacto; si falla, cegado hasta salvar', salva('con', 'no queda cegado')),
  Blink: { tipo: 'mejora', objetivos: YO, efecto: ef(min(1), nota('Al acabar cada turno tira 1d20: con 11 o más pasa al plano etéreo')) },
  'Call Lightning': { tipo: 'dano', objetivos: ZONA, duracion: min(10), pendiente: 'Cada turno puedes repetir el rayo como acción' },
  'Conjure Barrage': { tipo: 'dano', objetivos: ZONA, tiradas: [dano('3d8', 'del arma')], salvacion: salva('des', MITAD) },
  Counterspell: { tipo: 'control', objetivos: enemigo(), coste: 'Reacción', salvacion: null, pendiente: 'Cancela un conjuro de nivel igual o menor al espacio; si es mayor, prueba con CD 10 + su nivel' },
  "Crusader's Mantle": { tipo: 'mejora', objetivos: aliado(TODOS), tiradas: [], efecto: ef(min(1), { objetivo: 'danoExtra', texto: '1d4 radiante' }) },
  Daylight: util('Luz solar de 60 pies durante 1 hora', ZONA),
  'Elemental Weapon': {
    tipo: 'mejora', objetivos: aliado(), elige: { titulo: 'Tipo de daño', opciones: ELEMENTOS },
    efecto: ef(horas(1), { objetivo: 'ataque:cac', valor: 1, escala: { suma: 1, cadaNiveles: 2 } }, { objetivo: 'ataque:dist', valor: 1, escala: { suma: 1, cadaNiveles: 2 } }, { objetivo: 'danoExtra', texto: '1d4 {elegido}' }),
    pendiente: 'A nivel 5 o más, el daño extra sube a 2d4 o 3d4',
  },
  Fear: zona(min(1), 'Los que fallan sueltan lo que llevan y huyen asustados', salva('sab', NADA)),
  'Feign Death': { tipo: 'utilidad', objetivos: aliado(), efecto: ef(horas(1), nota('Parece muerto; resistencia a todo salvo psíquico')) },
  Fireball: { tipo: 'dano', objetivos: ZONA },
  'Gaseous Form': { tipo: 'mejora', objetivos: aliado(), efecto: ef(horas(1), vent('salvaciones de FUE, DES y CON', ['salv:fue', 'salv:des', 'salv:con']), nota('Resistencia al daño no mágico; no puede atacar ni lanzar')) },
  'Glyph of Warding': { tipo: 'dano', objetivos: ZONA, tiradas: [dano('5d8', '{elegido}')], porNivel: '1d8', elige: { titulo: 'Tipo de daño', opciones: ELEMENTOS }, salvacion: salva('des', MITAD), pendiente: 'Salta al activarse el glifo; o guarda un conjuro dentro' },
  'Grant Flight': { tipo: 'mejora', objetivos: aliado(1, sube1), efecto: ef(min(10), { objetivo: 'vel:volar', valor: 60, fijar: true }) },
  Haste: { tipo: 'mejora', objetivos: aliado(), efecto: ef(min(1), { objetivo: 'ca', valor: 2 }, vent('salvaciones de Destreza', ['salv:des']), { objetivo: 'velocidadDoble', valor: 1 }, { objetivo: 'acciones', valor: 1 }, nota('La acción de más solo sirve para un ataque, correr, retirarse, esconderse o usar un objeto; al acabar, un turno aturdido')) },
  'Hunger of Hadar': { tipo: 'dano', objetivos: ZONA, duracion: min(1), tiradas: [dano('2d6', 'frío')], salvacion: null, pendiente: 'Empieza el turno dentro: este frío. Lo acaba dentro: 2d6 de ácido (DES, CD de conjuros, niega)' },
  'Hypnotic Pattern': zona(min(1), 'Los que fallan quedan hechizados e incapacitados', salva('sab', NADA)),
  'Lightning Arrow': { tipo: 'dano', objetivos: ZONA, salvacion: salva('des', MITAD), coste: 'Acción adicional', concentracion: true, duracion: min(1), pendiente: 'Con tu siguiente ataque a distancia; 2d8 a los de alrededor' },
  'Lightning Bolt': { tipo: 'dano', objetivos: ZONA },
  'Mass Healing Word': { tipo: 'curacion', objetivos: aliado(6), alcance: '60 pies', porNivel: '1d4', tiradas: [cura('1d4')] },
  'Plant Growth': util('Terreno muy difícil, o mejora los cultivos', ZONA),
  'Protection from Energy': { tipo: 'mejora', objetivos: aliado(1, sube1), elige: { titulo: 'Tipo de daño', opciones: ELEMENTOS }, efecto: ef(horas(1), res('{elegido}')) },
  'Remove Curse': { tipo: 'utilidad', objetivos: aliado(), pendiente: 'Acaba las maldiciones que le afecten' },
  Revivify: { tipo: 'curacion', objetivos: aliado(), alcance: '5 pies', curaFija: { base: 1, soloCaidos: true }, pendiente: 'Solo si murió hace menos de 1 minuto; cuesta diamantes' },
  'Sleet Storm': zona(min(1), 'Terreno difícil; los que fallan caen, y rompe la concentración', salva('des', NADA)),
  Slow: zona(min(1), 'Hasta 6 criaturas: −2 CA y salvaciones de DES, media velocidad', salva('sab', NADA)),
  'Speak with Dead': util('5 preguntas a un cadáver'),
  'Spirit Guardians': { tipo: 'dano', objetivos: ZONA, tiradas: [dano('3d8', '{elegido}')], porNivel: '1d8', elige: { titulo: 'Tipo de daño', opciones: ['radiante', 'necrótico'] }, salvacion: salva('sab', MITAD), efecto: ef(min(10), nota('Espíritus a 15 pies: los enemigos van a media velocidad')), pendiente: 'El daño se repite con cada enemigo que entra o empieza dentro' },
  'Stinking Cloud': zona(min(1), 'Los que fallan pierden su acción', salva('con', NADA)),
  'Vampiric Touch': { tipo: 'dano', objetivos: enemigo(), pendiente: 'Recuperas la mitad del daño hecho; puedes repetirlo cada turno' },
  'Warden of Vitality': { tipo: 'curacion', objetivos: aliado(), concentracion: true, duracion: min(1), tiradas: [{ tipo: 'curacion', formula: '2d6' }], pendiente: 'Cada turno, como acción adicional, 2d6 más a alguien a 30 pies' },

  // ── Nivel 4 ──
  Banishment: control('car', 1, sube1, min(1), 'Desaparece mientras dure'),
  Blight: { tipo: 'dano', objetivos: enemigo() },
  Confusion: zona(min(1), 'Los que fallan actúan al azar', salva('sab', NADA)),
  'Conjure Minor Elemental': util('Elementales a tus órdenes: usa sus fichas', ZONA, { concentracion: true, duracion: horas(1) }),
  'Conjure Woodland Being': util('Seres feéricos a tus órdenes: usa sus fichas', ZONA, { concentracion: true, duracion: horas(1) }),
  'Death Ward': { tipo: 'mejora', objetivos: aliado(), efecto: ef(horas(8), nota('La primera vez que iba a caer a 0 PV se queda a 1; o anula un efecto de muerte')) },
  'Dimension Door': util('Te teletransportas hasta 500 pies, con un acompañante'),
  'Dominate Beast': control('sab', 1, undefined, min(1), 'Hechizada a tus órdenes; ventaja si estás luchando con ella'),
  "Evard's Black Tentacles": { tipo: 'control', objetivos: ZONA, duracion: min(1), salvacion: salva('des', NADA), pendiente: 'Terreno difícil; los que fallan, apresados y con 3d6 cada turno' },
  'Fire Shield': { tipo: 'mejora', objetivos: YO, elige: { titulo: 'Resistencia', opciones: ['frío', 'fuego'] }, efecto: ef(min(10), res('{elegido}'), nota('Quien te golpee cuerpo a cuerpo recibe 2d8 del tipo contrario')) },
  'Freedom of Movement': { tipo: 'mejora', objetivos: aliado(), efecto: ef(horas(1), nota('Su velocidad no baja por terreno difícil; la magia no puede paralizarlo ni apresarlo')) },
  'Grasping Vine': { tipo: 'control', objetivos: enemigo(), duracion: min(1), concentracion: true, salvacion: salva('des', NADA), pendiente: 'Si falla, lo acerca 20 pies' },
  'Greater Invisibility': { tipo: 'mejora', objetivos: aliado(), efecto: ef(min(1), vent('tiradas de ataque', ['ataque']), nota('Invisible: le atacan con desventaja; atacar no la rompe')) },
  'Guardian of Faith': { tipo: 'dano', objetivos: ZONA, salvacion: salva('des', MITAD), pendiente: '20 de daño radiante a quien se acerque, hasta sumar 60' },
  'Ice Storm': { tipo: 'dano', objetivos: ZONA, tiradas: [dano('2d8', 'contundente'), dano('4d6', 'frío', { sinEscala: true })], salvacion: salva('des', MITAD), pendiente: 'Deja terreno difícil hasta tu siguiente turno' },
  "Otiluke's Resilient Sphere": control('des', 1, undefined, min(1), 'Encerrado: nada entra ni sale'),
  'Phantasmal Killer': { tipo: 'dano', objetivos: enemigo(), duracion: min(1), concentracion: true, salvacion: salva('sab', NADA), pendiente: 'Asustado; el daño se repite cada turno hasta salvar' },
  Polymorph: control('sab', 1, undefined, horas(1), 'Cambia de forma; usa la ficha de la nueva bestia'),
  'Staggering Smite': golpe('4d6', 'psíquico', 'En tu siguiente impacto; si falla, desventaja y sin reacciones', salva('sab', 'no queda aturdido')),
  Stoneskin: { tipo: 'mejora', objetivos: aliado(), efecto: ef(horas(1), ...FISICO.map((t) => res(`${t} no mágico`))) },
  'Wall of Fire': { tipo: 'dano', objetivos: ZONA, duracion: min(1), pendiente: 'El daño se repite a quien la cruce o acabe a su lado' },

  // ── Nivel 5 ──
  'Banishing Smite': golpe('5d10', 'fuerza', 'En tu siguiente impacto; si baja de 50 PV, desaparece'),
  Cloudkill: { tipo: 'dano', objetivos: ZONA, duracion: min(10), salvacion: salva('con', MITAD), pendiente: 'Se mueve 10 pies cada turno; el daño se repite' },
  'Cone of Cold': { tipo: 'dano', objetivos: ZONA },
  'Conjure Elemental': util('Un elemental a tus órdenes: usa su ficha', ZONA, { concentracion: true, duracion: horas(1) }),
  Contagion: { tipo: 'control', objetivos: enemigo(), tiradas: [ataque], pendiente: 'Si impacta, envenenado; tras 3 salvaciones falladas, enferma 7 días' },
  'Destructive Wave': { tipo: 'dano', objetivos: ZONA, tiradas: [dano('5d6', 'trueno'), dano('5d6', '{elegido}')], elige: { titulo: 'Segundo daño', opciones: ['radiante', 'necrótico'] }, pendiente: 'Elige a quién afecta; si falla, cae derribado' },
  Dethrone: { tipo: 'dano', objetivos: enemigo() },
  'Dispel Evil And Good': { tipo: 'mejora', objetivos: YO, efecto: ef(min(1), nota('Celestiales, elementales, feéricos, infernales y muertos vivientes te atacan con desventaja')) },
  'Dominate Person': control('sab', 1, undefined, min(1), 'Hechizado a tus órdenes; repite la salvación al recibir daño'),
  'Flame Strike': { tipo: 'dano', objetivos: ZONA, tiradas: [dano('4d6', 'fuego'), dano('4d6', 'radiante', { sinEscala: true })], salvacion: salva('des', MITAD) },
  'Greater Restoration': { tipo: 'curacion', objetivos: aliado(), quita: { condiciones: ['hechizado', 'petrificado'], agotamiento: true }, pendiente: 'Quita también una maldición o una reducción de característica o de PV máximos' },
  'Hold Monster': control('sab', 1, sube1, min(1), 'Paralizado; repite la salvación cada turno'),
  'Insect Plague': { tipo: 'dano', objetivos: ZONA, duracion: min(10), pendiente: 'El daño se repite a quien entre o acabe el turno dentro' },
  'Mass Cure Wounds': { tipo: 'curacion', objetivos: aliado(6), porNivel: '1d8', tiradas: [cura('3d8')] },
  'Planar Binding': { ...control('car', 1, undefined, horas(24), 'Sirve durante 24 horas'), concentracion: false },
  Seeming: util('Cambia el aspecto de quien quieras durante 8 horas', aliado(TODOS)),
  Telekinesis: control('fue', 1, undefined, min(10), 'Mueve criaturas u objetos con la mente'),
  'Wall of Stone': zona(min(10), 'Muro de piedra; permanente si dura toda la concentración'),

  // ── Nivel 6 ──
  'Arcane Gate': util('Dos portales a tu elección', ZONA, { duracion: min(10) }),
  'Blade Barrier': { tipo: 'dano', objetivos: ZONA, duracion: min(10), salvacion: salva('des', MITAD), pendiente: 'Vuelve a hacer el daño a quien entre o empiece el turno dentro' },
  'Chain Lightning': { tipo: 'dano', objetivos: enemigo(4, sube1) },
  'Circle of Death': { tipo: 'dano', objetivos: ZONA, porNivel: '2d6' },
  'Create Undead': util('Levanta muertos vivientes a tus órdenes', ZONA),
  Disintegrate: { tipo: 'dano', objetivos: enemigo(), porNivel: '3d6', pendiente: 'Si llega a 0 PV, se convierte en polvo' },
  Eyebite: control('sab', 1, undefined, min(1), 'Dormido, asustado o enfermo; puedes repetirlo cada turno'),
  'Flesh to Stone': control('con', 1, undefined, min(1), 'Apresado; tras 3 salvaciones falladas, petrificado'),
  'Globe of Invulnerability': zona(min(1), 'Los conjuros de nivel 5 o menos no entran'),
  Harm: { tipo: 'dano', objetivos: enemigo(), pendiente: 'Si falla, los PV máximos bajan igual que el daño; no baja de 1 PV' },
  Heal: { tipo: 'curacion', objetivos: aliado(), curaFija: { base: 70, escala: { suma: 10 } }, quita: { condiciones: ['cegado', 'ensordecido'] } },
  "Heroes' Feast": { tipo: 'mejora', objetivos: aliado(12), efecto: { ...ef(horas(24), { objetivo: 'inmuneCondicion', texto: 'envenenado' }, { objetivo: 'inmuneCondicion', texto: 'asustado' }, { objetivo: 'pvMax', dado: '2d10' }, vent('salvaciones de Sabiduría', ['salv:sab']), nota('Inmune también a la enfermedad')), subePvActual: true } },
  "Otiluke's Freezing Sphere": { tipo: 'dano', objetivos: ZONA, porNivel: '1d6', salvacion: salva('con', MITAD) },
  "Otto's Irresistible Dance": { tipo: 'control', objetivos: enemigo(), duracion: min(1), salvacion: null, pendiente: 'Baila: desventaja en DES y sus ataques; repite la salvación de SAB cada turno' },
  'Planar Ally': util('Pide ayuda a una criatura de otro plano', ZONA),
  Sunbeam: { tipo: 'dano', objetivos: ZONA, duracion: min(1), pendiente: 'Si falla, cegado; puedes repetir el rayo cada turno' },
  'Wall of Ice': { tipo: 'dano', objetivos: ZONA, duracion: min(10), porNivel: '2d6', pendiente: 'Cruzar lo que quede del muro: 5d6 de frío' },
  'Wall of Thorns': { tipo: 'dano', objetivos: ZONA, duracion: min(10), porNivel: '1d8', pendiente: 'Terreno muy difícil; el daño se repite al cruzarlo' },
  'Wind Walk': util('Tú y hasta 10 más os convertís en niebla durante 8 horas', aliado(TODOS)),

  // ── Nivel 9 ──
  'Divine Revelry': util('Sus efectos los decide la mesa', ZONA),
  'Power Word Kill': { tipo: 'control', objetivos: enemigo(), salvacion: null, pendiente: 'Muere si tiene 100 PV o menos' },
};

/** Lo que cambia en la entrada de un conjuro, tal como la extrae el scraper. */
interface EntradaBase {
  nombre: string;
  coste: string;
  alcance?: string;
  automatizacion: 'completa' | 'parcial' | 'texto';
  conjuro: DatosConjuro;
  mecanica: NonNullable<HabilidadPj['mecanica']>;
  tiradas?: TiradaHab[];
  salvacion?: SalvacionHab;
}

/** La entrada con su ficha de lanzamiento: los datos de 2014 mandan sobre los de la wiki. Repetible. */
export function conLanzamiento<T extends EntradaBase>(x: T): T {
  const f = LANZAMIENTOS[x.nombre];
  if (!f) return x;
  const { tiradas, salvacion, mecanica, coste, alcance, efecto, ...datos } = f;
  const conjuro: DatosConjuro = { ...x.conjuro, ...datos };
  if (efecto) conjuro.efecto = { nombre: x.nombre, ...efecto }; else delete conjuro.efecto;
  if (conjuro.concentracion === false) delete conjuro.concentracion;
  if (conjuro.escalaTruco === false) delete conjuro.escalaTruco;
  const nuevasTiradas = tiradas ?? x.tiradas;
  const nuevaSalv = salvacion === null ? undefined : salvacion ?? x.salvacion;
  const r: T = {
    ...x, conjuro,
    mecanica: mecanica ?? (nuevaSalv ? 'salvacion' : nuevasTiradas?.length ? 'tirada' : 'texto'),
    coste: coste ? [coste, ...x.coste.split(' · ').filter((p) => /^Nivel/.test(p))].join(' · ') : x.coste,
    automatizacion: conjuro.pendiente ? 'parcial' : 'completa',
  };
  if (alcance) r.alcance = alcance;
  // Una salvación no lleva tirada de ataque (validarHabilidad)
  const finales = nuevaSalv ? nuevasTiradas?.filter((t) => t.tipo !== 'ataque') : nuevasTiradas;
  if (finales?.length) r.tiradas = finales; else delete r.tiradas;
  if (nuevaSalv) r.salvacion = nuevaSalv; else delete r.salvacion;
  return r;
}

/** Las piezas de las fichas, para las de 2024 (scripts/5etools/curado2024.ts). */
export const PIEZAS = {
  rondas, min, horas, sube1, TODOS, aliado, YO, enemigo, ZONA, nota, vent, res, FISICO, ataque, dano, cura, salva, MITAD, NADA, ef, control, zona, util, golpe, ELEMENTOS,
};
