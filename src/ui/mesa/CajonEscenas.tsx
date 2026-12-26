// El cajón de escenas del Máster (B1, M-1b; diseno/Tablero.dc.html §1): la tercera pestaña del borde izquierdo del
// tablero. Las escenas sueltas arriba y luego cada carpeta; la del grupo marcada en latón, las preparadas apagadas y
// en cursiva, y bajo cada una las caras de quien está en ella. Un clic abre la escena solo para el Máster; llevar al
// grupo va en el menú de cada escena. Se reordenan arrastrando por el asa (y una escena se suelta en otra carpeta).
// Las acciones, en domain/accionesMesa.ts.

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type DragEvent } from 'react';
import { escenaDe, escenaDelGrupo, escenasDe, leerPlegadas, mapaDe, nombreCopia, porCarpetas, type Escena } from '../../domain/escenas';
import { momentosDe } from '../../domain/momentos';
import { esRecurso, textoMedidas } from '../../domain/recursos';
import type { Documento } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { Capa } from '../Capa';
import { useEscape } from '../Dialogos';
import { UI } from '../iconos';
import { useLienzo } from '../lienzo';
import { Esquinas, Icono } from '../piezas';
import { CampoLista } from '../CampoLista';

const leerLocal = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const guardarLocal = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* solo esta sesión */ } };

interface Props {
  /** La escena que el Máster tiene abierta (puede no ser la del grupo). */
  viendo: string | null;
  onVer: (id: string) => void;
  /** La escena cuyo panel «Cuadrícula de la escena» está abierto (null: ninguno). */
  ajustando: string | null;
  /** El engranaje de una escena: la abre y abre su «Cuadrícula de la escena». */
  onAjustes: (id: string) => void;
  /** «Añadir un momento» (momentos.ts): la abre y pregunta cuál. */
  onMomento: (id: string) => void;
}

