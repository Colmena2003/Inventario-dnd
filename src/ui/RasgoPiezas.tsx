// Las piezas de un rasgo, las mismas en la pestaña de la ficha y en la del registro: la fila con sus tiradas a un clic,
// la barra con los filtros por origen y el «+», las cajas de datos, los rombos de usos y el texto en su pergamino.

import { motivoSinPermiso } from '../domain/roles';
import { textoReparado } from '../domain/textoReparado';
import { textoEnPies } from '../domain/distancias';
import { alcanceDe, textoArea } from '../domain/alcances';
import { lazy, Suspense, useState, type CSSProperties, type ReactNode } from 'react';
import { formulaLanzada, nivelDeLanzar, opcionesDe } from '../domain/conjuros';
import { NOMBRE_CAR } from '../domain/catalogo';
import { cambiaSuTruco } from '../domain/conjurosOtorgados';
import { describirMod } from '../domain/describir';
import { cdDe, mecanicaDe, nombreCar, nombreTipo, textoRecarga, tiradasDe, TIPOS_HABILIDAD, type BonosConjuro } from '../domain/habilidades';
import { deIdHabilidadObjeto, poderLanzable } from '../domain/habilidadesObjeto';
import { costeDeRasgo } from '../domain/circulosDruida';
import { mantieneForma } from '../domain/polimorfar';
import { gastoForma } from '../domain/formaSalvaje';
import { agotado, recetaDe } from '../domain/rasgosAuto';
import { ElegirDeRaza } from './ElegirDeRaza';
import { RAZAS_CON_AUMENTO_DE_MAS } from '../domain/aumentosDeAntes';
import { faltaElegirRaza, varianteConTruco } from '../domain/elegirRaza';
import { lemaDeRasgo } from '../domain/misReacciones';
import { usoDirecto } from '../domain/recetaTexto';
import { gastoAPreguntar } from '../domain/economia';
import type { HabilidadPj, Modificador, Personaje, TiradaHab, TipoHabilidadPj } from '../domain/tipos';
import { useCofre } from '../store/cofre';
import { useAvisar } from './avisos';
import { ESTILO_TIPO, estiloTipo, textoBoton, textoOpcion, useTirarRasgo, type AccionesRasgo } from './Habilidades';
import { UI } from './iconos';
import { iconoCar } from './iconosEleccion';
import { CosteConIcono } from './IconoAccion';
import { iconoDano, IconoDanoTexto, IconoLinea, LINEA } from './iconosFicha';
import { DADOS } from './iconosJuego';
import { BotonMenu } from './Menu';
import type { useOrdenRasgos } from './ordenRasgos';
import { BotonMostrarEnRegistro, Icono } from './piezas';
import { esIlustracion, IconoRasgo } from './glifos';
import { edicionPj } from '../domain/ediciones';
import { beneficioActivo, CUANDO_CAMBIA, resistenciaActiva } from '../domain/resistenciaVariable';
import { OpcionesAlUsar } from './OpcionesRasgo';
import { BestiasDelRasgo } from './BestiasDelRasgo';
import { tablasDeTexto } from '../domain/tablasTexto';
import { TextoRasgo } from './TablasRasgo';
import { ventanaDiferida } from './pantallaDiferida';

// Los diálogos de lanzar y de usar se cargan al abrirlos (A5.2, peso de la web)
const DialogoLanzar = ventanaDiferida('el lanzamiento', () => import('./LanzarConjuro').then((m) => m.DialogoLanzar));
const DialogoRasgo = ventanaDiferida('el rasgo', () => import('./UsarRasgo').then((m) => m.DialogoRasgo));

/** Sus tiradas tal como salen: un truco lleva los dados que le tocan por el nivel del personaje. */
export const tiradasListas = (h: HabilidadPj, nivelPj: number): TiradaHab[] =>
  tiradasDe(h).map((t) => (h.conjuro ? { ...t, formula: formulaLanzada(h, t, nivelDeLanzar(h), nivelPj) } : t));

