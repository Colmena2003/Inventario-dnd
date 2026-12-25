// La ficha que va quedando mientras se decide el nivel: el retrato, los números antes y después, y lo que se añade. Los
// números salen de la ficha de verdad (avanceNivel.ts), no de una cuenta aparte.

import { ABREV_CAR, NOMBRE_CAR } from '../../../domain/catalogo';
import { CARS, compararFotos, type FotoPersonaje } from '../../../domain/avanceNivel';
import { conSigno } from '../../../domain/reglas';
import type { Personaje } from '../../../domain/tipos';
import { iconoBg3Archivo } from '../../iconosBg3';
import { iconoCar } from '../../iconosEleccion';
import type { Elegido } from './elegido';
import { Imagen } from '../../Imagen';

export function Retrato({ p }: { p: Personaje }) {
  const url = p.imagenUrl ?? p.tokenUrl;
  return <div className="sn-retrato"><Imagen src={url} alt="" draggable={false} siFalla={<span aria-hidden>{p.nombre.charAt(0)}</span>} /></div>;
}

const ICONO_NUMERO: [RegExp, string][] = [
  [/^pv$/, 'hp'], [/^ca$/, 'armour-class'], [/^competencia$/, 'proficiency'], [/^cd$|^ataque$/, 'potent-spellcasting'], [/^pacto/, 'warlock-spell-slot'], [/^esp:/, 'spell-slot'], [/^salv:/, 'shield-spell'],
];
const iconoNumero = (clave: string) => (clave.startsWith('car:') ? iconoCar(clave.slice(4) as (typeof CARS)[number]) : iconoBg3Archivo(ICONO_NUMERO.find(([re]) => re.test(clave))?.[1] ?? 'generic-feature'));

/** Los números que cambian, de más a menos importantes: icono, qué es, antes y ahora. */
export function Numeros({ a, b, sin = [], solo }: { a: FotoPersonaje; b: FotoPersonaje; sin?: string[]; /** Solo los que empiecen así. */ solo?: string[] }) {
  const empieza = (l: string[], clave: string) => l.some((s) => clave.startsWith(s));
  const l = compararFotos(a, b).filter((x) => !empieza(sin, x.clave) && (!solo || empieza(solo, x.clave)));
  if (!l.length) return null;
  return (
    <ul className="sn-numeros">
      {l.map((x) => (
        <li key={x.clave} className={x.sube ? 'sube' : 'baja'}>
          <img src={iconoNumero(x.clave) ?? ''} alt="" /><span>{x.que}</span><s>{x.antes}</s><b key={x.ahora}>{x.ahora}</b>
        </li>
      ))}
    </ul>
  );
}

export function Vista({ p, a, b, anade, quita = [] }: { p: Personaje; a: FotoPersonaje; b: FotoPersonaje; anade: Elegido[]; quita?: Elegido[] }) {
  return (
    <aside className="sn-vista" aria-label="Cómo queda la ficha">
      <header>
        <Retrato p={p} />
        <div><h3>{p.nombre}</h3><p className="sn-salto">{a.nivel !== b.nivel && <><s>{a.nivel}</s><i aria-hidden /></>}<b key={b.nivel}>{b.nivel}</b><small>nivel</small></p></div>
      </header>
      <div className="sn-cars">
        {CARS.map((c) => {
          const cambia = b.car[c] - a.car[c];
          return <div key={c} className={cambia > 0 ? 'sube' : cambia < 0 ? 'baja' : ''} title={NOMBRE_CAR[c]}><img src={iconoCar(c) ?? ''} alt="" /><small>{ABREV_CAR[c]}</small><b key={b.car[c]}>{b.car[c]}</b><span>{conSigno(b.mod[c])}</span></div>;
        })}
      </div>
      <div className="sn-vista-cuerpo">
        <Numeros a={a} b={b} sin={['car:']} />
        {anade.length > 0 && <><h4>Se añade a la ficha</h4><ul className="sn-anade">{anade.map((x) => <li key={x.id}><span className="se-ic">{x.icono}</span><span>{x.nombre}{x.por && <small>en lugar de {x.por}</small>}</span></li>)}</ul></>}
        {quita.length > 0 && <><h4>Se va de la ficha</h4><ul className="sn-anade fuera">{quita.map((x) => <li key={x.id}><span className="se-ic">{x.icono}</span><span>{x.nombre}</span></li>)}</ul></>}
      </div>
    </aside>
  );
}
