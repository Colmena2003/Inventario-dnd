// Lo que se ve en una ficha del mapa cuando le cambia la vida, como en BG3: la cifra sube flotando («-12» en rojo,
// «+8» en verde, «+5» en azul si son PV temporales) y el token destella un instante. Sale en todos los navegadores,
// porque mira la vida de la ficha y no quién la cambió. Quien no ve la vida de esa criatura (regla de mesa
// `vidaMonstruos`): con «solo la barra», el destello sin la cifra; con «nada», nada. Se apaga con las animaciones de
// Ajustes y con «reducir movimiento» del sistema (mesa.css).

import { useEffect, useRef, useState } from 'react';
import type { ModoVida } from '../../domain/vidaToken';
import { useAnimaciones } from '../preferencias';

type Golpe = { id: number; texto: string; tipo: 'dano' | 'cura' | 'temp' };

let siguiente = 1;
/** Cuánto dura en pantalla cada cifra (lo mismo que su animación en mesa.css). */
const DURA_MS = 1500;

export function GolpesPv({ pv, temp, modoVida }: { pv: number; temp: number; modoVida: ModoVida }) {
  const animaciones = useAnimaciones();
  const antes = useRef({ pv, temp });
  const [golpes, setGolpes] = useState<Golpe[]>([]);
  const [destello, setDestello] = useState<{ tipo: Golpe['tipo']; n: number } | null>(null);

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
    if (!nuevos.length) return;
    setDestello({ tipo: nuevos[0].tipo, n: nuevos[0].id });
    if (modoVida === 'cifras') setGolpes((g) => [...g, ...nuevos].slice(-4));
    const t = setTimeout(() => {
      setGolpes((g) => g.filter((x) => !nuevos.some((n) => n.id === x.id)));
      setDestello((d) => (d && d.n === nuevos[0].id ? null : d));
    }, DURA_MS);
    return () => clearTimeout(t);
  }, [pv, temp, animaciones, modoVida]);

  if (!destello && !golpes.length) return null;
  return (
    <span className="mf-golpes" aria-hidden="true">
      {destello && <i key={destello.n} className={`mf-destello ${destello.tipo}`} />}
      {golpes.map((g, i) => <b key={g.id} className={`mf-golpe ${g.tipo}`} style={{ animationDelay: `${i * 120}ms` }}>{g.texto}</b>)}
    </span>
  );
}
