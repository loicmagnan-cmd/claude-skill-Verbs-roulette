import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { RarityId, Roll } from '../types'
import { RARITIES, TOTAL_WEIGHT, draw, rarityOf } from './rarity'

// Bump the tag if Roll's fields change: an older stored value is then ignored.
const roll = atom({ plugin: 'spinner-gacha', key: 'roll' } as const, null, { shape: 'roll-1' })

const STATS_KEY = 'stats'
type Stats = Partial<Record<RarityId, number>>

const readStats = async (get: (k: string) => Promise<unknown>): Promise<Stats> => {
  const raw = await get(STATS_KEY)
  return raw && typeof raw === 'object' ? (raw as Stats) : {}
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'gacha',
      description: 'Spinner gacha : taux de drop et tes tirages',
    })

    return next(e)
  })

  // Every prompt draws a new verb.
  on('prompt.submit', async ($, e, next) => {
    const { rarity, verb } = draw()
    const pulled: Roll = { verb, rarity: rarity.id, startedAt: await $.clock.now() }
    await update($, roll, () => pulled)

    const stats = await readStats(k => $.store.get(k))
    stats[rarity.id] = (stats[rarity.id] ?? 0) + 1
    await $.store.set(STATS_KEY, stats)

    if (rarity.id === 'legendaire' || rarity.id === 'mythique') {
      $.ui.toast(`✦ Tirage ${rarity.label.toUpperCase()} ! « ${verb} » ✦`)
    }

    return next(e)
  }).catch(($, e, next) => next(e)) // a failed draw never blocks the prompt

  on('command.run', { command: 'gacha' }, async $ => {
    const stats = await readStats(k => $.store.get(k))
    const total = RARITIES.reduce((n, r) => n + (stats[r.id] ?? 0), 0)
    const current = await read($, roll)
    const lines = RARITIES.map(r => {
      const odds = ((r.weight / TOTAL_WEIGHT) * 100).toFixed(1).padStart(5)
      const got = String(stats[r.id] ?? 0).padStart(5)
      return `${r.label.padEnd(11)} ${odds} %   ${got} tirage(s)`
    })
    const last = current ? `\nDernier tirage : ${rarityOf(current.rarity).label} — « ${current.verb} »` : ''

    return {
      text: ['Spinner gacha', '', 'Rareté       Taux    Obtenus', ...lines, '', `Total : ${total}`].join('\n') + last,
    }
  })

  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    const current = await read($, roll)
    // No draw yet, or the engine is saying something specific (compacting…): leave it.
    if (!current || e.props.message !== null) {
      return next(e)
    }

    if (e.surface !== 'terminal') {
      return next({ ...e, props: { ...e.props, word: current.verb } })
    }

    const { Client } = $.ui.resolve(e)

    return (
      <Client
        key="gacha-line"
        module="./spinner-line.tsx"
        props={{ verb: current.verb, rarity: current.rarity, startedAt: current.startedAt, mode: e.props.mode }}
      />
    )
  }).catch(async ($, e, next) => {
    // If the animated line can't be drawn, still show the drawn verb in the engine's spinner.
    const current = await read($, roll).catch(() => null)
    return current && e.props.message === null
      ? next({ ...e, props: { ...e.props, word: current.verb } })
      : next(e)
  })
}
