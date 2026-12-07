/**
 * The three top rarities' animations (Ultime, Transcendant, Fable de la
 * Fontaine) as plain rows of styled cells, from a time in seconds.
 *
 * Everything moves on continuous time with 24-bit color blends (no frame
 * flipping, no block characters): spinner-line.tsx draws the rows with Text,
 * tools/preview.ts with ANSI escapes in a bare terminal. No value imports, so
 * Node can run this file as is.
 */

export type Cell = { ch: string; fg?: string; bg?: string; bold?: boolean; italic?: boolean; dim?: boolean }
export type Row = Cell[]
export type TopId = 'ultimate' | 'transcendent' | 'fable'

export const isTopFx = (id: string): id is TopId =>
  id === 'ultimate' || id === 'transcendent' || id === 'fable'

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
 * The rows for one of the top three rarities at time t (seconds); `tail` is
 * the status run that follows the verb, "(12s · thinking · esc to interrupt)".
 */
export const drawTop = (id: TopId, verb: string, t: number, tail: Cell[]): Row[] =>
  id === 'ultimate' ? ultimate(verb, t, tail) : id === 'transcendent' ? transcendent(verb, t, tail) : fable(verb, t, tail)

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
