// Campos de formulario que comparten los editores (objeto, personaje, criatura, efectos, conjuros): aquí y no en
// EditorObjeto.tsx para que usarlos no cargue el editor de objetos entero (A5.2, peso de la web).

import type { ReactNode } from 'react';
import { CARACTERISTICAS, CONDICIONES, DEF_OBJETIVO, HABILIDADES, OBJETIVOS, TIPOS_DANO } from '../domain/catalogo';
import { describirMod } from '../domain/describir';
import type { Duracion, Espacio, Modificador, ObjetivoMod } from '../domain/tipos';
import { HORA, MINUTO, RONDA } from '../domain/uso';
import { UI } from './iconos';
import { Icono } from './piezas';

export function Campo({ label, ancho, children, ayuda }: { label: string; ancho?: number | string; children: ReactNode; ayuda?: string }) {
  return (
    <label className="campo" style={{ gridColumn: ancho ? `span ${ancho}` : undefined }}>
      <span className="k">{label}</span>
      {children}
      {ayuda && <span className="ayuda">{ayuda}</span>}
    </label>
  );
}

export function Numero({ valor, onCambio, min, max, paso = 1, vacio }: { valor: number | undefined; onCambio: (n: number | undefined) => void; min?: number; max?: number; paso?: number; vacio?: string }) {
  return (
    <input
      type="number" inputMode="decimal" step={paso} min={min} max={max} placeholder={vacio}
      value={valor ?? ''} onChange={(e) => onCambio(e.target.value === '' ? undefined : Number(e.target.value))}
    />
  );
}

export function Seccion({ titulo, children, nota }: { titulo: string; children: ReactNode; nota?: string }) {
  return (
    <fieldset className="ed-sec">
      <legend>{titulo}</legend>
      {nota && <p className="ed-nota">{nota}</p>}
      <div className="ed-rejilla">{children}</div>
    </fieldset>
  );
}

const cifra = (n: number) => String(n).replace('.', ',');

/**
 * Espacio propio en pies, ancho × largo (A2.10 bis). Vacío, el automático (`auto`, que se ve de fondo); al escribir un
 * lado, el otro sale del automático. Las cuentas (múltiplos de 5, 2,5 lo diminuto) las comprueba el dominio al guardar.
 */
export function CampoEspacio({ valor, auto, onCambio, ancho = 2 }: { valor?: Espacio; auto: Espacio; onCambio: (e: Espacio | undefined) => void; ancho?: number }) {
  const fijar = (lado: keyof Espacio, n: number | undefined) => {
    const otro: keyof Espacio = lado === 'ancho' ? 'largo' : 'ancho';
    if (n === undefined && (!valor || valor[otro] === auto[otro])) { onCambio(undefined); return; }
    onCambio({ ...(valor ?? auto), [lado]: n ?? auto[lado] });
  };
  return (
    <Campo label="Espacio (pies)" ancho={ancho} ayuda={valor ? 'Vacío los dos: el de su tamaño' : `Automático: ${cifra(auto.ancho)} × ${cifra(auto.largo)}`}>
      <span className="par-num" aria-label="Ancho por largo">
        <Numero valor={valor?.ancho} min={2.5} max={300} paso={2.5} vacio={cifra(auto.ancho)} onCambio={(n) => fijar('ancho', n)} />
        <Numero valor={valor?.largo} min={2.5} max={300} paso={2.5} vacio={cifra(auto.largo)} onCambio={(n) => fijar('largo', n)} />
      </span>
    </Campo>
  );
}

const UNIDADES: [string, number][] = [['rondas', RONDA], ['minutos', MINUTO], ['horas', HORA]];

/** Duración de un efecto: N rondas, minutos u horas, hasta su próximo turno (en combate), un descanso o quitarlo. */
export function CamposDuracion({ valor, onCambio }: { valor: Duracion; onCambio: (d: Duracion) => void }) {
  const unidad = valor.tipo === 'tiempo' ? ([...UNIDADES].reverse().find(([, s]) => valor.segundos % s === 0) ?? UNIDADES[0]) : UNIDADES[1];
  const cantidad = valor.tipo === 'tiempo' ? Math.max(1, Math.round(valor.segundos / unidad[1])) : 1;
  const modo = valor.tipo === 'tiempo' ? unidad[0] : valor.tipo === 'descanso' ? `descanso-${valor.descanso}` : valor.tipo === 'turno' ? `turno-${valor.momento}` : 'indefinida';
  const elegir = (m: string, n = cantidad) => {
    const u = UNIDADES.find(([k]) => k === m);
    if (u) onCambio({ tipo: 'tiempo', segundos: Math.max(1, n) * u[1] });
    else if (m === 'indefinida') onCambio({ tipo: 'indefinida' });
    else if (m === 'turno-inicio' || m === 'turno-fin') onCambio({ tipo: 'turno', momento: m === 'turno-inicio' ? 'inicio' : 'fin' });
    else onCambio({ tipo: 'descanso', descanso: m === 'descanso-corto' ? 'corto' : 'largo' });
  };
  return (
    <>
      {valor.tipo === 'tiempo' && <Campo label="Dura"><Numero valor={cantidad} min={1} onCambio={(n) => elegir(modo, n ?? 1)} /></Campo>}
      <Campo label={valor.tipo === 'tiempo' ? 'Unidad' : 'Dura'} ancho={valor.tipo === 'tiempo' ? 2 : 4}>
        <select value={modo} onChange={(e) => elegir(e.target.value)}>
          {UNIDADES.map(([k]) => <option key={k} value={k}>{k}</option>)}
          <option value="turno-inicio">hasta el inicio de su próximo turno</option>
          <option value="turno-fin">hasta el final de su próximo turno</option>
          <option value="descanso-corto">hasta un descanso corto</option>
          <option value="descanso-largo">hasta un descanso largo</option>
          <option value="indefinida">hasta quitarlo</option>
        </select>
      </Campo>
    </>
  );
}