export function CajonEscenas({ viendo, onVer, ajustando, onAjustes, onMomento }: Props) {
  const { estado, hacerMesa, sync } = useCofre();
  const escenas = escenasDe(estado);
  const [dialogo, setDialogo] = useState<{ escena?: Escena; carpeta?: string } | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [borrar, setBorrar] = useState<Escena | null>(null);
  // Carpetas recién creadas que aún no tienen escenas (solo en este navegador hasta que se meta una)
  const [nuevas, setNuevas] = useState<string[]>([]);
  const [arrastrada, setArrastrada] = useState<string | null>(null);
  // Las carpetas plegadas: cada navegador recuerda las suyas, por campaña (no viaja a nadie)
  const clave = `cofre:mesa:carpetas-plegadas:${sync.codigo ?? estado.party.nombre}`;
  const [plegadas, setPlegadas] = useState<Set<string>>(() => leerPlegadas(leerLocal(clave)));
  const plegar = (carpetas: string[], plegada: boolean) => setPlegadas((p) => {
    const n = new Set(p);
    for (const c of carpetas) { if (plegada) n.add(c); else n.delete(c); }
    guardarLocal(clave, JSON.stringify([...n]));
    return n;
  });
  const grupos = porCarpetas(escenas);
  for (const c of nuevas) if (!grupos.some((g) => g.carpeta === c)) grupos.push({ carpeta: c, escenas: [] });
  // La del grupo: la activa o, si no hay, la principal
  const activa = escenaDelGrupo(estado)?.id;

  const soltarEn = (destino: { carpeta: string; antesDe?: string }) => (ev: DragEvent) => {
    ev.preventDefault();
    const id = arrastrada ?? ev.dataTransfer.getData('text/escena');
    setArrastrada(null);
    const x = escenas.find((y) => y.id === id);
    if (!x) return;
    if ((x.carpeta ?? '') !== destino.carpeta) hacerMesa({ tipo: 'editar-escena', escenaId: x.id, cambios: { carpeta: destino.carpeta } });
    if (destino.antesDe && destino.antesDe !== x.id) {
      const orden = escenas.map((y) => y.id).filter((y) => y !== x.id);
      orden.splice(orden.indexOf(destino.antesDe), 0, x.id);
      hacerMesa({ tipo: 'ordenar-escenas', orden });
    }
  };

  // El nombre de la carpeta nueva, mientras se escribe (null: no se está creando ninguna)
  const [carpetaNueva, setCarpetaNueva] = useState<string | null>(null);
  const crearCarpeta = () => {
    const nombre = carpetaNueva?.trim();
    if (nombre && !grupos.some((g) => g.carpeta === nombre)) setNuevas((l) => [...l, nombre]);
    setCarpetaNueva(null);
  };

  return (
    <div className="esc-cajon">
      <header className="esc-cab">
        <b>Escenas</b>
        {/* Arriba y fuera de la lista: con muchas escenas, siempre a mano */}
        <button type="button" className="btn sec peq" aria-expanded={carpetaNueva !== null} onClick={() => setCarpetaNueva((x) => (x === null ? '' : null))}>+ Carpeta</button>
        <button type="button" className="btn pri esc-nueva" onClick={() => setDialogo({})}><Icono d={UI.mas} size={14} />Escena nueva</button>
        {carpetaNueva !== null && (
          <form className="esc-carpeta-nueva" data-escape-propio onSubmit={(e) => { e.preventDefault(); crearCarpeta(); }}>
            <input autoFocus value={carpetaNueva} maxLength={40} placeholder="Nombre de la carpeta" aria-label="Nombre de la carpeta" onChange={(e) => setCarpetaNueva(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setCarpetaNueva(null); } }} />
            <button type="submit" className="btn sec peq" disabled={!carpetaNueva.trim()}>Crear</button>
          </form>
        )}
      </header>
      {grupos.filter((g) => g.carpeta).length > 1 && (
        <div className="esc-plegar">
          <button type="button" onClick={() => plegar(grupos.map((g) => g.carpeta).filter(Boolean), true)}>Plegar todas</button>
          <button type="button" onClick={() => plegar(grupos.map((g) => g.carpeta).filter(Boolean), false)}>Desplegar todas</button>
        </div>
      )}
      <div className="esc-lista">
        {escenas.length === 0 && nuevas.length === 0 && <p className="mesa-vacio">Aún no hay escenas. Crea la primera con un mapa de Recursos.</p>}
        {grupos.map((g) => (
          <section key={g.carpeta || '·'} className="esc-grupo" onDragOver={(e) => e.preventDefault()} onDrop={soltarEn({ carpeta: g.carpeta })}>
            {g.carpeta && (() => {
              const plegada = plegadas.has(g.carpeta);
              // Plegada, la carpeta avisa de si dentro está el grupo o la escena que tienes abierta
              const conGrupo = g.escenas.some((x) => x.id === activa), conAbierta = g.escenas.some((x) => x.id === viendo);
              return (
                <h3 className="esc-carpeta">
                  <button type="button" aria-expanded={!plegada} onClick={() => plegar([g.carpeta], !plegada)}
                    title={plegada ? 'Desplegar la carpeta' : 'Plegar la carpeta'}>
                    <span className="esc-flecha" aria-hidden="true">{plegada ? '▸' : '▾'}</span>
                    <span className="esc-carpeta-nom">{g.carpeta}</span>
                    <span className="esc-cuenta n">{g.escenas.length}</span>
                    {plegada && conGrupo && <span className="esc-sello grupo">Grupo</span>}
                    {plegada && conAbierta && !conGrupo && <span className="esc-sello prep">Abierta</span>}
                  </button>
                </h3>
              );
            })()}
            {g.carpeta && plegadas.has(g.carpeta) ? null : <>
            {g.escenas.length === 0 && <p className="esc-hueco">Arrastra aquí una escena</p>}
            {g.escenas.map((x) => (
              <FilaEscena key={x.id} x={x} grupo={x.id === activa} abierta={x.id === viendo} menu={menu === x.id}
                ajustando={ajustando === x.id} onAjustes={() => onAjustes(x.id)}
                onVer={() => onVer(x.id)} onMenu={() => setMenu((m) => (m === x.id ? null : x.id))} onCerrarMenu={() => setMenu(null)}
                onEditar={() => { setMenu(null); setDialogo({ escena: x }); }} onBorrar={() => { setMenu(null); setBorrar(x); }}
                onMomento={() => { setMenu(null); onMomento(x.id); }}
                onArrastrar={() => setArrastrada(x.id)} onSoltar={soltarEn({ carpeta: g.carpeta, antesDe: x.id })} />
            ))}
            </>}
          </section>
        ))}
      </div>
      {dialogo && (
        <DialogoEscena escena={dialogo.escena} carpetas={grupos.map((g) => g.carpeta).filter(Boolean)}
          onCerrar={(creada) => { setDialogo(null); if (creada) onVer(creada); }} />
      )}
      {borrar && (
        <Capa>
          <div className="velo" onClick={() => setBorrar(null)} />
          <section role="dialog" aria-modal="true" aria-labelledby="esc-b-t" className="panel dialogo">
            <Esquinas />
            <header><h2 id="esc-b-t">¿Borrar «{borrar.nombre}»?</h2></header>
            <p>Si hay alguien en ella, vuelve con el grupo (o a la escena principal). Se puede deshacer con Ctrl + Z.</p>
            <div className="acciones">
              <button type="button" className="btn sec" onClick={() => setBorrar(null)}>No</button>
              <button type="button" className="btn peligro-sec" onClick={() => { hacerMesa({ tipo: 'borrar-escena', escenaId: borrar.id }); setBorrar(null); }}>Sí, borrar</button>
            </div>
          </section>
        </Capa>
      )}
    </div>
  );
}

