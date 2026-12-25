import { describe, expect, it } from 'vitest';
import { anotarVentana, laOtraVentana, quitarVentana, ventanaPrincipal, type Ventana } from './ventanas';

const v = (id: string, x: Partial<Ventana> = {}): Ventana => ({ id, lado: 'cofre', desde: 1, visible: true, nombre: '', hija: false, ...x });

describe('dos ventanas de la misma campaña', () => {
  it('se apuntan una vez, se ponen al día y se van', () => {
    const una = anotarVentana([], v('a'));
    expect(anotarVentana(una, v('a'))).toBe(una);
    const cambiada = anotarVentana(una, v('a', { lado: 'mesa' }));
    expect(cambiada).toEqual([v('a', { lado: 'mesa' })]);
    expect(quitarVentana(cambiada, 'a')).toEqual([]);
    expect(quitarVentana(cambiada, 'z')).toBe(cambiada);
  });

  it('solo una hace lo automático: la más antigua que esté a la vista, y todas eligen la misma', () => {
    const l = [v('b', { desde: 5 }), v('a', { desde: 2 }), v('c', { desde: 1, visible: false })];
    expect(ventanaPrincipal(l)?.id).toBe('a');
    expect(ventanaPrincipal([...l].reverse())?.id).toBe('a');
    expect(ventanaPrincipal(l.map((x) => ({ ...x, visible: false })))?.id).toBe('c');
    expect(ventanaPrincipal([v('z'), v('y')])?.id).toBe('y');
  });

  it('la otra ventana es la que enseña el otro lado', () => {
    expect(laOtraVentana([], 'cofre')).toBeNull();
    expect(laOtraVentana([v('a'), v('b', { lado: 'mesa' })], 'cofre')?.id).toBe('b');
    expect(laOtraVentana([v('a')], 'cofre')?.id).toBe('a');
  });
});
