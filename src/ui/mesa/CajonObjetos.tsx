// El cajón «Objetos del mapa» de la tira (solo el Máster): los que hay puestos en la escena, para enseñarlos, esconderlos o
// dar con ellos, y las imágenes de Recursos, para arrastrarlas al mapa (o ponerlas en el centro, en tableta). Lo que hacen
// una vez puestos está en PiezasMesa.tsx.
import { useMemo, useRef, useState } from 'react';
import { esRecurso, filtrarRecursos } from '../../domain/recursos';
import { NOMBRE_PIEZA_MAX, type CambiosPieza, type Pieza } from '../../domain/piezas';
import { saleEn } from '../../domain/momentos';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { UI } from '../iconos';
import { Icono } from '../piezas';
import { propsArrastrar } from './CapaFichas';
import { useImagenNueva, type ImagenSuelta } from './PiezasMesa';

/** Las imágenes que se pintan de una vez: con más, se busca. */
const IMAGENES_MAX = 60;
const OJO = 'M12 4.5C6 4.5 2 12 2 12s4 7.5 10 7.5S22 12 22 12s-4-7.5-10-7.5zm0 12a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9z';
const OJO_NO = 'M2 5.3 3.3 4 20 20.7 18.7 22l-3.1-3.1A11 11 0 0 1 12 19.5C6 19.5 2 12 2 12a19 19 0 0 1 4.3-5.3zM12 4.5c6 0 10 7.5 10 7.5a19 19 0 0 1-3 4l-3.3-3.3A4 4 0 0 0 11 8.3L8.6 5.9A10 10 0 0 1 12 4.5z';
const CANDADO = 'M6 10V7a6 6 0 0 1 12 0v3h1a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V11a1 1 0 0 1 1-1zm2 0h8V7a4 4 0 0 0-8 0z';
const Ic = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" className="mf-ic" aria-hidden="true"><path d={d} /></svg>;

