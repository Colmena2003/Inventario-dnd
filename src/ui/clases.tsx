// Icono de cada clase de 5e, para la ficha y las columnas. Acepta femenino e inglés: «Maga», «Wizard».

import { useState } from 'react';
import EMBLEMAS from '../data/compendio/emblemasClases.json';
import { claseCaseraDe, duenoCasero, esIdCasero } from '../domain/rasgosCaseros';
import type { Personaje } from '../domain/tipos';
import type { ClaseCasera } from '../domain/tiposCasero';
import { EMBLEMA_LOCAL } from './emblemasLocales';
import { iconoElegido } from './iconosBg3';
import { IconoRasgo } from './glifos';
import { ICONO_CLASE } from './iconosJuego';
import { iconoSubclase } from './iconosSubclase';
import { Icono } from './piezas';
import { Imagen } from './Imagen';

type ConClases = Pick<Personaje, 'clases' | 'clasesCaseras' | 'subclasesCaseras'>;
const CLASES = ['Bárbaro', 'Bardo', 'Brujo', 'Clérigo', 'Druida', 'Explorador', 'Guerrero', 'Hechicero', 'Mago', 'Monje', 'Paladín', 'Pícaro', 'Artífice'] as const;
type Clase = (typeof CLASES)[number];

const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

const ALIAS: Record<string, Clase> = Object.fromEntries([
  ...CLASES.map((c) => [normal(c), c]),
  ['barbara', 'Bárbaro'], ['barda', 'Bardo'], ['bruja', 'Brujo'], ['cleriga', 'Clérigo'], ['exploradora', 'Explorador'], ['guardabosques', 'Explorador'],
  ['guerrera', 'Guerrero'], ['hechicera', 'Hechicero'], ['maga', 'Mago'], ['monja', 'Monje'], ['paladina', 'Paladín'], ['picara', 'Pícaro'], ['artifice', 'Artífice'],
  ['barbarian', 'Bárbaro'], ['bard', 'Bardo'], ['warlock', 'Brujo'], ['cleric', 'Clérigo'], ['druid', 'Druida'], ['ranger', 'Explorador'], ['fighter', 'Guerrero'],
  ['sorcerer', 'Hechicero'], ['wizard', 'Mago'], ['monk', 'Monje'], ['paladin', 'Paladín'], ['rogue', 'Pícaro'], ['artificer', 'Artífice'],
]);


/** La clase de 5e de un nombre («Maga», «Wizard» → «Mago»), o null si no es una. */
export const claseDe = (nombre: string): Clase | null => ALIAS[normal(nombre)] ?? null;

export function IconoClase({ clase, tam = 16 }: { clase: string; tam?: number }) {
  const c = claseDe(clase);
  if (!c) return null;
  return <Icono d={ICONO_CLASE[c]} size={tam} className="icono-clase" />;
}

/** La imagen del emblema de una clase (el de BG3 del compendio; el del Artífice, propio), o null. */
export function emblemaDe(clase: string): string | null {
  const c = claseDe(clase);
  return (c && ((EMBLEMAS as { nombre: string; iconoUrl?: string }[]).find((x) => x.nombre === c)?.iconoUrl ?? EMBLEMA_LOCAL[c])) || null;
}

/** Emblema de una clase: la insignia de su subclase; sin ella, el de la clase; si no carga, su icono de siempre. */
function EmblemaClase({ clase, insignia, titulo }: { clase: string; insignia: string | null; titulo: string }) {
  const [fallo, setFallo] = useState(false);
  const c = claseDe(clase);
  const url = insignia ?? emblemaDe(clase);
  return (
    <span className="ficha-emblema" title={titulo}>
      {url && !fallo ? <img src={url} alt={`Emblema de ${clase}`} onError={() => setFallo(true)} /> : c ? <Icono d={ICONO_CLASE[c]} className="icono-clase" /> : null}
    </span>
  );
}

/** La insignia de la subclase que lleva en esa clase: la de una homebrew, la que le hayan puesto. */
export function insigniaDe(p: ConClases, c: Personaje['clases'][number]): string | null {
  if (!esIdCasero(c.subclaseId)) return iconoSubclase(c.subclase);
  const s = duenoCasero(p, c.subclaseId)?.def;
  return s?.iconoUrl ?? iconoElegido(s?.icono);
}

/** El emblema de una clase homebrew: el que le hayan puesto. */
function EmblemaCasero({ c, insignia, titulo }: { c: ClaseCasera; insignia: string | null; titulo: string }) {
  return <span className="ficha-emblema" title={titulo}><IconoRasgo h={{ nombre: c.nombre, tipo: 'clase', iconoUrl: insignia ?? c.iconoUrl, icono: c.icono }} /></span>;
}

/** Los emblemas de las clases de un personaje (uno por clase, sin repetir). */
export function EmblemasClases({ p }: { p: ConClases }) {
  const suyas = p.clases.flatMap((c) => { const x = claseCaseraDe(p, c); return x ? [{ c, x }] : []; });
  const unicas = p.clases.filter((c, i) => !c.casera && claseDe(c.clase) && p.clases.findIndex((x) => x.clase === c.clase) === i);
  if (!unicas.length && !suyas.length) return null;
  const titulo = (c: Personaje['clases'][number]) => (c.subclase ? `${c.clase} · ${c.subclase}` : c.clase);
  return (
    <div className="ficha-emblemas">
      {suyas.map(({ c, x }) => <EmblemaCasero key={x.id} c={x} insignia={insigniaDe(p, c)} titulo={titulo(c)} />)}
      {unicas.map((c) => <EmblemaClase key={c.clase} clase={c.clase} insignia={insigniaDe(p, c)} titulo={titulo(c)} />)}
    </div>
  );
}

const Insignia = ({ url, tam }: { url: string | null; tam: number }) => (<Imagen className="clases-insignia" src={url} alt="" width={tam} height={tam} draggable={false} siFalla={null} />);

const IconoCasero = ({ c, tam }: { c?: ClaseCasera; tam: number }) => { const url = c?.iconoUrl ?? iconoElegido(c?.icono); return <Imagen className="icono-clase" src={url} alt="" width={tam + 3} height={tam + 3} siFalla={null} />; };

/** «🪄 Mago 3 / 🗡 Pícaro 2» */
export function ClasesConIcono({ p, tam = 15 }: { p: ConClases; tam?: number }) {
  return (
    <span className="clases-icono">
      {p.clases.map((c, i) => (
        <span key={i}>
          {i > 0 && <span className="clases-sep"> / </span>}
          {c.casera ? <IconoCasero c={claseCaseraDe(p, c)} tam={tam} /> : <IconoClase clase={c.clase} tam={tam} />}{c.clase} {c.nivel}
          {c.subclase && <span className="clases-sub"> <Insignia url={insigniaDe(p, c)} tam={tam + 8} />({c.subclase})</span>}
        </span>
      ))}
    </span>
  );
}
