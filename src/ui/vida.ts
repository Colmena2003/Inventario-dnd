// Piezas pequeñas del combate que usan también el registro (aplicar daño, tiradas pedidas) y la iniciativa: aquí
// para que el registro no arrastre la pantalla de Combate entera al paquete principal (A5.2, peso de la web).

/** [5e] Tipos de daño, con la clave que entiende actor.ts. */
export const TIPOS_DANO: [string, string][] = [
  ['', 'Sin tipo'], ['contundente', 'Contundente'], ['cortante', 'Cortante'], ['perforante', 'Perforante'], ['fuego', 'Fuego'],
  ['frio', 'Frío'], ['acido', 'Ácido'], ['relampago', 'Relámpago'], ['trueno', 'Trueno'], ['veneno', 'Veneno'],
  ['necrotico', 'Necrótico'], ['radiante', 'Radiante'], ['psiquico', 'Psíquico'], ['fuerza', 'Fuerza'],
];

/** Lo que ve un jugador de los PV de una criatura (como la «sangre» de Foundry y Roll20). */
export function estadoVida(pv: number, max: number): { texto: string; clase: string } {
  if (pv <= 0) return { texto: 'Derrotada', clase: 'derrotada' };
  if (pv >= max) return { texto: 'Ilesa', clase: 'ilesa' };
  if (pv * 2 > max) return { texto: 'Herida', clase: 'herida' };
  return { texto: 'Ensangrentada', clase: 'ensangrentada' };
}

