// Efectos temporales en la ficha: lista con lo que queda de cada uno, botón para quitarlos, paso del tiempo
// de juego y un diálogo para aplicar conjuros o pociones habituales (o uno a mano) a uno o varios personajes.

import { useState } from 'react';
import { describirEfecto } from '../domain/describir';
import type { Duracion, EfectoTemporal, Personaje, PlantillaEfecto } from '../domain/tipos';
import { EFECTOS_COMUNES, HORA, MINUTO, RONDA, textoDuracion } from '../domain/uso';
import { soloMirar } from '../domain/roles';
import { useCofre } from '../store/cofre';
import { Capa } from './Capa';
import { useEscape } from './Dialogos';
import { CamposDuracion, Campo, EditorModificadores, Seccion } from './camposEditor';
import { UI } from './iconos';
import { iconoEfecto, IconoLinea, LINEA } from './iconosFicha';
import { Esquinas, Icono } from './piezas';
import { primerNombre } from '../domain/reglas';

const PASOS: [string, number][] = [['1 ronda', RONDA], ['1 min', MINUTO], ['10 min', 10 * MINUTO], ['1 h', HORA]];

const resumen = (ef: PlantillaEfecto) =>
  [describirEfecto(ef).join(' · '), ef.concentracion ? 'Concentración' : '', ef.origen ? `De: ${ef.origen}` : '']
    .filter(Boolean).join('\n');

export function BloqueEfectos({ p, avisar }: { p: Personaje; avisar: (texto: string, error?: boolean) => void }) {
  const { rol, quitarEfecto, pasarTiempo } = useCofre();
  const mira = soloMirar(rol);
  // null: cerrado · 'nuevo': añadir · un efecto: editarlo
  const [dialogo, setDialogo] = useState<'nuevo' | EfectoTemporal | null>(null);
  const efectos = p.efectos ?? [];

  const pasar = (t: string, s: number) => {
    const fin = pasarTiempo(s);
    avisar(fin.length ? `Pasa ${t}: se acaba ${fin.join(', ')}` : `Pasa ${t}`);
  };

  return (
    <div className="fx-seccion">
      <div className="fx-cab">
        <i />
        <h3>Efectos activos</h3>
        <div>
          <i />
          {!mira && <button type="button" className="fx-anadir" onClick={() => setDialogo('nuevo')}><IconoLinea d={LINEA.mas} />Añadir</button>}
        </div>
      </div>
      {!mira && <div className="fx-tiempo" role="group" aria-label="Pasar el tiempo de juego" title="Baja la duración de los efectos de toda la party. El hambre baja con «Pasa el tiempo» de la despensa.">
        <span>Pasa:</span>
        <div>{PASOS.map(([t, s]) => <button key={t} type="button" onClick={() => pasar(t, s)}>{t}</button>)}</div>
      </div>}
      <div className="fx-chips">
        {efectos.length === 0 && <span className="vacio">Ninguno</span>}
        {efectos.map((ef) => {
          const ic = iconoEfecto(ef.nombre);
          return (
            <span key={ef.id} className={`fx-chip fx-efecto ${ic.ambar ? 'ambar' : ''}`} title={resumen(ef)}>
              <IconoLinea d={ic.d} size={12} className="fx-chip-ic" />
              {ef.concentracion && <span className="fx-conc" aria-label="Concentración">◆</span>}
              <span className="fx-efecto-n">{ef.nombre}</span>
              <span className="fx-efecto-t">{textoDuracion(ef.duracion)}</span>
              {!mira && <><button type="button" className="fx-chip-btn" aria-label={`Editar ${ef.nombre}`} title="Editar efecto" onClick={() => setDialogo(ef)}>
                <IconoLinea d={LINEA.lapiz} size={11} />
              </button>
              <button type="button" className="fx-chip-btn" aria-label={`Quitar ${ef.nombre}`} title="Quitar efecto" onClick={() => { quitarEfecto(p.id, ef.id); avisar(`${ef.nombre}: quitado`); }}>
                <IconoLinea d={LINEA.cruz} size={12} />
              </button></>}
            </span>
          );
        })}
      </div>
      {dialogo && <DialogoEfecto key={dialogo === 'nuevo' ? 'nuevo' : dialogo.id} p={p} editando={dialogo === 'nuevo' ? undefined : dialogo} onCerrar={() => setDialogo(null)} avisar={avisar} />}
    </div>
  );
}

const DURACION_DEFECTO: Duracion = { tipo: 'tiempo', segundos: MINUTO };

