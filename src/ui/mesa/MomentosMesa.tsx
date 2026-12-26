// Los momentos de una escena en la Mesa (domain/momentos.ts, solo el Máster): la tira de miniaturas de arriba a la izquierda,
// que cambia el mapa de todos con un clic, y la ventana de crear uno o cambiarle el nombre o la imagen. «Preparar» lo abre
// solo para el Máster, como otra escena: pone sus muros y sus luces y nadie ve nada hasta que lo enseña.

import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import type { Escena } from '../../domain/escenas';
import { mismaProporcion, MOMENTOS_MAX, momentosVistos, type MomentoVisto } from '../../domain/momentos';
import { esRecurso, nombreDeArchivo, textoMedidas } from '../../domain/recursos';
import type { Documento } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { Capa } from '../Capa';
import { useEscape } from '../Dialogos';
import { UI } from '../iconos';
import { useLienzo } from '../lienzo';
import { Esquinas, Icono } from '../piezas';
import { medir, useImagenNueva } from './PiezasMesa';

export function TiraMomentos({ escena, preparando, onAntes, onPreparar, onNuevo, onEditar }: {
  /** La escena (no el momento que se prepara). */ escena: Escena;
  /** El que se está preparando, si hay. */ preparando: string | null;
  /** Abrirlo solo para el Máster; null: volver a la escena. */ onPreparar: (id: string | null) => void;
  /** Antes de cambiar el mapa: lo que esté a medio guardar. */ onAntes: () => void;
  onNuevo: () => void; onEditar: (id: string) => void;
}) {
  const { estado, hacerMesa } = useCofre();
  const { escala } = useLienzo();
  const momentos = useMemo(() => momentosVistos({ escenas: estado.escenas }, escena), [estado.escenas, escena]);
  const [menu, setMenu] = useState<{ id: string; pos: CSSProperties } | null>(null);
  if (!momentos.length) return null;
  const docs = new Map((estado.documentos ?? []).map((d) => [d.id, d]));
  const abrir = (id: string) => (e: MouseEvent<HTMLElement>) => {
    e.preventDefault();
    const r = e.currentTarget.closest('.mo-uno')!.getBoundingClientRect(), l = document.querySelector('.lienzo')?.getBoundingClientRect();
    if (l) setMenu((m) => (m?.id === id ? null : { id, pos: { left: (r.left - l.left) / escala, top: (r.bottom - l.top) / escala + 6 } }));
  };
  const ensenar = (m: MomentoVisto) => { onAntes(); if (m.puesto || !hacerMesa({ tipo: 'cambiar-momento', momentoId: m.id })) onPreparar(null); };
  const elegido = menu && momentos.find((m) => m.id === menu.id);
  return (
    <section className="mo-tira" aria-label="Momentos de la escena">
      <ol>
        {momentos.map((m) => {
          const d = docs.get(m.mapaId ?? ''), imagen = d?.recurso?.miniatura ?? d?.imagenUrl;
          const situacion = m.puesto ? 'lo ven todos' : m.id === preparando ? 'lo estás preparando' : null;
          return (
            <li key={m.id} className={`mo-uno ${m.puesto ? 'puesto' : ''} ${m.id === preparando ? 'prep' : ''}`} onContextMenu={abrir(m.id)}>
              <button type="button" className="mo-ir" aria-current={m.puesto ? 'true' : undefined} aria-label={`${m.nombre}${situacion ? `: ${situacion}` : ''}`}
                title={m.puesto ? `${m.nombre}: es el que ven todos` : `Cambiar el mapa a «${m.nombre}» para todos`} onClick={() => ensenar(m)}
                style={imagen ? { backgroundImage: `url(${imagen})` } : undefined}>
                <span>{m.nombre}</span>
              </button>
              <button type="button" className="mo-mas" aria-label={`Opciones de ${m.nombre}`} aria-expanded={menu?.id === m.id} onClick={abrir(m.id)}>⋯</button>
            </li>
          );
        })}
      </ol>
      {momentos.length < MOMENTOS_MAX && (
        <button type="button" className="mo-nuevo" aria-label="Otro momento" title="Otro momento de esta escena" onClick={onNuevo}><Icono d={UI.mas} size={16} /></button>
      )}
      {menu && elegido && (
        <MenuMomento m={elegido} preparando={elegido.id === preparando} pos={menu.pos} onCerrar={() => setMenu(null)} onEnsenar={() => ensenar(elegido)}
          onPreparar={() => onPreparar(elegido.id)} onEditar={() => onEditar(elegido.id)}
          onBorrar={() => { if (!hacerMesa({ tipo: 'borrar-momento', momentoId: elegido.id }) && elegido.id === preparando) onPreparar(null); }} />
      )}
    </section>
  );
}

