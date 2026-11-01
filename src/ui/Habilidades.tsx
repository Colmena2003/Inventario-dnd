// Habilidades de un personaje (rasgos, conjuros, cosas caseras) con su texto completo. Cada una se pliega a
// una sola línea; el ojo la manda al registro de partida como tarjeta para que la lea toda la party, y el
// dado tira su fórmula en la mesa 3D. Lo que está plegado o desplegado lo recuerda cada navegador.

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { crearTirada, estiloDe, parsearFormula } from '../domain/dados';
import { COSTES, tarjetaDe, TIPOS_HABILIDAD, validarHabilidad } from '../domain/habilidades';
import { DESCRIPCION_MAX } from '../domain/registro';
import { primerNombre } from '../domain/reglas';
import type { EfectoTirada, HabilidadPj, Personaje, TipoHabilidadPj } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { useChat } from './chatCtx';
import { ICONOS, UI } from './iconos';
import { DADOS } from './iconosJuego';
import { Icono } from './piezas';

export const ICONO_HABILIDAD: Record<TipoHabilidadPj, string> = {
  rasgo: UI.estrella, conjuro: UI.rayo, accion: ICONOS.sword, pasiva: UI.escudoCa, homebrew: UI.engranaje,
};

const CLAVE_ABIERTAS = 'cofre:habilidades-abiertas';
function leerAbiertas(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(CLAVE_ABIERTAS) ?? '[]') as string[]); } catch { return new Set(); }
}
function guardarAbiertas(s: Set<string>) {
  try { localStorage.setItem(CLAVE_ABIERTAS, JSON.stringify([...s].slice(-300))); } catch { /* solo se pierde al recargar */ }
}

/** Plegadas o desplegadas, compartido por todas las listas de este navegador (ficha y panel del registro). */
function useAbiertas() {
  const [abiertas, setAbiertas] = useState(leerAbiertas);
  useEffect(() => {
    const f = () => setAbiertas(leerAbiertas());
    window.addEventListener('cofre:habilidades', f);
    return () => window.removeEventListener('cofre:habilidades', f);
  }, []);
  const fijar = useCallback((ids: string[], abrir: boolean) => {
    const s = leerAbiertas();
    for (const id of ids) { if (abrir) s.add(id); else s.delete(id); }
    guardarAbiertas(s);
    window.dispatchEvent(new Event('cofre:habilidades'));
  }, []);
  return { abiertas, fijar };
}

/** Tira la fórmula de una habilidad como ese personaje y la anota en el registro. */
export function useTirarHabilidad() {
  const { tirarYAnotar } = useCofre();
  const avisar = useAvisar();
  return (p: Personaje | undefined, h: Pick<HabilidadPj, 'nombre' | 'tirada' | 'efectoTirada'>) => {
    const f = h.tirada ? parsearFormula(h.tirada) : null;
    if (!f) { avisar(`${h.nombre}: la tirada no se entiende`, true); return; }
    const sufijo = h.efectoTirada === 'curacion' ? ' · curación' : h.efectoTirada === 'dano' ? ' · daño' : '';
    const t = crearTirada({
      quien: p?.id ?? 'dm', nombre: p ? primerNombre(p.nombre) : 'DM', estilo: estiloDe(p),
      seleccion: f.seleccion, modificador: f.modificador, motivo: `${h.nombre}${sufijo}`.slice(0, 120),
    });
    void tirarYAnotar(t);
  };
}

export function ListaHabilidades({ p, compacta = false }: { p: Personaje; compacta?: boolean }) {
  const lista = p.habilidades ?? [];
  const { abiertas, fijar } = useAbiertas();
  const [editando, setEditando] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const visibles = q.trim() ? lista.filter((h) => `${h.nombre} ${h.descripcion ?? ''} ${h.coste ?? ''}`.toLocaleLowerCase('es').includes(q.trim().toLocaleLowerCase('es'))) : lista;
  const todasAbiertas = lista.length > 0 && lista.every((h) => abiertas.has(h.id));

  return (
    <div className={`habilidades ${compacta ? 'compacta' : ''}`}>
      <div className="hab-cab">
        {!compacta && <h3 className="titulo-sec">Habilidades</h3>}
        <div className="hab-herr">
          {lista.length > 4 && (
            <label className="hab-buscar">
              <Icono d={UI.lupa} size={13} />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar habilidad" aria-label="Buscar habilidad" />
            </label>
          )}
          {lista.length > 1 && (
            <button type="button" className="hab-mini" title={todasAbiertas ? 'Plegar todas' : 'Desplegar todas'} onClick={() => fijar(lista.map((h) => h.id), !todasAbiertas)}>
              {todasAbiertas ? 'Plegar todas' : 'Desplegar todas'}
            </button>
          )}
          <button type="button" className="hab-mini on" onClick={() => setEditando('nueva')}><Icono d={UI.mas} size={12} />Añadir</button>
        </div>
      </div>
      {editando === 'nueva' && <EditorHabilidad p={p} onHecho={(id) => { setEditando(null); if (id) fijar([id], true); }} />}
      <ul className="hab-lista">
        {visibles.map((h, i) => (editando === h.id
          ? <li key={h.id}><EditorHabilidad p={p} h={h} onHecho={() => setEditando(null)} primera={i === 0} ultima={i === lista.length - 1} /></li>
          : <FilaHabilidad key={h.id} p={p} h={h} abierta={abiertas.has(h.id)} onAbrir={(x) => fijar([h.id], x)} onEditar={() => { setEditando(h.id); fijar([h.id], true); }} />))}
        {!lista.length && editando !== 'nueva' && (
          <li className="hab-vacia">
            Sin habilidades. Añade rasgos de clase, conjuros o cosas caseras con su texto completo; con el ojo se enseñan en el registro.
          </li>
        )}
        {lista.length > 0 && !visibles.length && <li className="hab-vacia">Ninguna coincide con «{q}»</li>}
      </ul>
    </div>
  );
}

