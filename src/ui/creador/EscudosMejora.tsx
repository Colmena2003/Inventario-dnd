// Repartir puntos de característica: seis escudos como los de la ficha, con la gema de cada punto que queda por poner. Al
// pulsar uno sube, y enseña a qué valor y a qué modificador llega. Lo usan la mejora de los niveles 4, 8, 12…, las dotes que
// suben una característica y lo que reparten las razas.

import { useId, type CSSProperties } from 'react';
import { NOMBRE_CAR, ABREV_CAR } from '../../domain/catalogo';
import { cabenEn, CARS } from '../../domain/avanceNivel';
import type { EleccionCaracteristica } from '../../domain/compendio';
import { conSigno, modificador } from '../../domain/reglas';
import type { Caracteristica } from '../../domain/tipos';
import { iconoCar } from '../iconosEleccion';

type Puntos = Partial<Record<Caracteristica, number>>;

/** En qué se nota cada característica al jugar. */
const SIRVE: Record<Caracteristica, string> = {
  fue: 'Golpear y dañar cuerpo a cuerpo, saltar, empujar y cargar peso',
  des: 'Iniciativa, sigilo, CA y armas a distancia o sutiles',
  con: 'Puntos de golpe de todos tus niveles y mantener la concentración',
  int: 'Saber, investigar y la magia del mago y el artífice',
  sab: 'Percibir, resistir la magia mental y la magia del clérigo, el druida y el explorador',
  car: 'Convencer, engañar y la magia del bardo, el brujo, el hechicero y el paladín',
};

export function EscudosMejora({ el, valor = {}, onCambio, propias }: {
  el: EleccionCaracteristica; valor?: Puntos; onCambio: (v: Puntos) => void;
  /** Las características que tiene ahora, sin objetos: con ellas enseña el valor que queda y respeta su tope. */
  propias?: Record<Caracteristica, number>;
}) {
  const id = useId();
  const usados = Object.values(valor).reduce((s, n) => s + (n ?? 0), 0), quedan = el.puntos - usados;
  const tope = el.maxCada ?? el.puntos;
  const cabe = (c: Caracteristica) => Math.min(tope, propias ? cabenEn(el, propias, c) : tope);
  const poner = (c: Caracteristica, n: number) => {
    const r = { ...valor, [c]: n };
    if (!n) delete r[c];
    onCambio(r);
  };
  const sumar = (c: Caracteristica) => {
    const n = valor[c] ?? 0;
    if (n >= cabe(c)) return;
    // Todos los puntos en una (Custom Lineage): pulsar otra los mueve
    if (el.enUna) { if (cabe(c) >= el.puntos) onCambio({ [c]: el.puntos }); return; }
    if (quedan > 0) { poner(c, n + 1); return; }
    // Con un solo punto que repartir, pulsar otra lo mueve
    if (el.puntos === 1) onCambio({ [c]: 1 });
  };
  const suben = CARS.filter((c) => valor[c]);
  return (
    <div className="em">
      <div className="em-gemas" role="status" aria-label={quedan ? `Quedan ${quedan} de ${el.puntos} puntos` : 'Puntos repartidos'}>
        {Array.from({ length: el.puntos }, (_, i) => <i key={i} className={i < quedan ? 'on' : ''} aria-hidden />)}
        <span>{quedan ? `${quedan === 1 ? 'Te queda un punto' : `Te quedan ${quedan} puntos`}: pulsa ${el.opciones.length === 1 ? 'el escudo' : 'un escudo para subirlo'}` : 'Puntos repartidos'}</span>
      </div>
      <div className="em-escudos">
        {CARS.filter((c) => el.opciones.includes(c)).map((c) => {
          const n = valor[c] ?? 0, base = propias?.[c], max = cabe(c), lleno = n >= max || (!quedan && el.puntos > 1);
          const mod = base != null ? modificador(base) : null, nuevo = base != null ? modificador(base + n) : null;
          return (
            <div key={c} className={`em-escudo ${n ? 'on' : ''} ${max === 0 ? 'tope' : ''}`} style={{ '--em-ic': `url("${iconoCar(c)}")` } as CSSProperties}>
              <button type="button" className="em-subir" disabled={lleno} aria-label={`${NOMBRE_CAR[c]}${base != null ? ` ${base + n}, modificador ${conSigno(nuevo!)}` : ''}${n ? `, subida ${n}` : ''}: sumar 1`} title={max === 0 ? `Ya está en ${el.hasta ?? 20}, su tope` : SIRVE[c]} onClick={() => sumar(c)}>
                <svg viewBox="0 0 100 124" preserveAspectRatio="none" aria-hidden="true">
                  <defs><linearGradient id={`${id}${c}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--em-1)" /><stop offset="1" stopColor="var(--em-2)" /></linearGradient></defs>
                  <path d="M2 4 Q26 9 50 2 Q74 9 98 4 L98 78 Q98 103 50 122 Q2 103 2 78 Z" fill={`url(#${id}${c})`} />
                  <path className="em-filo" d="M7 9 Q28 13 50 7 Q72 13 93 9 L93 77 Q93 98 50 116 Q7 98 7 77 Z" />
                </svg>
                <img src={iconoCar(c) ?? ''} alt="" draggable={false} />
                <span className="em-nombre">{ABREV_CAR[c]}</span>
                <b key={n} className="em-valor">{base != null ? base + n : `+${n}`}</b>
                {mod != null && <span className={`em-mod ${nuevo !== mod ? 'sube' : ''}`}>{nuevo !== mod && <s>{conSigno(mod)}</s>}{conSigno(nuevo!)}</span>}
                {max === 0 && <span className="em-max">Tope</span>}
              </button>
              <div className="em-pie">
                {tope > 1 || el.puntos > 1 ? Array.from({ length: Math.max(tope, 1) }, (_, i) => <i key={i} className={i < n ? 'on' : i >= max ? 'no' : ''} aria-hidden />) : null}
                <button type="button" className="em-bajar" disabled={!n} aria-label={`Quitar 1 a ${NOMBRE_CAR[c]}`} onClick={() => poner(c, n - 1)}>−</button>
              </div>
            </div>
          );
        })}
      </div>
      {suben.length > 0 && (
        <ul className="em-notas">
          {suben.map((c) => {
            const a = propias?.[c], sube = a != null && modificador(a + valor[c]!) !== modificador(a);
            return <li key={c}><b>{NOMBRE_CAR[c]}:</b> {SIRVE[c].charAt(0).toLowerCase() + SIRVE[c].slice(1)}{a != null && !sube ? '. Queda en impar: el modificador subirá con el siguiente punto' : ''}.</li>;
          })}
        </ul>
      )}
    </div>
  );
}
