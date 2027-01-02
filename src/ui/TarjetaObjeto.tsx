// La presentación de un objeto, la misma en todas partes: la vista previa del cofre y de Grupo (Tooltip.tsx), «Ver
// ficha» (DetalleObjeto.tsx) y la ficha de clic derecho del tablero (mesa/VistaObjetoMesa.tsx). Los datos salen de
// resumenObjeto.ts; aquí solo se pintan, con el daño y sus tipos como en la ficha del tablero (BloqueDano), los
// números destacados en casillas, lo que cambia en la hoja por grupos y cada habilidad como una entrada propia.
//
// La tarjeta tiene cabecera y pie fijos y el cuerpo se desplaza dentro: un texto largo (o una palabra sin espacios)
// se parte y nunca ensancha ni desborda el panel. Cada vista elige qué secciones enseña y qué acciones lleva.

import type { CSSProperties, HTMLAttributes, ReactNode, Ref } from 'react';
import { ABREV_CAR } from '../domain/catalogo';
import { usa } from '../domain/herramientas';
import { bolsaDe } from '../domain/contenedores';
import { cdDe, formulaConMod, nombreTirada, tipoAccion, tiradasDe, type BonosConjuro } from '../domain/habilidades';
import { lineasUso, usosHabilidad } from '../domain/habilidadesObjeto';
import { lemaCorrosion } from '../domain/corrosion';
import { ataqueDeObjeto, hoja } from '../domain/hoja';
import { bonosDeHoja } from '../domain/lanzamiento';
import { estaCargada } from '../domain/municion';
import { capital, CLASE_RAREZA, destruido, fmtKg, NOMBRE_RANURA, nombreDe, SACIEDAD_MAX, sintonizadosDe } from '../domain/reglas';
import { maxSintonizados } from '../domain/pasivasNivel';
import { textoDeObjeto } from '../domain/pociones';
import { detalleEfecto, resumenObjeto, type ResumenObjeto } from '../domain/resumenObjeto';
import type { Estado, HabilidadObjeto, Objeto, Personaje, TiradaHab } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { BloqueDano, TextoDanos, TipoDanoBg3 } from './danoBg3';
import { Dinero } from './Dinero';
import { Glifo, IconoRasgo, type IdGlifo } from './glifos';
import { ACCIONES } from './IconoAccion';
import { claseDe, UI } from './iconos';
import { Icono, Ranura } from './piezas';

/** Las partes de la ficha, para que cada vista elija cuáles enseña (o las reparta en pestañas). */
export type SeccionObjeto = 'combate' | 'efectos' | 'habilidades' | 'conjuros' | 'texto';

export const NOMBRE_SECCION: Record<SeccionObjeto, string> = {
  combate: 'Combate', efectos: 'Efectos', habilidades: 'Habilidades', conjuros: 'Conjuros', texto: 'Descripción',
};

export type ContextoObjeto = { dueno?: Personaje; bonos: BonosConjuro; r: ResumenObjeto };

/** Quién lo lleva, su ataque con su hoja y sus bonos de conjuro: lo que hace falta para dar los números de verdad. */
export function contextoObjeto(estado: Estado, datos: Partial<Objeto>, objeto?: Objeto): ContextoObjeto {
  const dueno = objeto?.propietario.tipo === 'personaje'
    ? estado.personajes.find((p) => p.id === (objeto.propietario as { id: string }).id) : undefined;
  const atq = dueno && objeto ? ataqueDeObjeto(estado, dueno, objeto) : null;
  const bonos: BonosConjuro = dueno ? bonosDeHoja(hoja(estado, dueno)) : {};
  return { dueno, bonos, r: resumenObjeto(datos, atq, { fue: dueno?.fue, cdConjuros: bonos.cd }) };
}

