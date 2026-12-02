// Cómo se comparan los nombres de un rasgo de la app («Patient Defense», «Metamagic: Twinned Spell») con los títulos de
// bg3.wiki («Patient Defence», «Metamagic:_Twinned_Spell»): en minúsculas, sin tildes, sin paréntesis ni signos y con
// el inglés británico de la wiki pasado al americano de 5etools. Lo usan scripts/bg3/iconos-tablero.ts al hacer el
// índice y ui/iconosBg3.ts al buscar en él.

export function normalizarBg3(s: string): string {
  let t = s;
  try { t = decodeURIComponent(s); } catch { /* un «%» suelto: se queda como está */ }
  return t.replace(/_/g, ' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[’‘]/g, "'").replace(/\([^)]*\)/g, ' ')
    .replace(/armour/g, 'armor').replace(/defence/g, 'defense').replace(/favour/g, 'favor').replace(/colour/g, 'color')
    .replace(/manoeuvre/g, 'maneuver').replace(/agonis/g, 'agoniz').replace(/vigour/g, 'vigor').replace(/valour/g, 'valor')
    .replace(/paralys/g, 'paralyz').replace(/duellist/g, 'duelist').replace(/honour/g, 'honor').replace(/centre/g, 'center')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}
