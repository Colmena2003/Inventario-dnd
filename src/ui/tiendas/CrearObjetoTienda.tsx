// Crear un objeto nuevo para vender en una tienda con EL editor completo de objetos (EditorObjeto.tsx, en modo ficha):
// daño, propiedades, cargas, rareza, descripción, icono… y, al final, lo de la tienda: si la party lo ve en la
// Biblioteca o es secreto (y entonces solo va a la trastienda), dónde va, precio (el sugerido si no se pone) y existencias.
//
//   · Desde el editor de tiendas (CrearTienda.tsx), con `onCreado`: devuelve el artículo y la ficha, y el editor los
//     guarda con la tienda al pulsar «Guardar» (cerrar sin guardar no deja nada a medias en la Biblioteca).
//   · Desde una tienda ya guardada (el escaparate del Máster), con `tienda`: crea la ficha y guarda la tienda él mismo.
import { lazy, Suspense, useState } from 'react';
import { accionesObjetoEnTienda, articuloNuevo, datosParaTienda, type SitioLinea } from '../../domain/tiendaEditor';
import { precioSugeridoPo, type Articulo, type Tienda } from '../../domain/tiendas';
import { nuevoId } from '../../domain/reglas';
import type { DatosFicha, Objeto } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { useAvisar } from '../avisos';
import { Capa } from '../Capa';
import { Campo, Numero, Seccion } from '../camposEditor';
import { ValorPo } from '../Dinero';

const Editor = lazy(() => import('../EditorObjeto').then((m) => ({ default: m.Editor })));

/** Lo que sale al crear: el artículo a la venta (con su sitio) y la ficha de la Biblioteca de la que sale. */
export interface ObjetoCreado {
  articulo: Articulo & SitioLinea;
  ficha: { id: string; datos: DatosFicha; aLaVista: boolean };
}

export function CrearObjetoTienda({ nombre, tienda, onCreado, onCerrar }: {
  /** El nombre con el que empieza (lo que se estaba buscando). */
  nombre?: string;
  /** Sin `onCreado`: la tienda (ya guardada) donde se pone a la venta, guardándola en el acto. */
  tienda?: Tienda;
  /** Quien lo abre se queda con lo creado; devuelve por qué no se puede, o nada. */
  onCreado?: (r: ObjetoCreado) => string | null | void;
  onCerrar: () => void;
}) {
  const { estado, hacerBiblioteca, hacerTiendas } = useCofre();
  const avisar = useAvisar();
  const [aLaVista, setALaVista] = useState(true);
  const [dentro, setDentro] = useState(false);
  const [precio, setPrecio] = useState<number | undefined>();
  const [quedan, setQuedan] = useState<number | undefined>();

  const onGuardar = (o: Objeto): string | null => {
    const r = datosParaTienda(o);
    if (!r.ok) return r.motivo;
    const para = { datos: r.datos, aLaVista, dentro, precioPo: precio, quedan };
    const ids = { fichaId: nuevoId('f'), articuloId: crypto.randomUUID() };
    if (onCreado) {
      const m = onCreado({ articulo: articuloNuevo(para, ids.fichaId, ids.articuloId), ficha: { id: ids.fichaId, datos: r.datos, aLaVista } });
      if (m) return m;
    } else if (tienda) {
      const { biblioteca, tienda: accion } = accionesObjetoEnTienda(estado.tiendas ?? [], tienda, para, ids);
      const m = hacerBiblioteca(biblioteca) ?? hacerTiendas(accion);
      if (m) return m;
      avisar(`${r.datos.nombre}: a la venta en ${tienda.nombre}`);
    }
    onCerrar();
    return null;
  };

  const extra = (o: Objeto) => {
    const sugerido = precioSugeridoPo(o);
    return (
      <Seccion titulo="En la tienda" nota="Se guarda en tu Biblioteca y se pone a la venta. Lo secreto no sale en la Biblioteca de la party y solo puede ir a la trastienda.">
        <div className="campo" style={{ gridColumn: 'span 4' }}>
          <span className="k">En la Biblioteca</span>
          <div className="chips" role="radiogroup" aria-label="¿A la vista o secreto?">
            <button type="button" role="radio" aria-checked={aLaVista} className={`chip ${aLaVista ? 'on' : ''}`} onClick={() => setALaVista(true)}>A la vista</button>
            <button type="button" role="radio" aria-checked={!aLaVista} className={`chip ${!aLaVista ? 'on' : ''}`} onClick={() => setALaVista(false)}>Secreto · solo trastienda</button>
          </div>
        </div>
        <div className="campo" style={{ gridColumn: 'span 4' }}>
          <span className="k">Dónde</span>
          <div className="chips" role="radiogroup" aria-label="Dónde va">
            <button type="button" role="radio" aria-checked={aLaVista && !dentro} disabled={!aLaVista} className={`chip ${aLaVista && !dentro ? 'on' : ''}`} onClick={() => setDentro(false)}>Estantería</button>
            <button type="button" role="radio" aria-checked={!aLaVista || dentro} className={`chip ${!aLaVista || dentro ? 'on' : ''}`} onClick={() => setDentro(true)}>Trastienda</button>
          </div>
        </div>
        <Campo label="Precio (po)" ancho={2} ayuda={precio == null ? undefined : 'Vacío: el sugerido'}>
          <Numero valor={precio} min={0} paso={0.1} vacio={`${sugerido} · sugerido`} onCambio={(n) => setPrecio(n == null ? undefined : Math.max(0, n))} />
        </Campo>
        <div className="campo tn-obj-sugerido" style={{ gridColumn: 'span 2' }}>
          <span className="k">Sugerido</span>
          <span><ValorPo po={sugerido} vacio="Gratis" /></span>
        </div>
        <Campo label="Existencias" ancho={2} ayuda="Vacío: sin límite">
          <Numero valor={quedan} min={0} vacio="sin límite" onCambio={(n) => setQuedan(n == null ? undefined : Math.max(0, Math.floor(n)))} />
        </Campo>
      </Seccion>
    );
  };

  return (
    <Capa>
      {/* Por encima del editor de tiendas (tiendas.css: .tn-obj-capa) */}
      <div className="tn-obj-capa">
        <Suspense fallback={null}>
          <Editor
            peticion={{ ficha: { titulo: tienda ? `Objeto nuevo para ${tienda.nombre}` : 'Objeto nuevo para la tienda', nombre, extra, textoGuardar: 'Crear y poner a la venta', onGuardar } }}
            onCerrar={onCerrar}
            onAviso={avisar}
          />
        </Suspense>
      </div>
    </Capa>
  );
}