function FilaHabilidad({ p, h, abierta, onAbrir, onEditar }: {
  p: Personaje; h: HabilidadPj; abierta: boolean; onAbrir: (abrir: boolean) => void; onEditar: () => void;
}) {
  const { escribir, usarHabilidad } = useCofre();
  const avisar = useAvisar();
  const chat = useChat();
  const tirar = useTirarHabilidad();
  const quedan = h.usos ?? h.usosMax;

  const enviar = () => {
    escribir({ tipo: 'habilidad', habilidad: tarjetaDe(h), autor: primerNombre(p.nombre), quien: p.id });
    if (!chat.abierto) chat.abrir('registro');
    avisar(`${h.nombre} enviada al registro`);
  };
  const gastar = (delta: number) => {
    const m = usarHabilidad(p.id, h.id, delta);
    if (m) avisar(`${m}${h.recarga ? ` (vuelve con un ${h.recarga.toLowerCase()})` : ''}`, true);
  };

  return (
    <li className={`hab ${abierta ? 'abierta' : ''}`}>
      <div className="hab-fila">
        <button type="button" className="hab-plegar" aria-expanded={abierta} aria-label={abierta ? `Plegar ${h.nombre}` : `Desplegar ${h.nombre}`} title={abierta ? 'Plegar' : 'Desplegar'} onClick={() => onAbrir(!abierta)}>
          <Icono d={UI.flecha} size={12} />
        </button>
        <span className="hab-ic" title={TIPOS_HABILIDAD.find((t) => t.id === h.tipo)?.texto}><Icono d={ICONO_HABILIDAD[h.tipo ?? 'rasgo']} size={13} /></span>
        <button type="button" className="hab-nombre" onClick={() => onAbrir(!abierta)} title={h.descripcion ? h.descripcion.slice(0, 300) : h.nombre}>
          {h.nombre}
          {h.coste && <small>{h.coste}</small>}
        </button>
        {h.usosMax != null && (
          <button
            type="button" className={`hab-usos ${quedan === 0 ? 'agotado' : ''}`} onClick={() => gastar(-1)} onContextMenu={(e) => { e.preventDefault(); gastar(1); }}
            title={`Clic: gasta un uso · clic derecho: lo devuelve${h.recarga ? ` · vuelve con un ${h.recarga.toLowerCase()}` : ''}`}
            aria-label={`${h.nombre}: ${quedan} de ${h.usosMax} usos`}
          >
            {quedan}/{h.usosMax}
          </button>
        )}
        {h.tirada && (
          <button type="button" className="hab-btn" title={`Tirar ${h.tirada}`} aria-label={`Tirar ${h.tirada} de ${h.nombre}`} onClick={() => tirar(p, h)}>
            <Icono d={DADOS.d20} size={15} />
          </button>
        )}
        <button type="button" className="hab-btn ojo" title="Enseñarla en el registro de partida" aria-label={`Enviar ${h.nombre} al registro`} onClick={enviar}>
          <Icono d={UI.ojo} size={15} />
        </button>
      </div>
      {abierta && (
        <div className="hab-cuerpo">
          {h.descripcion ? <p className="hab-texto">{h.descripcion}</p> : <p className="hab-texto vacio">Sin descripción.</p>}
          <div className="hab-pie">
            {h.tirada && <span>Tira <b>{h.tirada}</b>{h.efectoTirada === 'curacion' ? ' de curación' : h.efectoTirada === 'dano' ? ' de daño' : ''}</span>}
            {h.recarga && <span>Vuelve con un {h.recarga.toLowerCase()}</span>}
            <span style={{ flex: 1 }} />
            <button type="button" className="hab-mini" onClick={onEditar}><Icono d={UI.lapiz} size={12} />Editar</button>
          </div>
        </div>
      )}
    </li>
  );
}

const RECARGAS = ['', 'Descanso corto', 'Descanso largo'];

