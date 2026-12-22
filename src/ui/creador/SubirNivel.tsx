// Subir y bajar de nivel con el compendio, y cambiar lo que se eligió en un nivel anterior. A la izquierda, lo que da (o
// quita) ese nivel; a la derecha, lo que hay que elegir. Usa el mismo motor que el creador (progresion.ts, rehacerNivel.ts).

import { useMemo, useState } from 'react';
import { faltaEnNivel, faltaMulticlase, gananciaDeNivel, clasesParaSubir, type DecisionesNivel, type Ganancia } from '../../domain/progresion';
import { antesDeNivel, bajadaDe, bajarNivel as bajarNivelMotor, numerosDeNivel, rehacerNivel as rehacerNivelMotor, rehacibles } from '../../domain/rehacerNivel';
import { motivoRehacer } from '../../domain/reglasMesa';
import { claseDelCompendio } from '../../domain/subclases';
import { competenciasMulticlase, habilidadesMulti, requisitoDe } from '../../domain/multiclase';
import { NOMBRE_HAB } from '../../domain/catalogo';
import { crearTirada, estiloDe, total as totalTirada } from '../../domain/dados';
import type { EntradaClase } from '../../domain/compendio';
import { hoja } from '../../domain/hoja';
import { conSigno, nivelTotal, primerNombre } from '../../domain/reglas';
import type { Habilidad, HabilidadPj, Personaje } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { Emblema } from '../CompendioClases';
import { useEscape } from '../Dialogos';
import { Numero } from '../camposEditor';
import { IconoRasgo } from '../glifos';
import { UI } from '../iconos';
import { Esquinas, Icono } from '../piezas';
import { EdicionDelTexto } from '../TablasRasgo';
import { Bloque, DecisionesDeNivel, ElegirConjuros, ElegirHabilidades, Rasgo, useCatalogo } from './piezasCreador';
import { crearPersonajeGuiado as crearGuiado } from '../../domain/creador';
import { subirNivel as subirNivelMotor } from '../../domain/progresion';
import { registrarMotorCreador } from '../../store/motorCreador';

// El store usa el motor del creador desde aquí, para que no vaya en el paquete principal (store/motorCreador.ts)
registrarMotorCreador({ crearPersonajeGuiado: crearGuiado, subirNivel: subirNivelMotor, bajarNivel: bajarNivelMotor, rehacerNivel: rehacerNivelMotor });

type ModoPv = 'fijo' | 'tirar' | 'mano';
type Modo = 'subir' | 'bajar' | 'rehacer';
const MODOS: [Modo, string][] = [['subir', 'Subir'], ['rehacer', 'Cambiar lo elegido'], ['bajar', 'Bajar']];
const HABILIDADES = Object.keys(NOMBRE_HAB) as Habilidad[];

