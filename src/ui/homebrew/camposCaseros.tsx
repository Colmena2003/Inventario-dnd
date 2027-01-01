// Los campos del homebrew: una fórmula que enseña cómo sube con el nivel, las casillas de elegir varias cosas y las filas de
// lo que cambia la hoja. Los usan el editor de rasgos y el taller de clases.

import { createContext, useContext, useId, useMemo, useState, type ReactNode } from 'react';
import { ABREV_CAR, CARACTERISTICAS, CONDICIONES, DEF_OBJETIVO, HABILIDADES, OBJETIVOS } from '../../domain/catalogo';
import { contextoDePrueba, deTramos, motivoFormula, tirable, tramosDe } from '../../domain/formulaCasera';
import type { ObjetivoMod } from '../../domain/tipos';
import type { CarCasera, DuracionCasera, EscalaCasera, FormulaCasera, PasivaCasera } from '../../domain/tiposCasero';
import { SelectorDano } from '../danoBg3';
import { CamposDuracion } from '../camposEditor';
import { UI } from '../iconos';
import { iconoCar } from '../iconosEleccion';
import { Icono } from '../piezas';
import { EntradaNumero } from '../EntradaNumero';

/** Las columnas de la tabla de la clase que se está escribiendo: las fórmulas las pueden nombrar. */
export const Escalas = createContext<EscalaCasera[]>([]);
export const deEscalas = (l: EscalaCasera[]) => Object.fromEntries(l.map((x) => [x.clave, x.valor]));

export function Caja({ titulo, ancho = 1, ayuda, children, grupo }: { titulo: string; ancho?: number; ayuda?: string; children: ReactNode; /** Tiene varios controles: no es la etiqueta de uno. */ grupo?: boolean }) {
  const T = grupo ? 'div' : 'label';
  return (
    <T className="hb-campo" style={{ gridColumn: `span ${ancho}` }} {...(grupo ? { role: 'group', 'aria-label': titulo } : {})}>
      <span className="hb-k">{titulo}</span>{children}{ayuda && <small>{ayuda}</small>}
    </T>
  );
}

const BASICAS: [string, string][] = [['pb', 'Bono de competencia'], ['nivel', 'Nivel de la clase'], ['nivel/2', 'La mitad del nivel'], ['nivelpj', 'Nivel del personaje'], ['conj', 'Modificador con el que lanza conjuros']];

/** Cómo queda la fórmula según el nivel: solo donde cambia. */
function Subida({ formula, escalas }: { formula: string; escalas: Record<string, string> }) {
  const l = useMemo(() => {
    const r: { n: number; t: string }[] = [];
    for (let n = 1; n <= 20; n++) { const t = tirable(formula, contextoDePrueba(n, escalas)) ?? '0'; if (r.at(-1)?.t !== t) r.push({ n, t }); }
    return r;
  }, [formula, escalas]);
  const van = l.length <= 5 ? l : [l[0], l[Math.floor(l.length / 3)], l[Math.floor((l.length * 2) / 3)], l.at(-1)!];
  return <span className="hb-subida" title="Con un +3 en todas las características">{van.map((x) => <span key={x.n}><i>nv {x.n}</i>{x.t}</span>)}</span>;
}

