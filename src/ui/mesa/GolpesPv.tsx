// Lo que se ve en una ficha del mapa cuando le cambia la vida, como en BG3: la cifra sube flotando («-12» en rojo,
// «+8» en verde, «+5» en azul si son PV temporales) y el token destella un instante. Sale en todos los navegadores,
// porque mira la vida de la ficha y no quién la cambió. Quien no ve la vida de esa criatura (regla de mesa
// `vidaMonstruos`): con «solo la barra», el destello sin la cifra; con «nada», nada. Se apaga con las animaciones de
// Ajustes y con «reducir movimiento» del sistema (mesa.css).

import { useEffect, useRef, useState } from 'react';
import { criticoDe, total } from '../../domain/dados';
import { claseDe } from '../../domain/records';
import type { EntradaRegistro } from '../../domain/tipos';
import type { ModoVida } from '../../domain/vidaToken';
import { useAnimaciones } from '../preferencias';

type Golpe = { id: number; texto: string; tipo: 'dano' | 'cura' | 'temp' | 'salva' | 'falla' | 'cae' | 'conc' | 'impacta' | 'critico' | 'fallo' };

let siguiente = 1;

// Los rótulos que manda otra parte del tablero sobre una ficha («Salva», «Falla» al resolverse un conjuro): quien
// escucha es el GolpesPv de esa ficha
type Rotulo = { actorId: string; texto: string; tipo: 'salva' | 'falla' | 'impacta' | 'critico' | 'fallo' };
const oyentesRotulo = new Set<(r: Rotulo) => void>();
export function emitirRotulo(r: Rotulo) { oyentesRotulo.forEach((f) => f(r)); }
/** Cuánto dura en pantalla cada cifra (lo mismo que su animación en mesa.css). */
const DURA_MS = 1500;

export function GolpesPv({ actorId, pv, temp, modoVida, concentra }: { actorId: string; pv: number; temp: number; modoVida: ModoVida; concentra?: string }) {
  const animaciones = useAnimaciones();
  const antes = useRef({ pv, temp });
  const concAntes = useRef(concentra);
  const [golpes, setGolpes] = useState<Golpe[]>([]);
  const [destello, setDestello] = useState<{ tipo: 'dano' | 'cura' | 'temp'; n: number } | null>(null);

  // Los rótulos de su actor: salen arriba como las cifras, un poco antes que el daño que suele venir detrás
  useEffect(() => {
    if (!animaciones) return;
    const oir = (r: Rotulo) => {
      if (r.actorId !== actorId) return;
      const g: Golpe = { id: siguiente++, texto: r.texto, tipo: r.tipo };
      setGolpes((x) => [...x, g].slice(-4));
      setTimeout(() => setGolpes((x) => x.filter((y) => y.id !== g.id)), DURA_MS);
    };
    oyentesRotulo.add(oir);
    return () => { oyentesRotulo.delete(oir); };
  }, [actorId, animaciones]);

  useEffect(() => {
    const a = antes.current;
    antes.current = { pv, temp };
    if (!animaciones || modoVida === 'oculta' || (a.pv === pv && a.temp === temp)) return;
    // Lo que ha perdido de verdad (los temporales primero) o ganado
    const dPv = pv - a.pv, dTemp = temp - a.temp;
    const nuevos: Golpe[] = [];
    if (dPv + Math.min(0, dTemp) < 0) nuevos.push({ id: siguiente++, texto: `-${-(dPv + Math.min(0, dTemp))}`, tipo: 'dano' });
    if (dPv > 0) nuevos.push({ id: siguiente++, texto: `+${dPv}`, tipo: 'cura' });
    if (dTemp > 0) nuevos.push({ id: siguiente++, texto: `+${dTemp}`, tipo: 'temp' });
    // Cae a 0 PV (y quien no ve su vida también lo ve: el token se apaga igual)
    const cae = a.pv > 0 && pv <= 0;
    if (!nuevos.length) return;
    setDestello({ tipo: nuevos[0].tipo as 'dano' | 'cura' | 'temp', n: nuevos[0].id });
    const rotulos: Golpe[] = cae ? [{ id: siguiente++, texto: '¡Cae!', tipo: 'cae' }] : [];
    setGolpes((g) => [...g, ...(modoVida === 'cifras' ? nuevos : []), ...rotulos].slice(-4));
    const t = setTimeout(() => {
      setGolpes((g) => g.filter((x) => !nuevos.some((n) => n.id === x.id) && !rotulos.some((n) => n.id === x.id)));
      setDestello((d) => (d && d.n === nuevos[0].id ? null : d));
    }, DURA_MS);
    return () => clearTimeout(t);
  }, [pv, temp, animaciones, modoVida]);

  // Deja de concentrarse (lo pierde por daño, lanza otro, se acaba): sale sobre su ficha
  useEffect(() => {
    const previo = concAntes.current;
    concAntes.current = concentra;
    if (!animaciones || !previo || previo === concentra) return;
    const g: Golpe = { id: siguiente++, texto: concentra ? `Ahora: ${concentra}` : `Pierde ${previo}`, tipo: 'conc' };
    setGolpes((x) => [...x, g].slice(-4));
    setTimeout(() => setGolpes((x) => x.filter((y) => y.id !== g.id)), DURA_MS + 400);
  }, [concentra, animaciones]);

  if (!destello && !golpes.length) return null;
  return (
    <span className="mf-golpes" aria-hidden="true">
      {destello && <i key={destello.n} className={`mf-destello ${destello.tipo}`} />}
      {/* En columna encima del token: lo que sale a la vez (daño, «¡Cae!», «Pierde …») no se monta */}
      {golpes.length > 0 && (
        <span className="mf-pila">
          {golpes.map((g, i) => <b key={g.id} className={`mf-golpe ${g.tipo}`} style={{ animationDelay: `${i * 120}ms` }}>{g.texto}</b>)}
        </span>
      )}
    </span>
  );
}