/** Las secciones que tienen algo, en orden. */
export function seccionesCon(r: ResumenObjeto, d: Partial<Objeto>, estado: Estado): SeccionObjeto[] {
  const s: SeccionObjeto[] = [];
  if (r.dano || r.datos.length || r.propiedades.length || r.contras.length || r.pros.length || r.notas.length || r.condicionales.length || r.alAtacar.length || r.cargas) s.push('combate');
  if (r.mods.length || r.espaciosExtra || r.alUsar || (d.categoria === 'Comida' && usa(estado, 'hambre'))) s.push('efectos');
  if (r.habilidades.length || d.efectos?.trim()) s.push('habilidades');
  if (r.conjuros.length) s.push('conjuros');
  if (d.descripcion?.trim() || d.notas?.trim()) s.push('texto');
  return s;
}

// ── Cabecera ──────────────────────────────────────────────────────

/** Icono, nombre, tipo y rareza, y el estado: equipado, sintonía, maldición, identificado. */
export function CabeceraObjeto({ datos, objeto, dueno, sinIcono, idTitulo }: { datos: Partial<Objeto>; objeto?: Objeto; dueno?: Personaje; sinIcono?: boolean; idTitulo?: string }) {
  const { estado } = useCofre();
  const sint = dueno ? sintonizadosDe(estado, dueno.id).length : 0;
  const estados: { texto: string; tono?: 'bien' | 'mal' | 'oro' }[] = [];
  if (objeto?.equipadoEn) estados.push({ texto: `Equipado · ${NOMBRE_RANURA[objeto.equipadoEn.ranura]}`, tono: 'bien' });
  else if (datos.ranuraEquipo && objeto) estados.push({ texto: `Sin equipar · ${NOMBRE_RANURA[datos.ranuraEquipo].toLowerCase()}` });
  if (objeto && estaCargada(estado, objeto)) estados.push({ texto: 'Cargada', tono: 'bien' });
  if (datos.requiereSintonizacion) {
    estados.push(objeto?.sintonizado
      ? { texto: `Sintonizado${dueno ? ` · ${sint}/${dueno ? maxSintonizados(estado, dueno.id) : 3}` : ''}`, tono: 'oro' }
      : { texto: 'Requiere sintonización', ...(dueno ? { tono: 'mal' as const } : {}) });
  }
  if (datos.maldito) estados.push({ texto: 'Maldito', tono: 'mal' });
  if (datos.corrosion) estados.push({ texto: destruido(datos as Objeto) ? 'Destruida' : `Corroída · ${lemaCorrosion(datos)}`, tono: 'mal' });
  if (datos.acceso === 'ninguno') estados.push({ texto: 'Oculto a la party' });
  else if (datos.acceso === 'limitado') estados.push({ texto: 'Sin identificar' });
  const cantidad = objeto?.cantidad ?? 1;
  return (
    <header className="to-cab">
      {!sinIcono && <Ranura objeto={{ ...(datos as Objeto), cantidad: 1 }} extra="hov" aria-hidden="true" />}
      <div className="to-cab-texto">
        <h3 id={idTitulo} className="to-nombre">{datos.nombre}{cantidad > 1 && <small> ×{cantidad}</small>}</h3>
        <span className="to-sub">{claseDe(datos)} · <span className="to-rareza">{capital(datos.rareza ?? 'común')}</span></span>
        {estados.length > 0 && (
          <span className="to-estados">{estados.map((x) => <span key={x.texto} className={`to-estado ${x.tono ?? ''}`}>{x.texto}</span>)}</span>
        )}
      </div>
    </header>
  );
}

// ── Cuerpo ────────────────────────────────────────────────────────

function Bloque({ titulo, glifo, children, nota }: { titulo: string; glifo?: IdGlifo; children: ReactNode; nota?: ReactNode }) {
  return (
    <section className="to-bloque">
      <h4 className="to-bloque-t">{glifo && <Glifo id={glifo} tam={16} color="#d9c08a" />}{titulo}</h4>
      {children}
      {nota && <p className="to-nota">{nota}</p>}
    </section>
  );
}

