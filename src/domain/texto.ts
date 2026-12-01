// Comparar textos sin fijarse en mayúsculas ni acentos («Salvación» = «salvacion»). Antes estaba copiado en ocho
// archivos (auditoría, «Reglas colgadas de textos y lógica duplicada»). Puro y sin imports, para que lo use cualquiera.

/** En minúsculas y sin acentos (sin quitar los espacios de los bordes). */
export const sinAcentos = (s: string): string => s.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');

/** En minúsculas, sin acentos y sin espacios en los bordes. */
export const norm = (s: string): string => sinAcentos(s).trim();
