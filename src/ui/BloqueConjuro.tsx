// La cabecera de un conjuro como en el manual (tiempo, alcance, componentes, duración y los sellos de concentración y
// ritual). La comparten la ficha del compendio y la ventana de leer un conjuro (LeerConjuro.tsx).

import type { ReactNode } from 'react';
import { alcanceDe, textoArea, type Alcance } from '../domain/alcances';
import { textoEnPies } from '../domain/distancias';
import type { DatosConjuro } from '../domain/tipos';
import { UI } from './iconos';
import { CosteConIcono } from './IconoAccion';
import { imagenCondicion } from './IconoCondicion';
import { Icono } from './piezas';
import { Imagen } from './Imagen';

/** Lo que pide el bloque: una entrada del compendio lo tiene todo; un conjuro de la ficha, casi todo. */
export interface DatosBloqueConjuro {
  conjuro: DatosConjuro;
  coste?: string;
  alcance?: string;
  alcancePies?: Alcance;
  duracionTexto?: string;
  descripcion?: string;
}

/** «V, S, M». */
const componentesDe = (c: NonNullable<DatosConjuro['componentes']>) => [c.v && 'V', c.s && 'S', c.m && 'M'].filter(Boolean).join(', ');

const SEGUNDOS_DUR: [number, string, string][] = [[86400, 'día', 'días'], [3600, 'hora', 'horas'], [60, 'minuto', 'minutos'], [6, 'asalto', 'asaltos']];

/** La duración del manual; en los conjuros hechos a mano, la que se deduce de sus datos. */
function duracionDe(x: DatosBloqueConjuro): string | undefined {
  if (x.duracionTexto) return x.duracionTexto;
  const d = x.conjuro.duracion;
  if (!d) return undefined;
  if (d.tipo === 'indefinida') return 'Hasta que se disipe';
  if (d.tipo !== 'tiempo') return undefined;
  const [s, uno, varios] = SEGUNDOS_DUR.find(([s]) => d.segundos % s === 0) ?? [1, 'segundo', 'segundos'];
  const n = d.segundos / s;
  return `${x.conjuro.concentracion ? 'Hasta ' : ''}${n} ${n === 1 ? uno : varios}`;
}

export function BloqueConjuro({ x }: { x: DatosBloqueConjuro }) {
  const c = x.conjuro.componentes;
  const conc = !!x.conjuro.concentracion;
  const ritual = !!x.conjuro.ritual;
  const concUrl = imagenCondicion('Concentración');
  // El área con número (A2.7): la del alcance o la de la descripción
  const area = alcanceDe(x, x.descripcion).area;
  const alcance = x.alcance ?? x.conjuro.alcance;
  // En la ficha el coste lleva detrás el nivel y la concentración («Acción · Nivel 3 · concentración»): aquí van aparte
  const coste = x.coste?.replace(/ · concentración$/i, '').replace(/ · Nivel \d+$/, '');
  const celdas: [string, ReactNode][] = [
    ['Tiempo de lanzamiento', coste ? <CosteConIcono coste={coste} tam={22} /> : '—'],
    ['Alcance', alcance ? textoEnPies(alcance) : '—'],
    ['Componentes', c ? componentesDe(c) || '—' : '—'],
    ['Duración', duracionDe(x) ?? '—'],
  ];
  return (
    <section className="conj-bloque" aria-label="Datos del conjuro">
      <dl className="conj-celdas">
        {celdas.map(([t, v]) => <div key={t}><dt>{t}</dt><dd>{v}</dd></div>)}
      </dl>
      {area && <p className="conj-material"><b>Área</b> {textoArea(area)}</p>}
      {c?.material && <p className="conj-material"><b>M</b> {c.material}</p>}
      <div className="conj-sellos">
        <span className={`conj-sello${conc ? ' on' : ''}`} title={conc ? 'Hay que mantener la concentración' : 'No requiere concentración'}>
          <Imagen src={concUrl} alt="" width={26} height={26} siFalla={<b>C</b>} />
          {conc ? 'Concentración' : 'Sin concentración'}
        </span>
        <span className={`conj-sello${ritual ? ' on' : ''}`} title={ritual ? 'Puede lanzarse como ritual (+10 minutos, sin gastar espacio)' : 'No puede lanzarse como ritual'}>
          <Icono d={UI.biblioteca} size={20} />
          {ritual ? 'Ritual' : 'No es ritual'}
        </span>
      </div>
    </section>
  );
}
