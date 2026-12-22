import type { ClientModule, RenderNode } from 'claude-code'

import type { RarityId } from '../types'
import { drawTop, isTopFx, runs, STILL_T, verbFx, type Cell } from './fx'
import { hsl, isBigPull, rarityOf } from './rarity'

export type LineProps = {
  verb: string
  rarity: RarityId
  /** When the turn started, in the hooks module's `$.clock.now()` ms. */
  startedAt: number
  mode: string
}

type Local = { frame: number; mountedAt: number | null }

/** 25 frames a second; the lower rarities keep their old 80 ms step. */
const TICK_MS = 40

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
  const f = still ? 0 : Math.floor((local.frame * TICK_MS) / 80)
  const rarity = rarityOf(props.rarity)
  const chars = Array.from(props.verb)
  const n = chars.length
  const glyph = rarity.glyphs[Math.floor(f / 2) % rarity.glyphs.length] ?? '·'
  const anim = rarity.animation

  const seconds = elapsedSeconds(props.startedAt, local)
  const mode = MODE_LABEL[props.mode]
  const status = ` (${seconds}s${mode ? ` · ${mode}` : ''} · esc to interrupt)`

  // Continuous time, for the multi-row scenes and the verbs' own extras (fx.ts).
  const t = still ? STILL_T : (local.frame * TICK_MS) / 1000
  const deco = verbFx(props.verb, t)

  const cells = (row: Cell[]): RenderNode[] =>
    runs(row).map(c => (
      <Text color={c.fg} backgroundColor={c.bg} italic={c.italic} dimColor={c.dim} weight={c.bold ? 'bold' : 'regular'}>
        {c.ch}
      </Text>
    ))
  const rowNode = (row: Cell[]): RenderNode => <Box flexDirection="row">{cells(row)}</Box>

  // Ancestral, Ultime, Transcendant and Fable de la Fontaine: multi-row scenes, with the verb's extras above.
  if (isTopFx(rarity.id)) {
    const rows = [
      ...(deco?.above ?? []),
      ...drawTop(rarity.id, props.verb, t, [...(deco?.right ?? []), { ch: status, dim: true }], deco?.left),
    ]
    return <Box flexDirection="column">{rows.map(rowNode)}</Box>
  }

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

      case 'halo': {
        // Rings of light open from the middle of the word, gold on white.
        const mid = (n - 1) / 2
        const r = (f / 1.5) % (n / 2 + 5)
        const d = Math.abs(Math.abs(i - mid) - r)
        if (d < 0.75) return { ch: c, color: '#8A5A00', bg: '#FFF4C2' }
        if (d < 1.75) return { ch: c, color: '#FFFFFF' }
        return { ch: c, color: Math.floor(f / 10) % 2 === 0 ? '#FFE08A' : '#FFD45C' }
      }

      default:
        return { ch: c, color: rarity.color }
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
      case 'halo': {
        const wing = Math.floor(f / 5) % 2 === 0
        return [
          <Text color="#FFFFFF">{wing ? '°˖✧' : '˖✧°'} </Text>,
          <Text color="#FFFFFF"> {wing ? '✧˖°' : '°✧˖'}</Text>,
        ]
      }
      default:
        return [null, null]
    }
  }

  const [left, right] = sides()
  const isFancy = left !== null
  const isTop = isBigPull(rarity.id)
  const badgeColor =
    anim === 'rainbow' ? hsl((f * 18) % 360, 1, 0.6) : rarity.color
  const badgeText = ` ${rarity.label.toUpperCase()} `

  const line = (
    <Box flexDirection="row">
      <Text color={anim === 'rainbow' ? badgeColor : rarity.color}>{glyph} </Text>
      {left}
      {deco ? cells(deco.left) : null}
      {letters}
      <Text color={rarity.color}>…</Text>
      {deco ? cells(deco.right) : null}
      {right}
      <Text dimColor>{status} </Text>
      <Text color={badgeColor} weight={isFancy || isTop ? 'bold' : 'regular'} inverse={isTop}>
        {badgeText}
      </Text>
    </Box>
  )

  return deco && deco.above.length > 0 ? (
    <Box flexDirection="column">
      {deco.above.map(rowNode)}
      {line}
    </Box>
  ) : line
}

export default SpinnerLine
