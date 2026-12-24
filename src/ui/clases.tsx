// Icono de cada clase de 5e, para la ficha y las columnas. Acepta femenino e inglés: «Maga», «Wizard».

import { useState } from 'react';
import EMBLEMAS from '../data/compendio/emblemasClases.json';
import type { Personaje } from '../domain/tipos';
import type { ClaseCasera } from '../domain/tiposCasero';
import { EMBLEMA_LOCAL } from './emblemasLocales';
import { iconoElegido } from './iconosBg3';
import { IconoRasgo } from './glifos';
import { ICONO_CLASE } from './iconosJuego';
import { Icono } from './piezas';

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

/** Emblema de una clase: el del compendio si ya está subido; si no, su icono de siempre. */
function EmblemaClase({ clase }: { clase: string }) {
  const [fallo, setFallo] = useState(false);
  const c = claseDe(clase);
  const url = emblemaDe(clase);
  return (
    <span className="ficha-emblema" title={clase}>
      {url && !fallo ? <img src={url} alt={`Emblema de ${clase}`} onError={() => setFallo(true)} /> : c ? <Icono d={ICONO_CLASE[c]} className="icono-clase" /> : null}
    </span>
  );
}

/** El de una clase homebrew: el que le hayan puesto. */
function EmblemaCasero({ c }: { c: ClaseCasera }) {
  return <span className="ficha-emblema" title={c.nombre}><IconoRasgo h={{ nombre: c.nombre, tipo: 'clase', iconoUrl: c.iconoUrl, icono: c.icono }} /></span>;
}

/** Los emblemas de las clases de un personaje (uno por clase, sin repetir). */
export function EmblemasClases({ clases, caseras }: { clases: Personaje['clases']; caseras?: ClaseCasera[] }) {
  const unicas = [...new Set(clases.filter((c) => !c.casera).map((c) => c.clase))].filter(claseDe), suyas = clases.flatMap((c) => caseras?.find((x) => x.id === c.casera) ?? []);
  if (!unicas.length && !suyas.length) return null;
  return <div className="ficha-emblemas">{suyas.map((c) => <EmblemaCasero key={c.id} c={c} />)}{unicas.map((c) => <EmblemaClase key={c} clase={c} />)}</div>;
}

const IconoCasero = ({ c, tam }: { c?: ClaseCasera; tam: number }) => { const url = c?.iconoUrl ?? iconoElegido(c?.icono); return url ? <img className="icono-clase" src={url} alt="" width={tam + 3} height={tam + 3} /> : null; };

/** «🪄 Mago 3 / 🗡 Pícaro 2» */
export function ClasesConIcono({ clases, tam = 15, caseras }: { clases: Personaje['clases']; tam?: number; caseras?: ClaseCasera[] }) {
  return (
    <span className="clases-icono">
      {clases.map((c, i) => (
        <span key={i}>
          {i > 0 && <span className="clases-sep"> / </span>}
          {c.casera ? <IconoCasero c={caseras?.find((x) => x.id === c.casera)} tam={tam} /> : <IconoClase clase={c.clase} tam={tam} />}{c.clase} {c.nivel}
          {c.subclase && <span className="clases-sub"> ({c.subclase})</span>}
        </span>
      ))}
    </span>
  );
}
