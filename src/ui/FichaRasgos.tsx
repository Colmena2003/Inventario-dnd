// Pestaña de rasgos de la ficha (sin los conjuros, que tienen la suya): a la izquierda la lista, en el orden que elija
// el jugador arrastrando y con sus tiradas a un clic; a la derecha, el elegido con sus datos en cajas y su texto.

import { lazy, Suspense, useMemo, useState, type CSSProperties } from 'react';
import { PREFIJO_MAESTRIA } from '../domain/maestrias';
import { esConjuro } from '../domain/conjuros';
import { habilidadesDeObjetos } from '../domain/habilidadesObjeto';
import type { BonosConjuro } from '../domain/habilidades';
import type { Hoja } from '../domain/hoja';
import { bonosDeHoja } from '../domain/lanzamiento';
import { describirMecanica } from '../domain/mecanicasRasgo';
import { duenoCasero } from '../domain/rasgosCaseros';
import { nivelTotal } from '../domain/reglas';
import { motivoSinPermiso } from '../domain/roles';
import type { HabilidadPj, Personaje, TipoHabilidadPj } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useEditorPersonaje } from './editorPersonajeCtx';
import { EditorHabilidad, estiloTipo, useAccionesRasgo, type AccionesRasgo } from './Habilidades';
import { UI } from './iconos';
import { vecinosDe } from './ListaRasgos';
import { useOrdenRasgos } from './ordenRasgos';
import { Icono } from './piezas';
import { IconoRasgo, sinIlustracion } from './glifos';
import { BarraRasgos, BotonOjo, CuerpoRasgo, esDeObjeto, FilaRasgo, origenDe } from './RasgoPiezas';

// Cambiar de arma una maestría (2024): se carga solo en esos rasgos (A5.2: fuera del paquete principal)
const CambiarMaestria = lazy(() => import('./CambiarMaestria').then((m) => ({ default: m.CambiarMaestria })));

export function PestanaRasgos({ p, h: hoja }: { p: Personaje; h: Hoja }) {
  const { estado, rol, colocarHabilidad } = useCofre();
  // Los de otro se leen: añadirlos y editarlos es de su jugador (y del DM)
  const ajena = !!motivoSinPermiso(estado, rol, { personajeId: p.id });
  const editorPj = useEditorPersonaje();
  const [elegido, setElegido] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const [tipo, setTipo] = useState<TipoHabilidadPj | null>(null);
  const bonos = useMemo(() => bonosDeHoja(hoja), [hoja]);
  const acciones = useAccionesRasgo(p, bonos);
  const nivelPj = nivelTotal(p);

  const todas = p.habilidades ?? [];
  const lista = todas.filter((x) => !esConjuro(x));
  const visibles = lista.filter((x) => !tipo || (x.tipo ?? 'otro') === tipo);
  const orden = useOrdenRasgos(visibles.map((x) => x.id), (id, destino, lado) => colocarHabilidad(p.id, id, destino, lado));
  // Los poderes de lo que lleva puesto, debajo: se usan igual, pero se van con el objeto
  const poderes = useMemo(() => habilidadesDeObjetos(estado, p).filter((x) => !esConjuro(x)), [estado, p]);
  const deObjetos = tipo ? [] : poderes;
  const actual = [...visibles, ...deObjetos].find((x) => x.id === elegido) ?? visibles[0] ?? deObjetos[0];
  const enEdicion = todas.find((x) => x.id === editando);

  return (
    <div className="rg">
      <div className="rg-lista">
        <BarraRasgos lista={lista} tipo={tipo} onTipo={setTipo} onNuevo={ajena ? undefined : () => setEditando('nuevo')} onHomebrew={ajena ? undefined : () => editorPj.homebrew(p)} />
        <ul className="rs-lista" data-orden-lista>
          {visibles.map((x) => (
            <FilaRasgo
              key={x.id} p={p} h={x} bonos={bonos} acciones={acciones} nivelPj={nivelPj} orden={orden} activa={actual?.id === x.id}
              onActivar={() => { setElegido(x.id); setEditando(null); }}
            />
          ))}
          {deObjetos.length > 0 && <li className="rs-sep">De tus objetos</li>}
          {deObjetos.map((x) => (
            <FilaRasgo
              key={x.id} p={p} h={x} bonos={bonos} acciones={acciones} nivelPj={nivelPj} activa={actual?.id === x.id}
              onActivar={() => { setElegido(x.id); setEditando(null); }}
            />
          ))}
          {!lista.length && !deObjetos.length && <li className="rs-vacio">Aún no hay rasgos.{!ajena && ' Añade con el «+» los de raza, clase o dotes con su texto completo.'}</li>}
        </ul>
      </div>

      <div className="rg-detalle">
        {editando === 'nuevo' ? (
          <EditorHabilidad p={p} onHecho={(id) => { setEditando(null); if (id) setElegido(id); }} />
        ) : enEdicion ? (
          <EditorHabilidad key={enEdicion.id} p={p} h={enEdicion} onHecho={() => setEditando(null)} vecinos={vecinosDe(visibles, enEdicion.id)} />
        ) : actual ? (
          <Detalle key={actual.id} p={p} x={actual} bonos={bonos} acciones={acciones} nivelPj={nivelPj} onEditar={ajena ? undefined : () => (actual.casero && (!actual.casero.dueno || duenoCasero(p, actual.casero.dueno)) ? editorPj.homebrew(p, actual.id) : setEditando(actual.id))} />
        ) : (
          <div className="rg-sin">
            <Icono d={UI.estrella} size={40} />
            <p>Elige un rasgo para ver qué hace y usarlo.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Detalle({ p, x, bonos, acciones, nivelPj, onEditar }: { p: Personaje; x: HabilidadPj; bonos: BonosConjuro; acciones: AccionesRasgo; nivelPj: number; onEditar?: () => void }) {
  const est = estiloTipo(x.tipo);
  return (
    <article className="rg-ficha" style={{ '--t': est.c } as CSSProperties}>
      <header>
        <span className="rs-tile grande"><IconoRasgo h={sinIlustracion(x)} tam={sinIlustracion(x).iconoUrl ? undefined : 36} /></span>
        <div>
          <h3>{x.nombre}</h3>
          <span className="rs-tag">{origenDe(x)}</span>
        </div>
        <span className="rg-ficha-acc">
          <BotonOjo h={x} acciones={acciones} />
          {/* El de un objeto se edita en el objeto */}
          {onEditar && !esDeObjeto(x) && <button type="button" className="rs-icono" aria-label={`Editar ${x.nombre}`} title="Editar" onClick={onEditar}><Icono d={UI.lapiz} size={14} /></button>}
        </span>
      </header>
      {/* Lo que hace solo: sus ataques ya están en la hoja y sus pasivas saltan al lanzar conjuros */}
      {x.mecanicas?.length ? <ul className="rg-mecanicas">{x.mecanicas.map((m, i) => <li key={i}>{describirMecanica(m)}</li>)}</ul> : null}
      {x.compendioId?.startsWith(PREFIJO_MAESTRIA) && <Suspense fallback={null}><CambiarMaestria p={p} x={x} /></Suspense>}
      <CuerpoRasgo p={p} h={x} bonos={bonos} acciones={acciones} nivelPj={nivelPj} zona />
    </article>
  );
}
