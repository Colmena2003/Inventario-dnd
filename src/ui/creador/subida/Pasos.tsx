// Los pasos propios de la subida de nivel: lo que da el nivel, los puntos de golpe, cambiar algo de lo que se tenía y el
// resumen. Los demás (subclase, conjuros, opciones, pericias, mejora) son los de piezasCreador.tsx, compartidos con el creador.

import { useMemo, useState } from 'react';
import { cambiosLibres, hitosDeClase, type PasoNivel } from '../../../domain/avanceNivel';
import { cambiosDeNivel, claveDe, saleDe, type CambioPosible } from '../../../domain/cambiosNivel';
import { competenciasMulticlase, habilidadesMulti, motivosMulticlase, requisitoDe } from '../../../domain/multiclase';
import { NOMBRE_HAB } from '../../../domain/catalogo';
import type { EntradaClase, RasgoClase } from '../../../domain/compendio';
import { competenciasEquipo } from '../../../domain/competenciasEquipo';
import { tocanExperto } from '../../../domain/decisiones';
import { herramientasDeClase } from '../../../domain/herramientasOrigen';
import { hoja } from '../../../domain/hoja';
import { esCambioDeConjuro, magiaDeNivel, type MagiaNivel } from '../../../domain/magiaNivel';
import { clasesAlSubir, fichaDeOpcion, motivoOpcion, rasgosDelNivel, type Catalogo, type DecisionesNivel, type Ganancia } from '../../../domain/progresion';
import { eligeTruco } from '../../../domain/trucoInvocacion';
import { numerosDeNivel } from '../../../domain/rehacerNivel';
import { conSigno, nivelTotal } from '../../../domain/reglas';
import { cuantos } from '../../../domain/texto';
import type { Habilidad, Personaje } from '../../../domain/tipos';
import { useCofre } from '../../../store/cofre';
import { Emblema } from '../../CompendioClases';
import { useHomebrew } from '../../homebrew/ctxHomebrew';
import { IconoDado } from '../../Dados';
import { IconoRasgo } from '../../glifos';
import { iconoBg3Archivo } from '../../iconosBg3';
import { iconoHabilidad, IconoOpcion } from '../../iconosEleccion';
import { UI } from '../../iconos';
import { Icono } from '../../piezas';
import { cosaDe, ElegirHabilidades, LoQuePideOpcion, piezasDeOpciones, Rasgo } from '../piezasCreador';
import { ElegirHerramientas } from '../EleccionDote';
import { Selector } from '../Selector';
import { elegidoEn, IconoPaso, type Elegido } from './elegido';
import { traeNivel } from './Cinta';
import { temaDe } from './temas';

const HABILIDADES = Object.keys(NOMBRE_HAB) as Habilidad[];
export type OpcionSubida = { clase: EntradaClase; nivel: number; nueva: boolean };

// ── Lo que ganas ──

/** Los rasgos que llegan, en iconos, con el texto del que se mira. */
function RasgosNuevos({ rasgos, cat, subclase }: { rasgos: RasgoClase[]; cat: Catalogo; subclase: Set<RasgoClase> }) {
  const [cual, setCual] = useState(0);
  const r = rasgos[cual] ?? rasgos[0];
  if (!r) return null;
  return (
    <div className="sn-rasgos">
      <div role="tablist" aria-label="Rasgos nuevos">
        {rasgos.map((x, i) => (
          <button key={x.nombre + x.nivel} type="button" role="tab" aria-selected={x === r} className={x === r ? 'on' : ''} onClick={() => setCual(i)}>
            <span className="se-ic"><IconoRasgo h={{ nombre: x.nombre, tipo: subclase.has(x) ? 'subclase' : 'clase', iconoUrl: x.casero?.iconoUrl, icono: x.casero?.icono }} /></span><b>{x.nombre}</b>
          </button>
        ))}
      </div>
      <article key={r.nombre}><h4>{r.nombre}</h4><Rasgo texto={r.descripcion} conjuros={cat.conjuros} mecanicas={r.mecanicas} /></article>
    </div>
  );
}

