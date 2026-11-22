// El editor de conjuros pesa (tablas de escuelas, duraciones, efectos…) y solo se abre a ratos: se carga al abrirlo
// (A5.2, peso de la web). Mismas propiedades que el de verdad.

import { lazy, Suspense, type ComponentProps } from 'react';

const Editor = lazy(() => import('./EditorConjuro').then((m) => ({ default: m.EditorConjuro })));

export function EditorConjuro(props: ComponentProps<typeof Editor>) {
  return <Suspense fallback={null}><Editor {...props} /></Suspense>;
}
