// Leer un conjuro entero: la ventana que abre el clic derecho → «Leer completo» en la pestaña de conjuros del cofre y
// en la barra de mano del tablero. Enseña lo mismo que el compendio (tiempo, alcance, componentes, duración, sellos)
// y el texto completo; si el conjuro sale del compendio, lo lee de allí (la ficha guarda el texto recortado).

import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { cargarCompendio } from '../data/compendio';
import type { EntradaConjuro } from '../domain/compendio';
import { formulaLanzada, nivelDeLanzar, nivelDeConjuro } from '../domain/conjuros';
import { cdDe, nombreCar, tiradasDe, type BonosConjuro } from '../domain/habilidades';
import type { HabilidadPj } from '../domain/tipos';
import { BloqueConjuro, type DatosBloqueConjuro } from './BloqueConjuro';
import { Capa } from './Capa';
import { useEscape } from './Dialogos';
import { IconoRasgo } from './glifos';
import { estiloTipo, textoBoton } from './Habilidades';
import { Esquinas } from './piezas';

/** Quién lo da, si no lo eligió el personaje (el mismo texto que la ventana breve de la ficha). */
function textoFuente(h: HabilidadPj): string | null {
  if (h.fuente?.tipo === 'objeto') return `Por ${h.fuente.nombre}`;
  if (h.fuente) return `Siempre preparado · ${h.fuente.nombre}`;
  return h.origen && h.conjuro ? 'Siempre preparado · lo da un rasgo' : null;
}

/**
 * El texto que se lee: el del compendio cuando la ficha guarda el mismo empezado y recortado; si quien juega lo ha
 * reescrito a mano, el suyo.
 */
export function textoCompleto(propio: string | undefined, delCompendio: string | undefined): string {
  if (!delCompendio) return propio ?? '';
  if (!propio) return delCompendio;
  const inicio = propio.slice(0, 200);
  return delCompendio.length > propio.length && delCompendio.startsWith(inicio) ? delCompendio : propio;
}

export function DialogoLeerConjuro({ h, bonos = {}, nivelPj, onCerrar }: { h: HabilidadPj; bonos?: BonosConjuro; nivelPj?: number; onCerrar: () => void }) {
  useEscape(onCerrar);
  const [entrada, setEntrada] = useState<EntradaConjuro | undefined>();
  useEffect(() => {
    if (!h.compendioId) return;
    let vivo = true;
    void cargarCompendio()
      .then((l) => { const x = l.find((e) => e.id === h.compendioId); if (vivo && x?.categoria === 'conjuro') setEntrada(x); })
      .catch(() => { /* se lee lo que guarda la ficha */ });
    return () => { vivo = false; };
  }, [h.compendioId]);

  const texto = textoCompleto(h.descripcion, entrada?.descripcion);
  const parrafos = texto.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean);
  const nivel = nivelDeConjuro(h);
  const bloque: DatosBloqueConjuro | null = useMemo(() => {
    if (!h.conjuro) return null;
    // Los datos de la ficha mandan (pueden estar editados); del compendio, lo que la ficha no guarda
    return { conjuro: h.conjuro, coste: h.coste ?? entrada?.coste, alcance: h.conjuro.alcance ?? entrada?.alcance, alcancePies: h.conjuro.alcancePies ?? entrada?.alcancePies, duracionTexto: entrada?.duracionTexto, descripcion: texto };
  }, [h, entrada, texto]);
  const tiradas = tiradasDe(h).map((t) => (h.conjuro && nivelPj != null ? { ...t, formula: formulaLanzada(h, t, nivelDeLanzar(h), nivelPj) } : t));
  const cd = cdDe(h, bonos);
  const fuente = textoFuente(h);
  const subtitulo = h.conjuro
    ? [nivel ? `Conjuro de nivel ${nivel}` : 'Truco', h.conjuro.escuela, h.conjuro.innato ? 'innato' : ''].filter(Boolean).join(' · ')
    : 'Rasgo';

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="leer-cj-t" className="panel dialogo leer-cj" style={{ '--t': estiloTipo(h.tipo).c } as CSSProperties}>
        <Esquinas />
        <header className="leer-cj-cab">
          <span className="leer-cj-ic" aria-hidden="true"><IconoRasgo h={h} tam={h.iconoUrl ? undefined : 40} /></span>
          <div>
            <h2 id="leer-cj-t">{h.nombre}</h2>
            <small>{subtitulo}</small>
            {fuente && <small className={`cj-pop-fuente ${h.fuente?.tipo ?? 'rasgo'}`}>{fuente}</small>}
          </div>
        </header>

        {bloque && <BloqueConjuro x={bloque} />}

        {(h.salvacion || tiradas.length > 0 || (entrada?.clases.length ?? 0) > 0) && (
          <div className="leer-cj-datos">
            {h.salvacion && <span className="salv">Salvación de {nombreCar(h.salvacion.car)}{cd != null ? ` · CD ${cd}` : ''}{h.salvacion.exito ? ` · ${h.salvacion.exito}` : ''}</span>}
            {tiradas.map((t, i) => <span key={i} className="dados">{textoBoton(t, bonos)}</span>)}
            {entrada && entrada.clases.length > 0 && <span>{entrada.clases.join(', ')}</span>}
          </div>
        )}

        <section className="leer-cj-texto">
          <h3 className="k">{entrada?.libro ? `${entrada.libro} (inglés)` : 'Descripción'}</h3>
          {parrafos.length ? parrafos.map((t, i) => <p key={i}>{t}</p>) : <p className="vacio">Sin descripción.</p>}
          {h.conjuro?.pendiente && <p className="leer-cj-pendiente"><b>Lo resuelve la mesa:</b> {h.conjuro.pendiente}</p>}
        </section>

        <footer className="acciones">
          {entrada?.wiki && <a className="leer-cj-enlace" href={entrada.wiki} target="_blank" rel="noreferrer noopener">{entrada.fuente ? 'Ver en 5etools' : 'Ver en bg3.wiki'}</a>}
          <button type="button" className="btn pri" onClick={onCerrar}>Cerrar</button>
        </footer>
      </section>
    </Capa>
  );
}
