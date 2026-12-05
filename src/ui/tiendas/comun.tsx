// Piezas de la tienda (C-7, tercera vuelta): la carta de un objeto, la ficha que se abre al lado (la misma ficha de
// objeto del cofre, `Datos` de DetalleObjeto.tsx, más la comparación con lo equipado), el contador de cantidad y el
// precio con sus monedas.
import type { ReactNode } from 'react';
import { comparar, type FilaComparacion } from '../../domain/tiendas';
import { CLASE_RAREZA, capital, fmtKg, NOMBRE_RANURA } from '../../domain/reglas';
import type { DatosFicha, Estado, Objeto, Personaje, TipoRanura } from '../../domain/tipos';
import { Datos } from '../DetalleObjeto';
import { Precio } from '../Dinero';
import { claseDe, UI } from '../iconos';
import { Icono, ImagenObjeto } from '../piezas';

export const primero = (n?: string) => n?.split(' ')[0] ?? 'Alguien';

/** Un precio en pc con sus monedas; con `antes`, el de lista tachado si hay rebaja. */
export function Cifra({ pc, antes, tam = 16 }: { pc: number; antes?: number; tam?: number }) {
  return (
    <span className="ti-cifra">
      {antes != null && antes > pc && <s className="ti-cifra-antes"><Precio pc={antes} tam={tam - 4} /></s>}
      <Precio pc={Math.abs(pc)} tam={tam} />
    </span>
  );
}

/** − n + sin pasar de los límites. */
export function Cantidad({ n, max, min = 0, onCambio, etiqueta }: { n: number; max?: number; min?: number; onCambio: (n: number) => void; etiqueta: string }) {
  return (
    <span className="ti-cant" role="group" aria-label={`Cantidad de ${etiqueta}`}>
      <button type="button" className="ti-cant-b" aria-label={`Uno menos de ${etiqueta}`} disabled={n <= min} onClick={() => onCambio(Math.max(min, n - 1))}><Icono d={UI.menos} size={12} /></button>
      <output aria-live="polite">{n}</output>
      <button type="button" className="ti-cant-b" aria-label={`Uno más de ${etiqueta}`} disabled={max != null && n >= max} onClick={() => onCambio(max != null ? Math.min(max, n + 1) : n + 1)}><Icono d={UI.mas} size={12} /></button>
    </span>
  );
}

/** La carta de un objeto en el escaparate o en el inventario: la ilustración manda. */
export function CartaObjeto({ datos, precio, cantidad, sello, apagado, elegido, enCesta, onClick, children }: {
  datos: Partial<DatosFicha>; precio?: ReactNode; cantidad?: ReactNode; sello?: string; apagado?: boolean; elegido?: boolean; enCesta?: number;
  onClick: () => void; children?: ReactNode;
}) {
  const rz = datos.rareza ?? 'común';
  return (
    <div className={`ti-obj ${CLASE_RAREZA[rz]} ${apagado ? 'apagado' : ''} ${elegido ? 'elegido' : ''}`}>
      <button type="button" className="ti-obj-btn" aria-pressed={elegido} onClick={onClick}>
        <span className={`ti-obj-arte ${datos.imagenUrl ? 'con-imagen' : ''}`}><ImagenObjeto o={datos} alt="" /></span>
        {datos.requiereSintonizacion && <span className="ti-obj-sint" title="Requiere sintonización" />}
        {cantidad != null && <span className="ti-obj-stock">{cantidad}</span>}
        {!!enCesta && <span className="ti-obj-cesta" title="En la cesta">{enCesta}</span>}
        {sello && <span className="ti-obj-sello">{sello}</span>}
        <span className="ti-obj-pie">
          <span className="ti-obj-nombre">{datos.nombre}</span>
          <span className="ti-obj-sub"><span className="ti-obj-rz">{capital(rz)}</span> · {claseDe(datos)}</span>
          {precio != null && <span className="ti-obj-precio">{precio}</span>}
        </span>
      </button>
      {children}
    </div>
  );
}

