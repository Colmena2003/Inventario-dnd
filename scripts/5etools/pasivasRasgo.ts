// Del texto de un rasgo de subclase a sus modificadores: las pasivas que valen siempre (src/domain/pasivasTexto.ts
// decide qué frases cuentan). Competencias de habilidad y de salvación, resistencias, inmunidades, sentidos y
// velocidad cambian la hoja; las competencias de armadura, armas y herramientas y los idiomas, que la ficha no
// modela, quedan como nota en la hoja. Lo que no se entiende se queda en el texto (y la auditoría lo cuenta).

import { DANO_INGLES } from '../../src/domain/compendioEfectos';
import { pasivasDelTexto } from '../../src/domain/pasivasTexto';
import type { Caracteristica, Modificador } from '../../src/domain/tipos';
import { CONDICION_ES } from './conjuros';
import { HABILIDAD_INGLES } from './dotes';

const CAR_LARGA: Record<string, Caracteristica> = { strength: 'fue', dexterity: 'des', constitution: 'con', intelligence: 'int', wisdom: 'sab', charisma: 'car' };

/** Lo que la nota de competencias dice en español; herramientas y armas sueltas van como el manual. */
const COMPETENCIA_ES: [RegExp, string][] = [
  [/\ball melee martial weapons that don't have the two-handed or heavy property\b/gi, 'armas marciales cuerpo a cuerpo que no sean a dos manos ni pesadas'],
  [/\bheavy armor\b/gi, 'armadura pesada'], [/\bmedium armor\b/gi, 'armadura media'], [/\blight armor\b/gi, 'armadura ligera'],
  [/\bshields\b/gi, 'escudos'], [/\bmartial ranged weapons\b/gi, 'armas marciales a distancia'], [/\bmartial weapons\b/gi, 'armas marciales'],
  [/\bsimple weapons\b/gi, 'armas sencillas'],
  [/\btraining with\b/gi, ''], [/\bthe\b/gi, ''], [/,? and\b/gi, ' y'],
];

const lista = (s: string) => s.split(/,\s*(?:and |or )?|\s+(?:and|or)\s+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
const limpio = (s: string) => s.replace(/\s+/g, ' ').replace(/\s+([,.])/g, '$1').trim();

/** Los modificadores de las pasivas fijas del texto, sin repetir. */
export function modificadoresDeTexto(texto: string): Modificador[] {
  const r: Modificador[] = [];
  const poner = (m: Modificador) => { if (!r.some((x) => JSON.stringify(x) === JSON.stringify(m))) r.push(m); };
  for (const { tipo, frase, m } of pasivasDelTexto(texto)) {
    switch (tipo) {
      case 'habilidad':
        for (const h of lista(m[1].replace(/\bthe\b/gi, ''))) if (HABILIDAD_INGLES[h]) poner({ objetivo: 'compHab', texto: HABILIDAD_INGLES[h] });
        break;
      case 'salvacion':
        for (const c of [m[1], m[2]]) if (c && CAR_LARGA[c.toLowerCase()]) poner({ objetivo: 'compSalv', texto: CAR_LARGA[c.toLowerCase()] });
        break;
      case 'competencia':
        poner({ objetivo: 'nota', texto: `Competencia con ${limpio(COMPETENCIA_ES.reduce((s, [re, es]) => s.replace(re, es), m[1]))}` });
        break;
      case 'resistencia': {
        const [tiposTexto, de] = m[1].split(/ (from|of spells|dealt by)\b/i);
        const tipos = lista(tiposTexto.replace(/\bdamage\b/gi, ''));
        const es = tipos.map((t) => DANO_INGLES[t]);
        // «de ataques no mágicos», «de los conjuros», «de otras criaturas»: no es una resistencia sin más, va como nota
        if (es.every(Boolean) && !de) for (const t of es) poner({ objetivo: 'resistencia', texto: t! });
        else if (es.every(Boolean) && /nonmagical/i.test(m[1])) poner({ objetivo: 'nota', texto: `Resistencia al daño ${es.join(', ').replace(/, ([^,]+)$/, ' y $1')} de ataques no mágicos` });
        else if (/of spells/i.test(m[1])) poner({ objetivo: 'nota', texto: 'Resistencia al daño de los conjuros' });
        else if (/^all\b/i.test(tiposTexto) && /other creatures/i.test(m[1])) poner({ objetivo: 'nota', texto: 'Resistencia a todo el daño que le hacen otras criaturas' });
        else poner({ objetivo: 'nota', texto: `Resistencia: ${limpio(frase)}` });
        break;
      }
      case 'inmunidad': {
        const que = m[1].replace(/^(?:the|being)\s+/i, '').toLowerCase();
        if (CONDICION_ES[que]) poner({ objetivo: 'inmuneCondicion', texto: CONDICION_ES[que] });
        else if (DANO_INGLES[que]) poner({ objetivo: 'inmunidad', texto: DANO_INGLES[que] });
        else if (/disease/.test(que)) poner({ objetivo: 'nota', texto: 'Inmune a las enfermedades' });
        else if (/aged/.test(que)) poner({ objetivo: 'nota', texto: 'Inmune al envejecimiento mágico' });
        else poner({ objetivo: 'nota', texto: `Inmunidad: ${limpio(frase)}` });
        break;
      }
      case 'oscuridad': {
        poner({ objetivo: 'sentido:oscuridad', valor: Number(m[1]), fijar: true });
        const ciega = frase.match(/blindsight (?:out )?(?:to|with) a range of (\d+) feet/i);
        if (ciega) poner({ objetivo: 'sentido:ciega', valor: Number(ciega[1]), fijar: true });
        break;
      }
      case 'velocidad':
        if (m[1]) poner({ objetivo: 'vel:caminar', valor: Number(m[1]) });
        else poner({ objetivo: 'nota', texto: `Velocidad ${{ climbing: 'trepando', swimming: 'nadando', flying: 'volando' }[m[2].toLowerCase()] ?? m[2]} igual a la de caminar` });
        break;
      case 'idioma':
        poner({ objetivo: 'nota', texto: `Habla, lee y escribe ${m[1].replace(' and ', ' y ')}` });
        break;
    }
  }
  return r;
}
