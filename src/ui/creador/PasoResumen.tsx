// Etapa «Resumen»: el personaje terminado, como una ficha. No pide nada que ya se haya dicho: junta lo elegido en las
// demás etapas (retrato, características, salvaciones, competencias, rasgos por origen, clase y dotes, conjuros, equipo
// y monedas) y cada bloque lleva a su etapa para cambiarlo. La hoja se calcula creando el personaje de prueba con el
// mismo código que lo crea de verdad, así que lo que se ve aquí es lo que acabará en la party.

import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { CARACTERISTICAS, HABILIDADES, NOMBRE_CAR } from '../../domain/catalogo';
import { crearPersonajeGuiado, PASOS, vistaPrevia, type Paso } from '../../domain/creador';
import { nombreEdicion } from '../../domain/ediciones';
import { gastoEnPc, resolverEquipo, saldoEnPc } from '../../domain/equipoInicial';
import { Precio } from '../Dinero';
import { hoja } from '../../domain/hoja';
import { conSigno } from '../../domain/reglas';
import { listaCon } from '../../domain/texto';
import type { HabilidadPj, TipoHabilidadPj } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { Rasgo, textoPeso, type PropsPaso } from './piezasCreador';
import { Imagen } from '../Imagen';

const GRUPOS_RASGO: { tipos: (TipoHabilidadPj | undefined)[]; titulo: (esp: string) => string }[] = [
  { tipos: ['raza'], titulo: (esp) => `Rasgos de ${esp.toLowerCase()}` },
  { tipos: ['origen'], titulo: () => 'Rasgos de trasfondo' },
  { tipos: ['clase'], titulo: () => 'Rasgos de clase' },
  { tipos: ['subclase'], titulo: () => 'Rasgos de subclase' },
  { tipos: ['dote'], titulo: () => 'Dotes' },
  // El «Rasgo personalizado» de una mejora (piezasCreador.tsx, DecisionMejora)
  { tipos: ['homebrew', 'otro'], titulo: () => 'Rasgos personalizados' },
];

function Seccion({ titulo, paso, ir, children, ancho }: { titulo: string; paso?: Paso; ir: (p: Paso) => void; children: ReactNode; ancho?: boolean }) {
  return (
    <section className={`cw-res-seccion ${ancho ? 'ancho' : ''}`}>
      <header><h3>{titulo}</h3>{paso && <button type="button" className="enlace" onClick={() => ir(paso)}>Editar en {PASOS.find((p) => p.id === paso)!.nombre}</button>}</header>
      {children}
    </section>
  );
}

