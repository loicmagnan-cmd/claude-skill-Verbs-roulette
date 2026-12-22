/**
 * The multi-row scenes (Ancestral, Ultime, Transcendant, Fable de la
 * Fontaine) as plain rows of styled cells, from a time in seconds.
 *
 * Everything moves on continuous time with 24-bit color blends (no frame
 * flipping): spinner-line.tsx draws the rows with Text,
 * tools/preview.ts with ANSI escapes in a bare terminal. No value imports, so
 * Node can run this file as is.
 */

export type Cell = { ch: string; fg?: string; bg?: string; bold?: boolean; italic?: boolean; dim?: boolean }
export type Row = Cell[]
export type TopId = 'ancestral' | 'ultimate' | 'transcendent' | 'fable'

export const isTopFx = (id: string): id is TopId =>
  id === 'ancestral' || id === 'ultimate' || id === 'transcendent' || id === 'fable'

// ---------------------------------------------------------------- color math

type RGB = [number, number, number]
const cache = new Map<string, RGB>()

const toRgb = (hex: string): RGB => {
  let c = cache.get(hex)
  if (!c) {
    const v = parseInt(hex.slice(1), 16)
    c = [(v >> 16) & 255, (v >> 8) & 255, v & 255]
    cache.set(hex, c)
  }
  return c
}

const byte = (x: number): string => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x)

/** a blended toward b by k (0..1). */
export const mix = (a: string, b: string, k: number): string => {
  const A = toRgb(a)
  const B = toRgb(b)
  const c = clamp01(k)
  return `#${byte(A[0] + (B[0] - A[0]) * c)}${byte(A[1] + (B[1] - A[1]) * c)}${byte(A[2] + (B[2] - A[2]) * c)}`
}

/** A looping gradient through `stops`, x in turns (1 = once around). */
const ramp = (stops: string[], x: number): string => {
  const p = (((x % 1) + 1) % 1) * stops.length
  const i = Math.floor(p)
  return mix(stops[i]!, stops[(i + 1) % stops.length]!, ease(p - i))
}

const ease = (x: number): number => {
  const c = clamp01(x)
  return c * c * (3 - 2 * c)
}
const gauss = (d: number, w: number): number => Math.exp(-(d * d) / (2 * w * w))
const wave = (x: number): number => 0.5 + 0.5 * Math.sin(x)

/** Deterministic noise in 0..1. */
const noise = (i: number, f: number): number => {
  let h = (i * 374_761_393 + f * 668_265_263) | 0
  h = Math.imul(h ^ (h >>> 13), 1_274_126_177)
  return ((h ^ (h >>> 16)) >>> 0) / 4_294_967_296
}

const text = (s: string, style: Omit<Cell, 'ch'> = {}): Cell[] => Array.from(s).map(ch => ({ ch, ...style }))

// ---------------------------------------------------------------- light streaks

type Streak = { speed: number; offset: number; len: number; every?: number }

/** How lit cell x of a row w wide is by streaks running across it (0..1); dir 1 runs left to right. */
const streakLight = (x: number, w: number, t: number, dir: 1 | -1, streaks: Streak[]): number => {
  const xx = dir === 1 ? x : w - 1 - x
  let k = 0
  for (const s of streaks) {
    const span = w + s.len + 6
    const run = t * s.speed + s.offset
    if (s.every && Math.floor(run / span) % s.every !== 0) continue
    const head = (run % span) - 3
    const d = head - xx
    if (d > -1 && d < s.len) {
      k = Math.max(k, d < 0 ? 1 + d : Math.pow(1 - d / s.len, 1.6))
    }
  }
  return k
}

const streakChar = (k: number): string => (k > 0.82 ? '━' : k > 0.5 ? '─' : k > 0.22 ? '╌' : k > 0.06 ? '·' : ' ')

// ---------------------------------------------------------------- Ancestral: Tisonnerre, the old ember wyrm

/**
 * Tisonnerre is this mod's own dragon: a long verdigris wyrm with ram's horns,
 * a silver mane and beard, and gold runes along its flank. It is painted in
 * pixels, two to a cell (▀ and ▄), on PW x PH.
 */
const PW = 60
const PH = 16
const DRAGON = 11 // seconds, one pass of the dragon
const BREATH = 2 // when the fire leaves its mouth
const CRASH = 2.45 // when it hits the line
const BREATH_END = 5
const LEAVES_AT = 5.3

type Pixels = (string | null)[][]

const JADE = ['#17443F', '#1F6158', '#2E8B78', '#5DB89C']
const WYRM: Record<string, string> = {
  H: '#E9DDBB', // horns
  h: '#B39F73',
  G: '#2E8B78', // scales
  g: '#5DB89C',
  J: '#1F6158',
  M: '#DCE6E8', // mane and beard
  m: '#9FB3BA',
  T: '#FFFFFF', // teeth
  E: '#FFD84A', // eye
  R: '#8A2432', // throat
}
const HEAD_SHUT = [
  '......HHH..',
  '.....H..hH.',
  '...ggGH.hM.',
  '.gggEGGhMMm',
  'GGGGGGGGMMm',
  'JJJJJJGGMm.',
  '..Mm.JJMm..',
  '.Mm..Mm....',
]
const HEAD_OPEN = [
  '......HHH..',
  '.....H..hH.',
  '.ggggGH.hM.',
  'GGGGEGGhMMm',
  'GTGTGGGGMMm',
  '...RRRGGMm.',
  '.TJTJJJMm..',
  '..Mm.JJm...',
  '..M..Mm....',
]

const HEAT = ['#3B0A05', '#7A2E0E', '#C2410C', '#F97316', '#FBBF24', '#FFF1B0', '#FFFFFF']
/** The color of a flame at k: 0 is a dying ember, 1 is white-hot. */
const heatAt = (k: number): string => {
  const p = clamp01(k) * (HEAT.length - 1)
  const i = Math.min(HEAT.length - 2, Math.floor(p))
  return mix(HEAT[i]!, HEAT[i + 1]!, p - i)
}

/** Smooth noise: `noise` blended between the whole points around (x, y). */
const flow = (x: number, y: number): number => {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const u = ease(x - xi)
  const v = ease(y - yi)
  const top = noise(xi, yi) * (1 - u) + noise(xi + 1, yi) * u
  const low = noise(xi, yi + 1) * (1 - u) + noise(xi + 1, yi + 1) * u
  return top * (1 - v) + low * v
}

const plot = (px: Pixels, x: number, y: number, color: string): void => {
  const xx = Math.round(x)
  const yy = Math.round(y)
  if (yy >= 0 && yy < PH && xx >= 0 && xx < PW) px[yy]![xx] = color
}

/** How hard the line burns at st, `d` columns from where the fire hit it (0..1). */
const burning = (st: number, d: number): number => {
  const age = st - CRASH - d / 45 // the blaze runs outward
  if (age < 0) return 0
  return ease(age / 0.12) * (st < BREATH_END ? 1 : Math.exp(-(st - BREATH_END) * 0.75))
}

