// Lo que piden elegir las dotes (y las notas de las razas) aparte de los puntos y los conjuros: la opción (el golpe de gigante, las
// maniobras, el tipo de daño), habilidades o herramientas, instrumentos, armas y pericias. Es el mismo menú de iconos en el
// creador, al subir de nivel y en el compendio: lo que se puede elegir lo dice el dominio (compendio.ts), aquí solo se pinta.

import type { ReactNode } from 'react';
import { ABREV_CAR, ARMAS, NOMBRE_HAB } from '../../domain/catalogo';
import { elegidasDote, eleccionesDeNotas, herramientasAElegir, textoOpcionDote, type Eleccion, type EntradaCompendio, type EntradaOpcion } from '../../domain/compendio';
import { periciasDeDote } from '../../domain/decisiones';
import { HERRAMIENTAS_CONOCIDAS } from '../../domain/herramientasManual';
import { herramientasElegidas, type HerramientasAElegir } from '../../domain/herramientasOrigen';
import type { Habilidad, Personaje } from '../../domain/tipos';
import { pideOpcion } from '../ElegirResistencias';
import { iconoHabilidad, IconoOpcion } from '../iconosEleccion';
import { Selector, type Pieza } from './Selector';

const cap = (s: string) => s.charAt(0).toLocaleUpperCase('es') + s.slice(1);
/** «instrumento musical (laúd)» → «Laúd». */
const nombreCorto = (h: string) => cap(/^instrumento musical \((.+)\)$/.exec(h)?.[1] ?? h);
const piezaHerramienta = (h: string): Pieza => ({ id: h, nombre: nombreCorto(h), icono: <IconoOpcion o={{ nombre: h }} /> });
const piezaHabilidad = (h: Habilidad, tiene: readonly Habilidad[], siYa = 'Ya la tiene por otro lado'): Pieza =>
  ({ id: h, nombre: NOMBRE_HAB[h], icono: <img src={iconoHabilidad(h) ?? ''} alt="" />, ...(tiene.includes(h) ? { aviso: siYa } : {}) });

function Grupo({ titulo, nota, children }: { titulo: string; nota?: string; children: ReactNode }) {
  return (
    <div className="cr-habs" role="group" aria-label={titulo}>
      <span className="k cr-sub-eleccion">{titulo}</span>
      {nota && <p className="cr-nota">{nota}</p>}
      {children}
    </div>
  );
}

interface Props { x: EntradaCompendio; valor?: Eleccion; onCambio: (v: Eleccion) => void; }

/** La opción de la dote, con su icono y lo que hace cada una al mirarla. Las que ya se eligieron otra vez, bloqueadas. */
export function OpcionDeDote({ x, valor = {}, onCambio, opciones = [], usadas = [], icono }: Props & { opciones?: readonly EntradaOpcion[]; usadas?: readonly string[]; icono?: (opcion: string) => ReactNode }) {
  const o = pideOpcion(x);
  if (!o) return null;
  const n = o.cuantas ?? 1, elegidas = elegidasDote(o, valor), pide = elegidas.map((e) => o.piden?.[e]).find(Boolean);
  return (
    <Grupo titulo={o.titulo}>
      <Selector
        max={n} cosa={['opción', 'opciones']} elegidos={elegidas}
        onCambio={(ids) => onCambio(n === 1 ? { ...valor, opcion: ids[0], doteOpcion: undefined } : { ...valor, opcionesDote: ids })}
        piezas={o.opciones.map((nombre) => ({
          id: nombre, nombre, icono: icono?.(nombre) ?? <IconoOpcion o={{ nombre }} />, texto: textoOpcionDote(x, opciones, nombre), bloqueado: usadas.includes(nombre) ? 'Ya la eligió al coger esta dote antes' : null,
        }))}
      />
      {o.car && (
        <div className="chips" role="radiogroup" aria-label="Característica con la que lanza sus conjuros">
          <span className={`cr-cuenta ${valor.carOpcion ? 'ok' : ''}`}>Lanza sus conjuros con</span>
          {o.car.map((c) => <button key={c} type="button" role="radio" aria-checked={valor.carOpcion === c} className={`chip ${valor.carOpcion === c ? 'on' : ''}`} onClick={() => onCambio({ ...valor, carOpcion: c })}>{ABREV_CAR[c]}</button>)}
        </div>
      )}
      {/* Lo que pide la opción elegida: la maniobra de Superior Technique */}
      {pide && <OpcionDeDote x={{ ...x, eligeOpcion: pide } as EntradaCompendio} valor={valor.doteOpcion} opciones={opciones} onCambio={(doteOpcion) => onCambio({ ...valor, doteOpcion })} />}
    </Grupo>
  );
}

/** Habilidades y herramientas en la misma cuenta (Skilled: «any combination of three skills or tools»). */
export function HabilidadesOHerramientas({ cuantas, valor = {}, onCambio, yaTiene = [] }: { cuantas: number; valor?: Eleccion; onCambio: (v: Eleccion) => void; yaTiene?: readonly Habilidad[] }) {
  const esHab = (id: string) => id in NOMBRE_HAB;
  return (
    <Grupo titulo="Habilidades o herramientas">
      <Selector
        max={cuantas} cosa={['habilidad o herramienta', 'habilidades o herramientas']} elegidos={[...(valor.habilidades ?? []), ...(valor.herramientas ?? [])]} sinDetalle
        onCambio={(ids) => onCambio({ ...valor, habilidades: ids.filter(esHab) as Habilidad[], herramientas: ids.filter((x) => !esHab(x)) })}
        piezas={[
          ...(Object.keys(NOMBRE_HAB) as Habilidad[]).map((h) => ({ ...piezaHabilidad(h, yaTiene), grupo: 'Habilidades' })),
          ...HERRAMIENTAS_CONOCIDAS.map((h) => ({ ...piezaHerramienta(h), grupo: 'Herramientas' })),
        ]}
      />
    </Grupo>
  );
}