/** Pastillas de cargas o usos: llenas las que quedan. */
function Pips({ n, max }: { n: number; max: number }) {
  if (max > 10) return <span className="to-pips"><b>{n}</b>/{max}</span>;
  return <span className="to-pips" aria-hidden="true">{Array.from({ length: max }, (_, i) => <i key={i} className={i < n ? 'llena' : ''} />)}</span>;
}

/** Una tirada de una habilidad, con su tipo de daño coloreado: «Daño 3d6 🔥 Fuego». */
function TiradaVista({ t, bonos }: { t: TiradaHab; bonos: BonosConjuro }) {
  if (t.tipo === 'ataque') {
    const extra = t.bonoConjuros && bonos.ataque != null ? ` (${bonos.ataque >= 0 ? '+' : '−'}${Math.abs(bonos.ataque)})` : t.bonoConjuros ? ' + ataque de conjuros' : '';
    return <span className="to-tirada"><Glifo id="tiradaAtaque" tam={15} color="#e3c27a" />Ataque {t.formula}{extra}</span>;
  }
  const f = formulaConMod(t, bonos);
  return (
    <span className={`to-tirada ${t.tipo}`}>
      <Glifo id={t.tipo === 'curacion' ? 'curar' : 'especial'} tam={15} color={t.tipo === 'curacion' ? '#7fdc8f' : '#e3c27a'} />
      {t.tipo === 'otra' ? '' : `${nombreTirada(t.tipo)} `}{f}{t.modConjuros && bonos.mod == null ? ' + mod.' : ''}
      {t.etiqueta && (t.tipo === 'dano' ? <TipoDanoBg3 tipo={t.etiqueta} tam={15} /> : <span> {t.etiqueta}</span>)}
    </span>
  );
}

const GLIFO_USO: Record<string, IdGlifo> = { Alcance: 'alcance', Área: 'area', Duración: 'duracion', Objetivo: 'objeto' };

/** Una habilidad del objeto, como un rasgo: icono, nombre, cuándo se usa, usos, sus datos y su texto. */
export function HabilidadVista({ h, o, bonos, acciones }: { h: HabilidadObjeto; o: Partial<Objeto>; bonos: BonosConjuro; acciones?: ReactNode }) {
  const accion = ACCIONES.find((a) => a.id === tipoAccion(h.coste));
  const u = usosHabilidad(o, h);
  const ts = tiradasDe(h);
  const cd = h.salvacion ? cdDe(h, bonos) : undefined;
  const lineas = lineasUso(h);
  const datos = lineas.filter((l) => /^(Alcance|Objetivo|Área|Duración):/.test(l));
  const otras = lineas.filter((l) => !datos.includes(l) && !/^Gasta /.test(l));
  return (
    <article className="to-hab">
      <span className="to-hab-ic" aria-hidden="true"><IconoRasgo h={h} tam={34} /></span>
      <div className="to-hab-cuerpo">
        <header className="to-hab-cab">
          <b className="to-hab-nombre">{h.nombre}</b>
          {(accion || h.coste) && (
            <span className={`to-coste ${accion?.id ?? ''}`}>{accion && <img src={accion.src} alt="" width={15} height={15} />}{h.coste || accion?.texto}</span>
          )}
          {acciones}
        </header>
        {(u || h.cargas) && (
          <div className="to-hab-usos">
            {u && <Pips n={u.usos} max={u.usosMax} />}
            <span>
              {h.cargas ? `Gasta ${h.cargas} ${h.cargas === 1 ? 'carga' : 'cargas'} del objeto${u ? ` · ${u.usos} ${u.usos === 1 ? 'uso' : 'usos'} ahora` : ''}` : `${u!.usos} de ${u!.usosMax} usos`}
              {!h.cargas && h.recarga ? ` · vuelven ${/^descanso/i.test(h.recarga) ? `con un ${h.recarga.toLowerCase()}` : h.recarga.toLowerCase()}` : ''}
            </span>
          </div>
        )}
        {datos.length > 0 && (
          <div className="to-hab-datos">
            {datos.map((l) => {
              const [k, ...v] = l.split(': ');
              return <span key={l} className="to-dato-mini"><Glifo id={GLIFO_USO[k] ?? 'especial'} tam={14} color="#cdbf9c" /><i>{k}</i> {v.join(': ')}</span>;
            })}
          </div>
        )}
        {(ts.length > 0 || h.salvacion) && (
          <div className="to-hab-tiradas">
            {ts.map((t, i) => <TiradaVista key={i} t={t} bonos={bonos} />)}
            {h.salvacion && (
              <span className="to-tirada salv">
                <Glifo id="salvacion" tam={15} color="#8fc4ff" />
                Salvación de {ABREV_CAR[h.salvacion.car]}{cd != null ? ` · CD ${cd}` : h.salvacion.cdConjuros ? ' · tu CD de conjuros' : ''}
                {h.salvacion.exito ? ` · si la supera: ${h.salvacion.exito}` : ''}
              </span>
            )}
          </div>
        )}
        {otras.map((l) => <p key={l} className={`to-hab-linea ${/^Requisito/.test(l) ? 'req' : ''}`}>{l}</p>)}
        {!!h.efectosAtaque?.length && (
          <ul className="to-lista">{h.efectosAtaque.map((ef) => <li key={ef.id}><b>{ef.nombre || 'Efecto'}</b> · <TextoDanos texto={detalleEfecto(ef, bonos.cd)} /></li>)}</ul>
        )}
        {h.descripcion && <p className="to-prosa"><TextoDanos texto={h.descripcion} /></p>}
      </div>
    </article>
  );
}

