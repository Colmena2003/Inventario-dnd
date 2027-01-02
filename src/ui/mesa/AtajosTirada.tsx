// Los atajos de una tirada del registro (domain/atajosTirada.ts): un botón por cada rasgo de quien mira que sirve en ella
// (Inspiración bárdica, Suerte, Palabras cortantes…), y solo si se puede usar. Sin ninguno, no pinta nada.

import { esReciente, motivoNoAjustar, type AjusteTirada } from '../../domain/ajustesTirada';
import { atajosPara, type Atajo, type UsoAtajo } from '../../domain/atajosTirada';
import { crearTirada, estiloDe, total, type Tirada } from '../../domain/dados';
import { primerNombre } from '../../domain/reglas';
import { esperarTirada } from '../../dados/espera';
import { useCofre } from '../../store/cofre';

/** `de`: quién tiró; `contra`: en el ataque de una criatura que espera, a quién va (para Suerte). */
export function AtajosTirada({ entradaId, tiradaId, t, de, contra }: { entradaId: string; tiradaId?: string; t: Tirada; de: string; contra?: string[] }) {
  const { estado, rol, hacerMesa } = useCofre();
  const tirarAtajo = useTirarAtajo();
  const pj = rol?.tipo === 'jugador' ? estado.personajes.find((p) => p.id === rol.personajeId) : undefined;
  if (!pj || t.privada || motivoNoAjustar(estado, entradaId) || !esReciente(estado, entradaId)) return null;
  const entrada = (estado.registro ?? []).find((y) => y.id === entradaId);
  const objetivos = entrada?.tipo === 'tirada' ? entrada.objetivos : undefined;
  const atajos = atajosPara(estado, pj.id, { t, de, ...(contra ? { contra } : {}), ...(objetivos?.length ? { objetivos } : {}) });
  if (!atajos.length) return null;
  const usar = (x: Atajo) => tirarAtajo(x, (ajuste, _n, uso) => hacerMesa({
    tipo: 'ajustar-tirada', entradaId, ...(tiradaId ? { tiradaId } : {}), ajuste, origen: x.nombre, autor: primerNombre(pj.nombre), atajo: uso,
  }));
  return (
    <div className="ajt">
      {atajos.map((x) => (
        <button key={x.id} type="button" className="ajt-atajo" title={x.titulo} onClick={() => usar(x)}>{x.etiqueta}</button>
      ))}
    </div>
  );
}

/**
 * Usar un atajo (domain/atajosTirada.ts): tira sus dados en la mesa con el estilo de quien lo usa y, cuando paran,
 * manda el ajuste con lo que salió; sin dados (Duelista defensivo), al momento. Lo usan el registro, la ventana del
 * golpe y la salvación fallada.
 */
export function useTirarAtajo() {
  const { estado, lanzarDados } = useCofre();
  return (x: Atajo, enviar: (ajuste: AjusteTirada, n: number, uso: UsoAtajo) => void) => {
    if (!x.seleccion) { enviar(x.ajuste(0), 0, x.uso); return; }
    const pj = estado.personajes.find((p) => p.id === x.uso.personajeId);
    const d = crearTirada({ quien: x.uso.personajeId, nombre: pj ? primerNombre(pj.nombre) : 'DM', estilo: estiloDe(pj), seleccion: x.seleccion, modificador: 0, motivo: `${x.nombre} · ajuste`, sinCritico: true });
    lanzarDados(d);
    void esperarTirada(d.id).then(() => enviar(x.ajuste(total(d), d.dados.map((y) => y.valor)), total(d), { ...x.uso, ...x.tras?.(total(d)) }));
  };
}