const drawWyrm = (px: Pixels, st: number, t: number): { mouthX: number; mouthY: number } => {
  // It glides in from the right, hovers while it burns the line, then flies off over the blaze.
  const away = Math.max(0, st - LEAVES_AT)
  const x = 36 + 42 * Math.pow(1 - clamp01(st / 1.5), 2) - 14 * away * away - 6 * away
  const recoil = st > BREATH && st < BREATH_END ? 1 : 0
  const y = 5 + Math.sin(t * 2.6) * 0.8 + recoil * 0.5 * Math.sin(t * 31)

  const spine = (i: number) => ({
    x: x + 4 + i * 1.25,
    y: y + 1.5 + Math.sin(i * 0.36 - t * 4.2) * Math.min(3.4, i * 0.3),
  })
  const N = 30

  // The far wing, then the body, then the near wing.
  const flap = Math.sin(t * 6.5)
  const wing = (at: number, reach: number, dark: boolean) => {
    const root = spine(at)
    // A swept spar up to the wing tip, then a membrane falling away in a hollow curve.
    for (let d = 0; d <= 15; d++) {
      const span = d <= 6 ? (d + 1) / 7 : Math.pow(1 - (d - 6) / 10, 1.7)
      const tip = -(3.4 + flap * 5) * reach * span
      const len = Math.abs(tip)
      for (let k = 0; k <= len; k++) {
        const bone = d <= 6 ? k > len - 1.4 : Math.abs(k / Math.max(1, Math.abs(tip / span)) - (1.55 - d * 0.1)) < 0.07
        const c = bone ? JADE[3]! : mix('#5A2F14', '#D08A3C', k / 8)
        plot(px, root.x + d, root.y + Math.sign(tip) * k, dark ? mix(c, '#0B1F1D', 0.55) : c)
      }
    }
  }
  wing(5, 0.85, true)
  for (let i = N; i >= 0; i -= 0.5) {
    const p = spine(i)
    const r = 0.3 + 2.1 * Math.pow(1 - i / N, 0.6)
    for (let dy = -r; dy <= r; dy += 0.5) {
      const shade = dy < -r * 0.4 ? JADE[3]! : dy < r * 0.45 ? JADE[2]! : JADE[1]!
      plot(px, p.x, p.y + dy, i % 3 === 0 ? mix(shade, JADE[0]!, 0.35) : shade)
    }
    if (i % 3 === 1 && i < N - 4) plot(px, p.x, p.y - r - 1, WYRM.m!) // the crest
    // Runes light up one after the other, from the tail to the throat, before the breath.
    if (i % 4 === 2 && i < N - 3) {
      const charge = st < BREATH ? gauss(i - (1 - st / BREATH) * N, 4) : st < BREATH_END ? 1 : 0.3
      plot(px, p.x, p.y, mix('#8A5A12', '#FFF1B0', 0.2 + 0.8 * charge * (0.7 + 0.3 * wave(t * 9 + i))))
    }
  }
  wing(4, 1, false)

  const open = st > BREATH - 0.35 && st < BREATH_END + 0.15
  const head = open ? HEAD_OPEN : HEAD_SHUT
  head.forEach((line, dy) => Array.from(line).forEach((k, dx) => {
    const c = WYRM[k]
    if (c) plot(px, Math.round(x) - 5 + dx, Math.round(y) - 4 + dy, k === 'R' && open ? heatAt(0.55 + 0.4 * wave(t * 20)) : c)
  }))
  return { mouthX: Math.round(x) - 4, mouthY: Math.round(y) + 1 }
}

/** The dragon above the line, eight rows; `hit` is the column its fire crashes on. */
const dragonScene = (t: number, hit: number): Row[] => {
  const st = t % DRAGON
  const px: Pixels = Array.from({ length: PH }, () => Array.from({ length: PW }, () => null))
  const { mouthX, mouthY } = drawWyrm(px, st, t)

  // The breath: a jet widening from the mouth down to the line, its front falling fast.
  if (st > BREATH && st < BREATH_END + 0.45) {
    const front = (st - BREATH) / (CRASH - BREATH)
    const back = Math.max(0, (st - BREATH_END) / 0.45)
    const dx = hit - mouthX
    const dy = PH - mouthY
    const len = Math.hypot(dx, dy)
    for (let y = 0; y < PH; y++) {
      for (let x = 0; x < PW; x++) {
        const u = ((x - mouthX) * dx + (y - mouthY) * dy) / (len * len)
        if (u < Math.max(0, back) || u > Math.min(front, 1.1)) continue
        const off = Math.abs((x - mouthX) * dy - (y - mouthY) * dx) / len
        const gust = flow(u * 9 - t * 16, off * 0.8 + 3) // licks racing along the jet
        const half = 0.9 + u * 4.2 + gust * 1.6
        const k = 1 - off / half
        if (k > 0.04) plot(px, x, y, heatAt(0.3 + k * 0.75 - (1 - gust) * 0.3 + (front < 1.15 ? 0.2 * u : 0)))
      }
    }
  }

  // The crash: the blaze standing on the line, and a wall of fire thrown up by the shock.
  const shock = st - CRASH
  for (let x = 0; x < PW; x++) {
    const d = Math.abs(x - hit)
    const b = burning(st, d)
    if (b < 0.03) continue
    const wall = shock < 1.4 ? gauss(d - shock * 38, 4) * (1 - shock / 1.4) * 8 : 0
    const h = b * (0.6 + 8 * flow(x * 0.42, t * 5.5) ** 1.5) * (1 / (1 + d * 0.014)) + wall
    for (let k = 0; k < h; k++) {
      plot(px, x, PH - 1 - k, heatAt((1 - k / h) * (0.2 + 0.45 * b) + 0.4 * flow(x * 0.5, k * 0.6 + t * 7) * (0.3 + 0.7 * b)))
    }
  }

  // Embers flung up by the crash, then drifting until the next pass.
  for (let i = 0; i < 34; i++) {
    const life = 1.1 + noise(i, 61) * 1.7
    const born = CRASH + noise(i, 62) * 4.5
    const age = st - born
    if (age < 0 || age > life) continue
    const ex = hit + (noise(i, 63) - 0.4) * 62 + Math.sin(age * 3 + i) * 1.5
    const ey = PH - 2 - age * (5 + noise(i, 64) * 6)
    const yy = Math.round(ey)
    const xx = Math.round(ex)
    if (px[yy]?.[xx] === null) plot(px, xx, yy, heatAt(0.75 * (1 - age / life)))
  }

  // Two pixels to a cell.
  const rows: Row[] = Array.from({ length: PH / 2 }, (_, r) =>
    Array.from({ length: PW }, (_, x): Cell => {
      const top = px[r * 2]![x]
      const low = px[r * 2 + 1]![x]
      if (top && low) return { ch: '▀', fg: top, bg: low }
      if (top) return { ch: '▀', fg: top }
      return low ? { ch: '▄', fg: low } : { ch: ' ' }
    }))

  // Once it is gone, its name smoulders in the smoke.
  const name = '« Tisonnerre est passé. »'
  Array.from(name).forEach((ch, i) => {
    const age = st - 7.8 - i / 22
    if (age < 0) return
    const fade = ease((st - (DRAGON - 0.7)) / 0.6)
    rows[3]![18 + i] = { ch, fg: mix(mix('#3B0A05', '#FBBF24', ease(age / 0.4)), '#3B0A05', fade), italic: true }
  })
  return rows
}