/** Una cantidad: «1d8+pb», un número o un valor distinto a partir de ciertos niveles. */
export function CampoFormula({ valor = '', onCambio, numero, titulo, ejemplo }: { valor?: FormulaCasera; onCambio: (v: FormulaCasera) => void; numero?: boolean; titulo: string; ejemplo?: string }) {
  const tabla = useContext(Escalas), escalas = useMemo(() => deEscalas(tabla), [tabla]);
  const [ayuda, setAyuda] = useState(false);
  const id = useId();
  const tramos = tramosDe(valor), partida = valor.includes('|');
  const mal = valor.trim() ? motivoFormula(valor, escalas, numero ? 'numero' : undefined) : null;
  const meter = (t: string) => onCambio(valor.trim() ? `${valor.trim()}+${t}` : t);
  const poner = (i: number, c: Partial<{ desde: number; valor: string }>) => onCambio(deTramos(tramos.map((x, j) => (j === i ? { ...x, ...c } : x))));
  const siguiente = Math.min(20, (tramos.at(-1)?.desde || 1) + 4);
  return (
    <div className={`hb-formula ${mal ? 'mal' : ''}`}>
      {partida ? (
        <ul>
          {tramos.map((x, i) => (
            <li key={i}>
              <span>Desde el nivel</span>
              <EntradaNumero min={1} max={20} disabled={!i} aria-label={`${titulo}: desde qué nivel`} value={Number.isNaN(x.desde) ? '' : x.desde} onChange={(e) => poner(i, { desde: Number(e.target.value) || 1 })} />
              <input aria-label={`${titulo}: cuánto`} value={x.valor} placeholder={ejemplo ?? '1d6'} onChange={(e) => poner(i, { valor: e.target.value.replace(/\|/g, '') })} />
              <button type="button" className="ibtn" aria-label="Quitar este nivel" disabled={!i} onClick={() => onCambio(tramos.length === 2 ? tramos[0].valor : deTramos(tramos.filter((_, j) => j !== i)))}><Icono d={UI.cruz} size={12} /></button>
            </li>
          ))}
        </ul>
      ) : <input id={id} aria-label={titulo} value={valor} placeholder={ejemplo ?? (numero ? '3, pb, nivel/2…' : '1d8+pb')} onChange={(e) => onCambio(e.target.value)} />}
      <div className="hb-formula-pie">
        {mal ? <span className="hb-mal" role="alert">{mal}</span> : valor.trim() ? <Subida formula={valor} escalas={escalas} /> : <span className="hb-subida">Un número, dados o una fórmula</span>}
        <button type="button" className="enlace" onClick={() => onCambio(`${valor.trim() || (numero ? '1' : '1d6')}|${siguiente}:${tramos.at(-1)?.valor || (numero ? '2' : '2d6')}`)} disabled={tramos.length >= 8 || (partida && siguiente <= (tramos.at(-1)?.desde ?? 1))}>{partida ? 'Otro nivel' : 'Cambia por nivel'}</button>
        {!partida && <button type="button" className="enlace" aria-expanded={ayuda} onClick={() => setAyuda(!ayuda)}>Sumar…</button>}
      </div>
      {ayuda && !partida && (
        <div className="hb-fichas">
          {CARACTERISTICAS.map(([k, a, n]) => <button key={k} type="button" title={`Modificador de ${n}`} onClick={() => meter(k)}>{a}</button>)}
          {BASICAS.map(([k, n]) => <button key={k} type="button" title={n} onClick={() => meter(k)}>{n}</button>)}
          {tabla.map((x) => <button key={x.id} type="button" className="suya" title="De la tabla de tu clase" onClick={() => meter(`@${x.clave}`)}>{x.nombre || x.clave}</button>)}
        </div>
      )}
    </div>
  );
}

/** Casillas de elegir una o varias, a la vista. */
export function Casillas<T extends string | number>({ opciones, valor, onCambio, titulo, una }: { opciones: { id: T; nombre: ReactNode; titulo?: string; icono?: ReactNode }[]; valor: readonly T[]; onCambio: (v: T[]) => void; titulo: string; una?: boolean }) {
  return (
    <div className="hb-casillas" role={una ? 'radiogroup' : 'group'} aria-label={titulo}>
      {opciones.map((o) => {
        const on = valor.includes(o.id);
        return (
          <button key={o.id} type="button" title={o.titulo} {...(una ? { role: 'radio', 'aria-checked': on } : { 'aria-pressed': on })} className={on ? 'on' : ''}
            onClick={() => onCambio(una ? [o.id] : on ? valor.filter((x) => x !== o.id) : [...valor, o.id])}>
            {o.icono}{o.nombre}
          </button>
        );
      })}
    </div>
  );
}

export function CasillasCar({ valor, onCambio, titulo, una }: { valor: CarCasera[]; onCambio: (v: CarCasera[]) => void; titulo: string; una?: boolean }) {
  return <Casillas titulo={titulo} una={una} valor={valor} onCambio={onCambio} opciones={CARACTERISTICAS.map(([k, a, n]) => ({ id: k, nombre: a, titulo: n, icono: <img src={iconoCar(k) ?? ''} alt="" /> }))} />;
}