function MenuMomento({ m, preparando, pos, onCerrar, onEnsenar, onPreparar, onEditar, onBorrar }: {
  m: MomentoVisto; preparando: boolean; pos: CSSProperties; onCerrar: () => void; onEnsenar: () => void; onPreparar: () => void; onEditar: () => void; onBorrar: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEscape(onCerrar);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('button')?.focus();
    // El propio botón ⋯ ya lo cierra con su clic
    const fuera = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node) && !(e.target as Element).closest?.('.mo-mas')) onCerrar(); };
    window.addEventListener('pointerdown', fuera);
    return () => window.removeEventListener('pointerdown', fuera);
  }, [onCerrar]);
  const hacer = (f: () => void) => () => { onCerrar(); f(); };
  return (
    <Capa>
      <div ref={ref} className="esc-menu mesa-tv-menu" role="menu" aria-label={`Opciones de ${m.nombre}`} style={pos}>
        {!m.puesto && <button type="button" role="menuitem" className="pri" onClick={hacer(onEnsenar)}>Enseñarlo a todos</button>}
        {!m.puesto && !preparando && <button type="button" role="menuitem" onClick={hacer(onPreparar)}>Prepararlo sin que se vea</button>}
        <button type="button" role="menuitem" onClick={hacer(onEditar)}>Cambiar nombre o imagen…</button>
        {!m.puesto && <><hr /><button type="button" role="menuitem" className="peligro" onClick={hacer(onBorrar)}>Borrar el momento</button></>}
      </div>
    </Capa>
  );
}