const tieneSalvacion = (h: HabilidadPj) => mecanicaDe(h) === 'salvacion' && !!h.salvacion;

/** Los botones de sus tiradas: un clic tira los dados 3D y deja la tarjeta en el registro. La salvación enseña su CD. */
export function BotonesTirada({ p, h, bonos, acciones, nivelPj, grande }: {
  p: Personaje; h: HabilidadPj; bonos: BonosConjuro; acciones: AccionesRasgo; nivelPj: number; grande?: boolean;
}) {
  const tirar = useTirarRasgo();
  const tiradas = tiradasListas(h, nivelPj);
  const salv = tieneSalvacion(h) ? h.salvacion : undefined;
  if (acciones.ajena || (!tiradas.length && !salv)) return null;
  const tam = grande ? 17 : 14;
  return (
    <>
      {salv && (
        <button
          type="button" className="rs-tiro salvacion" title="Enseña en el registro la salvación, con su CD y los dados de su efecto"
          onClick={() => acciones.enviar(h)}
        >
          <IconoLinea d={LINEA.escudo} size={tam} />{grande ? `Salvación de ${nombreCar(salv.car)}` : `Salv. ${salv.car.toUpperCase()}`} · CD {cdDe(h, bonos) ?? '?'}
        </button>
      )}
      {tiradas.map((t, i) => (
        <button key={i} type="button" className={`rs-tiro ${t.tipo}`} title={`Tirar: ${textoBoton(t, bonos)}`} onClick={() => tirar(p, h, t)}>
          <Icono d={t.tipo === 'ataque' ? DADOS.d20 : DADOS.d6} size={tam} />{textoBoton(t, bonos, !grande)}
        </button>
      ))}
    </>
  );
}

/** Es un poder de un objeto que lleva (no está en su ficha: se va con el objeto). */
export const esDeObjeto = (h: HabilidadPj) => !!deIdHabilidadObjeto(h.id);
const puedeUsarse = (h: HabilidadPj, conReceta: boolean) => !!h.conjuro || conReceta || h.usosMax != null || esDeObjeto(h);
/** De dónde sale: el objeto que lo da o su tipo (raza, clase…). */
export const origenDe = (h: HabilidadPj) => (h.fuente?.tipo !== 'objeto' ? nombreTipo(h.tipo) : h.nombre.startsWith(h.fuente.nombre) ? 'Objeto' : h.fuente.nombre);

