// Subir de nivel, cambiar lo que se eligió en uno anterior y bajar: una pantalla casi completa con la cinta de los veinte
// niveles, los pasos de ESE nivel para ESA clase a la izquierda, una sola decisión grande en el centro y, a la derecha, la
// ficha que va quedando. Al terminar enseña lo que ha cambiado en la ficha guardada. La regla es de progresion.ts,
// cambiosNivel.ts y rehacerNivel.ts; los pasos y las comparaciones, de avanceNivel.ts.

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { fotoDe, hitosDeClase, pasosDeNivel, rasgosNuevos, vistaPrevia, type PasoNivel } from '../../domain/avanceNivel';
import { magiaDeNivel, marcaDeRasgo } from '../../domain/magiaNivel';
import { entradaDe, faltaEnNivel, faltaMulticlase, gananciaDeNivel, clasesParaSubir, rasgosDelNivel, type DecisionesNivel } from '../../domain/progresion';
import { antesDeNivel, bajadaDe, bajarNivel as bajarNivelMotor, rehacerNivel as rehacerNivelMotor, rehacibles } from '../../domain/rehacerNivel';
import { motivoRehacer } from '../../domain/reglasMesa';
import { claseDelCompendio } from '../../domain/subclases';
import { crearTirada, estiloDe, total as totalTirada } from '../../domain/dados';
import { nivelTotal, nuevoId, primerNombre } from '../../domain/reglas';
import type { Estado, HabilidadPj, Personaje } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { Emblema } from '../CompendioClases';
import { guardarCasera } from '../../domain/clasesCaseras';
import type { ClaseCasera, SubclaseCasera } from '../../domain/tiposCasero';
import { ConHomebrew } from '../homebrew/ConHomebrew';
import { useEscape } from '../Dialogos';
import { IconoRasgo } from '../glifos';
import { UI } from '../iconos';
import { Esquinas, Icono } from '../piezas';
import { ConjurosDeEntrada } from './ConjurosOtorgados';
import { DecisionEleccion, DecisionExperto, DecisionMejora, DecisionSubclase, useCatalogo } from './piezasCreador';
import { Selector } from './Selector';
import { EdicionDelTexto } from '../TablasRasgo';
import { Cinta, type NodoCinta } from './subida/Cinta';
import { elegidoEn, IconoPaso, type Elegido } from './subida/elegido';
import { Final, Grupo } from './subida/Final';
import { lemaMagia, PasoMagia, TuMagia } from './subida/Magia';
import { PasoOrigenNivel } from './subida/Origen';
import { PasoCambios, PasoGanas, PasoResumen, PasoVida, type ModoPv } from './subida/Pasos';
import { notaEleccion, temaDe } from './subida/temas';
import { Vista } from './subida/Vista';
import { crearPersonajeGuiado as crearGuiado } from '../../domain/creador';
import { subirNivel as subirNivelMotor } from '../../domain/progresion';
import { registrarMotorCreador } from '../../store/motorCreador';
import { EsperaCompendio } from '../useCompendio';

// El store usa el motor del creador desde aquí, para que no vaya en el paquete principal (store/motorCreador.ts)
registrarMotorCreador({ crearPersonajeGuiado: crearGuiado, subirNivel: subirNivelMotor, bajarNivel: bajarNivelMotor, rehacerNivel: rehacerNivelMotor });

type Modo = 'subir' | 'bajar' | 'rehacer';
const MODOS: [Modo, string][] = [['subir', 'Subir'], ['rehacer', 'Cambiar lo elegido'], ['bajar', 'Bajar']];

const deFicha = (h: HabilidadPj): Elegido => ({ id: h.id, nombre: h.nombre, icono: <IconoRasgo h={h} /> });

/** Una cuenta que no se guarda: con lo que falte por elegir, la ficha se queda como estaba. */
const probar = (f: (ids: () => string) => Estado, p: Personaje): Personaje => {
  let n = 0;
  try { return f(() => `previa-${n++}`).personajes.find((x) => x.id === p.id) ?? p; } catch { return p; }
};

