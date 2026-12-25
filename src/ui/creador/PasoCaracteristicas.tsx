// Etapa «Características». El método principal es tirar los dados: «Te sientes con suerte» lanza 4d6, descarta el más
// bajo y guarda la suma en la reserva (hasta seis tiradas). Después se reparten las seis entre las características
// arrastrándolas (o pulsando una tirada y luego la característica). Los números salen de domain/tiradasCaracteristicas.ts
// con el generador criptográfico de dados.ts: lo que se ve cayendo es lo que ha salido de verdad, y se enseña también en
// la bandeja de dados 3D (solo para quien tira). La matriz estándar, la compra por puntos y la mano siguen disponibles.

import { useMemo, useRef, useState } from 'react';
import { ABREV_CAR, CARACTERISTICAS, NOMBRE_CAR } from '../../domain/catalogo';
import { principalesDe } from '../../domain/multiclase';
import { baseDeMetodo, costePuntos, ESTANDAR, origenDe, puntosGastados, PUNTOS_COMPRA, puntuaciones, vistaPrevia, type MetodoCaracteristicas } from '../../domain/creador';
import { bonosDeOrigen, guardarReparto, motivoReparto, ponerReparto, progresoReparto, valoresDeReparto, type FuenteOrigen, type Reparto } from '../../domain/origenCaracteristicas';
import { estiloDe, type Tirada } from '../../domain/dados';
import { hoja } from '../../domain/hoja';
import { conSigno, modificador, nuevoId } from '../../domain/reglas';
import { asignar, MAX_TIRADAS, sumaTiradas, tirar4d6, TIRADAS_INICIALES, type Tirada4d6 } from '../../domain/tiradasCaracteristicas';
import type { Caracteristica } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { Numero } from '../camposEditor';
import type { PropsPaso } from './piezasCreador';

const PUNTOS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

/** Un d6 con sus puntos; el descartado sale apagado y tachado. */
function DadoCara({ valor, descartado, tam = 64, retraso = 0, rodando }: { valor: number; descartado?: boolean; tam?: number; retraso?: number; rodando?: boolean }) {
  return (
    <span className={`cw-dado ${descartado ? 'fuera' : ''} ${rodando ? 'rueda' : ''}`} style={{ width: tam, height: tam, animationDelay: `${retraso}ms` }} aria-label={`${valor}${descartado ? ' (descartado)' : ''}`}>
      {Array.from({ length: 9 }, (_, i) => <i key={i} className={PUNTOS[valor].includes(i) ? 'p' : ''} />)}
    </span>
  );
}

const METODOS: { id: MetodoCaracteristicas; nombre: string; lema: string }[] = [
  { id: 'tiradas', nombre: 'Tirar los dados', lema: '4d6, descartando el más bajo' },
  { id: 'estandar', nombre: 'Matriz estándar', lema: `${ESTANDAR.join(', ')}` },
  { id: 'puntos', nombre: 'Compra por puntos', lema: `${PUNTOS_COMPRA} puntos, de 8 a 15` },
  { id: 'manual', nombre: 'A mano', lema: 'Otro método de la mesa' },
];

const CONSECUENCIA: Record<Caracteristica, string> = {
  fue: 'Ataque y daño cuerpo a cuerpo, Atletismo y carga',
  des: 'CA, iniciativa, ataques a distancia y Sigilo',
  con: 'PV por nivel y concentración',
  int: 'Arcanos, Historia, Investigación, Naturaleza y Religión',
  sab: 'Percepción, Perspicacia, Medicina, Supervivencia y Trato con animales',
  car: 'Engaño, Intimidación, Interpretación y Persuasión',
};

