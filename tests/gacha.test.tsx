import { expect, test } from 'claude-code/testing'
import type { On } from 'claude-code'

import { drawTop, FX_VERBS, runs, verbFx } from '../hooks/fx'
import { RARITIES, TOTAL_WEIGHT, draw, rarityOf } from '../hooks/rarity'
import { installedAs, isNewer } from '../hooks/update'

const SPINNER = {
  plugin: 'spinner-gacha',
  component: 'Spinner',
  requestId: 'main',
  props: { word: 'Sauteing', message: null, suffix: '…', mode: 'responding' },
} as const

const PROMPT = { text: 'hello', wait: false, origin: { kind: 'composer' } } as const

const stubEngine = (on: On) => {
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('clock.now', () => ({ value: 1_000 }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('command.register', () => ({ value: { command: 'gacha' } }))
  // Stands for Claude Code's own spinner line.
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    const props = e.props as { word: string }

    return <Text>engine {props.word}</Text>
  })
}

test('the draw follows the weights, Common to Fable de la Fontaine', async () => {
  expect(TOTAL_WEIGHT).toBe(10_000)
  expect(draw(() => 0).rarity.id).toBe('common')
  expect(draw(() => 0).verb).toBe(null)
  expect(draw(() => 0.56).rarity.id).toBe('rare')
  expect(draw(() => 0.975).rarity.id).toBe('legendary')
  expect(draw(() => 0.991).rarity.id).toBe('mythic')
  expect(typeof draw(() => 0.991).verb).toBe('string')
  expect(draw(() => 0.9952).rarity.id).toBe('ancestral')
  expect(draw(() => 0.9982).rarity.id).toBe('divine')
  expect(draw(() => 0.9993).rarity.id).toBe('ultimate')
  expect(draw(() => 0.9997).rarity.id).toBe('transcendent')
  expect(draw(() => 0.99995).rarity.id).toBe('fable')
  expect(draw(() => 0.99995).verb).toBe('Once-Upon-A-Timing')
  expect(rarityOf('fable').verbs.length).toBe(1)
  for (const r of RARITIES) {
    expect(r.verbs.every(v => v.endsWith('ing'))).toBe(true)
  }
})

test('a rare pull keeps the original verb and draws the animated line', async ($, on) => {
  stubEngine(on)
  on('state.get', { key: 'roll' }, () => ({ value: { value: { shape: 'roll-2', value: { verb: null, rarity: 'rare', startedAt: 0 } }, version: 1 } }))

  const term = await $.ui.mount({ ...SPINNER, surface: 'terminal' })
  const client = await term.find({ type: 'Client' })
  expect((client?.props.props as { verb: string }).verb).toBe('Sauteing')
  await term.unmount()
})

test('a mythic pull shows its exclusive verb on desktop', async ($, on) => {
  stubEngine(on)
  on('state.get', { key: 'roll' }, () => ({ value: { value: { shape: 'roll-2', value: { verb: 'Big-Banging', rarity: 'mythic', startedAt: 0 } }, version: 1 } }))

  const desk = await $.ui.mount({ ...SPINNER, surface: 'desktop' })
  expect((await desk.find({ type: 'Text', text: /engine/ }))?.text).toBe('engine Big-Banging')
  await desk.unmount()
})

test('"session" activation stays off until /gacha on', { options: { activation: 'session' } }, async ($, on) => {
  stubEngine(on)
  await $.prompt.submit(PROMPT)
  const off = await $.ui.mount({ ...SPINNER, surface: 'terminal' })
  expect((await off.find({ type: 'Text', text: /engine/ }))?.text).toBe('engine Sauteing')
  await off.unmount()

  const before = await $.command.run({ command: 'gacha', args: '' } as never)
  expect(JSON.stringify(before)).toContain('off in this session')
  await $.command.run({ command: 'gacha', args: 'on' } as never)
  const after = await $.command.run({ command: 'gacha', args: '' } as never)
  expect(JSON.stringify(after)).toContain('on in this session')
})

test('a Fable de la Fontaine pull draws its line with its one verb', async ($, on) => {
  stubEngine(on)
  on('state.get', { key: 'roll' }, () => ({ value: { value: { shape: 'roll-2', value: { verb: 'Once-Upon-A-Timing', rarity: 'fable', startedAt: 0 } }, version: 1 } }))

  const term = await $.ui.mount({ ...SPINNER, surface: 'terminal' })
  const client = await term.find({ type: 'Client' })
  expect((client?.props.props as { verb: string; rarity: string }).rarity).toBe('fable')
  expect((client?.props.props as { verb: string }).verb).toBe('Once-Upon-A-Timing')
  await term.unmount()
})

test('/gacha lists every rarity with a readable rate', async ($, on) => {
  stubEngine(on)
  const out = JSON.stringify(await $.command.run({ command: 'gacha', args: '' } as never))
  for (const label of ['Ancestral', 'Divin', 'Ultime', 'Transcendant', 'Fable de la Fontaine']) {
    expect(out).toContain(label)
  }
  expect(out).toContain('0.010 %')
})