/** Crear un momento (con la imagen que se ha soltado, si viene de ahí) o cambiarle el nombre o la imagen. */
export function DialogoMomento({ escena, momentoId, archivo, onCerrar }: {
  escena: Escena; momentoId?: string; archivo?: File; onCerrar: (creado?: string) => void;
}) {
  const { estado, hacerMesa } = useCofre();
  const { preparar, guardando } = useImagenNueva(true, useAvisar());
  const vistos = momentosVistos(estado, escena), este = vistos.find((m) => m.id === momentoId);
  const suyo = momentoId ? este?.mapaId : escena.mapaId;
  const mapas = (estado.documentos ?? []).filter((d): d is Documento & { recurso: NonNullable<Documento['recurso']> } => esRecurso(d) && d.recurso!.tipo === 'mapa' && d.id !== suyo);
  const actual = (estado.documentos ?? []).find((d) => d.id === suyo);
  const [nombre, setNombre] = useState(este?.nombre ?? (archivo ? nombreDeArchivo(archivo.name) : ''));
  const [mapaId, setMapaId] = useState(suyo ?? '');
  const [nueva, setNueva] = useState<{ f: File; url: string; ancho: number; alto: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const entrada = useRef<HTMLInputElement>(null);
  // Cancelar mientras se sube la imagen: ya no se crea nada
  const cancelado = useRef(false);
  const cancelar = () => { cancelado.current = true; onCerrar(); };
  useEscape(cancelar);
  const ponerArchivo = async (f: File) => {
    try {
      const t = await medir(f);
      setNueva({ f, url: URL.createObjectURL(f), ...t });
      setMapaId('');
      setNombre((n) => n || nombreDeArchivo(f.name));
    } catch { setError(`No se pudo leer «${f.name}»`); }
  };
  useEffect(() => { if (archivo) void ponerArchivo(archivo); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [archivo]);
  const url = nueva?.url;
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  // Si la imagen no es de la misma forma, las casillas no van a caer en el mismo sitio: se dice antes de guardar
  const elegida = nueva ? { recurso: { ancho: nueva.ancho, alto: nueva.alto } as NonNullable<Documento['recurso']> } : mapaId !== suyo ? mapas.find((m) => m.id === mapaId) : undefined;
  const otraForma = !!actual?.recurso && !!elegida && !mismaProporcion(actual, elegida);
  const guardar = async () => {
    const documento = nueva ? await preparar(nueva.f, true) : undefined;
    if (documento === null || cancelado.current) return;
    const imagen = documento ? { documento } : mapaId && mapaId !== suyo ? { mapaId } : {};
    const id = momentoId ?? crypto.randomUUID();
    const m = momentoId ? hacerMesa({ tipo: 'editar-momento', momentoId, nombre, ...imagen })
      : hacerMesa({ tipo: 'crear-momento', escenaId: escena.id, momentoId: id, inicialId: crypto.randomUUID(), nombre, ...imagen });
    if (m) setError(m); else onCerrar(momentoId ? undefined : id);
  };
  const mapa = (d: Documento, titulo?: string) => {
    const med = d.recurso && textoMedidas(d.recurso), on = !nueva && mapaId === d.id;
    return (
      <button key={d.id} type="button" role="radio" aria-checked={on} className={on ? 'on' : ''} title={d.titulo} onClick={() => { setNueva(null); setMapaId(d.id); }}
        style={{ backgroundImage: `url(${d.recurso?.miniatura ?? d.imagenUrl})` }}><span>{titulo ?? (d.titulo || 'Mapa')}{med ? ` · ${med}` : ''}</span></button>
    );
  };
  return (
    <Capa>
      <div className="velo" onClick={cancelar} />
      <section role="dialog" aria-modal="true" aria-labelledby="mo-d-t" className="panel dialogo esc-dialogo">
        <Esquinas />
        <header><h2 id="mo-d-t">{momentoId ? 'Cambiar el momento' : 'Otro momento de la escena'}</h2></header>
        {!momentoId && <p className="esc-apunte">Sale de copia: los mismos muros y luces, para cambiar solo lo que cambie. Las fichas, la niebla y las puertas abiertas siguen igual.</p>}
        <label className="esc-campo">
          <span>Nombre</span>
          <input autoFocus value={nombre} maxLength={80} onChange={(e) => setNombre(e.target.value)} placeholder="Puente caído" />
        </label>
        <div className="esc-campo">
          <span>Imagen</span>
          <div className="esc-mapas" role="radiogroup" aria-label="Imagen del momento">
            <button type="button" className={nueva ? 'on' : 'nada'} role="radio" aria-checked={!!nueva} style={nueva ? { backgroundImage: `url(${nueva.url})` } : undefined}
              onClick={() => entrada.current?.click()}>{nueva ? <span>{nombreDeArchivo(nueva.f.name)}</span> : 'Subir otra…'}</button>
            {actual ? mapa(actual, 'La misma') : !suyo && <button type="button" role="radio" aria-checked={!nueva && !mapaId} className={`nada ${!nueva && !mapaId ? 'on' : ''}`} onClick={() => { setNueva(null); setMapaId(''); }}>Sin mapa</button>}
            {mapas.map((m) => mapa(m))}
          </div>
          <input ref={entrada} type="file" accept="image/*" hidden aria-label="Imagen nueva del momento" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void ponerArchivo(f); }} />
          {otraForma && <p className="esc-apunte mo-ojo">Esta imagen no tiene la misma forma que la de ahora: las casillas no caerán en el mismo sitio y habrá que ajustar la cuadrícula.</p>}
          {elegida && !otraForma && <p className="esc-apunte">{este?.puesto ? 'Este momento está puesto: al guardar, el mapa cambia para todos.' : 'La party no la verá en Recursos hasta que enseñes el momento.'}</p>}
        </div>
        {error && <p className="esc-error" role="alert">{error}</p>}
        <div className="acciones">
          <button type="button" className="btn sec" onClick={cancelar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={!nombre.trim() || guardando} onClick={() => void guardar()}>{guardando ? 'Guardando…' : momentoId ? 'Guardar' : 'Crear y prepararlo'}</button>
        </div>
      </section>
    </Capa>
  );
}