export function PasoResumen({ b, cat, ir, falta, onCrear, creando, accion = 'Crear personaje' }: PropsPaso & { accion?: string; onCrear: () => void; creando: boolean }) {
  const { estado } = useCofre();
  const inicial = useMemo(() => resolverEquipo(cat, b.claseId, b.trasfondoId, b.inicial), [cat, b.claseId, b.trasfondoId, b.inicial]);
  const sim = useMemo(() => {
    try {
      let n = 0;
      const e = crearPersonajeGuiado(estado, b, cat, { id: '__resumen', ids: () => `res-${n++}`, actor: 'Creador' });
      return { e, p: e.personajes.find((x) => x.id === '__resumen')!, completo: true };
    } catch {
      const p = vistaPrevia(estado, b, cat);
      return { e: { ...estado, personajes: [...estado.personajes, p] }, p, completo: false };
    }
  }, [estado, b, cat]);
  const { p } = sim;
  const h = hoja(sim.e, p);
  const especie = cat.edicion === '2024' ? 'Especie' : 'Raza';
  const pendientes = PASOS.flatMap((x) => falta[x.id].map((t) => ({ paso: x.id, t })));
  const rasgos = (p.habilidades ?? []).filter((x) => !x.conjuro);
  const conjuros = (p.habilidades ?? []).filter((x) => x.conjuro);
  // A medias todavía no hay objetos creados: se enseña lo elegido en Equipo
  const objetos = sim.completo
    ? sim.e.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === '__resumen').map((o) => ({ nombre: o.nombre, n: o.cantidad ?? 1 }))
    : [...inicial.objetos.map((x) => ({ id: x.id, n: x.cantidad })), ...b.equipo.map((x) => ({ id: x.compendioId, n: x.cantidad }))].flatMap((x) => { const o = cat.objetos.find((y) => y.id === x.id); return o ? [{ nombre: o.nombre, n: x.n }] : []; });
  // Lo que no puede cargar se queda en el alijo (crearPersonajeGuiado): los objetos nuevos que no son suyos
  const deAntes = new Set(estado.objetos.map((o) => o.id));
  const alAlijo = sim.completo ? [...new Set(sim.e.objetos.filter((o) => o.propietario.tipo === 'alijo' && !o.dentroDe && !deAntes.has(o.id)).map((o) => o.nombre))] : [];
  const llevados = [...new Set(objetos.map((o) => o.nombre))].map((nombre) => ({ nombre, n: objetos.filter((o) => o.nombre === nombre).reduce((s, o) => s + o.n, 0) }));
  const dineroPc = sim.completo ? p.monedas.po * 100 + p.monedas.pp * 10 + p.monedas.pc : Math.max(0, saldoEnPc(inicial.oroPc, b.po, gastoEnPc(cat, b.equipo)));
  const compe = HABILIDADES.filter(([k]) => h.habilidades[k].competente);

  return (
    <div className="cw-resumen" style={{ '--rc': b.color } as CSSProperties}>
      <header className="cw-res-cab">
        <div className="cw-res-retrato"><Imagen src={b.imagenUrl} alt={`Retrato de ${b.nombre}`} siFalla={<span aria-hidden>{(b.nombre || '?').charAt(0)}</span>} /></div>
        <div className="cw-res-nombre">
          <h2>{b.nombre || 'Sin nombre'}</h2>
          <p>{[p.raza, p.clases.filter((c) => c.clase).map((c) => `${c.clase} ${c.nivel}${c.subclase ? ` (${c.subclase})` : ''}`).join(' / '), p.trasfondo].filter(Boolean).join(' · ')}</p>
          <p className="cw-res-ed">Reglas {b.edicion && nombreEdicion(b.edicion)}{b.edicionConjuros && b.edicionConjuros !== b.edicion ? ` · conjuros ${b.edicionConjuros}` : ''}</p>
          {b.descripcion && <p className="cw-res-desc">{b.descripcion}</p>}
          <button type="button" className="enlace" onClick={() => ir('origen')}>Editar identidad</button>
        </div>
        <dl className="cw-res-stats">
          {([['CA', h.ca.total], ['PV', h.pvMax.total], ['Iniciativa', conSigno(h.iniciativa.total)], ['Velocidad', `${h.velocidad.caminar.total} pies`], ['Competencia', conSigno(h.competencia.total)], ['Percepción pasiva', h.pasivas.percepcion.total]] as [string, string | number][]).map(([k, v]) => (
            <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
          ))}
        </dl>
      </header>

      <div className="cw-res-rejilla">
        <Seccion titulo="Características y salvaciones" paso="caracteristicas" ir={ir} ancho>
          <div className="cw-res-cars">
            {CARACTERISTICAS.map(([k, a, n]) => (
              <div key={k} className="cw-res-car" title={n}>
                <small>{a}</small><b>{h.car[k].total}</b><i>{conSigno(h.mod[k])}</i>
                <span className={`cw-salv ${h.salvaciones[k].competente ? 'comp' : ''}`} title={`Salvación de ${NOMBRE_CAR[k]}`}>{h.salvaciones[k].competente ? '●' : '○'} {conSigno(h.salvaciones[k].total)}</span>
              </div>
            ))}
          </div>
          <div className="cw-res-comp">
            {compe.length ? compe.map(([k, n]) => <span key={k} className="chip on">{n} {conSigno(h.habilidades[k].total)}</span>) : <span className="cr-nota">Sin competencias en habilidades todavía.</span>}
          </div>
        </Seccion>

        {GRUPOS_RASGO.map((g) => {
          const l = rasgos.filter((x: HabilidadPj) => g.tipos.includes(x.tipo));
          return l.length ? (
            <Seccion key={g.tipos.join()} titulo={g.titulo(especie)} paso={g.tipos[0] === 'raza' || g.tipos[0] === 'origen' ? 'origen' : 'clase'} ir={ir}>
              <ul className="cw-res-rasgos">
                {l.map((x) => <li key={x.id}><details><summary>{x.nombre}</summary>{x.descripcion && <Rasgo texto={x.descripcion} />}</details></li>)}
              </ul>
            </Seccion>
          ) : null;
        })}

        {conjuros.length > 0 && (
          <Seccion titulo="Conjuros" paso="conjuros" ir={ir}>
            <ul className="cw-res-rasgos">
              {[...conjuros].sort((x, y) => (x.conjuro!.nivel - y.conjuro!.nivel) || x.nombre.localeCompare(y.nombre, 'es')).map((x) => (
                <li key={x.id}><details><summary>{x.nombre} <small>{x.conjuro!.nivel === 0 ? 'truco' : `nivel ${x.conjuro!.nivel}`}{x.preparado ? ' · preparado' : ''}</small></summary>{x.descripcion && <Rasgo texto={x.descripcion} />}</details></li>
              ))}
            </ul>
          </Seccion>
        )}

        <Seccion titulo="Equipo y monedas" paso="equipo" ir={ir}>
          <ul className="cw-res-equipo">
            {llevados.map((x) => <li key={x.nombre}>{x.n > 1 ? `${x.n} × ` : ''}{x.nombre}</li>)}
            {inicial.textos.map((t) => <li key={t} className="texto">{t}</li>)}
            {!llevados.length && !inicial.textos.length && <li className="vacio">Empieza sin objetos.</li>}
          </ul>
          {alAlijo.length > 0 && <p className="cw-aviso">No puede cargar más de {textoPeso(h.cargaMax)}. Se quedará en el alijo de la party: {listaCon(alAlijo)}.</p>}
          <p className="cw-res-monedas">Monedas: <b><Precio pc={dineroPc} /></b></p>
        </Seccion>
      </div>

      <footer className="cw-res-pie">
        {pendientes.length ? (
          <div className="cw-res-faltan">
            <h4>Antes de crear</h4>
            <ul>{pendientes.map(({ paso, t }) => <li key={paso + t}><button type="button" className="enlace" onClick={() => ir(paso)}>{PASOS.find((x) => x.id === paso)!.nombre}</button> {t}</li>)}</ul>
          </div>
        ) : <p className="cr-nota">Todo está decidido. Revisa la ficha y pulsa «{accion}».</p>}
        <button type="button" className="btn pri grande" disabled={pendientes.length > 0 || creando || !sim.completo} onClick={onCrear}>{creando ? 'Guardando…' : accion}</button>
      </footer>
    </div>
  );
}
