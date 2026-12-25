// El sonido de la apertura de un cofre de botín (CofresEnJuego.tsx; BIBLIOTECA-Y-BOTIN.md §6): sintetizado con
// WebAudio, sin archivos. La tapa cruje, cada carta suena más aguda cuanto más rara y la última (la mejor) remata con
// una pequeña fanfarria. Se apaga y enciende en la propia apertura y se recuerda en este navegador. Si el navegador no
// deja sonar (aún no se ha tocado la página), no suena y ya está.
import { RAREZAS } from '../domain/reglas';
import type { Rareza } from '../domain/tipos';

const CLAVE = 'cofre:apertura-sonido';

export const sonidoActivo = () => localStorage.getItem(CLAVE) !== '0';
export const guardarSonido = (si: boolean) => { try { localStorage.setItem(CLAVE, si ? '1' : '0'); } catch { /* sin sitio: vale hasta recargar */ } };

let ctx: AudioContext | null = null;
function audio(): AudioContext | null {
  if (!sonidoActivo() || typeof AudioContext === 'undefined') return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx.state === 'running' ? ctx : null;
  } catch { return null; }
}

/** Un tono con su envolvente (ataque corto, caída suave). */
function tono(a: AudioContext, frec: number, empieza: number, dura: number, vol = 0.12, forma: OscillatorType = 'triangle') {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = forma;
  o.frequency.value = frec;
  g.gain.setValueAtTime(0, empieza);
  g.gain.linearRampToValueAtTime(vol, empieza + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, empieza + dura);
  o.connect(g).connect(a.destination);
  o.start(empieza);
  o.stop(empieza + dura + 0.05);
}

/** La tapa: un crujido de madera (ruido filtrado que baja) y un golpe sordo. */
export function sonarTapa() {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  const largo = 0.45;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * largo), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (0.5 + 0.5 * Math.sin(i / 90));
  const n = a.createBufferSource();
  n.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 6;
  f.frequency.setValueAtTime(900, t);
  f.frequency.exponentialRampToValueAtTime(260, t + largo);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.25, t + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t + largo);
  n.connect(f).connect(g).connect(a.destination);
  n.start(t);
  tono(a, 70, t + largo - 0.05, 0.25, 0.25, 'sine');
}

// Pentatónica de do: suena bien junta, se toque lo que se toque
const NOTAS = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];

/** Una carta: una campanilla más aguda cuanto más rara (y con un armónico desde raro). */
export function sonarCarta(rareza: Rareza) {
  const a = audio();
  if (!a) return;
  const n = Math.max(0, RAREZAS.indexOf(rareza));
  const t = a.currentTime;
  tono(a, NOTAS[n], t, 0.5 + n * 0.1, 0.1, 'sine');
  if (n >= 2) tono(a, NOTAS[n] * 2, t + 0.02, 0.4, 0.04, 'sine');
}

/** La última carta: tres notas que suben hasta la de su rareza. */
export function sonarRemate(rareza: Rareza) {
  const a = audio();
  if (!a) return;
  const n = Math.max(0, RAREZAS.indexOf(rareza));
  const t = a.currentTime;
  const base = NOTAS[n] / 2;
  [1, 1.25, 1.5, 2].forEach((m, i) => tono(a, base * m, t + i * 0.11, i === 3 ? 0.9 : 0.3, i === 3 ? 0.14 : 0.09));
}

/** Monedas: un tintineo de dos notas altas. */
export function sonarMonedas() {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  tono(a, 1975, t, 0.12, 0.05, 'square');
  tono(a, 2637, t + 0.07, 0.18, 0.04, 'square');
}
