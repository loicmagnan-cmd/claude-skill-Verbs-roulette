import type { ClientModule, RenderNode } from 'claude-code'

import type { RarityId } from '../types'
import { hsl, rarityOf } from './rarity'

export type LineProps = {
  verb: string
  rarity: RarityId
  /** When the turn started, in the hooks module's `$.clock.now()` ms. */
  startedAt: number
  mode: string
}

type Local = { frame: number; mountedAt: number | null }

const TICK_MS = 80

const MODE_LABEL: Record<string, string> = {
  thinking: 'thinking',
  'tool-use': 'running tools',
  'tool-input': 'running tools',
}

const now = (): number | null => (typeof Date === 'undefined' ? null : Date.now())

const elapsedSeconds = (startedAt: number, local: Local): number => {
  const t = now()
  if (t !== null && t >= startedAt && t - startedAt < 86_400_000) {
    return Math.floor((t - startedAt) / 1000)
  }
  // Fall back on the frame clock since this line appeared.
  return Math.floor((local.frame * TICK_MS) / 1000)
}

/** Deterministic noise in 0..1 for (letter, frame): the same frame always draws the same. */
const noise = (i: number, f: number): number => {
  let h = (i * 374_761_393 + f * 668_265_263) | 0
  h = Math.imul(h ^ (h >>> 13), 1_274_126_177)
  return ((h ^ (h >>> 16)) >>> 0) / 4_294_967_296
}

const pick = <T,>(list: T[], x: number): T => list[Math.floor(x * list.length) % list.length]!

const FIRE = ['#7A2E0E', '#C2410C', '#EA580C', '#F97316', '#FB923C', '#FBBF24', '#FDE68A']
const EMBERS = [' ', '˙', '·', '•', '*', '⁂', '˚']
const GLITCH = ['█', '▓', '▒', '░', '#', '@', '%', '&', '?', '!', '/', '\\', '<', '>', '¤', 'Ø', '∑', '§']
const NEON = ['#00F0FF', '#FF2BD6', '#7CFF4F', '#FFFFFF']

const MORALS = [
  'Tout flatteur vit aux dépens de celui qui l’écoute.',
  'Rien ne sert de courir ; il faut partir à point.',
  'La raison du plus fort est toujours la meilleure.',
  'On a souvent besoin d’un plus petit que soi.',
  'Vous chantiez ? j’en suis fort aise. Eh bien ! dansez maintenant.',
  'Patience et longueur de temps font plus que force ni que rage.',
  'Aide-toi, le Ciel t’aidera.',
]

