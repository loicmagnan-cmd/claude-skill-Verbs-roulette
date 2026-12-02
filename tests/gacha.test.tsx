import { expect, test } from 'claude-code/testing'
import type { On } from 'claude-code'

import { RARITIES, TOTAL_WEIGHT, draw, rarityOf } from '../hooks/rarity'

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
