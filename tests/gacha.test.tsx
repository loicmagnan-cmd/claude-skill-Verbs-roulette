import { expect, test } from 'claude-code/testing'

import { RARITIES, TOTAL_WEIGHT, draw } from '../hooks/rarity'

const SPINNER = {
  plugin: 'spinner-gacha',
  component: 'Spinner',
  requestId: 'main',
  props: { word: 'Sauteing', message: null, suffix: '…', mode: 'responding' },
} as const

test('the draw follows the weights, commun to mythique', async () => {
  expect(TOTAL_WEIGHT).toBe(100)
  // A ticket at the very bottom is commun, one at the very top mythique.
  expect(draw(() => 0).rarity.id).toBe('commun')
  expect(draw(() => 0.999).rarity.id).toBe('mythique')
  expect(draw(() => 0.56).rarity.id).toBe('rare')
  expect(draw(() => 0.975).rarity.id).toBe('legendaire')
  for (const r of RARITIES) {
    expect(r.verbs.length > 0).toBe(true)
  }
})

test('a prompt draws a verb the spinner then shows', async ($, on) => {
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('clock.now', () => ({ value: 1_000 }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  // Stands for the engine's own spinner.
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    const props = e.props as { word: string }

    return <Text>engine {props.word}</Text>
  })

  await $.prompt.submit({ text: 'bonjour', wait: false, origin: { kind: 'composer' } })

  const term = await $.ui.mount({ ...SPINNER, surface: 'terminal' })
  expect((await term.find({ type: 'Client' }))?.props.module).toBe('hooks/spinner-line.tsx')
  await term.unmount()

  const desk = await $.ui.mount({ ...SPINNER, surface: 'desktop' })
  const row = await desk.find({ type: 'Text', text: /engine/ })
  expect(row?.text === 'engine Sauteing').toBe(false)
  await desk.unmount()
})