/** Usar o lanzar: abre el diálogo si la app lo resuelve; si no, gasta su uso o su espacio y lo enseña en el registro. */
export function BotonUsar({ p, h: suyo, acciones, grande }: { p: Personaje; h: HabilidadPj; acciones: AccionesRasgo; grande?: boolean }) {
  const { estado, usarRasgo } = useCofre();
  const avisar = useAvisar();
  // El poder de un objeto que va contra otros se lanza, como un conjuro
  const h = (esDeObjeto(suyo) && poderLanzable(estado, p.id, suyo)) || suyo;
  const [lanzando, setLanzando] = useState(false);
  const [usando, setUsando] = useState(false);
  const receta = recetaDe(estado, p, h);
  const clase = grande ? 'rs-usar grande' : 'rs-usar';
  const dentro = (texto: string) => <><Icono d={UI.rayo} size={grande ? 17 : 15} />{grande && texto}</>;

  if (acciones.ajena) return null;
  if (h.conjuro) {
    const opciones = opcionesDe(p, h, [], edicionPj(estado, p));
    const lanzar = (o: (typeof opciones)[number]) => acciones.lanzar(h, o);
    let boton: ReactNode;
    const mantiene = acciones.automatico && mantieneForma(estado, p.id, h);
    if (!opciones.length && !mantiene) {
      boton = (
        <button type="button" className={`${clase} apagado`} aria-disabled="true" title={h.conjuro.innato ? 'Sin usos' : `Sin espacios libres de nivel ${h.conjuro.nivel} o superior`} aria-label={`Lanzar ${h.nombre}: sin espacios`} onClick={() => avisar(h.conjuro!.innato ? `${h.nombre}: sin usos` : `${h.nombre}: no quedan espacios de nivel ${h.conjuro!.nivel} o superior`, true)}>
          {dentro('Lanzar')}
        </button>
      );
    } else if (acciones.automatico || h.conjuro.nivel === 0) {
      boton = (
        <button type="button" className={clase} title={h.conjuro.nivel === 0 ? 'Lanzar (un truco no gasta espacios)' : 'Lanzar: elige espacio y objetivos'} aria-label={`Lanzar ${h.nombre}`} onClick={() => (acciones.automatico ? setLanzando(true) : lanzar(opciones[0]))}>
          {dentro('Lanzar')}
        </button>
      );
    } else {
      boton = (
        <BotonMenu className={clase} etiqueta={`Lanzar ${h.nombre}`} lado="dcha" opciones={[{ titulo: 'Lanzar con' }, ...opciones.map((o) => ({ texto: textoOpcion(o), icono: UI.rayo, onClick: () => lanzar(o) }))]}>
          {dentro('Lanzar')}
        </BotonMenu>
      );
    }
    return <>{boton}<Suspense fallback={null}>{lanzando && <DialogoLanzar p={p} h={h} onCerrar={() => setLanzando(false)} />}</Suspense></>;
  }
  if (receta) {
    const pulsar = () => {
      if (!usoDirecto(receta) || faltaElegirRaza(p, h) || gastoAPreguntar(estado, p.id, h.id)) { setUsando(true); return; }
      const r = usarRasgo({ personajeId: p.id, habilidadId: h.id });
      avisar(r.ok ? r.texto : r.motivo, !r.ok);
    };
    return (
      <>
        <button type="button" className={clase} disabled={agotado(h, receta)} title={`Usar: ${lemaDeRasgo(estado, p, h, receta)}`} aria-label={`Usar ${h.nombre}`} onClick={pulsar}>{dentro('Usar')}</button>
        <Suspense fallback={null}>{usando && <DialogoRasgo p={p} h={h} receta={receta} onCerrar={() => setUsando(false)} />}</Suspense>
      </>
    );
  }
  if (esDeObjeto(h)) {
    return (
      <button type="button" className={clase} disabled={(h.usos ?? h.usosMax) === 0} title={`Lo usa y lo enseña en el registro${h.usosMax != null ? ` · gasta un uso, que ${textoRecarga(h.recarga)}` : ''}`} aria-label={`Usar ${h.nombre}`} onClick={() => acciones.usarPoder(h)}>
        {dentro('Usar')}
      </button>
    );
  }
  if (h.usosMax == null) return null;
  return (
    <button
      type="button" className={clase} disabled={(h.usos ?? h.usosMax) === 0} title={`Gasta un uso y lo enseña en el registro${h.recarga ? ` · ${textoRecarga(h.recarga)}` : ''}`} aria-label={`Usar ${h.nombre}`}
      onClick={() => { if (acciones.gastar(h, -1)) acciones.enviar(h); }}
    >
      {dentro('Usar')}
    </button>
  );
}

export function BotonOjo({ h, acciones }: { h: HabilidadPj; acciones: AccionesRasgo }) {
  return acciones.ajena ? null : <BotonMostrarEnRegistro nombre={h.nombre} onMostrar={() => acciones.enviar(h)} />;
}

