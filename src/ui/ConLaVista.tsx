// La casilla de quien es sensible al sol al tirar Percepción a pleno sol: la desventaja solo vale si depende de la vista, y eso
// lo sabe quien tira (domain/sol.ts). Sale marcada, que es lo habitual.

export function ConLaVista({ si, onCambio }: { si: boolean; onCambio: (si: boolean) => void }) {
  return (
    <label className="con-la-vista" title="Sensible al sol: a pleno sol, la Percepción que depende de la vista va con desventaja">
      <input type="checkbox" checked={si} onChange={(e) => onCambio(e.target.checked)} />
      <span>Con la vista, a pleno sol: desventaja</span>
    </label>
  );
}
