// Un cofre a la vista sin abrir y lo que se puede hacer con él: abrirlo, con la llave o forzándolo. La usan el aviso de los
// cofres (CofresEnJuego.tsx) y el cofre puesto en el mapa (mesa/CosasMesa.tsx).
import { estadoCofre, nombrePrueba, textoCategoria, tieneLaLlave, vistaCofre, type Cofre } from '../domain/cofres';
import { useCofre } from '../store/cofre';
import { useAbrirCofre } from './abrirCofre';
import { ImagenCofre } from './ImagenCofre';

export function TarjetaCofre({ c, onHecho }: { c: Cofre; /** Ya se ha pedido abrirlo o forzarlo. */ onHecho?: () => void }) {
  const { estado } = useCofre();
  const { esDm, pjId, abrir, forzar, forzando } = useAbrirCofre();
  const puede = esDm || !!pjId;
  const est = estadoCofre(c);
  const v = vistaCofre(c);
  const conLlave = !esDm && puede && !!c.llave && tieneLaLlave(estado, c, pjId);
  const ult = c.intentos?.at(-1);
  const abre = (metodo?: 'llave') => { abrir(c, metodo); onHecho?.(); };
  return (
    <div className="co-avisa">
      <ImagenCofre v={v} size={72} className={est === 'abriendo' ? 'tiembla' : ''} titulo={textoCategoria(v)} />
      <div className="co-avisa-txt">
        <b title={c.nombre}>{c.nombre}</b>
        {textoCategoria(v) !== c.nombre && <span>{textoCategoria(v)}</span>}
        {c.cerrado && est !== 'abriendo' ? (
          <>
            <span className="co-avisa-llave">Cerrado con llave{esDm || conLlave || c.prueba ? '' : ': pídeselo al Máster'}</span>
            {conLlave && <button type="button" className="btn pri co-abrir" onClick={() => abre('llave')}>Abrir con la llave</button>}
            {!esDm && puede && c.prueba && (
              <button type="button" className="btn sec co-abrir" disabled={!!forzando} onClick={() => forzar(c)} title="Tira con tu hoja; el Máster sabe la CD">
                {forzando === c.id ? 'Tirando…' : `Forzar · ${nombrePrueba(c.prueba)}`}
              </button>
            )}
            {ult && <span className="co-avisa-intento">{ult.actor} lo intentó: <b>{ult.total}</b>{ult.exito ? '' : ', no pudo'}</span>}
            {esDm && <button type="button" className="btn sec co-abrir" onClick={() => abre()}>Abrir para todos</button>}
          </>
        ) : est === 'abriendo' ? (
          <span className="co-avisa-llave">{c.pide?.actor} lo está abriendo…</span>
        ) : puede ? (
          <button type="button" className="btn pri co-abrir" onClick={() => abre()}>{esDm ? 'Abrir para todos' : 'Abrir'}</button>
        ) : null}
      </div>
    </div>
  );
}