/**
 * Escucha el registro y, cuando entra un lanzamiento con salvaciones (Bola de fuego, Inmovilizar persona…), saca sobre
 * cada objetivo «Salva» o «Falla»; con el ataque de una criatura o el de un arma con objetivo, «Impacta», «¡Crítico!»
 * o «Falla». Lo que ya estaba al abrir el tablero no sale. Va una vez en la capa de fichas.
 */
export function RotulosSalvacion({ registro }: { registro: EntradaRegistro[] | undefined }) {
  const vistos = useRef<Set<string> | null>(null);
  useEffect(() => {
    const lista = registro ?? [];
    if (!vistos.current) { vistos.current = new Set(lista.map((r) => r.id)); return; }
    for (const r of lista) {
      if (vistos.current.has(r.id)) continue;
      vistos.current.add(r.id);
      // La respuesta a una tirada que pidió el Máster con CD (una salvación o una prueba): si llega o no
      if (r.tipo === 'tirada' && r.respondeA && r.tirada.quien) {
        const pedida = lista.find((x) => x.id === r.respondeA);
        if (pedida?.tipo === 'pedida' && pedida.cd !== undefined && !pedida.oculta) {
          const llega = total(r.tirada) >= pedida.cd;
          const salvacion = pedida.que.tipo === 'salvacion';
          emitirRotulo({ actorId: r.tirada.quien, texto: llega ? (salvacion ? 'Salva' : 'Supera') : 'Falla', tipo: llega ? 'salva' : 'falla' });
        }
        continue;
      }
      // El ataque con arma o con conjuro de un personaje contra su objetivo (M-6): el crítico y la pifia, al tirarlo; si impacta o
      // falla, cuando se confirma (solo o a mano)
      if (r.tipo === 'tirada' && (r.ataque || claseDe(r.tirada) === 'ataque') && r.objetivos?.length && !r.respondeA) {
        const crit = criticoDe(r.tirada);
        if (crit) emitirRotulo({ actorId: r.objetivos[0], texto: crit === 'exito' ? '¡Crítico!' : 'Pifia', tipo: crit === 'exito' ? 'critico' : 'fallo' });
        continue;
      }
      if (r.tipo === 'impacto') {
        const at = lista.find((x) => x.id === r.respondeA);
        if (at?.tipo === 'tirada' && at.objetivos?.length && !criticoDe(at.tirada)) {
          emitirRotulo({ actorId: at.objetivos[0], texto: r.impacta ? 'Impacta' : 'Falla', tipo: r.impacta ? 'impacta' : 'fallo' });
        }
        continue;
      }
      if (r.tipo !== 'lanzamiento') continue;
      for (const o of r.lanzamiento.objetivos) {
        // El ataque de una criatura (ataqueCriatura.ts): su primera línea dice si impacta, es crítico o falla
        const ataque = o.cambios[0] ?? '';
        if (/^¡Crítico!/.test(ataque)) emitirRotulo({ actorId: o.personajeId, texto: '¡Crítico!', tipo: 'critico' });
        else if (/^Impacta/.test(ataque)) emitirRotulo({ actorId: o.personajeId, texto: 'Impacta', tipo: 'impacta' });
        else if (/^(Falla|Pifia)/.test(ataque)) emitirRotulo({ actorId: o.personajeId, texto: /^Pifia/.test(ataque) ? 'Pifia' : 'Falla', tipo: 'fallo' });
        if (o.salvacion) emitirRotulo({ actorId: o.personajeId, texto: o.salvacion.supera ? 'Salva' : 'Falla', tipo: o.salvacion.supera ? 'salva' : 'falla' });
      }
    }
  }, [registro]);
  return null;
}
