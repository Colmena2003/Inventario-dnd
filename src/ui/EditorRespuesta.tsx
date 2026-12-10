// P4: la respuesta de un rasgo casero, en una frase (como las condiciones de activación de Foundry, pero sin pestañas).
// Cerrada es una línea discreta; abierta, una frase con sus huecos: «Tras ver [un ataque] [de un enemigo] [contra ti]:
// [resta] [1d8] · reacción». Lo que se guarda son las mismas piezas que usan los rasgos oficiales (atajosTirada.ts).

import { useState } from 'react';
import { describirRespuesta } from '../domain/mecanicasRasgo';
import type { HabilidadPj, MecanicaRasgo, RespuestaRasgo } from '../domain/tipos';
import { UI } from './iconos';
import { Icono } from './piezas';

type Contra = NonNullable<RespuestaRasgo['contra']> | 'quien-sea';
const TIRADAS: [RespuestaRasgo['tirada'], string][] = [['d20', 'una tirada con d20'], ['ataque', 'un ataque'], ['salvacion', 'una salvación'], ['prueba', 'una prueba']];
const DE: [RespuestaRasgo['de'], string][] = [['mia', 'tuya'], ['aliado', 'de un aliado'], ['enemigo', 'de un enemigo'], ['cualquiera', 'de cualquiera']];
const CONTRA: [Contra, string][] = [['mi', 'contra ti'], ['aliado', 'contra ti o un aliado'], ['quien-sea', 'contra quien sea']];
const PIEZAS: [RespuestaRasgo['pieza'], string][] = [
  ['sumar', 'suma'], ['restar', 'resta'], ['repetir', 'repite (la nueva)'], ['repetir-mejor', 'repite (la mejor)'], ['repetir-peor', 'repite (la peor)'],
  ['ventaja', 'da ventaja'], ['desventaja', 'da desventaja'], ['valor', 'el d20 vale'],
];

/** Lo que se propone al abrirla: si es una reacción, contra el ataque de un enemigo; si no, a lo tuyo. */
function porDefecto(b: HabilidadPj): RespuestaRasgo {
  return /reacci|reaction/i.test(b.coste ?? '')
    ? { tipo: 'respuesta', tirada: 'ataque', de: 'enemigo', contra: 'mi', soloSiCambia: true, pieza: 'restar', cantidad: '1d4', reaccion: true }
    : { tipo: 'respuesta', tirada: 'd20', de: 'mia', pieza: 'sumar', cantidad: '1d4' };
}

export function EditorRespuesta({ b, cambiar }: { b: HabilidadPj; cambiar: (c: Partial<HabilidadPj>) => void }) {
  const todas = b.mecanicas ?? [];
  const r = todas.find((m): m is RespuestaRasgo => m.tipo === 'respuesta');
  const [abierta, setAbierta] = useState(false);
  const fijar = (nueva: RespuestaRasgo | null) => {
    const otras: MecanicaRasgo[] = todas.filter((m) => m.tipo !== 'respuesta');
    const lista = nueva ? [...otras, nueva] : otras;
    cambiar({ mecanicas: lista.length ? lista : undefined });
  };
  const con = (c: Partial<RespuestaRasgo>) => { if (r) fijar({ ...r, ...c }); };

  if (!r || !abierta) {
    return (
      <div className="resp-linea" style={{ gridColumn: 'span 2' }}>
        <button type="button" className={`resp-abrir ${r ? 'on' : ''}`}
          title="Un botón de un clic que cambia una tirada ya hecha: la tuya, la de un aliado o la de un enemigo"
          onClick={() => { if (!r) fijar(porDefecto(b)); setAbierta(true); }}>
          <Icono d={UI.rayo} size={12} />{r ? describirRespuesta(r) : 'Responder a una tirada…'}
        </button>
        {r && <button type="button" className="ibtn" aria-label="Quitar la respuesta" onClick={() => fijar(null)}><Icono d={UI.cruz} size={12} /></button>}
      </div>
    );
  }

  const hueco = <T extends string>(valor: T, opciones: [T, string][], f: (v: T) => void, etiqueta: string) => (
    <select className="resp-hueco" aria-label={etiqueta} value={valor} onChange={(e) => f(e.target.value as T)}>
      {opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    </select>
  );
  const ataqueDeEnemigo = r.de === 'enemigo' && r.tirada === 'ataque';
  const sinCantidad = r.pieza === 'ventaja' || r.pieza === 'desventaja';

  return (
    <div className="resp-frase" style={{ gridColumn: 'span 2' }}>
      <span>Tras ver</span>
      {hueco(r.tirada, TIRADAS, (tirada) => con({ tirada }), 'Qué tirada')}
      {hueco(r.de, DE, (de) => con({ de, ...(de !== 'enemigo' ? { contra: undefined } : {}) }), 'De quién')}
      {ataqueDeEnemigo && hueco<Contra>(r.contra ?? 'quien-sea', CONTRA, (v) => con({ contra: v === 'quien-sea' ? undefined : v }), 'Contra quién')}
      <span>:</span>
      {hueco(r.pieza, PIEZAS, (pieza) => con({ pieza }), 'Qué hace')}
      {!sinCantidad && (
        <input className="resp-hueco resp-cantidad" aria-label="Cantidad" value={r.cantidad ?? ''} maxLength={20}
          placeholder={r.pieza === 'valor' ? '20' : r.pieza.startsWith('repetir') ? '+0' : '1d8, 2, prof…'}
          title="Dados o números: 1d8, 2, 1d4+prof, car (tu modificador de Carisma), nivel"
          onChange={(e) => con({ cantidad: e.target.value || undefined })} />
      )}
      <label className="resp-check"><input type="checkbox" checked={!!r.soloSiCambia} onChange={(e) => con({ soloSiCambia: e.target.checked || undefined })} />{r.de === 'enemigo' ? 'si acierta' : 'si falla'}</label>
      <label className="resp-check"><input type="checkbox" checked={!!r.reaccion} onChange={(e) => con({ reaccion: e.target.checked || undefined })} />reacción</label>
      <button type="button" className="ibtn" aria-label="Hecho" title="Hecho" onClick={() => setAbierta(false)}><Icono d={UI.check} size={12} /></button>
      <small className="resp-ayuda">
        {b.usosMax != null ? 'Gasta un uso del rasgo. ' : ''}{b.conjuro?.nivel ? `Gasta un espacio de nivel ${b.conjuro.nivel}. ` : ''}
        Sale como botón en esa tirada{ataqueDeEnemigo ? ' y hace esperar al golpe' : ''}.
      </small>
    </div>
  );
}