export function PasoGanas({ cat, g, elegida, opciones, antes, d, onCambio, onClase, pasos, onPaso, fija }: {
  cat: Catalogo; g: Ganancia; elegida: OpcionSubida; opciones: OpcionSubida[]; antes: Personaje; d: DecisionesNivel; onCambio: (d: DecisionesNivel) => void;
  onClase: (id: string) => void; pasos: PasoNivel[]; onPaso: (id: string) => void;
  /** Al cambiar lo elegido en un nivel, la clase no se toca. */
  fija?: boolean;
}) {
  const { estado } = useCofre();
  const homebrew = useHomebrew(), casera = elegida.clase.casera;
  const escrito = casera && (casera.rasgos.some((r) => r.nivel === g.nivel) || g.elecciones.length > 0);
  const [multi, setMulti] = useState(elegida.nueva);
  const propias = opciones.filter((x) => !x.nueva);
  const car = useMemo(() => { const h = hoja(estado, antes); return { fue: h.car.fue.total, des: h.car.des.total, con: h.car.con.total, int: h.car.int.total, sab: h.car.sab.total, car: h.car.car.total }; }, [estado, antes]);
  const numeros = numerosDeNivel(elegida.clase, elegida.nivel, nivelTotal(antes) + 1, clasesAlSubir(antes, g).length > 1);
  const nueva = elegida.nueva && nivelTotal(antes) > 0 ? competenciasMulticlase(elegida.clase, elegida.clase.version) : null;
  const instrumento = nueva && herramientasDeClase(elegida.clase, true);
  const motivos = nueva ? motivosMulticlase(elegida.clase, propias.map((x) => x.clase), car) : [];
  const decide = pasos.filter((x) => !['clase', 'vida', 'resumen'].includes(x.tipo) && (x.tipo !== 'origen' || x.origen!.some((o) => o.car || o.elige)));
  const origen = pasos.find((x) => x.tipo === 'origen' && !x.origen!.some((o) => o.car || o.elige));
  const magia = useMemo(() => (pasos.some((x) => x.tipo === 'conjuros') ? magiaDeNivel(cat, g, antes, {}) : null), [cat, g, antes, pasos]);
  const deSub = new Set(g.rasgosSubclase);
  const luego = hitosDeClase(elegida.clase, g.subclase?.id).filter((h) => h.nivel > elegida.nivel).map((h) => ({ nivel: h.nivel, trae: traeNivel(h) })).filter((h) => h.trae.length).slice(0, 4);
  return (
    <>
      <div className="sn-heroe">
        <Emblema x={elegida.clase} tam={132} />
        <div>
          <p className="sn-lema">{temaDe(elegida.clase).lema}</p>
          <h3>{elegida.clase.nombre} <b>{elegida.nivel}</b></h3>
          {g.subclase && <p className="sn-sub"><IconoRasgo h={{ nombre: g.subclase.nombre, tipo: 'subclase', esSubclase: true }} tam={26} />{g.subclase.nombre}</p>}
          {numeros.length > 0 && <ul className="sn-medallas">{numeros.map((x) => <li key={x.que}><span>{x.que}</span><s>{x.antes}</s><b>{x.ahora}</b></li>)}</ul>}
        </div>
      </div>
      {casera && homebrew && (
        <div className="hb-escribe">
          <img src={iconoBg3Archivo('book-of-ancient-secrets') ?? ''} alt="" />
          <span><b>{escrito ? `El nivel ${g.nivel} ya está escrito` : casera.modo === 'poco' ? `¿Qué gana en el nivel ${g.nivel}?` : `El nivel ${g.nivel} no tiene rasgos propios`}</b>{escrito ? 'Puedes cambiarlo o añadirle más antes de subir.' : casera.modo === 'poco' ? 'Escribe sus rasgos ahora y los ganas con esta subida. Sin nada escrito, solo suben los puntos de golpe y lo que ya tiene.' : 'Puedes dejarlo así o escribirle algo antes de subir.'}</span>
          <button type="button" className={`btn ${escrito ? 'sec' : 'pri'}`} onClick={() => homebrew.clase(elegida.clase.id, g.nivel)}>{escrito ? 'Cambiarlo' : `Escribir el nivel ${g.nivel}`}</button>
        </div>
      )}
      {!fija && (
        <section className="sn-clases" aria-label="Clase que sube">
          {(propias.length > 1 || multi) && (
            <div className="sn-clases-rejilla">
              {(multi ? opciones : propias).map((x) => {
                const pide = x.nueva ? requisitoDe(x.clase, car) : null;
                return (
                  <button key={x.clase.id} type="button" aria-pressed={x.clase.id === elegida.clase.id} className={x.clase.id === elegida.clase.id ? 'on' : ''} onClick={() => onClase(x.clase.id)}>
                    <Emblema x={x.clase} tam={46} /><b>{x.clase.nombre} {x.nivel}</b>
                    <small className={pide && !pide.cumple ? 'no' : ''}>{pide ? (pide.cumple ? 'Clase nueva' : `Pide ${pide.texto}`) : `d${x.clase.dadoGolpe}`}</small>
                  </button>
                );
              })}
            </div>
          )}
          <button type="button" className="sn-multi" aria-expanded={multi} onClick={() => { setMulti(!multi); if (multi && elegida.nueva && propias[0]) onClase(propias[0].clase.id); }}>
            <Icono d={multi ? UI.menos : UI.mas} size={13} />{multi ? 'Seguir solo con su clase' : 'Coger el nivel en otra clase (multiclase)'}
          </button>
          {multi && homebrew && <><button type="button" className="sn-multi" onClick={() => homebrew.clase()}><Icono d={UI.lapiz} size={13} />Crear una clase homebrew</button><button type="button" className="sn-multi" onClick={() => homebrew.traer()}><Icono d={UI.mas} size={13} />Traer una clase homebrew</button></>}
          {motivos.length > 0 && <p className="cr-aviso">Para la multiclase, el manual pide llegar a los mínimos de la clase nueva y de las que ya tiene, y no llega: {motivos.join('; ')}. Lo decide la mesa.</p>}
        </section>
      )}
      {!!nueva?.elige && (
        <section className="se-parte">
          <h4>Habilidad de multiclase</h4>
          <ElegirHabilidades cuantas={nueva.elige} de={habilidadesMulti(elegida.clase, HABILIDADES).filter((h) => !antes.competencias?.habilidades?.includes(h))} valor={d.habilidades} onCambio={(habilidades) => onCambio({ ...d, habilidades })} />
        </section>
      )}
      {instrumento && (
        <section className="se-parte">
          <h4>Instrumento de multiclase</h4>
          <ElegirHerramientas x={instrumento} valor={d.herramientas} tiene={competenciasEquipo(antes, cat.edicion).herramientas} onCambio={(herramientas) => onCambio({ ...d, herramientas })} />
        </section>
      )}
      {decide.length > 0 && (
        <section className="se-parte">
          <h4>En este nivel decides</h4>
          <div className="sn-decides">
            {decide.map((x) => <button key={x.id} type="button" onClick={() => onPaso(x.id)}><IconoPaso paso={x} g={g} /><span><b>{x.titulo}</b><small>{cuanto(x, g, magia, antes)}</small></span></button>)}
          </div>
        </section>
      )}
      {origen && (
        <section className="se-parte">
          <h4>También te llega</h4>
          <div className="sn-decides">
            <button type="button" onClick={() => onPaso(origen.id)}><IconoPaso paso={origen} g={g} /><span><b>{origen.titulo}</b><small>{elegidoEn(origen, cat, g, d).map((x) => x.nombre).join(', ')}</small></span></button>
          </div>
        </section>
      )}
      <section className="se-parte">
        <h4>Rasgos nuevos</h4>
        {g.rasgos.length + g.rasgosSubclase.length ? <RasgosNuevos key={g.clase.id + (g.subclase?.id ?? '')} rasgos={rasgosDelNivel(g, d)} subclase={deSub} cat={cat} /> : <p className="cr-nota">{decide.some((x) => x.tipo === 'subclase') ? 'Los que traiga la subclase que elijas.' : decide.length ? 'Ninguno fijo: este nivel es lo que elijas.' : 'Ninguno: este nivel trae puntos de golpe y sube lo que ya tienes.'}</p>}
      </section>
      {luego.length > 0 && !fija && (
        <section className="se-parte">
          <h4>Lo que viene</h4>
          <ul className="sn-luego">{luego.map((h) => <li key={h.nivel}><b>{h.nivel}</b><div>{h.trae.slice(0, 4).map((t) => <span key={t}>{t}</span>)}</div></li>)}</ul>
        </section>
      )}
    </>
  );
}