/** Una fila de la lista: se arrastra entera para ordenarla y sus tiradas salen a un clic sin abrirla. */
export function FilaRasgo({ p, h, bonos, acciones, nivelPj, orden, activa, abierta, onActivar, ojo, children }: {
  p: Personaje; h: HabilidadPj; bonos: BonosConjuro; acciones: AccionesRasgo; nivelPj: number; /** Sin él, la fila no se arrastra (los poderes de objetos). */ orden?: ReturnType<typeof useOrdenRasgos>;
  activa?: boolean; abierta?: boolean; onActivar: () => void; ojo?: boolean; children?: ReactNode;
}) {
  const est = estiloTipo(h.tipo);
  const quedan = h.usos ?? h.usosMax;
  const hayTiros = !acciones.ajena && (tiradasDe(h).length > 0 || tieneSalvacion(h));
  return (
    <li className={`rs-fila ${activa || abierta ? 'on' : ''} ${orden ? '' : 'fija'}`} style={{ '--t': est.c } as CSSProperties} {...orden?.fila(h.id)}>
      <div className="rs-cab">
        <button
          type="button" className="rs-sel" onClick={onActivar} onKeyDown={(e) => orden?.conTeclado(e, h.id)}
          {...(abierta === undefined ? { 'aria-current': activa } : { 'aria-expanded': abierta })}
        >
          <span className="rs-tile" aria-hidden="true"><IconoRasgo h={h} tam={h.iconoUrl ? undefined : 20} /></span>
          <span className="rs-txt">
            <b>{h.nombre}</b>
            <small><span className="rs-tag">{origenDe(h)}</span>{h.coste && <span className="rs-coste"><CosteConIcono coste={h.coste} tam={14} /></span>}</small>
          </span>
        </button>
        {h.usosMax != null && <span className={`rs-cuenta ${quedan === 0 ? 'cero' : ''}`} aria-label={`${quedan} de ${h.usosMax} usos`}>{quedan}<small>/{h.usosMax}</small></span>}
        <span className="rs-acc" data-sin-arrastre>
          <BotonUsar p={p} h={h} acciones={acciones} />
          {ojo && <BotonOjo h={h} acciones={acciones} />}
        </span>
      </div>
      {hayTiros && <div className="rs-tiros" data-sin-arrastre><BotonesTirada p={p} h={h} bonos={bonos} acciones={acciones} nivelPj={nivelPj} /></div>}
      {children}
    </li>
  );
}

/** Arriba de la lista: un filtro por cada origen que tenga (con su color y su cuenta) y el «+» siempre a la derecha. */
export function BarraRasgos({ lista, tipo, onTipo, onNuevo, onHomebrew }: { lista: HabilidadPj[]; tipo: TipoHabilidadPj | null; onTipo: (t: TipoHabilidadPj | null) => void; onNuevo?: () => void; onHomebrew?: () => void }) {
  const tipos = TIPOS_HABILIDAD.filter((t) => lista.some((x) => (x.tipo ?? 'otro') === t.id));
  return (
    <div className="rs-barra">
      {tipos.length > 1 && (
        <div className="rs-filtros" role="group" aria-label="Filtrar por origen">
          {tipos.map((t) => {
            const n = lista.filter((x) => (x.tipo ?? 'otro') === t.id).length;
            return (
              <button
                key={t.id} type="button" className={tipo === t.id ? 'on' : ''} aria-pressed={tipo === t.id} aria-label={`${t.texto}: ${n}`} title={`${t.texto} (${n})`} style={{ '--t': ESTILO_TIPO[t.id].c } as CSSProperties}
                onClick={() => onTipo(tipo === t.id ? null : t.id)}
              >
                <Icono d={ESTILO_TIPO[t.id].d} size={13} /><small>{n}</small>
              </button>
            );
          })}
        </div>
      )}
      {onHomebrew && <button type="button" className="rs-homebrew" title="Clases, subclases y rasgos propios" onClick={onHomebrew}>Homebrew</button>}
      {onNuevo && <button type="button" className="rs-mas" aria-label="Añadir un rasgo" title="Añadir un rasgo" onClick={onNuevo}><Icono d={UI.mas} size={14} /></button>}
    </div>
  );
}

/** Hasta aquí se pinta un rombo por uso; una reserva como Imposición de manos (hasta 100) va con botones. */
const MAX_ROMBOS = 12;

