// Si algo falla al pintar, React desmonta toda la página y se queda en blanco (los «pantallazos» del 2026-12-01). Esta
// barrera recoge el fallo de lo que envuelve, lo apunta en la consola y enseña un aviso con «Volver a intentarlo»: el
// resto de la app (y la partida, que está guardada) sigue en pie. Va alrededor de toda la app y de cada parte de la Mesa.

import { Component, type ErrorInfo, type ReactNode } from 'react';
import { esFalloDeCarga, recargarPorVersion } from './versionNueva';

interface Props {
  /** Qué parte es, para el aviso («el tablero», «las escenas»…). */
  donde: string;
  children: ReactNode;
  /** Cambia (otra pestaña, otra escena…) y la barrera vuelve a probar sola. */
  clave?: unknown;
  /** Un aviso pequeño, para los cajones y paneles; sin él, ocupa todo el hueco. */
  compacta?: boolean;
}

interface Estado { fallo: Error | null; clave: unknown }

export class BarreraErrores extends Component<Props, Estado> {
  state: Estado = { fallo: null, clave: this.props.clave };

  static getDerivedStateFromError(fallo: Error): Partial<Estado> {
    return { fallo };
  }

  static getDerivedStateFromProps(p: Props, s: Estado): Partial<Estado> | null {
    return p.clave !== s.clave ? { fallo: null, clave: p.clave } : null;
  }

  componentDidCatch(fallo: Error, info: ErrorInfo) {
    console.error(`[${this.props.donde}] falló al pintarse`, fallo, info.componentStack);
    // Una parte que no se pudo traer (versión nueva publicada): se recarga sola, como mucho una vez por minuto
    if (esFalloDeCarga(fallo)) recargarPorVersion();
  }

  render() {
    const { fallo } = this.state;
    if (!fallo) return this.props.children;
    return (
      <div className={`barrera-errores ${this.props.compacta ? 'compacta' : ''}`} role="alert">
        <span className="mesa-eyebrow">Algo se ha torcido</span>
        <h2>No se pudo mostrar {this.props.donde}</h2>
        <p>{esFalloDeCarga(fallo)
          ? 'Hay una versión nueva de la web o se ha cortado la conexión. Recarga la página: la partida está a salvo.'
          : 'La partida está a salvo. Prueba otra vez; si vuelve a pasar, dile al Máster qué tocaste.'}</p>
        <code>{fallo.message}</code>
        <div className="barrera-botones">
          {/* Un trozo que no se bajó no se vuelve a pedir (React guarda el fallo): ahí solo vale recargar */}
          {!esFalloDeCarga(fallo) && <button type="button" className="btn pri peq" onClick={() => this.setState({ fallo: null })}>Volver a intentarlo</button>}
          {(!this.props.compacta || esFalloDeCarga(fallo)) && <button type="button" className="btn sec peq" onClick={() => window.location.reload()}>Recargar la página</button>}
        </div>
      </div>
    );
  }
}