const ancestral = (verb: string, t: number, tail: Cell[], left: Cell[]): Row[] => {
  const st = t % DRAGON
  const chars = Array.from(verb)
  const start = 5 + left.length // the word's first column
  const hit = start + (chars.length - 1) / 2

  // Coals at rest; white-hot where the fire lands, then slowly cooling.
  const hot = (x: number) => burning(st, Math.abs(x - hit))
  const coal = (x: number) => 0.38 + 0.34 * flow(x * 0.9, t * 3.5)
  const burnt = (ch: string, x: number): Cell => {
    const b = hot(x)
    return {
      ch,
      fg: heatAt(coal(x) + b * 0.6),
      bg: b > 0.08 ? mix('#1A0502', heatAt(0.15 + 0.3 * flow(x * 0.6, t * 6)), b) : undefined,
      bold: true,
    }
  }
  const spark = (x: number): Cell => {
    const k = noise(x, Math.floor(t * 6))
    return { ch: ['˙', '·', '•', '*', '˚'][Math.floor(k * 5)]!, fg: heatAt(0.35 + 0.4 * k + 0.25 * hot(x)) }
  }

  const runes = ['ᚠ', 'ᚢ', 'ᚦ', 'ᚨ', 'ᚱ', 'ᚲ', 'ᚷ', 'ᚹ']
  const end = start + chars.length
  const badge = text(' ANCESTRAL ').map((c, j) => ({
    ...c,
    fg: '#1A0502',
    bg: heatAt(0.42 + 0.22 * flow(j * 0.6, t * 3) + 0.25 * hot(hit + 12)),
    bold: true,
  }))
  const main: Row = [
    { ch: runes[Math.floor(t * 6) % runes.length]!, fg: heatAt(0.45 + 0.3 * wave(t * 3)), bold: true },
    { ch: ' ' }, spark(2), spark(3), { ch: ' ' },
    ...left,
    ...chars.map((ch, i) => burnt(ch, start + i)),
    burnt('…', end),
    { ch: ' ' }, spark(end + 2), spark(end + 3),
    ...tail, { ch: ' ' }, ...badge,
  ]
  return [...dragonScene(t, hit), main]
}

// ---------------------------------------------------------------- Ultime: neon overload

const NEON_C = '#00F0FF'
const NEON_M = '#FF2BD6'
const WHITE = '#FFFFFF'

const ultimate = (verb: string, t: number, tail: Cell[]): Row[] => {
  const chars = Array.from(verb)
  const n = chars.length
  // A white-hot scanner glides back and forth, slowing at each end.
  const sweep = (n - 1) * ease(0.5 - 0.5 * Math.cos(t * 1.6))
  // Every 4.6 s the word overloads: a flash that decays, and a shockwave on both rails.
  const bt = t % 4.6
  const burst = bt < 0.06 ? bt / 0.06 : Math.exp(-(bt - 0.06) * 4.5)

  const spin = ['✛', '✜', '✢', '✣', '✤', '✥', '✤', '✣', '✢', '✜']
  const glyph: Cell = { ch: spin[Math.floor(t * 12) % spin.length]!, fg: mix(NEON_C, NEON_M, wave(t * 3)), bold: true }

  // Energy beams feeding the word from both sides: pulses run inward.
  const beam = (side: 'l' | 'r'): Cell[] =>
    Array.from({ length: 6 }, (_, x) => {
      const near = side === 'l' ? 5 - x : x
      const pulse = 7 - ((t * 9) % 9)
      const k = clamp01(0.12 + 0.5 * (1 - near / 6) + gauss(near - pulse, 0.8) * 0.9 + burst * 0.7)
      const tone = side === 'l' ? NEON_C : NEON_M
      return {
        ch: near <= 1 ? '━' : near <= 3 ? '─' : '╌',
        fg: mix(mix('#2A1B4A', tone, k), WHITE, Math.max(0, k - 0.85) * 4),
      }
    })

  const word: Cell[] = chars.map((ch, i) => {
    const hue = wave(i * 0.55 - t * 5)
    const light = gauss(i - sweep, 1.1)
    return {
      ch,
      fg: mix(mix(NEON_C, NEON_M, hue), WHITE, Math.max(light * 0.9, burst)),
      bg: light > 0.12 ? mix('#14082A', mix(NEON_M, NEON_C, hue), light * 0.5) : undefined,
      bold: true,
    }
  })

  const badge = text(' ULTIME ').map((c, j) => ({
    ...c,
    fg: '#0A0018',
    bg: mix(mix(NEON_C, NEON_M, wave(j * 0.7 - t * 4)), WHITE, burst * 0.6),
    bold: true,
  }))

  const main: Row = [
    glyph, { ch: ' ' }, ...beam('l'), { ch: ' ' }, ...word,
    { ch: '…', fg: mix(NEON_C, NEON_M, wave(t * 5)), bold: true },
    { ch: ' ' }, ...beam('r'), ...tail, { ch: ' ' }, ...badge,
  ]

  // Hyperspace rails above and below: light streaks, cyan one way, magenta the other.
  const w = n + 17
  const center = w / 2
  const rail = (dir: 1 | -1, tone: string, streaks: Streak[]): Row =>
    Array.from({ length: w }, (_, x) => {
      const shock = burst * gauss(Math.abs(x - center) - bt * 40, 2.2)
      const k = Math.max(streakLight(x, w, t, dir, streaks), shock)
      return { ch: streakChar(k), fg: k > 0.82 ? mix(tone, WHITE, 0.7) : mix('#1F2A4A', tone, k) }
    })

  return [
    rail(1, NEON_C, [{ speed: 34, offset: 0, len: 9 }, { speed: 23, offset: 11, len: 6 }, { speed: 47, offset: 27, len: 12 }]),
    main,
    rail(-1, NEON_M, [{ speed: 29, offset: 5, len: 8 }, { speed: 41, offset: 19, len: 11 }, { speed: 19, offset: 33, len: 5 }]),
  ]
}

// ---------------------------------------------------------------- Transcendant: aurora under the stars

const AURORA = ['#00FFA3', '#00D9FF', '#5B8CFF', '#A77BFF', '#FF7AD9', '#FFB86B']
const STARLIGHT = ['#FFFFFF', '#CFE6FF', '#FFE3F6', '#FFF4D6']
const NIGHT = '#2A2448'

