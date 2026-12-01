// [2024] Cambiar de arma una maestría tras un descanso largo, con el mismo menú de cartas del creador (VentanaOpciones).
// Va en su propio archivo para cargarse solo al abrir un rasgo de maestría (FichaRasgos.tsx).

import { useEffect, useState } from 'react';
import { cargarCompendio } from '../data/compendio';
import type { EntradaClase } from '../domain/compendio';
import { edicionPj } from '../domain/ediciones';
import { cambiarMaestria, cambioDeMaestrias, idMaestria, PREFIJO_MAESTRIA } from '../domain/maestrias';
import { claseDelCompendio } from '../domain/subclases';
import type { HabilidadPj, Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { VentanaOpciones } from './CompendioClases';

/** [2024] Maestría con armas: tras un descanso largo se cambia de arma con el mismo menú de cartas del creador. */
export function CambiarMaestria({ p, x }: { p: Personaje; x: HabilidadPj }) {
  const { estado, guardarHabilidad } = useCofre();
  const avisar = useAvisar();
  const [clases, setClases] = useState<EntradaClase[] | null>(null);
  const [abierta, setAbierta] = useState(false);
  useEffect(() => {
    let vivo = true;
    cargarCompendio().then((l) => { if (vivo) setClases(l.filter((y): y is EntradaClase => y.categoria === 'clase')); }).catch(() => { /* sin compendio, sin menú */ });
    return () => { vivo = false; };
  }, []);
  const edicion = edicionPj(estado, p);
  const cambio = clases && cambioDeMaestrias(p.clases.map((c) => claseDelCompendio(clases, c.clase, edicion)));
  if (!cambio) return null;
  const otras = new Set((p.habilidades ?? []).filter((h) => h.id !== x.id && h.compendioId?.startsWith(PREFIJO_MAESTRIA)).map((h) => h.compendioId));
  const elegir = (nombres: string[]) => {
    const o = cambio.eleccion.opciones?.find((y) => y.nombre === nombres[0]);
    if (!o || o.nombre === x.nombre) return;
    const m = guardarHabilidad(p.id, cambiarMaestria(x, o));
    if (m) { avisar(m); return; }
    avisar(`Maestría cambiada: ${o.nombre}`);
    setAbierta(false);
  };
  return (
    <>
      <ul className="rg-mecanicas">
        <li>{cambio.cambia === 'una' ? 'Tras un descanso largo puedes cambiar una de tus maestrías por la de otra arma.' : 'Tras un descanso largo puedes cambiar las armas de tus maestrías.'}</li>
      </ul>
      <p><button type="button" className="cv-elige sec" onClick={() => setAbierta(true)}>Cambiar de arma</button></p>
      {abierta && (
        <VentanaOpciones
          e={cambio.eleccion} clase={p.nombre} onCerrar={() => setAbierta(false)}
          seleccion={{ elegidos: [x.nombre], max: 1, bloqueado: (o) => (otras.has(idMaestria(o)) ? 'Ya la tienes' : undefined), onCambio: elegir }}
        />
      )}
    </>
  );
}
