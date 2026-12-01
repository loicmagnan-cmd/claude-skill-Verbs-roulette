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
  const glyph = rarity.glyphs[Math.floor(f / 2) % rarity.glyphs.length] ?? '·'

  const colorAt = (i: number): string => {
    switch (rarity.animation) {
      case 'none':
        return rarity.color
      case 'pulse':
        // The whole word breathes between its color and its glow.
        return Math.floor(f / 6) % 2 === 0 ? rarity.color : rarity.glow
      case 'wave':
      case 'sparkle': {
        // A highlight sweeps left to right across the letters.
        const head = f % (chars.length + 8)
        const d = Math.abs(i - head)
        return d === 0 ? '#FFFFFF' : d === 1 ? rarity.glow : rarity.color
      }
      case 'gold': {
        const head = Math.floor(f / 1) % (chars.length + 4)
        const d = Math.abs(i - head)
        return d <= 1 ? rarity.glow : Math.floor(f / 8) % 2 === 0 ? rarity.color : '#FFD54A'
      }
      case 'rainbow':
        return hsl((i * 24 + f * 18) % 360, 1, 0.62)
    }
  }

  const isBold = rarity.animation !== 'none'
  const letters: RenderNode[] = chars.map((c, i) => (
    <Text color={colorAt(i)} weight={isBold ? 'bold' : 'regular'}>
      {c}
    </Text>
  ))

  const sparkles = ['✦', '✧', '⋆', '·']
  const spark = (offset: number) =>
    sparkles[Math.floor(f / 3 + offset) % sparkles.length] ?? '✦'

  const isFancy = rarity.animation === 'sparkle' || rarity.animation === 'gold' || rarity.animation === 'rainbow'
  const badgeColor = rarity.animation === 'rainbow' ? hsl((f * 18) % 360, 1, 0.6) : rarity.color
  const seconds = elapsedSeconds(props.startedAt, local)
  const mode = MODE_LABEL[props.mode]

  return (
    <Box flexDirection="row">
      <Text color={rarity.animation === 'rainbow' ? badgeColor : rarity.color}>{glyph} </Text>
      {isFancy && <Text color={rarity.glow}>{spark(0)} </Text>}
      {letters}
      <Text color={rarity.color}>…</Text>
      {isFancy && <Text color={rarity.glow}> {spark(2)}</Text>}
      <Text dimColor>
        {' '}({seconds}s{mode ? ` · ${mode}` : ''} · esc to interrupt){' '}
      </Text>
      <Text color={badgeColor} weight={isFancy ? 'bold' : 'regular'} inverse={rarity.id === 'legendary' || rarity.id === 'mythic'}>
        {` ${rarity.label.toUpperCase()} `}
      </Text>
    </Box>
  )
}

export default SpinnerLine