interface PropsFila {
  x: Escena; grupo: boolean; abierta: boolean; menu: boolean; ajustando: boolean; onAjustes: () => void;
  onVer: () => void; onMenu: () => void; onCerrarMenu: () => void; onEditar: () => void; onBorrar: () => void;
  onArrastrar: () => void; onSoltar: (e: DragEvent) => void; onMomento: () => void;
}

function FilaEscena({ x, grupo, abierta, menu, ajustando, onAjustes, onVer, onMenu, onCerrarMenu, onEditar, onBorrar, onArrastrar, onSoltar, onMomento }: PropsFila) {
  const { estado, hacerMesa } = useCofre();
  const mapa = mapaDe(estado, x);
  const aqui = estado.personajes.filter((p) => escenaDe(estado, p.id)?.id === x.id);
  const medidas = mapa?.recurso ? textoMedidas(mapa.recurso) : null;
  const momentos = momentosDe(estado, x.id).length;
  // El menú va en una capa encima de todo (la lista se desplaza y lo recortaría), junto al botón ⋯
  const { escala } = useLienzo();
  const boton = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<CSSProperties>({});
  const abrirMenu = () => {
    const b = boton.current?.getBoundingClientRect();
    const l = document.querySelector('.lienzo')?.getBoundingClientRect();
    if (b && l) setPos({ left: (b.right - l.left) / escala + 6, top: (b.top - l.top) / escala });
    onMenu();
  };
  return (
    <div className={`esc ${grupo ? 'grupo' : ''} ${x.visible ? '' : 'prep'} ${abierta ? 'abierta' : ''} ${x.principal ? 'principal' : ''}`}
      draggable={!x.principal} onDragStart={(e) => { e.dataTransfer.setData('text/escena', x.id); onArrastrar(); }}
      onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.stopPropagation(); onSoltar(e); }}>
      <span className="esc-asa" aria-hidden="true" style={x.principal ? { visibility: 'hidden' } : undefined} />
      <button type="button" className="esc-abrir" onClick={onVer} aria-current={abierta ? 'true' : undefined}
        title={abierta ? 'La tienes abierta' : 'Abrirla solo para ti (los jugadores no se mueven)'}>
        <span className="esc-mini" style={mapa ? { backgroundImage: `url(${mapa.recurso?.miniatura ?? mapa.imagenUrl})` } : undefined} />
        <span className="esc-tx">
          <span className="esc-nom">{x.nombre}</span>
          <span className="esc-est">
            {x.principal && <span className="esc-sello principal" title="Adonde vuelven los jugadores que no están en otra escena. No se puede borrar.">Principal</span>}
            {grupo ? <span className="esc-sello grupo">Aquí está el grupo</span>
              : x.visible ? <>{x.principal ? '' : 'A la vista'}{medidas ? `${x.principal ? '' : ' · '}${medidas}` : ''}</> : <span className="esc-sello prep">Preparada</span>}
            {momentos > 0 && <span className="esc-sello prep">{momentos} momentos</span>}
          </span>
          {aqui.length > 0 && (
            <span className="esc-caras" aria-label={`Aquí: ${aqui.map((p) => p.nombre).join(', ')}`}>
              {aqui.map((p) => <i key={p.id} title={p.nombre} style={{ '--c': p.color ?? '#a88a4c' } as React.CSSProperties}>{p.nombre.slice(0, 2)}</i>)}
            </span>
          )}
        </span>
      </button>
      <button type="button" className={`esc-mas esc-engranaje ${ajustando ? 'on' : ''}`} aria-label={`Cuadrícula de la escena: ${x.nombre}`} aria-pressed={ajustando}
        title="Cuadrícula de la escena: casillas, lienzo, colores y alinear con el mapa" onClick={onAjustes}>
        <Icono d={UI.engranaje} size={14} />
      </button>
      <button ref={boton} type="button" className="esc-mas" aria-label={`Opciones de ${x.nombre}`} aria-expanded={menu} onClick={abrirMenu}>⋯</button>
      {menu && <MenuEscena x={x} grupo={grupo} pos={pos} onMomento={onMomento} onCerrar={onCerrarMenu} onEditar={onEditar} onBorrar={onBorrar}
        onDuplicar={() => { onCerrarMenu(); hacerMesa({ tipo: 'duplicar-escena', escenaId: x.id, copiaId: crypto.randomUUID() }); }} />}
    </div>
  );
}

