import { describe, expect, it } from 'vitest';
import { estadoInicial } from '../data/semilla';
import { cambiarEdicion, type Edicion } from './ediciones';
import { ajustarUsosPorNivel, recetaDe } from './rasgosAuto';
import type { Estado, HabilidadPj, Personaje } from './tipos';

// Los rasgos de clase son del personaje: cuentan con su edición, no con la de la campaña (si no la trae, la de la campaña)
const base = estadoInicial();
const montar = (edPj: Edicion | undefined, edCampana: Edicion, clases: Personaje['clases'], rasgo: string): { e: Estado; p: Personaje; h: HabilidadPj } => {
  const { edicion: _fuera, ...pj } = base.personajes[0];
  const h = { id: 'h-rasgo', nombre: rasgo } as HabilidadPj;
  const p: Personaje = { ...pj, id: 'p-prueba', ...(edPj ? { edicion: edPj } : {}), clases, habilidades: [h] };
  return { e: cambiarEdicion({ ...base, personajes: [p] }, edCampana), p, h };
};
const receta = (edPj: Edicion | undefined, edCampana: Edicion, clases: Personaje['clases'], rasgo: string) => {
  const { e, p, h } = montar(edPj, edCampana, clases, rasgo);
  return recetaDe(e, p, h);
};

describe('rasgos de clase con la edición de cada personaje', () => {
  it('Canalizar divinidad de un clérigo de nivel 2: 1 uso en 2014 y 2 en 2024, sea cual sea la campaña', () => {
    const clerigo = [{ clase: 'Clérigo', nivel: 2 }];
    expect(receta('2024', '2014', clerigo, 'Canalizar divinidad')?.usos?.max).toBe(2);
    expect(receta('2014', '2024', clerigo, 'Canalizar divinidad')?.usos?.max).toBe(1);
    expect(receta('2014', '2014', clerigo, 'Canalizar divinidad')?.usos?.max).toBe(1);
    expect(receta('2024', '2024', clerigo, 'Canalizar divinidad')?.usos?.max).toBe(2);
  });

  it('Furia a nivel 20: ilimitada en 2014 (99) y 6 usos en 2024', () => {
    const barbaro = [{ clase: 'Bárbaro', nivel: 20 }];
    expect(receta('2024', '2014', barbaro, 'Furia')?.usos?.max).toBe(6);
    expect(receta('2014', '2024', barbaro, 'Furia')?.usos?.max).toBe(99);
  });

  it('Golpe astuto (2024) solo lo tiene el pícaro de 2024', () => {
    const picaro = [{ clase: 'Pícaro', nivel: 5 }];
    expect(receta('2024', '2014', picaro, 'Ataque furtivo')?.menosDados).toBeTruthy();
    expect(receta('2014', '2024', picaro, 'Ataque furtivo')?.menosDados).toBeUndefined();
  });

  it('un personaje sin edición propia usa la de la campaña', () => {
    const clerigo = [{ clase: 'Clérigo', nivel: 2 }];
    expect(receta(undefined, '2014', clerigo, 'Canalizar divinidad')?.usos?.max).toBe(1);
    expect(receta(undefined, '2024', clerigo, 'Canalizar divinidad')?.usos?.max).toBe(2);
  });

  it('al poner al día los usos (subir de nivel) cuenta su edición', () => {
    const { e, p } = montar('2024', '2014', [{ clase: 'Clérigo', nivel: 2 }], 'Canalizar divinidad');
    const r = ajustarUsosPorNivel(e, p.id);
    expect(r.personajes.find((x) => x.id === p.id)?.habilidades?.[0]?.usosMax).toBe(2);
  });
});
