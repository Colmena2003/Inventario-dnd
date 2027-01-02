// Infundir un objeto (artífice de 2014): se abre desde la infusión, en la ficha. Enseña lo que lleva o hay en el alijo que la
// admite, el tipo de daño si lo pide, qué infusión acabaría y las que tiene puestas. Desde un plano de Replicate Magic Item (las dos
// ediciones), la misma ventana hace el objeto: si va sobre un arma o una armadura, se elige cuál. Las reglas, en domain/infusiones.ts.

import { useMemo, useState } from 'react';
import { objetoDeEntrada, type EntradaObjeto } from '../domain/compendio';
import { acabanAlInfundir, DANOS_INFUSION, infundidosDe, infusionDe, maxInfundidos, objetosParaInfundir, planoDe } from '../domain/infusiones';
import { basesDeMagico, conBase, conConjuro, conjurosParaObjeto } from '../domain/objetosMagicos';
import type { HabilidadPj, Objeto, Personaje } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { Capa } from './Capa';
import { useEscape } from './Dialogos';
import { ElegirBase, ElegirConjuro, tituloBases } from './ElegirBase';
import { IconoRasgo } from './glifos';
import { UI } from './iconos';
import { Esquinas, Icono, ImagenObjeto } from './piezas';
import { TextoRasgo } from './TablasRasgo';
import { EsperaCompendio, useCompendio } from './useCompendio';
import '../styles/infundir.css';

export function DialogoInfundir({ p, h, onCerrar }: { p: Personaje; h: HabilidadPj; onCerrar: () => void }) {
  const { estado, infundir, crearDePlano } = useCofre();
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
  const plano = planoDe(h);
  const { lista } = useCompendio();
  const [baseId, setBaseId] = useState<string>();
  const [conjuroId, setConjuroId] = useState<string>();
  const entrada = useMemo(() => (plano ? lista?.find((x): x is EntradaObjeto => x.categoria === 'magico' && x.version === plano.edicion && x.nombre === plano.objeto) : undefined), [lista, plano?.objeto, plano?.edicion]); // eslint-disable-line react-hooks/exhaustive-deps
  const bases = useMemo(() => (entrada && lista ? basesDeMagico(entrada, lista) : []), [entrada, lista]);
  const conjuros = useMemo(() => (entrada && lista ? conjurosParaObjeto(entrada, lista) : []), [entrada, lista]);
  const base = bases.find((b) => b.id === baseId), conjuro = conjuros.find((c) => c.id === conjuroId);
  const conSuBase = entrada && (base ? conBase(entrada, base) : entrada);
  const hecho = conSuBase && (!bases.length || base) && (!conjuros.length || conjuro) ? (conjuro ? conConjuro(conSuBase, conjuro) : conSuBase) : undefined;
  if (!inf && !plano) return null;
  const falta = plano ? (!entrada ? '' : bases.length && !base ? tituloBases(bases) : conjuros.length && !conjuro ? 'Elige el conjuro' : '') : !objetos.length ? '' : !o ? 'Elige el objeto' : inf!.eligeDano && !dano ? 'Elige el tipo de daño' : '';
  const donde = (x: Objeto) => {
    const de = x.propietario;
    return de.tipo === 'personaje' ? (de.id === p.id ? 'Lo lleva encima' : `Lo lleva ${estado.personajes.find((q) => q.id === de.id)?.nombre ?? 'otro'}`) : de.tipo === 'alijo' ? 'En el alijo' : 'En el suelo';
  };
  const poner = () => {
    if (hecho) {
      const m = crearDePlano(p.id, h.id, objetoDeEntrada(hecho, { tipo: 'personaje', id: p.id }));
      avisar(m ?? `${hecho.nombre}, en tu inventario`, !!m);
      if (!m) onCerrar();
    }
    if (!o || !inf) return;
    const m = infundir(p.id, o.id, h.id, inf.eligeDano ? dano : undefined);
    avisar(m ?? `${o.nombre} infundido con ${h.nombre}`, !!m);
    if (!m) onCerrar();
  };
  const quitar = (x: Objeto) => { const m = infundir(p.id, x.id); avisar(m ?? (x.infusion!.creado ? `${x.nombre} ha desaparecido` : `${x.infusion!.nombre} ha acabado`), !!m); };

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="inf-t" className="panel lz inf">
        <Esquinas />
        <header className="lz-cab">
          <span className="lz-ic" aria-hidden="true"><IconoRasgo h={h} tam={h.iconoUrl ? undefined : 30} /></span>
          <div>
            <h2 id="inf-t">{h.nombre}</h2>
            <small>{plano ? 'Replicate Magic Item' : 'Infusión'} · al terminar un descanso largo · {puestas.length} de {max} objetos</small>
          </div>
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </header>
        <div className="inf-cuerpo">
          {(hecho ?? entrada ?? h).descripcion && <TextoRasgo texto={(hecho ?? entrada ?? h).descripcion!.replace(/\n{2,}/g, '\n')} />}
          {plano && !lista && <EsperaCompendio />}
          {plano && lista && !entrada && <p>{plano.objeto} no está en el compendio: el Máster puede crearlo a mano.</p>}
          {bases.length > 0 && <div className="lz-bloque"><h3>{tituloBases(bases)}</h3><ElegirBase bases={bases} valor={baseId} onElegir={(b) => setBaseId(b.id)} /></div>}
          {conjuros.length > 0 && <div className="lz-bloque"><h3>Elige el conjuro</h3><ElegirConjuro conjuros={conjuros} valor={conjuroId} onElegir={(c) => setConjuroId(c.id)} /></div>}
          {plano?.edicion === '2014' && <p>Sale de un objeto corriente del mismo tipo: quítalo tú del inventario.</p>}
          {inf && <div className="lz-bloque">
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
          </div>}
          {inf?.eligeDano && !!objetos.length && (
            <div className="lz-bloque">
              <h3>Resiste</h3>
              <div className="chips" role="radiogroup" aria-label="Tipo de daño">
                {DANOS_INFUSION.map((d) => <button key={d} type="button" role="radio" aria-checked={d === dano} className={`chip ${d === dano ? 'on' : ''}`} onClick={() => setDano(d)}>{d.charAt(0).toUpperCase() + d.slice(1)}</button>)}
              </div>
            </div>
          )}
          {(!!objetos.length || !!entrada) && acaban.length > 0 && <p className="inf-aviso">{acaban.map((x) => (x.infusion!.creado ? `Desaparece ${x.nombre}` : `Acaba la infusión de ${x.nombre}`)).join('. ')}.</p>}
          {puestas.length > 0 && (
            <div className="lz-bloque">
              <h3>Tus objetos de artífice</h3>
              <ul className="inf-puestas">
                {puestas.map((x) => (
                  <li key={x.id}>
                    <span className="inf-img" aria-hidden="true"><ImagenObjeto o={x} /></span>
                    <span><b>{x.nombre}</b><small>{donde(x)}</small></span>
                    <button type="button" className="btn sec peq" onClick={() => quitar(x)}>{x.infusion!.creado ? 'Deshacer' : 'Acabar'}</button>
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
          <button type="button" className="btn pri" disabled={(plano ? !hecho : !o) || !!falta} onClick={poner}>{plano ? 'Crear' : 'Infundir'}</button>
        </footer>
      </section>
    </Capa>
  );
}
