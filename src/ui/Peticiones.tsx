// Quién eres en la barra superior y peticiones de objetos entre jugadores: al jugador del personaje que tiene
// el objeto (y al DM) le sale una tarjeta para aceptarlo o no; quien lo pidió ve en qué queda.

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { motivoPeticionCaducada, type Peticion } from '../domain/peticiones';
import { solicitudesParaMi, type SolicitudPersonaje } from '../domain/propiedad';
import { CLASE_RAREZA, primerNombre } from '../domain/reglas';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { UI } from './iconos';
import { Icono, IconoObjeto, iniciales } from './piezas';
import { Imagen } from './Imagen';

/** Botón de la barra con quién eres (para cambiarlo) y cuántas peticiones te esperan. */
export function ChipIdentidad({ onCambiar }: { onCambiar: () => void }) {
  const { estado, rol, actor } = useCofre();
  const pj = rol?.tipo === 'jugador' ? estado.personajes.find((p) => p.id === rol.personajeId) : undefined;
  const color = pj?.color ?? (rol?.tipo === 'dm' ? '#e2c27a' : '#8f846f');
  const texto = rol ? actor : '¿Quién eres?';
  return (
    <button type="button" className={`identidad ${rol?.tipo ?? 'nadie'}`} style={{ '--c': color } as CSSProperties} onClick={onCambiar} title="Cambiar quién eres">
      <span className="identidad-ic">
        <Imagen src={pj?.imagenUrl} alt="" siFalla={pj ? iniciales(pj.nombre) : <Icono d={rol?.tipo === 'dm' ? UI.corona : UI.ojo} size={16} />} />
      </span>
      <span className="identidad-t">
        <b>{texto}</b>
        <small>{rol?.tipo === 'espectador' ? 'Espectador' : rol?.tipo === 'dm' ? 'Director de juego' : rol ? 'Jugador' : 'Elige personaje'}</small>
      </span>
    </button>
  );
}

/** Peticiones para mí: las de mi personaje (o todas, si soy el DM). */
function useMias() {
  const { estado, rol } = useCofre();
  const lista = estado.peticiones ?? [];
  const recibidas = lista.filter((p) => p.estado === 'pendiente' && (rol?.tipo === 'dm' || (rol?.tipo === 'jugador' && p.dueno === rol.personajeId)));
  const enviadas = rol?.tipo === 'jugador' ? lista.filter((p) => p.solicitante === rol.personajeId) : [];
  return { recibidas, enviadas };
}

