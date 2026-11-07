// Piezas del editor para el combate, las mismas en armas (EditorObjeto), rasgos (Habilidades) y conjuros
// (EditorConjuro): el rango de crítico, cómo es el daño de un crítico, la ventaja o desventaja que lleva siempre
// un ataque y la lista de efectos que lo acompañan (efectosAtaque.ts), con una vista previa de lo que saldrá.

import { useState, type CSSProperties } from 'react';
import { DEF_CONDICIONES } from '../domain/condiciones';
import { TIPOS_DANO } from '../domain/catalogo';
import { CASEROS, formulaCritica, MODOS_CRITICO, parsearFormula, RANGOS_CRITICO, textoRango, type CritDano, type Modo } from '../domain/dados';
import { DISPAROS, EFECTOS_MAX, nuevoEfecto, TIPOS_EFECTO, textoDisparo, textoTipoEfecto, validarEfecto } from '../domain/efectosAtaque';
import { CARACTERISTICAS_SALV } from '../domain/habilidades';
import type { Caracteristica, EfectoAtaque } from '../domain/tipos';
import { UI } from './iconos';
import { Icono } from './piezas';

const MODOS: { id: Modo | 'normal'; texto: string; ayuda: string }[] = [
  { id: 'normal', texto: 'Normal', ayuda: 'Un d20 (más lo que diga la hoja)' },
  { id: 'ventaja', texto: 'Ventaja', ayuda: 'Siempre con ventaja: dos d20 y el más alto' },
  { id: 'desventaja', texto: 'Desventaja', ayuda: 'Siempre con desventaja: dos d20 y el más bajo' },
];

/** La ventaja o desventaja que lleva siempre una tirada de d20. Se combina con la de la hoja; si chocan, se anulan. */
export function SelectorModoFijo({ valor, onCambio, etiqueta = 'Tirada' }: { valor?: Modo; onCambio: (m: Modo | undefined) => void; etiqueta?: string }) {
  return (
    <div className="cmb-modo" role="radiogroup" aria-label={`${etiqueta}: ventaja o desventaja predeterminada`}>
      {MODOS.map((m) => {
        const on = (valor ?? 'normal') === m.id;
        return (
          <button key={m.id} type="button" role="radio" aria-checked={on} className={`${m.id} ${on ? 'on' : ''}`} title={m.ayuda} onClick={() => onCambio(m.id === 'normal' ? undefined : m.id)}>
            {m.texto}
          </button>
        );
      })}
    </div>
  );
}

/** Desde qué número natural del d20 es crítico. */
export function SelectorRango({ valor, onCambio }: { valor?: number; onCambio: (n: number | undefined) => void }) {
  const v = valor ?? 20;
  return (
    <div className="cmb-rango" role="radiogroup" aria-label="Rango de crítico">
      {RANGOS_CRITICO.map((n) => (
        <button key={n} type="button" role="radio" aria-checked={v === n} className={v === n ? 'on' : ''} title={`Crítico con ${textoRango(n)} natural`} onClick={() => onCambio(n === 20 ? undefined : n)}>
          {textoRango(n)}
        </button>
      ))}
    </div>
  );
}

/** Cómo es el daño de un crítico, con lo que saldría a partir de `base` («2d4» → «5d4»). */
export function SelectorCritico({ valor, onCambio, base }: { valor?: CritDano; onCambio: (c: CritDano | undefined) => void; base?: string }) {
  const modo = valor?.modo ?? 'doblar';
  const formula = valor?.formula ?? '';
  const mal = modo === 'extra' && !!formula && !parsearFormula(formula, CASEROS);
  const elegir = (m: CritDano['modo']) => onCambio(m === 'doblar' ? undefined : { modo: m, ...(m === 'extra' ? { formula: formula || (base ?? '') } : {}) });
  const vista = base && parsearFormula(base, CASEROS) && !mal ? formulaCritica(base, valor) : null;
  return (
    <div className="cmb-critico">
      <div className="cmb-modo" role="radiogroup" aria-label="Daño del crítico">
        {MODOS_CRITICO.map((m) => (
          <button key={m.id} type="button" role="radio" aria-checked={modo === m.id} className={modo === m.id ? 'on' : ''} title={m.ayuda} onClick={() => elegir(m.id)}>{m.texto}</button>
        ))}
      </div>
      {modo === 'extra' && (
        <label className="cmb-critico-extra">
          <span>+</span>
          <input value={formula} placeholder="3d4" aria-label="Dados que suma el crítico" aria-invalid={mal} onChange={(e) => onCambio({ modo: 'extra', formula: e.target.value.replace(/\s+/g, '') })} />
        </label>
      )}
      {vista && <span className="cmb-vista" title="Lo que se tira en un crítico">{base} → <b>{vista}</b></span>}
    </div>
  );
}

const CONDICIONES = DEF_CONDICIONES.map((c) => c.nombre);
const ICONO: Record<EfectoAtaque['tipo'], string> = { dano: '✦', curacion: '✚', salvacion: '⛨', condicion: '◈', otro: '✧' };
const COLOR: Record<EfectoAtaque['tipo'], string> = { dano: '#e2a14a', curacion: '#9cc95e', salvacion: '#e0534d', condicion: '#b874ff', otro: '#8fc3ff' };

