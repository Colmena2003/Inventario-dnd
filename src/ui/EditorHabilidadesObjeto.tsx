// Las habilidades de un objeto, una a una, como los rasgos de un personaje: cada una se ve como en la tarjeta del objeto
// y se añade, edita, borra o cambia de sitio aquí mismo. Lo usan «Ver ficha» (guarda al momento) y el editor de
// objetos (guarda con el resto del objeto). Los campos son los de cualquier rasgo (CamposHabilidad) más los del objeto:
// alcance, objetivo, área, duración, requisito, el conjuro que lanza y si gasta cargas del objeto o tiene usos propios.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { mecanicaDe } from '../domain/habilidades';
import { HABILIDADES_OBJETO_MAX, habilidadDeTexto, limpiarHabilidadObjeto, nuevaHabilidadObjeto, validarHabilidadObjeto } from '../domain/habilidadesObjeto';
import { hoja } from '../domain/hoja';
import { bonosDeHoja } from '../domain/lanzamiento';
import type { HabilidadObjeto, Objeto, Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { Glifo } from './glifos';
import { CamposHabilidad } from './Habilidades';
import { UI } from './iconos';
import { Icono } from './piezas';
import { EfectosLibres, HabilidadVista } from './TarjetaObjeto';
import { EntradaNumero } from './EntradaNumero';

const RECARGAS = ['', 'Al amanecer', 'Descanso corto', 'Descanso largo'];

type Props = {
  o: Partial<Objeto>;
  lista: HabilidadObjeto[];
  /** Guarda la lista entera (y, al pasar el texto libre a una habilidad, lo borra a la vez); devuelve el motivo si no se ha podido. */
  onLista: (l: HabilidadObjeto[], sinTextoLibre?: boolean) => string | null;
  /** Quien lo lleva: sus bonos de conjuro para la CD y el ataque. */
  p?: Personaje;
  /** Si no se puede editar (no es tuyo, o es una vista de solo lectura): se ven sin botones. */
  soloVer?: boolean;
  /** El texto libre de «Efectos» de antes, con el botón para pasarlo a habilidades. */
  textoLibre?: string;
};

export function EditorHabilidadesObjeto({ o, lista, onLista, p, soloVer, textoLibre }: Props) {
  const { estado } = useCofre();
  const bonos = p ? bonosDeHoja(hoja(estado, p)) : {};
  const [abierta, setAbierta] = useState<string | null>(null);
  const [borrar, setBorrar] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const guardarLista = (l: HabilidadObjeto[], sinTextoLibre?: boolean) => { const m = onLista(l, sinTextoLibre); setError(m); return m; };
  const mover = (i: number, d: -1 | 1) => {
    const l = [...lista];
    [l[i], l[i + d]] = [l[i + d], l[i]];
    guardarLista(l);
  };
  const convertir = () => {
    if (!textoLibre?.trim()) return;
    const h = habilidadDeTexto(textoLibre, o.nombre ?? '');
    if (guardarLista([...lista, h], true)) return;
    setAbierta(h.id);
  };

  return (
    <section className="to-bloque to-habs">
      <h4 className="to-bloque-t"><Glifo id="especial" tam={16} color="#d9c08a" />{lista.length === 1 ? 'Habilidad' : 'Habilidades'}</h4>
      {lista.map((h, i) => abierta === h.id ? (
        <FormHabilidad key={h.id} o={o} h={h} p={p} nueva={false}
          onCancelar={() => setAbierta(null)}
          onGuardar={(x) => (guardarLista(lista.map((y) => (y.id === x.id ? x : y))) ? 'x' : (setAbierta(null), null))} />
      ) : (
        <HabilidadVista key={h.id} h={h} o={o} bonos={bonos} acciones={soloVer ? undefined : (
          <span className="to-hab-botones">
            {borrar === h.id ? (
              <>
                <span>¿Borrar?</span>
                <button type="button" className="hab-mini peligro" onClick={() => { setBorrar(null); guardarLista(lista.filter((y) => y.id !== h.id)); }}>Sí</button>
                <button type="button" className="hab-mini" onClick={() => setBorrar(null)}>No</button>
              </>
            ) : (
              <>
                <button type="button" className="hab-mini" aria-label={`Editar ${h.nombre}`} title="Editar" onClick={() => { setBorrar(null); setAbierta(h.id); }}><Icono d={UI.lapiz} size={12} /></button>
                <button type="button" className="hab-mini" aria-label="Subir" title="Subir" disabled={i === 0} onClick={() => mover(i, -1)}>↑</button>
                <button type="button" className="hab-mini" aria-label="Bajar" title="Bajar" disabled={i === lista.length - 1} onClick={() => mover(i, 1)}>↓</button>
                <button type="button" className="hab-mini peligro" aria-label={`Borrar ${h.nombre}`} title="Borrar" onClick={() => setBorrar(h.id)}><Icono d={UI.papelera} size={12} /></button>
              </>
            )}
          </span>
        )} />
      ))}
      {abierta === 'nueva' && (
        <FormHabilidad o={o} h={nuevaHabilidadObjeto()} p={p} nueva
          onCancelar={() => setAbierta(null)}
          onGuardar={(x) => (guardarLista([...lista, x]) ? 'x' : (setAbierta(null), null))} />
      )}
      {textoLibre?.trim() && (
        <div className="to-libre-cont">
          <EfectosLibres texto={textoLibre} conOtras={lista.length > 0} />
          {!soloVer && (
            <button type="button" className="hab-mini" onClick={convertir} title="Lo pasa a una habilidad con su nombre, su coste y su texto, que luego puedes completar">
              <Icono d={UI.mas} size={12} />Pasarlo a una habilidad
            </button>
          )}
        </div>
      )}
      {!lista.length && !textoLibre?.trim() && abierta !== 'nueva' && (
        <p className="to-vacio">{soloVer ? 'No tiene habilidades.' : 'Sin habilidades todavía: añade lo que hace, cada cosa por separado (un ataque especial, un poder con cargas, un conjuro que lanza…).'}</p>
      )}
      {error && <p className="ed-error" role="alert">{error}</p>}
      {!soloVer && abierta !== 'nueva' && lista.length < HABILIDADES_OBJETO_MAX && (
        <button type="button" className="hab-mini to-hab-nueva" onClick={() => { setBorrar(null); setAbierta('nueva'); }}><Icono d={UI.mas} size={12} />Añadir habilidad</button>
      )}
    </section>
  );
}

/** El formulario de una habilidad: los campos de un rasgo y, debajo, los del objeto. */
function FormHabilidad({ o, h, p, nueva, onGuardar, onCancelar }: {
  o: Partial<Objeto>; h: HabilidadObjeto; p?: Personaje; nueva: boolean; onGuardar: (h: HabilidadObjeto) => string | null; onCancelar: () => void;
}) {
  const [b, setB] = useState<HabilidadObjeto>(() => ({ ...h, mecanica: mecanicaDe(h) }));
  const [error, setError] = useState<string | null>(null);
  const [preparando, setPreparando] = useState(false);
  const nombre = useRef<HTMLInputElement>(null);
  useEffect(() => { nombre.current?.focus(); }, []);
  const cambiar = (c: Partial<HabilidadObjeto>) => { setError(null); setB((x) => ({ ...x, ...c })); };
  const conCargas = !!o.cargasMax;
  const gasta = b.cargas != null;
  const conjuros = (o.conjuros ?? []).map((c) => c.hechizo.nombre).filter(Boolean);

  const guardar = () => {
    if (preparando) return;
    const limpia = limpiarHabilidadObjeto({ ...b, tiradas: (b.mecanica ?? 'texto') === 'texto' ? undefined : b.tiradas ?? [] });
    if (limpia.usosMax != null && limpia.usos == null) limpia.usos = limpia.usosMax;
    const m = validarHabilidadObjeto(limpia);
    if (m) { setError(m); return; }
    const e = onGuardar(limpia);
    if (e) setError(e);
  };
  const campo = (label: string, hijo: ReactNode, ancho = 1) => (
    <label className="hab-campo" style={{ gridColumn: `span ${ancho}` }}><span>{label}</span>{hijo}</label>
  );

  return (
    // Sin <form>: en el editor de objetos iría dentro del suyo. Intro en un campo guarda la habilidad, no el objeto.
    <div role="group" aria-label={nueva ? 'Nueva habilidad' : `Editar ${h.nombre}`} className="hab-editor to-hab-form" onKeyDown={(e) => {
      if (e.key === 'Escape') { e.stopPropagation(); onCancelar(); }
      else if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') { e.preventDefault(); guardar(); }
    }}>
      <CamposHabilidad p={p} b={b} cambiar={cambiar} nombreRef={nombre} sinConjuro objeto onPreparandoImagen={setPreparando} />
      <span className="hab-sub" style={{ gridColumn: 'span 2' }}>Alcance y duración (opcional)</span>
      {campo('Alcance', <input value={b.alcance ?? ''} maxLength={60} placeholder="60 pies, toque, uno mismo…" onChange={(e) => cambiar({ alcance: e.target.value })} />)}
      {campo('Objetivo', <input value={b.objetivo ?? ''} maxLength={80} placeholder="Una criatura que veas…" onChange={(e) => cambiar({ objetivo: e.target.value })} />)}
      {campo('Área', <input value={b.area ?? ''} maxLength={60} placeholder="Cono de 15 pies…" onChange={(e) => cambiar({ area: e.target.value })} />)}
      {campo('Duración', <input value={b.duracion ?? ''} maxLength={60} placeholder="1 minuto, hasta tu próximo turno…" onChange={(e) => cambiar({ duracion: e.target.value })} />)}
      {campo('Requisito o cuándo se activa', <input value={b.requisito ?? ''} maxLength={120} placeholder="Solo sintonizado, al recibir un crítico, de noche…" onChange={(e) => cambiar({ requisito: e.target.value })} />, 2)}
      {campo('Lanza el conjuro', (
        <>
          <input value={b.conjuroAsociado ?? ''} maxLength={80} list={`hab-conj-${b.id}`} placeholder="Bola de fuego… (vacío si no lanza ninguno)" onChange={(e) => cambiar({ conjuroAsociado: e.target.value })} />
          {conjuros.length > 0 && <datalist id={`hab-conj-${b.id}`}>{conjuros.map((c) => <option key={c} value={c} />)}</datalist>}
        </>
      ), 2)}
      <div className="hab-campo" style={{ gridColumn: 'span 2' }}>
        <span>Usos</span>
        {conCargas && (
          <div className="hab-chips">
            <button type="button" className={`chip ${!gasta ? 'on' : ''}`} aria-pressed={!gasta} onClick={() => cambiar({ cargas: undefined })}>Usos propios</button>
            <button type="button" className={`chip ${gasta ? 'on' : ''}`} aria-pressed={gasta} onClick={() => cambiar({ cargas: b.cargas ?? 1 })}>Gasta cargas del objeto ({o.cargasMax})</button>
          </div>
        )}
      </div>
      {gasta ? (
        campo('Cargas que gasta', <EntradaNumero min={1} max={50} value={b.cargas ?? ''} onChange={(e) => cambiar({ cargas: e.target.value === '' ? 1 : Math.floor(Number(e.target.value)) })} />)
      ) : (
        <>
          {campo('Veces (opcional)', <EntradaNumero min={1} max={99} value={b.usosMax ?? ''} placeholder="Sin límite" onChange={(e) => cambiar({ usosMax: e.target.value === '' ? undefined : Math.floor(Number(e.target.value)), usos: undefined })} />)}
          {campo('Vuelven con', (
            <select value={b.recarga ?? ''} disabled={b.usosMax == null} onChange={(e) => cambiar({ recarga: e.target.value || undefined })}>
              {RECARGAS.map((r) => <option key={r} value={r}>{r || 'No vuelven solos'}</option>)}
            </select>
          ))}
        </>
      )}
      {error && <p className="ed-error" role="alert" style={{ gridColumn: 'span 2' }}>{error}</p>}
      <div className="hab-acciones">
        <span style={{ flex: 1 }} />
        <button type="button" className="hab-mini" onClick={onCancelar}>Cancelar</button>
        <button type="button" disabled={preparando} className="hab-mini on" onClick={guardar}>{nueva ? 'Añadir' : 'Guardar'}</button>
      </div>
    </div>
  );
}
