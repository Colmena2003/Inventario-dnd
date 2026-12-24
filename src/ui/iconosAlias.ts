// El icono de lo que Baldur's Gate 3 no trae o llama de otra manera: opciones de clase y dotes del compendio que
// se eligen en cartas (creador y subida de nivel) y salen luego en la ficha. Cada una, con el dibujo que mejor cuenta lo que
// hace. iconosAlias.test.ts comprueba que todas tienen uno y que existe.

/** Archivo de src/assets/bg3 → nombres en inglés que lo llevan, separados por «;». */
const POR_ICONO: Record<string, string> = {
  // ── Invocaciones sobrenaturales ──
  'fly': 'Ascendant Step', 'moonbeam': 'Aspect of the Moon', 'command-approach': 'Bewitching Whispers', 'amulets': 'Bond of the Talisman; Pact of the Talisman',
  'hold-person': 'Chains of Carceri', 'poison-mist': 'Cloak of Flies; Putrefy', 'lifedrinker': 'Devouring Blade', 'iron-mind': 'Eldritch Mind; Boon of the Iron Mind',
  'third-eye-see-invisibility': 'Eldritch Sight; Mark of Detection; Greater Mark of Detection', 'power-word-ruin': 'Eldritch Smite', 'sharpshooter-all-in': 'Eldritch Spear; Seeking Shot; Sharp Eye',
  'book-of-ancient-secrets': 'Eyes of the Rune Keeper', 'book-parchment-b-item': 'Far Scribe; Mark of Scribing; Greater Mark of Scribing', 'read-thoughts': 'Gaze of Two Minds; Telepathic',
  'rend-vision': 'Ghostly Gaze', 'conjure-elemental-water-elemental': 'Gift of the Depths', 'regain-hit-points': 'Gift of the Ever-Living Ones; Boon of Recovery', 'preserve-life': 'Gift of the Protectors',
  'grasping-pull': 'Grasp of Hadar', 'find-familiar-imp': 'Investment of the Chain Master; Familiar Friend', 'ray-of-frost': 'Lance of Lethargy; Breath of Winter; Cold Caster', 'magic-initiate-warlock': 'Lessons of the First Ones; Eldritch Adept',
  'bestow-curse-dread': 'Maddening Hex; Shadowmoor Hexer; Boon of Terror', 'disguise-self': 'Master of Myriad Forms; Boon of Fluid Forms; Second Skin', 'improved-minor-illusion': 'Misty Visions; Illusion Adept', 'protection': 'Protection of the Talisman',
  'reflective-shell': 'Rebuke of the Talisman; Rebuke', 'reapply-hex': 'Relentless Hex', 'invisibility-spell': 'Shroud of Shadow; Fade Away; Boon of the Night Spirit', 'extra-attack': 'Thirsting Blade',
  'otiluke-s-freezing-sphere': 'Tomb of Levistus; Frost Rune', 'misty-escape': 'Trickster\'s Escape; Boon of Misty Escape', 'animate-dead-skeleton': 'Undying Servitude; Necromancy Adept', 'expert-divination': 'Visions of Distant Realms; Divination Adept',
  'speak-with-animals': 'Voice of the Chain Master', 'devils-sight': 'Witch Sight; Boon of Truesight',
  // ── Maniobras ──
  'stealth': 'Ambush; Skulker', 'redirect-attack': 'Bait and Switch', 'intimidation': 'Commanding Presence', 'grappled-condition': 'Grappling Strike; Grappler; Mark of Handling; Greater Mark of Handling',
  'charger-weapon-attack': 'Lunging Attack', 'manoeuvring-attack-melee': 'Maneuvering Attack', 'riposte': 'Parry; Interception', 'throw': 'Quick Toss; Returning Weapon', 'insight': 'Tactical Assessment; Observant',
  // ── Infusiones ──
  'heavy-armour-master': 'Arcane Propulsion Armor; Knight of the Crown', 'bull-s-strength': 'Armor of Magical Strength; Vigor of the Hill Giant', 'boots': 'Boots of the Winding Path', 'war-caster-concentration': 'Enhanced Arcane Focus',
  'armour-class': 'Enhanced Defense; Dragon Hide', 'elemental-weapon': 'Enhanced Weapon', 'helmets': 'Helm of Awareness', 'summon-companion': 'Homunculus Servant', 'concentration': 'Mind Sharpener; Keen Mind',
  'sacred-weapon': 'Radiant Weapon', 'ranged-attack': 'Repeating Shot', 'alchemy': 'Replicate Magic Item; Crafter', 'shield-master': 'Repulsion Shield; Mark of Sentinel; Greater Mark of Sentinel',
  'protection-from-energy': 'Resistant Armor; Boon of Energy Resistance; Spell Resistant', 'rings': 'Spell-Refueling Ring',
  // ── Estilos de combate ──
  'magic-initiate-cleric': 'Blessed Warrior', 'blindness': 'Blind Fighting', 'magic-initiate-druid': 'Druidic Warrior; Wood Elf Magic; Emerald Enclave Fledgling', 'duelling': 'Dueling', 'superiority-die-d8': 'Superior Technique',
  'thrown': 'Thrown Weapon Fighting', 'martial-arts-bonus-unarmed-strike': 'Unarmed Fighting; Tyro of the Gauntlet',
  // ── Disparos arcanos y disciplinas ──
  'arcane-shot-banishing-arrow': 'Banishing Shot; Banishing Arrow', 'arcane-shot-beguiling-arrow': 'Beguiling Shot; Beguiling Arrow', 'arcane-shot-bursting-arrow': 'Bursting Shot; Bursting Arrow', 'arcane-shot-enfeebling-arrow': 'Enfeebling Shot; Enfeebling Arrow',
  'arcane-shot-grasping-arrow': 'Grasping Shot; Grasping Arrow', 'arcane-shot-shadow-arrow': 'Shadow Shot; Shadow Arrow',
  'harmony-of-fire-and-water': 'Elemental Attunement', 'stone-camouflage': 'Eternal Mountain Defense; Dwarven Fortitude', 'fangs-of-the-fire-snake': 'River of Hungry Flame', 'shaping-of-the-ice': 'Shape the Flowing River',
  'fist-of-unbroken-air': 'Unbroken Air', 'seismic-strike': 'Wave of Rolling Earth', 'elemental-affinity-damage': 'Transmuted Spell; Elemental Familiar',
  // ── Runas ──
  'fog-cloud': 'Cloud Rune; Cloying Mists; Mist Walker', 'fire-shield-warm': 'Fire Rune; Ember of the Fire Giant', 'ursine-reinforcements': 'Hill Rune', 'petrified-condition': 'Stone Rune; Keenness of the Stone Giant', 'heart-of-the-storm-lightning': 'Storm Rune; Soul of the Storm Giant; Boon of the Furious Storm',
  // ── Dotes ──
  'abilities': 'Ability Score Improvement', 'illithid-power': 'Aberrant Anatomy; Aberrant Dragonmark; Greater Aberrant Mark', 'arcane-ward-condition': 'Abjuration Adept; Arcane Safeguard; Mark of Warding; Greater Mark of Warding',
  'necrotic-damage': 'Adept of the Black Robes', 'fire-damage': 'Adept of the Red Robes', 'radiant-damage': 'Adept of the White Robes', 'steadfast-strike': 'Agent of Order; Order\'s Resilience', 'perform-violin': 'Arcane Artist; Musician; Boon of Revelry; Tireless Reveler',
  'persuasion': 'Arcane Eloquence; Inspiring Leader; Lordly Resolve; Boon of Communication; Linguist', 'magical-ambush': 'Arcane Infiltrator; Spell Subterfuge', 'portent': 'Arcane Omens; Cartomancer; Boon of Fate', 'wild-magic-explosive-healing': 'Arcane Overload; Boon of Erupting Spellpower',
  'speak-with-dead': 'Arcane Undertaker; Gathered Whispers; Echoing Soul', 'war-magic': 'Arcane Warrior', 'experimental-alchemy': 'Artificer Initiate', 'bhaal': 'Baleful Scion', 'grenade': 'Bomber',
  'dawnburst-strike': 'Boon of Blazing Dawn', 'bloodrender': 'Boon of Bloodshed', 'hp': 'Boon of Bountiful Health; Boon of Fortitude', 'martial-prodigy': 'Boon of Combat Prowess; Fighting Initiate', 'relentless-endurance': 'Boon of Desperate Resilience; Survivor; Orcish Fury', 'benign-transposition-teleport': 'Boon of Dimensional Travel; Portal Jumper',
  'radiance-of-the-dawn': 'Boon of Exquisite Radiance', 'luck-point-resource': 'Boon of Fortune\'s Favor; Bountiful Luck; Second Chance', 'improved-critical-hit': 'Boon of Irresistible Offense', 'shadow-walk': 'Boon of Looming Shadows; Living Shadow; Mark of Shadow; Greater Mark of Shadow',
  'spellbook': 'Boon of Magic School Mastery; Magic Connoisseur; Strixhaven Initiate; Initiate of High Sorcery', 'dipped-poison-attack': 'Boon of Poison Mastery; Poisoner', 'sorcery-points': 'Boon of Siberys; Potent Dragonmark', 'skilled': 'Boon of Skill; Skill Expert; Prodigy', 'fast-movement': 'Boon of Speed; Speedy; Squat Nimbleness',
  'spell-slot': 'Boon of Spell Recall', 'lathander-s-light': 'Boon of the Bright Sun; Child of the Sun; Light Bringer', 'false-life': 'Boon of the Soul Drinker; Vampire Touched', 'camp-supplies': 'Chef; Mark of Hospitality; Greater Mark of Hospitality', 'tides-of-chaos': 'Cohort of Chaos',
  'conjure-elemental-air-elemental': 'Conjuration Adept', 'bludgeoning-damage': 'Crusher', 'tiamat': 'Cult of the Dragon Initiate', 'spiteful-suffering': 'Delicious Pain', 'divine-favour': 'Divinely Favored; Righteous Heritor', 'dreadful-aspect': 'Dragon Fear', 'draconic-resilience': 'Dragonscarred',
  'faerie-fire': 'Drow High Magic; Fairy Trickster', 'advantage': 'Elven Accuracy', 'hypnotic-gaze': 'Enchantment Adept', 'forest': 'Enclave Magic', 'sculpt-spells': 'Evocation Adept', 'misty-step': 'Fey Teleportation; Fey Touched; Fey-Touched; Mark of Passage; Greater Mark of Passage',
  'hellflame-cleave': 'Flames of Phlegethos', 'frigid-blade': 'Fury of the Frost Giant', 'conjure-minor-elemental-azer': 'Genie Magic', 'chromatic-orb': 'Gift of the Chromatic Dragon', 'psychic-damage': 'Gift of the Gem Dragon', 'bahamut': 'Gift of the Metallic Dragon; Knight of the Sword',
  'hunter-s-mark': 'Mark of Finding; Greater Mark of Finding', 'healing': 'Mark of Healing; Greater Mark of Healing; Healer', 'fast-hands': 'Mark of Making; Greater Mark of Making; Zhentarim Tactics', 'lightning-damage': 'Mark of Storm; Greater Mark of Storm',
  'wild-magic-blur': 'Guile of the Cloud Giant', 'hand-crossbows': 'Gunner', 'performance': 'Harper Agent; Harper Teamwork', 'poison-resistance-full': 'Infernal Constitution', 'mortal-reminder': 'Knight of the Rose', 'champion-challenge': 'Lords\' Alliance Agent; Purple Dragon Commandant; Purple Dragon Rook',
  'charmed-condition': 'Love Bites; Treacherous Allure; Vampire\'s Plaything', 'weapons': 'Martial Weapon Training', 'create-sorcery-points': 'Metamagic Adept', 'boar-charge': 'Mounted Combatant', 'mystra': 'Mythal Touched', 'fiendish-resilience': 'Otherworldly Familiar',
  'planar-ally': 'Outlands Envoy; Scion of the Outer Planes; Planar Wanderer', 'piercing-damage': 'Piercer', 'blade-of-rime': 'Revenant Blade', 'glyph-of-warding-detonation': 'Rune Shaper', 'shadow-step': 'Shadow Touched; Shadow-Touched', 'slashing-damage': 'Slasher', 'healing-radiance': 'Soothing Familiar',
  'sacred-flame': 'Spellfire Adept; Spellfire Spark', 'ranger-knight': 'Squire of Solamnia', 'dirty-trick-sand-toss': 'Street Justice; Zhentarim Ruffian', 'giant-s-rage': 'Strike of the Giants', 'find-familiar-cat': 'Strixhaven Mascot', 'gaseous-form': 'Svirfneblin Magic', 'symbiotic-entity': 'Symbiotic Being',
  'telekinesis': 'Telekinetic', 'transmuter-s-stone-constitution': 'Transmutation Adept; Transmuted Anatomy', 'sunbeam': 'Vampire Hunter', 'wolf-companion': 'Warlike Familiar', 'perception': 'Watchers',
};

/** Cada nombre con su icono. */
export const ALIAS_COMPENDIO: [nombre: string, icono: string][] = Object.entries(POR_ICONO).flatMap(([icono, l]) => l.split(';').map((n): [string, string] => [n.trim(), icono]));