/** Una línea de ayuda en la cabecera de cada paso. */
const nota = (x: PasoNivel): string | undefined => ({
  clase: undefined, resumen: undefined,
  vida: 'Lo que aguantas. Tu Constitución se suma a cada nivel.',
  origen: 'Lo que te viene de quien eres, sea cual sea tu clase.',
  subclase: 'El camino que marca lo que serás hasta el nivel 20.',
  conjuros: undefined,
  'rasgo-conjuros': 'Los da este rasgo, aparte de los de tu clase.',
  eleccion: x.opcional ? 'Regla opcional de Tasha: elígela si tu mesa la usa, o sigue sin tocarla.' : x.eleccion && notaEleccion(x.eleccion.eleccion),
  experto: 'Tu competencia cuenta doble en lo que elijas.',
  mejora: 'Más de lo que ya eres, o algo que no sabías hacer.',
  cambios: 'Es opcional: suelta algo que ya no usas y coge otra cosa en su lugar.',
}[x.tipo]);

export function SubirNivel({ p: abierto, onCerrar, onAviso }: { p: Personaje; onCerrar: () => void; onAviso: (t: string, error?: boolean) => void }) {
  const { estado, rol, subirNivel, bajarNivel, rehacerNivel, tirarYAnotar, ponerFichaCalculada } = useCofre();
  const p = estado.personajes.find((x) => x.id === abierto.id) ?? abierto;
  const cat = useCatalogo(p);
  const total = nivelTotal(p);
  const [modo, setModo] = useState<Modo>(total >= 20 && !motivoRehacer(estado, rol?.tipo === 'dm') ? 'rehacer' : 'subir');
  const [claseId, setClaseId] = useState<string | null>(null);
  const [d, setD] = useState<DecisionesNivel>({});
  const [pasoId, setPasoId] = useState('clase');
  const [vistos, setVistos] = useState<ReadonlySet<string>>(new Set(['clase']));
  const [modoPv, setModoPv] = useState<ModoPv>('fijo');
  /** Lo que salió en el dado: no se vuelve a tirar en la misma subida. */
  const [tirado, setTirado] = useState<number | null>(null);
  const [tirando, setTirando] = useState(false);
  const [cual, setCual] = useState<number | null>(null);
  const [marcados, setMarcados] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [tocado, setTocado] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  /** El personaje de antes de confirmar: mientras lo haya, se enseña el resultado. */
  const [fin, setFin] = useState<{ estado: Estado; p: Personaje; titulo: string; claseId: string; subio: boolean } | null>(null);
  /** El conjuro abierto y el nivel de conjuro que se mira en el paso «Conjuros»: los comparten el menú y «Tu magia». */
  const [mirando, setMirando] = useState<string | null>(null);
  const [nivelConjuro, setNivelConjuro] = useState<number | null>(null);
  const centro = useRef<HTMLDivElement>(null);

  // Con algo ya elegido, cerrar pregunta antes: Escape o un clic fuera no tiran el trabajo
  const cerrar = () => { if (tocado && !fin) setSaliendo(true); else onCerrar(); };
  useEscape(() => (saliendo ? setSaliendo(false) : cerrar()));

  // ── Qué nivel se está decidiendo: el siguiente, o uno de los de antes tal y como estaba entonces ──
  const guardados = useMemo(() => (cat ? rehacibles(p, cat) : []), [cat, p]);
  const rehecho = modo === 'rehacer' ? guardados.find((x) => x.i === cual) : undefined;
  const antes = useMemo(() => (cat && rehecho ? antesDeNivel(p, cat, rehecho.i) : p), [cat, p, rehecho]);
  const opciones = useMemo(() => (cat ? clasesParaSubir(cat, antes) : []), [cat, antes]);
  const propias = opciones.filter((x) => !x.nueva);
  const elegida = modo === 'rehacer' ? opciones.find((x) => x.clase.id === rehecho?.n.claseId) : opciones.find((x) => x.clase.id === claseId) ?? propias[0];
  const g = useMemo(() => (elegida && modo !== 'bajar' ? gananciaDeNivel(elegida.clase, elegida.nivel, antes, d.subclaseId, rehecho?.n.nivelMax) : null), [elegida, modo, antes, d.subclaseId, rehecho]);
  const pasos = useMemo(() => (cat && g ? pasosDeNivel(cat, g, d, antes) : []), [cat, g, d, antes]);
  // La característica de los conjuros de raza se pide aquí y no en la regla: los niveles de antes se rehacen sin ella
  const falta = useMemo(() => (cat && g ? [...faltaMulticlase(antes, g.clase, d), ...faltaEnNivel(cat, g, d, antes), ...(pasos.find((x) => x.tipo === 'origen')?.falta ?? [])] : []), [cat, g, d, antes, pasos]);
  const iPaso = Math.max(0, pasos.findIndex((x) => x.id === pasoId)), paso = pasos[iPaso] as PasoNivel | undefined;
  const enMagia = paso?.tipo === 'conjuros';
  const magia = useMemo(() => (cat && g && enMagia ? magiaDeNivel(cat, g, antes, d) : null), [cat, g, enMagia, antes, d]);
  // Clases escritas a mano que no están en el compendio: no se pueden subir desde aquí
  const sinCompendio = cat ? p.clases.filter((c) => !claseDelCompendio(cat.clases, c, cat.edicion)) : [];
  const sinPermiso = motivoRehacer(estado, rol?.tipo === 'dm');
  const bajada = useMemo(() => (cat && modo === 'bajar' ? bajadaDe(p, cat, claseId ?? undefined) : null), [cat, modo, p, claseId]);

  // ── La ficha que va quedando ──
  const previa = useMemo(() => {
    if (!cat) return p;
    if (modo === 'bajar') return bajada ? probar(() => bajarNivelMotor(estado, p.id, cat, bajada.clase.id, marcados), p) : p;
    if (!g) return p;
    return rehecho ? probar((ids) => rehacerNivelMotor(estado, p.id, cat, rehecho.i, d, ids), p) : vistaPrevia(estado, p, cat, g, d);
  }, [cat, modo, bajada, marcados, estado, p, g, rehecho, d]);
  const fotoA = useMemo(() => fotoDe(estado, p), [estado, p]), fotoB = useMemo(() => fotoDe(estado, previa), [estado, previa]);
  // En los puntos de golpe manda ese nivel suelto, también al rehacer uno de antes
  const pvs = useMemo(() => {
    if (!cat || !g) return null;
    const a = fotoDe(estado, antes), b = fotoDe(estado, vistaPrevia(estado, antes, cat, g, d));
    return { antes: a.pv, ahora: b.pv, porCon: (b.mod.con - a.mod.con) * b.nivel };
  }, [cat, g, estado, antes, d]);

  const limpiar = () => { setD({}); setModoPv('fijo'); setTirado(null); setMarcados([]); setError(null); setPasoId('clase'); setVistos(new Set(['clase'])); setTocado(false); setSaliendo(false); setMirando(null); setNivelConjuro(null); };
  const elegirNivel = (i: number) => {
    const n = guardados.find((x) => x.i === i)!.n;
    limpiar(); setCual(i); setD(n.d); setModoPv(n.d.pv != null ? 'mano' : 'fijo');
  };
  const cambiarModo = (m: Modo) => { setModo(m); setClaseId(null); setCual(null); limpiar(); };
  // «Cambiar lo elegido» se abre por el último nivel, que es el que se suele querer tocar
  const ultimo = guardados.at(-1)?.i;
  useEffect(() => { if (modo === 'rehacer' && cual == null && ultimo != null && !fin) elegirNivel(ultimo); }, [modo, cual, ultimo, fin]); // eslint-disable-line react-hooks/exhaustive-deps
  const cambiar = (x: DecisionesNivel) => { setError(null); setTocado(true); setD(x); };
  const ir = (id: string) => { setPasoId(id); setVistos((v) => new Set([...v, id])); setSaliendo(false); setMirando(null); setNivelConjuro(null); centro.current?.scrollTo({ top: 0 }); };

  const tirarPv = async () => {
    if (!g || tirando) return;
    setModoPv('tirar');
    if (tirado != null) { cambiar({ ...d, pv: tirado }); return; }
    const t = crearTirada({ quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p), modificador: 0, motivo: `Puntos de golpe · nivel ${nivelTotal(antes) + 1}`, seleccion: { [`d${g.pvDado}`]: 1 } });
    setTirando(true);
    const r = await tirarYAnotar(t).finally(() => setTirando(false));
    if (!r) { setModoPv('fijo'); return; }
    setTirado(totalTirada(t));
    setTocado(true);
    setD((x) => ({ ...x, pv: totalTirada(t) }));
  };
  const aceptar = () => {
    if (!cat) return;
    const era = { estado, p };
    const hecho = (m: string | null, titulo: string, id: string, subio = false) => { if (m) setError(m); else setFin({ ...era, titulo, claseId: id, subio }); };
    if (modo === 'bajar') {
      const m = bajarNivel(p.id, cat, bajada?.clase.id, marcados);
      if (m) setError(m); else { onAviso(`${p.nombre} baja a nivel ${total - 1}`); onCerrar(); }
    } else if (!elegida) return;
    else if (modo === 'rehacer') hecho(rehacerNivel(p.id, cat, rehecho!.i, d), `Nivel ${rehecho!.total} rehecho`, elegida.clase.id);
    else hecho(subirNivel(p.id, cat, elegida.clase.id, d), `${p.nombre} alcanza el nivel ${total + 1}`, elegida.clase.id, true);
  };
  const cerrado = modo !== 'subir' && !!sinPermiso;
  const listo = !cerrado && !tirando && (modo === 'bajar' ? !!bajada : modo === 'rehacer' ? !!rehecho && tocado && !falta.length : total < 20 && !!g && !falta.length);

  const clase = fin ? cat?.clases.find((c) => c.id === fin.claseId) : modo === 'bajar' ? bajada?.clase : elegida?.clase;
  const nodos = useMemo<NodoCinta[]>(() => {
    // Con la pantalla final no hay cinta, y al llegar al 20 tampoco queda clase que subir (`elegida`)
    if (!cat || !clase || fin) return [];
    if (modo === 'rehacer') {
      return Array.from({ length: 20 }, (_, i) => {
        const x = guardados.find((y) => y.total === i + 1), c = x && cat.clases.find((y) => y.id === x.n.claseId);
        return { n: i + 1, estado: x && x.i === cual ? 'destino' : i < total ? 'hecho' : 'luego', ...(x && c ? { hito: hitosDeClase(c, entradaDe(p, c)?.subclaseId)[x.n.nivel - 1], alPulsar: () => elegirNivel(x.i), titulo: `Nivel ${i + 1} · ${c.nombre} ${x.n.nivel}` } : i < total ? { titulo: i ? 'No se guardó lo elegido' : 'Lo decide el creador' } : {}) };
      });
    }
    const nivel = modo === 'bajar' ? bajada!.nivel : elegida!.nivel, sub = g?.subclase?.id ?? entradaDe(p, clase)?.subclaseId;
    return hitosDeClase(clase, sub).map((h) => ({ n: h.nivel, estado: h.nivel === nivel ? 'destino' : h.nivel < nivel ? 'hecho' : 'luego', hito: h, titulo: `${clase.nombre} ${h.nivel}` }));
  }, [cat, clase, modo, guardados, cual, total, p.clases, bajada, elegida, fin, g?.subclase?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const elegidos = (x: PasoNivel) => (cat && g ? elegidoEn(x, cat, g, d) : []);
  const cambia = rasgosNuevos(p, previa), seVan = cambia.fuera;
  // Con todo decidido, lo que de verdad entra en la ficha; mientras falte algo, lo que se lleva elegido
  const tenia = new Set((antes.habilidades ?? []).map((h) => h.nombre));
  // Lo elegido de su raza no es un rasgo nuevo: va dentro del que ya tenía
  const deRaza = pasos.filter((x) => x.origen?.some((o) => o.elige)).flatMap(elegidos).filter((x) => x.id.includes(':elige:'));
  const anade: Elegido[] = modo === 'rehacer' || !falta.length ? [...cambia.nuevos.map(deFicha), ...deRaza] : g ? [...rasgosDelNivel(g, d).filter((r) => !tenia.has(r.nombre) && !pasos.some((x) => x.tipo === 'eleccion' && elegidos(x).some((y) => y.nombre === r.nombre))).map((r, i) => ({ id: `r${i}`, nombre: r.nombre, icono: <IconoRasgo h={{ nombre: r.nombre, tipo: 'clase', iconoUrl: r.casero?.iconoUrl, icono: r.casero?.icono }} /> })), ...pasos.filter((x) => !['clase', 'subclase'].includes(x.tipo)).flatMap((x) => elegidos(x).filter((y) => !/^(fue|des|con|int|sab|car)$/.test(y.id)).map((y) => ({ ...y, id: `${x.id}/${y.id}` })))] : [];
  const nivelPj = nivelTotal(antes) + 1;

  const vacio = !cat ? 'Abriendo el compendio…' : cerrado ? sinPermiso
    : modo === 'subir' && total >= 20 ? `${p.nombre} ya es nivel 20.`
    : modo === 'subir' && !g ? 'Su clase no está en el compendio de esta edición: se sube a mano en la ficha.'
    : modo === 'bajar' && !bajada ? (total <= 1 ? 'Ya es nivel 1: para empezar de cero, crea el personaje otra vez.' : 'Su clase no está en el compendio de esta edición: se baja a mano en la ficha.')
    : modo === 'rehacer' && !guardados.length ? 'Este personaje subió antes de que se guardara lo elegido. Baja de nivel hasta donde quieras cambiar y vuelve a subir.' : null;

  const contenido = paso && cat && g && elegida && (() => {
    switch (paso.tipo) {
      case 'clase': return <PasoGanas cat={cat} g={g} elegida={elegida} opciones={opciones} antes={antes} d={d} onCambio={cambiar} onClase={(id) => { limpiar(); setClaseId(id); }} pasos={pasos} onPaso={ir} fija={modo === 'rehacer'} />;
      case 'vida': return <PasoVida g={g} d={d} modCon={fotoDe(estado, antes).mod.con} porCon={pvs!.porCon} pvAntes={pvs!.antes} pvAhora={pvs!.ahora} modo={modoPv} tirado={tirado} tirando={tirando} onFijo={() => { setModoPv('fijo'); cambiar({ ...d, pv: undefined }); }} onTirar={() => void tirarPv()} onMano={(pv) => { setModoPv('mano'); cambiar({ ...d, pv }); }} />;
      case 'origen': return <PasoOrigenNivel l={paso.origen!} antes={antes} d={d} onCambio={cambiar} />;
      case 'subclase': return <DecisionSubclase cat={cat} g={g} d={d} onCambio={cambiar} />;
      case 'conjuros': return magia && <PasoMagia cat={cat} g={g} antes={antes} m={magia} d={d} onCambio={cambiar} nivel={nivelConjuro} onNivel={setNivelConjuro} mirando={mirando} onMirar={setMirando} />;
      case 'rasgo-conjuros': { const x = paso.conjurosRasgo!; return <ConjurosDeEntrada x={x} cat={cat} nivelPj={nivelPj} enLinea marca={(s) => marcaDeRasgo(cat, x, s, antes, d)} valor={{ conjuros: d.conjurosRasgo?.[x.id] }} onCambio={(v) => cambiar({ ...d, conjurosRasgo: { ...d.conjurosRasgo, [x.id]: v.conjuros ?? {} } })} />; }
      case 'eleccion': return <DecisionEleccion cat={cat} g={g} x={paso.eleccion!} d={d} onCambio={cambiar} antes={antes} nivelPj={nivelPj} amplia />;
      case 'experto': return <DecisionExperto g={g} antes={antes} d={d} onCambio={cambiar} />;
      case 'mejora': return <DecisionMejora cat={cat} d={d} onCambio={cambiar} nivelPj={nivelPj} antes={antes} />;
      case 'cambios': return <PasoCambios cat={cat} g={g} d={d} antes={antes} onCambio={cambiar} />;
      case 'resumen': return <PasoResumen g={g} d={d} pasos={pasos} elegidos={elegidos} pv={pvs!.ahora - pvs!.antes} onPaso={ir} />;
    }
  })();

  // Lo que se escribe en su clase homebrew se guarda ya: la subida sigue con ello, y si no se sube queda para la próxima vez
  const guardarHomebrew = (c: ClaseCasera | SubclaseCasera, nueva: boolean) => {
    if (!cat) return 'Espera a que se abra el compendio';
    const m = ponerFichaCalculada(p.id, guardarCasera(cat, p, c, () => nuevoId('h')));
    if (!m && nueva && 'dadoGolpe' in c && modo === 'subir') { limpiar(); setClaseId(c.id); }
    return m;
  };

  return (
    <ConHomebrew suyas={p} cat={cat} onGuardar={guardarHomebrew}>
      <div className="velo" onClick={cerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="sn-t" className={`panel cw sn ${fin ? 'fin' : ''}`} style={{ '--sn-clase': temaDe(clase).color } as CSSProperties}>
        <Esquinas />
        {fin ? <Final antes={fin} estado={estado} p={p} clase={clase} titulo={fin.titulo} onCerrar={onCerrar} onOtro={fin.subio && total < 20 ? () => { setFin(null); setClaseId(fin.claseId); limpiar(); } : undefined} /> : (
          <>
            <header className="sn-cab">
              <h2 id="sn-t">{modo === 'subir' ? 'Subir de nivel' : modo === 'bajar' ? 'Bajar de nivel' : 'Cambiar lo elegido'}</h2>
              {!sinPermiso && <div className="sn-modos" role="tablist" aria-label="Qué hacer con el nivel">
                {MODOS.map(([id, texto]) => <button key={id} type="button" role="tab" aria-selected={modo === id} className={modo === id ? 'on' : ''} onClick={() => cambiarModo(id)}>{texto}</button>)}
              </div>}
              {modo === 'rehacer' && guardados.length > 1 && !vacio && <p className="sn-cab-nota">Pulsa un nivel de la cinta para cambiar lo que se eligió en él.</p>}
              <button type="button" className="ibtn" aria-label="Cerrar" onClick={cerrar}><Icono d={UI.cruz} /></button>
            </header>
            {!vacio && nodos.length > 0 && <Cinta nodos={nodos} rotulo={modo === 'rehacer' ? 'Niveles del personaje' : `Niveles de ${clase?.nombre}`} />}
            {!cat ? <EsperaCompendio /> : vacio ? <p className="cr-cargando">{vacio}</p> : (
              <div className={`sn-tres ${modo === 'bajar' ? 'bajar' : ''}`}>
                {modo !== 'bajar' && (
                  <nav className="sn-pasos" aria-label="Pasos de este nivel">
                    <ol>
                      {pasos.map((x) => {
                        const van = elegidos(x), hecho = !x.falta.length && vistos.has(x.id) && x.tipo !== 'resumen';
                        return (
                          <li key={x.id} className={`${x.id === paso?.id ? 'actual' : ''} ${x.falta.length ? 'pend' : hecho ? 'hecho' : ''}`}>
                            <button type="button" aria-current={x.id === paso?.id ? 'step' : undefined} onClick={() => ir(x.id)}>
                              <span className="sn-paso-ic"><IconoPaso paso={x} g={g!} />{hecho && <i aria-label="Hecho"><Icono d={UI.check} size={10} /></i>}</span>
                              <span><b>{x.titulo}</b><small>{x.tipo === 'vida' ? `+${pvs!.ahora - pvs!.antes} PV` : van.length && !(x.tipo === 'origen' && x.falta.length) ? van.map((y) => y.nombre).join(', ') : x.falta.length ? 'Por elegir' : x.opcional ? 'Opcional' : x.tipo === 'clase' ? `${g!.clase.nombre} ${g!.nivel}` : ''}</small></span>
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  </nav>
                )}
                <div className={`sn-centro ${enMagia ? 'magia' : ''}`} ref={centro}>
                  {!!sinCompendio.length && <p className="cr-aviso">{sinCompendio.map((c) => c.clase).join(', ')} no está en el compendio de esta edición: esa clase se sube a mano en la ficha.</p>}
                  {modo === 'bajar' && bajada ? (
                    <div className="sn-paso">
                      <header><h3>{bajada.clase.nombre} {bajada.nivel} a {bajada.nivel - 1}</h3><p>Se va lo que dio ese nivel. Si lo vuelves a subir, eliges de nuevo.</p></header>
                      {!bajada.registro && p.clases.length > 1 && (
                        <div className="sn-clases-rejilla">
                          {propias.map((x) => <button key={x.clase.id} type="button" aria-pressed={x.clase.id === bajada.clase.id} className={x.clase.id === bajada.clase.id ? 'on' : ''} onClick={() => { limpiar(); setClaseId(x.clase.id); }}><Emblema x={x.clase} tam={46} /><b>{x.clase.nombre} {x.nivel - 1}</b></button>)}
                        </div>
                      )}
                      {bajada.dudosos.length > 0 ? (
                        <section className="se-parte">
                          <h4>Lo que eligió en ese nivel<small>Daba {bajada.cuantos === 1 ? 'una cosa' : `${bajada.cuantos} cosas`} a elegir y la ficha no sabe cuál fue: marca lo que se va con él.</small></h4>
                          <Selector simple max={bajada.cuantos} cosa={['rasgo', 'rasgos']} elegidos={marcados} onCambio={(x) => { setMarcados(x); setTocado(true); }} piezas={bajada.dudosos.map((h) => ({ id: h.id, nombre: h.nombre, icono: <IconoRasgo h={h} /> }))} />
                        </section>
                      ) : null}
                      <div className="sn-seva">{seVan.length ? <Grupo titulo="Se va de la ficha" l={seVan} fuera /> : !bajada.dudosos.length && <p className="cr-nota">Ningún rasgo: solo bajan los números de la derecha.</p>}</div>
                      {cambia.nuevos.length > 0 && <div className="sn-seva"><Grupo titulo="Vuelve a la ficha" l={cambia.nuevos} /></div>}
                    </div>
                  ) : paso && (
                    <div className={`sn-paso t-${paso.tipo}`} key={paso.id}>
                      {paso.tipo !== 'clase' && <header><h3>{paso.tipo === 'resumen' ? (falta.length ? 'Falta algo por decidir' : modo === 'rehacer' && !tocado ? 'Sin cambios' : 'Todo listo') : paso.titulo}</h3><p>{paso.tipo === 'resumen' ? 'Pulsa una carta para cambiarla.' : paso.tipo === 'conjuros' && magia ? lemaMagia(magia, g!) : nota(paso)}</p></header>}
                      <EdicionDelTexto.Provider value={cat?.edicion}>{contenido}</EdicionDelTexto.Provider>
                    </div>
                  )}
                </div>
                {modo === 'bajar'
                  ? <Vista p={p} a={fotoA} b={fotoB} anade={[]} />
                  : magia && cat && g ? <TuMagia cat={cat} g={g} antes={antes} m={magia} d={d} onCambio={cambiar} estado={estado} previa={previa} a={fotoA} b={fotoB} onNivel={setNivelConjuro} onMirar={setMirando} />
                  : <Vista p={p} a={fotoA} b={fotoB} anade={anade} quita={seVan.map(deFicha)} />}
              </div>
            )}
            <footer className="cw-pie">
              {saliendo ? (
                <>
                  <span className="cw-pie-cuenta" role="alert">Si sales ahora se pierde lo que has elegido.</span><span style={{ flex: 1 }} />
                  <button type="button" className="btn sec" onClick={onCerrar}>Salir sin guardar</button>
                  <button type="button" className="btn pri" autoFocus onClick={() => setSaliendo(false)}>Seguir eligiendo</button>
                </>
              ) : (
                <>
                  {modo !== 'bajar' && !vacio && <button type="button" className="btn sec" disabled={iPaso === 0} onClick={() => ir(pasos[iPaso - 1].id)}>Atrás</button>}
                  <span style={{ flex: 1 }} />
                  {error ? <span className="ed-error" role="alert">{error}</span> : !vacio && modo !== 'bajar' && paso && (paso.tipo === 'resumen' ? falta[0] : paso.falta[0]) && <span className="cw-pie-cuenta">{paso.tipo === 'resumen' ? falta[0] : paso.falta[0]}</span>}
                  {!error && modo === 'bajar' && bajada && marcados.length < Math.min(bajada.cuantos, bajada.dudosos.length) && <span className="cw-pie-cuenta">Has marcado {marcados.length} de {bajada.cuantos}: lo demás se queda en la ficha</span>}
                  {!vacio && modo !== 'bajar' && paso && paso.tipo !== 'resumen' && listo && iPaso < pasos.length - 2 && <button type="button" className="btn sec" onClick={() => ir('resumen')}>Ir al resumen</button>}
                  {vacio ? <button type="button" className="btn pri" onClick={onCerrar}>Cerrar</button>
                    : modo !== 'bajar' && paso && paso.tipo !== 'resumen' ? <button type="button" className="btn pri" disabled={tirando} onClick={() => ir(pasos[iPaso + 1].id)}>Siguiente: {pasos[iPaso + 1]?.titulo}</button>
                    : <button type="button" className="btn pri sn-subir" disabled={!listo} onClick={aceptar}>{modo === 'subir' ? `Subir a nivel ${Math.min(20, total + 1)}` : modo === 'bajar' ? `Bajar a nivel ${Math.max(1, total - 1)}` : 'Guardar el cambio'}</button>}
                </>
              )}
            </footer>
          </>
        )}
      </section>
    </ConHomebrew>
  );
}
