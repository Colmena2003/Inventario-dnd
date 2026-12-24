// El truco de la raza que se puede cambiar al acabar un descanso largo (alto elfo y Lorwyn de 2024, khoravar): en su rasgo de
// la ficha, un botón con el que tiene y la ventana de elegir conjuros. Va en el paquete del creador porque usa el compendio.

import { useEffect, useMemo, useState } from 'react';
import { cargarCompendio } from '../../data/compendio';
import type { EntradaCompendio } from '../../domain/compendio';
import { candidatos, cambiarTrucoRaza, trucoDeRaza } from '../../domain/conjurosOtorgados';
import { apuntarCambio, motivoTrasDescanso, varianteConTruco } from '../../domain/elegirRaza';
import { catalogoDeBorrador } from '../../domain/creador';
import { edicionPj } from '../../domain/ediciones';
import { nuevoId } from '../../domain/reglas';
import { motivoSinPermiso } from '../../domain/roles';
import type { HabilidadPj, Personaje } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { VentanaConjuros } from './ConjurosOtorgados';

export function TrucoDeRaza({ p, h }: { p: Personaje; h: HabilidadPj }) {
  const { estado, rol, ponerFichaCalculada } = useCofre();
  const avisar = useAvisar();
  const [lista, setLista] = useState<EntradaCompendio[] | null>(null);
  const [abierto, setAbierto] = useState(false);
  useEffect(() => {
    let vivo = true;
    cargarCompendio().then((l) => { if (vivo) setLista(l); }).catch(() => { /* sin compendio no hay lista de la que elegir */ });
    return () => { vivo = false; };
  }, []);
  const edicion = edicionPj(estado, p);
  const cat = useMemo(() => (lista ? catalogoDeBorrador(lista, { edicion, edicionConjuros: p.edicionConjuros }) : null), [lista, edicion, p.edicionConjuros]);
  const x = cat?.razas.find((r) => r.id === h.compendioId);
  const t = cat && x ? trucoDeRaza(p, x, cat.conjuros) : null;
  if (!cat || !x || !t || motivoSinPermiso(estado, rol, { personajeId: p.id })) return null;
  // El truco de mago del semielfo no se cambia al descansar: solo se elige si le falta
  const siempre = varianteConTruco(h), esDm = rol?.tipo === 'dm';
  if (siempre && t.actual) return null;
  const motivo = siempre || !t.actual ? null : motivoTrasDescanso(estado, h, esDm);
  const cambiar = (id?: string) => {
    if (!id) return;
    const q = cambiarTrucoRaza(p, x, id, cat.conjuros, () => nuevoId('h'));
    const m = ponerFichaCalculada(p.id, siempre || q === p ? q : { ...q, habilidades: q.habilidades!.map((y) => (y.id === h.id ? apuntarCambio(estado, y, esDm) : y)) });
    avisar(m ?? `${x.nombre}: ${cat.conjuros.find((s) => s.id === id)?.nombre}`, !!m);
  };
  return (
    <div className="rs-mods" data-sin-arrastre>
      <h4>Truco de tu {siempre ? 'linaje' : 'especie'}</h4>
      <button type="button" className="chip" disabled={!!motivo} onClick={() => setAbierto(true)}>{t.actual ? `${t.actual.nombre} · Cambiar` : 'Elegir'}</button>
      {!siempre && <p className="ayuda">{motivo ? `${motivo}.` : 'Se cambia al acabar un descanso largo.'}</p>}
      {abierto && <VentanaConjuros titulo="Elige el truco" origen={x.nombre} opciones={candidatos(cat.conjuros, t.filtro)} elegidos={t.actual?.compendioId ? [t.actual.compendioId] : []} max={1} onCambio={([id]) => cambiar(id)} onCerrar={() => setAbierto(false)} />}
    </div>
  );
}
