/**
 * Plays the three top rarities' spinner lines in this terminal, outside
 * Claude Code, to see them without waiting 1 in 10 000 prompts.
 *
 *   node tools/preview.ts               the three in turn, 16 s each
 *   node tools/preview.ts ultimate      one only (ultimate | transcendent | fable)
 *
 * Ctrl+C to quit. Needs a terminal with 24-bit color (Windows Terminal, recent CMD).
 */
import { drawTop, runs, type Cell, type TopId } from '../hooks/fx.ts'

const VERBS: Record<TopId, string[]> = {
  ultimate: ['Pouetpouetting', 'Finalbossing', 'Turbowobbling'],
  transcendent: ['Lâcher-prise-ing', 'Ommmming', 'Fourth-wall-breaking'],
  fable: ['Once-Upon-A-Timing'],
}
const LABEL: Record<TopId, string> = { ultimate: 'Ultime', transcendent: 'Transcendant', fable: 'Fable de la Fontaine' }

const arg = process.argv[2] as TopId | undefined
const order: TopId[] = arg && arg in VERBS ? [arg] : ['ultimate', 'transcendent', 'fable']
const SLOT = 16

const rgb = (hex: string) => {
  const v = parseInt(hex.slice(1), 16)
  return `${(v >> 16) & 255};${(v >> 8) & 255};${v & 255}`
}

const ansi = (c: Cell): string => {
  let s = '\x1b[0m'
  if (c.bold) s += '\x1b[1m'
  if (c.italic) s += '\x1b[3m'
  if (c.dim) s += '\x1b[2m'
  if (c.fg) s += `\x1b[38;2;${rgb(c.fg)}m`
  if (c.bg) s += `\x1b[48;2;${rgb(c.bg)}m`
  return s + c.ch
}

const start = Date.now()
const out = process.stdout
out.write('\x1b[?25l\x1b[2J')
const quit = () => {
  out.write('\x1b[0m\x1b[?25h\n')
  process.exit(0)
}
process.on('SIGINT', quit)

setInterval(() => {
  const t = (Date.now() - start) / 1000
  const slot = Math.floor(t / SLOT)
  const id = order[slot % order.length]!
  const verbs = VERBS[id]
  const verb = verbs[Math.floor(slot / order.length) % verbs.length]!
  const secs = Math.floor(t % SLOT) + 3
  const tail: Cell[] = [{ ch: ` (${secs}s · thinking · esc to interrupt)`, dim: true }]
  const rows = drawTop(id, verb, t % SLOT, tail)

  let frame = `\x1b[H\x1b[0m\n  \x1b[2m${LABEL[id]} — Ctrl+C pour quitter\x1b[0m\x1b[K\n\n`
  for (const row of rows) {
    frame += '  ' + runs(row).map(ansi).join('') + '\x1b[0m\x1b[K\n'
  }
  out.write(frame + '\x1b[J')
}, 40)
