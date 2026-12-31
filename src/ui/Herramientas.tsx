// Elegir las herramientas de una campaña (domain/herramientas.ts): al crearla (Inicio.tsx) y en Ajustes › Datos
// de la campaña (Campana.tsx). Cada herramienta es una carta con su icono, para qué sirve y qué trae; apagada
// se apaga también la carta y cuenta qué desaparece. Arriba, plantillas para no ir una a una.

import type { CSSProperties } from 'react';
import {
  cuantasActivas, cuantasDisponibles, defHerramienta, GRUPOS, HERRAMIENTAS, plantillaDe, PLANTILLAS, seleccionDePlantilla,
  type DefHerramienta, type IdHerramienta, type SeleccionHerramientas,
} from '../domain/herramientas';
import { ICONOS, UI } from './iconos';
import { DADOS, JUEGO } from './iconosJuego';
import { BRUJULA } from './atlas/iconosAtlas';
import { Icono } from './piezas';

/** Icono y color de cada herramienta: los mismos en las cartas, la vista previa de la campaña y los ajustes. */
export const ASPECTO: Record<IdHerramienta, { d: string; color: string }> = {
  estadisticas: { d: UI.estadisticas, color: '#6fb0ff' },
  creador: { d: UI.persona, color: '#e2b86a' },
  compendio: { d: ICONOS.book, color: '#c79bff' },
  lanzamientos: { d: UI.rayo, color: '#b874ff' },
  automatizacion: { d: UI.engranaje, color: '#7fd1a8' },
  hambre: { d: UI.despensa, color: '#e39a4f' },
  carga: { d: UI.peso, color: '#c9a65a' },
  biblioteca: { d: UI.biblioteca, color: '#b98cff' },
  bestiario: { d: UI.calavera, color: '#ec5a63' },
  diario: { d: ICONOS.scroll, color: '#d8c38f' },
  recursos: { d: UI.mapa, color: '#8fc3a6' },
  pnj: { d: UI.persona, color: '#d79a6a' },
  tablero: { d: UI.tablero, color: '#c9a45c' },
  atlas: { d: BRUJULA, color: '#c8b27a' },
  tiendas: { d: UI.cofre, color: '#d9b05a' },
  cofres: { d: JUEGO.cofre, color: '#c99a4b' },
  investigacion: { d: UI.lupa, color: '#b4573f' },
  crafteo: { d: UI.engranaje, color: '#a59a86' },
  dados: { d: DADOS.d20, color: '#6ad37a' },
  registro: { d: UI.menu, color: '#4fbfd2' },
  musica: { d: UI.musica, color: '#d6a35c' },
  peso: { d: ICONOS.bag, color: '#d3b27c' },
};

/** El icono de una herramienta. */
export function IconoHerr({ id, size, style }: { id: IdHerramienta; size: number; style?: CSSProperties }) {
  return <Icono d={ASPECTO[id].d} size={size} style={style} />;
}

export function SelectorHerramientas({ valor, onCambio, soloLectura }: {
  valor: SeleccionHerramientas;
  onCambio: (v: SeleccionHerramientas) => void;
  soloLectura?: boolean;
}) {
  const plantilla = plantillaDe(valor);
  const n = cuantasActivas(valor);
  return (
    <div className={`herr ${soloLectura ? 'solo-lectura' : ''}`}>
      <div className="herr-cab">
        <div className="herr-plantillas" role="radiogroup" aria-label="Plantillas de herramientas">
          {PLANTILLAS.map((p) => (
            <button
              key={p.id} type="button" role="radio" aria-checked={plantilla === p.id} disabled={soloLectura}
              className={`herr-plantilla ${plantilla === p.id ? 'on' : ''}`} onClick={() => onCambio(seleccionDePlantilla(p.id))}
            >
              <b>{p.nombre}</b>
              <small>{p.lema}</small>
              <span className="herr-plantilla-iconos" aria-hidden="true">
                {p.activas.map((id) => <IconoHerr key={id} id={id} size={14} style={{ color: ASPECTO[id].color }} />)}
              </span>
            </button>
          ))}
          <span className={`herr-plantilla medida ${plantilla ? '' : 'on'}`} aria-hidden={!!plantilla}>
            <b>A medida</b>
            <small>{plantilla ? 'Toca cualquier carta para ajustarla' : 'Tu propia combinación'}</small>
          </span>
        </div>
        <div className="herr-contador" aria-live="polite">
          <span className="herr-anillo" style={{ '--p': n / cuantasDisponibles } as CSSProperties}><b>{n}</b></span>
          <span>de {cuantasDisponibles}<br />activas</span>
        </div>
      </div>

      {GRUPOS.map((g) => (
        <section key={g.id} className="herr-grupo" aria-label={g.nombre}>
          <header>
            <h3>{g.nombre}</h3>
            <span>{g.lema}</span>
          </header>
          <div className="herr-cartas">
            {g.id === 'personajes' && <CartaInventario />}
            {HERRAMIENTAS.filter((h) => h.grupo === g.id).map((h) => (
              <CartaHerramienta key={h.id} h={h} on={valor[h.id]} falta={h.requiere && !valor[h.requiere] ? defHerramienta(h.requiere).nombre : undefined} soloLectura={soloLectura} onAlternar={() => onCambio({ ...valor, [h.id]: !valor[h.id] })} />
            ))}
          </div>
        </section>
      ))}

      <p className="herr-nota">
        <Icono d={UI.alerta} size={15} />
        Apagar una herramienta no borra nada: si la vuelves a encender, está todo como lo dejasteis. Lo que elijas lo ve toda la mesa.
      </p>
    </div>
  );
}

