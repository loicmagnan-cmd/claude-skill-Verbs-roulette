import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { RarityId, Roll } from '../types'
import { RARITIES, draw, findRarity, isBigPull, oddsLabel, rarityOf } from './rarity'
import { updateAtLaunch, updateNow, type UpdateMode } from './update'

// Bump the tag if Roll's fields change: an older stored value is then ignored.
const roll = atom({ plugin: 'spinner-gacha', key: 'roll' } as const, null, { shape: 'roll-2' })
// Session switch set by /gacha on|off; null until then, so the install option decides.
const isOnRef = atom({ plugin: 'spinner-gacha', key: 'isOn' } as const, null)
// A rarity pinned by /gacha force for this session, to see its animation without the luck.
const forcedRef = atom({ plugin: 'spinner-gacha', key: 'forced' } as const, null)

const STATS_KEY = 'stats-v2'
type Stats = Partial<Record<RarityId, number>>

const readStats = async (get: (k: string) => Promise<unknown>): Promise<Stats> => {
  const raw = await get(STATS_KEY)
  return raw && typeof raw === 'object' ? (raw as Stats) : {}
}

/** The session's /gacha on|off, else the install option. */
const isOn = async ($: EngineInterface, byDefault: boolean): Promise<boolean> =>
  (await read($, isOnRef)) ?? byDefault

export const register: Register = (on, options) => {
  // "always": on in every session. "session": off until /gacha on, for that session only.
  const byDefault = options.activation !== 'session'
  const updates: UpdateMode = options.updates === 'auto' || options.updates === 'off' ? options.updates : 'ask'

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'gacha',
      description: 'Spinner gacha: drop rates and pulls; /gacha on|off, /gacha force <rarity>|off for this session; /gacha update',
      argumentHint: '[on|off|force <rarity>|force off|update]',
    })

    const started = await next(e)
    // Not awaited: the session never waits on GitHub or on the answer.
    if (e.isInteractive) void updateAtLaunch($, updates)

    return started
  })

  // Every prompt draws a rarity (and, for the rarest, an exclusive verb).
  on('prompt.submit', async ($, e, next) => {
    if (!(await isOn($, byDefault))) {
      return next(e)
    }
    const forced = await read($, forcedRef)
    const { rarity, verb } = draw(Math.random, forced)
    const pulled: Roll = { verb, rarity: rarity.id, startedAt: await $.clock.now() }
    await update($, roll, () => pulled)

    // A forced pull is a test, not luck: it stays out of the counts.
    if (!forced) {
      const stats = await readStats(k => $.store.get(k))
      stats[rarity.id] = (stats[rarity.id] ?? 0) + 1
      await $.store.set(STATS_KEY, stats)
    }

    if (rarity.id === 'fable') {
      $.ui.toast(`🦊🧀 Il était une fois… FABLE DE LA FONTAINE ! ${verb ?? ''} 🐦`)
    } else if (isBigPull(rarity.id)) {
      $.ui.toast(`✦ ${rarity.label.toUpperCase()} pull! ${verb ?? ''} ✦`)
    }

    return next(e)
  }).catch(($, e, next) => next(e)) // a failed draw never blocks the prompt

  on('command.run', { command: 'gacha' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    if (arg === 'update') {
      return { text: await updateNow($) }
    }
    if (arg === 'force' || arg.startsWith('force ')) {
      const name = arg.slice(5).trim()
      if (name === 'off' || name === '') {
        await update($, forcedRef, () => null)
        return { text: 'Spinner gacha: fair draws again.' }
      }
      const r = findRarity(name)
      if (!r) {
        return { text: `Unknown rarity "${name}". One of: ${RARITIES.map(x => x.id).join(', ')}` }
      }
      await update($, forcedRef, () => r.id)
      await update($, isOnRef, () => true)
      return { text: `Spinner gacha: every prompt of this session pulls ${r.label} (not counted). /gacha force off to stop.` }
    }
    if (arg === 'on' || arg === 'off') {
      await update($, isOnRef, () => arg === 'on')
      if (arg === 'off') {
        await update($, roll, () => null)
      }
      return { text: arg === 'on' ? 'Spinner gacha on for this session.' : 'Spinner gacha off for this session.' }
    }

    const stats = await readStats(k => $.store.get(k))
    const total = RARITIES.reduce((n, r) => n + (stats[r.id] ?? 0), 0)
    const current = await read($, roll)
    const lines = RARITIES.map(r => {
      const odds = oddsLabel(r).padStart(6)
      const got = String(stats[r.id] ?? 0).padStart(5)
      return `${r.label.padEnd(20)} ${odds} %   ${got}`
    })
    const state = (await isOn($, byDefault)) ? 'on' : 'off'
    const forced = await read($, forcedRef)
    const last = current
      ? `\nLast pull: ${rarityOf(current.rarity).label}${current.verb ? ` (${current.verb})` : ''}`
      : ''

    return {
      text: [
        `Spinner gacha (${state} in this session, /gacha on|off to switch)`,
        '',
        'Rarity                 Odds    Pulls',
        ...lines,
        '',
        `Total: ${total}`,
        ...(forced ? [`Forced: ${rarityOf(forced).label} (/gacha force off)`] : []),
      ].join('\n') + last,
    }
  })

  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    const current = await read($, roll)
    // No draw, gacha off, a Common pull (Claude Code's line, untouched), or the
    // engine saying something specific (compacting…): leave the line as it is.
    if (!current || current.rarity === 'common' || e.props.message !== null || !(await isOn($, byDefault))) {
      return next(e)
    }
    const verb = current.verb ?? e.props.word

    if (e.surface !== 'terminal') {
      return next({ ...e, props: { ...e.props, word: verb } })
    }

    const { Client } = $.ui.resolve(e)

    return (
      <Client
        key="gacha-line"
        module="./spinner-line.tsx"
        props={{ verb, rarity: current.rarity, startedAt: current.startedAt, mode: e.props.mode }}
      />
    )
  }).catch(async ($, e, next) => {
    // If the animated line can't be drawn, still show the drawn verb in Claude Code's own line.
    const current = await read($, roll).catch(() => null)
    return current?.verb && e.props.message === null
      ? next({ ...e, props: { ...e.props, word: current.verb } })
      : next(e)
  })
}