/** Las tarjetas flotantes de peticiones: las que me llegan, las mías pendientes y en qué han quedado. */
export function AvisosPeticiones() {
  const { estado, resolverPeticion, cancelarPeticion, sync } = useCofre();
  const avisar = useAvisar();
  const { recibidas, enviadas } = useMias();
  // Con cuentas, también las de llevar un personaje: las que me toca responder (soy su dueño o DM) y las mías
  const paraMi = solicitudesParaMi(sync.propiedad);
  const misSolicitudes = (sync.propiedad?.solicitudes ?? []).filter((s) => s.mia);
  const [plegado, setPlegado] = useState(false);
  // Avisa una vez de cada respuesta a una petición mía
  const vistas = useRef(new Set(enviadas.filter((p) => p.estado !== 'pendiente').map((p) => p.id)));
  useEffect(() => {
    for (const p of enviadas) {
      if (p.estado === 'pendiente' || vistas.current.has(p.id)) continue;
      vistas.current.add(p.id);
      const dueno = nombre(p.dueno);
      if (p.estado === 'aceptada') avisar(`${dueno} te ha dado ${p.objetoNombre}${p.cantidad > 1 ? ` ×${p.cantidad}` : ''}`);
      else if (p.estado === 'rechazada') avisar(p.motivo ? `No te llega: ${p.motivo}` : `${dueno} no te da ${p.objetoNombre}`, true);
    }
  });
  // Una petición nueva vuelve a desplegar la bandeja
  const n = recibidas.length + paraMi.length;
  useEffect(() => { if (n) setPlegado(false); }, [n]);
  const nombre = (id: string) => primerNombre(estado.personajes.find((x) => x.id === id)?.nombre ?? '¿?');
  const pendientes = enviadas.filter((p) => p.estado === 'pendiente');
  if (!recibidas.length && !pendientes.length && !paraMi.length && !misSolicitudes.length) return null;

  const responderPj = async (s: SolicitudPersonaje, aceptar: boolean) => {
    const m = await sync.responderSolicitud(s.id, aceptar);
    const quien = s.nombre?.trim() || 'Quien lo pidió';
    if (m) avisar(m, true);
    else avisar(aceptar ? `${quien} ya puede llevar a ${nombre(s.personajeId)}` : `Has rechazado que ${quien.toLowerCase() === 'quien lo pidió' ? 'lo lleve' : `${quien} lleve`} a ${nombre(s.personajeId)}`);
  };

  const responder = (p: Peticion, aceptar: boolean) => {
    const caducada = aceptar ? motivoPeticionCaducada(estado, p) : null;
    const m = resolverPeticion(p.id, aceptar);
    if (m) avisar(m, true);
    else if (caducada) avisar(`${caducada}: la petición se cierra`, true);
    else avisar(aceptar ? `${p.objetoNombre} → ${nombre(p.solicitante)}` : `Has rechazado dar ${p.objetoNombre} a ${nombre(p.solicitante)}`);
  };

  return (
    <aside className={`peticiones ${plegado ? 'plegada' : ''}`} aria-label="Peticiones de objetos" aria-live="polite">
      <button type="button" className="pet-cab" onClick={() => setPlegado((x) => !x)} aria-expanded={!plegado}>
        <Icono d={UI.mano} size={16} />
        <b>Peticiones</b>
        {n > 0 && <span className="pet-n">{n}</span>}
        <Icono d={UI.flecha} size={12} />
      </button>
      {!plegado && (
        <ul>
          {paraMi.map((s) => {
            const pj = estado.personajes.find((x) => x.id === s.personajeId);
            return (
              <li key={s.id} className="pet recibida pet-personaje" style={{ '--c': pj?.color ?? '#c9a65a' } as CSSProperties}>
                <span className="pet-retrato"><Imagen src={pj?.imagenUrl} alt="" siFalla={iniciales(pj?.nombre ?? '?')} /></span>
                <p>
                  <b className="pet-quien">{s.nombre?.trim() || 'Alguien'}</b> quiere llevar a <b>{pj?.nombre ?? 'un personaje'}</b>
                  {' '}(otro jugador u otro dispositivo tuyo). Si aceptas, lo llevaréis los dos.
                </p>
                <div className="pet-botones">
                  <button type="button" className="btn pri" onClick={() => void responderPj(s, true)}>Aceptar</button>
                  <button type="button" className="btn sec" onClick={() => void responderPj(s, false)}>No</button>
                </div>
              </li>
            );
          })}
          {misSolicitudes.map((s) => (
            <li key={s.id} className="pet enviada pet-personaje">
              <span className="pet-retrato">{iniciales(nombre(s.personajeId))}</span>
              <p>Has pedido llevar a <b>{nombre(s.personajeId)}</b>. Esperando a que su jugador o el DM acepten…</p>
              <button type="button" className="btn sec" onClick={() => void sync.responderSolicitud(s.id, false)}>Retirar</button>
            </li>
          ))}
          {recibidas.map((p) => {
            const quien = estado.personajes.find((x) => x.id === p.solicitante);
            // Si su dueño ya lo dio o lo vendió, no hay nada que dar: solo se cierra
            const caducada = motivoPeticionCaducada(estado, p);
            return (
              <li key={p.id} className="pet recibida" style={{ '--c': quien?.color ?? '#c9a65a' } as CSSProperties}>
                <span className={`slot has ${CLASE_RAREZA[p.rareza]}`}><IconoObjeto icono={p.icono} /></span>
                <p>
                  <b className="pet-quien">{p.autor}</b> quiere coger <b className={CLASE_RAREZA[p.rareza]} style={{ color: 'var(--rc)' }}>{p.objetoNombre}</b>
                  {p.cantidad > 1 && ` ×${p.cantidad}`} del inventario de <b>{nombre(p.dueno)}</b>
                  {caducada && <> · <i>ya no lo tiene</i></>}
                </p>
                <div className="pet-botones">
                  {caducada
                    ? <button type="button" className="btn sec" onClick={() => responder(p, true)}>Cerrar</button>
                    : <>
                      <button type="button" className="btn pri" onClick={() => responder(p, true)}>Dárselo</button>
                      <button type="button" className="btn sec" onClick={() => responder(p, false)}>No</button>
                    </>}
                </div>
              </li>
            );
          })}
          {pendientes.map((p) => (
            <li key={p.id} className="pet enviada">
              <span className={`slot has ${CLASE_RAREZA[p.rareza]}`}><IconoObjeto icono={p.icono} /></span>
              {motivoPeticionCaducada(estado, p)
                ? <p>Has pedido <b>{p.objetoNombre}</b> a <b>{nombre(p.dueno)}</b>, pero ya no lo tiene.</p>
                : <p>Has pedido <b>{p.objetoNombre}</b>{p.cantidad > 1 && ` ×${p.cantidad}`} a <b>{nombre(p.dueno)}</b>. Esperando respuesta…</p>}
              <button type="button" className="btn sec" onClick={() => cancelarPeticion(p.id)}>{motivoPeticionCaducada(estado, p) ? 'Quitar' : 'Cancelar'}</button>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