test('the scene rarities draw steady rows at any time', async () => {
  for (const id of ['ancestral', 'ultimate', 'transcendent', 'fable'] as const) {
    const verb = rarityOf(id).verbs[0]!
    const widths = new Set<number>()
    for (let t = 0; t < 30; t += 0.37) {
      const rows = drawTop(id, verb, t, [{ ch: ' (3s · esc to interrupt)', dim: true }])
      expect(rows.length).toBe(id === 'fable' || id === 'ancestral' ? 9 : id === 'transcendent' ? 4 : 3)
      // The word's row (the one with the badge) never changes width, so the line does not jitter.
      const main = rows.find(r => r.some(c => c.ch === ' ' && c.bg !== undefined && c.bold))!
      widths.add(main.reduce((w, c) => w + Array.from(c.ch).length, 0))
      // Every scene row keeps its width too (an emoji counts two cells, its second left empty).
      for (const row of rows.slice(0, -2)) {
        if (id === 'fable') expect(row.length).toBe(46)
        if (id === 'ancestral') expect(row.length).toBe(60)
      }
      for (const row of rows) {
        expect(runs(row).length < 120).toBe(true)
        for (const c of row) {
          for (const color of [c.fg, c.bg]) {
            if (color !== undefined) expect(/^#[0-9a-f]{6}$/i.test(color)).toBe(true)
          }
        }
      }
    }
    expect(widths.size).toBe(1)
  }
})

test("the dragon's fire crashes on the word, which then cools", async () => {
  const wordAt = (t: number) => drawTop('ancestral', 'Goleming', t, []).at(-1)!.slice(5, 13)
  expect(wordAt(1).map(c => c.ch).join('')).toBe('Goleming')
  expect(wordAt(1).every(c => c.bg === undefined)).toBe(true)
  expect(wordAt(3.5).every(c => c.bg !== undefined)).toBe(true)
  expect(wordAt(10.5).every(c => c.bg === undefined)).toBe(true)
  // A verb's own cells (Big-goleming's rock) stand before the word.
  const row = drawTop('ancestral', 'Goleming', 1, [], [{ ch: '#' }]).at(-1)!
  expect(row.slice(5, 14).map(c => c.ch).join('')).toBe('#Goleming')
})

test('/gacha force pins a rarity for the session', async ($, on) => {
  stubEngine(on)
  const forced = JSON.stringify(await $.command.run({ command: 'gacha', args: 'force Transcendant' } as never))
  expect(forced).toContain('Transcendant')
  const out = JSON.stringify(await $.command.run({ command: 'gacha', args: '' } as never))
  expect(out).toContain('Forced: Transcendant')
  expect(JSON.stringify(await $.command.run({ command: 'gacha', args: 'force nope' } as never))).toContain('Unknown rarity')
  await $.command.run({ command: 'gacha', args: 'force off' } as never)
  expect(JSON.stringify(await $.command.run({ command: 'gacha', args: '' } as never))).not.toContain('Forced')
  expect(draw(() => 0, 'fable').verb).toBe('Once-Upon-A-Timing')
})

test('the new verbs are spread from Rare to Transcendant, Rare and Super Rare keeping half the originals', async () => {
  const all = RARITIES.flatMap(r => r.verbs)
  expect(new Set(all).size).toBe(all.length)
  for (const id of ['rare', 'super-rare'] as const) {
    expect(rarityOf(id).verbs.length > 0).toBe(true)
    expect(draw(() => 0.3, id).verb).toBe(null)
    expect(typeof draw(() => 0.7, id).verb).toBe('string')
  }
  expect(rarityOf('common').verbs.length).toBe(0)
})

test('every animated verb belongs to a rarity and draws steady, well-formed rows', async () => {
  for (const verb of FX_VERBS) {
    expect(RARITIES.some(r => r.verbs.includes(verb))).toBe(true)
    const rights = new Set<number>()
    const heights = new Set<number>()
    for (let t = 0; t < 20; t += 0.23) {
      const fx = verbFx(verb, t)!
      heights.add(fx.above.length)
      rights.add(fx.right.length) // an emoji is two cells, its second empty
      for (const row of [...fx.above, fx.left, fx.right]) {
        for (const c of row) {
          for (const color of [c.fg, c.bg]) {
            if (color !== undefined) expect(/^#[0-9a-f]{6}$/i.test(color)).toBe(true)
          }
        }
      }
      for (const row of fx.above) expect(row.length).toBe(fx.above[0]!.length)
    }
    // The line never jumps: as many rows, and as wide a right side, at every t.
    expect(heights.size).toBe(1)
    expect(rights.size).toBe(1)
  }
  expect(verbFx('Sauteing', 1)).toBe(null)
})

test('only a later, well-formed version counts as an update', async () => {
  expect(isNewer('0.7.0', '0.6.0')).toBe(true)
  expect(isNewer('0.10.0', '0.9.9')).toBe(true)
  expect(isNewer('1.0.0', '0.99.99')).toBe(true)
  for (const published of ['0.6.0', '0.5.9', '0.7', 'latest', '0.7.0; rm', undefined, null]) {
    expect(isNewer(published, '0.6.0')).toBe(false)
  }
})

test('only a copy Claude Code installed updates itself, never a working folder', async ($, on) => {
  expect(installedAs('C:\\Users\\a\\.claude\\plugins\\cache\\verbs-roulette\\spinner-gacha\\0.6.0')).toEqual({ marketplace: 'verbs-roulette', plugin: 'spinner-gacha' })
  expect(installedAs('/home/a/.claude/plugins/cache/verbs-roulette/spinner-gacha/0.6.0/')).toEqual({ marketplace: 'verbs-roulette', plugin: 'spinner-gacha' })
  expect(installedAs('/home/a/src/claude-skill-Verbs-roulette')).toBe(null)
  stubEngine(on)
  expect(JSON.stringify(await $.command.run({ command: 'gacha', args: 'update' } as never))).toContain('git pull')
})
