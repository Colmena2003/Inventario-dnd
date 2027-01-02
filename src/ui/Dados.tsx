// Tiradas de dados: el botón de la esquina con su bandeja (quién tira, qué dados, estilo e historial) y la
// mesa transparente por encima de toda la pantalla donde caen los dados en 3D (src/dados/mesa.ts).

import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import {
  ACABADOS, CARAS, critico, criticoDe, dadosEnMesa, descartados, ESTILO_DM, esEstandar, estiloDe, esEstilo, formula, formulaDe, MAX_MODIFICADOR, NOMBRE_ACABADO, parteDeCadaDado, QUIEN_DM,
  tintaPara, tirar, TIPOS_DADO, total, cambiarSeleccion, type Acabado, type EstiloDados, type Seleccion, type TipoDado, type Tirada,
} from '../domain/dados';
import { personajeDelJugador, primerNombre } from '../domain/reglas';
import { useCofre, useTiradas } from '../store/cofre';
import { propias, tiradaParada } from '../dados/espera';
import type { Mesa, Reposo } from '../dados/mesa';
import { UI } from './iconos';
import { DADOS } from './iconosJuego';
import { useLienzo } from './lienzo';
import { useCerrarFuera } from './Menu';
import { Esquinas, Icono, iniciales } from './piezas';
import { AnimacionCritico, type Celebracion } from './Critico';
import { COLOR_DADO_DANO, estiloTipoDano } from './iconosFicha';
import { animacionesActivas, cambiarRitmoDados, RITMOS_DADOS, ritmoDados, useRitmoDados } from './preferencias';
import { Imagen } from './Imagen';

const CLAVE_DM = 'cofre:dados-dm';
const CLAVE_AJENAS = 'cofre:dados-ajenas';

function leer<T>(clave: string, valido: (x: unknown) => boolean, defecto: T): T {
  try { const x = JSON.parse(localStorage.getItem(clave) ?? 'null'); return valido(x) ? x as T : defecto; } catch { return defecto; }
}
function guardar(clave: string, valor: unknown) {
  try { localStorage.setItem(clave, JSON.stringify(valor)); } catch { /* se pierde al recargar */ }
}

const COLORES = ['#8e2420', '#c8403a', '#e0883a', '#c8a24a', '#e8dcc0', '#9cc95e', '#2f6b3a', '#4fc1b5', '#5aa0d8', '#27406e', '#b874ff', '#4a2a5e', '#d88ac4', '#6b6f78', '#1c1a1a'];
const TINTAS: { nombre: string; color: string | null }[] = [
  { nombre: 'Auto', color: null }, { nombre: 'Oro', color: '#e2c27a' }, { nombre: 'Plata', color: '#d9dde3' },
  { nombre: 'Blanco', color: '#fbf6ea' }, { nombre: 'Negro', color: '#15110d' }, { nombre: 'Rojo', color: '#d8322c' },
];

/** Un dado casero (d15) no tiene icono propio: usa el del d20. */
export function IconoDado({ tipo, size }: { tipo: TipoDado; size?: number }) {
  if (!esEstandar(tipo)) return <Icono d={DADOS.d20} size={size} />;
  if (tipo !== 'd100') return <Icono d={DADOS[tipo]} size={size} />;
  return (
    <span className="icono-d100" aria-hidden="true">
      <Icono d={DADOS.d10} size={size} /><Icono d={DADOS.d10} size={size} />
    </span>
  );
}

// ── Bandeja ────────────────────────────────────────────────────────

