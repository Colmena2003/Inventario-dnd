// «Elegir destino» en la tarjeta de lo que teletransporta: quien lo usa ya lo ha elegido al lanzarlo, y desde aquí lo repite
// si lo dejó. Si se mueve otro (Torcer el espacio), lo coloca el Máster cuando falla su salvación; el aliado al que se lo da un
// rasgo (`teleporta`), él mismo.

import { fichaDeActor } from '../domain/fichas';
import { teletransporteDe } from '../domain/teletransporte';
import { teletransportar } from '../store/teletransporte';
import { useCofre } from '../store/cofre';

export function BotonTeletransporte({ nombre, descripcion, mueve, teleporta, quien, objetivoId, fecha }: { nombre: string; descripcion?: string; mueve?: number; teleporta?: number; quien?: string | null; objetivoId?: string; fecha: number }) {
  const { estado, rol } = useCofre();
  const t = teleporta ? { pies: teleporta, objetivo: true as const, andando: undefined } : teletransporteDe(nombre, descripcion, mueve);
  const actorId = objetivoId ?? quien ?? undefined;
  if (!t || !actorId || !!t.objetivo !== !!objetivoId || (estado.registro ?? []).find((x) => x.tipo === 'lanzamiento')?.fecha !== fecha) return null;
  if (rol?.tipo !== 'dm' && !(rol?.tipo === 'jugador' && rol.personajeId === actorId)) return null;
  if (!estado.mesa?.activa || !fichaDeActor(estado, estado.mesa.activa, actorId)) return null;
  return <button type="button" className="tj-boton sec" onClick={() => teletransportar({ actorId, nombre: nombre.split(/: | \(/)[0], pies: t.pies, andando: t.andando })}>Elegir destino en el mapa</button>;
}
