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
  verbs: string[]
}

export const RARITIES: Rarity[] = [
  {
    id: 'commun',
    label: 'Commun',
    weight: 55,
    color: '#A8A8A8',
    glow: '#D0D0D0',
    animation: 'none',
    glyphs: ['·', '✢', '✳', '✶', '✻', '✽', '✻', '✶', '✳', '✢'],
    verbs: [
      'Réfléchir', 'Calculer', 'Cogiter', 'Mijoter', 'Bricoler', 'Ruminer',
      'Chercher', 'Peaufiner', 'Trifouiller', 'Gamberger', 'Mouliner', 'Potasser',
    ],
  },
  {
    id: 'rare',
    label: 'Rare',
    weight: 25,
    color: '#3D8BFF',
    glow: '#A8CCFF',
    animation: 'pulse',
    glyphs: ['◐', '◓', '◑', '◒'],
    verbs: [
      'Turbiner', 'Phosphorer', 'Concocter', 'Échafauder', 'Mitonner',
      'Bidouiller', 'Orchestrer', 'Fignoler', 'Débroussailler',
    ],
  },
  {
    id: 'super-rare',
    label: 'Super rare',
    weight: 12,
    color: '#A259FF',
    glow: '#E2CCFF',
    animation: 'wave',
    glyphs: ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'],
    verbs: [
      'Alchimiser', 'Tricoter du code', 'Distiller', 'Ciseler',
      'Sculpter des octets', 'Infuser des idées', 'Polir les pixels',
    ],
  },
  {
    id: 'epique',
    label: 'Épique',
    weight: 5,
    color: '#FF4FA3',
    glow: '#FFC2E0',
    animation: 'sparkle',
    glyphs: ['◇', '◈', '◆', '◈'],
    verbs: [
      'Invoquer les octets', 'Forger des runes', 'Dompter le compilateur',
      "Plier l'espace-temps", 'Déchaîner la tempête',
    ],
  },
  {
    id: 'legendaire',
    label: 'Légendaire',
    weight: 2.5,
    color: '#FFB800',
    glow: '#FFF3B0',
    animation: 'gold',
    glyphs: ['☆', '✧', '★', '✦', '★', '✧'],
    verbs: [
      'Réveiller le dragon', "Consulter l'Oracle", 'Chevaucher la comète',
      'Forger la lame ancestrale', 'Graver les tables de la loi',
    ],
  },
  {
    id: 'mythique',
    label: 'Mythique',
    weight: 0.5,
    color: '#FF3B3B',
    glow: '#FFFFFF',
    animation: 'rainbow',
    glyphs: ['✺', '✹', '✸', '✷', '✶', '✷', '✸', '✹'],
    verbs: [
      'Réécrire la réalité', 'Converser avec le Néant', 'Défier les dieux du code',
      'Tisser le multivers', 'Allumer le Big Bang',
    ],
  },
]

export const TOTAL_WEIGHT = RARITIES.reduce((sum, r) => sum + r.weight, 0)

export const rarityOf = (id: RarityId): Rarity =>
  RARITIES.find(r => r.id === id) ?? RARITIES[0]!

/** Weighted draw; `random` is injectable for tests. */
export const draw = (random: () => number = Math.random): { rarity: Rarity; verb: string } => {
  let ticket = random() * TOTAL_WEIGHT
  let rarity = RARITIES[RARITIES.length - 1]!
  for (const r of RARITIES) {
    if (ticket < r.weight) {
      rarity = r
      break
    }
    ticket -= r.weight
  }
  const verb = rarity.verbs[Math.floor(random() * rarity.verbs.length)] ?? rarity.verbs[0]!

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
