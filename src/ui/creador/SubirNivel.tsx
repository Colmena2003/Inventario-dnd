// Subir de nivel con el compendio: se elige la clase (la suya o una nueva, multiclase), los PV del dado de golpe y
// lo que pida ese nivel (subclase, mejora o dote, opciones de clase, conjuros). Usa el mismo motor que el creador.

import { useMemo, useState } from 'react';
import { faltaEnNivel, gananciaDeNivel, clasesParaSubir, type DecisionesNivel } from '../../domain/progresion';
import { claseDelCompendio } from '../../domain/subclases';
import { hoja } from '../../domain/hoja';
import { conSigno, nivelTotal } from '../../domain/reglas';
import type { Personaje } from '../../domain/tipos';
import { useCofre } from '../../store/cofre';
import { Emblema } from '../CompendioClases';
import { useEscape } from '../Dialogos';
import { Numero } from '../camposEditor';
import { UI } from '../iconos';
import { Esquinas, Icono } from '../piezas';
import { Bloque, DecisionesDeNivel, ElegirConjuros, useCatalogo } from './piezasCreador';
import { crearPersonajeGuiado as crearGuiado } from '../../domain/creador';
import { subirNivel as subirNivelMotor } from '../../domain/progresion';
import { registrarMotorCreador } from '../../store/motorCreador';

// El store usa el motor del creador desde aquí, para que no vaya en el paquete principal (store/motorCreador.ts)
registrarMotorCreador({ crearPersonajeGuiado: crearGuiado, subirNivel: subirNivelMotor });

type ModoPv = 'fijo' | 'tirar' | 'mano';

