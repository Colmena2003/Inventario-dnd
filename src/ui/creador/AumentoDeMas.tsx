// El aviso de un personaje hecho cuando el compendio sumaba dos veces el aumento de su raza (domain/aumentosDeAntes.ts): lo que
// suma, lo que da el manual y un botón para corregirlo. Va en el paquete del creador porque usa el compendio.

import { useEffect, useState } from 'react';
import { cargarCompendio } from '../../data/compendio';
import { aumentoDeMas, corregirAumento } from '../../domain/aumentosDeAntes';
import { ABREV_CAR, CARACTERISTICAS } from '../../domain/catalogo';
import type { EntradaCompendio, EntradaRaza } from '../../domain/compendio';
import { motivoSinPermiso } from '../../domain/roles';
import type { Caracteristica, Personaje } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';

const texto = (x: Partial<Record<Caracteristica, number>>) => CARACTERISTICAS.flatMap(([c]) => (x[c] ? [`+${x[c]} ${ABREV_CAR[c]}`] : [])).join(', ');

export function AumentoDeMas({ p }: { p: Personaje }) {
  const { estado, rol, ponerFichaCalculada } = useCofre();
  const avisar = useAvisar();
  const [razas, setRazas] = useState<EntradaRaza[] | null>(null);
  useEffect(() => {
    let vivo = true;
    cargarCompendio().then((l: EntradaCompendio[]) => { if (vivo) setRazas(l.filter((x): x is EntradaRaza => x.categoria === 'raza')); }).catch(() => { /* sin compendio no se puede comparar */ });
    return () => { vivo = false; };
  }, []);
  const x = razas && aumentoDeMas(p, razas);
  if (!x || motivoSinPermiso(estado, rol, { personajeId: p.id })) return null;
  const corregir = () => {
    const m = ponerFichaCalculada(p.id, corregirAumento(estado, p, x));
    avisar(m ?? `${x.raza}: ${texto(x.ahora)}`, !!m);
  };
  return (
    <div className="rs-mods" role="note" data-sin-arrastre>
      <h4>Tu raza suma de más</h4>
      <p className="ayuda">Al crearlo, la web sumó dos veces el aumento de la raza: tiene <b>{texto(x.antes)}</b> y el manual da <b>{texto(x.ahora)}</b>.</p>
      <button type="button" className="chip" onClick={corregir}>Corregir a {texto(x.ahora)}</button>
    </div>
  );
}
