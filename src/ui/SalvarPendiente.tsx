// El botón dorado de lo que espera en una tarjeta (domain/salvacionesPendientes.ts): «Tirar salvación de DES» para
// quien tiene que salvar, o, ante el golpe de una criatura, sus reacciones (Escudo…) y «Recibir el golpe». Lo ve su
// jugador y el Máster (las criaturas, solo el Máster); a los demás, la tarjeta les dice «pendiente». Sale en el
// registro (FilasTarjeta.tsx) y encima de la barra de mano del tablero (mesa/CombateMesa.tsx).

import { useState } from 'react';
import { reaccionesDe } from '../domain/reacciones';
import { mejorasAtaque, prepararMejora, type IdMejora } from '../domain/mejorasAtaque';
import { primerNombre } from '../domain/reglas';
import { motivoResolver, prepararSalvacionPendiente, textoBoton, type PendienteObjetivo } from '../domain/salvacionesPendientes';
import { esperarTirada } from '../dados/espera';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { IconoAccion } from './IconoAccion';

/** Resolver lo pendiente de un objetivo: tira su salvación (con los dados en la mesa) o deja que el golpe llegue. */
export function useSalvarPendiente() {
  const { estado, rol, hacerMesa, lanzarDados } = useCofre();
  const avisar = useAvisar();
  const puede = (actorId: string) => !!rol && rol.tipo !== 'espectador' && !motivoResolver(estado, actorId, rol);
  const resolver = async (entradaId: string, actorId: string, p: PendienteObjetivo) => {
    if (p.tipo === 'ataque') { const m = hacerMesa({ tipo: 'salvar-pendiente', entradaId, actorId }); if (m) avisar(m, true); return; }
    const r = prepararSalvacionPendiente(estado, entradaId, actorId);
    if (!r.ok) { avisar(r.motivo, true); return; }
    lanzarDados(r.tirada);
    await esperarTirada(r.tirada.id);
    const m = hacerMesa({ tipo: 'salvar-pendiente', entradaId, actorId, salvacion: r.salvacion });
    if (m) avisar(m, true);
  };
  return { puede, resolver };
}

/** El botón (o los botones, ante un golpe) de un objetivo que espera. */
export function BotonPendiente({ entradaId, actorId, pendiente, conNombre }: { entradaId: string; actorId: string; pendiente: PendienteObjetivo; conNombre?: string }) {
  const { estado, usarReaccion } = useCofre();
  const { puede, resolver } = useSalvarPendiente();
  const avisar = useAvisar();
  const [tirando, setTirando] = useState(false);
  if (!puede(actorId)) return <small className="pend-txt">pendiente</small>;
  const ir = () => { setTirando(true); void resolver(entradaId, actorId, pendiente).finally(() => setTirando(false)); };
  const reacciones = pendiente.tipo === 'ataque' ? reaccionesDe(estado, actorId, 'te-atacan') : [];
  return (
    <span className="pend-botones">
      {reacciones.map((r) => (
        <button key={r.habilidad.id} type="button" className="apl-btn tj-reaccion" title={r.def.texto} disabled={tirando}
          onClick={() => {
            const m = usarReaccion(actorId, r.habilidad.id);
            if (m) { avisar(m, true); return; }
            avisar(`${primerNombre(estado.personajes.find((x) => x.id === actorId)?.nombre ?? '')} usa ${r.habilidad.nombre}`);
            // Con la reacción puesta (Escudo: +5 a la CA), el golpe se resuelve contra su CA nueva
            ir();
          }}>
          <IconoAccion tipo="reaccion" tam={15} />{r.habilidad.nombre}
        </button>
      ))}
      <button type="button" className="btn-oro" disabled={tirando} onClick={ir}>
        {tirando ? 'Tirando…' : `${conNombre ? `${conNombre}: ` : ''}${textoBoton(pendiente)}`}
      </button>
    </span>
  );
}

/**
 * Lo que quien ataca puede gastar antes de saber si impacta (domain/mejorasAtaque.ts): Ataque preciso, Inspiración
 * bárdica, Golpe guiado. Tira el dado en la mesa y lo suma al ataque; la tarjeta vuelve a mirar si impacta.
 */
export function BotonesMejora({ entradaId, personajeId }: { entradaId: string; personajeId: string }) {
  const { estado, hacerMesa, lanzarDados } = useCofre();
  const avisar = useAvisar();
  const [tirando, setTirando] = useState(false);
  const mejoras = mejorasAtaque(estado, personajeId);
  if (!mejoras.length) return null;
  const usar = async (id: IdMejora) => {
    const r = prepararMejora(estado, personajeId, id);
    if (!r.ok) { avisar(r.motivo, true); return; }
    setTirando(true);
    try {
      lanzarDados(r.tirada);
      await esperarTirada(r.tirada.id);
      const m = hacerMesa({ tipo: 'mejorar-ataque', entradaId, personajeId, mejora: id, tirada: r.tirada });
      if (m) avisar(m, true);
    } finally { setTirando(false); }
  };
  return (
    <div className="tj-reacciones mejoras">
      {mejoras.map((m) => (
        <button key={m.id} type="button" className="btn-oro" title={m.texto} disabled={tirando} onClick={() => void usar(m.id)}>
          {m.nombre} +{m.formula}
        </button>
      ))}
    </div>
  );
}