/** Una línea que resume el efecto: «Al impactar · 1d6 veneno · CON CD 13». */
function resumen(ef: EfectoAtaque, cdConjuros?: number) {
  const s = ef.salvacion;
  const cd = s ? (s.cdConjuros ? cdConjuros ?? 'conjuros' : s.cd) : null;
  return [textoDisparo(ef.disparo), ef.formula && `${ef.formula}${ef.etiqueta ? ` ${ef.etiqueta}` : ''}`, ef.condicion, s && `${s.car.toUpperCase()} CD ${cd ?? '?'}`].filter(Boolean).join(' · ');
}

/**
 * La lista de efectos de un arma, rasgo o conjuro. Cada uno se despliega para editarlo; plegado, enseña de un vistazo
 * cuándo salta y qué hace.
 */
export function EditorEfectos({ lista, onCambio, cdConjuros, ayuda }: { lista?: EfectoAtaque[]; onCambio: (l: EfectoAtaque[] | undefined) => void; cdConjuros?: number; ayuda?: string }) {
  const l = lista ?? [];
  const [abierto, setAbierto] = useState<string | null>(null);
  const fijar = (id: string, c: Partial<EfectoAtaque>) => onCambio(l.map((x) => (x.id === id ? { ...x, ...c } : x)));
  const quitar = (id: string) => { const r = l.filter((x) => x.id !== id); onCambio(r.length ? r : undefined); };
  const anadir = () => { const ef = nuevoEfecto(); onCambio([...l, ef]); setAbierto(ef.id); };
  return (
    <div className="cmb-efectos">
      {ayuda && <p className="cmb-ayuda">{ayuda}</p>}
      {l.map((ef) => {
        const on = abierto === ef.id;
        const error = validarEfecto(ef);
        return (
          <div key={ef.id} className={`cmb-ef ${on ? 'abierto' : ''} ${error ? 'mal' : ''}`} style={{ '--e': COLOR[ef.tipo] } as CSSProperties}>
            <div className="cmb-ef-cab">
              <button type="button" className="cmb-ef-plegar" aria-expanded={on} onClick={() => setAbierto(on ? null : ef.id)}>
                <span className="cmb-ef-ic" aria-hidden="true">{ICONO[ef.tipo]}</span>
                <span className="cmb-ef-txt"><b>{ef.nombre || 'Efecto sin nombre'}</b><small>{textoTipoEfecto(ef.tipo)} · {resumen(ef, cdConjuros)}</small></span>
                <i aria-hidden="true">{on ? '▾' : '▸'}</i>
              </button>
              <button type="button" className="ibtn" aria-label={`Quitar ${ef.nombre || 'el efecto'}`} title="Quitar" onClick={() => quitar(ef.id)}><Icono d={UI.cruz} /></button>
            </div>
            {on && <CuerpoEfecto ef={ef} fijar={(c) => fijar(ef.id, c)} cdConjuros={cdConjuros} />}
            {on && error && <p className="cmb-error" role="alert">{error}</p>}
          </div>
        );
      })}
      {l.length < EFECTOS_MAX && (
        <button type="button" className="chip anadir-fila" onClick={anadir}><Icono d={UI.mas} size={13} />Añadir efecto</button>
      )}
    </div>
  );
}