export function CajonObjetos({ escenaId, momentoId, piezas, onPoner, onIr, onEditar, onQuitar }: {
  escenaId: string | undefined; /** El momento que se mira (momentos.ts). */ momentoId: string | undefined; piezas: readonly Pieza[]; onPoner: (x: ImagenSuelta) => void; onIr: (p: Pieza) => void;
  onEditar: (id: string, c: CambiosPieza) => void; onQuitar: (id: string) => void;
}) {
  const { estado } = useCofre();
  const { guardar, guardando } = useImagenNueva(true, useAvisar());
  const [buscar, setBuscar] = useState('');
  const [oculta, setOculta] = useState(false);
  const archivo = useRef<HTMLInputElement>(null);
  const imagenes = useMemo(() => filtrarRecursos((estado.documentos ?? []).filter(esRecurso).filter((d) => d.recurso.tipo !== 'mapa'), { texto: buscar })
    .sort((a, b) => b.creado - a.creado), [estado.documentos, buscar]);
  const subir = async (fs: File[]) => {
    for (const f of fs) { const x = await guardar(f); if (x && escenaId) onPoner({ ...x, oculta }); }
  };
  return (
    <div className="mesa-cri cb">
      <div className="mesa-cri-cab"><b>Objetos del mapa</b>
        <button type="button" className="btn pri peq" title="Subir imágenes y ponerlas en el centro del mapa" disabled={guardando || !escenaId} onClick={() => archivo.current?.click()}>{guardando ? 'Guardando…' : 'Subir'}</button>
        <input ref={archivo} type="file" accept="image/*" multiple hidden aria-label="Imagen del objeto" onChange={(e) => { const fs = [...(e.target.files ?? [])]; e.target.value = ''; void subir(fs); }} />
      </div>
      {!escenaId ? <p className="mesa-vacio">Abre una escena para poner objetos en ella.</p> : <>
        {piezas.length === 0 && <p className="mesa-pista">Suelta una imagen sobre el mapa, o arrástrala desde aquí. Se mueve, se estira, se gira y se esconde.</p>}
        {piezas.length > 0 && <>
          <h3 className="mesa-cri-sub">En esta escena</h3>
          <ul className="mesa-cri-lista pz-lista" aria-label="Objetos de la escena">
            {[...piezas].reverse().map((p) => {
              const n = p.pieza.nombre, aqui = saleEn(p, momentoId);
              return (
                <li key={p.id} className={p.oculta || !aqui ? 'escondida' : ''}>
                  <button type="button" className="pz-ir" disabled={!aqui} onClick={() => onIr(p)} title={`Ver ${n} en el mapa`}>
                    <span className="cm-img"><img src={p.pieza.url} alt="" loading="lazy" /></span>
                    <span className="tx"><b>{n}</b><span>{[!aqui ? 'en otro momento' : p.oculta ? 'escondido' : 'a la vista', p.pieza.encima && 'encima de las fichas', p.bloqueada && 'bloqueado'].filter(Boolean).join(' · ')}</span></span>
                  </button>
                  {!aqui && momentoId && <button type="button" className="btn sec peq" title="Que salga también en este momento" aria-label={`Traer ${n} a este momento`}
                    onClick={() => onEditar(p.id, { momentos: [...(p.pieza.momentos ?? []), momentoId] })}>Traer</button>}
                  <button type="button" className="pz-bot" aria-pressed={!p.oculta} aria-label={`${p.oculta ? 'Enseñar' : 'Esconder'} ${n}`} title={p.oculta ? 'Enseñar a los jugadores' : 'Esconder a los jugadores'}
                    onClick={() => onEditar(p.id, { oculta: !p.oculta })}><Ic d={p.oculta ? OJO_NO : OJO} /></button>
                  <button type="button" className="pz-bot" aria-pressed={!!p.bloqueada} aria-label={`${p.bloqueada ? 'Desbloquear' : 'Bloquear'} ${n}`} title={p.bloqueada ? 'Desbloquear: se puede volver a mover' : 'Bloquear: el ratón lo atraviesa'}
                    onClick={() => onEditar(p.id, { bloqueada: !p.bloqueada })}><Ic d={CANDADO} /></button>
                  <button type="button" className="pz-bot" aria-label={`Quitar ${n} del mapa`} title="Quitar del mapa" onClick={() => onQuitar(p.id)}><Icono d={UI.papelera} size={16} /></button>
                </li>
              );
            })}
          </ul>
        </>}
        <h3 className="mesa-cri-sub">Imágenes guardadas</h3>
        <label className="mesa-cri-buscar"><span className="sr-only">Buscar en las imágenes</span>
          <input type="search" placeholder="Buscar en las imágenes…" value={buscar} onChange={(e) => setBuscar(e.target.value)} /></label>
        <div className="cb-opciones"><label title="La party no lo ve hasta que se lo enseñes"><input type="checkbox" checked={oculta} onChange={(e) => setOculta(e.target.checked)} /> Entran escondidos</label></div>
        {!imagenes.length && <p className="mesa-vacio">{buscar ? 'Ninguna se llama así.' : 'Aún no hay ninguna.'}</p>}
        <ul className="mesa-cri-lista" aria-label="Imágenes guardadas">
          {imagenes.slice(0, IMAGENES_MAX).map((d) => {
            const x: ImagenSuelta = { url: d.imagenUrl, nombre: d.titulo.slice(0, NOMBRE_PIEZA_MAX), ancho: d.recurso.ancho, alto: d.recurso.alto, ...(oculta ? { oculta: true } : {}) };
            return (
              <li key={d.id} {...propsArrastrar({ imagen: x })} title={`Arrastra ${d.titulo} al mapa`}>
                <span className="cm-img"><img src={d.recurso.miniatura ?? d.imagenUrl} alt="" loading="lazy" draggable={false} /></span>
                <span className="tx"><b>{d.titulo}</b>{d.carpeta && <span>{d.carpeta}</span>}</span>
                <button type="button" className="btn sec peq" onClick={() => onPoner(x)} aria-label={`Poner ${d.titulo} en el centro del mapa`}>Al mapa</button>
              </li>
            );
          })}
        </ul>
        {imagenes.length > IMAGENES_MAX && <p className="mesa-pista">Salen {IMAGENES_MAX} de {imagenes.length}: busca por nombre.</p>}
      </>}
    </div>
  );
}