function UsosRasgo({ h, acciones }: { h: HabilidadPj; acciones: AccionesRasgo }) {
  if (h.usosMax == null) return null;
  const quedan = h.usos ?? h.usosMax;
  return (
    <div className="rs-usos">
      <div>
        <b>{quedan}<small>/{h.usosMax}</small></b>
        <span>{capital(textoRecarga(h.recarga))}</span>
      </div>
      <span className="rs-rombos" role="group" aria-label={`Usos de ${h.nombre}: quedan ${quedan} de ${h.usosMax}`}>
        {h.usosMax > MAX_ROMBOS ? !acciones.ajena && (
          <span className="rg-ajuste">
            <button type="button" className="ibtn" aria-label="Quitar un punto" title="Ajustar a mano: quitar un punto" disabled={quedan <= 0} onClick={() => acciones.gastar(h, -1)}><Icono d={UI.menos} /></button>
            <button type="button" className="ibtn" aria-label="Devolver un punto" title="Ajustar a mano: devolver un punto" disabled={quedan >= h.usosMax} onClick={() => acciones.gastar(h, 1)}><Icono d={UI.mas} /></button>
          </span>
        ) : Array.from({ length: h.usosMax }, (_, i) => {
          const lleno = i < quedan;
          return (
            <button
              key={i} type="button" disabled={acciones.ajena} className={lleno ? 'lleno' : ''} title={acciones.ajena ? undefined : lleno ? 'Gastar un uso' : 'Recuperar un uso'} aria-label={lleno ? 'Gastar un uso' : 'Recuperar un uso'}
              onClick={() => acciones.gastar(h, lleno ? -1 : 1)}
            />
          );
        })}
      </span>
    </div>
  );
}

const capital = (s: string) => s.charAt(0).toLocaleUpperCase('es') + s.slice(1);

/**
 * La resistencia que el rasgo deja elegir y cambiar (A2.12): un botón por tipo de daño, con su icono y color, y
 * «Ninguna». La hoja aplica la elegida; cuándo se puede cambiar lo recuerda, no lo impide.
 */
function SelectorResistencia({ h, acciones }: { h: HabilidadPj; acciones: AccionesRasgo }) {
  const v = h.resistenciaVariable;
  if (!v) return null;
  const actual = resistenciaActiva(h) ?? beneficioActivo(h)?.nombre;
  const titulo = v.beneficios?.length ? 'Beneficio elegido' : 'Resistencia elegida';
  return (
    <div className="rs-mods rs-resistencia" data-sin-arrastre>
      <h4>{titulo}</h4>
      <div className="chips" role="radiogroup" aria-label={`${titulo} de ${h.nombre}`}>
        <button type="button" role="radio" disabled={acciones.ajena} aria-checked={!actual} className={`chip ${!actual ? 'on' : ''}`} onClick={() => actual && acciones.cambiarResistencia(h, undefined)}>{v.de.length ? 'Ninguna' : 'Ninguno'}</button>
        {v.de.map((t) => {
          const { d, tipo } = iconoDano(t);
          const on = actual === t;
          return (
            <button key={t} type="button" role="radio" disabled={acciones.ajena} aria-checked={on} className={`chip fx-dano dano-${tipo} ${on ? 'on' : ''}`} onClick={() => !on && acciones.cambiarResistencia(h, t)}>
              <IconoDanoTexto texto={t} d={d} /> {capital(t)}
            </button>
          );
        })}
        {v.beneficios?.map((b) => {
          const on = actual === b.nombre;
          return (
            <button key={b.nombre} type="button" role="radio" disabled={acciones.ajena} aria-checked={on} className={`chip ${on ? 'on' : ''}`} onClick={() => !on && acciones.cambiarResistencia(h, b.nombre)}>
              <IconoLinea d={LINEA.chispa} /> {capital(b.nombre)}
            </button>
          );
        })}
      </div>
      {!!v.comun?.length && <p className="ayuda">Con cualquiera, además: {v.comun.map((m) => describirMod(m)).join(', ')}.</p>}
      <p className="ayuda">{CUANDO_CAMBIA[v.cambia]}{v.nota ? `. ${v.nota}` : ''}.</p>
    </div>
  );
}