function MenuEscena({ x, grupo, pos, onMomento, onCerrar, onEditar, onBorrar, onDuplicar }: {
  x: Escena; grupo: boolean; pos: CSSProperties; onMomento: () => void; onCerrar: () => void; onEditar: () => void; onBorrar: () => void; onDuplicar: () => void;
}) {
  const { estado, hacerMesa } = useCofre();
  const [llevar, setLlevar] = useState(false);
  const [marcados, setMarcados] = useState<string[]>([]);
  const ancla = useRef<HTMLDivElement>(null);
  useEscape(onCerrar);
  useEffect(() => {
    // El propio botón ⋯ ya lo cierra con su clic
    const fuera = (e: PointerEvent) => { if (!ancla.current?.contains(e.target as Node) && !(e.target as Element).closest?.('.esc-mas')) onCerrar(); };
    window.addEventListener('pointerdown', fuera);
    return () => window.removeEventListener('pointerdown', fuera);
  }, [onCerrar]);
  const hacer = (f: () => void) => () => { f(); onCerrar(); };
  const estaAqui = (pj: string) => escenaDe(estado, pj)?.id === x.id;
  const aqui = estado.personajes.filter((p) => estaAqui(p.id));
  const [retirar, setRetirar] = useState(false);
  // El menú tiene que caber en la pantalla: si se sale por abajo (una escena del final de la lista, o al desplegar
  // «Llevar a…»), sube; si ni así cabe, se desplaza por dentro
  const { escala } = useLienzo();
  const [ajuste, setAjuste] = useState<CSSProperties>({});
  useLayoutEffect(() => {
    const el = ancla.current, lienzo = document.querySelector('.lienzo')?.getBoundingClientRect();
    if (!el || !lienzo) return;
    const margen = 12, alto = lienzo.height / escala, arriba = typeof pos.top === 'number' ? pos.top : 0;
    const h = el.scrollHeight;
    const top = Math.max(margen, Math.min(arriba, alto - margen - h));
    // A lo ancho igual: en un móvil, al lado del cajón no cabe y se pone encima
    const izq = typeof pos.left === 'number' ? Math.max(margen, Math.min(pos.left, lienzo.width / escala - margen - el.offsetWidth)) : pos.left;
    const r: CSSProperties = { top, left: izq, maxHeight: alto - 2 * margen, overflowY: 'auto' };
    setAjuste((a) => (a.top === r.top && a.left === r.left && a.maxHeight === r.maxHeight ? a : r));
  }, [pos.top, pos.left, escala, llevar, retirar, aqui.length, estado.personajes.length]);
  return (
    <Capa>
    <div ref={ancla} className="esc-menu mesa-tv-menu" role="menu" aria-label={`Opciones de ${x.nombre}`} style={{ ...pos, ...ajuste }}>
      {!grupo && <button type="button" role="menuitem" className="pri" onClick={hacer(() => hacerMesa({ tipo: 'activar-escena', escenaId: x.id }))}>Llevar al grupo aquí</button>}
      <button type="button" role="menuitem" aria-expanded={llevar} onClick={() => setLlevar((v) => !v)}>Llevar a…<span className="esc-flecha">{llevar ? '▾' : '▸'}</span></button>
      {llevar && (
        <div className="esc-llevar">
          {estado.personajes.map((p) => (
            <button key={p.id} type="button" role="menuitemcheckbox" aria-checked={marcados.includes(p.id)} disabled={estaAqui(p.id)}
              onClick={() => setMarcados((m) => (m.includes(p.id) ? m.filter((y) => y !== p.id) : [...m, p.id]))}>
              <span className={`mesa-tv-check ${marcados.includes(p.id) || estaAqui(p.id) ? 'on' : ''}`} aria-hidden="true" />{p.nombre}{estaAqui(p.id) ? ' (ya está)' : ''}
            </button>
          ))}
          <button type="button" role="menuitem" className="pri" disabled={!marcados.length} title={marcados.length ? undefined : 'Marca antes a quién llevas'}
            onClick={hacer(() => hacerMesa({ tipo: 'activar-escena', escenaId: x.id, personajes: marcados }))}>Llevar a los marcados</button>
        </div>
      )}
      {/* Retirar de aquí: vuelven a la escena principal (sin tener que llevarlos a otra) */}
      {!x.principal && aqui.length > 0 && (
        <>
          <button type="button" role="menuitem" aria-expanded={retirar} onClick={() => setRetirar((v) => !v)}>Retirar de aquí…<span className="esc-flecha">{retirar ? '▾' : '▸'}</span></button>
          {retirar && (
            <div className="esc-llevar">
              {aqui.map((p) => (
                <button key={p.id} type="button" role="menuitem" title="Vuelve a la escena principal"
                  onClick={hacer(() => hacerMesa({ tipo: 'retirar-de-escena', personajes: [p.id] }))}>{p.nombre}</button>
              ))}
              {aqui.length > 1 && (
                <button type="button" role="menuitem" className="pri" onClick={hacer(() => hacerMesa({ tipo: 'retirar-de-escena', personajes: aqui.map((p) => p.id) }))}>
                  Retirar a todos
                </button>
              )}
            </div>
          )}
        </>
      )}
      <hr />
      <button type="button" role="menuitem" onClick={onEditar}>{x.principal ? 'Cambiar nombre o mapa…' : 'Cambiar nombre, carpeta o mapa…'}</button>
      <button type="button" role="menuitem" title="El mismo sitio, cambiado: el puente entero y el puente caído" onClick={onMomento}>Añadir un momento…</button>
      <button type="button" role="menuitem" onClick={onDuplicar}>Duplicar</button>
      {!x.principal && (
        <button type="button" role="menuitem" onClick={hacer(() => hacerMesa({ tipo: 'editar-escena', escenaId: x.id, cambios: { visible: !x.visible } }))}>
          {x.visible ? 'Dejarla preparada (esconder)' : 'Ponerla a la vista'}
        </button>
      )}
      {!x.principal && <>
        <hr />
        <button type="button" role="menuitem" className="peligro" onClick={onBorrar}>Borrar la escena…</button>
      </>}
    </div>
    </Capa>
  );
}