export function SubirNivel({ p, onCerrar, onAviso }: { p: Personaje; onCerrar: () => void; onAviso: (t: string, error?: boolean) => void }) {
  const { estado, subirNivel } = useCofre();
  // El modificador de CON de la hoja, con la raza, los objetos y las dotes
  const modCon = hoja(estado, p).mod.con;
  const cat = useCatalogo(p);
  useEscape(onCerrar);
  const opciones = useMemo(() => (cat ? clasesParaSubir(cat, p) : []), [cat, p]);
  const [claseId, setClaseId] = useState<string | null>(null);
  const [multi, setMulti] = useState(false);
  const [d, setD] = useState<DecisionesNivel>({});
  const [modoPv, setModoPv] = useState<ModoPv>('fijo');
  const [error, setError] = useState<string | null>(null);

  const propias = opciones.filter((x) => !x.nueva);
  const elegida = opciones.find((x) => x.clase.id === claseId) ?? propias[0];
  const g = elegida && gananciaDeNivel(elegida.clase, elegida.nivel, p, d.subclaseId);
  const falta = cat && g ? faltaEnNivel(cat, g, d, p) : [];
  const total = nivelTotal(p);
  const conMod = (n: number) => Math.max(1, n + modCon);
  // Rasgos o clases escritos a mano que no están en el compendio: no se pueden subir desde aquí
  const sinCompendio = cat ? p.clases.filter((c) => !claseDelCompendio(cat.clases, c.clase, cat.edicion)) : [];

  const elegir = (id: string) => { setClaseId(id); setD({}); setModoPv('fijo'); setError(null); };
  const subir = () => {
    if (!cat || !elegida) return;
    const m = subirNivel(p.id, cat, elegida.clase.id, d);
    if (m) { setError(m); return; }
    onAviso(`${p.nombre} sube a nivel ${total + 1} (${elegida.clase.nombre} ${elegida.nivel})`);
    onCerrar();
  };

  return (
    <>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="sn-t" className="panel editor creador subir-nivel">
        <Esquinas />
        <header className="ed-cab">
          <h2 id="sn-t">Subir de nivel</h2>
          <span className="ed-paso">{p.nombre} · nivel {total} → {total + 1}</span>
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </header>
        {!cat ? <p className="cr-cargando">Abriendo el compendio…</p> : total >= 20 ? <p className="cr-nota">{p.nombre} ya es nivel 20.</p> : (
          <div className="cr-paso sn-cuerpo">
            {!!sinCompendio.length && <p className="cr-aviso">{sinCompendio.map((c) => c.clase).join(', ')} no está en el compendio de esta edición: esa clase se sube a mano en la ficha.</p>}
            <Bloque titulo="Clase">
              <div className="cr-clases">
                {(multi ? opciones : propias).map((x) => (
                  <button key={x.clase.id} type="button" aria-pressed={x === elegida} className={`cr-clase ${x === elegida ? 'on' : ''}`} onClick={() => elegir(x.clase.id)}>
                    <Emblema x={x.clase} tam={40} />
                    <b>{x.clase.nombre} {x.nivel}</b>
                    <small>{x.nueva ? 'Multiclase' : `d${x.clase.dadoGolpe}`}</small>
                  </button>
                ))}
              </div>
              <label className="check"><input type="checkbox" checked={multi} onChange={(e) => setMulti(e.target.checked)} />Multiclase: subir en otra clase</label>
              {multi && elegida?.nueva && elegida.clase.multiclase && <p className="cr-nota">Para multiclasear en {elegida.clase.nombre} el manual pide {elegida.clase.multiclase}.</p>}
            </Bloque>
            {g && elegida && (
              <>
                <Bloque titulo="Puntos de golpe" ok={d.pv == null || (d.pv >= 1 && d.pv <= g.pvDado)}>
                  <div className="cr-metodos">
                    <button type="button" aria-pressed={modoPv === 'fijo'} className={`cr-metodo ${modoPv === 'fijo' ? 'on' : ''}`} onClick={() => { setModoPv('fijo'); setD({ ...d, pv: undefined }); }}>
                      <b>Valor fijo</b><small>{g.pvFijo} {conSigno(modCon)} CON = {conMod(g.pvFijo)} PV</small>
                    </button>
                    <button type="button" aria-pressed={modoPv === 'tirar'} className={`cr-metodo ${modoPv === 'tirar' ? 'on' : ''}`} onClick={() => { setModoPv('tirar'); setD({ ...d, pv: 1 + Math.floor(Math.random() * g.pvDado) }); }}>
                      <b>Tirar d{g.pvDado}</b><small>{modoPv === 'tirar' && d.pv ? `Ha salido ${d.pv}: ${conMod(d.pv)} PV` : 'Pulsa para tirar'}</small>
                    </button>
                    <button type="button" aria-pressed={modoPv === 'mano'} className={`cr-metodo ${modoPv === 'mano' ? 'on' : ''}`} onClick={() => setModoPv('mano')}>
                      <b>A mano</b><small>Lo que salió en tus dados</small>
                    </button>
                  </div>
                  {modoPv === 'mano' && <label className="cr-oro">Resultado del d{g.pvDado} <Numero valor={d.pv} min={1} max={g.pvDado} onCambio={(pv) => setD({ ...d, pv })} /></label>}
                </Bloque>
                {(g.rasgos.length > 0 || g.rasgosSubclase.length > 0) && (
                  <Bloque titulo="Rasgos nuevos" nota="Se añaden solos a la ficha.">
                    <ul className="sn-rasgos">{[...g.rasgos, ...g.rasgosSubclase].map((r) => <li key={r.nombre}><b>{r.nombre}</b> <span>{r.descripcion.slice(0, 220)}{r.descripcion.length > 220 ? '…' : ''}</span></li>)}</ul>
                  </Bloque>
                )}
                <DecisionesDeNivel cat={cat} g={g} d={d} antes={p} onCambio={(x) => { setError(null); setD(x); }} />
                {g.conjuros && (
                  <ElegirConjuros
                    cat={cat} clase={elegida.clase.nombre} gc={g.conjuros} valor={d.conjuros}
                    yaTiene={(p.habilidades ?? []).map((h) => h.compendioId).filter((x): x is string => !!x)}
                    onCambio={(conjuros) => setD({ ...d, conjuros })}
                  />
                )}
              </>
            )}
          </div>
        )}
        <footer className="ed-pie">
          {(error || falta[0]) && <span className="ed-error" role="alert">{error ?? falta[0]}</span>}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" disabled={!g || falta.length > 0} onClick={subir}>Subir a nivel {total + 1}</button>
        </footer>
      </section>
    </>
  );
}