export function SubirNivel({ p: abierto, onCerrar, onAviso }: { p: Personaje; onCerrar: () => void; onAviso: (t: string, error?: boolean) => void }) {
  const { estado, rol, subirNivel, bajarNivel, rehacerNivel, tirarYAnotar } = useCofre();
  const p = estado.personajes.find((x) => x.id === abierto.id) ?? abierto;
  const cat = useCatalogo(p);
  useEscape(onCerrar);
  const total = nivelTotal(p);
  const [modo, setModo] = useState<Modo>(total >= 20 ? 'rehacer' : 'subir');
  const [claseId, setClaseId] = useState<string | null>(null);
  const [multi, setMulti] = useState(false);
  const [d, setD] = useState<DecisionesNivel>({});
  const [modoPv, setModoPv] = useState<ModoPv>('fijo');
  /** Lo que salió en el dado: no se vuelve a tirar en la misma subida. */
  const [tirado, setTirado] = useState<number | null>(null);
  const [tirando, setTirando] = useState(false);
  const [cual, setCual] = useState<number | null>(null);
  const [marcados, setMarcados] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  // ── Qué nivel se está decidiendo: el siguiente, o uno de los de antes tal y como estaba entonces ──
  const guardados = useMemo(() => (cat ? rehacibles(p, cat) : []), [cat, p]);
  const rehecho = modo === 'rehacer' ? guardados.find((x) => x.i === cual) : undefined;
  const antes = useMemo(() => (cat && rehecho ? antesDeNivel(p, cat, rehecho.i) : p), [cat, p, rehecho]);
  const opciones = useMemo(() => (cat ? clasesParaSubir(cat, antes) : []), [cat, antes]);
  const propias = opciones.filter((x) => !x.nueva);
  const elegida = modo === 'rehacer' ? opciones.find((x) => x.clase.id === rehecho?.n.claseId) : opciones.find((x) => x.clase.id === claseId) ?? propias[0];
  const g = elegida && gananciaDeNivel(elegida.clase, elegida.nivel, antes, d.subclaseId, rehecho?.n.nivelMax);
  const falta = cat && g ? [...faltaMulticlase(antes, elegida.clase, d), ...faltaEnNivel(cat, g, d, antes)] : [];
  // El modificador de CON de la hoja, con la raza, los objetos y las dotes
  const modCon = hoja(estado, antes).mod.con;
  const conMod = (n: number) => Math.max(1, n + modCon);
  const nuevoTotal = nivelTotal(antes) + 1;
  // Clases escritas a mano que no están en el compendio: no se pueden subir desde aquí
  const sinCompendio = cat ? p.clases.filter((c) => !claseDelCompendio(cat.clases, c.clase, cat.edicion)) : [];
  const sinPermiso = motivoRehacer(estado, rol?.tipo === 'dm');
  const bajada = useMemo(() => (cat && modo === 'bajar' ? bajadaDe(p, cat, claseId ?? undefined) : null), [cat, modo, p, claseId]);

  const limpiar = () => { setD({}); setModoPv('fijo'); setTirado(null); setMarcados([]); setError(null); };
  const cambiarModo = (m: Modo) => { setModo(m); setClaseId(null); setMulti(false); setCual(null); limpiar(); };
  const elegir = (id: string) => { setClaseId(id); limpiar(); };
  const elegirNivel = (i: number) => {
    const n = guardados.find((x) => x.i === i)!.n;
    limpiar(); setCual(i); setD(n.d); setModoPv(n.d.pv != null ? 'mano' : 'fijo');
  };
  const tirarPv = async () => {
    if (!g || tirando) return;
    setModoPv('tirar');
    if (tirado != null) { setD((x) => ({ ...x, pv: tirado })); return; }
    const t = crearTirada({ quien: p.id, nombre: primerNombre(p.nombre), estilo: estiloDe(p), modificador: 0, motivo: `Puntos de golpe · nivel ${nuevoTotal}`, seleccion: { [`d${g.pvDado}`]: 1 } });
    setTirando(true);
    const r = await tirarYAnotar(t).finally(() => setTirando(false));
    if (!r) { setModoPv('fijo'); return; }
    setTirado(totalTirada(t));
    setD((x) => ({ ...x, pv: totalTirada(t) }));
  };
  const hacer = (m: string | null, texto: string) => { if (m) { setError(m); return; } onAviso(texto); onCerrar(); };
  const aceptar = () => {
    if (!cat) return;
    if (modo === 'bajar') hacer(bajarNivel(p.id, cat, bajada?.clase.id, marcados), `${p.nombre} baja a nivel ${total - 1}`);
    else if (!elegida) return;
    else if (modo === 'rehacer') hacer(rehacerNivel(p.id, cat, rehecho!.i, d), `${p.nombre}: cambiado lo elegido en el nivel ${rehecho!.total}`);
    else hacer(subirNivel(p.id, cat, elegida.clase.id, d), `${p.nombre} sube a nivel ${total + 1} (${elegida.clase.nombre} ${elegida.nivel})`);
  };
  const cerrado = modo !== 'subir' && !!sinPermiso;
  const listo = !cerrado && !tirando && (modo === 'bajar' ? !!bajada : modo === 'rehacer' ? !!rehecho && !falta.length : total < 20 && !!g && !falta.length);

  const pvs = g && elegida && (
    <Bloque titulo="Puntos de golpe" ok={!tirando && (d.pv == null || (d.pv >= 1 && d.pv <= g.pvDado))}>
      <div className="cr-metodos">
        <button type="button" aria-pressed={modoPv === 'fijo'} className={`cr-metodo ${modoPv === 'fijo' ? 'on' : ''}`} onClick={() => { setModoPv('fijo'); setD({ ...d, pv: undefined }); }}>
          <b>Valor fijo</b><small>{g.pvFijo} {conSigno(modCon)} CON = {conMod(g.pvFijo)} PV</small>
        </button>
        <button type="button" aria-pressed={modoPv === 'tirar'} disabled={tirando} className={`cr-metodo ${modoPv === 'tirar' ? 'on' : ''}`} onClick={() => void tirarPv()}>
          <b>Tirar d{g.pvDado}</b><small>{tirando ? 'Rodando…' : tirado != null ? `Ha salido ${tirado}: ${conMod(tirado)} PV` : 'Lo ve toda la mesa'}</small>
        </button>
        <button type="button" aria-pressed={modoPv === 'mano'} className={`cr-metodo ${modoPv === 'mano' ? 'on' : ''}`} onClick={() => setModoPv('mano')}>
          <b>A mano</b><small>Lo que salió en tus dados</small>
        </button>
      </div>
      {modoPv === 'mano' && <label className="cr-oro">Resultado del d{g.pvDado} <Numero valor={d.pv} min={1} max={g.pvDado} onCambio={(pv) => setD({ ...d, pv })} /></label>}
    </Bloque>
  );
  const multiNueva = elegida?.nueva && nivelTotal(antes) > 0 ? competenciasMulticlase(elegida.clase, elegida.clase.version) : null;

  return (
    <>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="sn-t" className="panel editor creador subir-nivel">
        <Esquinas />
        <header className="ed-cab">
          <h2 id="sn-t">{modo === 'subir' ? 'Subir de nivel' : modo === 'bajar' ? 'Bajar de nivel' : 'Cambiar lo elegido'}</h2>
          <span className="ed-paso">{p.nombre} · nivel {total}{modo === 'subir' && total < 20 ? ` → ${total + 1}` : modo === 'bajar' && total > 1 ? ` → ${total - 1}` : ''}</span>
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </header>
        <div className="sn-modos" role="tablist" aria-label="Qué hacer con el nivel">
          {MODOS.map(([id, texto]) => <button key={id} type="button" role="tab" aria-selected={modo === id} className={modo === id ? 'on' : ''} onClick={() => cambiarModo(id)}>{texto}</button>)}
        </div>
        {!cat ? <p className="cr-cargando">Abriendo el compendio…</p>
          : cerrado ? <p className="cr-cargando">{sinPermiso}</p>
          : modo === 'subir' && total >= 20 ? <p className="cr-cargando">{p.nombre} ya es nivel 20.</p>
          : modo === 'bajar' && !bajada ? <p className="cr-cargando">{total <= 1 ? 'Ya es nivel 1: para empezar de cero, crea el personaje otra vez.' : 'Su clase no está en el compendio de esta edición: se baja a mano en la ficha.'}</p>
          : modo === 'rehacer' && !guardados.length ? <p className="cr-cargando">Este personaje subió antes de que se guardara lo elegido. Baja de nivel hasta donde quieras cambiar y vuelve a subir.</p> : (
          <EdicionDelTexto.Provider value={cat.edicion}><div className="sn-dos">
            <aside className="sn-gana" aria-label={modo === 'bajar' ? 'Lo que pierde' : 'Lo que gana'}>
              {modo === 'bajar' && bajada ? <LoQueCambia clase={bajada.clase} nivel={bajada.nivel} total={total} pv={-bajada.pv} rasgos={[...bajada.quita, ...(p.habilidades ?? []).filter((h) => marcados.includes(h.id))]} baja />
                : g && elegida ? <LoQueCambia clase={elegida.clase} nivel={elegida.nivel} total={nuevoTotal} pv={conMod(d.pv ?? g.pvFijo)} rasgos={rasgosDe(g)} />
                : <p className="cr-nota">Elige qué nivel quieres cambiar.</p>}
            </aside>
            <div className="cr-paso sn-cuerpo">
              {!!sinCompendio.length && <p className="cr-aviso">{sinCompendio.map((c) => c.clase).join(', ')} no está en el compendio de esta edición: esa clase se sube a mano en la ficha.</p>}
              {modo === 'rehacer' && (
                <Bloque titulo="Nivel" nota="Lo que elegiste en los niveles de después se conserva.">
                  <div className="sn-niveles">
                    {guardados.map((x) => {
                      const c = cat.clases.find((y) => y.id === x.n.claseId)!;
                      return (
                        <button key={x.i} type="button" aria-pressed={cual === x.i} className={cual === x.i ? 'on' : ''} title={`${c.nombre} ${x.n.nivel}`} onClick={() => elegirNivel(x.i)}>
                          <Emblema x={c} tam={22} /><b>{x.total}</b>
                        </button>
                      );
                    })}
                  </div>
                </Bloque>
              )}
              {modo === 'subir' && (
                <Bloque titulo="Clase">
                  <div className="cr-clases">
                    {(multi ? opciones : propias).map((x) => (
                      <button key={x.clase.id} type="button" aria-pressed={x === elegida} className={`cr-clase ${x === elegida ? 'on' : ''}`} onClick={() => elegir(x.clase.id)}>
                        <Emblema x={x.clase} tam={40} />
                        <b>{x.clase.nombre} {x.nivel}</b>
                        <small>{x.nueva ? 'Multiclase' : `d${x.clase.dadoGolpe}`}</small>
                      </button>
                    ))}
                  </div>
                  <label className="check"><input type="checkbox" checked={multi} onChange={(e) => setMulti(e.target.checked)} />Multiclase: subir en otra clase</label>
                </Bloque>
              )}
              {modo === 'bajar' && bajada && (
                <>
                  {!bajada.registro && p.clases.length > 1 && (
                    <Bloque titulo="Clase">
                      <div className="cr-clases">
                        {propias.map((x) => (
                          <button key={x.clase.id} type="button" aria-pressed={x.clase.id === bajada.clase.id} className={`cr-clase ${x.clase.id === bajada.clase.id ? 'on' : ''}`} onClick={() => elegir(x.clase.id)}>
                            <Emblema x={x.clase} tam={40} /><b>{x.clase.nombre} {x.nivel - 1}</b>
                          </button>
                        ))}
                      </div>
                    </Bloque>
                  )}
                  {bajada.dudosos.length > 0 ? (
                    <Bloque titulo="Lo que eligió en ese nivel" nota={`Este nivel daba ${bajada.cuantos === 1 ? 'una cosa' : `${bajada.cuantos} cosas`} a elegir y la ficha no sabe cuál fue. Marca lo que se va con él.`}>
                      <span className={`cr-cuenta ${marcados.length === bajada.cuantos ? 'ok' : ''}`}>{marcados.length} / {bajada.cuantos}</span>
                      <div className="sn-marcar">
                        {bajada.dudosos.map((h) => {
                          const on = marcados.includes(h.id);
                          return (
                            <button key={h.id} type="button" role="checkbox" aria-checked={on} className={on ? 'on' : ''} onClick={() => setMarcados(on ? marcados.filter((x) => x !== h.id) : [...marcados, h.id])}>
                              <IconoRasgo h={h} tam={26} /><span>{h.nombre}</span>
                            </button>
                          );
                        })}
                      </div>
                    </Bloque>
                  ) : <p className="cr-nota sn-nada">No hay nada que elegir: a la izquierda está lo que se va.</p>}
                </>
              )}
              {modo !== 'bajar' && g && elegida && (
                <>
                  {multiNueva && <RequisitoMulti clase={elegida.clase} p={p} />}
                  {!!multiNueva?.elige && (
                    <Bloque titulo="Habilidad de multiclase" ok={!faltaMulticlase(antes, elegida.clase, d).length}>
                      <ElegirHabilidades cuantas={multiNueva.elige} de={habilidadesMulti(elegida.clase, HABILIDADES).filter((h) => !antes.competencias?.habilidades?.includes(h))} valor={d.habilidades} onCambio={(habilidades) => setD({ ...d, habilidades })} />
                    </Bloque>
                  )}
                  {pvs}
                  <DecisionesDeNivel cat={cat} g={g} d={d} antes={antes} onCambio={(x) => { setError(null); setD(x); }} />
                  {g.conjuros && (
                    <ElegirConjuros
                      cat={cat} clase={elegida.clase.nombre} gc={g.conjuros} valor={d.conjuros}
                      yaTiene={(antes.habilidades ?? []).map((h) => h.compendioId).filter((x): x is string => !!x)}
                      onCambio={(conjuros) => setD({ ...d, conjuros })}
                    />
                  )}
                </>
              )}
            </div>
          </div></EdicionDelTexto.Provider>
        )}
        <footer className="ed-pie">
          {(error || (modo !== 'bajar' && !cerrado && falta[0])) && <span className="ed-error" role="alert">{error ?? falta[0]}</span>}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={!listo} onClick={aceptar}>
            {modo === 'subir' ? `Subir a nivel ${Math.min(20, total + 1)}` : modo === 'bajar' ? `Bajar a nivel ${Math.max(1, total - 1)}` : 'Guardar el cambio'}
          </button>
        </footer>
      </section>
    </>
  );
}