/** Escena nueva o cambiar una: nombre, carpeta, mapa de Recursos y quién la ve (diseno/Tablero.dc.html §1b). */
export function DialogoEscena({ escena, carpetas, mapaInicial, onCerrar }: {
  escena?: Escena; carpetas: string[]; mapaInicial?: string; onCerrar: (creada?: string) => void;
}) {
  const { estado, hacerMesa } = useCofre();
  const mapas = (estado.documentos ?? []).filter((d): d is Documento & { recurso: NonNullable<Documento['recurso']> } => esRecurso(d) && d.recurso!.tipo === 'mapa');
  const primerMapa = mapas.find((m) => m.id === mapaInicial);
  const [nombre, setNombre] = useState(escena?.nombre ?? primerMapa?.titulo ?? '');
  const [carpeta, setCarpeta] = useState(escena?.carpeta ?? '');
  const [mapaId, setMapaId] = useState(escena?.mapaId ?? mapaInicial ?? '');
  const [visible, setVisible] = useState(!!escena?.visible);
  const [error, setError] = useState<string | null>(null);
  useEscape(() => onCerrar());
  const guardar = () => {
    if (escena) {
      const m = hacerMesa({ tipo: 'editar-escena', escenaId: escena.id, cambios: escena.principal ? { nombre, mapaId } : { nombre, carpeta, mapaId, visible } });
      if (m) setError(m); else onCerrar();
      return;
    }
    const id = crypto.randomUUID();
    const nombreLibre = escenasDe(estado).some((x) => x.nombre === nombre.trim()) ? nombreCopia(nombre.trim(), escenasDe(estado).map((x) => x.nombre)) : nombre;
    const m = hacerMesa({ tipo: 'crear-escena', escenaId: id, nombre: nombreLibre, ...(carpeta.trim() ? { carpeta } : {}), ...(mapaId ? { mapaId } : {}), visible });
    if (m) setError(m); else onCerrar(id);
  };
  return (
    <Capa>
      <div className="velo" onClick={() => onCerrar()} />
      <section role="dialog" aria-modal="true" aria-labelledby="esc-d-t" className="panel dialogo esc-dialogo">
        <Esquinas />
        <header><h2 id="esc-d-t">{escena ? 'Cambiar la escena' : 'Escena nueva'}</h2></header>
        <label className="esc-campo">
          <span>Nombre</span>
          <input autoFocus value={nombre} maxLength={80} onChange={(e) => setNombre(e.target.value)} placeholder="Cámara del nigromante" />
        </label>
        {!escena?.principal && <label className="esc-campo">
          <span>Carpeta</span>
          <CampoLista value={carpeta} maxLength={40} opciones={carpetas} onChange={(e) => setCarpeta(e.target.value)} placeholder="Sin carpeta" />
        </label>}
        <div className="esc-campo">
          <span>Mapa</span>
          <div className="esc-mapas" role="radiogroup" aria-label="Mapa de la escena">
            <button type="button" role="radio" aria-checked={!mapaId} className={`nada ${!mapaId ? 'on' : ''}`} onClick={() => setMapaId('')}>Sin mapa</button>
            {mapas.map((m) => {
              const med = textoMedidas(m.recurso);
              return (
                <button key={m.id} type="button" role="radio" aria-checked={mapaId === m.id} className={mapaId === m.id ? 'on' : ''} onClick={() => setMapaId(m.id)}
                  style={{ backgroundImage: `url(${m.recurso.miniatura ?? m.imagenUrl})` }} title={m.titulo}>
                  <span>{m.titulo || 'Mapa'}{med ? ` · ${med}` : ''}</span>
                </button>
              );
            })}
          </div>
          {mapas.length === 0 && <p className="esc-apunte">Aún no hay mapas en Recursos. Puedes soltar uno sobre el tablero.</p>}
        </div>
        {escena?.principal ? <p className="esc-apunte">La escena principal está siempre a la vista: es adonde vuelven los jugadores.</p> : <div className="esc-campo">
          <span>Quién la ve</span>
          <div className="esc-opc" role="radiogroup" aria-label="Quién ve la escena">
            <button type="button" role="radio" aria-checked={!visible} className={!visible ? 'on' : ''} onClick={() => setVisible(false)}>Preparada · solo yo</button>
            <button type="button" role="radio" aria-checked={visible} className={visible ? 'on' : ''} onClick={() => setVisible(true)}>A la vista de todos</button>
          </div>
        </div>}
        {error && <p className="esc-error" role="alert">{error}</p>}
        <div className="acciones">
          <button type="button" className="btn sec" onClick={() => onCerrar()}>Cancelar</button>
          <button type="button" className="btn pri" disabled={!nombre.trim()} onClick={guardar}>{escena ? 'Guardar' : 'Crear escena'}</button>
        </div>
      </section>
    </Capa>
  );
}
