// Auditoría de automatización del compendio: busca todo lo que el creador y la ficha aún dejan en texto cuando la
// regla pide elegir o añadir algo (una nota «Tamaño a elegir», un rasgo de subclase que dice «choose one of the
// following» sin menú, una nota que manda «añadirlo desde el compendio»). No arregla nada: hace la lista. El test
// auditoriaCompendio.test.ts la compara con la de pendientes conocidos (auditoriaCompendio.pendientes.json) para que
// ningún hueco nuevo pase sin verse y cada arreglo tache el suyo. El informe legible lo escribe scripts/auditoria.ts.

import type { EntradaCompendio } from './compendio';
import { REGLAS_TEXTO } from './decisiones';

/**
 * - `añadir-a-mano`: una nota que manda al jugador a añadir algo él mismo. Nunca debe haber ninguna.
 * - `nota-a-elegir`: una nota que dice que algo se elige (tamaño, idioma, resistencia…) y el creador no lo pide.
 * - `rasgo-con-eleccion`: el texto de un rasgo de clase o subclase pide elegir y no hay menú para ello.
 * - `solo-texto`: una raza, dote u opción que la app no aplica en nada (todo queda para la mesa).
 */
export type TipoHueco = 'añadir-a-mano' | 'nota-a-elegir' | 'rasgo-con-eleccion' | 'solo-texto';

export interface Hueco {
  /** Lo que lo identifica de una importación a otra: «raza:yuan-ti-mpmm|nota-a-elegir|tamaño a elegir: …». */
  clave: string;
  tipo: TipoHueco;
  version: string;
  /** «Yuan-Ti (raza)», «Draconic Bloodline 1 (subclase:sorcerer-draconic)». */
  donde: string;
  detalle: string;
}

const A_MANO = /desde el compendio|añádel[oa]s?\b/i;
/** Rasgos de clase cuya elección ya tiene su propia etapa o bloque: los trucos y conjuros (etapa Conjuros) y el Experto. */
const CON_ETAPA = /^(spellcasting|pact magic|expertise)$/i;
const A_ELEGIR = /\ba elegir\b|\belige\b/i;
/** Frases de 5etools que piden al jugador escoger algo fijo al ganar el rasgo. */
const ELIGE_EN_TEXTO = /\bchoose (one|two|three|a damage type|an? (option|type))\b|\bone of the following\b|\bof your choice\b/i;

const normal = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** Todos los huecos del compendio, ordenados por clave. */
export function huecosDeAutomatizacion(lista: EntradaCompendio[]): Hueco[] {
  const r: Hueco[] = [];
  for (const x of lista) {
    if (x.categoria === 'raza' || x.categoria === 'dote' || x.categoria === 'trasfondo' || x.categoria === 'opcion') {
      const donde = `${x.nombre} (${x.categoria})`;
      for (const m of x.modificadores ?? []) {
        if (m.objetivo !== 'nota' || !m.texto) continue;
        const tipo: TipoHueco | null = A_MANO.test(m.texto) ? 'añadir-a-mano' : A_ELEGIR.test(m.texto) ? 'nota-a-elegir' : null;
        if (tipo) r.push({ clave: `${x.id}|${tipo}|${normal(m.texto)}`, tipo, version: x.version, donde, detalle: m.texto });
      }
      if (x.categoria !== 'trasfondo' && x.automatizacion === 'texto') r.push({ clave: `${x.id}|solo-texto`, tipo: 'solo-texto', version: x.version, donde, detalle: 'La app no aplica nada de esto' });
    }
    if (x.categoria === 'clase') {
      // Los rasgos de clase cuya elección ya es un menú (Fighting Style, Pact Boon…) no cuentan
      const conMenu = new Set((x.elecciones ?? []).map((e) => normal(e.nombre)));
      for (const f of x.rasgos ?? []) {
        if (f.deSubclase || f.mejora || CON_ETAPA.test(f.nombre) || conMenu.has(normal(f.nombre)) || !ELIGE_EN_TEXTO.test(f.descripcion)) continue;
        r.push({ clave: `${x.id}|${f.nivel}|${normal(f.nombre)}`, tipo: 'rasgo-con-eleccion', version: x.version, donde: `${f.nombre} ${f.nivel} (${x.nombre})`, detalle: frase(f.descripcion) });
      }
      for (const s of x.subclases ?? []) {
        const conMenuSub = new Set((s.elecciones ?? []).map((e) => normal(e.nombre)));
        for (const f of s.rasgos) {
          if (!ELIGE_EN_TEXTO.test(f.descripcion) || conMenuSub.has(normal(f.nombre))) continue;
          if (REGLAS_TEXTO.some((g) => g.sub === s.id && g.rasgo === f.nombre && g.nivel === f.nivel)) continue;
          r.push({ clave: `${s.id}|${f.nivel}|${normal(f.nombre)}`, tipo: 'rasgo-con-eleccion', version: s.version, donde: `${f.nombre} ${f.nivel} (${s.id})`, detalle: frase(f.descripcion) });
        }
      }
    }
  }
  return r.sort((a, b) => a.clave.localeCompare(b.clave));
}

/** La frase del texto que pide elegir, para el informe. */
function frase(texto: string): string {
  const t = texto.replace(/\s+/g, ' ');
  const i = t.search(ELIGE_EN_TEXTO);
  return i < 0 ? t.slice(0, 160) : t.slice(Math.max(0, t.lastIndexOf('.', i) + 1), i + 140).trim();
}
