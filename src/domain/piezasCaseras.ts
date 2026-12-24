// Las piezas con las que se monta un rasgo casero: cada una es algo que el juego ya sabe hacer (daño con salvación, un ataque
// propio, una resistencia…), con valores de ejemplo que valen tal cual. Se añaden desde el editor de rasgos y se pueden
// juntar varias en el mismo rasgo. Puro.

import type { AccionCasera, MecanicaCasera, PasivaCasera } from './tiposCasero';

export interface PiezaCasera {
  id: string;
  grupo: 'usar' | 'solo' | 'golpe' | 'magia';
  nombre: string;
  ayuda: string;
  /** Archivo de src/assets/bg3. */
  icono: string;
  /** Lo que gasta al usarse, si el rasgo aún no lo dice. */
  coste?: string;
  crear: (id: string) => MecanicaCasera;
}

const CD = '8+pb+con', MINUTO = { tipo: 'tiempo', segundos: 60 } as const;
const accion = (a: Omit<AccionCasera, 'id'>) => (id: string): MecanicaCasera => ({ acciones: [{ id, ...a }] });
const pasiva = (m: PasivaCasera) => (): MecanicaCasera => ({ pasivas: [m] });

export const PIEZAS_CASERAS: PiezaCasera[] = [
  { id: 'dano', grupo: 'usar', nombre: 'Daño con salvación', ayuda: 'Una o varias criaturas salvan o se lo comen entero', icono: 'burning-hands', coste: 'Acción', crear: accion({ objetivo: 'enemigo', dados: '2d6', tipoDados: 'dano', etiqueta: 'fuego', salvacion: { car: 'des', cd: CD, mitad: true } }) },
  { id: 'area', grupo: 'usar', nombre: 'Área en el mapa', ayuda: 'Un cono, una esfera, una línea… que se apunta', icono: 'fireball', coste: 'Acción', crear: accion({ objetivo: 'enemigo', dados: '2d6', tipoDados: 'dano', etiqueta: 'fuego', area: { forma: 'cono', pies: 15 }, salvacion: { car: 'des', cd: CD, mitad: true } }) },
  { id: 'condicion', grupo: 'usar', nombre: 'Dejar una condición', ayuda: 'Asustar, derribar, paralizar… con su salvación', icono: 'charmed-condition', coste: 'Acción', crear: accion({ objetivo: 'enemigo', salvacion: { car: 'sab', cd: CD }, condicion: 'asustado', duracionCondicion: MINUTO, repiteSalvacion: true }) },
  { id: 'cura', grupo: 'usar', nombre: 'Curar', ayuda: 'PV para ti o para un aliado', icono: 'chalice-healing', coste: 'Acción adicional', crear: accion({ objetivo: 'aliado', dados: '1d8+nivel', tipoDados: 'curacion' }) },
  { id: 'temporales', grupo: 'usar', nombre: 'PV temporales', ayuda: 'Un colchón de vida', icono: 'false-life', coste: 'Acción adicional', crear: accion({ objetivo: 'yo', dados: '1d6+pb', tipoDados: 'temporales' }) },
  { id: 'estado', grupo: 'usar', nombre: 'Entrar en un estado', ayuda: 'Como una furia: cambia tus números un rato', icono: 'rage', coste: 'Acción adicional', crear: accion({ objetivo: 'yo', efecto: { modificadores: [{ objetivo: 'ca', valor: '2' }], duracion: MINUTO } }) },
  { id: 'bendicion', grupo: 'usar', nombre: 'Mejorar a un aliado', ayuda: 'Le das un bono un rato', icono: 'aid', coste: 'Acción', crear: accion({ objetivo: 'aliado', efecto: { modificadores: [{ objetivo: 'salv:todas', dado: '1d4' }], duracion: MINUTO } }) },
  { id: 'maldicion', grupo: 'usar', nombre: 'Maldecir a un enemigo', ayuda: 'Le quitas algo un rato si falla', icono: 'bestow-curse', coste: 'Acción adicional', crear: accion({ objetivo: 'enemigo', salvacion: { car: 'sab', cd: CD }, efecto: { modificadores: [{ objetivo: 'ca', valor: '-2' }], duracion: MINUTO } }) },
  { id: 'mover', grupo: 'usar', nombre: 'Moverte o teletransportarte', ayuda: 'Pies que te mueves sin gastar tu movimiento', icono: 'benign-transposition-teleport', coste: 'Acción adicional', crear: accion({ objetivo: 'yo', mueve: '30' }) },
  { id: 'ataques', grupo: 'usar', nombre: 'Ataques de más', ayuda: 'Pega otra vez en este turno', icono: 'action-surge', coste: 'Acción adicional', crear: accion({ objetivo: 'yo', ataques: '1' }) },
  { id: 'comunes', grupo: 'usar', nombre: 'Correr, retirarte o esquivar', ayuda: 'Una acción común con otro coste', icono: 'dash', coste: 'Acción adicional', crear: accion({ objetivo: 'yo', comunes: ['correr', 'retirarse'] }) },
  { id: 'puntos', grupo: 'usar', nombre: 'Gastar los puntos que quieras', ayuda: 'Un dado por cada punto gastado', icono: 'channel-divinity-charges', coste: 'Acción', crear: accion({ objetivo: 'enemigo', tipoDados: 'dano', etiqueta: 'radiante', porPunto: { dado: 'd6' } }) },
  { id: 'dado', grupo: 'usar', nombre: 'Tirar un dado', ayuda: 'Para lo que digas en el texto', icono: 'bardic-inspiration', crear: accion({ objetivo: 'yo', dados: '1d6', tipoDados: 'otra' }) },

  { id: 'ataque', grupo: 'golpe', nombre: 'Ataque propio', ayuda: 'Garras, un rayo, una lanza de sangre: sale con tus armas', icono: 'claws-bear', crear: (id) => ({ ataques: [{ id, nombre: '', dado: '1d6', tipoDano: 'cortante', cars: ['fue', 'des'] }] }) },
  { id: 'golpe', grupo: 'golpe', nombre: 'Efecto al impactar', ayuda: 'Empujar, derribar o envenenar con tus armas', icono: 'crippling-strike', crear: (id) => ({ golpes: [{ id, cuando: 'impacto', salvacion: { car: 'fue', cd: CD }, condicion: 'derribado' }] }) },
  { id: 'extra', grupo: 'golpe', nombre: 'Daño adicional con armas', ayuda: 'Siempre, o cuando tú digas', icono: 'colossus-slayer', crear: pasiva({ objetivo: 'danoExtra', valor: '1d6', texto: 'radiante', condicion: 'Una vez por turno' }) },
  { id: 'critico', grupo: 'golpe', nombre: 'Crítico más fácil', ayuda: 'Con 19 o 20', icono: 'brutal-critical', crear: pasiva({ objetivo: 'critico', valor: '1' }) },
  { id: 'respuesta', grupo: 'golpe', nombre: 'Cambiar una tirada', ayuda: 'Sumar, restar o repetir una tirada ya hecha', icono: 'cutting-words', coste: 'Reacción', crear: () => ({ respuestas: [{ tirada: 'd20', de: 'mia', soloSiCambia: true, pieza: 'sumar', cantidad: '1d4', reaccion: true }] }) },

  { id: 'ca', grupo: 'solo', nombre: 'Clase de armadura', ayuda: 'Un bono siempre puesto', icono: 'armour-class', crear: pasiva({ objetivo: 'ca', valor: '1' }) },
  { id: 'resistencia', grupo: 'solo', nombre: 'Resistencia o inmunidad', ayuda: 'A un tipo de daño', icono: 'dampen-elements', crear: pasiva({ objetivo: 'resistencia', texto: 'fuego' }) },
  { id: 'pv', grupo: 'solo', nombre: 'Más vida', ayuda: 'PV máximos por nivel', icono: 'bear-s-endurance', crear: pasiva({ objetivo: 'pvNivel', valor: '1' }) },
  { id: 'salvacion', grupo: 'solo', nombre: 'Salvaciones', ayuda: 'Un bono a una o a todas', icono: 'aura-of-protection', crear: pasiva({ objetivo: 'salv:todas', valor: '1' }) },
  { id: 'ventaja', grupo: 'solo', nombre: 'Ventaja en algo', ayuda: 'En una salvación, una habilidad, la iniciativa…', icono: 'advantage', crear: pasiva({ objetivo: 'ventaja', texto: 'Percepción', aplicaA: ['hab:percepcion'] }) },
  { id: 'competencia', grupo: 'solo', nombre: 'Competencia o pericia', ayuda: 'En una habilidad o una salvación', icono: 'blessings-of-knowledge', crear: pasiva({ objetivo: 'compHab', texto: 'sigilo' }) },
  { id: 'velocidad', grupo: 'solo', nombre: 'Velocidad', ayuda: 'Más pies, o volar, nadar y trepar', icono: 'boots', crear: pasiva({ objetivo: 'vel:caminar', valor: '10' }) },
  { id: 'sentido', grupo: 'solo', nombre: 'Sentidos', ayuda: 'Ver en la oscuridad, vista ciega…', icono: 'darkvision', crear: pasiva({ objetivo: 'sentido:oscuridad', valor: '60', fijar: true }) },
  { id: 'caracteristica', grupo: 'solo', nombre: 'Característica', ayuda: 'Sube Fuerza, Destreza…', icono: 'abilities', crear: pasiva({ objetivo: 'car:fue', valor: '2' }) },
  { id: 'otra', grupo: 'solo', nombre: 'Cualquier otro número', ayuda: 'Todo lo que cambia la hoja', icono: 'athletics', crear: pasiva({ objetivo: 'iniciativa', valor: 'pb' }) },

  { id: 'conjuro', grupo: 'magia', nombre: 'Dar un conjuro', ayuda: 'Siempre preparado, a voluntad o con usos', icono: 'book-of-ancient-secrets', crear: () => ({ conjuros: [] }) },
];

export const GRUPOS_CASEROS: { id: PiezaCasera['grupo']; nombre: string; ayuda: string }[] = [
  { id: 'usar', nombre: 'Se usa', ayuda: 'Sale en la barra con su botón' },
  { id: 'golpe', nombre: 'Al combatir', ayuda: 'Va con tus ataques o con las tiradas' },
  { id: 'solo', nombre: 'Siempre puesto', ayuda: 'Cambia la hoja sin tocar nada' },
  { id: 'magia', nombre: 'Magia', ayuda: 'Conjuros del compendio' },
];

/** El rasgo con una pieza más. */
export function conPieza<T extends MecanicaCasera & { coste?: string }>(r: T, x: PiezaCasera, id: string): T {
  const m = x.crear(id), s = { ...r } as T;
  for (const k of ['acciones', 'pasivas', 'ataques', 'golpes', 'respuestas', 'conjuros'] as const) if (m[k]) Object.assign(s, { [k]: [...(r[k] ?? []), ...m[k]] });
  if (x.coste && !s.coste) s.coste = x.coste;
  return s;
}
