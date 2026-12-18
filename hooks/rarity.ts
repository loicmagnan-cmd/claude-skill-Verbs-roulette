import type { RarityId } from '../types'

export type Animation =
  | 'none' | 'pulse' | 'wave' | 'sparkle' | 'gold' | 'rainbow'
  | 'ember' | 'halo'
  /** The top three: three-row scenes drawn by fx.ts. */
  | 'neon' | 'aurora' | 'fable'

export type Rarity = {
  id: RarityId
  label: string
  /** Relative weight of the draw, in hundredths of a percent (they add up to 10 000). */
  weight: number
  color: string
  /** The bright tone the animations flash to. */
  glow: string
  animation: Animation
  /** The glyph frames turning in front of the verb. */
  glyphs: string[]
  /**
   * Verbs exclusive to this rarity. Empty: the rarity keeps Claude Code's own
   * verb for the turn (the original list), only dressed in its color.
   */
  verbs: string[]
  /**
   * Chance (0..1) that a pull of this rarity still keeps Claude Code's own verb
   * although it has exclusive verbs. Absent: always an exclusive verb.
   */
  keepsOriginal?: number
}

export const RARITIES: Rarity[] = [
  {
    id: 'common',
    label: 'Common',
    weight: 5444,
    color: '#A8A8A8',
    glow: '#D0D0D0',
    animation: 'none',
    glyphs: ['·', '✢', '✳', '✶', '✻', '✽', '✻', '✶', '✳', '✢'],
    verbs: [],
  },
  {
    id: 'rare',
    label: 'Rare',
    weight: 2500,
    color: '#3D8BFF',
    glow: '#A8CCFF',
    animation: 'pulse',
    glyphs: ['◐', '◓', '◑', '◒'],
    // Half the time Claude Code's own verb, half the time one of these.
    keepsOriginal: 0.5,
    verbs: [
      'Petetonseuming', 'Roro-ing', 'Evanning', 'Marchouing', 'Tracassing', 'Gluciding',
      'Al-Arabia-ing',
    ],
  },
  {
    id: 'super-rare',
    label: 'Super Rare',
    weight: 1200,
    color: '#A259FF',
    glow: '#E2CCFF',
    animation: 'wave',
    glyphs: ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'],
    keepsOriginal: 0.5,
    verbs: [
      'Valdinguing', 'Tunneling', 'Pistouilling', "Y'aLantiloping", 'Cédenlagerering',
      'Neuilling', 'GrosBSing',
    ],
  },
  {
    id: 'epic',
    label: 'Epic',
    weight: 500,
    color: '#FF4FA3',
    glow: '#FFC2E0',
    animation: 'sparkle',
    glyphs: ['◇', '◈', '◆', '◈'],
    verbs: [
      'Thunderclapping', 'Stormbrewing', 'Hexcrafting', 'Wizardizing', 'Glitterbombing',
      'Spellslinging', 'Moonbaking', 'Wizzbanging', 'Baguetting', 'Bidouilling', 'Euhhhing',
      'Gooning', 'Fist-fucking', 'Gros-dogging', 'Tictacing', 'Big-zouking', 'Blobibloping',
      'Toutoutatating',
    ],
  },
  {
    id: 'legendary',
    label: 'Legendary',
    weight: 250,
    color: '#FFB800',
    glow: '#FFF3B0',
    animation: 'gold',
    glyphs: ['☆', '✧', '★', '✦', '★', '✧'],
    verbs: [
      'Phoenixing', 'Krakenslapping', 'Unicornifying', 'Kazooing', 'Croissantifying',
      'Saperlipopetting', 'Sacrebleuing', 'Mythmaking', 'Carjacking', 'Oh-là-là-ing',
      'Gold-spinning', 'ShinyDicking', 'Tikitaking', 'Patrick-brueling', 'ReineMemouning',
      'Pussy-slayering', "BigBlackd'Avignoning",
    ],
  },
  {
    id: 'mythic',
    label: 'Mythic',
    weight: 50,
    color: '#FF3B3B',
    glow: '#FFFFFF',
    animation: 'rainbow',
    glyphs: ['✺', '✹', '✸', '✷', '✶', '✷', '✸', '✹'],
    verbs: [
      'Big-Banging', 'Spaghettifying', 'Galaxifying', 'Cosmonauting', 'Blackholing',
      'Supernovaing', 'Multiversing', 'Ratatouilling', 'Bouillabaissing', 'Cappucining',
      'Tasty-crousting', 'Dobraziling', 'Winxing', 'Baddiesing',
    ],
  },
  {
    id: 'ancestral',
    label: 'Ancestral',
    weight: 30,
    color: '#C2410C',
    glow: '#FBBF24',
    animation: 'ember',
    glyphs: ['ᚠ', 'ᚢ', 'ᚦ', 'ᚨ', 'ᚱ', 'ᚲ', 'ᚷ', 'ᚹ'],
    verbs: [
      'Goleming', 'Fossilizing', 'Mammothing', 'Dinoburping', 'Menhiring', 'Néanderthaling',
      'Troglodyting', 'Grandpapying', 'Pterodactyling', 'Rune-scribbling', 'Big-goleming',
      'Taichi-chuaning', 'Tigring', 'Carabistouilling',
    ],
  },
  {
    id: 'divine',
    label: 'Divin',
    weight: 15,
    color: '#FFE08A',
    glow: '#FFFFFF',
    animation: 'halo',
    glyphs: ['☼', '☀', '✺', '☀'],
    verbs: [
      'Alléluiaing', 'Haloing', 'Chérubinning', 'Miraculating', 'Nimbusing', 'Harpnoodling',
      'Angelbonking', 'Paradising', 'Bénédictioning', 'Inshalla-ing', 'Wallahing',
      'CraneChauveQuiReflecting',
    ],
  },
  {
    id: 'ultimate',
    label: 'Ultime',
    weight: 7,
    color: '#00F0FF',
    glow: '#FF2BD6',
    animation: 'neon',
    glyphs: ['✛', '✜', '✢', '✣', '✤', '✥', '✤', '✣', '✢', '✜'],
    verbs: [
      'Top1-ing', 'Finalbossing', 'Kabooming', 'Turbowobbling', 'Mégakiffing',
      'Pouetpouetting', 'Clowncarring', 'Gigabonking', 'Pie-launching', 'Top2-ing',
      'Ragebaiting', 'Skibidi-toileting',
    ],
  },
  {
    id: 'transcendent',
    label: 'Transcendant',
    weight: 3,
    color: '#B388FF',
    glow: '#FFFFFF',
    animation: 'aurora',
    glyphs: ['◜', '◝', '◞', '◟'],
    verbs: [
      'Fourth-wall-breaking', 'Nirvanaing', 'Karmakazooing', 'Zenitudeing',
      'Lâcher-prise-ing', 'Astralizing', 'Egodissolving', 'Ommmming', 'Thirdeyewinking',
      'Rechering', 'LaPÔse-ing',
    ],
  },
  {
    id: 'fable',
    label: 'Fable de la Fontaine',
    weight: 1,
    color: '#E8B04B',
    glow: '#FFF6DA',
    animation: 'fable',
    glyphs: ['❦', '❧', '❦', '☙'],
    // The one and only.
    verbs: ['Once-Upon-A-Timing'],
  },
]

