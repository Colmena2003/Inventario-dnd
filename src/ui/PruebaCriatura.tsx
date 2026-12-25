import { useEffect, useState } from 'react';
import { instancia, plantillaDe } from '../domain/actor';
import { marcar } from '../domain/efectos';
import { sentidoAgudo } from '../domain/rasgosCriatura';
import { tiradaDeValor } from '../domain/ataques';
import { crearTirada, ESTILO_DM } from '../domain/dados';
import { escenaDelGrupo } from '../domain/escenas';
import { fichaALaVista, fichasDeEscena } from '../domain/fichas';
import { pruebasDelToken } from '../domain/monstruo';
import { conSigno } from '../domain/reglas';
import { useCofre } from '../store/cofre';
import { conSol, percepcionAlSol } from '../domain/sol';
import { useChat } from './chatCtx';
import { ConLaVista } from './ConLaVista';

export function PruebaCriatura({ oculta }: { oculta: boolean }) {
  const { estado, rol, tirarYAnotar } = useCofre();
  const { mapa } = useChat();
  const escenaId = mapa?.escenaId ?? escenaDelGrupo(estado)?.id;
  const [fichaId, elegirFicha] = useState(mapa?.fichaId ?? '');
  const [tipo, elegirTipo] = useState<'habilidad' | 'salvacion'>('habilidad');
  const [prueba, elegirPrueba] = useState('');
  const [tirando, setTirando] = useState(false);
  const [conVista, setConVista] = useState(true);
  const [conSentido, setConSentido] = useState(false);
  useEffect(() => { elegirFicha(mapa?.fichaId ?? ''); }, [escenaId, mapa?.fichaId]);

  const opciones = fichasDeEscena(estado, escenaId).flatMap(ficha => {
    const criatura = instancia(estado, ficha.actorId);
    return criatura ? [{ ficha, criatura }] : [];
  });
  const origen = opciones.find(o => o.ficha.id === fichaId);
  const pruebas = origen ? pruebasDelToken(estado, origen.criatura, tipo) : [];
  const elegida = pruebas.find(p => p.id === prueba);
  const sol = origen && tipo === 'habilidad' && prueba === 'percepcion' ? percepcionAlSol(estado, origen.criatura.id) : null;
  const agudo = origen && tipo === 'habilidad' && prueba === 'percepcion' ? sentidoAgudo(plantillaDe(estado, origen.criatura)?.habilidades) : null;
  const escondida = !!origen && !fichaALaVista(estado, origen.ficha);

  const tirar = async () => {
    if (rol?.tipo !== 'dm' || !origen || !elegida || tirando) return;
    const motivo = `${tipo === 'salvacion' ? 'Salvación' : 'Prueba'} de ${elegida.nombre}`;
    const t = crearTirada({
      quien: origen.criatura.id, nombre: origen.criatura.nombre, estilo: ESTILO_DM,
      ...tiradaDeValor(conSol(agudo && conSentido ? marcar(elegida.valor, 'vent', agudo.nombre) : elegida.valor, conVista ? sol : null), motivo), sinCritico: true, privada: oculta || escondida,
    });
    setTirando(true);
    try { await tirarYAnotar(t); } finally { setTirando(false); }
  };

  return (
    <form aria-label="Tirar por una criatura" onSubmit={e => { e.preventDefault(); void tirar(); }}>
      <label className="chat-para">
        <span>Tirar por una criatura</span>
        <select value={origen?.ficha.id ?? ''} disabled={!opciones.length} onChange={e => elegirFicha(e.target.value)}>
          <option value="">{opciones.length ? 'Elige un token' : 'Sin criaturas en esta escena'}</option>
          {opciones.map(({ ficha, criatura }) => <option key={ficha.id} value={ficha.id}>{criatura.nombre}</option>)}
        </select>
      </label>
      {origen && <>
        <label className="chat-para">
          <span>Tipo de tirada</span>
          <select value={tipo} onChange={e => { elegirTipo(e.target.value as typeof tipo); elegirPrueba(''); }}>
            <option value="habilidad">Prueba de habilidad</option><option value="salvacion">Tirada de salvación</option>
          </select>
        </label>
        <div className="chat-prueba">
          <label className="chat-para">
            <span>{tipo === 'habilidad' ? 'Habilidad' : 'Salvación'}</span>
            <select value={prueba} onChange={e => elegirPrueba(e.target.value)}>
              <option value="">{tipo === 'habilidad' ? 'Elige habilidad' : 'Elige característica'}</option>
              {pruebas.map(p => <option key={p.id} value={p.id}>{p.nombre} ({conSigno(p.valor.total)})</option>)}
            </select>
          </label>
          <button type="submit" className="hab-mini" disabled={!elegida || tirando}>{tirando ? 'Tirando…' : 'Tirar'}</button>
        </div>
        {agudo && (
          <label className="con-la-vista" title={`${agudo.nombre}: ventaja si lo percibe con ${agudo.sentidos}`}>
            <input type="checkbox" checked={conSentido} onChange={(e) => setConSentido(e.target.checked)} />
            <span>Con {agudo.sentidos}: ventaja</span>
          </label>
        )}
        {sol && <ConLaVista si={conVista} onCambio={setConVista} />}
        {escondida && <small>Token oculto · Solo tú verás esta tirada.</small>}
      </>}
    </form>
  );
}