const ATAJOS: [string, Modificador][] = [
  ['+1 CA', { objetivo: 'ca', valor: 1 }],
  ['+1 salvaciones', { objetivo: 'salv:todas', valor: 1 }],
  ['+2 FUE', { objetivo: 'car:fue', valor: 2 }],
  ['FUE 19', { objetivo: 'car:fue', valor: 19, fijar: true }],
  ['+1 ataque', { objetivo: 'ataque', valor: 1 }],
  ['+1 daño', { objetivo: 'dano', valor: 1 }],
  ['+5 Percepción pasiva', { objetivo: 'pasiva:percepcion', valor: 5 }],
  ['+10 pies de velocidad', { objetivo: 'vel:caminar', valor: 10 }],
  ['Resistencia', { objetivo: 'resistencia', texto: 'fuego' }],
  ['Visión en la oscuridad', { objetivo: 'sentido:oscuridad', valor: 60, fijar: true }],
];

export function EditorModificadores({ lista, onLista, ayuda }: { lista: Modificador[]; onLista: (l: Modificador[]) => void; ayuda?: string }) {
  const fijar = (i: number, m: Modificador) => onLista(lista.map((x, j) => (j === i ? m : x)));
  const anadir = (m: Modificador) => onLista([...lista, m]);
  return (
    <div className="campo mods" style={{ gridColumn: 'span 8' }}>
      <span className="k">Modificadores</span>
      {lista.length === 0 && <span className="ayuda">{ayuda ?? 'Sin modificadores. Añade los que tenga: +X a una característica, CA, ataque, daño, salvaciones, pasivas, velocidad, resistencias…'}</span>}
      {lista.map((m, i) => <FilaMod key={i} m={m} onCambio={(x) => fijar(i, x)} onQuitar={() => onLista(lista.filter((_, j) => j !== i))} />)}
      <div className="chips">
        <button type="button" className="chip on anadir-fila" onClick={() => anadir({ objetivo: 'car:fue', valor: 1 })}><Icono d={UI.mas} size={13} />Añadir modificador</button>
        {ATAJOS.map(([t, m]) => <button key={t} type="button" className="chip" onClick={() => anadir(m)}>{t}</button>)}
      </div>
    </div>
  );
}

function FilaMod({ m, onCambio, onQuitar }: { m: Modificador; onCambio: (m: Modificador) => void; onQuitar: () => void }) {
  const def = DEF_OBJETIVO[m.objetivo];
  const cambiarObjetivo = (id: ObjetivoMod) => {
    const d = DEF_OBJETIVO[id];
    const defecto: Record<string, Partial<Modificador>> = {
      numero: { valor: m.valor ?? 1 }, dano: { texto: TIPOS_DANO[5] }, condicion: { texto: CONDICIONES[7] },
      habilidad: { texto: 'percepcion' }, caracteristica: { texto: 'con' }, texto: { texto: '' }, dado: { texto: '1d4 fuego' },
    };
    onCambio({ objetivo: id, ...defecto[d.clase] });
  };
  return (
    <div className="fila-mod">
      <select value={m.objetivo} onChange={(e) => cambiarObjetivo(e.target.value as ObjetivoMod)} aria-label="Qué modifica">
        {OBJETIVOS.map((g) => (
          <optgroup key={g.grupo} label={g.grupo}>{g.items.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}</optgroup>
        ))}
      </select>
      {def.clase === 'numero' && (
        <>
          {def.fijable && (
            <select value={m.fijar ? 'fijar' : 'sumar'} onChange={(e) => onCambio({ ...m, fijar: e.target.value === 'fijar' || undefined })} aria-label="Cómo">
              <option value="sumar">Suma</option>
              <option value="fijar">Pasa a ser al menos</option>
            </select>
          )}
          <input type="number" aria-label="Valor" value={m.valor ?? 0} onChange={(e) => onCambio({ ...m, valor: Number(e.target.value) })} />
          {def.unidad && <span className="unidad">{def.unidad}</span>}
        </>
      )}
      {def.clase === 'dano' && <select value={m.texto} onChange={(e) => onCambio({ ...m, texto: e.target.value })}>{TIPOS_DANO.map((t) => <option key={t}>{t}</option>)}<option value="daño no mágico">daño no mágico</option></select>}
      {def.clase === 'condicion' && <select value={m.texto} onChange={(e) => onCambio({ ...m, texto: e.target.value })}>{CONDICIONES.map((t) => <option key={t}>{t}</option>)}</select>}
      {def.clase === 'habilidad' && <select value={m.texto} onChange={(e) => onCambio({ ...m, texto: e.target.value })}>{HABILIDADES.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>}
      {def.clase === 'caracteristica' && <select value={m.texto} onChange={(e) => onCambio({ ...m, texto: e.target.value })}>{CARACTERISTICAS.map(([k, , n]) => <option key={k} value={k}>{n}</option>)}</select>}
      {(def.clase === 'texto' || def.clase === 'dado') && (
        <input className="ancho" value={m.texto ?? ''} placeholder={def.clase === 'dado' ? '1d4 fuego' : m.objetivo === 'nota' ? 'Respiras bajo el agua' : 'tiradas de salvación contra veneno'} onChange={(e) => onCambio({ ...m, texto: e.target.value })} />
      )}
      <span className="mod-texto">{describirMod(m)}</span>
      <button type="button" className="ibtn" aria-label="Quitar modificador" onClick={onQuitar}><Icono d={UI.cruz} /></button>
    </div>
  );
}