type RasgoVisto = Pick<HabilidadPj, 'nombre' | 'descripcion'> & Partial<HabilidadPj>;
const rasgosDe = (g: Ganancia): RasgoVisto[] => [...g.rasgos, ...g.rasgosSubclase].map((r) => ({ nombre: r.nombre, descripcion: r.descripcion }));

/** La columna de lo que da (o quita) el nivel: PV, los números que cambian y los rasgos, cada uno con su texto al abrirlo. */
function LoQueCambia({ clase, nivel, total, pv, rasgos, baja }: { clase: EntradaClase; nivel: number; total: number; pv: number; rasgos: RasgoVisto[]; baja?: boolean }) {
  const numeros = numerosDeNivel(clase, nivel, total);
  return (
    <>
      <div className="sn-clase"><Emblema x={clase} tam={54} /><div><b>{clase.nombre} {baja ? `${nivel} → ${nivel - 1}` : nivel}</b><small>{baja ? 'Lo que pierde' : 'Lo que gana'}</small></div></div>
      <p className={`sn-pv ${baja ? 'baja' : ''}`}><b>{conSigno(pv)}</b> PV máximos</p>
      {numeros.length > 0 && (
        <ul className="sn-numeros">
          {numeros.map((x) => <li key={x.que}><span>{x.que}</span><b>{baja ? x.ahora : x.antes}<i>→</i>{baja ? x.antes : x.ahora}</b></li>)}
        </ul>
      )}
      {rasgos.length > 0 ? rasgos.map((r, i) => (
        <details key={r.id ?? `${r.nombre}${i}`} className="sn-rasgo">
          <summary><IconoRasgo h={r as HabilidadPj} tam={30} /><b>{r.nombre}</b></summary>
          <Rasgo texto={r.descripcion ?? ''} />
        </details>
      )) : <p className="cr-nota">{baja ? 'Ningún rasgo.' : 'Ningún rasgo nuevo en este nivel.'}</p>}
    </>
  );
}

/** [5e] Entrar en otra clase pide 13 en sus características; la app lo avisa, y decide la mesa. */
function RequisitoMulti({ clase, p }: { clase: EntradaClase; p: Personaje }) {
  const { estado } = useCofre();
  const h = hoja(estado, p);
  const r = requisitoDe(clase, { fue: h.car.fue.total, des: h.car.des.total, con: h.car.con.total, int: h.car.int.total, sab: h.car.sab.total, car: h.car.car.total });
  return r.cumple ? <p className="cr-nota">Multiclase en {clase.nombre}: pide {r.texto}, y lo cumple.</p> : <p className="cr-aviso">El manual pide {r.texto} para entrar en {clase.nombre}, y no llega.</p>;
}