export function BandejaDados() {
  const { estado, actor, rol, tirarYAnotar, cambiarEstiloDados } = useCofre();
  const { tiradas } = useTiradas();
  // Cada jugador tira por su personaje; el DM, por cualquiera
  const tiradores = rol?.tipo === 'jugador' ? estado.personajes.filter((p) => p.id === rol.personajeId) : estado.personajes;
  const dmTira = rol?.tipo !== 'jugador';
  const [abierta, setAbierta] = useState(false);
  const [seleccion, setSeleccion] = useState<Seleccion>({});
  const [modificador, setModificador] = useState(0);
  const [privada, setPrivada] = useState(false);
  const [editando, setEditando] = useState(false);
  const [estiloDm, setEstiloDm] = useState<EstiloDados>(() => leer(CLAVE_DM, esEstilo, ESTILO_DM));
  const [ajenas, setAjenas] = useState(() => leer(CLAVE_AJENAS, (x) => typeof x === 'boolean', true));
  const ritmo = useRitmoDados();
  const [elegido, setElegido] = useState<string | null>(null);
  const ancla = useRef<HTMLDivElement>(null);
  const cerrar = useCallback(() => { setAbierta(false); setEditando(false); }, []);
  useCerrarFuera(ancla, abierta, cerrar);
  // Al abrir la bandeja se va descargando la mesa 3D, que pesa: así la primera tirada no espera
  useEffect(() => { if (abierta) void import('../dados/mesa'); }, [abierta]);

  // Por defecto tira el personaje del jugador (o el DM); se puede cambiar para tirar por otro
  const porDefecto = personajeDelJugador(estado, actor)?.id ?? (actor === 'DM' || !estado.personajes.length ? QUIEN_DM : estado.personajes[0].id);
  const quien = elegido && ((elegido === QUIEN_DM && dmTira) || tiradores.some((p) => p.id === elegido)) ? elegido : porDefecto;
  const pj = estado.personajes.find((p) => p.id === quien);
  const estilo = pj ? estiloDe(pj) : estiloDm;
  const nombre = pj ? primerNombre(pj.nombre) : 'DM';
  const hay = dadosEnMesa(seleccion) > 0;

  const sumar = (tipo: TipoDado, delta: number) => setSeleccion((s) => cambiarSeleccion(s, tipo, delta));
  const restar = (e: MouseEvent, tipo: TipoDado) => { e.preventDefault(); sumar(tipo, -1); };

  const cambiarEstilo = (cambio: Partial<EstiloDados>) => {
    const nuevo = { ...estilo, ...cambio };
    if (pj) cambiarEstiloDados(pj.id, nuevo);
    else { setEstiloDm(nuevo); guardar(CLAVE_DM, nuevo); }
  };

  const lanzar = () => {
    if (!hay) return;
    const t: Tirada = {
      id: crypto.randomUUID(), fecha: Date.now(), quien, nombre, estilo,
      dados: tirar(seleccion), modificador, ...(privada ? { privada: true } : {}),
    };
    // Sale también en el registro de partida (la oculta, solo en el de este navegador)
    void tirarYAnotar(t);
  };

  const limpiar = () => { setSeleccion({}); setModificador(0); };

  return (
    <div ref={ancla} className="dados-ancla" style={{ '--dc': estilo.color, '--dt': estilo.tinta } as CSSProperties}>
      {abierta && (
        <section className="panel bandeja" aria-label="Tirada de dados">
          <Esquinas />
          <header className="bandeja-cab">
            <h2>Tirada de dados</h2>
            <button
              type="button" className={`ibtn ${editando ? 'on' : ''}`} aria-pressed={editando}
              title={`Estilo de los dados de ${nombre}`} aria-label={`Estilo de los dados de ${nombre}`} onClick={() => setEditando((x) => !x)}
            >
              <Icono d={UI.lapiz} />
            </button>
          </header>

          <div className="quien-tira" role="radiogroup" aria-label="Quién tira">
            {tiradores.map((p) => {
              const e = estiloDe(p);
              return (
                <button
                  key={p.id} type="button" role="radio" aria-checked={quien === p.id} title={`Tira ${p.nombre}`}
                  className={`tirador ${quien === p.id ? 'on' : ''}`} style={{ '--c': e.color } as CSSProperties} onClick={() => setElegido(p.id)}
                >
                  <Imagen src={p.imagenUrl} alt="" siFalla={<span>{iniciales(p.nombre)}</span>} />
                  <i aria-hidden="true" />
                  <b>{primerNombre(p.nombre)}</b>
                </button>
              );
            })}
{dmTira && (
            <button
              type="button" role="radio" aria-checked={quien === QUIEN_DM} title="Tira el DM"
              className={`tirador ${quien === QUIEN_DM ? 'on' : ''}`} style={{ '--c': estiloDm.color } as CSSProperties} onClick={() => setElegido(QUIEN_DM)}
            >
              <span>DM</span>
              <i aria-hidden="true" />
              <b>DM</b>
            </button>
            )}
          </div>

          {editando ? (
            <EditorEstilo estilo={estilo} nombre={nombre} compartido={!!pj} onCambio={cambiarEstilo} onHecho={() => setEditando(false)} />
          ) : (
            <>
              <ul className="dados-lista">
                {TIPOS_DADO.map((tipo) => {
                  const n = seleccion[tipo] ?? 0;
                  return (
                    <li key={tipo} className={n ? 'on' : ''}>
                      <button
                        type="button" className="dado-fila" onClick={() => sumar(tipo, 1)} onContextMenu={(e) => restar(e, tipo)}
                        aria-label={`${tipo}: ${n}. Clic para añadir uno, clic derecho para quitarlo`}
                      >
                        <span className="dado-ic"><IconoDado tipo={tipo} /></span>
                        <span className="dado-nom">{tipo}<small>1–{CARAS[tipo]}</small></span>
                        {n > 0 && <span className="dado-n">×{n}</span>}
                      </button>
                      {n > 0 && (
                        <button type="button" className="dado-menos" aria-label={`Quitar un ${tipo}`} onClick={() => sumar(tipo, -1)}>
                          <Icono d={UI.menos} />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>

              <div className="dados-mod">
                <span className="k">Modificador</span>
                <button type="button" className="ibtn" aria-label="Restar 1 al modificador" onClick={() => setModificador((m) => Math.max(-MAX_MODIFICADOR, m - 1))}><Icono d={UI.menos} /></button>
                <output aria-live="polite">{modificador > 0 ? `+${modificador}` : modificador < 0 ? `−${-modificador}` : '0'}</output>
                <button type="button" className="ibtn" aria-label="Sumar 1 al modificador" onClick={() => setModificador((m) => Math.min(MAX_MODIFICADOR, m + 1))}><Icono d={UI.mas} /></button>
              </div>

              <label className="dados-check">
                <input type="checkbox" checked={privada} onChange={(e) => setPrivada(e.target.checked)} />
                Tirada oculta: solo la ves tú
              </label>
            </>
          )}

          {tiradas.length > 0 && (
            <div className="historial-dados">
              <span className="k">Últimas tiradas</span>
              <ol>
                {tiradas.slice(0, 5).map((t) => <FilaTirada key={t.id} t={t} />)}
              </ol>
            </div>
          )}
          <div className="dados-ritmo" role="radiogroup" aria-label="Cómo caen los dados">
            <span>Los dados</span>
            {RITMOS_DADOS.map((r) => (
              <button key={r.id} type="button" role="radio" aria-checked={ritmo === r.id} className={ritmo === r.id ? 'on' : ''} title={r.ayuda} onClick={() => cambiarRitmoDados(r.id)}>{r.texto}</button>
            ))}
          </div>
          <label className="dados-check tenue">
            <input type="checkbox" checked={ajenas} onChange={(e) => { setAjenas(e.target.checked); guardar(CLAVE_AJENAS, e.target.checked); }} />
            Ver caer los dados del resto de la party
          </label>
          {/* Abajo y siempre en su sitio: si apareciera al elegir un dado, la bandeja crecería y el siguiente clic caería en otro */}
          {!editando && (
            <div className="dados-tirar">
              <button type="button" className="btn pri" disabled={!hay} onClick={lanzar}>
                {hay ? <>Tirar <span>{formula(seleccion, modificador)}</span></> : 'Elige los dados'}
              </button>
              <button type="button" className="ibtn" title="Quitar todos los dados" aria-label="Quitar todos los dados" disabled={!hay} onClick={limpiar}><Icono d={UI.cruz} /></button>
            </div>
          )}
        </section>
      )}
      <button
        type="button" className={`dados-fab ${abierta ? 'on' : ''}`} aria-expanded={abierta} aria-label="Tirar dados" title="Tirar dados"
        onClick={() => (abierta ? cerrar() : setAbierta(true))}
      >
        <Icono d={DADOS.d20} />
        {hay && !abierta && <span className="fab-n">{dadosEnMesa(seleccion)}</span>}
      </button>
    </div>
  );
}

function FilaTirada({ t }: { t: Tirada }) {
  const crit = criticoDe(t);
  const dados = t.dados.map((d) => `${d.tipo}: ${d.valor}`).join(' · ');
  return (
    <li className={crit ?? ''} style={{ '--c': t.estilo.color } as CSSProperties} title={t.motivo ? `${t.motivo}
${formulaDe(t)} · ${dados}` : dados}>
      <i aria-hidden="true" />
      <span>{t.nombre}{t.privada ? ' (oculta)' : ''}</span>
      <small>{t.motivo ?? formulaDe(t)}</small>
      <b>{total(t)}</b>
    </li>
  );
}

function EditorEstilo({ estilo, nombre, compartido, onCambio, onHecho }: {
  estilo: EstiloDados; nombre: string; compartido: boolean; onCambio: (c: Partial<EstiloDados>) => void; onHecho: () => void;
}) {
  const tintaAuto = estilo.tinta === tintaPara(estilo.color);
  return (
    <div className="estilo-dados">
      <div className="estilo-previa" aria-hidden="true">
        {(['d20', 'd6', 'd10'] as const).map((t) => <span key={t} className={`previa-${estilo.acabado}`}><IconoDado tipo={t} /></span>)}
      </div>
      <span className="k">Color de los dados</span>
      <div className="estilo-colores" role="radiogroup" aria-label="Color de los dados">
        {COLORES.map((c) => (
          <button
            key={c} type="button" role="radio" aria-checked={estilo.color === c} aria-label={c} className={estilo.color === c ? 'on' : ''}
            style={{ background: c }} onClick={() => onCambio({ color: c, ...(tintaAuto ? { tinta: tintaPara(c) } : {}) })}
          />
        ))}
        <label className={`otro ${COLORES.includes(estilo.color) ? '' : 'on'}`} title="Otro color" style={{ background: estilo.color }}>
          <input type="color" value={estilo.color} aria-label="Otro color" onChange={(e) => onCambio({ color: e.target.value, ...(tintaAuto ? { tinta: tintaPara(e.target.value) } : {}) })} />
          <Icono d={UI.mas} />
        </label>
      </div>
      <span className="k">Números</span>
      <div className="chips">
        {TINTAS.map((t) => {
          const on = t.color ? estilo.tinta === t.color && !(tintaAuto && t.color !== tintaPara(estilo.color)) : tintaAuto;
          return (
            <button key={t.nombre} type="button" className={`chip ${on ? 'on' : ''}`} onClick={() => onCambio({ tinta: t.color ?? tintaPara(estilo.color) })}>
              {t.color && <span className="punto" style={{ background: t.color }} />}{t.nombre}
            </button>
          );
        })}
      </div>
      <span className="k">Acabado</span>
      <div className="chips">
        {ACABADOS.map((a: Acabado) => (
          <button key={a} type="button" className={`chip ${estilo.acabado === a ? 'on' : ''}`} onClick={() => onCambio({ acabado: a })}>{NOMBRE_ACABADO[a]}</button>
        ))}
      </div>
      <p className="estilo-nota">
        {compartido ? `Los dados de ${nombre} los ve así toda la party.` : 'Los dados del DM se guardan en este navegador.'}
      </p>
      <button type="button" className="btn sec" onClick={onHecho}>Hecho</button>
    </div>
  );
}

// ── Mesa ───────────────────────────────────────────────────────────

/**
 * El estilo de cada dado: en un daño de varios tipos, cada uno con el color de su tipo (fuego naranja, frío azul…) y
 * el acabado de quien tira; los físicos y los de una tirada normal, con el color de quien tira.
 */
export function estilosDeDados(t: Tirada): EstiloDados[] {
  if (!t.partes?.length) return t.dados.map(() => t.estilo);
  const de = parteDeCadaDado(t);
  return t.dados.map((_, i) => {
    const k = de[i];
    const tipo = k == null ? null : estiloTipoDano(t.partes![k].tipo).color;
    const color = tipo ? COLOR_DADO_DANO[tipo] : undefined;
    return color ? { color, tinta: tintaPara(color), acabado: t.estilo.acabado } : t.estilo;
  });
}

/** Crítico o pifia de una tirada, para la animación del centro de la pantalla; null si no lo es. */
function celebracionDe(t: Tirada): Celebracion | null {
  const crit = criticoDe(t);
  if (!crit) return null;
  const fuera = descartados(t);
  const d = t.dados.find((x, i) => !fuera.has(i) && critico(x, t.critMin) === crit);
  const [que] = (t.motivo ?? '').split(' · ');
  return { id: t.id, tipo: crit, nombre: t.nombre, ...(que ? { motivo: que } : {}), natural: d?.valor ?? (crit === 'exito' ? 20 : 1) };
}

/** Lo que dura como poco un resultado en pantalla aunque se haga clic: da tiempo a leerlo. */
const LEER_MS = 700;

/** Capa encima del lienzo de la app (no recibe clics) donde ruedan los dados de cada tirada, una tras otra. */
export function MesaDados() {
  const { escala, ancho: anchoLienzo, alto: altoLienzo } = useLienzo();
  const { tiradas } = useTiradas();
  const caja = useRef<HTMLDivElement>(null);
  const mesa = useRef<Mesa | null>(null);
  const cola = useRef<Tirada[]>([]);
  const vistas = useRef(new Set(tiradas.map((t) => t.id)));
  const ocupada = useRef(false);
  const despertar = useRef<(() => void) | null>(null);
  /** Cuándo se pararon los dados que se están enseñando (null: aún ruedan). */
  const parada = useRef<number | null>(null);
  const [actual, setActual] = useState<{ t: Tirada; reposo: Reposo[] | null } | null>(null);
  const [saliendo, setSaliendo] = useState(false);
  const [celebracion, setCelebracion] = useState<Celebracion | null>(null);
  const celebrar = useCallback((t: Tirada) => {
    const c = animacionesActivas() ? celebracionDe(t) : null;
    if (c) setCelebracion(c);
  }, []);
  const acabarCelebracion = useCallback(() => setCelebracion(null), []);

  const pausa = (ms: number) => new Promise<void>((ok) => {
    const t = setTimeout(ok, ms);
    despertar.current = () => { clearTimeout(t); ok(); };
  });

  const siguiente = useCallback(async () => {
    if (ocupada.current || !caja.current) return;
    const t = cola.current.shift();
    if (!t) return;
    ocupada.current = true;
    // Con varias esperando (la iniciativa de todos, las salvaciones de un área) van en ráfaga: si no, diez dados serían
    // casi un minuto. Cada navegador puede pedir además que caigan deprisa, o que salga solo el resultado
    const ritmo = ritmoDados();
    const enRafaga = cola.current.length >= 1;
    try {
      if (ritmo === 'sin') {
        setSaliendo(false);
        setActual({ t, reposo: [] });
        tiradaParada(t.id);
        celebrar(t);
        parada.current = Date.now();
        await pausa(cola.current.length ? 500 : 2200);
        return;
      }
      const { Mesa } = await import('../dados/mesa');
      await document.fonts?.load('700 64px Cinzel', '0123456789').catch(() => {});
      mesa.current ??= new Mesa(caja.current);
      setSaliendo(false);
      setActual({ t, reposo: null });
      const estilos = estilosDeDados(t);
      const reposo = await mesa.current.lanzar(t.dados.map((d, i) => (estilos[i] === t.estilo ? d : { ...d, estilo: estilos[i] })), t.estilo, (ritmo === 'rapido' ? 2 : 1) * (enRafaga ? 2 : 1));
      setActual({ t, reposo });
      tiradaParada(t.id);
      // Con los dados ya quietos, el crítico o la pifia salen en grande para toda la mesa
      celebrar(t);
      // Se deja ver el resultado; si llega otra tirada, se acorta
      parada.current = Date.now();
      await pausa(cola.current.length ? (cola.current.length > 1 || ritmo === 'rapido' ? 500 : 1200) : ritmo === 'rapido' ? 2500 : 5000);
      setSaliendo(true);
      await pausa(cola.current.length ? 120 : 450);
    } catch {
      // Sin WebGL: el resultado sigue en el historial de la bandeja (y el crítico, en grande igualmente)
      celebrar(t);
    } finally {
      tiradaParada(t.id);
      parada.current = null;
      mesa.current?.limpiar();
      setActual(null);
      setSaliendo(false);
      despertar.current = null;
      ocupada.current = false;
      void siguiente();
    }
  }, [celebrar]);

  // Un clic en cualquier sitio apura los dados que aún ruedan y, con el resultado ya visto, lo quita de en medio. No se
  // come el clic: hace también lo suyo
  useEffect(() => {
    const f = () => {
      if (!ocupada.current) return;
      if (parada.current === null) mesa.current?.apurar(3);
      else if (Date.now() - parada.current > LEER_MS) despertar.current?.();
    };
    window.addEventListener('pointerdown', f, true);
    return () => window.removeEventListener('pointerdown', f, true);
  }, []);

  useEffect(() => {
    const ajenas = leer(CLAVE_AJENAS, (x) => typeof x === 'boolean', true);
    const nuevas = tiradas.filter((t) => !vistas.current.has(t.id)).reverse();
    for (const t of nuevas) {
      vistas.current.add(t.id);
      // Con la pestaña oculta no se apilan las de los demás para soltarlas todas al volver
      if (propias.has(t.id) || (ajenas && !document.hidden)) cola.current.push(t);
      // Sin ver caer sus dados, el crítico de otro sale igual en cuanto llega
      else if (!document.hidden) celebrar(t);
    }
    if (nuevas.length) {
      // Una tirada propia no espera: corta la que se está mirando
      if (nuevas.some((t) => propias.has(t.id))) despertar.current?.();
      // Y si aún rueda la anterior, que acabe antes
      if (ocupada.current && cola.current.length) mesa.current?.apurar(2);
      void siguiente();
    }
  }, [tiradas, siguiente, celebrar]);

  // Ocupa lo mismo que el lienzo escalado: los dados salen del botón y no caen fuera de la app
  useEffect(() => { mesa.current?.medir(); }, [escala, anchoLienzo, altoLienzo]);
  useEffect(() => () => { mesa.current?.destruir(); mesa.current = null; }, []);
  const ancho = anchoLienzo * escala, alto = altoLienzo * escala;

  const t = actual?.t, reposo = actual?.reposo;
  const fuera = t ? descartados(t) : new Set<number>();
  const crit = t && criticoDe(t);
  const estilos = t ? estilosDeDados(t) : [];
  // El total va arriba o abajo, donde no hayan caído los dados
  const totalAbajo = !!reposo?.length && reposo.reduce((s, r) => s + r.y, 0) / reposo.length < alto / 2;
  return (
    <>
    {celebracion && <AnimacionCritico key={celebracion.id} c={celebracion} onFin={acabarCelebracion} />}
    <div className={`mesa-dados ${actual ? 'activa' : ''} ${saliendo ? 'saliendo' : ''}`} style={{ '--k': escala, left: (window.innerWidth - ancho) / 2, top: Math.max(0, (window.innerHeight - alto) / 2), width: ancho, height: alto } as CSSProperties} aria-live="polite">
      <div ref={caja} className="mesa-lienzo" />
      {t && reposo && (
        <>
          {reposo.filter((r) => r.principal).map((r, i) => {
            const d = t.dados[r.indice];
            const clase = fuera.has(r.indice) ? 'descartado' : critico(d, t.critMin) ?? '';
            return (
              <span key={i} className={`dado-valor ${clase} ${r.y < 70 * escala ? 'debajo' : ''}`} style={{ left: r.x, top: r.y, '--c': (estilos[r.indice] ?? t.estilo).color } as CSSProperties}>
                {d.valor < 0 ? `−${-d.valor}` : d.valor}
              </span>
            );
          })}
          <div className={`dados-total ${totalAbajo ? 'abajo' : ''}`}style={{ '--c': t.estilo.color } as CSSProperties}>
            <span className="dt-quien"><i aria-hidden="true" />{t.nombre}{t.privada ? ' · oculta' : ''}</span>
            {t.motivo && <span className="dt-motivo">{t.motivo}</span>}
            <span className="dt-formula">{formulaDe(t)}{t.modo ? ` · con ${t.modo}` : ''}</span>
            <b>{total(t)}</b>
            {t.dados.length > 1 || t.modificador ? (
              <span className="dt-desglose">
                {t.dados.map((d, i) => (
                  <span key={i}>{i === 0 ? d.valor < 0 && !fuera.has(0) && '−' : (fuera.has(i) || fuera.has(i - 1) ? ' · ' : d.valor < 0 ? ' − ' : ' + ')}{fuera.has(i) ? <s>{d.valor}</s> : Math.abs(d.valor)}</span>
                ))}
                {t.modificador ? (t.modificador > 0 ? ` + ${t.modificador}` : ` − ${-t.modificador}`) : ''}
              </span>
            ) : null}
            {crit === 'exito' && <span className="dt-crit exito">¡Crítico!</span>}
            {crit === 'pifia' && <span className="dt-crit pifia">Pifia</span>}
          </div>
        </>
      )}
    </div>
    </>
  );
}
