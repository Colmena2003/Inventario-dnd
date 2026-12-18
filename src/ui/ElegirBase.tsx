// Sobre qué se hace un objeto mágico genérico («+1 Weapon», Flame Tongue, «Armor of Resistance»): las armas, armaduras
// o munición que admite, cada una con su icono. En el compendio va dentro de la ficha; en los cofres y las tiendas, en
// una ventana donde con un clic basta.

import { useEffect, useMemo, useRef, useState } from 'react';
import type { EntradaCompendio, EntradaConjuro, EntradaObjeto } from '../domain/compendio';
import { basesDeMagico, conBase, conConjuro, conjurosParaObjeto, porElegir } from '../domain/objetosMagicos';
import { sinAcentos } from '../domain/texto';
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

/** El conjuro que lleva dentro un pergamino o un arma encantada: se busca por su nombre o se pulsa en la lista. */
export function ElegirConjuro({ conjuros, valor, onElegir, foco }: { conjuros: EntradaConjuro[]; valor?: string; onElegir: (c: EntradaConjuro) => void; foco?: boolean }) {
  const [q, setQ] = useState('');
  const t = sinAcentos(q.trim());
  const vistos = t ? conjuros.filter((c) => sinAcentos(c.nombre).includes(t)) : conjuros;
  return (
    <div className="eb-conjuros">
      <input
        type="search" value={q} autoFocus={foco} placeholder={`Busca entre ${conjuros.length} conjuros…`} aria-label="Buscar el conjuro que lleva" onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && vistos[0]) { e.preventDefault(); onElegir(vistos[0]); } }}
      />
      <div className="eb" role="radiogroup" aria-label="Conjuro que lleva">
        {vistos.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={c.id === valor} className={`eb-op ${c.id === valor ? 'on' : ''}`} onClick={() => onElegir(c)}>
            <span className="comp-ic"><Dibujo x={c} /></span>{c.nombre}
          </button>
        ))}
        {!vistos.length && <p className="ayuda">Ninguno se llama así.</p>}
      </div>
    </div>
  );
}

/** La ventana: se elige la base y, si lo lleva, su conjuro; al pulsar lo último se entrega el objeto ya hecho. */
export function VentanaBase({ x: entrada, compendio, onElegir, onCerrar }: { x: EntradaObjeto; compendio: EntradaCompendio[]; onElegir: (hecho: EntradaObjeto) => void; onCerrar: () => void }) {
  useEscape(onCerrar);
  const [x, setX] = useState(entrada);
  const bases = useMemo(() => basesDeMagico(x, compendio), [x, compendio]);
  const conjuros = useMemo(() => conjurosParaObjeto(x, compendio), [x, compendio]);
  const seguir = (y: EntradaObjeto) => { if (porElegir(y)) setX(y); else onElegir(y); };
  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="eb-t" className="panel dialogo eb-dialogo">
        <Esquinas />
        <button type="button" className="ibtn vo-cerrar" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        <h2 id="eb-t">{x.nombre} · {(bases.length ? tituloBases(bases) : 'Elige el conjuro').toLocaleLowerCase('es')}</h2>
        {bases.length ? <ElegirBase bases={bases} onElegir={(b) => seguir(conBase(x, b))} /> : <ElegirConjuro conjuros={conjuros} foco onElegir={(c) => seguir(conConjuro(x, c))} />}
      </section>
    </Capa>
  );
}
