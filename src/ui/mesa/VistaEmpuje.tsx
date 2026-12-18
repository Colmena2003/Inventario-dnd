// La vista previa de un empuje sobre el mapa (store/empujePrevio.ts): las casillas por las que pasaría la ficha, en
// trazo discontinuo, la de llegada marcada y una flecha desde donde está. Si choca con algo, la etiqueta lo dice.

import { useEmpujePrevio } from '../../store/empujePrevio';
import { Etiqueta, type Rejilla } from './Trazos';

export function VistaEmpuje({ escenaId, g }: { escenaId: string | undefined; g: Rejilla }) {
  const v = useEmpujePrevio();
  if (!v || v.escenaId !== escenaId) return null;
  const { plan, ancho, alto } = v;
  const px = (x: number) => g.ox + x * g.px, py = (y: number) => g.oy + y * g.px;
  const centro = (p: { x: number; y: number }) => [px(p.x + ancho / 2), py(p.y + alto / 2)] as const;
  const [x0, y0] = centro(plan.de), [x1, y1] = centro(plan.a);
  const movido = plan.camino.length > 0;
  return (
    <>
      <svg className="mt-svg mt-empuje" aria-hidden="true">
        <defs>
          <marker id="mt-empuje-punta" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" className="mt-empuje-punta" />
          </marker>
        </defs>
        {plan.camino.map((c, i) => (
          <rect key={i} className={i === plan.camino.length - 1 ? 'mt-empuje-llega' : 'mt-empuje-paso'} x={px(c.x)} y={py(c.y)} width={ancho * g.px} height={alto * g.px} rx={g.px * 0.12} />
        ))}
        {movido && <line className="mt-empuje-flecha" x1={x0} y1={y0} x2={x1} y2={y1} markerEnd="url(#mt-empuje-punta)" />}
      </svg>
      <Etiqueta x={x1} y={py(plan.a.y)} tono={plan.motivo ? 'rojo' : undefined}>{plan.motivo ?? `${plan.pies} pies`}</Etiqueta>
    </>
  );
}