/**
 * Las secciones del objeto. `solo`: las que se quieren (en «Ver ficha», la pestaña abierta); sin ella, todas en orden.
 * `extra` va al final del resumen (el contenido de una bolsa en la vista previa). `habilidades`: otra forma de pintar
 * las habilidades (en «Ver ficha», con sus botones de editar).
 */
export function CuerpoObjeto({ datos, objeto, ctx, solo, extra, habilidades }: {
  datos: Partial<Objeto>; objeto?: Objeto; ctx: ContextoObjeto; solo?: SeccionObjeto[]; extra?: ReactNode; habilidades?: ReactNode;
}) {
  const { estado } = useCofre();
  const { r, bonos } = ctx;
  const secciones = seccionesCon(r, datos, estado);
  const ver = (s: SeccionObjeto) => (!solo || solo.includes(s)) && (secciones.includes(s) || (s === 'habilidades' && !!habilidades));
  return (
    <>
      {ver('combate') && (
        <>
          {r.dano && <BloqueDano d={r.dano} />}
          {r.datos.length > 0 && (
            <dl className="to-datos">
              {r.datos.map((d) => (
                <div key={d.clave + d.valor} className={d.mal ? 'mal' : ''}>
                  <dt>{d.etiqueta}</dt><dd>{d.valor}{d.detalle && <small>{d.detalle}</small>}</dd>
                </div>
              ))}
            </dl>
          )}
          {r.cargas && (
            <div className="to-cargas"><span className="to-k">Cargas</span><Pips n={r.cargas.n} max={r.cargas.max} /><span>{r.cargas.n}/{r.cargas.max}{r.cargas.recarga ? ` · ${r.cargas.recarga.toLowerCase()}` : ''}</span></div>
          )}
          {(r.contras.length > 0 || r.pros.length > 0 || r.notas.length > 0) && (
            <ul className="to-avisos">
              {r.contras.map((x) => <li key={x} className="mal"><Glifo id="desventaja" tam={14} color="#ff8a73" />{x}</li>)}
              {r.pros.map((x) => <li key={x} className="bien"><Glifo id="ventaja" tam={14} color="#8fd19a" />{x}</li>)}
              {r.notas.map((x) => <li key={x}>{x}</li>)}
            </ul>
          )}
          {r.propiedades.length > 0 && <div className="to-chips">{r.propiedades.map((p) => <span key={p}>{p}</span>)}</div>}
          {r.condicionales.length > 0 && (
            <Bloque titulo="Daño en ciertos casos" glifo="especial">
              <ul className="to-lista">
                {r.condicionales.map((x, i) => <li key={i}><b>+{x.formula}</b>{x.tipo && <> <TipoDanoBg3 tipo={x.tipo} tam={15} minusculas /></>} {x.condicion}</li>)}
              </ul>
            </Bloque>
          )}
          {r.alAtacar.length > 0 && (
            <Bloque titulo="Al atacar con él" glifo="tiradaAtaque">
              <ul className="to-lista">
                {r.alAtacar.map((x, i) => <li key={i}><span className="to-cuando">{x.cuando}</span><b>{x.nombre}</b>{x.detalle && <> · <TextoDanos texto={x.detalle} /></>}</li>)}
              </ul>
            </Bloque>
          )}
        </>
      )}
      {extra}
      {ver('efectos') && (
        <>
          {(r.mods.length > 0 || r.espaciosExtra) && (
            <Bloque titulo="Mientras lo llevas" glifo="beneficio" nota={objeto && !r.activo && r.cuandoHace ? r.cuandoHace : undefined}>
              <div className={`to-mods ${r.activo || !objeto ? '' : 'inactivo'}`}>
                {r.mods.map((g) => (
                  <div key={g.grupo} className="to-mods-grupo">
                    <span className="to-k">{g.grupo}</span>
                    <ul>{g.lineas.map((l, i) => <li key={i}><TextoDanos texto={l} /></li>)}</ul>
                  </div>
                ))}
                {r.espaciosExtra && <div className="to-mods-grupo"><span className="to-k">Conjuros</span><ul><li>{r.espaciosExtra}</li></ul></div>}
              </div>
            </Bloque>
          )}
          {r.alUsar && (
            <Bloque titulo="Al usarlo" glifo="objeto">
              <ul className="to-lista">
                {r.alUsar.tirada && <li><b>Tira {r.alUsar.tirada}</b></li>}
                {r.alUsar.efecto && <li><b>{r.alUsar.efecto.nombre}</b> · {r.alUsar.efecto.duracion}{r.alUsar.efecto.lineas.length ? `: ${r.alUsar.efecto.lineas.join(', ')}` : ''}</li>}
                {r.alUsar.mas?.map((x) => <li key={x}>{x}</li>)}
              </ul>
            </Bloque>
          )}
          {datos.categoria === 'Comida' && usa(estado, 'hambre') && (
            <Bloque titulo="Comida"><p className="to-prosa">{datos.saciedad ? `+${datos.saciedad} de saciedad (de ${SACIEDAD_MAX}) por unidad` : 'No se come sola'}</p></Bloque>
          )}
        </>
      )}
      {ver('habilidades') && (
        habilidades ?? (
          <Bloque titulo={r.habilidades.length === 1 ? 'Habilidad' : 'Habilidades'} glifo="especial">
            {r.habilidades.map((h) => <HabilidadVista key={h.id} h={h} o={objeto ?? datos} bonos={bonos} />)}
            {datos.efectos?.trim() && <EfectosLibres texto={datos.efectos} conOtras={r.habilidades.length > 0} />}
          </Bloque>
        )
      )}
      {ver('conjuros') && (
        <Bloque titulo="Conjuros que da" glifo="conjuro" nota={objeto && !r.activo && r.cuandoHace ? r.cuandoHace : undefined}>
          <ul className="to-conjuros">
            {r.conjuros.map((c, i) => (
              <li key={i}><span className="ih-conjuro-ic" aria-hidden="true"><IconoRasgo h={c.c.hechizo} tam={34} /></span><span><b>{c.nombre}</b><small>{c.detalle}</small></span></li>
            ))}
          </ul>
        </Bloque>
      )}
      {ver('texto') && (
        <>
          {datos.descripcion?.trim() && <Bloque titulo="Descripción"><p className="to-prosa"><TextoDanos texto={textoDeObjeto(datos)} /></p></Bloque>}
          {datos.notas?.trim() && <Bloque titulo="Notas de la party"><p className="to-prosa notas">{datos.notas}</p></Bloque>}
        </>
      )}
      {!solo && !secciones.length && !extra && <p className="to-vacio">Sin datos todavía. Edita el objeto para añadir lo que hace.</p>}
    </>
  );
}

