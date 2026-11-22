// Los iconos de acción, acción adicional y reacción de bg3.wiki: son los que representan estos conceptos en toda la app.

import accion from '../assets/accion/accion.png';
import adicional from '../assets/accion/adicional.png';
import reaccion from '../assets/accion/reaccion.png';
import { tipoAccion, type TipoAccion } from '../domain/habilidades';

export const ACCIONES: { id: TipoAccion; texto: string; src: string }[] = [
  { id: 'accion', texto: 'Acción', src: accion },
  { id: 'adicional', texto: 'Acción adicional', src: adicional },
  { id: 'reaccion', texto: 'Reacción', src: reaccion },
];

export function IconoAccion({ tipo, tam = 18 }: { tipo: TipoAccion; tam?: number }) {
  const a = ACCIONES.find((x) => x.id === tipo)!;
  return <img className="ic-accion" src={a.src} alt={a.texto} title={a.texto} width={tam} height={tam} />;
}

/** Un coste con su icono delante, si gasta acción, adicional o reacción. `texto` cambia lo que se lee. */
export function CosteConIcono({ coste, texto = coste, tam }: { coste: string; texto?: string; tam?: number }) {
  const tipo = tipoAccion(coste);
  if (!tipo) return <>{texto}</>;
  return <span className="coste-accion"><IconoAccion tipo={tipo} tam={tam} />{texto}</span>;
}

/** Con «pedir confirmación» (A5.7): la casilla «Gasta su acción» de los diálogos de usar un rasgo o lanzar un conjuro. */
export function PreguntaGasto({ recurso, si, onCambiar }: { recurso: 'accion' | 'adicional' | 'reaccion' | 'objeto'; si: boolean; onCambiar: (si: boolean) => void }) {
  const texto = recurso === 'accion' ? 'su acción' : recurso === 'adicional' ? 'su acción adicional' : recurso === 'reaccion' ? 'su reacción' : 'su interacción con un objeto';
  return (
    <label className="pregunta-gasto">
      <input type="checkbox" checked={si} onChange={(e) => onCambiar(e.target.checked)} />
      {recurso !== 'objeto' && <IconoAccion tipo={recurso} tam={16} />}Gasta {texto}
    </label>
  );
}
