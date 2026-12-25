// Una campaña recién creada: lo primero que se ve en el inventario, las fichas y las estadísticas es cómo empezar.
import { useCofre } from '../store/cofre';
import { useEditorPersonaje } from './editorPersonajeCtx';
import { UI } from './iconos';
import { PantallaVacia } from './piezas';

export function SinPersonajes({ onInvitar }: { onInvitar?: () => void }) {
  const { rol, sync } = useCofre();
  const editorPj = useEditorPersonaje();
  if (rol?.tipo === 'espectador') return <PantallaVacia icono={UI.persona} titulo="Aún no hay personajes">En cuanto alguien cree el suyo, saldrá aquí.</PantallaVacia>;
  const invita = rol?.tipo === 'dm' && !sync.activa?.local && onInvitar;
  return (
    <PantallaVacia icono={UI.persona} titulo="Aún no hay personajes" accion={{ texto: 'Crear un personaje', hacer: () => editorPj.nuevo() }}
      otra={!!invita && { texto: 'Invitar a los jugadores', hacer: invita }}>
      {invita ? 'Pásales el código de la campaña y cada uno creará el suyo al entrar. Si lo prefieres, créalos tú.' : 'Crea el primero: el asistente te lleva paso a paso y calcula la ficha.'}
    </PantallaVacia>
  );
}
