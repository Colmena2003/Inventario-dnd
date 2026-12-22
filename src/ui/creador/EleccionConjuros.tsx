// El menú de lo que decide los conjuros de una subclase (domain/eleccionConjuros.ts): la afinidad del Alma divina, el
// genio del brujo, la tierra del druida, la fase lunar o el dominio del vestigio. Una carta por opción, con los iconos de
// los conjuros que da, y debajo su tabla con el resumen de cada uno. Lo usan la etapa Conjuros del creador, la subida de
// nivel y «Elegir conjuros» de la ficha. Ya elegido, se recoge en una línea.

import { useState, type CSSProperties } from 'react';
import type { EntradaClase, EntradaConjuro, OpcionClase, SubclaseCompendio } from '../../domain/compendio';
import { conjuroDeTabla, tablaDeEleccion } from '../../domain/conjurosSubclase';
import { TablaConjurosVisual } from '../TablasRasgo';

export function EleccionConjuros({ cat, sub, titulo, opciones, elegida, onElegir, nota, plegable }: {
  cat: { clases: EntradaClase[]; conjuros: EntradaConjuro[] }; sub: SubclaseCompendio; titulo: string;
  opciones: Pick<OpcionClase, 'nombre' | 'descripcion' | 'color'>[]; elegida?: string; onElegir: (nombre: string) => void;
  nota?: string;
  /** Con algo elegido se queda en una línea, con «Cambiar». */
  plegable?: boolean;
}) {
  const [abierta, setAbierta] = useState(false);
  const iconos = (nombre: string) => (tablaDeEleccion(cat.clases, sub, nombre)?.filas ?? []).flatMap((f) => f.nombres).map((n) => conjuroDeTabla(cat.conjuros, n)).filter((x): x is EntradaConjuro => !!x);
  const vista = opciones.find((o) => o.nombre === elegida);
  const tabla = vista && tablaDeEleccion(cat.clases, sub, vista.nombre);
  const plegada = !!plegable && !!vista && !abierta;
  return (
    <section className={`cw-elec-conj ${vista ? 'ok' : 'falta'}`} aria-label={titulo}>
      <header>
        <h5>{titulo}{vista && <b>{vista.nombre}</b>}</h5>
        {plegable && vista
          ? <button type="button" className="enlace" aria-expanded={!plegada} onClick={() => setAbierta(plegada)}>{plegada ? 'Ver o cambiar' : 'Plegar'}</button>
          : <span className={`cr-sello ${vista ? 'ok' : ''}`}>{vista ? 'Listo' : 'Por elegir'}</span>}
      </header>
      {!plegada && (
        <>
          {nota && <p className="cr-nota">{nota}</p>}
          <div className="cw-en-cartas-rejilla" role="listbox" aria-label={titulo}>
            {opciones.map((o) => {
              const on = o.nombre === elegida;
              const suyos = iconos(o.nombre);
              return (
                <button key={o.nombre} type="button" role="option" aria-selected={on} className={`cw-en-carta ${on ? 'on' : ''}`} title={`${o.nombre}: ${suyos.map((x) => x.nombre).join(', ')}`} onClick={() => onElegir(o.nombre)}>
                  <span className="cw-en-escama" style={o.color ? { '--escama': o.color } as CSSProperties : undefined} aria-hidden>{o.color ? '' : o.nombre.charAt(0)}</span>
                  <b>{o.nombre}</b>
                  {suyos.length === 1 && <small>{suyos[0].nombre}</small>}
                  <span className="cw-elec-iconos" aria-hidden>{suyos.slice(0, 5).map((x) => (x.iconoUrl ? <img key={x.id} src={x.iconoUrl} alt="" /> : null))}{suyos.length > 5 && <i>+{suyos.length - 5}</i>}</span>
                  {on && <span className="cw-carta-sello" aria-hidden>✓</span>}
                </button>
              );
            })}
          </div>
          {vista && <p className="cw-en-texto"><b>{vista.nombre}.</b> {vista.descripcion}</p>}
          {vista && tabla && <TablaConjurosVisual key={vista.nombre} t={tabla} conjuros={cat.conjuros} titulo={`Conjuros de ${vista.nombre}`} />}
        </>
      )}
    </section>
  );
}
