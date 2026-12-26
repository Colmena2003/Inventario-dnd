// Los nombres de las acciones del tablero, sin nada más, para que deshacer.ts los importe sin dar la vuelta por
// acciones.ts (accionesMesa.ts → acciones.ts → deshacer.ts → accionesMesa.ts era un ciclo: si accionesMesa.ts se cargaba
// el primero, deshacer.ts leía DESHACIBLES_MESA antes de que existiera). accionesMesa.ts comprueba que esta lista y sus
// cuerpos coinciden. Sin imports.

export const TIPOS_ACCION_MESA = [
  'crear-escena', 'editar-escena', 'duplicar-escena', 'borrar-escena', 'ordenar-escenas', 'activar-escena',
  'asegurar-principal', 'ensenar-mapas', 'retirar-de-escena', 'reglas-mesa',
  'guardar-preparado', 'borrar-preparado',
  'poner-fichas', 'mover-fichas', 'editar-fichas', 'quitar-fichas', 'duplicar-fichas', 'poner-pieza', 'editar-pieza', 'quitar-pieza',
  'crear-momento', 'editar-momento', 'cambiar-momento', 'borrar-momento', 'pausar-mesa',
  'traer-invocadas', 'quitar-invocadas', 'mover-invocada', 'descansar-invocadas', 'cambiar-con-invocada', 'aguantar-golpe',
  'accion-comun', 'al-combate', 'fuera-del-combate', 'reloj-turno',
  'niebla-trazo', 'niebla-entera', 'figura-poner', 'figura-editar', 'figura-quitar',
  'ataque-criatura', 'conjuro-criatura', 'pasiva-criatura', 'espacios-criatura', 'reponer-criatura',
  'poner-muros', 'quitar-muros', 'puerta', 'poner-luces', 'quitar-luces', 'explorar',
  'responder-ventana', 'resolver-ventana', 'resistencia-legendaria', 'ajustar-tirada',
  'salvar-pendiente', 'mejorar-ataque', 'poner-cosa', 'dejar-en-suelo',
  'musica',
] as const;

export type NombreAccionMesa = (typeof TIPOS_ACCION_MESA)[number];

/** Los tipos de acción del tablero, para reconocerlas en acciones.ts. */
export const TIPOS_MESA: ReadonlySet<string> = new Set<string>(TIPOS_ACCION_MESA);

/** Las acciones del tablero que se pueden deshacer (deshacer.ts). */
export const DESHACIBLES_MESA: readonly NombreAccionMesa[] = [
  'crear-escena', 'editar-escena', 'duplicar-escena', 'borrar-escena', 'ordenar-escenas', 'activar-escena',
  'retirar-de-escena', 'reglas-mesa',
  'guardar-preparado', 'borrar-preparado',
  'poner-fichas', 'mover-fichas', 'editar-fichas', 'quitar-fichas', 'duplicar-fichas', 'poner-pieza', 'editar-pieza', 'quitar-pieza',
  'crear-momento', 'editar-momento', 'cambiar-momento', 'borrar-momento', 'pausar-mesa',
  'al-combate', 'fuera-del-combate', 'reloj-turno',
  'niebla-trazo', 'niebla-entera', 'figura-poner', 'figura-editar', 'figura-quitar',
  'ataque-criatura', 'conjuro-criatura', 'pasiva-criatura', 'espacios-criatura', 'reponer-criatura',
  'poner-muros', 'quitar-muros', 'puerta', 'poner-luces', 'quitar-luces',
  // Cofres, vendedores y botín puestos en el mapa (cosasMapa.ts)
  'poner-cosa', 'dejar-en-suelo',
  // Correr, Esquivar, Retirarse…: un clic equivocado gasta la acción, así que se puede deshacer
  'accion-comun',
  // El golpe que esperaba ya aplicado: deshacerlo devuelve la vida y los estados (la tarjeta queda como estaba)
  'resolver-ventana',
  // Un clic de más en la Resistencia legendaria gasta un uso: se puede deshacer
  'resistencia-legendaria',
  // Un ajuste de tirada equivocado (P2): se deshace
  'ajustar-tirada',
];