function EditorHabilidad({ p, h, onHecho, primera, ultima }: { p: Personaje; h?: HabilidadPj; onHecho: (id?: string) => void; primera?: boolean; ultima?: boolean }) {
  const { guardarHabilidad, borrarHabilidad, moverHabilidad } = useCofre();
  const [b, setB] = useState<HabilidadPj>(() => h ?? { id: '', nombre: '', tipo: 'rasgo' });
  const [error, setError] = useState<string | null>(null);
  const [borrar, setBorrar] = useState(false);
  const nombre = useRef<HTMLInputElement>(null);
  useEffect(() => { nombre.current?.focus(); }, []);
  const cambiar = (c: Partial<HabilidadPj>) => { setError(null); setB((x) => ({ ...x, ...c })); };

  const guardar = () => {
    const motivo = validarHabilidad(b);
    if (motivo) { setError(motivo); return; }
    // Una nueva lleva su id desde aquí para poder desplegarla al crearla
    const id = b.id || `h-${crypto.randomUUID().slice(0, 8)}`;
    const m = guardarHabilidad(p.id, { ...b, id });
    if (m) { setError(m); return; }
    onHecho(id);
  };
  const campo = (label: string, hijo: ReactNode, ancho = 1) => (
    <label className="hab-campo" style={{ gridColumn: `span ${ancho}` }}><span>{label}</span>{hijo}</label>
  );

  return (
    <form className="hab-editor" onSubmit={(e) => { e.preventDefault(); guardar(); }} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onHecho(); } }}>
      {campo('Nombre', <input ref={nombre} value={b.nombre} maxLength={80} placeholder="Ataque furtivo, Bola de fuego…" onChange={(e) => cambiar({ nombre: e.target.value })} />, 2)}
      <div className="hab-campo" style={{ gridColumn: 'span 2' }}>
        <span>Tipo</span>
        <div className="hab-chips">
          {TIPOS_HABILIDAD.map((t) => (
            <button key={t.id} type="button" className={`chip ${b.tipo === t.id ? 'on' : ''}`} aria-pressed={b.tipo === t.id} onClick={() => cambiar({ tipo: t.id })}>
              <Icono d={ICONO_HABILIDAD[t.id]} size={12} />{t.texto}
            </button>
          ))}
        </div>
      </div>
      {campo('Coste o uso', <><input list="hab-costes" value={b.coste ?? ''} placeholder="Acción adicional, Nivel 3…" onChange={(e) => cambiar({ coste: e.target.value })} /><datalist id="hab-costes">{COSTES.map((c) => <option key={c} value={c} />)}</datalist></>, 2)}
      {campo('Qué hace', (
        <textarea
          rows={6} value={b.descripcion ?? ''} maxLength={DESCRIPCION_MAX} placeholder="El texto completo: alcance, duración, salvación, qué pasa al subir de nivel…"
          onChange={(e) => cambiar({ descripcion: e.target.value })}
        />
      ), 2)}
      {campo('Tirada (opcional)', <input value={b.tirada ?? ''} placeholder="8d6, 1d20+5" onChange={(e) => cambiar({ tirada: e.target.value })} />)}
      {campo('La tirada es', (
        <select value={b.efectoTirada ?? 'otro'} disabled={!b.tirada?.trim()} onChange={(e) => cambiar({ efectoTirada: e.target.value as EfectoTirada })}>
          <option value="otro">Solo tirar</option><option value="dano">Daño</option><option value="curacion">Curación</option>
        </select>
      ))}
      {campo('Usos (opcional)', <input type="number" min={1} max={99} value={b.usosMax ?? ''} placeholder="Sin límite" onChange={(e) => cambiar({ usosMax: e.target.value === '' ? undefined : Math.floor(Number(e.target.value)) })} />)}
      {campo('Vuelven con', (
        <select value={b.recarga ?? ''} disabled={b.usosMax == null} onChange={(e) => cambiar({ recarga: e.target.value || undefined })}>
          {RECARGAS.map((r) => <option key={r} value={r}>{r || 'No vuelven solos'}</option>)}
        </select>
      ))}
      {error && <p className="ed-error" role="alert" style={{ gridColumn: 'span 2' }}>{error}</p>}
      <div className="hab-acciones">
        {h && (borrar ? (
          <>
            <span>¿Borrar {h.nombre}?</span>
            <button type="button" className="hab-mini peligro" onClick={() => { borrarHabilidad(p.id, h.id); onHecho(); }}>Sí, borrar</button>
            <button type="button" className="hab-mini" onClick={() => setBorrar(false)}>No</button>
          </>
        ) : (
          <>
            <button type="button" className="hab-mini peligro" onClick={() => setBorrar(true)}><Icono d={UI.papelera} size={12} />Borrar</button>
            <button type="button" className="hab-mini" disabled={primera} title="Subir" onClick={() => moverHabilidad(p.id, h.id, -1)}>↑</button>
            <button type="button" className="hab-mini" disabled={ultima} title="Bajar" onClick={() => moverHabilidad(p.id, h.id, 1)}>↓</button>
          </>
        ))}
        <span style={{ flex: 1 }} />
        <button type="button" className="hab-mini" onClick={() => onHecho()}>Cancelar</button>
        <button type="submit" className="hab-mini on">{h ? 'Guardar' : 'Añadir'}</button>
      </div>
    </form>
  );
}
