// El reloj de cada ordenador puede ir adelantado o atrasado varios minutos, y las fechas de las acciones se comparan entre
// navegadores: los 45 segundos para devolver un golpe, los 90 de un ataque de oportunidad, el reloj del turno, el orden del
// registro, si sigue escondido… Cada respuesta del servidor trae su hora (cabecera `Date`, que PostgREST deja leer): si la de
// aquí se aparta más de un par de segundos, `Date.now()` se corrige. Sin esa cabecera o sin nube no se toca nada.
// Se corrige `Date.now` entero, y no una función aparte, porque el reductor ya lo para en la hora de la acción (acciones.ts).

/** La cabecera viene al segundo, y la red añade lo suyo: por debajo de esto no se toca. */
export const MARGEN_MS = 2000;
/** Una respuesta que ha tardado más no dice bien qué hora es. */
const LENTA_MS = 4000;

const real = Date.now;
let desfase = 0;

/** Lo que hay que sumar al reloj de aquí, sabiendo que el servidor puso `cabecera` entre `salio` y `llego` (en ms de aquí). */
export function desfaseCon(antes: number, cabecera: string | null, salio: number, llego: number): number {
  const servidor = cabecera ? Date.parse(cabecera) : NaN;
  if (!Number.isFinite(servidor) || llego < salio || llego - salio > LENTA_MS) return antes;
  // La hora del servidor era de `servidor` a `servidor` + 1 s en algún momento entre la salida y la llegada
  const medio = Math.round((servidor - llego + (servidor + 1000 - salio)) / 2);
  const nuevo = Math.abs(medio) <= MARGEN_MS ? 0 : medio;
  return Math.abs(nuevo - antes) <= MARGEN_MS && nuevo !== 0 ? antes || nuevo : nuevo;
}

/** El `fetch` de los clientes de Supabase: igual que el del navegador, y de paso mira la hora del servidor. */
export const fetchConHora: typeof fetch = async (entrada, opciones) => {
  const salio = real();
  const r = await fetch(entrada, opciones);
  const nuevo = desfaseCon(desfase, r.headers.get('date'), salio, real());
  if (nuevo !== desfase) {
    desfase = nuevo;
    Date.now = nuevo ? () => real() + desfase : real;
  }
  return r;
};