const transcendent = (verb: string, t: number, tail: Cell[]): Row[] => {
  // The word sits in a ribbon of aurora: a leading space, the letters, the ellipsis, a trailing space.
  const pill = [' ', ...Array.from(verb), '…', ' ']
  const m = pill.length
  const mid = (m - 1) / 2
  // Every 5.5 s a ring of light opens from the middle of the word.
  const rc = t % 5.5
  const r = rc * 7
  const fade = 1 - rc / 5.5

  const glyphs = ['◜', '◝', '◞', '◟']
  const glyph: Cell = { ch: glyphs[Math.floor(t * 8) % 4]!, fg: ramp(AURORA, t * 0.2), bold: true }

  const ribbon: Cell[] = pill.map((ch, j) => {
    const ripple = gauss(Math.abs(j - mid) - r, 1.1) * fade
    const base = ramp(AURORA, j * 0.035 - t * 0.11 + 0.05 * Math.sin(j * 0.45 + t * 1.2))
    return {
      ch,
      fg: mix('#140A2E', '#3B1F70', ripple),
      bg: mix(base, WHITE, 0.1 * wave(t * 2.1) + ripple * 0.85),
      bold: true,
    }
  })

  // Motes of light drifting into the ribbon from both sides.
  const motes = (side: 'l' | 'r'): Cell[] =>
    Array.from({ length: 5 }, (_, x) => {
      const near = side === 'l' ? 4 - x : x
      const k = wave(near * 1.2 + t * 6)
      return {
        ch: k > 0.8 ? '•' : k > 0.45 ? '∙' : '·',
        fg: mix('#3A3360', ramp(AURORA, near * 0.07 - t * 0.11), 0.35 + 0.65 * k * (1 - near / 7)),
      }
    })

  const badge = text(' TRANSCENDANT ').map((c, j) => ({
    ...c,
    fg: '#140A2E',
    bg: ramp(AURORA, j * 0.05 - t * 0.2),
    bold: true,
  }))

  const main: Row = [glyph, { ch: ' ' }, ...motes('l'), { ch: ' ' }, ...ribbon, { ch: ' ' }, ...motes('r'), ...tail, { ch: ' ' }, ...badge]

  // Above: an aurora curtain, three rows of slow vertical light rays folding
  // in the wind, green at the foot, violet and pink at the top, stars between.
  const w = m + 14
  const R = 3
  const sway = (x: number) =>
    0.55 * wave(x * 0.23 - t * 0.6) + 0.3 * wave(x * 0.51 + t * 0.35 + 1.7) + 0.15 * wave(x * 1.1 - t * 1.3)
  const curtain: Row[] = Array.from({ length: R }, (_, row) => {
    const level = R - 1 - row // 0 just above the word
    return Array.from({ length: w }, (_, x): Cell => {
      const edge = ease(Math.min(x + 1, w - x) / 5)
      const h = sway(x) * R * 1.3 * edge
      // The ring of light opening from the word lights the foot of the curtain (the ribbon starts at column 8).
      const ring = level === 0 ? gauss(Math.abs(x - 8 - mid) - r, 1.5) * fade : 0
      const k = clamp01(clamp01(h - level) * (1 - level * 0.2) + ring)
      if (k > 0.12) {
        const tint = mix(ramp(AURORA, x * 0.02 - t * 0.05), level === 0 ? '#00FFA3' : level === 1 ? '#00D9FF' : '#C38BFF', 0.55)
        return { ch: k > 0.7 ? '┃' : k > 0.4 ? '│' : '╎', fg: mix(NIGHT, mix(tint, WHITE, ring * 0.7), 0.25 + 0.75 * k) }
      }
      if (noise(x, row + 1) >= 0.14) return { ch: ' ' }
      const s = noise(x, row + 7)
      const tw = wave(t * (1.2 + noise(x, row + 3) * 2.5) + noise(x, row + 4) * 6.28)
      return {
        ch: s < 0.5 ? '·' : s < 0.75 ? '⋆' : s < 0.9 ? '✧' : '✦',
        fg: mix(NIGHT, STARLIGHT[Math.floor(noise(x, row + 5) * 4)]!, tw),
      }
    })
  })

  return [...curtain, main]
}

// ---------------------------------------------------------------- Fable de la Fontaine: the illuminated manuscript

const PARCH = '#F4E4BC'
const PARCH_2 = '#E9D29A'
const INK = '#2B1A0C'
const SEPIA = '#7A4E14'
const GOLD = '#E8B04B'
const GILT = '#FFD86B'
const SHADE = '#3A3026'

const MORALS = [
  'Tout flatteur vit aux dépens de celui qui l’écoute.',
  'Rien ne sert de courir ; il faut partir à point.',
  'La raison du plus fort est toujours la meilleure.',
  'On a souvent besoin d’un plus petit que soi.',
  'Vous chantiez ? j’en suis fort aise. Eh bien ! dansez maintenant.',
  'Patience et longueur de temps font plus que force ni que rage.',
  'Aide-toi, le Ciel t’aidera.',
]

// ---------------------------------------------------------------- Le Corbeau et le Renard, the scene

const LEAVES = ['#24572F', '#2F6B3A', '#3F8F4A', '#5FAE5A', '#8CCB76']
const BARK = '#6B4226'
const BRANCH = '#7A4E2A'
const GRASS = '#3F7A33'
const BLOSSOM = '#F2A5C0'

const SH = 7 // rows
const SW = 46 // columns
const CROW_X = 33
const CROW_Y = 1
const BEAK_X = CROW_X - 2 // the cheese, held left of the crow
const TRUNK_X = 43
const FOX_X = 9
const FOX_Y = 5
const SCENE = 16 // seconds, one telling of the fable

type Grid = Cell[][]

const putCell = (g: Grid, x: number, y: number, c: Cell): void => {
  const xx = Math.round(x)
  const yy = Math.round(y)
  if (yy < 0 || yy >= SH || xx < 0 || xx >= SW || g[yy]![xx]!.ch === '') return
  g[yy]![xx] = c
}

/** An emoji, two cells wide: the second cell is left empty. Drawn after everything narrow. */
const putWide = (g: Grid, x: number, y: number, ch: string): void => {
  const xx = Math.round(x)
  const yy = Math.round(y)
  if (yy < 0 || yy >= SH || xx < 0 || xx + 1 >= SW) return
  const row = g[yy]!
  if (row[xx]!.ch === '') row[xx - 1] = { ch: ' ' } // it lands on another emoji's second half
  if (row[xx + 2]?.ch === '') row[xx + 1] = { ch: ' ' } // or on another emoji's first half
  row[xx] = { ch }
  row[xx + 1] = { ch: '' }
}

const putText = (g: Grid, x: number, y: number, s: string, style: (i: number) => Omit<Cell, 'ch'> | null): void => {
  Array.from(s).forEach((ch, i) => {
    const st = style(i)
    if (st) putCell(g, x + i, y, { ch, ...st })
  })
}

/** Text that inks itself in at `cps` characters a second from `from`, then fades out by `until`. */
const typed = (st: number, from: number, until: number, cps: number, to: string) => (i: number) => {
  const age = st - from - i / cps
  if (age < 0 || st > until) return null
  const out = ease((st - (until - 0.6)) / 0.6)
  return { fg: mix(mix(SHADE, to, ease(age / 0.35)), SHADE, out), italic: true }
}

/**
 * The Crow and the Fox on seven rows: the Fox trots up to the tree and
 * flatters, the Crow sings, the Cheese falls in an arc with a golden trail,
 * the Fox catches it in a burst of sparks, gives his lesson and trots off.
 */