/** Lo que piden sus notas: herramientas o instrumentos, armas, pericias y una habilidad de una lista. */
export function NotasDeEntrada({ x, valor = {}, onCambio, antes, yaTiene = [] }: Props & { antes?: Personaje; yaTiene?: readonly Habilidad[] }) {
  const notas = x.categoria === 'raza' || x.categoria === 'dote' ? eleccionesDeNotas(x) : {};
  const habs = 'eligeHabilidades' in x && !!x.eligeHabilidades;
  if (!Object.keys(notas).length) return null;
  // La pericia recae en algo que se sepa hacer: al cambiar la habilidad que da la dote, se suelta la que se quedó sin ella
  const deExperto = (v: Eleccion) => (antes ? periciasDeDote(antes, [...(v.habilidades ?? []), ...(v.habilidadesNota ?? [])]) : (Object.keys(NOMBRE_HAB) as Habilidad[]));
  const conHabilidad = (v: Eleccion) => { const vale = deExperto(v); onCambio({ ...v, ...(v.pericias ? { pericias: v.pericias.filter((h) => vale.includes(h)) } : {}) }); };
  const deHerr = herramientasAElegir(notas), instrumentos = deHerr.every((h) => h.startsWith('instrumento'));
  return (
    <>
      {notas.habilidad && !habs && (
        <Grupo titulo="Habilidad">
          <Selector simple max={notas.habilidad.cuantas} cosa={['habilidad', 'habilidades']} elegidos={valor.habilidadesNota ?? []} onCambio={(v) => conHabilidad({ ...valor, habilidadesNota: v as Habilidad[] })} piezas={notas.habilidad.de.map((h) => piezaHabilidad(h, yaTiene))} />
        </Grupo>
      )}
      {!!notas.pericias && (
        <Grupo titulo="Pericia" nota="Tu bonificador por competencia cuenta doble en ella. Solo en una habilidad que ya sepas.">
          <Selector simple max={notas.pericias} cosa={['pericia', 'pericias']} elegidos={valor.pericias ?? []} onCambio={(v) => onCambio({ ...valor, pericias: v as Habilidad[] })} piezas={deExperto(valor).map((h) => piezaHabilidad(h, []))} />
        </Grupo>
      )}
      {!!notas.herramientas && (
        <Grupo titulo={instrumentos ? 'Instrumentos musicales' : 'Herramientas'}>
          <Selector
            max={notas.herramientas} cosa={instrumentos ? ['instrumento', 'instrumentos'] : ['herramienta', 'herramientas']} sinDetalle
            elegidos={valor.herramientas ?? []} onCambio={(herramientas) => onCambio({ ...valor, herramientas })} piezas={deHerr.map(piezaHerramienta)}
          />
        </Grupo>
      )}
      {!!notas.armas && (
        <Grupo titulo="Armas">
          <Selector
            max={notas.armas} cosa={['arma', 'armas']} sinDetalle elegidos={valor.armas ?? []} onCambio={(armas) => onCambio({ ...valor, armas })}
            piezas={[...ARMAS].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((a) => ({ id: a.nombre.toLocaleLowerCase('es'), nombre: a.nombre, grupo: a.tipoArma === 'marcial' ? 'Marciales' : 'Sencillas', icono: <IconoOpcion o={{ nombre: a.ingles, arma: a.nombre }} /> }))}
          />
        </Grupo>
      )}
    </>
  );
}

const grupoHerramienta = (h: string) => (h.startsWith('instrumento') ? 'Instrumentos' : h.startsWith('juego de') ? 'Juegos' : 'Herramientas');

/** Las que deja elegir una clase o un trasfondo (herramientasOrigen.ts). `tiene`: las que ya le llegan por otro lado. */
export function ElegirHerramientas({ x, valor, onCambio, tiene = [] }: { x: HerramientasAElegir; valor?: string[]; onCambio: (v: string[]) => void; tiene?: readonly string[] }) {
  const instrumentos = x.de.every((h) => h.startsWith('instrumento'));
  const elegidas = herramientasElegidas(x, valor);
  const conGrupos = new Set(x.de.map(grupoHerramienta)).size > 1;
  return (
    <>
      <Selector
        max={x.cuantas} cosa={instrumentos ? ['instrumento', 'instrumentos'] : ['herramienta', 'herramientas']} sinDetalle
        elegidos={elegidas} onCambio={onCambio}
        piezas={x.de.map((h) => ({ ...piezaHerramienta(h), ...(conGrupos ? { grupo: grupoHerramienta(h) } : {}), ...(tiene.includes(h) ? { aviso: 'Ya la tiene por otro lado' } : {}) }))}
      />
      {elegidas.length < x.cuantas && <p className="cw-falta-eleccion">Si no eliges ahora, podrás {instrumentos ? (x.cuantas === 1 ? 'añadirlo' : 'añadirlos') : x.cuantas === 1 ? 'añadirla' : 'añadirlas'} después al editar el personaje.</p>}
    </>
  );
}
