// El medallón de la clase junto al token de la barra de mano, como en BG3: el dibujo de su clase principal (la de más
// nivel) dentro de un escudo de latón. Con varias clases, la ventana informativa las dice todas. Los dibujos son de
// game-icons.net (CC BY 3.0, autores en iconosClase.ts), no de BG3.

import type { Personaje } from '../../domain/tipos';
import { claseDe } from '../clases';
import { ICONO_CLASE } from '../iconosJuego';
import { Icono } from '../piezas';
import { useInfoHud } from './InfoHud';

/** La clase principal: la de más nivel (a igual nivel, la primera que cogió). */
export function clasePrincipal(p: Pick<Personaje, 'clases'>) {
  return [...(p.clases ?? [])].filter((c) => claseDe(c.clase)).sort((a, b) => b.nivel - a.nivel)[0] ?? null;
}

export function MedallonClase({ p }: { p: Personaje }) {
  const info = useInfoHud();
  const c = clasePrincipal(p);
  const clase = c && claseDe(c.clase);
  if (!c || !clase) return null;
  const todas = p.clases.map((x) => `${x.clase} ${x.nivel}${x.subclase ? ` (${x.subclase})` : ''}`);
  return (
    <span className="bm-clase" tabIndex={0} aria-label={`Clase: ${todas.join(' / ')}`}
      {...info(() => ({ icono: <Icono d={ICONO_CLASE[clase]} size={64} />, nombre: todas.join(' / '), categoria: 'Clase', tono: 'neutro' }), 'arriba')}>
      <Icono d={ICONO_CLASE[clase]} size={22} />
    </span>
  );
}