const fableScene = (t: number): Row[] => {
  const st = t % SCENE
  const g: Grid = Array.from({ length: SH }, () => Array.from({ length: SW }, () => ({ ch: ' ' })))

  // The title, with a glint running through it.
  const title = 'Le Corbeau et le Renard'
  const glint = (t * 7) % (title.length + 20) - 10
  putText(g, 1, 0, title, i => ({ fg: mix(GOLD, '#FFF6DA', gauss(i - glint, 1.5)), italic: true }))

  // The tree: a crown swaying in the wind, a branch, a trunk.
  for (let y = 0; y < 2; y++) {
    for (let x = y === 0 ? 27 : 37; x < SW; x++) {
      const nz = noise(x, y + 40)
      if (nz > 0.8) continue
      const sway = wave(t * 1.4 + x * 0.45 + y * 1.3)
      putCell(g, x, y, nz < 0.06
        ? { ch: '✿', fg: mix(BLOSSOM, WHITE, sway * 0.4) }
        : { ch: nz < 0.45 ? '❦' : '❧', fg: ramp(LEAVES, 0.1 + nz * 0.5 + sway * 0.25) })
    }
  }
  for (let x = 25; x < SW; x++) putCell(g, x, 2, { ch: x === 25 ? '╺' : x === TRUNK_X ? '┳' : '━', fg: BRANCH })
  for (let y = 3; y < 6; y++) putCell(g, TRUNK_X, y, { ch: '┃', fg: BARK })

  // The grass, its tufts bending in the wind, a few flowers.
  for (let x = 0; x < SW; x++) {
    const nz = noise(x, 50)
    const bend = wave(t * 2 + x * 0.4)
    putCell(g, x, 6, x === TRUNK_X
      ? { ch: '┻', fg: BARK }
      : nz < 0.05
        ? { ch: '✿', fg: nz < 0.025 ? '#FFD86B' : BLOSSOM }
        : nz < 0.3
          ? { ch: bend > 0.5 ? 'ʷ' : 'ᵥ', fg: mix(GRASS, '#8CCB76', bend) }
          : { ch: '─', fg: mix('#2E5E2A', GRASS, bend * 0.6) })
  }

  // Where the Fox stands: trots in, waits, trots off.
  const foxX = st < 2.6
    ? -3 + (FOX_X + 3) * (1 - (1 - st / 2.6) ** 2)
    : st < 13.8 ? FOX_X : FOX_X - (FOX_X + 4) * ((st - 13.8) / 1.6) ** 2
  const trotting = st < 2.6 || st > 13.8
  if (trotting) {
    // A puff of dust behind each step.
    const back = st < 2.6 ? -1 : 1
    for (let k = 1; k <= 4; k++) {
      const a = wave(t * 14 + k) * (1 - k / 5)
      putCell(g, foxX + (back < 0 ? -k * 1.3 : 1 + k * 1.3), FOX_Y, { ch: k < 2 ? '∙' : '·', fg: mix(SHADE, '#B8A57A', a) })
    }
  }

  // "Ô beau Corbeau…": the flattery.
  putText(g, FOX_X + 3, 4, '« Ô beau Corbeau, chantez ! »', typed(st, 2.8, 5.6, 24, '#FFE9B0'))

  // The song: notes rising from the Crow, drifting off and fading.
  for (let k = 0; k < 6; k++) {
    const age = st - (5.6 + k * 0.3)
    if (age < 0 || age > 1.8) continue
    putCell(g, CROW_X - 1 - age * 5, CROW_Y - age * 0.9, {
      ch: k % 2 ? '♪' : '♫',
      fg: mix(mix(GILT, WHITE, 0.3), SHADE, ease(age / 1.8)),
      bold: true,
    })
  }
  putText(g, CROW_X - 5, 3, 'Croâ ! ♪', typed(st, 5.8, 7.4, 16, '#E7E2F5'))

  // The Cheese: held, then a hop and a fall in an arc to the Fox's mouth, with a golden trail.
  const arc = (u: number) => ({
    x: BEAK_X + (FOX_X + 2 - BEAK_X) * u,
    y: CROW_Y - 1.4 * u + (FOX_Y - CROW_Y + 1.4) * u * u,
  })
  let cheese: { x: number; y: number } | null = st < 7 ? { x: BEAK_X, y: CROW_Y } : null
  if (st >= 7 && st < 8.2) {
    const u = (st - 7) / 1.2
    cheese = arc(u)
    for (let k = 1; k <= 9; k++) {
      const uk = u - k * 0.028
      if (uk < 0) break
      const p = arc(uk)
      putCell(g, p.x + 1, p.y, { ch: k < 3 ? '✦' : k < 6 ? '∙' : '·', fg: mix(GILT, SHADE, k / 10) })
    }
  }
  if (st < 0.6) {
    // A new cheese appears in the beak, as if by magic.
    putCell(g, BEAK_X - 1, CROW_Y - 1, { ch: '✧', fg: mix(GILT, SHADE, st / 0.6) })
  }

  // Caught: a burst of sparks opening from the Fox, and the Crow's dismay.
  const caught = st >= 8.2 && st < 13.8
  const ba = st - 8.2
  if (ba >= 0 && ba < 2.4) {
    const cx = FOX_X + 1
    for (let y = 1; y < SH; y++) {
      for (let x = 0; x < 30; x++) {
        if (noise(x * 13 + y, 21) > 0.5) continue
        const d = Math.hypot((x - cx) / 2, y - FOX_Y)
        const k = gauss(d - ba * 5, 0.7) * (1 - ba / 2.4)
        if (k > 0.06) {
          putCell(g, x, y, { ch: k > 0.6 ? '✦' : k > 0.35 ? '✧' : k > 0.15 ? '⋆' : '·', fg: mix(SHADE, mix(GILT, WHITE, k), 0.3 + 0.7 * k) })
        }
      }
    }
  }
  putText(g, CROW_X - 3, 3, '…?!', typed(st, 8.6, 10.6, 8, '#FF7A6B'))

  // The lesson, on two lines.
  putText(g, FOX_X + 3, 3, '« Apprenez que tout flatteur', typed(st, 10.6, 13.8, 26, '#FFE9B0'))
  putText(g, FOX_X + 3, 4, '  vit aux dépens de qui l’écoute ! »', typed(st, 11.7, 13.8, 26, '#FFE9B0'))

  // The emojis last, over everything narrow.
  putWide(g, CROW_X, CROW_Y, '🐦')
  if (cheese) putWide(g, cheese.x, cheese.y, '🧀')
  putWide(g, foxX, FOX_Y, caught && st < 10.6 ? '😋' : '🦊')

  return g
}

const fable = (verb: string, t: number, tail: Cell[]): Row[] => {
  const chars = Array.from(verb)
  const n = chars.length
  // The quill writes the word on a strip of parchment, it rests gilded, the ink fades, and again.
  const RATE = 14
  const writeEnd = (n + 1) / RATE
  const L = writeEnd + 8.5
  const tc = t % L
  const fadeOut = ease((tc - (L - 1)) / 1)
  const writing = tc < writeEnd
  const glintAt = ((tc - writeEnd) % 3.2) * 10 - 3

  const parchAt = (i: number) => mix(PARCH, PARCH_2, wave(i * 0.4 + t * 0.8) * 0.6)
  const letter = (ch: string, i: number): Cell => {
    const bg = parchAt(i + 1)
    const age = tc - i / RATE
    if (age < 0) {
      return { ch: writing && Math.floor(tc * RATE) + 1 === i ? '✒' : ' ', fg: INK, bg }
    }
    const g = writing ? 0 : gauss(i - glintAt, 1.3)
    if (i === 0) {
      // The lettrine: gold on manuscript red.
      return {
        ch,
        fg: mix(mix(GILT, WHITE, g), '#8E1B1B', fadeOut),
        bg: mix('#8E1B1B', '#B22A2A', wave(t * 2) * 0.5),
        bold: true,
        italic: true,
      }
    }
    const ink = mix(SEPIA, INK, 1 - ease(age / 0.8))
    return {
      ch,
      fg: mix(mix(ink, '#B8860B', g), bg, fadeOut),
      bg: mix(bg, '#FFF8E2', g * 0.8),
      italic: true,
    }
  }

  const strip: Cell[] = [
    { ch: ' ', bg: parchAt(0) },
    ...chars.map(letter),
    letter('…', n),
    { ch: ' ', bg: parchAt(n + 2) },
  ]

  const leaf = mix(GOLD, GILT, wave(t * 2))
  const glyphs = ['❦', '❧', '❦', '☙']
  const badgeText = ' ✦ FABLE DE LA FONTAINE ✦ '
  const shine = (t * 12) % (badgeText.length + 12) - 6
  const badge = text(badgeText).map((c, j) => ({ ...c, fg: INK, bg: mix(GOLD, '#FFF1C4', gauss(j - shine, 2)), bold: true }))

  const main: Row = [
    { ch: glyphs[Math.floor(t * 3) % 4]!, fg: GOLD },
    { ch: ' ' },
    { ch: '❦', fg: leaf },
    { ch: ' ' },
    ...strip,
    { ch: ' ' },
    { ch: '❧', fg: leaf },
    ...tail,
    { ch: ' ' },
    ...badge,
  ]

  // Above: the fable itself, played out on seven rows (fableScene).
  const scene = fableScene(t)

  // Below: a moral, inked in letter by letter, held, then faded.
  const mt = t % 9
  const out = ease((mt - 7.8) / 1.2)
  const moralRow: Row = text(`    — Morale : ${MORALS[Math.floor(t / 9) % MORALS.length]}`).map((c, j) => {
    const age = mt - j / 35
    return age < 0 ? { ch: ' ' } : { ...c, fg: mix(mix(SHADE, '#C9A66B', ease(age / 0.4)), SHADE, out), italic: true }
  })

  return [...scene, main, moralRow]
}

