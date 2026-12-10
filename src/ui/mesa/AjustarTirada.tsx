// P2 (domain/ajustesTirada.ts): el «±» de una tirada del registro. Un clic abre las piezas y otro las aplica: sumar o
// restar un dado (Inspiración bárdica, Palabras cortantes), un número, repetir el d20 (Suerte), ventaja o desventaja
// después de tirar, o cambiar el d20 por un valor (Presagio). «¿De qué?» es opcional: sin él, la nota dice solo quién.
// Los dados nuevos salen en la mesa y, cuando se paran, va la acción con su valor.

import { useState } from 'react';
import { ajustarTirada, indiceD20, motivoNoAjustar, type AjusteTirada } from '../../domain/ajustesTirada';
import { atajosPara, type Atajo } from '../../domain/atajosTirada';
import { crearTirada, estiloDe, QUIEN_DM, total, type Seleccion, type Tirada } from '../../domain/dados';
import { primerNombre } from '../../domain/reglas';
import { esperarTirada } from '../../dados/espera';
import { useCofre } from '../../store/cofre';
import { useEscape } from '../Dialogos';

const DADOS = [4, 6, 8, 10, 12] as const;
/** Cuántas entradas atrás del registro se ofrecen los atajos (las viejas, ya jugadas, solo con el «±»). */
const RECIENTES = 15;

