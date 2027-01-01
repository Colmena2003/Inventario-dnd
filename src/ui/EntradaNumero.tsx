// Todas las casillas de número de la web. Mientras se escribe enseña lo que se escribe, y quien la usa recibe ya el valor
// corregido (su mínimo, su máximo, sin decimales). Con un `<input type="number">` a secas, cada tecla se corregía al
// momento y el número cambiaba debajo del cursor: borrar un 1 para poner 5 daba 15, y con un mínimo de 5, 10 daba 50.

import { useEffect, useRef, useState, type ComponentProps } from 'react';

export function EntradaNumero({ value, onChange, onBlur, onKeyDown, ...resto }: Omit<ComponentProps<'input'>, 'type'>) {
  const [borrador, setBorrador] = useState<string | null>(null);
  const antes = useRef(value);
  const propio = useRef(false);
  // Si el valor cambia por otro lado (un botón, otro jugador), manda ese
  useEffect(() => {
    if (value !== antes.current && !propio.current) setBorrador(null);
    antes.current = value;
    propio.current = false;
  });
  return (
    <input
      {...resto} type="number" value={borrador ?? value}
      onChange={(e) => { propio.current = true; setBorrador(e.target.value); onChange?.(e); }}
      onBlur={(e) => { setBorrador(null); onBlur?.(e); }}
      onKeyDown={(e) => { onKeyDown?.(e); if (e.key === 'Enter') setBorrador(null); }}
    />
  );
}