/**
 * The rows for one of the scene rarities at time t (seconds); `tail` is the
 * status run that follows the verb, "(12s · thinking · esc to interrupt)", and
 * `left` a verb's own cells before it, which only Ancestral draws.
 */
export const drawTop = (id: TopId, verb: string, t: number, tail: Cell[], left: Cell[] = []): Row[] => {
  switch (id) {
    case 'ancestral': return ancestral(verb, t, tail, left)
    case 'ultimate': return ultimate(verb, t, tail)
    case 'transcendent': return transcendent(verb, t, tail)
    case 'fable': return fable(verb, t, tail)
  }
}

/** One time where every top animation shows itself whole, for reduced motion. */
export const STILL_T = 3.1

/** Merges neighbouring cells of one style into runs: fewer nodes to draw. */
export const runs = (row: Row): Cell[] => {
  const out: Cell[] = []
  for (const c of row) {
    if (c.ch === '') continue
    const last = out[out.length - 1]
    if (last && last.fg === c.fg && last.bg === c.bg && last.bold === c.bold && last.italic === c.italic && last.dim === c.dim) {
      out[out.length - 1] = { ...last, ch: last.ch + c.ch }
    } else {
      out.push({ ...c })
    }
  }
  return out
}

// ================================================================ per-verb extras

/**
 * Some verbs bring their own little show, whatever their rarity: rows drawn
 * above the line (`above`) and cells on either side of the word (`left`,
 * `right`). In the top three, `left` is not drawn and `right` joins the status
 * run, so a verb there keeps `right` the same width at every t.
 *
 * A two-cell emoji is a cell followed by an empty one ('' , skipped by runs),
 * so a row's cell count is its width on screen.
 */
export type VerbFx = { above: Row[]; left: Cell[]; right: Cell[] }

const blank = (w: number): Row => Array.from({ length: w }, (): Cell => ({ ch: ' ' }))
const emoji = (ch: string): Cell[] => [{ ch }, { ch: '' }]

const put = (row: Row | undefined, x: number, c: Cell): void => {
  const xx = Math.round(x)
  if (!row || xx < 0 || xx >= row.length || row[xx]!.ch === '') return
  row[xx] = c
}

/** Drawn after everything narrow, like the fable's emojis. */
const putEmoji = (row: Row | undefined, x: number, ch: string): void => {
  const xx = Math.round(x)
  if (!row || xx < 0 || xx + 1 >= row.length) return
  if (row[xx]!.ch === '') row[xx - 1] = { ch: ' ' }
  if (row[xx + 2]?.ch === '') row[xx + 1] = { ch: ' ' }
  row[xx] = { ch }
  row[xx + 1] = { ch: '' }
}

const putStr = (row: Row | undefined, x: number, s: string, style: (i: number) => Omit<Cell, 'ch'> | null): void => {
  Array.from(s).forEach((ch, i) => {
    const st = style(i)
    if (st) put(row, x + i, { ch, ...st })
  })
}

const pickOf = <T>(list: T[], x: number): T => list[Math.min(list.length - 1, Math.floor(clamp01(x) * list.length))]!

const FLAME = ['#7A2E0E', '#C2410C', '#EA580C', '#F97316', '#FBBF24', '#FDE68A']

// ---------------------------------------------------------------- Dobraziling: the flag of Brazil, waving

const dobraziling = (_: string, t: number): VerbFx => {
  const W = 16
  const cx = (W - 1) / 2
  const above = [0, 1, 2].map(y => {
    const row: Row = [{ ch: '│', fg: '#BFBFBF' }]
    for (let x = 0; x < W; x++) {
      const dx = Math.abs(x - cx)
      const globe = y === 1 ? 3 : 1.6
      const diamond = y === 1 ? 7.2 : 4.2
      let bg = dx < globe ? '#002776' : dx < diamond ? '#FFDF00' : '#009C3B'
      // The cloth ripples away from the pole: light and shade running down it.
      const ripple = wave(x * 0.65 - t * 7 + y * 0.4)
      const k = 0.1 + 0.9 * (x / W)
      bg = ripple > 0.5 ? mix(bg, WHITE, (ripple - 0.5) * 0.5 * k) : mix(bg, '#000000', (0.5 - ripple) * 0.7 * k)
      row.push(y === 1 && dx < globe ? { ch: '─', fg: '#F2F2F2', bg, bold: true } : { ch: ' ', bg })
    }
    return row
  })
  const note: Cell = { ch: t % 0.8 < 0.4 ? '♪' : '♫', fg: mix('#009C3B', '#FFDF00', wave(t * 6)), bold: true }
  return { above, left: [], right: [{ ch: ' ' }, note] }
}

// ---------------------------------------------------------------- Tikitaking: quick passes in blue and garnet

const BLAU = '#004D98'
const GRANA = '#A50044'
const ORO = '#EDBB00'

const tikitaking = (_: string, t: number): VerbFx => {
  const crest: Cell[] = [
    { ch: '▐', fg: ORO },
    ...[BLAU, GRANA, BLAU, GRANA].map((bg): Cell => ({ ch: ' ', bg })),
    { ch: '▌', fg: ORO },
    { ch: ' ' },
  ]
  const pitch = blank(19)
  const spots = [1, 6, 11, 16]
  spots.forEach((x, i) => put(pitch, x, { ch: '●', fg: i % 2 ? GRANA : BLAU, bold: true }))
  // The ball goes from one player to the next and back, one touch each.
  const order = [0, 1, 2, 3, 2, 1]
  const p = t * 2.6
  const i = Math.floor(p) % order.length
  const a = spots[order[i]!]!
  const b = spots[order[(i + 1) % order.length]!]!
  const x = a + (b - a) * ease(p - Math.floor(p))
  for (let d = 1; d <= 2; d++) put(pitch, x - Math.sign(b - a) * (d + 0.5), { ch: '·', fg: mix('#2E4A2E', '#9FD49F', 1 - d / 3) })
  putEmoji(pitch, x, '⚽')
  return { above: [], left: crest, right: [{ ch: ' ' }, ...pitch] }
}

// ---------------------------------------------------------------- Toutoutatating: keepie-uppies over the word