export function SelectorCar({ valor, onCambio, titulo }: { valor: CarCasera; onCambio: (v: CarCasera) => void; titulo: string }) {
  return <select aria-label={titulo} value={valor} onChange={(e) => onCambio(e.target.value as CarCasera)}>{CARACTERISTICAS.map(([k, , n]) => <option key={k} value={k}>{n}</option>)}</select>;
}

export const mayus = (s: string) => s.charAt(0).toLocaleUpperCase('es') + s.slice(1);

export function SelectorCondicion({ valor = '', onCambio, vacio = 'Ninguna', titulo = 'Condición' }: { valor?: string; onCambio: (v: string | undefined) => void; vacio?: string; titulo?: string }) {
  return (
    <select aria-label={titulo} value={valor} onChange={(e) => onCambio(e.target.value || undefined)}>
      <option value="">{vacio}</option>
      {CONDICIONES.map((x) => <option key={x} value={x}>{mayus(x)}</option>)}
    </select>
  );
}

export function Duracion({ valor, onCambio }: { valor: DuracionCasera; onCambio: (d: DuracionCasera) => void }) {
  return <div className="hb-duracion"><CamposDuracion valor={valor} onCambio={(d) => onCambio(d as DuracionCasera)} /></div>;
}

/** En qué tiradas entra sola una ventaja o desventaja. */
const TIRADAS: { id: string; nombre: string }[] = [
  { id: 'ataque', nombre: 'Tus ataques' }, { id: 'iniciativa', nombre: 'Iniciativa' }, { id: 'salv:todas', nombre: 'Todas las salvaciones' },
  ...CARACTERISTICAS.map(([k, , n]) => ({ id: `salv:${k}`, nombre: `Salvación de ${n}` })),
  ...CARACTERISTICAS.map(([k, , n]) => ({ id: `prueba:${k}`, nombre: `Pruebas de ${n}` })),
  ...HABILIDADES.map(([k, n]) => ({ id: `hab:${k}`, nombre: n })),
];
const nombreTirada = (id: string) => TIRADAS.find((x) => x.id === id)?.nombre ?? id;

const alCambiar = (id: string, m: PasivaCasera): PasivaCasera => {
  const c = DEF_OBJETIVO[id as ObjetivoMod].clase, comun = { objetivo: id, ...(m.desde ? { desde: m.desde } : {}) };
  if (id === 'ventaja' || id === 'desventaja') return { ...comun, texto: m.aplicaA ? m.texto : '', aplicaA: m.aplicaA ?? [] };
  if (id === 'caBase') return { ...comun, valor: '10', sumaCars: ['des', 'con'] };
  return { ...comun, ...({ numero: { valor: m.valor ?? '1', ...(m.dado ? { valor: undefined, dado: m.dado } : {}) }, dano: { texto: 'fuego' }, condicion: { texto: 'asustado' }, habilidad: { texto: 'percepcion' }, caracteristica: { texto: 'con' }, texto: { texto: '' }, dado: { valor: '1d6', texto: 'fuego' } } as Record<string, Partial<PasivaCasera>>)[c] };
};

