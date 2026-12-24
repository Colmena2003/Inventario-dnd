// Lo que no son reglas: el lema, qué es, su historia, cómo se juega, las preguntas para quien la lleve y su ilustración.
// Todo es opcional: una clase sin nada de esto se juega igual.

import { PAPELES, PREGUNTAS_EJEMPLO } from '../../domain/ambientacionCasera';
import type { Ambientacion, ClaseCasera, SubclaseCasera } from '../../domain/tiposCasero';
import { UI } from '../iconos';
import { iconoBg3Archivo } from '../iconosBg3';
import { Icono } from '../piezas';
import { SelectorImagen } from '../SelectorImagen';
import { Caja, Casillas } from './camposCaseros';

/** Píxeles de la ilustración, que se ve grande. */
const LADO_ILUSTRACION = 1200;

export function CamposAmbiente({ c, poner, onPreparando }: { c: ClaseCasera | SubclaseCasera; poner: (x: Partial<ClaseCasera>) => void; onPreparando: (si: boolean) => void }) {
  const clase = 'dadoGolpe' in c ? c : null, preguntas = c.preguntas ?? [];
  const texto = (k: 'lema' | 'descripcion' | 'historia' | 'comoSeJuega') => ({ value: c[k] ?? '', onChange: (e: { target: { value: string } }) => poner({ [k]: e.target.value || undefined } as Partial<Ambientacion>) });
  const fijar = (l: string[]) => poner({ preguntas: l.length ? l : undefined });
  const libre = PREGUNTAS_EJEMPLO.find((x) => !preguntas.includes(x));
  return (
    <div className="hb-rejilla hb-hoja">
      <Caja titulo="Su frase" ancho={6}><input maxLength={160} placeholder={clase ? 'La sangre recuerda lo que la boca calla.' : 'Donde se posa el cuervo, algo termina.'} {...texto('lema')} /></Caja>
      <Caja titulo="Qué es" ancho={6}><textarea rows={3} maxLength={4000} placeholder="Dos o tres líneas para quien la vea por primera vez" {...texto('descripcion')} /></Caja>
      <Caja titulo="Su historia" ancho={3}><textarea rows={7} maxLength={8000} placeholder="De dónde sale, quién la lleva, qué piensa el mundo de ella" {...texto('historia')} /></Caja>
      <Caja titulo="Cómo se juega" ancho={3}><textarea rows={7} maxLength={4000} placeholder="Qué haces en un turno normal y qué te hace dudar" {...texto('comoSeJuega')} /></Caja>
      <Caja titulo="Ilustración" ancho={6} grupo>
        <div className="hb-ilustracion"><SelectorImagen etiqueta="Ilustración" url={c.imagenUrl} lado={LADO_ILUSTRACION} onPreparando={onPreparando} onImagen={(imagenUrl) => poner({ imagenUrl })} onIcono={() => {}} galeria={<p className="hb-vacio">Apaisada queda mejor. Sale en su página y al elegirla.</p>} /></div>
      </Caja>
      {clase && (
        <>
          <Caja titulo="Qué hace en el grupo" ancho={6} grupo><Casillas titulo="Qué hace en el grupo" valor={clase.papeles ?? []} opciones={PAPELES.map((p) => ({ id: p.id, nombre: p.nombre, titulo: p.ayuda, icono: <img src={iconoBg3Archivo(p.icono) ?? ''} alt="" /> }))} onCambio={(papeles) => poner({ papeles: papeles.length ? papeles : undefined })} /></Caja>
          <Caja titulo="Lo que cuesta llevarla" ancho={6} grupo><Casillas una titulo="Lo que cuesta llevarla" valor={[clase.dificultad ?? 0]} opciones={[{ id: 0, nombre: 'Sin decir' }, { id: 1, nombre: 'Fácil' }, { id: 2, nombre: 'Con miga' }, { id: 3, nombre: 'Para expertos' }]} onCambio={([d]) => poner({ dificultad: (d || undefined) as ClaseCasera['dificultad'] })} /></Caja>
        </>
      )}
      <Caja titulo="Preguntas para quien la juegue" ancho={6} grupo ayuda="Salen al crear el personaje, para arrancar su historia.">
        {preguntas.map((x, i) => <div key={i} className="hb-par"><input value={x} maxLength={300} aria-label={`Pregunta ${i + 1}`} onChange={(e) => fijar(preguntas.map((y, j) => (j === i ? e.target.value : y)))} /><button type="button" className="ibtn" aria-label="Quitar la pregunta" onClick={() => fijar(preguntas.filter((_, j) => j !== i))}><Icono d={UI.cruz} size={12} /></button></div>)}
        <div className="hb-fichas"><button type="button" disabled={preguntas.length >= 8} onClick={() => fijar([...preguntas, ''])}>+ Escribir una</button>{libre && preguntas.length < 8 && <button type="button" onClick={() => fijar([...preguntas.filter((x) => x.trim()), libre])}>+ «{libre}»</button>}</div>
      </Caja>
    </div>
  );
}
