// Fichas de lanzamiento escritas por tandas para los conjuros que la conversión automática solo deja como texto o
// con un aviso genérico. Mandan sobre todo lo demás. La clave es el nombre del manual; con «@2014» o «@2024» vale
// solo para esa edición. Las distancias, en pies.
//
// Los conjuros de utilidad que duran (Detect Magic, Mage Hand…) dejan un efecto en quien lanza: la app lleva la
// cuenta del tiempo y de la concentración. Los instantáneos sin nada que aplicar solo resumen lo que hacen.
// Lo que cae sobre enemigos lo sigue aplicando la mesa: la app no lleva sus condiciones.

import { PIEZAS, type FichaLanzamiento } from '../bg3/lanzamientos';

const { min, horas, aliado, YO, ZONA, nota, enemigo, ef, util, zona, control, salva, NADA, dano } = PIEZAS;

/** Un conjuro de utilidad que dura: el efecto en quien lo lanza lleva el tiempo y la concentración. */
const activo = (duracion: ReturnType<typeof min>, texto: string, objetivos = YO): FichaLanzamiento => ({
  tipo: 'utilidad', objetivos, efecto: ef(duracion, nota(texto)), salvacion: null,
});

export const TANDAS: Record<string, FichaLanzamiento> = {
  // ── Tanda 1: trucos y nivel 1 de los manuales ──
  'Dancing Lights': activo(min(1), 'Hasta 4 luces (luz tenue de 10 pies); las mueves 60 pies con una acción adicional'),
  Druidcraft: util('Predice el tiempo 24 horas, hace brotar una flor, crea un efecto sensorial inofensivo o enciende o apaga una llama pequeña'),
  Elementalism: util('Un efecto elemental menor: una ráfaga de aire, una nube de polvo o niebla, una chispa, un poco de agua o esculpir tierra'),
  Light: activo(horas(1), 'Un objeto da luz brillante de 20 pies y tenue 20 pies más'),
  'Mage Hand': activo(min(1), 'Mano espectral a 30 pies: carga hasta 10 libras y la manejas con una acción'),
  Mending: util('Repara una rotura o un desgarro de un objeto, de hasta 1 pie'),
  Message: util('Susurras un mensaje a una criatura a 120 pies, que puede responderte en susurros'),
  'Minor Illusion': activo(min(1), 'Un sonido o una imagen en un cubo de 5 pies; descubrirla pide INT (Investigación) contra tu CD'),
  Prestidigitation: activo(horas(1), 'Trucos menores: chispas, limpiar o ensuciar, enfriar o calentar, un color, una marca o una baratija ilusoria (hasta 3 a la vez)'),
  'Spare the Dying': { tipo: 'curacion', objetivos: aliado(), estabiliza: true, salvacion: null },
  'Starry Wisp': { tipo: 'dano', objetivos: enemigo(), pendiente: 'Si impacta, no puede ser invisible y da luz tenue hasta el final de tu siguiente turno' },
  Thaumaturgy: activo(min(1), 'Voz atronadora, llamas que cambian, temblores, un sonido, puertas que se abren o ojos distintos: hasta 3 efectos'),

  Alarm: activo(horas(8), 'Alarma en un cubo de 20 pies: te avisa en la mente o con una campanilla cuando entra alguien'),
  'Comprehend Languages': activo(horas(1), 'Entiendes cualquier idioma hablado y lo escrito que tocas'),
  'Create or Destroy Water': util('Crea hasta 10 galones de agua (o lluvia en un cubo de 30 pies) o destruye esa misma cantidad', ZONA),
  'Detect Evil and Good': activo(min(10), 'Notas aberraciones, celestiales, elementales, feéricos, infernales y muertos vivientes a 30 pies'),
  'Detect Magic': activo(min(10), 'Notas la magia a 30 pies y, con una acción, su escuela'),
  'Detect Poison and Disease': activo(min(10), 'Notas venenos, criaturas venenosas y enfermedades a 30 pies'),
  'Disguise Self': activo(horas(1), 'Aspecto disfrazado; descubrirlo pide INT (Investigación) contra tu CD'),
  'Find Familiar': util('Un espíritu toma forma de animal como tu familiar; te obedece y puedes ver y oír a través de él', ZONA),
  'Fog Cloud': activo(horas(1), 'Niebla de 20 pies de radio (20 pies más por nivel extra): zona muy oscurecida', ZONA),
  Goodberry: util('Hasta 10 bayas que duran 24 horas: cada una cura 1 PV y alimenta un día entero'),
  Identify: util('Descubres las propiedades de un objeto mágico, si pide sintonización y sus cargas, o los conjuros que afectan a una criatura'),
  'Illusory Script': util('Escribes un mensaje que solo pueden leer las criaturas que elijas durante 10 días'),
  'Purify Food and Drink': util('Purifica la comida y la bebida de una esfera de 5 pies', ZONA),
  'Silent Image': activo(min(10), 'Imagen de hasta un cubo de 15 pies que mueves con una acción; descubrirla pide INT (Investigación)', ZONA),
  'Speak with Animals': activo(min(10), 'Entiendes a las bestias y puedes hablar con ellas'),
  "Tenser's Floating Disk": activo(horas(1), 'Disco de 3 pies que carga hasta 500 libras y te sigue'),
  'Unseen Servant': activo(horas(1), 'Un sirviente invisible hace tareas sencillas; le das órdenes con una acción adicional'),

  // ── Tanda 2: niveles 2 y 3 de los manuales ──
  'Alter Self': activo(horas(1), 'Cambias de forma: adaptación acuática (nadar y respirar bajo el agua), otro aspecto o armas naturales mágicas de 1d6'),
  'Animal Messenger': activo(horas(24), 'Una bestia diminuta lleva tu mensaje de hasta 25 palabras al lugar que digas', ZONA),
  'Arcane Vigor': { tipo: 'curacion', objetivos: YO, salvacion: null, pendiente: 'Gasta hasta 2 dados de golpe: recuperas lo que saquen más tu modificador de lanzamiento (uno más por nivel extra)' },
  Augury: util('Un presagio sobre lo que harás en los próximos 30 minutos: bien, mal, bien y mal, o nada'),
  'Aura of Vitality': {
    tipo: 'curacion', objetivos: aliado(), tiradas: [{ tipo: 'curacion', formula: '2d6' }], salvacion: null, efecto: ef(min(1), nota('Aura de 30 pies: como acción adicional, cura 2d6 a una criatura')),
    pendiente: 'En tus turnos siguientes, repite la curación de 2d6 como acción adicional',
  },
  'Beast Sense': activo(horas(1), 'Ves y oyes a través de una bestia voluntaria que tocas'),
  Clairvoyance: activo(min(10), 'Un sensor invisible a hasta 1 milla: ves u oyes a través de él'),
  'Continual Flame': util('Una llama permanente que alumbra como una antorcha y no quema'),
  'Create Food and Water': util('Comida y agua para 15 humanoides o 5 monturas durante 24 horas', ZONA),
  Darkness: activo(min(10), 'Oscuridad mágica de 15 pies de radio: ni la visión en la oscuridad ve a través', ZONA),
  'Dispel Magic': util('Acaba los conjuros de nivel 3 o menos del objetivo (o del nivel del espacio usado); los mayores, prueba con CD 10 + su nivel', ZONA),
  'Find Steed': util('Un espíritu leal toma forma de montura y te sirve; lo puedes volver a llamar', ZONA),
  'Find Traps': util('Sientes si hay trampas a la vista a 120 pies, pero no dónde'),
  Fly: { tipo: 'mejora', objetivos: aliado(1, PIEZAS.sube1), efecto: ef(min(10), { objetivo: 'vel:volar', valor: 60, fijar: true }) },
  'Gentle Repose': util('Un cadáver no se descompone ni puede alzarse como muerto viviente durante 10 días', ZONA),
  "Leomund's Tiny Hut": activo(horas(8), 'Cúpula de 10 pies que no deja pasar criaturas, conjuros ni el tiempo de fuera; sales si sales tú'),
  'Locate Animals or Plants': util('Sabes la dirección y distancia de la bestia o planta más cercana del tipo que nombres (5 millas)'),
  'Locate Object': activo(min(10), 'Sientes la dirección de un objeto que conoces a 1.000 pies'),
  'Magic Circle': zona(horas(1), 'Cilindro de 10 pies: el tipo elegido (celestial, elemental, feérico, infernal o muerto viviente) no entra ni hechiza, asusta o posee a nadie dentro', salva('car', NADA)),
  'Magic Mouth': util('Un objeto repite un mensaje de hasta 25 palabras cuando se cumple la condición que fijes', ZONA),
  'Major Image': activo(min(10), 'Imagen de hasta un cubo de 20 pies con sonido, olor y temperatura; la mueves con una acción', ZONA),
  'Meld into Stone': activo(horas(8), 'Te fundes con la piedra; si la dañan recibes 6d6 de contundente, y 50 si la destruyen'),
  'Mind Spike@2024': { tipo: 'dano', objetivos: enemigo(), pendiente: 'Mientras dure, sabes dónde está y no puede esconderse de ti' },
  Nondetection: { tipo: 'mejora', objetivos: aliado(), efecto: ef(horas(8), nota('No se le puede localizar ni ver con magia de adivinación')) },
  "Nystul's Magic Aura": activo(horas(24), 'Un objeto o una criatura parece no mágico, o de otro tipo, ante la magia de adivinación', aliado()),
  'Phantom Steed': util('Un caballo casi real de velocidad 100 pies, durante 1 hora', ZONA),
  'Rope Trick': activo(horas(1), 'Un espacio extradimensional en lo alto de una cuerda: caben 8 y desde fuera no se ve'),
  Sending: util('Mandas un mensaje de 25 palabras a una criatura que conozcas, esté donde esté, y puede responderte'),
  'Shining Smite': { tipo: 'dano', objetivos: enemigo(), tiradas: [dano('2d6', 'radiante')], salvacion: null, pendiente: 'Tras impactar, brilla: no puede ser invisible y los ataques contra él tienen ventaja' },
  Silence: activo(min(10), 'Esfera de 20 pies sin sonido: nadie oye ni lanza conjuros con componente verbal dentro', ZONA),
  'Speak with Plants': activo(min(10), 'Hablas con las plantas de 30 pies; puedes abrir paso entre la maleza'),
  'Spider Climb': { tipo: 'mejora', objetivos: aliado(), efecto: ef(horas(1), nota('Trepa por paredes y techos con las manos libres; velocidad de trepar igual a la de andar')) },
  Suggestion: control('sab', 1, undefined, horas(8), 'Hechizado: cumple una sugerencia razonable de hasta 25 palabras'),
  'Summon Beast': util('Un espíritu bestial (aire, tierra o agua) que actúa justo después de ti; su ficha está en el texto', ZONA),
  'Summon Fey': util('Un espíritu feérico (furioso, alegre o travieso) que actúa justo después de ti; su ficha está en el texto', ZONA),
  'Summon Undead': util('Un espíritu muerto viviente (fantasmal, pútrido o esquelético) que actúa justo después de ti; su ficha está en el texto', ZONA),
  Tongues: { tipo: 'mejora', objetivos: aliado(), efecto: ef(horas(1), nota('Entiende cualquier idioma hablado y todos le entienden')) },
  'Water Breathing': { tipo: 'mejora', objetivos: aliado(10), efecto: ef(horas(24), nota('Respira bajo el agua')) },
  'Water Walk': { tipo: 'mejora', objetivos: aliado(10), efecto: ef(horas(1), nota('Camina sobre cualquier líquido como si fuera suelo firme')) },
  'Wind Wall': { tipo: 'dano', objetivos: ZONA, duracion: min(1), pendiente: 'Muro de viento: frena flechas, proyectiles corrientes, gases y criaturas voladoras pequeñas' },
  'Zone of Truth': zona(min(10), 'Los que fallan no pueden mentir a sabiendas dentro de la esfera de 15 pies', salva('car', NADA)),
};