/** El texto libre de «Efectos» de antes: se sigue leyendo entero hasta que alguien lo pase a habilidades. */
export function EfectosLibres({ texto, conOtras }: { texto: string; conOtras?: boolean }) {
  return (
    <div className="to-libre">
      {conOtras && <span className="to-k">Más efectos</span>}
      <p className="to-prosa"><TextoDanos texto={texto} /></p>
    </div>
  );
}

// ── Pie ───────────────────────────────────────────────────────────

/** Quién lo lleva (y en qué bolsa), cuánto pesa y cuánto vale. */
export function PieObjeto({ datos, objeto, pesoKg }: { datos: Partial<Objeto>; objeto?: Objeto; pesoKg?: number }) {
  const { estado } = useCofre();
  const cantidad = objeto?.cantidad ?? 1;
  const bolsa = objeto ? bolsaDe(estado, objeto) : undefined;
  return (
    <footer className="to-pie">
      <span className="to-dueno">
        {objeto && (objeto.propietario.tipo === 'personaje' ? <>Lo tiene <b>{nombreDe(estado, objeto.propietario)}</b></> : <b>{nombreDe(estado, objeto.propietario)}</b>)}
        {bolsa && <> · en <b>{bolsa.nombre}</b></>}
      </span>
      {usa(estado, 'peso') && <span className="to-peso"><Icono d={UI.peso} size={14} />{fmtKg(pesoKg ?? (datos.pesoKg ?? 0) * cantidad)} kg</span>}
      <span className="to-valor"><Dinero k="po" cantidad={(datos.valorPo ?? 0) * cantidad} /></span>
    </footer>
  );
}

