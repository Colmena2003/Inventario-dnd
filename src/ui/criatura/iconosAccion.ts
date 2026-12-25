// El icono de lo que hace una criatura por cómo se llama su acción, en inglés (compendio) o en español (las homebrew): garras,
// mordiscos, colas, alientos, rugidos y las armas de siempre. Lo que BG3 no trae con ese nombre se quedaba con la espada o la
// flecha de su tipo de daño, y un oso parecía armado. Cada archivo está en src/assets/bg3 (iconosAccion.test.ts).

import { normalizarBg3 } from '../../domain/nombresBg3';

/** El primero que encaja gana. */
export const ICONO_DE_ACCION: readonly [RegExp, string][] = [
  [/\b(?:acid|acido)\b.*\b(?:breath|aliento|spray)|\b(?:breath|aliento)\b.*\b(?:acid|acido)\b/, 'acid-breath'],
  [/\b(?:breath|aliento)\b.*\b(?:cold|frio|hielo|escarcha)\b|\b(?:cold|frost|ice)\b.*\bbreath\b/, 'frost-breath'],
  [/\b(?:breath|aliento)\b.*\b(?:lightning|relampago|rayo)\b|\blightning\b.*\bbreath\b/, 'lightning-breath'],
  [/\b(?:breath|aliento)\b.*\b(?:poison|veneno|fetido|toxico)\b|\b(?:poison|venom)\w*\b.*\bbreath\b/, 'poison-breath'],
  [/\b(?:breath|aliento)\b.*\b(?:fire|fuego|igneo|llamas)\b|\bfire\b.*\bbreath\b/, 'fire-breath-line'],
  [/\b(?:claws?|talons?|garras?|zarpas?|zarpazos?|rend|desgarro)\b/, 'claws-bear'],
  [/\b(?:bites?|mordiscos?|mordedura|dentellada|fauces)\b/, 'bite-wolf'],
  [/\b(?:beaks?|picos?|picotazo)\b/, 'beak-attack'],
  [/\b(?:gore|horns?|tusks?|cornada|cuernos?|colmillos?|embestida)\b/, 'tusk-attack'],
  [/\b(?:hoo(?:f|ves)|pezunas?|cascos?|coz|coces|stomp|pisoton)\b/, 'primal-stampede'],
  [/\b(?:slam|fists?|punos?|punetazo|golpetazo|porrazo|pseudopod|pseudopodo|unarmed strike)\b/, 'unarmed-strike'],
  [/\b(?:tentacles?|tentaculos?|constrict|constriccion|apreton|engulf|engullir)\b/, 'grappled-condition'],
  [/\b(?:tail|cola|coletazo)\b/, 'sweeping-attack'],
  [/\b(?:sting|stinger|aguijon|aguijonazo|picadura)\b/, 'venomous-bite'],
  [/\b(?:frightful presence|roar|rugido|presencia aterradora)\b/, 'intimidating-presence'],
  [/\b(?:howl|aullido)\b/, 'inciting-howl'],
  [/\b(?:web|telarana)\b/, 'ensnaring-strands'],
  [/\b(?:pounce|leap|salto)\b/, 'jump'],
  [/\b(?:teleport|teletransport\w*)\b/, 'misty-step'],
  [/\b(?:shape-?\s?shift|change shape|cambiar de forma|cambio de forma)\b/, 'shapechanger'],
  [/\b(?:life drain|drenar vida|drenaje de vida)\b/, 'generic-necrotic'],
  // Armas: la más larga antes («heavy crossbow», «greataxe»)
  [/\b(?:hand crossbow|ballesta de mano)\b/, 'hand-crossbow-unfaded'], [/\b(?:heavy crossbow|ballesta pesada)\b/, 'heavy-crossbow-unfaded'],
  [/\b(?:light crossbow|crossbow|ballesta)\b/, 'light-crossbow-unfaded'], [/\b(?:shortbow|arco corto)\b/, 'shortbow-unfaded'], [/\b(?:longbow|bow|arco)\b/, 'longbow-unfaded'],
  [/\b(?:greatsword|espadon|mandoble)\b/, 'greatsword-unfaded'], [/\b(?:shortsword|espada corta)\b/, 'shortsword-unfaded'], [/\b(?:longsword|espada larga|espada)\b/, 'longsword-unfaded'],
  [/\b(?:scimitar|cimitarra)\b/, 'scimitar-unfaded'], [/\b(?:rapier|estoque)\b/, 'rapier-unfaded'], [/\b(?:dagger|daga|cuchillo)\b/, 'dagger-unfaded'],
  [/\b(?:greataxe|gran hacha)\b/, 'greataxe-unfaded'], [/\b(?:handaxe|hacha de mano)\b/, 'handaxe-unfaded'], [/\b(?:battleaxe|hacha)\b/, 'battleaxe-unfaded'],
  [/\b(?:greatclub|garrote grande|gran garrote)\b/, 'greatclub-unfaded'], [/\b(?:club|garrote|porra)\b/, 'club-unfaded'], [/\b(?:mace|maza)\b/, 'mace-unfaded'],
  [/\b(?:morningstar|lucero del alba)\b/, 'morningstar-unfaded'], [/\b(?:warhammer|martillo)\b/, 'warhammer-unfaded'], [/\b(?:maul|mazo)\b/, 'maul-unfaded'],
  [/\b(?:javelin|jabalina)\b/, 'javelin-unfaded'], [/\b(?:spear|lanza)\b/, 'spear-unfaded'], [/\b(?:trident|tridente)\b/, 'trident-unfaded'],
  [/\b(?:glaive|guja)\b/, 'glaive-unfaded'], [/\b(?:halberd|alabarda)\b/, 'halberd-unfaded'], [/\b(?:pike|pica)\b/, 'pike-unfaded'], [/\b(?:quarterstaff|baston)\b/, 'quarterstaff-unfaded'],
  [/\b(?:sling|honda)\b/, 'sling-unfaded'], [/\b(?:rock|roca|piedra)\b/, 'throw'],
];

/** El archivo de src/assets/bg3 que le va a una acción por su nombre, o null. */
export function iconoDeAccion(nombre: string): string | null {
  const n = normalizarBg3(nombre);
  return ICONO_DE_ACCION.find(([re]) => re.test(n))?.[1] ?? null;
}