/** `de`: quién tiró; `contra`: en el ataque de una criatura que espera, a quién va (para Suerte). */
export function AjustarTirada({ entradaId, tiradaId, t, de, contra }: { entradaId: string; tiradaId?: string; t: Tirada; de: string; contra?: string[] }) {
  const { estado, rol, hacerMesa, lanzarDados } = useCofre();
  const tirarAtajo = useTirarAtajo();
  const [abierto, setAbierto] = useState(false);
  const [origen, setOrigen] = useState('');
  const [numero, setNumero] = useState('');
  const [valor, setValor] = useState('');
  if (!rol || motivoNoAjustar(estado, entradaId) || (t.privada && rol.tipo !== 'dm')) return null;
  const pj = rol.tipo === 'jugador' ? estado.personajes.find((p) => p.id === rol.personajeId) : undefined;
  const autor = pj ? primerNombre(pj.nombre) : 'DM';
  const conD20 = indiceD20(t) >= 0;
  /** ¿Tiene sentido ese ajuste en esta tirada? (Para no ofrecer la ventaja que ya tiene.) */
  const vale = (a: AjusteTirada) => { try { ajustarTirada(t, a); return true; } catch { return false; } };

  const hacer = (ajuste: AjusteTirada) => {
    setAbierto(false);
    hacerMesa({ tipo: 'ajustar-tirada', entradaId, ...(tiradaId ? { tiradaId } : {}), ajuste, origen, autor });
  };
  /** Tira los dados nuevos en la mesa y, cuando paran, ajusta con lo que salió. */
  const conDados = (seleccion: Seleccion, que: string, f: (n: number) => AjusteTirada) => {
    const d = crearTirada({ quien: pj?.id ?? QUIEN_DM, nombre: autor, estilo: estiloDe(pj), seleccion, modificador: 0, motivo: `${origen.trim() || que} · ajuste`, sinCritico: true });
    setAbierto(false);
    lanzarDados(d);
    void esperarTirada(d.id).then(() => hacerMesa({ tipo: 'ajustar-tirada', entradaId, ...(tiradaId ? { tiradaId } : {}), ajuste: f(total(d)), origen, autor }));
  };
  // P3: los rasgos de quien mira que sirven en esta tirada, un clic cada uno (solo en lo reciente del registro)
  const lista = estado.registro ?? [];
  const reciente = lista.length - lista.findIndex((y) => y.id === entradaId) <= RECIENTES;
  const atajos = pj && reciente ? atajosPara(estado, pj.id, { t, de, ...(contra ? { contra } : {}) }) : [];
  const usarAtajo = (x: Atajo) => tirarAtajo(x, (ajuste) => hacerMesa({
    tipo: 'ajustar-tirada', entradaId, ...(tiradaId ? { tiradaId } : {}), ajuste, origen: x.nombre, autor, atajo: x.uso,
  }));
  const n = Math.trunc(Number(numero));
  const v = Math.trunc(Number(valor));

  return (
    <span className="ajt">
      {atajos.map((x) => (
        <button key={x.id} type="button" className="ajt-atajo" title={x.titulo} onClick={() => usarAtajo(x)}>{x.etiqueta}</button>
      ))}
      <button type="button" className="ajt-abrir" aria-expanded={abierto} aria-label="Modificar la tirada" title="Modificar la tirada (Inspiración, Suerte, Palabras cortantes…)"
        onClick={() => setAbierto((x) => !x)}>±</button>
      {abierto && (
        <div className="ajt-panel" role="dialog" aria-label="Modificar la tirada">
          <CerrarConEscape onCerrar={() => setAbierto(false)} />
          <input type="text" className="ajt-origen" placeholder="¿De qué? (opcional)" aria-label="De qué" maxLength={60} value={origen} onChange={(ev) => setOrigen(ev.target.value)} />
          <div className="ajt-fila" role="group" aria-label="Sumar un dado">
            <span>Suma</span>
            {DADOS.map((c) => <button key={c} type="button" onClick={() => conDados({ [`d${c}`]: 1 } as Seleccion, `+1d${c}`, (x) => ({ tipo: 'sumar', n: x, dados: `1d${c}` }))}>+d{c}</button>)}
          </div>
          <div className="ajt-fila" role="group" aria-label="Restar un dado">
            <span>Resta</span>
            {DADOS.map((c) => <button key={c} type="button" onClick={() => conDados({ [`d${c}`]: 1 } as Seleccion, `−1d${c}`, (x) => ({ tipo: 'sumar', n: -x, dados: `1d${c}` }))}>−d{c}</button>)}
          </div>
          <form className="ajt-fila" onSubmit={(ev) => { ev.preventDefault(); if (n) hacer({ tipo: 'sumar', n }); }}>
            <span>Número</span>
            <input type="number" aria-label="Número a sumar" placeholder="+2" min={-99} max={99} value={numero} onChange={(ev) => setNumero(ev.target.value)} />
            <button type="submit" disabled={!n}>Sumar</button>
          </form>
          {conD20 && (
            <>
              <div className="ajt-fila" role="group" aria-label="El d20">
                <span>d20</span>
                <button type="button" onClick={() => conDados({ d20: 1 }, 'Repetir', (x) => ({ tipo: 'repetir', valor: x, quedar: 'nuevo' }))} title="Se queda el nuevo (Suerte)">Repetir</button>
                <button type="button" onClick={() => conDados({ d20: 1 }, 'Repetir', (x) => ({ tipo: 'repetir', valor: x, quedar: 'mayor' }))} title="Repite y se queda el mayor">Repetir ↑</button>
                <button type="button" onClick={() => conDados({ d20: 1 }, 'Repetir', (x) => ({ tipo: 'repetir', valor: x, quedar: 'menor' }))} title="Repite y se queda el menor (Púas plateadas)">Repetir ↓</button>
                {vale({ tipo: 'modo', modo: 'ventaja', valor: 10 }) && <button type="button" onClick={() => conDados({ d20: 1 }, 'Ventaja', (x) => ({ tipo: 'modo', modo: 'ventaja', valor: x }))}>Ventaja</button>}
                {vale({ tipo: 'modo', modo: 'desventaja', valor: 10 }) && <button type="button" onClick={() => conDados({ d20: 1 }, 'Desventaja', (x) => ({ tipo: 'modo', modo: 'desventaja', valor: x }))}>Desventaja</button>}
              </div>
              <form className="ajt-fila" onSubmit={(ev) => { ev.preventDefault(); if (v >= 1 && v <= 20) hacer({ tipo: 'valor', valor: v }); }}>
                <span>Cambiar</span>
                <input type="number" aria-label="Nuevo valor del d20" placeholder="d20" min={1} max={20} value={valor} onChange={(ev) => setValor(ev.target.value)} />
                <button type="submit" disabled={!(v >= 1 && v <= 20)} title="El d20 pasa a valer eso (Presagio)">Cambiar</button>
              </form>
            </>
          )}
        </div>
      )}
    </span>
  );
}

/** Escape cierra el panel solo mientras está abierto (la pila de useEscape es de toda la app). */
function CerrarConEscape({ onCerrar }: { onCerrar: () => void }) {
  useEscape(onCerrar);
  return null;
}

/**
 * Usar un atajo (domain/atajosTirada.ts): tira sus dados en la mesa con el estilo de quien lo usa y, cuando paran,
 * manda el ajuste con lo que salió; sin dados (Duelista defensivo), al momento. Lo usan el registro, la ventana del
 * golpe y la salvación fallada.
 */
export function useTirarAtajo() {
  const { estado, lanzarDados } = useCofre();
  return (x: Atajo, enviar: (ajuste: AjusteTirada, n: number) => void) => {
    if (!x.seleccion) { enviar(x.ajuste(0), 0); return; }
    const pj = estado.personajes.find((p) => p.id === x.uso.personajeId);
    const d = crearTirada({ quien: x.uso.personajeId, nombre: pj ? primerNombre(pj.nombre) : 'DM', estilo: estiloDe(pj), seleccion: x.seleccion, modificador: 0, motivo: `${x.nombre} · ajuste`, sinCritico: true });
    lanzarDados(d);
    void esperarTirada(d.id).then(() => enviar(x.ajuste(total(d)), total(d)));
  };
}
