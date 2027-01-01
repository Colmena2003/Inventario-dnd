// Piezas de las campañas: la portada (su imagen o, si no tiene, un emblema con los colores que salen de su
// nombre), el formulario de sus datos y el diálogo con el que el DM los cambia desde dentro de la campaña.

import { useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { NOMBRE_MAX, PREMISA_MAX, type DatosCampana } from '../domain/campanas';
import { herramientasDe, mismasHerramientas } from '../domain/herramientas';
import type { Party } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { CuotaLlena } from '../domain/imagenes';
import { useEscape } from './Dialogos';
import { useCerrarSinPerder } from './preguntar';
import { SelectorHerramientas } from './Herramientas';
import { UI } from './iconos';
import { JUEGO } from './iconosJuego';
import { reducirImagen } from './interaccion';
import { Esquinas, Icono } from './piezas';
import { exportarCampana, nombreArchivo } from '../domain/copia';

/** Descarga un texto como archivo, desde el propio navegador. */
export function descargarTexto(nombre: string, texto: string, tipo = 'application/json') {
  const url = URL.createObjectURL(new Blob([texto], { type: tipo }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** Lado mayor de la portada: se ve grande en la pantalla de inicio. */
export const LADO_PORTADA = 1600;

/** Un tono fijo para cada campaña, para que las que no tienen portada no se parezcan entre sí. */
const tonoDe = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 17);

/** `semilla`: lo que decide el color sin portada (el código de la campaña; si no hay, su nombre). */
export function Portada({ party, semilla, className = '' }: { party: Pick<Party, 'nombre' | 'imagenUrl'>; semilla?: string; className?: string }) {
  if (party.imagenUrl) return <img className={`portada ${className}`} src={party.imagenUrl} alt="" draggable={false} />;
  return (
    <div className={`portada portada-vacia ${className}`} style={{ '--h': tonoDe(semilla ?? (party.nombre || '?')) } as CSSProperties} aria-hidden="true">
      <svg viewBox="0 0 512 512"><path d={JUEGO.cofre} /></svg>
    </div>
  );
}

export const datosDe = (p: Party): DatosCampana => ({
  nombre: p.nombre, imagenUrl: p.imagenUrl, premisa: p.premisa, ambientacion: p.ambientacion, dirige: p.dirige, proximaSesion: p.proximaSesion,
});

/**
 * Los campos de una campaña. La portada se reduce aquí; `subir` decide qué hacer con ella (dentro de una
 * campaña compartida se sube al almacenamiento; al crearla, se queda en data URL hasta que tenga código).
 */
export function CamposCampana({ datos, onCambio, semilla, subir = (f) => reducirImagen(f, LADO_PORTADA) }: {
  datos: DatosCampana;
  onCambio: (d: DatosCampana) => void;
  /** Código de la campaña, para que la portada vacía tenga el mismo color que en la pantalla de inicio. */
  semilla?: string;
  subir?: (f: File) => Promise<string>;
}) {
  const fichero = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  const poner = <K extends keyof DatosCampana>(k: K, v: DatosCampana[K]) => onCambio({ ...datos, [k]: v });
  const [error, setError] = useState<string | null>(null);
  // Mientras sube la portada se puede seguir escribiendo: al llegar se pone sobre lo último, no sobre lo que había
  const vivos = useRef({ datos, onCambio });
  vivos.current = { datos, onCambio };
  const elegirImagen = async (f: File | undefined) => {
    if (!f) return;
    setSubiendo(true); setError(null);
    try {
      const imagenUrl = await subir(f);
      vivos.current.onCambio({ ...vivos.current.datos, imagenUrl });
    } catch (e) {
      setError(e instanceof CuotaLlena ? e.message : `«${f.name}» no se puede abrir como imagen. Prueba con PNG, JPG o WebP`);
    } finally { setSubiendo(false); }
  };
  return (
    <div className="camp-campos">
      <div className="camp-portada-campo">
        <button type="button" className="camp-portada-btn" onClick={() => fichero.current?.click()} aria-label={datos.imagenUrl ? 'Cambiar la portada' : 'Elegir una portada'}>
          <Portada party={{ nombre: datos.nombre, imagenUrl: datos.imagenUrl }} semilla={semilla} />
          <span className="camp-portada-txt"><Icono d={UI.camara} size={18} />{subiendo ? 'Subiendo…' : datos.imagenUrl ? 'Cambiar portada' : 'Elegir portada'}</span>
        </button>
        {datos.imagenUrl && <button type="button" className="camp-quitar" onClick={() => poner('imagenUrl', undefined)}>Quitar portada</button>}
        <input ref={fichero} type="file" accept="image/*" hidden onChange={(e) => { void elegirImagen(e.target.files?.[0]); e.target.value = ''; }} />
        {error && <p className="ed-error" role="alert">{error}</p>}
      </div>
      <div className="camp-textos">
        <label className="camp-campo">
          <span className="k">Nombre de la campaña</span>
          <input value={datos.nombre} maxLength={NOMBRE_MAX} placeholder="La maldición de Strahd" onChange={(e) => poner('nombre', e.target.value)} autoFocus />
        </label>
        <label className="camp-campo">
          <span className="k">Premisa <small>{(datos.premisa ?? '').length}/{PREMISA_MAX}</small></span>
          <textarea
            value={datos.premisa ?? ''} maxLength={PREMISA_MAX} rows={5}
            placeholder="Una niebla antinatural ha encerrado a los aventureros en Barovia, un valle gobernado por un vampiro…"
            onChange={(e) => poner('premisa', e.target.value)}
          />
        </label>
        <div className="camp-fila">
          <label className="camp-campo">
            <span className="k">Ambientación</span>
            <input value={datos.ambientacion ?? ''} maxLength={60} placeholder="Ravenloft" onChange={(e) => poner('ambientacion', e.target.value)} />
          </label>
          <label className="camp-campo">
            <span className="k">Dirige</span>
            <input value={datos.dirige ?? ''} maxLength={40} placeholder="Nombre del DM" onChange={(e) => poner('dirige', e.target.value)} />
          </label>
          <label className="camp-campo">
            <span className="k">Próxima sesión</span>
            <input type="date" value={datos.proximaSesion ?? ''} onChange={(e) => poner('proximaSesion', e.target.value)} />
          </label>
        </div>
      </div>
    </div>
  );
}

export type PestanaDatos = 'datos' | 'herramientas';

/** Datos y herramientas de la campaña abierta: el DM los cambia; el resto los ve. */
export function DialogoDatosCampana({ onCerrar, inicial = 'datos' }: { onCerrar: () => void; inicial?: PestanaDatos }) {
  const { estado, rol, sync, cambiarDatosCampana, cambiarHerramientas, prepararImagen } = useCofre();
  const [pestana, setPestana] = useState<PestanaDatos>(inicial);
  const [datos, setDatos] = useState(() => datosDe(estado.party));
  const [herramientas, setHerramientas] = useState(() => herramientasDe(estado));
  const [error, setError] = useState<string | null>(null);
  // Escape o un clic fuera no tiran lo escrito sin preguntar (como los demás editores)
  const cerrar = useCerrarSinPerder([datos, herramientas], onCerrar);
  useEscape(cerrar);
  const esDm = rol?.tipo === 'dm';
  const lienzo = document.querySelector<HTMLElement>('.lienzo');
  if (!lienzo) return null;
  // Solo se guarda lo que ha cambiado: cada guardado viaja a toda la mesa
  const guardar = () => {
    const m = JSON.stringify(datos) === JSON.stringify(datosDe(estado.party)) ? null : cambiarDatosCampana(datos);
    if (m) { setError(m); setPestana('datos'); return; }
    const mh = mismasHerramientas(herramientas, herramientasDe(estado)) ? null : cambiarHerramientas(herramientas);
    if (mh) setError(mh);
    else onCerrar();
  };
  return createPortal(
    <>
      <div className="velo" onClick={cerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="dc-t" className={`panel dialogo camp-dialogo ${pestana === 'herramientas' ? 'herr-dialogo' : ''}`}>
        <Esquinas />
        <header>
          <h2 id="dc-t">{pestana === 'datos' ? 'Datos de la campaña' : 'Herramientas de la campaña'}</h2>
          <nav className="camp-pasos" role="tablist" aria-label="Apartados">
            <button type="button" role="tab" aria-selected={pestana === 'datos'} className={`camp-paso ${pestana === 'datos' ? 'on' : ''}`} onClick={() => setPestana('datos')}>
              <Icono d={UI.lapiz} size={16} />Datos
            </button>
            <button type="button" role="tab" aria-selected={pestana === 'herramientas'} className={`camp-paso ${pestana === 'herramientas' ? 'on' : ''}`} onClick={() => setPestana('herramientas')}>
              <Icono d={UI.engranaje} size={16} />Herramientas
            </button>
          </nav>
        </header>
        {pestana === 'herramientas' ? <>
          <SelectorHerramientas valor={herramientas} onCambio={(h) => { setHerramientas(h); setError(null); }} soloLectura={!esDm} />
          {!esDm && <p>Solo el DM elige las herramientas de la campaña.</p>}
        </> : esDm ? (
          <CamposCampana datos={datos} semilla={sync.activa?.id} onCambio={(d) => { setDatos(d); setError(null); }} subir={(f) => prepararImagen(f, LADO_PORTADA)} />
        ) : (
          <p>Solo el DM cambia los datos de la campaña. Los ves en la pantalla de inicio al pasar el ratón por su portada.</p>
        )}
        {error && <span className="ed-error" role="alert">{error}</span>}
        {esDm && pestana === 'datos' && (
          <p className="camp-copia">
            <button type="button" className="pbtn" onClick={() => descargarTexto(nombreArchivo(estado), exportarCampana(estado))}>
              <Icono d={UI.cofre} />Descargar una copia
            </button>
            <span>Un archivo con toda la campaña, para guardarlo o abrirlo como campaña nueva desde la pantalla de inicio. Las imágenes van como enlaces.</span>
          </p>
        )}
        <div className="acciones">
          <button type="button" className="btn sec" onClick={onCerrar}>{esDm ? 'Cancelar' : 'Cerrar'}</button>
          {esDm && <button type="button" className="btn pri" onClick={guardar}>Guardar</button>}
        </div>
      </section>
    </>,
    lienzo,
  );
}
