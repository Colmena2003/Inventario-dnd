// La pestaña Rasgos del registro: una columna de tarjetas con todo lo del personaje, conjuros incluidos. Se arrastran
// para ordenarlas (el mismo orden que en la ficha), tiran a un clic y se despliegan al pulsarlas. Lo desplegado lo
// recuerda cada navegador.

import { useCallback, useMemo, useState } from 'react';
import { esConjuro } from '../domain/conjuros';
import { habilidadesDeObjetos } from '../domain/habilidadesObjeto';
import { nivelTotal } from '../domain/reglas';
import { motivoSinPermiso } from '../domain/roles';
import type { HabilidadPj, Personaje, TipoHabilidadPj } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { EditorConjuro } from './EditorConjuroDiferido';
import { bonosDe, EditorHabilidad, useAccionesRasgo } from './Habilidades';
import { UI } from './iconos';
import { useOrdenRasgos } from './ordenRasgos';
import { Icono } from './piezas';
import { BarraRasgos, CuerpoRasgo, FilaRasgo } from './RasgoPiezas';

const CLAVE_ABIERTAS = 'cofre:habilidades-abiertas';
function leerAbiertas(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(CLAVE_ABIERTAS) ?? '[]') as string[]); } catch { return new Set(); }
}
function guardarAbiertas(s: Set<string>) {
  try { localStorage.setItem(CLAVE_ABIERTAS, JSON.stringify([...s].slice(-300))); } catch { /* solo se pierde al recargar */ }
}

function useAbiertas() {
  const [abiertas, setAbiertas] = useState(leerAbiertas);
  const fijar = useCallback((id: string, abrir: boolean) => {
    const s = leerAbiertas();
    if (abrir) s.add(id); else s.delete(id);
    guardarAbiertas(s);
    setAbiertas(s);
  }, []);
  return { abiertas, fijar };
}

/** Las filas que tiene al lado entre las que se ven, para las flechas del editor. */
export function vecinosDe(visibles: HabilidadPj[], id: string) {
  const i = visibles.findIndex((x) => x.id === id);
  return { arriba: visibles[i - 1]?.id, abajo: visibles[i + 1]?.id };
}

export function ListaRasgos({ p }: { p: Personaje }) {
  const { estado, rol, colocarHabilidad } = useCofre();
  // Los de otro se leen: añadirlos y editarlos es de su jugador (y del DM)
  const ajena = !!motivoSinPermiso(estado, rol, { personajeId: p.id });
  const bonos = useMemo(() => bonosDe(estado, p), [estado, p]);
  const acciones = useAccionesRasgo(p, bonos);
  const nivelPj = nivelTotal(p);
  const { abiertas, fijar } = useAbiertas();
  const [editando, setEditando] = useState<string | null>(null);
  const [tipo, setTipo] = useState<TipoHabilidadPj | null>(null);
  const lista = p.habilidades ?? [];
  const visibles = lista.filter((h) => !tipo || (h.tipo ?? 'otro') === tipo);
  const orden = useOrdenRasgos(visibles.map((h) => h.id), (id, destino, lado) => colocarHabilidad(p.id, id, destino, lado));
  const deObjetos = useMemo(() => (tipo ? [] : habilidadesDeObjetos(estado, p)), [estado, p, tipo]);
  const enEdicion = lista.find((h) => h.id === editando);

  return (
    <div className="rs-registro">
      <BarraRasgos lista={lista} tipo={tipo} onTipo={setTipo} onNuevo={ajena ? undefined : () => setEditando('nueva')} />
      {editando === 'nueva' && <EditorHabilidad p={p} onHecho={(id) => { setEditando(null); if (id) fijar(id, true); }} />}
      {enEdicion && esConjuro(enEdicion) && <EditorConjuro p={p} h={enEdicion} onHecho={() => setEditando(null)} />}
      <ul className="rs-lista" data-orden-lista>
        {visibles.map((h) => (editando === h.id && !esConjuro(h)
          ? <li key={h.id}><EditorHabilidad p={p} h={h} onHecho={() => setEditando(null)} vecinos={vecinosDe(visibles, h.id)} /></li>
          : (
            <FilaRasgo key={h.id} p={p} h={h} bonos={bonos} acciones={acciones} nivelPj={nivelPj} orden={orden} abierta={abiertas.has(h.id)} ojo onActivar={() => fijar(h.id, !abiertas.has(h.id))}>
              {abiertas.has(h.id) && (
                <div className="rs-cuerpo" data-sin-arrastre>
                  <CuerpoRasgo
                    p={p} h={h} bonos={bonos} acciones={acciones} nivelPj={nivelPj}
                    pie={(
                      <div className="rs-pie">
                        {h.conjuro?.efecto && !acciones.automatico && (
                          <button type="button" className="hab-mini" title="Pone su efecto temporal sobre este personaje" onClick={() => acciones.ponerEfecto(h)}>
                            <Icono d={UI.estrella} size={12} />Ponerme el efecto
                          </button>
                        )}
                        {!ajena && <button type="button" className="hab-mini" onClick={() => setEditando(h.id)}><Icono d={UI.lapiz} size={12} />Editar</button>}
                      </div>
                    )}
                  />
                </div>
              )}
            </FilaRasgo>
          )))}
        {deObjetos.length > 0 && <li className="rs-sep">De tus objetos</li>}
        {deObjetos.map((h) => (
          <FilaRasgo key={h.id} p={p} h={h} bonos={bonos} acciones={acciones} nivelPj={nivelPj} abierta={abiertas.has(h.id)} ojo onActivar={() => fijar(h.id, !abiertas.has(h.id))}>
            {abiertas.has(h.id) && <div className="rs-cuerpo"><CuerpoRasgo p={p} h={h} bonos={bonos} acciones={acciones} nivelPj={nivelPj} /></div>}
          </FilaRasgo>
        ))}
        {!lista.length && !deObjetos.length && editando !== 'nueva' && <li className="rs-vacio">Sin rasgos ni habilidades.{!ajena && ' Añade con el «+» los de raza, clase, dotes o conjuros con su texto completo.'}</li>}
      </ul>
    </div>
  );
}
