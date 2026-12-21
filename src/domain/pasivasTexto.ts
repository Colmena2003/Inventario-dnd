// Pasivas sencillas escritas en el texto de un rasgo de subclase: competencias, resistencias, inmunidades, visión en
// la oscuridad, velocidad e idiomas. 5etools no las trae como datos en los rasgos de subclase (sí en razas y dotes),
// así que el importador las saca del texto (scripts/5etools/pasivasRasgo.ts) y la auditoría mira que no se escape
// ninguna. Solo cuentan las frases que valen siempre: lo que depende de algo («while raging», «when you…», «for 1
// minute», «of your choice») no es una pasiva y se queda en el texto o necesita su menú. Puro.

/** Lo que una frase hace pasiva: qué cambia en la hoja. */
export type TipoPasiva = 'habilidad' | 'salvacion' | 'competencia' | 'resistencia' | 'inmunidad' | 'oscuridad' | 'velocidad' | 'idioma';

const HAB = '(?:acrobatics|animal handling|arcana|athletics|deception|history|insight|intimidation|investigation|medicine|nature|perception|performance|persuasion|religion|sleight of hand|stealth|survival)';

export const PATRONES_PASIVA: Record<TipoPasiva, RegExp> = {
  habilidad: new RegExp(`\\bproficiency in (?:the )?(${HAB}(?:(?:,| and|, and) (?:the )?${HAB})*) skills?`, 'i'),
  salvacion: /\bproficiency in ([a-z]+)(?: and ([a-z]+))? saving throws/i,
  competencia: /\b(?:proficiency|training) with ([^.]*?(?:armor|shields|weapons|tools|kit|supplies|scimitar|instrument)[^.]*?)(?:,? and you\b|\.|$)/i,
  resistencia: /\b(?:have|gain) resistance to ([a-z, ]+? damage(?:(?:,| and|, and| or) [a-z]+ damage)*(?: from [a-z ]+| of spells| dealt by other creatures)?)/i,
  inmunidad: /\byou (?:are|become) immune to ([a-z ]+?)(?: damage| condition)?(?:,|\.|$)/i,
  oscuridad: /\bdarkvision (?:out )?(?:to|with) a range of (\d+) feet/i,
  velocidad: /\byour (?:walking )?speed increases by (\d+) feet|\bgain an? (climbing|swimming|flying) speed equal to your (?:walking )?speed/i,
  idioma: /\b(?:speak|learn to speak), read, and write ([A-Z][a-z]+(?: and [A-Z][a-z]+)?)/,
};

/** Lo que hace condicional una frase (o habla de otros: el aura, los aliados, quien lleve la piedra). */
const CONDICION = /\b(while|whenever|when|if|until|unless|during|instead|each time|as an? (?:bonus |magic )?action|as a reaction|reaction|of your choice|choose|chose|chosen|determined by|associated with|one type|one of|for (?:\d+|one|an|the next) (?:minute|hour|round)s?|expend|spend|can't|cannot)\b/i;

/** Frases que hablan de otros (el aura, los aliados, quien lleve la piedra): se saltan sin tachar el párrafo. */
const AJENO = /\b(aura|ally|allies|bearer|your spirit|the drake|companion)\b/i;

/** Una condición que anuncia una lista de beneficios: vale para todo lo que queda del rasgo. */
const ANUNCIA = /\b(following benefits|benefits below|detailed below|the following)\b/i;

/** El rasgo pide elegir: sus opciones con nombre («Desert. …») y sus viñetas no son pasivas fijas. */
const ELIGE = /\b(choose|chose|chosen|one of the following|of your choice|your choice)\b/i;

/** Entradillas que suenan condicionales pero no lo son: «When you choose this domain at 1st level, you gain…». */
const ENTRADILLA = /^(?:(?:also )?(?:starting|beginning) (?:at|when you reach) [\w ]+?level,\s*|(?:also )?at [\w ]+? level,\s*|when you (?:choose|join|select|adopt|take|enter|reach|gain)[^,]{0,80},\s*|by \d+\w* level,\s*)/i;

const sinEntradilla = (f: string) => { let r = f; for (let i = 0; i < 2; i++) r = r.replace(ENTRADILLA, ''); return r; };

/**
 * Las frases del texto que valen siempre, sin su entradilla. Una condición vale para el resto de su párrafo y, si
 * acaba en «:», también para el siguiente (la lista de beneficios de la Bladesong). Las filas de tabla no cuentan.
 */
export function frasesIncondicionales(texto: string): string[] {
  const elige = ELIGE.test(texto);
  const r: string[] = [];
  let arrastra = false;
  let resto = false;
  for (const parrafo of texto.split(/\n{2,}/)) {
    let tachado = arrastra || resto;
    arrastra = false;
    for (const linea of parrafo.split('\n')) {
      if (linea.includes(' | ')) continue;
      const vineta = /^\s*[•\-–]/.test(linea);
      // En un rasgo de elección, las opciones con nombre y sus viñetas son lo que se elige
      if (elige && (vineta || /^[A-Z][\w'’ -]{1,30}\.\s/.test(linea))) continue;
      for (const frase of linea.replace(/^\s*[•\-–]\s*/, '').split(/(?<=[.!?:])\s+/)) {
        const f = sinEntradilla(frase.trim());
        if (!f) continue;
        if (CONDICION.test(f)) { tachado = true; if (/:$/.test(f)) arrastra = true; if (ANUNCIA.test(f)) resto = true; continue; }
        if (!tachado && !AJENO.test(f)) r.push(f);
      }
    }
  }
  return r;
}

/** Qué pasivas dice el texto en frases que valen siempre (para la auditoría). */
export function pasivasDelTexto(texto: string): { tipo: TipoPasiva; frase: string; m: RegExpMatchArray }[] {
  return frasesIncondicionales(texto).flatMap((frase) => (Object.entries(PATRONES_PASIVA) as [TipoPasiva, RegExp][]).flatMap(([tipo, re]) => {
    const m = frase.match(re);
    return m ? [{ tipo, frase, m }] : [];
  }));
}
