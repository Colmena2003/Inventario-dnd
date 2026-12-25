import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cargarIconosSecundarios } from '../data/compendio';
import { variantesDe, type IconosSecundarios } from '../domain/compendio';
import { useCofre } from '../store/cofre';
import { ICONOS, NOMBRE_ICONO, UI, type ClaveIcono } from './iconos';
import { Icono, IconoObjeto } from './piezas';
import { Imagen } from './Imagen';

/** Las variantes vienen del compendio: se reconocen para no borrar una imagen subida a mano. */
const esIconoCompendio = (url?: string) => !!url && url.includes('/imagenes/compendio/');

/** Subapartado de un icono general: sus iconos concretos, que pasan a ser el dibujo del objeto. */
function SubIconos({ principal, actual, onElegir, onCerrar }: { principal: ClaveIcono; actual?: string; onElegir: (url: string | undefined) => void; onCerrar: () => void }) {
  const [iconos, setIconos] = useState<IconosSecundarios | null>(null);
  const [error, setError] = useState(false);
  const [q, setQ] = useState('');
  useEffect(() => {
    let vivo = true;
    cargarIconosSecundarios().then((x) => { if (vivo) setIconos(x); }).catch(() => { if (vivo) setError(true); });
    return () => { vivo = false; };
  }, []);
  useEffect(() => { setQ(''); }, [principal]);
  const hay = iconos?.[principal]?.length ?? 0;
  const lista = iconos ? variantesDe(iconos, principal, q) : [];
  return (
    <div className="sub-iconos" role="group" aria-label={`Iconos de ${NOMBRE_ICONO[principal]}`}>
      <div className="sub-iconos-cab">
        <span><b>{NOMBRE_ICONO[principal]}</b>{hay > 0 ? ` · ${hay} iconos` : ''}</span>
        {hay > 12 && <input value={q} placeholder="Buscar icono" aria-label="Buscar icono" onChange={(e) => setQ(e.target.value)} />}
        <span style={{ flex: hay > 12 ? 'none' : 1 }} />
        <button type="button" className="ibtn" aria-label="Cerrar los iconos" onClick={onCerrar}><Icono d={UI.cruz} /></button>
      </div>
      {error ? <span className="vacio">No se han podido cargar los iconos.</span>
        : !iconos ? <span className="vacio">Cargando…</span>
        : !hay ? <span className="vacio">Este icono no tiene variantes: se usa tal cual.</span>
        : (
          <div className="sub-iconos-rejilla" role="radiogroup" aria-label="Icono concreto">
            <button type="button" role="radio" aria-checked={!esIconoCompendio(actual)} className={`sub-icono ${!esIconoCompendio(actual) ? 'on' : ''}`} title={`${NOMBRE_ICONO[principal]} (general)`} aria-label={`${NOMBRE_ICONO[principal]} (general)`} onClick={() => { if (esIconoCompendio(actual)) onElegir(undefined); }}>
              <IconoObjeto icono={principal} />
            </button>
            {lista.map((v) => (
              <button key={v.url} type="button" role="radio" aria-checked={actual === v.url} className={`sub-icono ${actual === v.url ? 'on' : ''}`} title={v.nombre} aria-label={v.nombre} onClick={() => onElegir(v.url)}>
                <img src={v.url} alt="" loading="lazy" />
              </button>
            ))}
            {!lista.length && <span className="vacio">Ninguno coincide.</span>}
          </div>
        )}
    </div>
  );
}

export function SelectorImagen({ etiqueta, url, icono, claseActiva = '', onImagen, onIcono, onQuitarIcono, onPreparando, lado, galeria }: {
  etiqueta: string; url?: string; icono?: string; claseActiva?: string;
  onImagen: (url?: string) => void; onIcono: (icono: ClaveIcono, quitarVariante: boolean) => void;
  onQuitarIcono?: () => void;
  onPreparando?: (valor: boolean) => void;
  /** Píxeles del lado mayor al que se reduce; sin él, el de las imágenes normales. */
  lado?: number;
  /** En vez de los iconos de objeto. */
  galeria?: ReactNode;
}) {
  const { prepararImagen } = useCofre();
  const fichero = useRef<HTMLInputElement>(null);
  const solicitud = useRef(0);
  const aplicarImagen = useRef(onImagen);
  aplicarImagen.current = onImagen;
  const [abierto, setAbierto] = useState<ClaveIcono | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => () => { solicitud.current++; onPreparando?.(false); }, [onPreparando]);

  async function subir(f: File) {
    const id = ++solicitud.current;
    setError(''); setOcupado(true); onPreparando?.(true);
    try {
      const nueva = await prepararImagen(f, lado);
      if (id === solicitud.current) aplicarImagen.current(nueva);
    } catch {
      if (id === solicitud.current) setError('No se ha podido abrir la imagen. Prueba con otro archivo.');
    } finally {
      if (id === solicitud.current) { setOcupado(false); onPreparando?.(false); }
    }
  }

  return (
    <fieldset className="ed-imagen" aria-label={etiqueta} disabled={ocupado} aria-busy={ocupado}>
      <div className="ed-archivo">
        <button type="button" className={`subir ${url ? 'con' : ''}`} aria-label={url ? 'Cambiar imagen' : 'Subir imagen'} onClick={() => fichero.current?.click()}>
          <Imagen src={url} alt={etiqueta} siFalla={<><Icono d={UI.camara} size={22} /><span>Subir imagen</span></>} />
        </button>
        {url && <button type="button" className="enlace" onClick={() => onImagen(undefined)}>Quitar imagen</button>}
        {!url && icono && onQuitarIcono && <button type="button" className="enlace" onClick={() => { onQuitarIcono(); setAbierto(null); }}>Quitar icono</button>}
        <input ref={fichero} type="file" accept="image/*" aria-label={etiqueta} hidden onChange={(e) => {
          const f = e.target.files?.[0]; e.target.value = ''; if (f) void subir(f);
        }} />
        {ocupado && <small role="status">Preparando imagen…</small>}
        {error && <small role="alert">{error}</small>}
      </div>
      {galeria ?? <div className="ed-imagen-col">
        <div className="iconos" role="radiogroup" aria-label="Icono general">
          {(Object.keys(ICONOS) as ClaveIcono[]).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={icono === k} aria-label={NOMBRE_ICONO[k]} title={NOMBRE_ICONO[k]}
              className={`slot ${icono === k ? `has ${claseActiva} on` : ''}`}
              onClick={() => { onIcono(k, esIconoCompendio(url) && icono !== k); setAbierto(k); }}>
              <IconoObjeto icono={k} />
            </button>
          ))}
        </div>
        {abierto && <SubIconos principal={abierto} actual={url} onElegir={onImagen} onCerrar={() => setAbierto(null)} />}
      </div>}
    </fieldset>
  );
}
