// Sobre qué se hace un objeto mágico genérico («+1 Weapon», Flame Tongue, «Armor of Resistance»): las armas, armaduras
// o munición que admite, cada una con su icono. En el compendio va dentro de la ficha; en los cofres y las tiendas, en
// una ventana donde con un clic basta.

import { useEffect, useRef } from 'react';
import type { EntradaObjeto } from '../domain/compendio';
import { conBase } from '../domain/objetosMagicos';
import { Capa } from './Capa';
import { Dibujo } from './compendioPiezas';
import { useEscape } from './Dialogos';
import { UI } from './iconos';
import { Esquinas, Icono } from './piezas';

/** «Elige el arma», «Elige la armadura», «Elige la munición». */
export function tituloBases(bases: EntradaObjeto[]): string {
  if (bases.every((b) => b.objeto.tipo === 'municion')) return 'Elige la munición';
  if (bases.every((b) => b.clase === 'arma')) return 'Elige el arma';
  if (bases.every((b) => b.objeto.tipo === 'escudo')) return 'Elige el escudo';
  return bases.every((b) => b.clase === 'armadura') ? 'Elige la armadura' : 'Elige el objeto';
}

export function ElegirBase({ bases, valor, onElegir }: { bases: EntradaObjeto[]; valor?: string; onElegir: (b: EntradaObjeto) => void }) {
  // Si ya viene elegida («+1 longsword»), que se vea sin desplazar la lista a mano
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = caja.current?.querySelector<HTMLElement>('.on');
    if (el && caja.current) caja.current.scrollTop = el.offsetTop - caja.current.offsetTop - caja.current.clientHeight / 2 + el.offsetHeight / 2;
  }, []);
  return (
    <div ref={caja} className="eb" role="radiogroup" aria-label={tituloBases(bases)}>
      {bases.map((b) => (
        <button key={b.id} type="button" role="radio" aria-checked={b.id === valor} className={`eb-op ${b.id === valor ? 'on' : ''}`} onClick={() => onElegir(b)}>
          <span className="comp-ic"><Dibujo x={b} /></span>{b.nombre}
        </button>
      ))}
    </div>
  );
}

/** La ventana: al pulsar una base se entrega el objeto ya hecho. */
export function VentanaBase({ x, bases, onElegir, onCerrar }: { x: EntradaObjeto; bases: EntradaObjeto[]; onElegir: (hecho: EntradaObjeto) => void; onCerrar: () => void }) {
  useEscape(onCerrar);
  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="eb-t" className="panel dialogo eb-dialogo">
        <Esquinas />
        <button type="button" className="ibtn vo-cerrar" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        <h2 id="eb-t">{x.nombre} · {tituloBases(bases).toLocaleLowerCase('es')}</h2>
        <ElegirBase bases={bases} onElegir={(b) => onElegir(conBase(x, b))} />
      </section>
    </Capa>
  );
}
