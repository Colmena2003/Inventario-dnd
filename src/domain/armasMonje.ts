// [5e] Armas de monje (Artes marciales) y armas kensei (C-3.2). Con una arma de monje, sin armadura ni escudo, el monje
// puede atacar y dañar con DES en lugar de FUE y tirar el dado de Artes marciales en lugar del del arma (si es mejor).
//   · 2014 (PHB): las espadas cortas y las armas sencillas cuerpo a cuerpo sin las propiedades a dos manos ni pesada.
//   · 2024 (PHB): las armas sencillas cuerpo a cuerpo y las marciales cuerpo a cuerpo con la propiedad ligera.
//   · Camino del Kensei (XGE): las armas kensei elegidas también son armas de monje; a distancia, el Disparo kensei
//     (+1d4 con una acción adicional) y, desde el nivel 6, el Golpe certero (1 de ki: + el dado de Artes marciales).
// Puro.

import { clasesDeRegla } from './reglas';
import { ARMAS } from './catalogo';
import { armaDeObjeto, leerCompetencias } from './competenciasEquipo';
import { dadoMonje } from './desarmado';
import type { Edicion } from './ediciones';
import type { EfectoAtaque, HabilidadPj, Objeto, Personaje } from './tipos';

/** El prefijo del `compendioId` de lo elegido en el Camino del Kensei (decisiones.ts). */
export const ORIGEN_KENSEI = 'subclase:monk-kensei-xge:';

const nivelMonje = (p: Pick<Personaje, 'clases'>) => clasesDeRegla(p).filter((c) => /^(monj|monk)/i.test(c.clase.trim())).reduce((s, c) => s + c.nivel, 0);

/** Los tipos de arma (clave en inglés) que el personaje eligió como armas kensei. */
export function armasKensei(p: Pick<Personaje, 'habilidades'>): string[] {
  return ((p.habilidades ?? []) as HabilidadPj[])
    .filter((h) => h.compendioId?.startsWith(ORIGEN_KENSEI))
    .flatMap((h) => (h.modificadores ?? []).flatMap((m) => (m.objetivo === 'nota' && m.texto ? leerCompetencias(m.texto.replace(/^Competencia con\s+/i, '')).armas : [])));
}

export const mediaDado = (d: string) => { const r = /^(\d*)d(\d+)$/.exec(d); return r ? Number(r[1] || 1) * (Number(r[2]) + 1) / 2 : Number(d) || 0; };

export interface ArmaMonje {
  /** El dado que tira: el del arma o el de Artes marciales, el mejor. */
  dado: string;
  /** Es un arma kensei. */
  kensei: boolean;
  notas: string[];
  efectos: EfectoAtaque[];
}

/**
 * Si el objeto es un arma de monje para este personaje y puede usar las Artes marciales con ella (sin armadura ni
 * escudo), lo que cambia en su ataque; si no, null. `dado` es el dado del arma (ya con versátil, si toca).
 */
export function armaDeMonje(p: Pick<Personaje, 'clases' | 'habilidades'>, o: Pick<Objeto, 'nombre' | 'armaBase' | 'tipoArma' | 'propiedades'>, dado: string,
  edicion: Edicion, equipo: { conArmadura: boolean; conEscudo: boolean }): ArmaMonje | null {
  const nivel = nivelMonje(p);
  if (!nivel || equipo.conArmadura || equipo.conEscudo) return null;
  const tipo = armaDeObjeto(o);
  const plantilla = ARMAS.find((a) => a.ingles.toLowerCase().replace(/[^a-z0-9]+/g, '-') === tipo);
  const props = new Set(o.propiedades ?? plantilla?.propiedades ?? []);
  const categoria = o.tipoArma ?? plantilla?.tipoArma;
  const kensei = !!tipo && edicion === '2014' && armasKensei(p).includes(tipo);
  // Por el tipo de arma, no por cómo se ataca: una daga lanzada sigue siendo arma de monje
  const cac = !plantilla?.distancia && !props.has('municion');
  const deMonje = kensei || (cac && (edicion === '2014'
    ? tipo === 'shortsword' || (categoria === 'sencilla' && !props.has('dosManos') && !props.has('pesada'))
    : categoria === 'sencilla' || (categoria === 'marcial' && props.has('ligera'))));
  if (!deMonje) return null;
  const artes = dadoMonje(nivel, edicion);
  const notas = [kensei ? 'Arma kensei (arma de monje)' : 'Arma de monje'];
  const efectos: EfectoAtaque[] = [];
  if (kensei && cac) notas.push('Parada ágil: si atacas desarmado con la acción de Ataque empuñándola, +2 a la CA hasta tu próximo turno');
  if (kensei && !cac) efectos.push({ id: 'disparo-kensei', nombre: 'Disparo kensei (acción adicional, este turno)', disparo: 'impacto', tipo: 'dano', formula: '1d4', etiqueta: 'del arma' });
  if (kensei && nivel >= 6) {
    notas.push('Cuenta como mágica contra resistencias e inmunidades');
    efectos.push({ id: 'golpe-certero', nombre: 'Golpe certero (1 de ki, una vez por turno)', disparo: 'impacto', tipo: 'dano', formula: artes, etiqueta: 'del arma' });
  }
  return { dado: mediaDado(artes) > mediaDado(dado) ? artes : dado, kensei, notas, efectos };
}