/** Añade un efecto nuevo o, con `editando`, cambia ese en el personaje que lo tiene. */
function DialogoEfecto({ p, editando, onCerrar, avisar }: { p: Personaje; editando?: EfectoTemporal; onCerrar: () => void; avisar: (texto: string, error?: boolean) => void }) {
  const { estado, aplicarEfecto, editarEfecto } = useCofre();
  const [ef, setEf] = useState<PlantillaEfecto>(() => (editando ? { ...editando, modificadores: editando.modificadores.map((m) => ({ ...m })) } : { nombre: '', duracion: DURACION_DEFECTO, modificadores: [] }));
  const [quienes, setQuienes] = useState<string[]>([p.id]);
  const [error, setError] = useState<string | null>(null);
  useEscape(onCerrar);
  const cambiar = (c: Partial<PlantillaEfecto>) => { setError(null); setEf((x) => ({ ...x, ...c })); };
  const alternar = (id: string) => setQuienes((q) => (q.includes(id) ? q.filter((x) => x !== id) : [...q, id]));

  const aplicar = () => {
    if (!ef.nombre.trim()) { setError('Ponle un nombre'); return; }
    if (editando) {
      editarEfecto(p.id, editando.id, { ...ef, nombre: ef.nombre.trim() });
      avisar(`${ef.nombre.trim()} (${textoDuracion(ef.duracion)}): cambios guardados`);
      onCerrar();
      return;
    }
    if (!quienes.length) { setError('Elige a quién se aplica'); return; }
    aplicarEfecto(quienes, { ...ef, nombre: ef.nombre.trim() });
    const nombres = estado.personajes.filter((x) => quienes.includes(x.id)).map((x) => primerNombre(x.nombre));
    avisar(`${ef.nombre.trim()} (${textoDuracion(ef.duracion)}): ${nombres.join(', ')}`);
    onCerrar();
  };

  return (
    <Capa>
      <div className="velo" onClick={onCerrar} />
      <section role="dialog" aria-modal="true" aria-labelledby="ef-t" className="panel editor dialogo-efecto">
        <Esquinas />
        <header className="ed-cab">
          <h2 id="ef-t">{editando ? `Editar efecto de ${primerNombre(p.nombre)}` : 'Añadir efecto temporal'}</h2>
          <button type="button" className="ibtn" aria-label="Cerrar" onClick={onCerrar}><Icono d={UI.cruz} /></button>
        </header>
        <form className="ed-form" onSubmit={(e) => { e.preventDefault(); aplicar(); }}>
          <Seccion titulo="Habituales" nota="Elige uno para rellenar el formulario; luego puedes cambiar lo que quieras.">
            <div className="chips" style={{ gridColumn: 'span 8' }}>
              {EFECTOS_COMUNES.map((x) => (
                <button key={x.nombre} type="button" className={`chip ${ef.nombre === x.nombre ? 'on' : ''}`} title={resumen(x)} onClick={() => setEf({ ...x, modificadores: x.modificadores.map((m) => ({ ...m })) })}>
                  {x.nombre}
                </button>
              ))}
            </div>
          </Seccion>
          <Seccion titulo="Efecto">
            <Campo label="Nombre" ancho={4}><input value={ef.nombre} placeholder="Bendecir, Escudo de la fe…" onChange={(e) => cambiar({ nombre: e.target.value })} /></Campo>
            <CamposDuracion valor={ef.duracion} onCambio={(duracion) => cambiar({ duracion })} />
            <label className="check" style={{ gridColumn: 'span 8' }}>
              <input type="checkbox" checked={!!ef.concentracion} onChange={(e) => cambiar({ concentracion: e.target.checked || undefined })} />
              Requiere concentración
            </label>
            <EditorModificadores lista={ef.modificadores} onLista={(modificadores) => cambiar({ modificadores })} ayuda="Qué cambia mientras dura. Los bonos con dados (Bendecir: +1d4) van como nota." />
          </Seccion>
          {!editando && (
            <Seccion titulo="A quién">
              <div className="chips" style={{ gridColumn: 'span 8' }}>
                {estado.personajes.map((x) => (
                  <button key={x.id} type="button" role="checkbox" aria-checked={quienes.includes(x.id)} className={`chip ${quienes.includes(x.id) ? 'on' : ''}`} style={{ borderColor: quienes.includes(x.id) ? x.color : undefined }} onClick={() => alternar(x.id)}>
                    {x.nombre}
                  </button>
                ))}
              </div>
            </Seccion>
          )}
          <button type="submit" hidden />
        </form>
        <footer className="ed-pie">
          {error && <span className="ed-error" role="alert">{error}</span>}
          <span style={{ flex: 1 }} />
          <button type="button" className="btn sec" onClick={onCerrar}>Cancelar</button>
          <button type="button" className="btn pri" onClick={aplicar}>{editando ? 'Guardar cambios' : 'Aplicar efecto'}</button>
        </footer>
      </section>
    </Capa>
  );
}