const AumentoDeMas = lazy(() => import('./creador/AumentoDeMas').then((m) => ({ default: m.AumentoDeMas })));
const TrucoDeRaza = lazy(() => import('./creador/TrucoDeRaza').then((m) => ({ default: m.TrucoDeRaza })));

/** La característica con la que lanza los conjuros que le da ese rasgo, si el libro deja elegirla. */
function SelectorCarConjuros({ p, h, acciones }: { p: Personaje; h: HabilidadPj; acciones: AccionesRasgo }) {
  const c = h.carConjuros;
  const suyos = (p.habilidades ?? []).filter((x) => x.origen === h.compendioId && x.conjuro);
  if (!c || !h.compendioId) return null;
  const actual = c.elegida ?? suyos.find((x) => x.conjuro!.caracteristica)?.conjuro!.caracteristica;
  return (
    <div className="rs-mods rs-resistencia" data-sin-arrastre>
      <h4>Lanza sus conjuros con</h4>
      <div className="chips" role="radiogroup" aria-label={`Característica de los conjuros de ${h.nombre}`}>
        {c.de.map((k) => (
          <button key={k} type="button" role="radio" disabled={acciones.ajena} aria-checked={actual === k} className={`chip ${actual === k ? 'on' : ''}`} onClick={() => k !== c.elegida && acciones.cambiarCarConjuros(h, k)}>
            <img src={iconoCar(k) ?? ''} alt="" width={20} height={20} /> {NOMBRE_CAR[k]}
          </button>
        ))}
      </div>
      <p className="ayuda">{suyos.length ? `Vale para ${suyos.map((x) => x.nombre).join(', ')} y para los que lleguen al subir de nivel.` : 'Valdrá para los conjuros que lleguen al subir de nivel.'}</p>
    </div>
  );
}

/** Lo que cambia en la hoja: las resistencias con el color de su daño, como en Datos. */
function PildoraMod({ m }: { m: Modificador }) {
  const texto = describirMod(m);
  if (/resistencia|inmun|vulnerab/i.test(texto)) {
    const { d, tipo } = iconoDano(texto);
    return <span className={`fx-chip fx-dano dano-${tipo}`}><IconoDanoTexto texto={texto} d={d} className="fx-chip-ic" />{texto}</span>;
  }
  return <span className="fx-chip fx-efecto"><IconoLinea d={LINEA.chispa} className="fx-chip-ic" />{texto}</span>;
}

