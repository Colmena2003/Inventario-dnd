// El paso «Tu raza» de la subida: los conjuros y los rasgos que la raza y las dotes desbloquean a ese nivel, y con qué
// característica se lanzan si el personaje aún no lo había dicho. La regla es de avanceRaza.ts.

import { NOMBRE_CAR } from '../../../domain/catalogo';
import type { AvanceOrigen } from '../../../domain/avanceRaza';
import { alternarDeOrigen, conEleccionDeOrigen, eleccionDeOrigen } from '../../../domain/elegirRaza';
import type { DecisionesNivel } from '../../../domain/progresion';
import type { Personaje } from '../../../domain/tipos';
import { useCofre } from '../../../store/cofre';
import { hoja } from '../../../domain/hoja';
import { conSigno } from '../../../domain/reglas';
import { CartasDeRaza } from '../../ElegirDeRaza';
import { IconoRasgo } from '../../glifos';
import { iconoCar } from '../../iconosEleccion';
import { TextoRasgo } from '../../TablasRasgo';
import { Imagen } from '../../Imagen';

export function PasoOrigenNivel({ l, antes, d, onCambio }: { l: AvanceOrigen[]; antes: Personaje; d: DecisionesNivel; onCambio: (d: DecisionesNivel) => void }) {
  const { estado } = useCofre();
  const mod = hoja(estado, antes).mod;
  /** Lo que su raza deja elegir a este nivel; lo que ya tenía sale puesto y no se toca aquí. */
  const elegir = (p: Personaje) => {
    const x = eleccionDeOrigen(conEleccionDeOrigen(p, d.deRaza))?.x, ya = eleccionDeOrigen(p)?.x.elegidas ?? [];
    return x && <CartasDeRaza x={x} ya={(o) => ya.includes(o.nombre)} onElegir={(n) => onCambio({ ...d, deRaza: alternarDeOrigen(p, d.deRaza, n) })} />;
  };
  return (
    <>
      {l.map((x) => (
        <section key={x.id} className="se-parte sn-origen">
          <h4>{x.nombre}</h4>
          {x.elige && elegir(x.elige)}
          {x.car && (
            <div className="sn-origen-car" role="radiogroup" aria-label={`Característica de los conjuros de ${x.nombre}`}>
              <p>¿Con qué lanzas sus conjuros? Vale para todos los de {x.nombre}, también los que lleguen después.</p>
              <div>
                {x.car.de.map((c) => {
                  const on = d.carOrigen?.[x.id] === c;
                  return (
                    <button key={c} type="button" role="radio" aria-checked={on} className={on ? 'on' : ''} onClick={() => onCambio({ ...d, carOrigen: { ...d.carOrigen, [x.id]: c } })}>
                      <img src={iconoCar(c) ?? ''} alt="" /><b>{NOMBRE_CAR[c]}</b><small>{conSigno(mod[c])}</small>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {x.dados.length > 0 && <ul className="sn-medallas">{x.dados.map((r) => <li key={r.nombre}><span>{r.nombre}</span><s>{r.antes}</s><b>{r.ahora}</b></li>)}</ul>}
          {x.conjuros.map(({ x: s, uso }) => (
            <article key={s.id + uso} className="sn-origen-carta">
              <span className="se-ic"><Imagen src={s.iconoUrl} alt="" siFalla={<IconoRasgo h={{ nombre: s.nombre, tipo: 'conjuro' }} />} /></span>
              <div><h5>{s.nombre}<small>{s.conjuro.nivel ? `Conjuro de nivel ${s.conjuro.nivel}` : 'Truco'} · {uso}</small></h5><TextoRasgo texto={s.descripcion} /></div>
            </article>
          ))}
          {x.rasgos.map((r) => (
            <article key={r.nombre + r.texto.slice(0, 20)} className="sn-origen-carta">
              <span className="se-ic"><IconoRasgo h={{ nombre: r.nombre, tipo: 'raza' }} /></span>
              <div><h5>{r.nombre}<small>{r.nuevo ? 'Rasgo nuevo' : 'Mejora'}</small></h5><TextoRasgo texto={r.nuevo ? r.texto.slice(r.nombre.length + 1).trim() : r.texto} /></div>
            </article>
          ))}
        </section>
      ))}
    </>
  );
}
