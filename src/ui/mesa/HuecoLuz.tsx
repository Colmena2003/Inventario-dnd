// El hueco de la luz en el token de un personaje (encargo de la dueña, 2026-12-20): al elegir tu token sale un
// circulito en su esquina para ponerte en la mano libre una antorcha, una lámpara o una linterna de tu inventario. Con
// ella puesta se queda siempre a la vista (todos ven quién lleva luz) y se enciende y se apaga sin quitarla. Las reglas,
// en domain/luzMano.ts; la luz que da, en vision.ts.
import type { MouseEvent } from 'react';
import { edicionLuz, gastoEncender, lucesEnMano, lucesEnMochila, type ModoLuz } from '../../domain/luzMano';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { ICONOS } from '../iconosObjeto';
import { useMenuContextual } from '../Menu';

export function HuecoLuz({ pjId, sel, esDm }: { pjId: string; sel: boolean; esDm: boolean }) {
  const { estado, rol, luzMano } = useCofre();
  const menu = useMenuContextual();
  const avisar = useAvisar();
  const puede = esDm || (rol?.tipo === 'jugador' && rol.personajeId === pjId);
  const enMano = lucesEnMano(estado, pjId)[0];
  if (!enMano && !(sel && puede)) return null;
  const encendida = !!enMano && !enMano.apagada;
  const coste = gastoEncender(edicionLuz(estado, pjId)) === 'accion' ? 'acción' : 'acción adicional';
  const hacer = (id: string, modo: ModoLuz) => { const m = luzMano(pjId, id, modo); if (m) avisar(m, true); };

  const abrir = (e: MouseEvent) => {
    e.stopPropagation();
    if (!puede) return;
    if (enMano) {
      menu(e, [
        { titulo: `${enMano.nombre} · ${encendida ? 'encendida' : 'apagada'}` },
        encendida
          ? { texto: 'Apagar', onClick: () => hacer(enMano.id, 'apagar') }
          : { texto: `Encender (en combate, ${coste})`, onClick: () => hacer(enMano.id, 'encender') },
        { texto: 'Guardar en la mochila', onClick: () => hacer(enMano.id, 'guardar') },
      ]);
      return;
    }
    const mochila = lucesEnMochila(estado, pjId);
    menu(e, [
      { titulo: 'Luz en la mano libre' },
      ...(mochila.length
        ? mochila.map((o) => ({ texto: `${o.nombre}${o.cantidad > 1 ? ` (×${o.cantidad})` : ''}`, onClick: () => hacer(o.id, 'poner') }))
        : [{ texto: 'No llevas antorcha, lámpara ni linterna', onClick: () => undefined, desactivada: true }]),
    ]);
  };

  const pista = enMano ? `${enMano.nombre} ${encendida ? 'encendida' : 'apagada'}${puede ? ' · pulsa para encenderla, apagarla o guardarla' : ''}` : 'Ponerte una luz en la mano libre';
  return (
    <button type="button" className={`mf-luzbtn ${enMano ? (encendida ? 'on' : 'apagada') : 'vacia'}`} title={pista} aria-label={pista}
      disabled={!puede} onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()} onClick={abrir}>
      <svg viewBox="0 0 512 512" aria-hidden="true"><path d={ICONOS.torch} /></svg>
    </button>
  );
}