/** El detalle: datos en cajas, salvación, usos, el texto en pergamino y lo que cambia en la hoja. `zona` son las tiradas. */
export function CuerpoRasgo({ p, h, bonos, acciones, zona, nivelPj, pie }: {
  p: Personaje; h: HabilidadPj; bonos: BonosConjuro; acciones: AccionesRasgo; zona?: boolean; nivelPj: number; pie?: ReactNode;
}) {
  const { estado, rol } = useCofre();
  const receta = recetaDe(estado, p, h);
  const lema = receta ? lemaDeRasgo(estado, p, h, receta) : '';
  const est = estiloTipo(h.tipo);
  const tiradas = tiradasListas(h, nivelPj);
  const salv = tieneSalvacion(h) ? h.salvacion : undefined;
  const cd = cdDe(h, bonos);
  // El compendio no trae la acción de Forma salvaje ni la de los rasgos de círculo: sale de su regla
  const coste = costeDeRasgo(h) ?? (receta?.id === 'forma-salvaje' ? (gastoForma(p, edicionPj(estado, p)) === 'accion' ? 'Acción' : 'Acción adicional') : undefined);
  const c = h.conjuro, texto = textoReparado(h);
  const conZona = zona && !acciones.ajena && (tiradas.length > 0 || !!salv || puedeUsarse(h, !!receta));
  // El área (A2.7), de lo que dice la descripción, si el alcance no la dice ya («Personal (cono de 15 pies)»)
  const area = c?.alcance?.includes('(') ? undefined : alcanceDe(c, h.descripcion).area;
  return (
    <>
      <div className="rs-cajas">
        <div className="rs-caja"><small>Tipo de acción</small><b>{coste ? <CosteConIcono coste={coste} tam={19} /> : h.usosMax != null ? 'Cuando quieras' : 'Pasivo'}</b></div>
        <div className="rs-caja origen"><small>Origen</small><b><Icono d={est.d} size={15} />{origenDe(h)}</b></div>
        {c && <div className="rs-caja"><small>{c.nivel ? `Nivel ${c.nivel}` : 'Truco'}</small><b>{c.escuela ?? 'Conjuro'}</b></div>}
        {c?.alcance && <div className="rs-caja"><small>Alcance</small><b>{textoEnPies(c.alcance)}</b></div>}
        {area && <div className="rs-caja"><small>Área</small><b>{textoArea(area)}</b></div>}
        {salv && <div className="rs-caja salvacion"><small>Salvación de {nombreCar(salv.car)}</small><b className="cifra">CD {cd ?? '?'}</b></div>}
        {tiradas.length > 0 && <div className="rs-caja dados"><small>Dados</small><b className="cifra">{tiradas.map((t) => t.formula).join(' · ')}</b></div>}
      </div>

      {conZona && (
        <section className="rs-zona" aria-label="Tiradas" data-sin-arrastre>
          <h4>Tiradas</h4>
          <div>
            <BotonUsar p={p} h={h} acciones={acciones} grande />
            <BotonesTirada p={p} h={h} bonos={bonos} acciones={acciones} nivelPj={nivelPj} grande />
          </div>
        </section>
      )}

      <UsosRasgo h={h} acciones={acciones} />
      {RAZAS_CON_AUMENTO_DE_MAS.includes(h.compendioId ?? '') && <Suspense fallback={null}><AumentoDeMas p={p} /></Suspense>}
      {/* Antes del texto, que en una raza es largo: si falta elegir algo, se ve */}
      <ElegirDeRaza p={p} h={h} />

      {salv && (salv.alFallar || salv.exito) && (
        <div className="rs-salv">
          {salv.alFallar && <p><b>Si la falla:</b> {salv.alFallar}</p>}
          {salv.exito && <p><b>Si la supera:</b> {salv.exito}</p>}
        </div>
      )}

      <div className="rs-pergamino">
        {esIlustracion(h) && <img className="ilustracion-rasgo" src={h.iconoUrl} alt={h.nombre} />}
        {texto ? (tablasDeTexto(texto).length ? <TextoRasgo texto={texto} edicion={edicionPj(estado, p)} /> : <p>{texto}</p>) : <p className="vacio">Sin descripción.{!motivoSinPermiso(estado, rol, { personajeId: p.id }) && ' Pulsa el lápiz para escribir qué hace.'}</p>}
      </div>

      <SelectorResistencia h={h} acciones={acciones} />
      <SelectorCarConjuros p={p} h={h} acciones={acciones} />
      {(cambiaSuTruco(h) || varianteConTruco(h)) && <Suspense fallback={null}><TrucoDeRaza p={p} h={h} /></Suspense>}
      {/* Si sus opciones ya las hace el botón de usar, aquí no se repiten como texto */}
      {!receta?.opciones?.[1] && <OpcionesAlUsar p={p} h={h} acciones={acciones} />}
      {receta?.id === 'forma-salvaje' && <BestiasDelRasgo p={p} h={h} puedeEditar={!!acciones} />}

      {!!h.modificadores?.length && (
        <div className="rs-mods">
          <h4>Lo que cambia en la hoja</h4>
          <div className="fx-chips">{h.modificadores.map((m, i) => <PildoraMod key={i} m={m} />)}</div>
        </div>
      )}

      {receta && <p className="rg-auto"><Icono d={UI.rayo} size={13} />{receta.id === 'texto' ? 'Al usarlo: ' : 'La app lo resuelve sola: '}{lema.charAt(0).toLowerCase()}{lema.slice(1)}</p>}
      {pie}
    </>
  );
}