/** Lo que lleva equipado ese personaje en la ranura de este objeto (las dos si son anillos o armas). */
export function equipadoComo(e: Estado, pj: Personaje | undefined, d: Partial<DatosFicha>): Objeto[] {
  if (!pj) return [];
  const ranura = (d.ranuraEquipo ?? (d.armadura ? (d.tipo === 'escudo' ? 'cuerpoACuerpo' : 'armadura') : d.dado ? 'cuerpoACuerpo' : undefined)) as TipoRanura | undefined;
  if (!ranura) return [];
  return e.objetos.filter((o) => o.propietario.tipo === 'personaje' && o.propietario.id === pj.id && o.equipadoEn?.ranura === ranura);
}

function Diferencia({ f }: { f: FilaComparacion }) {
  const fmt = (n: number | null) => (n == null ? '—' : f.etiqueta === 'Rareza' ? ['Común', 'P. común', 'Raro', 'Muy raro', 'Legend.', 'Artef.'][n] : f.unidad === 'kg' ? `${fmtKg(n)} kg` : `${Math.round(n * 10) / 10}`);
  const d = f.nuevo != null && f.actual != null ? f.nuevo - f.actual : null;
  const mejor = d == null || d === 0 ? '' : (d > 0) === f.mas ? 'mejor' : 'peor';
  return (
    <div className={`ti-cmp-fila ${mejor}`}>
      <span className="ti-cmp-k">{f.etiqueta}</span>
      <span className="ti-cmp-v">{fmt(f.actual)}</span>
      <Icono d={UI.flecha} size={12} className="ti-cmp-fl" />
      <span className="ti-cmp-v nuevo">{fmt(f.nuevo)}</span>
      <span className="ti-cmp-d">{d == null || d === 0 ? '' : `${d > 0 ? '▲' : '▼'} ${f.etiqueta === 'Rareza' ? '' : Math.round(Math.abs(d) * 10) / 10}`}</span>
    </div>
  );
}

/** La ficha del objeto elegido, al lado del escaparate: la del cofre y, si se equipa, cómo queda frente a lo que lleva. */
export function FichaObjetoTienda({ e, datos, pj, cabecera, children }: { e: Estado; datos: Partial<DatosFicha>; pj?: Personaje; cabecera?: ReactNode; children?: ReactNode }) {
  const puestos = equipadoComo(e, pj, datos);
  const equipable = !!(datos.ranuraEquipo || datos.armadura || datos.dado);
  return (
    <article className={`ti-ficha ${CLASE_RAREZA[datos.rareza ?? 'común']}`} aria-label={`Ficha de ${datos.nombre}`}>
      <div className={`ti-ficha-arte ${datos.imagenUrl ? 'con-imagen' : ''}`}><ImagenObjeto o={datos} alt={datos.nombre} /></div>
      {cabecera}
      <div className="ti-ficha-datos vo"><Datos datos={datos as Partial<Objeto>} /></div>
      {pj && equipable && (
        <section className="ti-cmp" aria-label="Comparar con lo equipado">
          <h3 className="ti-sec">Frente a lo que lleva {primero(pj.nombre)}</h3>
          {puestos.length === 0
            ? (<><p className="ti-cmp-nada">No lleva nada en {datos.ranuraEquipo ? NOMBRE_RANURA[datos.ranuraEquipo].toLowerCase() : 'esa ranura'}.</p>{comparar(datos as Partial<Objeto>, undefined).filter((f) => f.etiqueta !== 'Rareza').map((f) => <Diferencia key={f.etiqueta} f={f} />)}</>)
            : puestos.map((o) => (
              <div key={o.id} className="ti-cmp-bloque">
                <p className="ti-cmp-con">Con <b className={CLASE_RAREZA[o.rareza]}>{o.nombre}</b></p>
                {comparar(datos as Partial<Objeto>, o).map((f) => <Diferencia key={f.etiqueta} f={f} />)}
              </div>
            ))}
        </section>
      )}
      {children}
    </article>
  );
}