const toutoutatating = (verb: string, t: number): VerbFx => {
  const W = Array.from(verb).length + 6
  const rows = [blank(W), blank(W), blank(W)]
  const bounce = Math.abs(Math.sin(t * 3.2)) // 0 on the foot, 1 at the top
  const y = 2 - Math.round(bounce * 2)
  const x = 2 + (W - 6) * wave(t * 0.7)
  if (bounce < 0.3) {
    put(rows[2], x - 1, { ch: '˙', fg: '#FFFFFF' })
    put(rows[2], x + 2, { ch: '˙', fg: '#FFFFFF' })
  }
  putEmoji(rows[y], x, '⚽')
  const n = Math.floor((t * 3.2) / Math.PI) % 100
  return { above: rows, left: [], right: text(` ×${String(n).padStart(2, ' ')}`, { fg: '#FFFFFF', bold: true }) }
}

// ---------------------------------------------------------------- Big-goleming: boulders rolling by

const ROCK = ['#5C5C5C', '#7A7A7A', '#9A9A9A', '#B5B5B5']

const bigGoleming = (_: string, t: number): VerbFx => {
  const W = 26
  const row = blank(W)
  const boulders = [{ speed: 6, off: 0 }, { speed: 9, off: 11 }, { speed: 4.5, off: 19 }]
  const xs = boulders.map(b => ((t * b.speed + b.off) % (W + 4)) - 2)
  xs.forEach(x => {
    for (let d = 1; d <= 3; d++) put(row, x - d, { ch: '·', fg: mix('#2A2A2A', '#8A7F70', 1 - d / 4) })
  })
  xs.forEach((x, k) => {
    const roll = ['◐', '◓', '◑', '◒'][Math.floor(t * boulders[k]!.speed * 1.5 + k) % 4]!
    put(row, x, { ch: roll, fg: ROCK[(k + 1) % ROCK.length]!, bold: true })
  })
  // The big rock shakes, as if something were waking up inside.
  const left: Cell[] = Math.floor(t * 10) % 2 ? [{ ch: ' ' }, ...emoji('🪨'), { ch: ' ' }] : [...emoji('🪨'), { ch: ' ' }, { ch: ' ' }]
  return { above: [row], left, right: [] }
}

// ---------------------------------------------------------------- Patrick-brueling: the kid, the waving hand, the song

const patrickBrueling = (_: string, t: number): VerbFx => {
  const hand = Math.floor(t * 3.3) % 2 ? '👋' : '✋'
  const notes = ['♪', '♫'].map((ch, i): Cell => ({ ch, fg: mix('#5A4A2A', '#FFE08A', wave(t * 5 - i * 1.4)), bold: true }))
  return {
    above: [],
    left: [...emoji('🧒'), { ch: ' ' }],
    right: [{ ch: ' ' }, ...emoji(hand), { ch: ' ' }, notes[0]!, { ch: ' ' }, notes[1]!],
  }
}

// ---------------------------------------------------------------- Gros-dogging: the dog fetches its bone

const grosDogging = (_: string, t: number): VerbFx => {
  const W = 24
  const row = blank(W)
  const st = t % 5.2
  const going = st < 2
  const back = st >= 2.3 && st < 4.3
  const x = going ? 1 + 18 * ease(st / 2) : st < 2.3 ? 19 : back ? 19 - 18 * ease((st - 2.3) / 2) : 1
  if (going || back) {
    for (let d = 1; d <= 3; d++) {
      put(row, going ? x - d : x + 1 + d, { ch: d < 2 ? '∙' : '·', fg: mix('#2A2A2A', '#B8A57A', wave(t * 14 + d) * (1 - d / 4)) })
    }
  }
  if (st >= 4.3) putStr(row, 4, 'Ouaf ! Ouaf !', i => ({ fg: mix('#5A4A2A', '#FFFFFF', ease((st - 4.3) * 4 - i * 0.15)), bold: true }))
  if (going) putEmoji(row, 21, '🦴')
  if (back) putEmoji(row, x - 2, '🦴')
  putEmoji(row, x, '🐕')
  return { above: [row], left: [], right: [] }
}

// ---------------------------------------------------------------- Tictacing: the clock turns

const tictacing = (_: string, t: number): VerbFx => {
  const clock = String.fromCodePoint(0x1f550 + (Math.floor(t * 2) % 12))
  const beat = (t * 2) % 1
  const word = Math.floor(t * 2) % 2 ? 'tac' : 'tic'
  return {
    above: [],
    left: [...emoji(clock), { ch: ' ' }],
    right: [{ ch: ' ' }, ...text(word, { fg: mix('#FFFFFF', '#777777', ease(beat / 0.6)), bold: true })],
  }
}

// ---------------------------------------------------------------- CraneChauveQuiReflecting: the shining skull

const SKIN = '#E9B98F'
const SKIN_SH = '#C98E64'

const craneChauve = (_: string, t: number): VerbFx => {
  const W = 13
  const cx = 6
  const glint = 4 + 4 * wave(t * 1.8 - Math.PI / 2) // sweeps over the dome
  const flash = gauss(glint - cx, 0.7)
  const rays = blank(W)
  const ray = (x: number, ch: string) => put(rays, x, { ch, fg: mix('#3A3020', '#FFF4C2', 0.12 + 0.88 * flash), bold: flash > 0.5 })
  ray(cx - 5, '─')
  ray(cx - 3, '╲')
  ray(cx, '│')
  ray(cx + 3, '╱')
  ray(cx + 5, '─')
  const dome = blank(W)
  for (let x = 4; x <= 8; x++) {
    const k = gauss(x - glint, 0.9)
    const base = x === 4 || x === 8 ? SKIN_SH : SKIN
    put(dome, x, { ch: k > 0.75 ? '✧' : ' ', fg: WHITE, bg: mix(base, WHITE, k * 0.95), bold: true })
  }
  const face = blank(W)
  putStr(face, 3, ' • ‿ • ', i => ({ fg: '#3A2A1A', bg: i === 0 || i === 6 ? SKIN_SH : SKIN, bold: true }))
  return { above: [rays, dome, face], left: [], right: [] }
}

// ---------------------------------------------------------------- Rechering: perlimpinpin powder

const POWDER = ['#FFD6F5', '#E8C8FF', '#FFF1B8', '#C8F1FF', '#FFFFFF']

const rechering = (_: string, t: number): VerbFx => {
  const W = 32
  const H = 3
  const rows = Array.from({ length: H }, () => blank(W))
  // The powder falls in a glittering drizzle, each grain at its own pace.
  for (let x = 2; x < W; x++) {
    if (noise(x, 3) > 0.6) continue
    const p = (t * (0.35 + noise(x, 1) * 0.5) + noise(x, 2)) % 1
    const y = Math.floor(p * H)
    const tw = wave(t * (3 + noise(x, 4) * 4) + noise(x, 5) * 6.28)
    put(rows[y], x + Math.round(Math.sin(t * 1.3 + x) * 0.6), {
      ch: pickOf(['·', '˚', '⋆', '✧', '✦'], noise(x, 6) * 0.6 + tw * 0.4),
      fg: mix('#2A2448', pickOf(POWDER, noise(x, 7)), (0.4 + 0.6 * tw) * (1 - p * 0.4)),
    })
  }
  // Now and then, the name of the powder, in gold.
  const ct = t % 8
  const label = '« poudre de perlimpinpin »'
  putStr(rows[0], 4, label, i => {
    const age = ct - 1 - i / 18
    if (age < 0 || ct > 6.5) return null
    return { fg: mix(mix('#2A2448', '#FFD86B', ease(age / 0.4)), '#2A2448', ease((ct - 5.9) / 0.6)), italic: true }
  })
  putEmoji(rows[0], 0, '✨')
  return { above: rows, left: [], right: [] }
}

// ---------------------------------------------------------------- Baddiesing: lips, nails, hearts

