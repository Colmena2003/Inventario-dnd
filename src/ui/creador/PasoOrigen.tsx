// Etapa «Origen»: quién es (nombre, aspecto, color) y de dónde viene, con dos subpestañas, Raza (Especie en 2024) y
// Trasfondo. Cada una es una galería de cartas con, al lado, todo lo que da lo elegido: competencias, velocidad,
// sentidos, rasgos, y en 2024 la mejora de características y la dote de origen del trasfondo.

import { useMemo, useState } from 'react';
import { NOMBRE_HAB } from '../../domain/catalogo';
import type { EntradaRaza } from '../../domain/compendio';
import { elegidoDe } from '../../domain/creador';
import { EleccionDeEntrada, FichaEntrada, Galeria, Rasgo, partirRasgos, type Carta, type PropsPaso } from './piezasCreador';

/** La raza en la galería: las subrazas de 2014 se agrupan bajo su raza y los linajes de 2024 bajo su especie. */
const cartaRaza = (r: EntradaRaza): Carta => ({
  id: r.id, nombre: r.nombre, icono: r.iconoUrl, grupo: r.padre ?? r.nombre.replace(/ \(.*\)$/, ''),
  sub: `${r.velocidad} pies · ${r.tamano}`, etiqueta: r.fuente,
});

export function PasoOrigen({ b, cat, cambiar, falta }: PropsPaso) {
  const el = elegidoDe(b, cat);
  const [sub, setSub] = useState<'raza' | 'trasfondo'>(() => (b.razaId && !b.trasfondoId ? 'trasfondo' : 'raza'));
  const especie = cat.edicion === '2024' ? 'Especie' : 'Raza';
  const razas = useMemo(() => [...cat.razas].sort((a, c) => cartaRaza(a).grupo!.localeCompare(cartaRaza(c).grupo!, 'en') || a.nombre.localeCompare(c.nombre, 'en')).map(cartaRaza), [cat]);
  const trasfondos = useMemo<Carta[]>(() => [...cat.trasfondos].sort((a, c) => a.nombre.localeCompare(c.nombre, 'en')).map((t) => ({
    id: t.id, nombre: t.nombre, icono: t.iconoUrl, sub: t.dote?.nombre ?? t.habilidades.map((h) => NOMBRE_HAB[h]).join(', '), etiqueta: t.fuente,
  })), [cat]);
  const faltaRaza = falta.origen.find((t) => /^Elige una (raza|especie)/.test(t) || (el.raza && t.startsWith(`${el.raza.nombre}:`)));
  const faltaTras = falta.origen.find((t) => t === 'Elige un trasfondo' || (el.trasfondo && t.startsWith(`${el.trasfondo.nombre}:`)) || (el.dote && t.startsWith(`${el.dote.nombre}:`)));
  const faltaNombre = falta.origen.find((t) => /nombre/i.test(t));

  return (
    <div className="cw-origen">
      <section className="cw-identidad" aria-label="Identidad">
        <label className="cw-campo grande">
          <span>Nombre</span>
          <input value={b.nombre} placeholder="Tamsin Brezo" maxLength={60} onChange={(e) => cambiar({ nombre: e.target.value })} />
          {faltaNombre && b.nombre.trim() !== '' && <small className="cw-aviso">{faltaNombre}</small>}
        </label>
        <label className="cw-campo ancho">
          <span>Aspecto y descripción física</span>
          <textarea rows={3} value={b.descripcion ?? ''} maxLength={1500} placeholder="Altura, complexión, pelo y ojos, cicatrices, cómo viste, cómo se mueve…" onChange={(e) => cambiar({ descripcion: e.target.value })} />
        </label>
        <label className="cw-campo color">
          <span>Color</span>
          <input type="color" value={b.color} onChange={(e) => cambiar({ color: e.target.value })} />
        </label>
      </section>

      <div className="cw-subtabs" role="tablist" aria-label="Origen">
        <button type="button" role="tab" aria-selected={sub === 'raza'} className={`${sub === 'raza' ? 'on' : ''} ${el.raza && !faltaRaza ? 'ok' : ''}`} onClick={() => setSub('raza')}>
          {especie}{el.raza && <small>{el.raza.nombre}</small>}{faltaRaza && <i className="cw-pendiente" title={faltaRaza}>!</i>}
        </button>
        <button type="button" role="tab" aria-selected={sub === 'trasfondo'} className={`${sub === 'trasfondo' ? 'on' : ''} ${el.trasfondo && !faltaTras ? 'ok' : ''}`} onClick={() => setSub('trasfondo')}>
          Trasfondo{el.trasfondo && <small>{el.trasfondo.nombre}</small>}{faltaTras && <i className="cw-pendiente" title={faltaTras}>!</i>}
        </button>
      </div>

      {sub === 'raza' ? (
        <Galeria
          key="raza" cartas={razas} elegido={b.razaId} onElegir={(id) => id !== b.razaId && cambiar({ razaId: id, raza: undefined })}
          detalle={(id) => {
            const r = cat.razas.find((x) => x.id === id);
            if (!r) return null;
            return (
              <FichaEntrada x={r} hijos={r.id === b.razaId && (r.eleccion || r.eligeHabilidades) ? (
                <div className="cw-tu-eleccion"><h5>Tu elección</h5><EleccionDeEntrada x={r} valor={b.raza} onCambio={(raza) => cambiar({ raza })} /></div>
              ) : null} />
            );
          }}
        />
      ) : (
        <Galeria
          key="trasfondo" cartas={trasfondos} elegido={b.trasfondoId} onElegir={(id) => id !== b.trasfondoId && cambiar({ trasfondoId: id, trasfondo: undefined, doteOrigen: undefined })}
          detalle={(id) => {
            const t = cat.trasfondos.find((x) => x.id === id);
            if (!t) return null;
            const doteDe = cat.dotes.find((d) => !!t.dote?.id && d.id === t.dote.id);
            const elegido = t.id === b.trasfondoId;
            return (
              <FichaEntrada x={t} hijos={(
                <>
                  {elegido && (t.eleccion || t.eligeHabilidades) && <div className="cw-tu-eleccion"><h5>Tu elección</h5><EleccionDeEntrada x={t} valor={b.trasfondo} onCambio={(trasfondo) => cambiar({ trasfondo })} /></div>}
                  {doteDe && (
                    <div className="cw-tu-eleccion">
                      <h5>Dote de origen: {doteDe.nombre}</h5>
                      {partirRasgos(doteDe.descripcion).map((r, i) => <Rasgo key={i} titulo={r.titulo} texto={r.texto} />)}
                      {elegido && (doteDe.eleccion || doteDe.eligeHabilidades) && <EleccionDeEntrada x={doteDe} valor={b.doteOrigen} onCambio={(doteOrigen) => cambiar({ doteOrigen })} />}
                    </div>
                  )}
                </>
              )} />
            );
          }}
        />
      )}
    </div>
  );
}
