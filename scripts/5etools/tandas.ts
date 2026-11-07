// Fichas de lanzamiento escritas por tandas para los conjuros que la conversión automática solo deja como texto o
// con un aviso genérico. Mandan sobre todo lo demás. La clave es el nombre del manual; con «@2014» o «@2024» vale
// solo para esa edición. Las distancias, en pies.
//
// Los conjuros de utilidad que duran (Detect Magic, Mage Hand…) dejan un efecto en quien lanza: la app lleva la
// cuenta del tiempo y de la concentración. Los instantáneos sin nada que aplicar solo resumen lo que hacen.
// Lo que cae sobre enemigos lo sigue aplicando la mesa: la app no lleva sus condiciones.

import { PIEZAS, type FichaLanzamiento } from '../bg3/lanzamientos';

const { min, horas, aliado, YO, ZONA, nota, enemigo, ef, util } = PIEZAS;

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
};