/** At this rank or above, a pull also raises a toast. */
export const isBigPull = (id: RarityId): boolean =>
  RARITIES.findIndex(r => r.id === id) >= RARITIES.findIndex(r => r.id === 'legendary')

/** Drop rate as a percentage, with as many decimals as it needs to not read 0. */
export const oddsLabel = (r: Rarity): string => {
  const pct = (r.weight / TOTAL_WEIGHT) * 100
  return pct >= 1 ? pct.toFixed(1) : pct >= 0.1 ? pct.toFixed(2) : pct.toFixed(3)
}

export const TOTAL_WEIGHT = RARITIES.reduce((sum, r) => sum + r.weight, 0)

export const rarityOf = (id: RarityId): Rarity =>
  RARITIES.find(r => r.id === id) ?? RARITIES[0]!

/** The rarity a /gacha force argument names: its id or its label, any case. */
export const findRarity = (name: string): Rarity | undefined => {
  const q = name.trim().toLowerCase()
  return RARITIES.find(r => r.id === q || r.label.toLowerCase() === q)
}

/**
 * Weighted draw, or a draw within `forced` alone; `random` is injectable for tests. `verb` is null where the
 * rarity keeps Claude Code's own verb.
 */
export const draw = (
  random: () => number = Math.random,
  forced: RarityId | null = null,
): { rarity: Rarity; verb: string | null } => {
  let rarity = RARITIES[RARITIES.length - 1]!
  if (forced) {
    rarity = rarityOf(forced)
  } else {
    let ticket = random() * TOTAL_WEIGHT
    for (const r of RARITIES) {
      if (ticket < r.weight) {
        rarity = r
        break
      }
      ticket -= r.weight
    }
  }
  const verb = rarity.verbs.length === 0 || (rarity.keepsOriginal !== undefined && random() < rarity.keepsOriginal)
    ? null
    : rarity.verbs[Math.floor(random() * rarity.verbs.length)] ?? rarity.verbs[0]!

  return { rarity, verb }
}

/** HSL (h in degrees, s and l in 0..1) to #rrggbb, for the rainbow. */
export const hsl = (h: number, s: number, l: number): string => {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  const hex = (x: number) => Math.round(x * 255).toString(16).padStart(2, '0')

  return `#${hex(f(0))}${hex(f(8))}${hex(f(4))}`
}
