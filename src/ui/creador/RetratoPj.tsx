// El retrato del personaje: un marco con su imagen que se añade, se cambia (también arrastrando un archivo encima) y se
// quita. Lo usan el creador guiado y el editor «Crear a mano», así que la imagen se ve igual en los dos. La imagen se
// reduce aquí y se queda como data-URL en el borrador: se sube al almacenamiento una sola vez, al guardar el personaje.

import { useRef, useState, type CSSProperties } from 'react';
import { Capa } from '../Capa';
import { useEscape } from '../Dialogos';
import { UI } from '../iconos';
import { LADO_IMAGEN, reducirImagen } from '../interaccion';
import { Esquinas, Icono } from '../piezas';
import { Imagen } from '../Imagen';

/** El token se ve, como mucho, a unos 400 px (ampliado con Mayús + Z): con 600 de lado sobra y pesa poco. */
const LADO_TOKEN = 600;

/**
 * `tipo: 'token'`: la misma pieza para la imagen del token de la Mesa, que es otra imagen aparte del retrato (con su
 * propio marco, que trae el jugador): se enseña entera, sin recortar, y se guarda con la transparencia.
 */
export function RetratoPj({ imagenUrl, nombre, color, onCambiar, onQuitar, onError, tipo = 'retrato' }: {
  imagenUrl?: string; nombre: string; color: string; onCambiar: (dataUrl: string) => void; onQuitar: () => void; onError?: (texto: string) => void;
  tipo?: 'retrato' | 'token';
}) {
  const token = tipo === 'token';
  const fichero = useRef<HTMLInputElement>(null);
  const [encima, setEncima] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const poner = async (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) { onError?.('Eso no es una imagen'); return; }
    try { onCambiar(await reducirImagen(f, token ? LADO_TOKEN : LADO_IMAGEN)); } catch { onError?.('No se pudo leer la imagen'); }
  };
  return (
    <figure
      className={`cw-retrato ${token ? 'cw-token' : ''} ${imagenUrl ? 'con' : ''} ${encima ? 'encima' : ''}`} style={{ '--rc': color } as CSSProperties}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setEncima(true); } }}
      onDragLeave={() => setEncima(false)}
      onDrop={(e) => { e.preventDefault(); setEncima(false); void poner(e.dataTransfer.files[0]); }}
    >
      {token && <span className="cw-retrato-rotulo">Token de la Mesa</span>}
      {/* La caja junta el marco y sus botones: en el creador guiado los botones van encima de la imagen (asistente.css). */}
      <div className="cw-retrato-caja">
      <button type="button" className="cw-retrato-marco" aria-label={token ? (imagenUrl ? 'Cambiar la imagen del token' : 'Añadir la imagen del token') : imagenUrl ? 'Cambiar la imagen del personaje' : 'Añadir una imagen del personaje'} onClick={() => fichero.current?.click()}>
        <Imagen src={imagenUrl} alt={token ? `Token de ${nombre || 'tu personaje'}` : nombre ? `Retrato de ${nombre}` : 'Retrato del personaje'}
          siFalla={<span className="cw-retrato-vacio"><Icono d={UI.camara} size={token ? 30 : 44} />{token ? 'Añadir token' : 'Añadir imagen'}<small>{token ? 'con su marco; se verá entero' : 'o suelta un archivo aquí'}</small></span>} />
      </button>
      {imagenUrl && (
        <figcaption>
          <button type="button" className="pbtn" onClick={() => fichero.current?.click()}><Icono d={UI.camara} />Cambiar</button>
          <button type="button" className="pbtn" onClick={() => setConfirmar(true)}><Icono d={UI.papelera} />Quitar</button>
        </figcaption>
      )}
      </div>
      <input ref={fichero} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void poner(f); }} />
      {confirmar && <ConfirmarQuitar token={token} onCancelar={() => setConfirmar(false)} onQuitar={() => { setConfirmar(false); onQuitar(); }} />}
    </figure>
  );
}

/** Antes de quitar la imagen, se pregunta: quitarla por error es fácil y no se puede recuperar. */
function ConfirmarQuitar({ token, onCancelar, onQuitar }: { token: boolean; onCancelar: () => void; onQuitar: () => void }) {
  useEscape(onCancelar);
  return (
    <Capa>
      <div className="velo" onClick={onCancelar} />
      <section role="alertdialog" aria-modal="true" aria-labelledby="rq-t" className="panel dialogo rq-dialogo">
        <Esquinas />
        <header><h2 id="rq-t">{token ? 'Quitar el token' : 'Quitar la imagen'}</h2></header>
        <p>¿Estás seguro de que deseas eliminar {token ? 'el token' : 'la imagen'} de este personaje?</p>
        <div className="acciones">
          <button type="button" className="btn sec" onClick={onCancelar} autoFocus>Cancelar</button>
          <button type="button" className="btn peligro" onClick={onQuitar}>Eliminar</button>
        </div>
      </section>
    </Capa>
  );
}