/** El inventario no se apaga: es el cofre. */
function CartaInventario() {
  return (
    <div className="herr-carta on fija" style={{ '--hc': '#d8bf86' } as CSSProperties}>
      <span className="herr-medallon"><Icono d={UI.grupal} size={26} /></span>
      <span className="herr-estado"><Icono d={UI.check} size={12} />Siempre</span>
      <b className="herr-nombre">Inventario de la party</b>
      <span className="herr-lema">El corazón del cofre: grupal e individual</span>
      <ul><li>Mochilas, bolsas y equipo</li><li>Arrastrar objetos entre personajes</li></ul>
    </div>
  );
}

function CartaHerramienta({ h, on: elegida, falta, soloLectura, onAlternar }: { h: DefHerramienta; on: boolean; /** La que necesita y está apagada. */ falta?: string; soloLectura?: boolean; onAlternar: () => void }) {
  const a = ASPECTO[h.id];
  const on = elegida && !falta;
  const estilo = { '--hc': a.color } as CSSProperties;
  if (h.pronto) {
    return (
      <div className="herr-carta herr-pronto" style={estilo} title={h.sinElla}>
        <span className="herr-medallon"><IconoHerr id={h.id} size={26} /></span>
        <span className="herr-estado">Próximamente</span>
        <b className="herr-nombre">{h.nombre}</b>
        <span className="herr-lema">{h.lema}</span>
        <ul>{h.incluye.map((x) => <li key={x}>{x}</li>)}</ul>
      </div>
    );
  }
  return (
    <button
      type="button" role="switch" aria-checked={on} disabled={soloLectura || !!falta} className={`herr-carta ${on ? 'on' : 'off'}`} style={estilo}
      onClick={onAlternar} aria-label={`${h.nombre}: ${h.lema}`}
    >
      <span className="herr-medallon"><IconoHerr id={h.id} size={26} /></span>
      <span className="herr-interruptor" aria-hidden="true"><i /></span>
      <b className="herr-nombre">{h.nombre}</b>
      <span className="herr-lema">{h.lema}</span>
      {falta ? (
        <span className="herr-sin">Necesita «{falta}» encendida.</span>
      ) : on ? (
        <ul>{h.incluye.map((x) => <li key={x}>{x}</li>)}</ul>
      ) : (
        <span className="herr-sin">{h.sinElla}</span>
      )}
    </button>
  );
}

/** Fila de iconos de las herramientas encendidas (vista previa de la campaña y menú de ajustes). */
export function IconosHerramientas({ sel, size = 16 }: { sel: SeleccionHerramientas; size?: number }) {
  return (
    <span className="herr-iconos">
      {HERRAMIENTAS.filter((h) => !h.pronto).map((h) => (
        <span key={h.id} className={sel[h.id] ? 'on' : 'off'} title={`${h.nombre}${sel[h.id] ? '' : ' (apagada)'}`} style={{ '--hc': ASPECTO[h.id].color } as CSSProperties}>
          <IconoHerr id={h.id} size={size} />
        </span>
      ))}
    </span>
  );
}