/** Una cosa que cambia en la hoja, con su cantidad por fórmula. */
export function FilaPasiva({ m, onCambio, onQuitar, conNivel }: { m: PasivaCasera; onCambio: (m: PasivaCasera) => void; onQuitar?: () => void; conNivel?: boolean }) {
  const def = DEF_OBJETIVO[m.objetivo as ObjetivoMod];
  const clase = def?.clase ?? 'texto', ventaja = m.objetivo === 'ventaja' || m.objetivo === 'desventaja';
  const poner = (c: Partial<PasivaCasera>) => onCambio({ ...m, ...c });
  return (
    <div className="hb-pasiva">
      <div className="hb-pasiva-fila">
        <select aria-label="Qué cambia" value={m.objetivo} onChange={(e) => onCambio(alCambiar(e.target.value, m))}>
          {OBJETIVOS.map((g) => <optgroup key={g.grupo} label={g.grupo}>{g.items.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}</optgroup>)}
          {!OBJETIVOS.some((g) => g.items.some((d) => d.id === m.objetivo)) && <option value={m.objetivo}>{def?.nombre ?? m.objetivo}</option>}
        </select>
        {def && 'fijable' in def && def.fijable && (
          <select aria-label="Cómo" value={m.fijar ? 'fijar' : 'sumar'} onChange={(e) => poner({ fijar: e.target.value === 'fijar' || undefined })}><option value="sumar">Suma</option><option value="fijar">Pasa a ser al menos</option></select>
        )}
        {clase === 'dano' && <SelectorDano valor={m.texto} onCambio={(texto) => poner({ texto: texto ?? '' })} />}
        {clase === 'condicion' && <SelectorCondicion valor={m.texto} vacio="Elige una" onCambio={(texto) => poner({ texto: texto ?? '' })} />}
        {clase === 'habilidad' && <select aria-label="Habilidad" value={m.texto} onChange={(e) => poner({ texto: e.target.value })}>{HABILIDADES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>}
        {clase === 'caracteristica' && <SelectorCar titulo="Característica" valor={(m.texto ?? 'con') as CarCasera} onCambio={(texto) => poner({ texto })} />}
        {clase === 'dado' && <SelectorDano valor={m.texto} onCambio={(texto) => poner({ texto })} vacio="El del arma" />}
        {clase === 'texto' && <input aria-label="Texto" value={m.texto ?? ''} placeholder={ventaja ? 'Cuándo: contra veneno, al rastrear…' : 'Respiras bajo el agua'} onChange={(e) => poner({ texto: e.target.value })} />}
        {onQuitar && <button type="button" className="ibtn" aria-label="Quitar" onClick={onQuitar}><Icono d={UI.papelera} size={14} /></button>}
      </div>
      {clase === 'numero' && <CampoFormula titulo="Cuánto" valor={m.dado ?? m.valor} onCambio={(v) => poner(/d\s*\d/i.test(v) ? { dado: v, valor: undefined } : { valor: v, dado: undefined })} />}
      {clase === 'dado' && (
        <>
          <CampoFormula titulo="Cuánto daño" valor={m.valor ?? m.dado} onCambio={(valor) => poner({ valor, dado: undefined })} />
          <Caja titulo="Cuándo" ayuda="Vacío: en todos los impactos. Con texto, se marca al tirar el daño."><input value={m.condicion ?? ''} placeholder="Una vez por turno" onChange={(e) => poner({ condicion: e.target.value || undefined })} /></Caja>
        </>
      )}
      {m.objetivo === 'caBase' && (
        <div className="hb-pasiva-fila">
          <CasillasCar titulo="Características que suma" valor={m.sumaCars ?? []} onCambio={(sumaCars) => poner({ sumaCars })} />
          <label className="hb-si"><input type="checkbox" checked={!!m.sinEscudo} onChange={(e) => poner({ sinEscudo: e.target.checked || undefined })} />Solo sin escudo</label>
        </div>
      )}
      {ventaja && (
        <div className="hb-pasiva-fila">
          <select aria-label="Añadir una tirada" value="" onChange={(e) => { const id = e.target.value; poner({ aplicaA: [...new Set([...(m.aplicaA ?? []), id])], ...(m.texto ? {} : { texto: nombreTirada(id) }) }); }}>
            <option value="">{m.aplicaA?.length ? 'Añadir otra tirada…' : 'En qué tirada entra sola…'}</option>
            {TIRADAS.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
          </select>
          <div className="hb-fichas">{(m.aplicaA ?? []).map((x) => <button key={x} type="button" title="Quitar" onClick={() => poner({ aplicaA: m.aplicaA!.filter((y) => y !== x) })}>{nombreTirada(x)} ×</button>)}</div>
        </div>
      )}
      {conNivel && <DesdeNivel valor={m.desde} onCambio={(desde) => poner({ desde })} />}
    </div>
  );
}

/** «Desde el nivel 7»: para lo que un rasgo gana más tarde. */
export function DesdeNivel({ valor, onCambio }: { valor?: number; onCambio: (n: number | undefined) => void }) {
  if (valor == null) return <button type="button" className="hb-desde" onClick={() => onCambio(5)}>Llega más tarde…</button>;
  return (
    <span className="hb-desde">Desde el nivel <EntradaNumero aria-label="Desde qué nivel" min={1} max={20} value={valor} onChange={(e) => onCambio(Math.min(20, Math.max(1, Number(e.target.value) || 1)))} />
      <button type="button" className="enlace" onClick={() => onCambio(undefined)}>quitar</button></span>
  );
}

export const abrev = (l: readonly CarCasera[]) => l.map((k) => ABREV_CAR[k]).join(' o ');