const baddiesing = (_: string, t: number): VerbFx => {
  const beat = Math.floor(t * 2.5) % 2
  const heart: Cell = { ch: wave(t * 9) > 0.5 ? '♥' : '♡', fg: mix('#FF4FA3', '#FFC2E0', wave(t * 9)), bold: true }
  return {
    above: [],
    left: beat ? [...emoji('💋'), { ch: ' ' }] : [{ ch: ' ' }, { ch: ' ' }, { ch: ' ' }],
    right: [{ ch: ' ' }, ...(beat ? [{ ch: ' ' }, { ch: ' ' }] : emoji('💅🏼')), { ch: ' ' }, heart],
  }
}

// ---------------------------------------------------------------- Top2-ing and Cappucining: the spawner

const CAGE = '#4A515B'

/** A monster spawner, three rows from y0: a dark cage with flames spinning inside. */
const drawCage = (rows: Row[], y0: number, t: number, heat: number): void => {
  ;['┏━┳━┳━┓', '┃ ╋ ╋ ┃', '┗━┻━┻━┛'].forEach((s, dy) =>
    putStr(rows[y0 + dy], 0, s, () => ({ fg: mix(CAGE, '#FFFFFF', heat * 0.7), bold: heat > 0.5 })))
  for (const x of [1, 3, 5]) {
    const n = noise(x, Math.floor(t * 12))
    put(rows[y0 + 1], x, { ch: pickOf(['˄', '^', '*', '✦'], n), fg: pickOf(FLAME, 0.3 + n * 0.4 + heat * 0.3), bold: true })
  }
}

/** Dust running from the cage to where the monster appears. */
const spawnStream = (row: Row | undefined, from: number, to: number, t: number): void => {
  for (let x = from; x < to; x++) {
    const k = wave((x - t * 30) * 0.9)
    if (k > 0.55) put(row, x, { ch: k > 0.85 ? '∙' : '·', fg: mix('#3A3020', '#E7E2F5', k) })
  }
}

const CREEPER = ['........', '........', '.XX..XX.', '.XX..XX.', '...XX...', '..XXXX..', '..XXXX..', '..X..X..']
const CREEPER_GREEN = ['#2E7D32', '#3E8E41', '#4CAF50', '#5DBB4C', '#6CC644']

const top2ing = (_: string, t: number): VerbFx => {
  const W = 34
  const rows = Array.from({ length: 4 }, () => blank(W))
  const st = t % 7
  const heat = st < 1 ? st * 0.5 : gauss(st - 1, 0.12)
  drawCage(rows, 1, t, heat)
  const MX = 9 // the creeper's left column

  // The creeper: appears pixel by pixel, idles, swells white while hissing, then blows up.
  const shown = st < 1 ? 0 : clamp01((st - 1) / 0.8)
  if (st >= 1 && st < 1.8) spawnStream(rows[2], 7, MX, t)
  const swell = st >= 3 && st < 5 ? wave(t * (10 + (st - 3) * 12)) * ease((st - 3) / 2) : 0
  if (st >= 1 && st < 5) {
    for (let r = 0; r < 4; r++) {
      for (let x = 0; x < 8; x++) {
        const px = (y: number): string | null => {
          if (noise(x * 8 + y, 55) >= shown) return null
          const face = CREEPER[y]![x] === 'X'
          return mix(face ? '#101010' : pickOf(CREEPER_GREEN, noise(x * 8 + y, 77)), WHITE, swell * (face ? 0.35 : 0.8))
        }
        const top = px(r * 2)
        const bot = px(r * 2 + 1)
        if (top && bot) put(rows[r], MX + x, { ch: '▀', fg: top, bg: bot })
        else if (top) put(rows[r], MX + x, { ch: '▀', fg: top })
        else if (bot) put(rows[r], MX + x, { ch: '▄', fg: bot })
      }
    }
  }
  if (st >= 3 && st < 5) {
    putStr(rows[2], 19, 'sssSSSSS…', i => {
      const age = st - 3 - i * 0.18
      return age < 0 ? null : { fg: mix('#4CAF50', WHITE, swell), bold: i > 2 }
    })
  }

  // BOOM: a ball of fire opening from the creeper, then smoke.
  const ba = st - 5
  if (ba >= 0 && ba < 1.4) {
    const cx = MX + 3.5
    for (let r = 0; r < 4; r++) {
      for (let x = 7; x < 26; x++) {
        const d = Math.hypot((x - cx) / 2, r - 1.5)
        const k = gauss(d - ba * 7, 0.9) * (1 - ba / 1.4)
        if (k > 0.08 && noise(x * 5 + r, 9) < 0.8) {
          put(rows[r], x, { ch: k > 0.6 ? '✸' : k > 0.35 ? '✹' : k > 0.18 ? '*' : '·', fg: mix(pickOf(FLAME, 1 - k), WHITE, k > 0.75 ? 0.6 : 0), bold: true })
        }
      }
    }
    putStr(rows[1], 27, 'BOOM !', () => ({ fg: mix('#FFFFFF', '#F97316', ba / 1.4), bold: true }))
    putEmoji(rows[2], 28, '💥')
  }
  return { above: rows, left: [], right: [] }
}

const cappucining = (_: string, t: number): VerbFx => {
  const W = 38
  const rows = Array.from({ length: 3 }, () => blank(W))
  const st = t % 4.5
  const heat = st < 0.6 ? st * 0.7 : gauss(st - 0.6, 0.12)
  drawCage(rows, 0, t, heat)
  // A cappuccino pops out of the spawner, slides out, introduces itself, and vanishes in a puff.
  const out = st >= 0.6 && st < 3.8
  const cupX = 8 + 2 * ease((st - 0.6) / 0.6)
  if (st >= 0.6 && st < 1.2) spawnStream(rows[1], 7, Math.round(cupX), t)
  if (st >= 3.8) {
    for (let k = 0; k < 5; k++) {
      put(rows[k % 3], 9 + k, { ch: k % 2 ? '˚' : '∙', fg: mix('#C8C8C8', '#2A2A2A', (st - 3.8) / 0.7) })
    }
  }
  putStr(rows[1], 13, 'Cappuccino Assassino !', i => {
    const age = st - 1.2 - i / 20
    if (age < 0) return null
    return { fg: mix(mix('#2A2A2A', '#E8C9A0', ease(age / 0.3)), '#2A2A2A', ease((st - 3.6) / 0.6)), italic: true, bold: true }
  })
  if (out) {
    putEmoji(rows[1], cupX, '☕')
    if (st > 2.4) putEmoji(rows[0], 13 + 23, '🔪')
  }
  return { above: rows, left: [], right: [] }
}

const VERB_FX: Record<string, (verb: string, t: number) => VerbFx> = {
  Dobraziling: dobraziling,
  Tikitaking: tikitaking,
  Toutoutatating: toutoutatating,
  'Big-goleming': bigGoleming,
  'Patrick-brueling': patrickBrueling,
  'Gros-dogging': grosDogging,
  Tictacing: tictacing,
  CraneChauveQuiReflecting: craneChauve,
  Rechering: rechering,
  Baddiesing: baddiesing,
  'Top2-ing': top2ing,
  Cappucining: cappucining,
}

/** The verbs that bring their own animation. */
export const FX_VERBS = Object.keys(VERB_FX)

/** A verb's own extras at time t (seconds), or null if it has none. */
export const verbFx = (verb: string, t: number): VerbFx | null => VERB_FX[verb]?.(verb, t) ?? null