export function PasoCaracteristicas({ b, cat, cambiar, mostrarDados = true }: PropsPaso & { mostrarDados?: boolean }) {
  const { estado, lanzarDados } = useCofre();
  const [rodando, setRodando] = useState(false);
  const [seleccion, setSeleccion] = useState<number | null>(null);
  const [verUna, setVerUna] = useState<number | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const temporizador = useRef<number>();
  const h = useMemo(() => { const p = vistaPrevia(estado, b, cat); return hoja({ ...estado, personajes: [...estado.personajes, p] }, p); }, [estado, b, cat]);
  const base = puntuaciones(b);
  const origen = useMemo(() => origenDe(b, cat), [b, cat]);
  const bonos = useMemo(() => bonosDeOrigen(origen), [origen]);
  const reparto = origen.reparto;
  const faltaReparto = reparto ? motivoReparto(reparto) : null;
  const etiquetaFuente = (f: FuenteOrigen) => (f === 'trasfondo' ? 'trasfondo' : cat.edicion === '2024' ? 'especie' : 'raza');
  const repartir = (v: Reparto) => cambiar(guardarReparto(origen, b.edicion, { raza: b.raza, trasfondo: b.trasfondo }, v));
  const enTiradas = b.metodo === 'tiradas';
  const clase = cat.clases.find((c) => c.id === b.claseId);
  const principales = clase ? principalesDe(clase).cars : [];
  const hechas = b.tiradas.length;
  const ultima: Tirada4d6 | undefined = b.tiradas[verUna ?? hechas - 1];
  const duenoDe = (i: number) => CARACTERISTICAS.find(([k]) => b.asignadas[k] === i)?.[0];

  const tirar = () => {
    if (hechas >= MAX_TIRADAS || rodando) return;
    const t = tirar4d6();
    cambiar({ metodo: 'tiradas', tiradas: [...b.tiradas, t] });
    setVerUna(null);
    // La misma tirada, con sus números, en la bandeja 3D de la app (privada: no la ve el resto de la mesa)
    const tr: Tirada = {
      id: nuevoId('t'), fecha: Date.now(), quien: 'dm', nombre: b.nombre.trim() || 'Nuevo personaje', estilo: estiloDe({ color: b.color }),
      // El dado más bajo no cuenta: va como modificador negativo para que el total de la bandeja sea el de las características
      dados: t.dados.map((valor) => ({ tipo: 'd6' as const, valor })), modificador: -t.dados[t.descartado], privada: true, motivo: `Característica ${hechas + 1} de ${MAX_TIRADAS}: 4d6, sin el más bajo`,
    };
    try { if (mostrarDados) lanzarDados(tr); } catch { /* la bandeja es un extra: la tirada ya está hecha */ }
    setRodando(true);
    window.clearTimeout(temporizador.current);
    temporizador.current = window.setTimeout(() => setRodando(false), 1100);
  };

  const reiniciar = () => {
    cambiar({ metodo: 'tiradas', ...TIRADAS_INICIALES });
    setSeleccion(null); setVerUna(null); setConfirmando(false); setRodando(false);
  };
  const darA = (k: Caracteristica, i: number | null) => { cambiar({ metodo: 'tiradas', asignadas: asignar(b.asignadas, k, i) }); setSeleccion(null); };
  const pulsarCar = (k: Caracteristica) => {
    if (seleccion !== null) darA(k, seleccion);
    else if (b.asignadas[k] !== undefined) setSeleccion(b.asignadas[k]!);
  };
  const poner = (k: Caracteristica, v: number) => {
    if (b.metodo !== 'estandar') { cambiar({ base: { ...b.base, [k]: v } }); return; }
    const otro = CARACTERISTICAS.find(([c]) => c !== k && b.base[c] === v)?.[0];
    cambiar({ base: { ...b.base, [k]: v, ...(otro ? { [otro]: b.base[k] } : {}) } });
  };
  const gastados = puntosGastados(b.base);

  return (
    <div className="cw-cars">
      <div className="cw-metodos" role="tablist" aria-label="Cómo generar las características">
        {METODOS.map((m) => (
          <button key={m.id} type="button" role="tab" aria-selected={b.metodo === m.id} className={b.metodo === m.id ? 'on' : ''} onClick={() => b.metodo !== m.id && cambiar(m.id === 'tiradas' ? { metodo: 'tiradas' } : { metodo: m.id, base: baseDeMetodo(m.id, clase) })}>
            <b>{m.nombre}</b><small>{m.lema}</small>
          </button>
        ))}
      </div>

      {enTiradas && (
        <section className="cw-tirada" aria-label="Tirada de dados">
          <div className="cw-tirada-mesa">
            <div className="cw-tirada-dados" aria-live="polite">
              {ultima ? ultima.dados.map((d, i) => <DadoCara key={`${hechas}-${verUna}-${i}`} valor={d} descartado={i === ultima.descartado} rodando={rodando && verUna === null} retraso={i * 90} />) : (
                <p className="cw-tirada-vacio">Aún no has tirado. Cada tirada son cuatro dados de seis caras: el más bajo se descarta.</p>
              )}
            </div>
            {ultima && (
              <p className="cw-tirada-suma">
                {ultima.dados.map((d, i) => <span key={i} className={i === ultima.descartado ? 'fuera' : ''}>{d}</span>).reduce<React.ReactNode[]>((a, x, i) => (i ? [...a, ' + ', x] : [x]), [])}
                <span className="cw-igual"> = </span><b>{ultima.total}</b>
              </p>
            )}
          </div>
          <div className="cw-tirada-accion">
            <button type="button" className="cw-suerte" disabled={hechas >= MAX_TIRADAS || rodando} onClick={tirar}>¿Te sientes con suerte?</button>
            <p className="cw-contador" aria-live="polite"><b>{hechas}</b> / {MAX_TIRADAS} tiradas</p>
            <p className="cw-suma" aria-live="polite" title="Suma de los seis resultados, estén o no repartidos"><span>Suma total</span><b>{sumaTiradas(b.tiradas)}</b>{hechas > 0 && hechas < MAX_TIRADAS && <small>con {hechas} de {MAX_TIRADAS}</small>}</p>
            {hechas > 0 && (confirmando ? (
              <span className="cw-reinicio" role="alertdialog" aria-label="Confirmar reinicio">
                <small>Se borran las {hechas} tiradas y su reparto.</small>
                <button type="button" className="btn sec" onClick={reiniciar}>Sí, reiniciar</button>
                <button type="button" className="enlace" onClick={() => setConfirmando(false)}>Cancelar</button>
              </span>
            ) : <button type="button" className="btn sec cw-reiniciar" disabled={rodando} onClick={() => setConfirmando(true)}>Reiniciar tiradas</button>)}
            {hechas >= MAX_TIRADAS && <small>Ya tienes las seis. Repártelas entre las características.</small>}
          </div>
          <ol className="cw-reserva" aria-label="Reserva de puntuaciones">
            {Array.from({ length: MAX_TIRADAS }, (_, i) => {
              const t = b.tiradas[i];
              const dueno = t && duenoDe(i);
              return (
                <li key={i}>
                  {t ? (
                    <button
                      type="button" draggable className={`cw-ficha-tirada ${seleccion === i ? 'sel' : ''} ${dueno ? 'usada' : ''}`} aria-pressed={seleccion === i}
                      onDragStart={(e) => { e.dataTransfer.setData('text/plain', String(i)); e.dataTransfer.effectAllowed = 'move'; setSeleccion(i); }}
                      onClick={() => { setSeleccion(seleccion === i ? null : i); setVerUna(i); }}
                      title={dueno ? `Asignada a ${NOMBRE_CAR[dueno]}` : 'Arrástrala a una característica'}
                    >
                      <b>{t.total}</b>
                      <small>{t.dados.map((d, n) => (n === t.descartado ? `(${d})` : d)).join(' ')}</small>
                      <i>{dueno ? NOMBRE_CAR[dueno] : 'Libre'}</i>
                    </button>
                  ) : <span className="cw-ficha-tirada vacia"><b>·</b><small>sin tirar</small></span>}
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {!enTiradas && (
        <p className={`cr-cuenta ${b.metodo === 'puntos' ? (gastados <= PUNTOS_COMPRA ? 'ok' : 'mal') : ''}`}>
          {b.metodo === 'puntos' ? `Puntos: ${gastados} / ${PUNTOS_COMPRA}` : b.metodo === 'estandar' ? `Reparte ${ESTANDAR.join(', ')}: dar un valor ya usado lo intercambia.${clase ? ' Empieza repartida para tu clase; cámbiala como quieras.' : ''}` : 'Escribe las puntuaciones base (de 3 a 20).'}
        </p>
      )}

      {(origen.fijos.length > 0 || reparto || origen.aviso) && (
        <section className="cw-aumentos-panel" aria-label="Aumentos de origen">
          <header><b>Aumentos de origen</b>{reparto?.tasha && <i>Reglas de Tasha</i>}</header>
          {origen.fijos.length > 0 && (
            <p className="cw-aumentos-fijos">
              {origen.fijos.map((x) => <span key={x.car + x.fuente} className="cw-bono" title={`${x.nombre}: ${conSigno(x.valor)} ${NOMBRE_CAR[x.car]}`}>{conSigno(x.valor)} {ABREV_CAR[x.car]}<small>{x.nombre}</small></span>)}
              <small>Se aplican solos.</small>
            </p>
          )}
          {reparto && (
            <p className="cw-aumentos-reparto">
              <span>{reparto.nombre}: reparte {reparto.texto}. Usa los botones de cada característica.</span>
              <span className={`cr-cuenta ${faltaReparto ? '' : 'ok'}`}>{faltaReparto ? `${progresoReparto(reparto).usados} / ${progresoReparto(reparto).total}` : 'Reparto completo'}</span>
              {Object.keys(reparto.valor).length > 0 && <button type="button" className="enlace" onClick={() => repartir({})}>Reiniciar reparto</button>}
            </p>
          )}
          {origen.delManual && origen.delManual.length > 0 && <p className="cw-aumentos-nota">El manual da {origen.delManual.map((x) => `${conSigno(x.valor)} ${ABREV_CAR[x.car]}`).join(', ')}; con Tasha lo repartes tú.</p>}
          {origen.aviso && <p className="cw-aumentos-nota">{origen.aviso}</p>}
        </section>
      )}

      <section className="cw-seis" aria-label="Características">
        {CARACTERISTICAS.map(([k, a, n]) => {
          const total = h.car[k].total;
          const i = b.asignadas[k];
          const delOrigen = bonos.filter((x) => x.car === k);
          const otros = total - base[k] - delOrigen.reduce((t, x) => t + x.valor, 0);
          return (
            <div
              key={k} className={`cw-car ${enTiradas && i !== undefined ? 'llena' : ''} ${enTiradas && seleccion !== null ? 'destino' : ''}`}
              onDragOver={(e) => { if (enTiradas) e.preventDefault(); }}
              onDrop={(e) => { if (!enTiradas) return; e.preventDefault(); const t = Number(e.dataTransfer.getData('text/plain')); if (Number.isInteger(t)) darA(k, t); }}
              onClick={() => enTiradas && pulsarCar(k)}
            >
              <header><b>{a}</b><span>{n}</span>{principales.includes(k) && <i className="cw-car-principal">Principal</i>}</header>
              <div className="cw-car-valor">
                {enTiradas ? (
                  i !== undefined ? <output>{base[k]}</output> : <span className="cw-car-hueco">Suelta aquí una tirada</span>
                ) : b.metodo === 'estandar' ? (
                  <select aria-label={n} value={b.base[k]} onChange={(e) => poner(k, Number(e.target.value))} onClick={(e) => e.stopPropagation()}>{ESTANDAR.map((v) => <option key={v} value={v}>{v}</option>)}</select>
                ) : b.metodo === 'puntos' ? (
                  <span className="cr-pasos" onClick={(e) => e.stopPropagation()}>
                    <button type="button" className="ibtn" aria-label={`Bajar ${n}`} disabled={b.base[k] <= 8} onClick={() => poner(k, b.base[k] - 1)}>−</button>
                    <span className="cr-num">{b.base[k]}</span>
                    <button type="button" className="ibtn" aria-label={`Subir ${n}`} disabled={b.base[k] >= 15} onClick={() => poner(k, b.base[k] + 1)}>+</button>
                    <small>{costePuntos(b.base[k])} pt</small>
                  </span>
                ) : <span onClick={(e) => e.stopPropagation()}><Numero valor={b.base[k]} min={3} max={20} onCambio={(v) => poner(k, v ?? 10)} /></span>}
              </div>
              {(!enTiradas || i !== undefined) && (
                <footer>
                  <span className="cw-bonos">
                    {delOrigen.map((x) => <small key={x.fuente} className="cw-bono" title={`${x.nombre}: ${conSigno(x.valor)} ${NOMBRE_CAR[k]}`}>{conSigno(x.valor)} {etiquetaFuente(x.fuente)}</small>)}
                    {otros !== 0 && <small className="cw-bono otro" title="Mejoras de nivel, dotes y otros efectos">{conSigno(otros)} otros</small>}
                  </span>
                  {(delOrigen.length > 0 || otros !== 0) && <span className="cw-es" aria-hidden>=</span>}
                  <span className="cw-total"><b>{total}</b><i>{conSigno(modificador(total))}</i></span>
                </footer>
              )}
              {enTiradas && i !== undefined && <button type="button" className="cw-quitar" aria-label={`Quitar la tirada de ${n}`} onClick={(e) => { e.stopPropagation(); darA(k, null); }}>×</button>}
              {reparto?.opciones.includes(k) && (
                <div className="cw-aumento" role="group" aria-label={`Aumento de ${reparto.nombre} en ${n}`} onClick={(e) => e.stopPropagation()}>
                  <span>Aumento</span>
                  {valoresDeReparto(reparto).map((v) => {
                    // «+2 en una» (Custom Lineage): pulsar otra lo mueve
                    const prueba = ponerReparto(reparto.enUna && v ? { ...reparto, valor: {} } : reparto, k, v);
                    return <button key={v} type="button" disabled={!prueba} aria-pressed={(reparto.valor[k] ?? 0) === v} title={prueba ? undefined : 'Ya has usado los aumentos permitidos'} onClick={() => prueba && repartir(prueba)}>{v ? `+${v}` : '0'}</button>;
                  })}
                </div>
              )}
              <p className="cw-consecuencia">{CONSECUENCIA[k]}{k === 'con' ? `: ${conSigno(h.mod.con)} por nivel` : ''}</p>
            </div>
          );
        })}
      </section>
    </div>
  );
}
