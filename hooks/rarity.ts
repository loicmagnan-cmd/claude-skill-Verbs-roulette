import type { RarityId } from '../types'

export type Animation = 'none' | 'pulse' | 'wave' | 'sparkle' | 'gold' | 'rainbow'

export type Rarity = {
  id: RarityId
  label: string
  /** Relative weight of the draw (they add up to 100, so it reads as %). */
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
}

export const RARITIES: Rarity[] = [
  {
    id: 'common',
    label: 'Common',
    weight: 55,
    color: '#A8A8A8',
    glow: '#D0D0D0',
    animation: 'none',
    glyphs: ['·', '✢', '✳', '✶', '✻', '✽', '✻', '✶', '✳', '✢'],
    verbs: [],
  },
  {
    id: 'rare',
    label: 'Rare',
    weight: 25,
    color: '#3D8BFF',
    glow: '#A8CCFF',
    animation: 'pulse',
    glyphs: ['◐', '◓', '◑', '◒'],
    verbs: [],
  },
  {
    id: 'super-rare',
    label: 'Super Rare',
    weight: 12,
    color: '#A259FF',
    glow: '#E2CCFF',
    animation: 'wave',
    glyphs: ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'],
    verbs: [],
  },
  {
    id: 'epic',
    label: 'Epic',
    weight: 5,
    color: '#FF4FA3',
    glow: '#FFC2E0',
    animation: 'sparkle',
    glyphs: ['◇', '◈', '◆', '◈'],
    verbs: [
      'Thunderclapping', 'Stormbrewing', 'Hexcrafting', 'Wizardizing', 'Comet-surfing',
      'Moonbaking', 'Spellslinging', 'Starforging', 'Dragon-herding', 'Glitterbombing',
    ],
  },
  {
    id: 'legendary',
    label: 'Legendary',
    weight: 2.5,
    color: '#FFB800',
    glow: '#FFF3B0',
    animation: 'gold',
    glyphs: ['☆', '✧', '★', '✦', '★', '✧'],
    verbs: [
      'Phoenixing', 'Kraken-taming', 'Lightning-bottling', 'Myth-making', 'Starweaving',
      'Mountain-moving', 'Sun-flambéing', 'Gold-spinning',
    ],
  },
  {
    id: 'mythic',
    label: 'Mythic',
    weight: 0.5,
    color: '#FF3B3B',
    glow: '#FFFFFF',
    animation: 'rainbow',
    glyphs: ['✺', '✹', '✸', '✷', '✶', '✷', '✸', '✹'],
    verbs: [
      'Big-Banging', 'Reality-bending', 'Universe-kneading', 'Multiverse-marinating',
      'Infinity-whisking', 'Spacetime-julienning', 'Cosmos-percolating',
    ],
  },
]

export const TOTAL_WEIGHT = RARITIES.reduce((sum, r) => sum + r.weight, 0)

export const rarityOf = (id: RarityId): Rarity =>
  RARITIES.find(r => r.id === id) ?? RARITIES[0]!

/**
 * Weighted draw; `random` is injectable for tests. `verb` is null where the
 * rarity keeps Claude Code's own verb.
 */
export const draw = (random: () => number = Math.random): { rarity: Rarity; verb: string | null } => {
  let ticket = random() * TOTAL_WEIGHT
  let rarity = RARITIES[RARITIES.length - 1]!
  for (const r of RARITIES) {
    if (ticket < r.weight) {
      rarity = r
      break
    }
    ticket -= r.weight
  }
  const verb = rarity.verbs.length === 0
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
