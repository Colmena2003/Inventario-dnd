// Campo de texto con desplegable propio. Sustituye a <input list> + <datalist>: el navegador filtra el
// datalist por lo ya escrito, así que con un valor puesto («Clérigo») solo enseñaba esa opción. Aquí, al
// abrirlo se ven todas; solo se filtra cuando escribes. Se puede seguir escribiendo un valor que no esté.

import { useLayoutEffect, useRef, useState, type InputHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'list'> & { opciones: readonly string[] };

const normal = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('es').trim();

/** Pone el valor como si se hubiera escrito, para que el onChange de quien lo usa se entere igual. */
function escribir(input: HTMLInputElement, valor: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  set?.call(input, valor);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

export function CampoLista({ opciones, className, onKeyDown, onFocus, onBlur, onClick, onInput, ...resto }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [filtro, setFiltro] = useState<string | null>(null); // null: sin escribir desde que se abrió → todas
  const [activa, setActiva] = useState(-1);
  const [pos, setPos] = useState<{ left: number; top: number; ancho: number; escala: number; arriba: boolean } | null>(null);
  const listaRef = useRef<HTMLUListElement>(null);

  const unicas = [...new Set(opciones.filter(Boolean))];
  const visibles = filtro === null || !normal(filtro) ? unicas : unicas.filter((o) => normal(o).includes(normal(filtro)));

  useLayoutEffect(() => {
    if (!abierto) return;
    const colocar = () => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const escala = el.offsetWidth ? r.width / el.offsetWidth : 1;
      const arriba = r.bottom + 260 * escala > window.innerHeight && r.top > window.innerHeight - r.bottom;
      setPos({ left: r.left, top: arriba ? r.top : r.bottom, ancho: el.offsetWidth, escala, arriba });
    };
    colocar();
    window.addEventListener('resize', colocar);
    window.addEventListener('scroll', colocar, true);
    return () => { window.removeEventListener('resize', colocar); window.removeEventListener('scroll', colocar, true); };
  }, [abierto]);

  useLayoutEffect(() => {
    if (activa >= 0) listaRef.current?.children[activa]?.scrollIntoView({ block: 'nearest' });
  }, [activa]);

  const abrir = () => { setAbierto(true); setFiltro(null); setActiva(-1); };
  const cerrar = () => { setAbierto(false); setActiva(-1); };
  const elegir = (o: string) => { if (ref.current) escribir(ref.current, o); cerrar(); };

  return (
    <>
      <input
        {...resto}
        ref={ref}
        className={`campo-lista ${abierto ? 'abierto' : ''} ${className ?? ''}`}
        role="combobox" aria-expanded={abierto} aria-autocomplete="list" autoComplete="off"
        onFocus={(e) => { abrir(); onFocus?.(e); }}
        onClick={(e) => { if (!abierto) abrir(); onClick?.(e); }}
        onBlur={(e) => { cerrar(); onBlur?.(e); }}
        onInput={(e) => { setAbierto(true); setFiltro(e.currentTarget.value); setActiva(-1); onInput?.(e); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!abierto) { abrir(); return; }
            const n = visibles.length;
            if (n) setActiva((a) => (e.key === 'ArrowDown' ? (a + 1) % n : (a <= 0 ? n - 1 : a - 1)));
          } else if (e.key === 'Enter' && abierto && activa >= 0 && visibles[activa]) {
            e.preventDefault();
            elegir(visibles[activa]);
          } else if (e.key === 'Escape' && abierto) {
            e.stopPropagation();
            cerrar();
          }
          onKeyDown?.(e);
        }}
      />
      {abierto && pos && visibles.length > 0 && createPortal(
        <ul
          ref={listaRef} className={`campo-lista-pop ${pos.arriba ? 'arriba' : ''}`} role="listbox"
          style={{ left: pos.left, top: pos.top, minWidth: pos.ancho, transform: `scale(${pos.escala})${pos.arriba ? ' translateY(-100%)' : ''}` }}
          onMouseDown={(e) => e.preventDefault()} // que el campo no pierda el foco al pulsar una opción
        >
          {visibles.map((o, i) => (
            <li
              key={o} role="option" aria-selected={i === activa}
              className={`${i === activa ? 'activa' : ''} ${normal(o) === normal(String(resto.value ?? '')) ? 'elegida' : ''}`}
              onMouseEnter={() => setActiva(i)} onClick={() => elegir(o)}
            >{o}</li>
          ))}
        </ul>,
        document.body,
      )}
    </>
  );
}