/**
 * La tarjeta entera: cabecera, cuerpo que se desplaza y pie. `acciones`: botones fijos bajo el pie (en el tablero:
 * atacar, usar, ver ficha). `ayuda`: las indicaciones de ratón, en una línea apagada al final, apartadas de los datos.
 */
export function TarjetaObjeto({ objeto, datos: d0, className = '', style, acciones, ayuda, extra, pesoKg, cuerpoRef, raizRef, ...resto }: {
  objeto?: Objeto; datos?: Partial<Objeto>; className?: string; style?: CSSProperties; acciones?: ReactNode; ayuda?: string; extra?: ReactNode;
  pesoKg?: number; cuerpoRef?: Ref<HTMLDivElement>; raizRef?: Ref<HTMLDivElement>;
} & Omit<HTMLAttributes<HTMLDivElement>, 'style' | 'className'>) {
  const { estado } = useCofre();
  const datos = d0 ?? objeto!;
  const ctx = contextoObjeto(estado, datos, objeto);
  return (
    <div ref={raizRef} className={`to ${CLASE_RAREZA[datos.rareza ?? 'común']} ${className}`} style={style} {...resto}>
      <CabeceraObjeto datos={datos} objeto={objeto} dueno={ctx.dueno} />
      <div className="to-cuerpo" ref={cuerpoRef}>
        <CuerpoObjeto datos={datos} objeto={objeto} ctx={ctx} extra={extra} />
      </div>
      <PieObjeto datos={datos} objeto={objeto} pesoKg={pesoKg} />
      {acciones && <div className="to-acciones">{acciones}</div>}
      {ayuda && <div className="to-ayuda">{ayuda}</div>}
    </div>
  );
}