const SpinnerLine: ClientModule<LineProps, Local> = (props, surface) => {
  const { Box, Text } = surface.elements

  if (surface.state === undefined) {
    surface.setState({ frame: 0, mountedAt: now() })
    surface.every(TICK_MS, () => {
      const s = surface.state
      if (s && surface.isWindowFocused) {
        surface.setState({ ...s, frame: s.frame + 1 })
      }
    })
  }

  const local = surface.state ?? { frame: 0, mountedAt: null }
  const still = surface.isMotionReduced
  const f = still ? 0 : local.frame
  const rarity = rarityOf(props.rarity)
  const chars = Array.from(props.verb)
  const n = chars.length
  const glyph = rarity.glyphs[Math.floor(f / 2) % rarity.glyphs.length] ?? '·'
  const anim = rarity.animation

  // Fable: the word is written in letter by letter, a quill at its tip, then rests and starts over.
  const FABLE_CYCLE = n * 2 + 90
  const fableT = f % FABLE_CYCLE
  const revealed = anim === 'fable' && !still ? Math.min(n, Math.floor(fableT / 2)) : n

  /** One letter: its color, and for the top tiers a background and a swapped character. */
  const letterAt = (i: number): { ch: string; color: string; bg?: string; italic?: boolean } => {
    const c = chars[i]!
    switch (anim) {
      case 'none':
        return { ch: c, color: rarity.color }
      case 'pulse':
        // The whole word breathes between its color and its glow.
        return { ch: c, color: Math.floor(f / 6) % 2 === 0 ? rarity.color : rarity.glow }
      case 'wave':
      case 'sparkle': {
        // A highlight sweeps left to right across the letters.
        const d = Math.abs(i - (f % (n + 8)))
        return { ch: c, color: d === 0 ? '#FFFFFF' : d === 1 ? rarity.glow : rarity.color }
      }
      case 'gold': {
        const d = Math.abs(i - (f % (n + 4)))
        return { ch: c, color: d <= 1 ? rarity.glow : Math.floor(f / 8) % 2 === 0 ? rarity.color : '#FFD54A' }
      }
      case 'rainbow':
        return { ch: c, color: hsl((i * 24 + f * 18) % 360, 1, 0.62) }

      case 'ember': {
        // Every letter flickers like a coal; now and then one flares white-hot.
        const x = noise(i, Math.floor(f / 2))
        const flare = noise(i + 97, Math.floor(f / 3)) > 0.93
        return { ch: c, color: flare ? '#FFF7D6' : pick(FIRE, 0.25 + x * 0.75) }
      }

      case 'halo': {
        // Rings of light open from the middle of the word, gold on white.
        const mid = (n - 1) / 2
        const r = (f / 1.5) % (n / 2 + 5)
        const d = Math.abs(Math.abs(i - mid) - r)
        if (d < 0.75) return { ch: c, color: '#8A5A00', bg: '#FFF4C2' }
        if (d < 1.75) return { ch: c, color: '#FFFFFF' }
        return { ch: c, color: Math.floor(f / 10) % 2 === 0 ? '#FFE08A' : '#FFD45C' }
      }

      case 'glitch': {
        // A burst corrupts the word, then it snaps back letter by letter.
        const t = f % 36
        const burst = t < 6
        const healing = t >= 6 && t < 6 + n && i >= t - 6
        const x = noise(i, f)
        if ((burst && x < 0.6) || (healing && x < 0.35) || x < 0.03) {
          return { ch: pick(GLITCH, noise(i + 11, f)), color: pick(NEON, noise(i + 23, f)), bg: x < 0.12 ? '#1A0033' : undefined }
        }
        const split = Math.floor(f / 4 + i) % 2 === 0
        return { ch: c, color: split ? rarity.color : rarity.glow }
      }

      case 'aurora': {
        // A rainbow band on the background drifts through the word, and a white flash runs across it.
        const flash = f % 45
        const head = flash - 4
        if (flash < n + 8 && Math.abs(i - head) <= 1) {
          return { ch: c, color: '#14002E', bg: '#FFFFFF' }
        }
        return { ch: c, color: '#0B0B1A', bg: hsl((i * 22 + f * 14) % 360, 0.95, 0.66) }
      }

      case 'fable': {
        if (i >= revealed) return { ch: ' ', color: rarity.color }
        // Ink still wet where the quill just passed, then gilded, with a gold glint running.
        if (revealed < n && i >= revealed - 2) return { ch: c, color: '#3B2A1A', bg: '#FFF6DA', italic: true }
        const glint = Math.abs(i - ((f * 0.8) % (n + 10)))
        if (glint < 1) return { ch: c, color: '#FFFFFF', bg: '#B8860B', italic: true }
        return { ch: c, color: hsl((38 + Math.sin((i + f / 4) / 2) * 12 + 360) % 360, 0.85, 0.6), italic: true }
      }
    }
  }

  const isBold = anim !== 'none'
  const letters: RenderNode[] = chars.map((_, i) => {
    const l = letterAt(i)
    return (
      <Text color={l.color} backgroundColor={l.bg} italic={l.italic} weight={isBold ? 'bold' : 'regular'}>
        {l.ch}
      </Text>
    )
  })

  const sparkles = ['✦', '✧', '⋆', '·']
  const spark = (offset: number) => sparkles[Math.floor(f / 3 + offset) % sparkles.length] ?? '✦'

  /** What stands on either side of the word, by animation. */
  const sides = (): [RenderNode | null, RenderNode | null] => {
    switch (anim) {
      case 'sparkle':
      case 'gold':
      case 'rainbow':
        return [<Text color={rarity.glow}>{spark(0)} </Text>, <Text color={rarity.glow}> {spark(2)}</Text>]
      case 'ember': {
        // Sparks rising off the fire.
        const e = (k: number) => pick(EMBERS, noise(k, Math.floor(f / 2)))
        const col = (k: number) => pick(FIRE, 0.5 + noise(k + 5, Math.floor(f / 2)) * 0.5)
        return [
          <Text color={col(1)}>{e(1)}{e(2)} </Text>,
          <Text color={col(3)}> {e(3)}{e(4)}</Text>,
        ]
      }
      case 'halo': {
        const wing = Math.floor(f / 5) % 2 === 0
        return [
          <Text color="#FFFFFF">{wing ? '°˖✧' : '˖✧°'} </Text>,
          <Text color="#FFFFFF"> {wing ? '✧˖°' : '°✧˖'}</Text>,
        ]
      }
      case 'glitch': {
        const jitter = noise(0, f) < 0.2
        return [
          <Text color={jitter ? rarity.glow : rarity.color}>{jitter ? '⟦▚' : '⟦ '}</Text>,
          <Text color={jitter ? rarity.color : rarity.glow}>{jitter ? '▞⟧' : ' ⟧'}</Text>,
        ]
      }
      case 'aurora': {
        // Two comets orbiting the word.
        const W = 5
        const p = f % (W * 2)
        const pos = p < W ? p : W * 2 - 1 - p
        const trail = (at: number, flip: boolean) =>
          Array.from({ length: W }, (_, k) => {
            const kk = flip ? W - 1 - k : k
            return kk === at ? '✦' : Math.abs(kk - at) === 1 ? '·' : ' '
          }).join('')
        return [
          <Text color={hsl((f * 14) % 360, 1, 0.75)}>{trail(pos, false)} </Text>,
          <Text color={hsl((f * 14 + 180) % 360, 1, 0.75)}> {trail(pos, true)}</Text>,
        ]
      }
      case 'fable':
        return [
          <Text color={rarity.color}>❦ </Text>,
          <Text color={rarity.color}>{revealed < n ? '✒' : ' '} ❦</Text>,
        ]
      default:
        return [null, null]
    }
  }

  const [left, right] = sides()
  const isFancy = left !== null
  const isTop = ['legendary', 'mythic', 'ancestral', 'divine', 'ultimate', 'transcendent', 'fable'].includes(rarity.id)
  const badgeColor =
    anim === 'rainbow' || anim === 'aurora' ? hsl((f * 18) % 360, 1, 0.6)
    : anim === 'ember' ? pick(FIRE, 0.4 + noise(7, Math.floor(f / 3)) * 0.6)
    : anim === 'glitch' ? (noise(3, f) < 0.15 ? rarity.glow : rarity.color)
    : anim === 'fable' ? hsl(38 + Math.sin(f / 6) * 10, 0.9, 0.6)
    : rarity.color
  const badgeText = anim === 'fable' ? ` ✦ ${rarity.label.toUpperCase()} ✦ ` : ` ${rarity.label.toUpperCase()} `
  const seconds = elapsedSeconds(props.startedAt, local)
  const mode = MODE_LABEL[props.mode]

  const line = (
    <Box flexDirection="row">
      <Text color={anim === 'rainbow' || anim === 'aurora' ? badgeColor : rarity.color}>{glyph} </Text>
      {left}
      {letters}
      <Text color={rarity.color}>…</Text>
      {right}
      <Text dimColor>
        {' '}({seconds}s{mode ? ` · ${mode}` : ''} · esc to interrupt){' '}
      </Text>
      <Text color={badgeColor} weight={isFancy || isTop ? 'bold' : 'regular'} inverse={isTop}>
        {badgeText}
      </Text>
    </Box>
  )

  if (anim !== 'fable') {
    return line
  }

  // Fable de la Fontaine: the Crow drops the Cheese to the Fox above the line, a moral below it.
  const W = 16
  const s = f % (W + 28)
  const singing = s < 12
  const cheeseAt = singing ? W : Math.max(0, W - (s - 12))
  const caught = !singing && cheeseAt === 0
  const track = ' '.repeat(cheeseAt) + (caught ? '' : '🧀') + ' '.repeat(Math.max(0, W - cheeseAt))
  const note = singing ? (Math.floor(f / 3) % 2 === 0 ? ' ♪ ' : ' ♫ ') : '   '
  const moral = MORALS[Math.floor(f / 75) % MORALS.length]!

  return (
    <Box flexDirection="column">
      <Box flexDirection="row">
        <Text>  🦊{caught ? '😋' : '  '}</Text>
        <Text color="#FFE08A">{track}</Text>
        <Text>🐦</Text>
        <Text color="#FFF6DA" weight="bold">{note}</Text>
        <Text color={rarity.color} italic>« Il était une fois… »</Text>
      </Box>
      {line}
      <Text color="#C9A66B" italic>
        {'    '}— Morale : {moral}
      </Text>
    </Box>
  )
}

export default SpinnerLine
