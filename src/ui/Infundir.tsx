// Infundir un objeto (artífice de 2014): se abre desde la infusión, en la ficha. Enseña lo que lleva o hay en el alijo que la
// admite, el tipo de daño si lo pide, qué infusión acabaría y las que tiene puestas. Las reglas, en domain/infusiones.ts.

import { useState } from 'react';
import { acabanAlInfundir, DANOS_INFUSION, infundidosDe, infusionDe, maxInfundidos, objetosParaInfundir } from '../domain/infusiones';
import type { HabilidadPj, Objeto, Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { useEscape } from './Dialogos';
import { IconoRasgo } from './glifos';
import { UI } from './iconos';
import { Esquinas, Icono, ImagenObjeto } from './piezas';
import { TextoRasgo } from './TablasRasgo';
import '../styles/infundir.css';

export function DialogoInfundir({ p, h, onCerrar }: { p: Personaje; h: HabilidadPj; onCerrar: () => void }) {
  const { estado, infundir } = useCofre();
  const avisar = useAvisar();
  useEscape(onCerrar);
  const inf = infusionDe(h);
  const objetos = objetosParaInfundir(estado, p, h);
  const [elegido, setElegido] = useState<string | null>(null);
  const [dano, setDano] = useState<string>('');
  const o = objetos.find((x) => x.id === elegido) ?? (objetos.length === 1 ? objetos[0] : undefined);
  const puestas = infundidosDe(estado, p.id);
  const acaban = acabanAlInfundir(estado, p, h);
  const max = maxInfundidos(p);
  if (!inf) return null;
  const falta = !objetos.length ? '' : !o ? 'Elige el objeto' : inf.eligeDano && !dano ? 'Elige el tipo de daño' : '';
  const donde = (x: Objeto) => {
    const de = x.propietario;
    return de.tipo === 'personaje' ? (de.id === p.id ? 'Lo lleva encima' : `Lo lleva ${estado.personajes.find((q) => q.id === de.id)?.nombre ?? 'otro'}`) : de.tipo === 'alijo' ? 'En el alijo' : 'En el suelo';
  };
  const poner = () => {
    if (!o) return;
    const m = infundir(p.id, o.id, h.id, inf.eligeDano ? dano : undefined);
    avisar(m ?? `${o.nombre} infundido con ${h.nombre}`, !!m);
    if (!m) onCerrar();
  };
  const quitar = (x: Objeto) => { const m = infundir(p.id, x.id); avisar(m ?? `${x.infusion!.nombre} ha acabado`, !!m); };

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="inf-t" className="panel lz inf">
        <Esquinas />
        <header className="lz-cab">
          <span className="lz-ic" aria-hidden="true"><IconoRasgo h={h} tam={h.iconoUrl ? undefined : 30} /></span>
          <div>
            <h2 id="inf-t">{h.nombre}</h2>
            <small>Infusión · al terminar un descanso largo · {puestas.length} de {max} objetos infundidos</small>
          </div>
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </header>
        <div className="inf-cuerpo">
          {h.descripcion && <TextoRasgo texto={h.descripcion.replace(/\n{2,}/g, '\n')} />}
          <div className="lz-bloque">
            <h3>En qué objeto</h3>
            {objetos.length ? (
              <div className="inf-objetos" role="radiogroup" aria-label="Objeto que infunde">
                {objetos.map((x) => (
                  <button key={x.id} type="button" role="radio" aria-checked={x === o} className={`inf-obj ${x === o ? 'on' : ''}`} onClick={() => setElegido(x.id)}>
                    <span className="inf-img" aria-hidden="true"><ImagenObjeto o={x} /></span>
                    <span><b>{x.nombre}</b><small>{donde(x)}{x.cantidad > 1 ? ` · 1 de ${x.cantidad}` : ''}</small></span>
                  </button>
                ))}
              </div>
            ) : <p>Hace falta {inf.en} sin magia, en tu inventario o en el alijo.</p>}
          </div>
          {inf.eligeDano && !!objetos.length && (
            <div className="lz-bloque">
              <h3>Resiste</h3>
              <div className="chips" role="radiogroup" aria-label="Tipo de daño">
                {DANOS_INFUSION.map((d) => <button key={d} type="button" role="radio" aria-checked={d === dano} className={`chip ${d === dano ? 'on' : ''}`} onClick={() => setDano(d)}>{d.charAt(0).toUpperCase() + d.slice(1)}</button>)}
              </div>
            </div>
          )}
          {!!objetos.length && acaban.length > 0 && <p className="inf-aviso">Acaba la infusión de {acaban.map((x) => x.nombre).join(' y de ')}.</p>}
          {puestas.length > 0 && (
            <div className="lz-bloque">
              <h3>Tus objetos infundidos</h3>
              <ul className="inf-puestas">
                {puestas.map((x) => (
                  <li key={x.id}>
                    <span className="inf-img" aria-hidden="true"><ImagenObjeto o={x} /></span>
                    <span><b>{x.nombre}</b><small>{donde(x)}</small></span>
                    <button type="button" className="btn sec peq" onClick={() => quitar(x)}>Acabar</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <footer className="ed-pie">
          {falta && <span className="lz-falta" role="status">{falta}</span>}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={!o || !!falta} onClick={poner}>Infundir</button>
        </footer>
      </section>
    </Capa>
  );
}