function CuerpoEfecto({ ef, fijar, cdConjuros }: { ef: EfectoAtaque; fijar: (c: Partial<EfectoAtaque>) => void; cdConjuros?: number }) {
  const s = ef.salvacion;
  const fijarS = (c: Partial<NonNullable<EfectoAtaque['salvacion']>>) => fijar({ salvacion: { car: 'con', cd: cdConjuros ?? 13, ...s, ...c } });
  const conSalv = ef.tipo === 'salvacion' || (ef.tipo === 'condicion' && !!s);
  const elegirTipo = (tipo: EfectoAtaque['tipo']) => {
    const c: Partial<EfectoAtaque> = { tipo };
    if (tipo === 'salvacion' && !s) c.salvacion = { car: 'con', ...(cdConjuros != null ? { cdConjuros: true } : { cd: 13 }) };
    if (tipo === 'condicion' && !ef.condicion) c.condicion = 'Derribado';
    if ((tipo === 'dano' || tipo === 'curacion') && !ef.formula) c.formula = '1d6';
    fijar(c);
  };
  return (
    <div className="cmb-ef-cuerpo">
      <label className="cmb-campo ancho">
        <span>Nombre</span>
        <input value={ef.nombre} maxLength={60} placeholder="Veneno de la hoja, Golpe derribador…" onChange={(e) => fijar({ nombre: e.target.value })} />
      </label>
      <div className="cmb-campo ancho">
        <span>Qué hace</span>
        <div className="cmb-modo" role="radiogroup" aria-label="Tipo de efecto">
          {TIPOS_EFECTO.map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={ef.tipo === t.id} className={ef.tipo === t.id ? 'on' : ''} onClick={() => elegirTipo(t.id)}>{ICONO[t.id]} {t.texto}</button>
          ))}
        </div>
      </div>
      <div className="cmb-campo ancho">
        <span>Cuándo</span>
        <div className="cmb-modo" role="radiogroup" aria-label="Cuándo se activa">
          {DISPAROS.map((d) => (
            <button key={d.id} type="button" role="radio" aria-checked={ef.disparo === d.id} className={ef.disparo === d.id ? 'on' : ''} title={d.ayuda} onClick={() => fijar({ disparo: d.id })}>{d.texto}</button>
          ))}
        </div>
      </div>
      {ef.tipo !== 'condicion' && (
        <>
          <label className="cmb-campo">
            <span>{ef.tipo === 'salvacion' ? 'Daño (opcional)' : ef.tipo === 'otro' ? 'Dados (opcional)' : 'Dados'}</span>
            <input value={ef.formula ?? ''} placeholder={ef.tipo === 'curacion' ? '2d4+2' : '1d6'} aria-invalid={!!ef.formula && !parsearFormula(ef.formula, CASEROS)} onChange={(e) => fijar({ formula: e.target.value.replace(/\s+/g, '') || undefined })} />
          </label>
          {ef.tipo !== 'curacion' && (
            <label className="cmb-campo">
              <span>Tipo de daño o nota</span>
              <input list="cmb-danos" value={ef.etiqueta ?? ''} placeholder="veneno" onChange={(e) => fijar({ etiqueta: e.target.value || undefined })} />
              <datalist id="cmb-danos">{TIPOS_DANO.map((d) => <option key={d} value={d} />)}</datalist>
            </label>
          )}
        </>
      )}
      {ef.tipo === 'dano' && (
        <div className="cmb-campo ancho">
          <span>Si el ataque es crítico</span>
          <SelectorCritico valor={ef.critDano} base={ef.formula} onCambio={(critDano) => fijar({ critDano })} />
        </div>
      )}
      {ef.tipo === 'condicion' && (
        <>
          <label className="cmb-campo">
            <span>Condición</span>
            <input list="cmb-condiciones" value={ef.condicion ?? ''} placeholder="Derribado" onChange={(e) => fijar({ condicion: e.target.value })} />
            <datalist id="cmb-condiciones">{CONDICIONES.map((c) => <option key={c} value={c} />)}</datalist>
          </label>
          <label className="cmb-check">
            <input type="checkbox" checked={!!s} onChange={(e) => fijar({ salvacion: e.target.checked ? { car: 'fue', ...(cdConjuros != null ? { cdConjuros: true } : { cd: 13 }) } : undefined })} />
            Se evita con una salvación
          </label>
        </>
      )}
      {conSalv && s && (
        <div className="cmb-salv">
          <div className="cmb-modo" role="radiogroup" aria-label="Característica de la salvación">
            {CARACTERISTICAS_SALV.map((x) => (
              <button key={x.id} type="button" role="radio" aria-checked={s.car === x.id} className={s.car === x.id ? 'on' : ''} title={x.texto} onClick={() => fijarS({ car: x.id as Caracteristica })}>{x.id.toUpperCase()}</button>
            ))}
          </div>
          <label className="cmb-campo corto">
            <span>CD</span>
            <input type="number" min={1} max={40} disabled={!!s.cdConjuros} value={s.cdConjuros ? cdConjuros ?? '' : s.cd ?? ''} onChange={(e) => fijarS({ cd: e.target.value === '' ? undefined : Math.floor(Number(e.target.value)) })} />
          </label>
          <label className="cmb-check" title={cdConjuros == null ? 'Este personaje no lanza conjuros' : undefined}>
            <input type="checkbox" checked={!!s.cdConjuros} disabled={cdConjuros == null && !s.cdConjuros} onChange={(e) => fijarS(e.target.checked ? { cdConjuros: true } : { cdConjuros: undefined, cd: s.cd ?? cdConjuros ?? 13 })} />
            Mi CD de conjuros{cdConjuros != null ? ` (${cdConjuros})` : ''}
          </label>
          {ef.formula && (
            <label className="cmb-check">
              <input type="checkbox" checked={!!s.mitad} onChange={(e) => fijarS({ mitad: e.target.checked || undefined })} />
              Mitad de daño si la supera
            </label>
          )}
          <label className="cmb-campo ancho">
            <span>Si la falla</span>
            <input value={s.alFallar ?? ''} maxLength={160} placeholder="Queda envenenado hasta el final de su siguiente turno" onChange={(e) => fijarS({ alFallar: e.target.value || undefined })} />
          </label>
          <label className="cmb-campo ancho">
            <span>Si la supera</span>
            <input value={s.exito ?? ''} maxLength={160} placeholder="No le afecta" onChange={(e) => fijarS({ exito: e.target.value || undefined })} />
          </label>
        </div>
      )}
      <label className="cmb-campo ancho">
        <span>Descripción</span>
        <textarea rows={2} maxLength={600} value={ef.descripcion ?? ''} placeholder="Lo que se lee en el registro" onChange={(e) => fijar({ descripcion: e.target.value || undefined })} />
      </label>
    </div>
  );
}
