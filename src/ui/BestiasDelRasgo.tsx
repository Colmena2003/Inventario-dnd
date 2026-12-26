// Dentro del rasgo Forma salvaje, en la ficha: qué bestias le deja su nivel y su círculo, qué gana al subir y un botón para
// quitar o añadir las suyas (la misma ventana de transformarse, abierta en su lista: FormaSalvaje.tsx).

import { Suspense, useState } from 'react';
import { edicionPj } from '../domain/ediciones';
import { esLuna, formasConocidasMax, nivelDruida } from '../domain/formaSalvaje';
import { formasConocidasDe, limiteDruida, siguienteLimite, textoLimite } from '../domain/formasDruida';
import type { HabilidadPj, Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { UI } from './iconos';
import { Icono } from './piezas';
import { ventanaDiferida } from './pantallaDiferida';

const DialogoForma = ventanaDiferida('la Forma salvaje', () => import('./FormaSalvaje').then((m) => m.DialogoForma));

export function BestiasDelRasgo({ p, h, puedeEditar }: { p: Personaje; h: HabilidadPj; puedeEditar: boolean }) {
  const { estado } = useCofre();
  const [editando, setEditando] = useState(false);
  const ed = edicionPj(estado, p);
  const limite = limiteDruida(p, ed);
  if (!limite) return null;
  const siguiente = siguienteLimite(p, ed);
  const nivel = nivelDruida(p);
  const extra = p.formasExtra?.length ?? 0;
  return (
    <div className="rs-mods" data-sin-arrastre>
      <h4>Tus bestias</h4>
      <p className="ayuda">
        Druida {nivel}{esLuna(p) ? ' (Círculo de la Luna)' : ''}: {textoLimite(limite)}.
        {ed === '2024' ? ` Conoces ${formasConocidasDe(p).length} de ${formasConocidasMax(nivel)}.` : p.formasOcultas?.length ? ` Has quitado ${p.formasOcultas.length} de la lista.` : ''}
        {extra > 0 && ` ${extra} fuera de tu nivel.`}
        {siguiente && ` A nivel ${siguiente.nivel}: ${textoLimite(siguiente.limite)}.`}
      </p>
      {puedeEditar && <button type="button" className="btn sec" onClick={() => setEditando(true)}><Icono d={UI.lapiz} size={14} />Editar mis bestias</button>}
      <Suspense fallback={null}>{editando && <DialogoForma p={p} h={h} editar onCerrar={() => setEditando(false)} />}</Suspense>
    </div>
  );
}
