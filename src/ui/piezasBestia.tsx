// Lo que comparten las ventanas que eligen una criatura del compendio para transformarse: Forma salvaje
// (FormaSalvaje.tsx) y los conjuros que transforman (ElegirForma.tsx).

import { Fragment, type ReactNode } from 'react';
import { valorDesafio } from '../domain/bestiario';
import type { EntradaCriatura } from '../domain/compendioCriaturas';
import type { Movimiento5e } from '../domain/tipos';
import { UI } from './iconos';
import { Icono } from './piezas';
import { Imagen } from './Imagen';

export const porDesafio = (a: EntradaCriatura, b: EntradaCriatura) => valorDesafio(b.ficha.desafio) - valorDesafio(a.ficha.desafio) || a.ficha.nombre.localeCompare(b.ficha.nombre);

const MOVIMIENTOS: { id: Movimiento5e; texto: string }[] = [
  { id: 'volar', texto: 'Vuela' }, { id: 'nadar', texto: 'Nada' }, { id: 'trepar', texto: 'Trepa' }, { id: 'excavar', texto: 'Excava' },
];

/** Los filtros por cómo se mueve (uno a la vez). */
export function FiltroMovimiento({ valor, onCambio }: { valor: Movimiento5e | null; onCambio: (m: Movimiento5e | null) => void }) {
  return (
    <div className="chips" role="group" aria-label="Cómo se mueve">
      {MOVIMIENTOS.map((m) => <button key={m.id} type="button" aria-pressed={valor === m.id} className={`chip ${valor === m.id ? 'on' : ''}`} onClick={() => onCambio(valor === m.id ? null : m.id)}>{m.texto}</button>)}
    </div>
  );
}

/** Lo que dice la tarjeta de una bestia en la lista: CA, PV y velocidades (el desafío va en el título del grupo). */
export const datosBestia = (en: EntradaCriatura) =>
  [en.ficha.ca != null ? `CA ${en.ficha.ca}` : '', en.ficha.pv != null ? `${en.ficha.pv} PV` : '', en.ficha.velocidad ?? ''].filter(Boolean).join(' · ');

/** Los rasgos de la bestia (Olfato agudo, Tácticas de manada…), para leerlos antes de elegirla. */
export const rasgosDe = (en: EntradaCriatura) => (en.ficha.habilidades ?? []).filter((x) => x.tipo === 'rasgo' && x.nombre && (x.descripcion || x.detalle));

export function TokenBestia({ ficha, grande }: { ficha: Pick<EntradaCriatura['ficha'], 'tokenUrl'>; grande?: boolean }) {
  return (
    <span className={`fs-token ${grande ? 'grande' : ''}`}>
      <Imagen src={ficha.tokenUrl} alt="" loading="lazy" draggable={false} siFalla={<Icono d={UI.garra} size={grande ? 34 : 26} />} />
    </span>
  );
}

/** Las tarjetas, con un título cada vez que cambia el desafío. */
export const enGrupos = (xs: EntradaCriatura[], tarjeta: (en: EntradaCriatura) => ReactNode): ReactNode => xs.some((x) => x.ficha.desafio) ? xs.map((en, i) => (
  <Fragment key={en.clave}>
    {(i === 0 || xs[i - 1].ficha.desafio !== en.ficha.desafio) && <li className="fs-grupo" role="presentation">{en.ficha.desafio ? `Desafío ${en.ficha.desafio}` : 'Sin desafío'}</li>}
    {tarjeta(en)}
  </Fragment>
)) : xs.map((en) => <Fragment key={en.clave}>{tarjeta(en)}</Fragment>);