/** Cuántas cosas se eligen en ese paso, en corto. */
function cuanto(x: PasoNivel, g: Ganancia, m: MagiaNivel | null, p: Personaje): string {
  if (x.tipo === 'subclase') return `Entre ${g.clase.subclases?.length ?? 0}`;
  if (x.tipo === 'conjuros' && m) {
    const nuevos = m.huecos.filter((h) => h.tipo !== 'cambio'), trucos = nuevos.filter((h) => h.truco).length, resto = nuevos.length - trucos;
    const l = [trucos ? cuantos(trucos, 'truco', 'trucos') : '', m.libre ? 'los que quieras preparar' : resto ? cuantos(resto, 'conjuro', 'conjuros') : ''].filter(Boolean).join(' y ');
    const cambia = m.tiene.some((y) => y.cambio && !y.motivo);
    const t = l && cambia ? `${l}, y cambiar uno` : l || 'Cambiar uno, si quieres';
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  if (x.tipo === 'eleccion') return `${cuantos(x.eleccion!.nuevas, 'nueva', 'nuevas')}, entre ${x.eleccion!.eleccion.opciones?.length ?? 0}`;
  if (x.tipo === 'experto') { const n = tocanExperto(p, g.experto!.cuantas, g.experto!.herramientas); return n ? cuantos(n, 'pericia', 'pericias') : 'Ya las tiene todas'; }
  if (x.tipo === 'mejora') return 'Dos puntos o una dote';
  if (x.tipo === 'cambios') return 'Si quieres';
  if (x.tipo === 'origen') return x.origen!.some((o) => o.elige) ? 'Lo que te deja tu raza' : 'La característica de sus conjuros';
  return 'A elegir';
}

// ── Puntos de golpe ──

export type ModoPv = 'fijo' | 'tirar' | 'mano';

export function PasoVida({ g, d, modCon, porCon, pvAntes, pvAhora, modo, tirado, tirando, onFijo, onTirar, onMano }: {
  g: Ganancia; d: DecisionesNivel; modCon: number; /** Lo que da subir la CON en este nivel, contada en todos. */ porCon: number; pvAntes: number; pvAhora: number; modo: ModoPv; tirado: number | null; tirando: boolean;
  onFijo: () => void; onTirar: () => void; onMano: (pv: number | undefined) => void;
}) {
  const gana = (n: number) => Math.max(1, n + modCon);
  const dado = `d${g.pvDado}` as 'd6' | 'd8' | 'd10' | 'd12';
  const suma = (n: number) => (modCon ? `${n} ${modCon < 0 ? 'menos' : 'más'} ${Math.abs(modCon)} de Constitución` : `${n} del dado`);
  const sube = pvAhora - pvAntes, otros = sube - gana(d.pv ?? g.pvFijo) - porCon;
  const extras = [porCon ? `${conSigno(porCon)} porque tu Constitución cambia y cuenta en todos tus niveles` : '', otros ? `${conSigno(otros)} de tus rasgos u objetos` : ''].filter(Boolean);
  return (
    <>
      <div className="sn-vida" role="status">
        <img src={iconoBg3Archivo('hp') ?? ''} alt="" />
        <div>
          <p><s>{pvAntes}</s><i aria-hidden /><b key={pvAhora}>{pvAhora}</b><span>puntos de golpe</span></p>
          <div className="sn-vida-barra"><span style={{ width: `${(pvAntes / Math.max(1, pvAhora)) * 100}%` }} /><em style={{ width: `${(Math.max(0, sube) / Math.max(1, pvAhora)) * 100}%` }} /></div>
          <small>{conSigno(sube)} este nivel: {suma(d.pv ?? g.pvFijo)}{extras.map((x) => `, y ${x}`).join('')}</small>
        </div>
      </div>
      <div className="sn-pvs">
        <button type="button" aria-pressed={modo === 'fijo'} disabled={tirando} className={modo === 'fijo' ? 'on' : ''} onClick={onFijo}>
          <strong>{g.pvFijo}</strong><b>Valor fijo</b><small>La media del manual, sin sorpresas</small>
        </button>
        <button type="button" aria-pressed={modo === 'tirar'} disabled={tirando} className={`${modo === 'tirar' ? 'on' : ''} ${tirando ? 'rueda' : ''}`} onClick={onTirar}>
          <strong className="dado"><IconoDado tipo={dado} size={96} />{tirado != null && !tirando && <em>{tirado}</em>}</strong><b>Tirar 1d{g.pvDado}</b><small>{tirando ? 'Rodando…' : tirado != null ? `Ha salido ${tirado}. No se repite` : 'Lo ve toda la mesa'}</small>
        </button>
        <div role="group" className={`sn-pv-mano ${modo === 'mano' ? 'on' : ''}`}>
          <span>{Array.from({ length: g.pvDado }, (_, i) => i + 1).map((n) => <button key={n} type="button" disabled={tirando} aria-pressed={modo === 'mano' && d.pv === n} className={modo === 'mano' && d.pv === n ? 'on' : ''} onClick={() => onMano(n)}>{n}</button>)}</span>
          <b>En tu mesa</b><small>Marca lo que salió en tu d{g.pvDado}</small>
        </div>
      </div>
    </>
  );
}

// ── Cambiar algo ──

/** Un cambio: qué sale, en iconos, y debajo lo que entra en su lugar. */
function UnCambio({ c, cat, g, d, antes, onCambio }: { c: CambioPosible & { ocupado?: string }; cat: Catalogo; g: Ganancia; d: DecisionesNivel; antes: Personaje; onCambio: (d: DecisionesNivel) => void }) {
  const e = d.cambios?.[c.id], sale = saleDe(c, e);
  const poner = (x: typeof e) => {
    const cambios = { ...d.cambios };
    if (x) cambios[c.id] = x; else delete cambios[c.id];
    onCambio({ ...d, cambios: Object.keys(cambios).length ? cambios : undefined });
  };
  const entran = useMemo(() => {
    if (!sale) return [];
    if (c.pericias) return c.pericias.map((h) => ({ id: h, nombre: NOMBRE_HAB[h], icono: <img src={iconoHabilidad(h) ?? ''} alt="" /> }));
    if (c.eleccion) {
      const tiene = new Set((antes.habilidades ?? []).map((h) => h.nombre));
      const ya = new Set(Object.values(d.elecciones ?? {}).flat().map((o) => o.nombre));
      return piezasDeOpciones(c.eleccion, (o) => (eligeTruco(fichaDeOpcion(cat, c.eleccion!, o.nombre)?.id ?? '') && !ya.has(o.nombre) ? motivoOpcion(cat, o, g.nivel, antes, d) // se repite con otro truco
        : o.nombre === sale.h.nombre ? 'Es la que sale' : tiene.has(o.nombre) ? 'Ya la tienes' : ya.has(o.nombre) ? 'La has elegido en este nivel' : motivoOpcion(cat, o, g.nivel, antes, d)));
    }
    return [];
  }, [sale, c, antes, d, cat, g.nivel]);
  return (
    <section className={`sn-cambio ${e ? 'on' : ''} ${c.ocupado ? 'ocupado' : ''}`}>
      <header><h4>{c.titulo}</h4>{c.ocupado ? <small>Este nivel deja solo uno: ya has elegido «{c.ocupado}»</small> : e ? <button type="button" className="sn-dejar" onClick={() => poner(undefined)}>Dejarlo como está</button> : <small>Pulsa lo que quieres soltar</small>}</header>
      {!c.ocupado && (
        <>
          <div className="sn-salen">
            {c.salen.map(({ h, motivo }) => {
              const on = !!sale && claveDe(sale.h) === claveDe(h);
              return <button key={h.id} type="button" aria-pressed={on} disabled={!!motivo} title={motivo} className={on ? 'on' : ''} onClick={() => poner(on ? undefined : { fuera: claveDe(h) })}><span className="se-ic">{c.pericias ? <IconoOpcion o={h} /> : <IconoRasgo h={h} />}</span><b>{h.nombre}</b>{(motivo ?? h.opcionElegida) && <small>{motivo ?? h.opcionElegida}</small>}</button>;
            })}
          </div>
          {sale && (
            <div className="sn-entra">
              <h5><s>{sale.h.nombre}</s><Icono d={UI.flecha} size={14} />{(e?.opcion?.nombre ?? entran.find((x) => x.id === e?.pericia)?.nombre) || 'elige qué entra'}</h5>
              <Selector max={1} simple={!!c.pericias} cosa={c.eleccion ? cosaDe(c.eleccion) : ['habilidad', 'habilidades']} piezas={entran} soloLibres={!!c.eleccion}
                elegidos={[c.eleccion ? e?.opcion?.nombre : e?.pericia].filter((x): x is string => !!x)}
                onCambio={([id]) => poner({ fuera: e!.fuera, ...(id ? (c.eleccion ? { opcion: { nombre: id } } : { pericia: id as Habilidad }) : {}) })}
                pide={c.eleccion && e?.opcion && <LoQuePideOpcion cat={cat} d={d} eleccion={c.eleccion} o={e.opcion} antes={antes} nivelPj={nivelTotal(antes) + 1} onCambio={(opcion) => poner({ ...e, opcion })} />} />
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function PasoCambios({ cat, g, d, antes, onCambio }: { cat: Catalogo; g: Ganancia; d: DecisionesNivel; antes: Personaje; onCambio: (d: DecisionesNivel) => void }) {
  const posibles = useMemo(() => cambiosDeNivel(cat, g, antes), [cat, g, antes]);
  return <>{cambiosLibres(posibles, d).filter((c) => !esCambioDeConjuro(c)).map((c) => <UnCambio key={c.id} c={c} cat={cat} g={g} d={d} antes={antes} onCambio={onCambio} />)}</>;
}

// ── Resumen ──

export function PasoResumen({ g, d, pasos, elegidos, pv, onPaso }: { g: Ganancia; d: DecisionesNivel; pasos: PasoNivel[]; elegidos: (x: PasoNivel) => Elegido[]; pv: number; onPaso: (id: string) => void }) {
  const l = pasos.filter((x) => x.tipo !== 'resumen');
  const rasgos: Elegido[] = rasgosDelNivel(g, d).map((r, i) => ({ id: `${r.nombre}${i}`, nombre: r.nombre, icono: <IconoRasgo h={{ nombre: r.nombre, tipo: 'clase' }} /> }));
  return (
    <div className="sn-resumen">
      {l.map((x) => {
        const van = x.tipo === 'clase' ? [...rasgos, ...elegidos(x)] : elegidos(x);
        return (
          <button key={x.id} type="button" className={x.falta.length ? 'falta' : ''} onClick={() => onPaso(x.id)}>
            <header><IconoPaso paso={x} g={g} /><b>{x.titulo}</b><small>{x.falta.length ? 'Falta' : x.tipo === 'clase' ? 'Ver' : 'Cambiar'}</small></header>
            {x.falta.length > 0 ? <p>{x.falta[0]}</p>
              : x.tipo === 'vida' ? <p className="sn-res-pv">{conSigno(pv)} <small>PV</small></p>
              : van.length ? <ul>{van.map((y) => <li key={y.id}><span className="se-ic">{y.icono}</span><span>{y.nombre}{y.por && <small>en lugar de {y.por}</small>}</span></li>)}</ul>
              : <p className="nada">{x.opcional ? 'Se queda como estaba' : 'Sin rasgos fijos'}</p>}
          </button>
        );
      })}
    </div>
  );
}
