// El medallón de la clase junto al token de la barra de mano, como en BG3: la insignia de su subclase o, si aún no
// tiene, el emblema de su clase principal (la de más nivel), el mismo de la ficha (los de BG3; el del Artífice, propio). Si la imagen no carga, el dibujo de siempre de la
// clase (game-icons.net). Con varias clases, la ventana informativa las dice todas.

import { useState } from 'react';
import type { Personaje } from '../../domain/tipos';
import { claseCaseraDe } from '../../domain/rasgosCaseros';
import { iconoElegido } from '../iconosBg3';
import { claseDe, emblemaDe, insigniaDe } from '../clases';
import { IconoRasgo } from '../glifos';
import { ICONO_CLASE } from '../iconosJuego';
import { Icono } from '../piezas';
import { useInfoHud } from './InfoHud';

/** La clase principal: la de más nivel (a igual nivel, la primera que cogió). */
export function clasePrincipal(p: Pick<Personaje, 'clases'>) {
  return [...(p.clases ?? [])].filter((c) => c.casera || claseDe(c.clase)).sort((a, b) => b.nivel - a.nivel)[0] ?? null;
}

export function MedallonClase({ p }: { p: Personaje }) {
  const info = useInfoHud();
  const [fallo, setFallo] = useState(false);
  const c = clasePrincipal(p);
  const clase = c && !c.casera ? claseDe(c.clase) : null, casera = claseCaseraDe(p, c ?? undefined);
  if (!c || (!clase && !casera)) return null;
  const url = fallo ? null : insigniaDe(p, c) ?? (casera ? casera.iconoUrl ?? iconoElegido(casera.icono) : emblemaDe(clase!));
  const dibujo = (tam: number) => (url
    ? <img src={url} alt="" width={tam} height={tam} draggable={false} onError={() => setFallo(true)} />
    : clase ? <Icono d={ICONO_CLASE[clase]} size={tam * 0.62} /> : <IconoRasgo h={{ nombre: c.clase, tipo: 'clase', icono: casera?.icono }} tam={tam * 0.7} />);
  const todas = p.clases.map((x) => `${x.clase} ${x.nivel}${x.subclase ? ` (${x.subclase})` : ''}`);
  return (
    <span className={`bm-clase ${url ? 'emblema' : ''}`} tabIndex={0} aria-label={`Clase: ${todas.join(' / ')}`}
      {...info(() => ({ icono: dibujo(80), nombre: todas.join(' / '), categoria: 'Clase', tono: 'neutro' }), 'arriba')}>
      {dibujo(34)}
    </span>
  );
}
