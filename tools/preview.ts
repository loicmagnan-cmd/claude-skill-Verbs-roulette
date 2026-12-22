/**
 * Plays the multi-row rarities' spinner lines in this terminal, outside
 * Claude Code, to see them without waiting 1 in 10 000 prompts.
 *
 *   node tools/preview.ts               the four in turn, 16 s each
 *   node tools/preview.ts ultimate      one only (ancestral | ultimate | transcendent | fable)
 *   node tools/preview.ts verbs         the verbs with their own animation, 8 s each
 *
 * Ctrl+C to quit. Needs a terminal with 24-bit color (Windows Terminal, recent CMD).
 */
import { drawTop, FX_VERBS, isTopFx, runs, verbFx, type Cell, type Row, type TopId } from '../hooks/fx.ts'
import { RARITIES } from '../hooks/rarity.ts'

const VERBS: Record<TopId, string[]> = {
  ancestral: ['Mammothing', 'Dinoburping', 'Rune-scribbling'],
  ultimate: ['Pouetpouetting', 'Finalbossing', 'Turbowobbling'],
  transcendent: ['Lâcher-prise-ing', 'Ommmming', 'Fourth-wall-breaking'],
  fable: ['Once-Upon-A-Timing'],
}
const LABEL: Record<TopId, string> = { ancestral: 'Ancestral', ultimate: 'Ultime', transcendent: 'Transcendant', fable: 'Fable de la Fontaine' }

const arg = process.argv[2] as TopId | 'verbs' | undefined
const order: TopId[] = arg && arg in VERBS ? [arg] : ['ancestral', 'ultimate', 'transcendent', 'fable']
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

/** One verb with its own animation, on its rarity's line (the lower rarities' animation left out). */
const verbFrame = (t: number): { title: string; rows: Row[] } => {
  const slot = Math.floor(t / 8)
  const verb = FX_VERBS[slot % FX_VERBS.length]!
  const rarity = RARITIES.find(r => r.verbs.includes(verb))!
  const lt = t % 8
  const fx = verbFx(verb, lt)!
  const tail: Cell[] = [{ ch: ` (${Math.floor(lt) + 3}s · thinking · esc to interrupt)`, dim: true }]
  const rows = isTopFx(rarity.id)
    ? [...fx.above, ...drawTop(rarity.id, verb, lt, [...fx.right, ...tail], fx.left)]
    : [...fx.above, [
        { ch: `${rarity.glyphs[Math.floor(lt * 6) % rarity.glyphs.length]} `, fg: rarity.color },
        ...fx.left,
        { ch: `${verb}…`, fg: rarity.color, bold: true },
        ...fx.right,
        ...tail,
        { ch: ' ' },
        { ch: ` ${rarity.label.toUpperCase()} `, fg: '#000000', bg: rarity.color, bold: true },
      ]]
  return { title: `${verb} (${rarity.label})`, rows }
}

setInterval(() => {
  const t = (Date.now() - start) / 1000
  if (arg === 'verbs') {
    const { title, rows } = verbFrame(t)
    let frame = `\x1b[H\x1b[0m\n  \x1b[2m${title} — Ctrl+C pour quitter\x1b[0m\x1b[K\n\n`
    for (const row of rows) frame += '  ' + runs(row).map(ansi).join('') + '\x1b[0m\x1b[K\n'
    out.write(frame + '\x1b[J')
    return
  }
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
