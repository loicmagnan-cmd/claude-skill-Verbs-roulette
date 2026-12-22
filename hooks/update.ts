/**
 * Keeps the installed mod up to date with its GitHub repository: at launch it
 * compares its own version with the one published on `main`, and offers the
 * update (or makes it, by the `updates` option). An update is made by Claude
 * Code's own commands, never by writing the plugin's files from here.
 */
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

export type UpdateMode = 'ask' | 'auto' | 'off'

const REPO = 'loicmagnan-cmd/claude-skill-Verbs-roulette'
const MANIFEST_URL = `https://raw.githubusercontent.com/${REPO}/main/.claude-plugin/plugin.json`
const SKIPPED_KEY = 'skipped-version'

const YES = 'Mettre à jour'
const LATER = 'Plus tard'
const SKIP = 'Ignorer cette version'

// Offered once a session: /reload-plugins runs session.start again.
const offeredRef = atom({ plugin: 'spinner-gacha', key: 'updateOffered' } as const, null)

const parse = (version: unknown): number[] | null =>
  typeof version === 'string' && /^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(version) ? version.split('.').map(Number) : null

/** Whether `published` is a later x.y.z than `installed`; false when either is not one. */
export const isNewer = (published: unknown, installed: unknown): boolean => {
  const a = parse(published)
  const b = parse(installed)
  if (!a || !b) return false
  const i = a.findIndex((n, k) => n !== b[k])
  return i >= 0 && a[i]! > b[i]!
}

/**
 * `<plugin>@<marketplace>` for a copy Claude Code installed, read off its folder
 * (…/plugins/cache/<marketplace>/<plugin>/<version>). Null for a working copy
 * (--plugin-dir, a folder marketplace): that one is its owner's to update.
 */
export const installedAs = (root: string): { plugin: string; marketplace: string } | null => {
  const m = /[\\/]plugins[\\/]cache[\\/]([\w.-]+)[\\/]([\w.-]+)[\\/][^\\/]+[\\/]?$/.exec(root)
  return m ? { marketplace: m[1]!, plugin: m[2]! } : null
}

const versionIn = (json: string): unknown => (JSON.parse(json) as { version?: unknown }).version

/** The installed version, and the published one if it is newer. */
async function lookUp($: EngineInterface): Promise<{ installed: string; newer: string | null }> {
  const installed = String(versionIn(await $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`)))
  const { ok, status, text } = await $.http.fetch(MANIFEST_URL, { timeoutMs: 8_000 })
  if (!ok) throw new Error(`GitHub answered ${status}`)
  const published = versionIn(text)
  return { installed, newer: isNewer(published, installed) ? String(published) : null }
}

async function install($: EngineInterface, version: string): Promise<void> {
  const at = installedAs($.plugin.root)
  if (!at) return
  const id = `${at.plugin}@${at.marketplace}`
  const claude = (await $.env.get('CLAUDE_CODE_EXECPATH')) ?? 'claude'
  try {
    for (const args of [['marketplace', 'update', at.marketplace], ['update', id]]) {
      const { exitCode, stderr } = await $.process.run([claude, 'plugin', ...args], { timeoutMs: 120_000 })
      if (exitCode !== 0) throw new Error(stderr.trim() || `exit code ${exitCode}`)
    }
  } catch (error) {
    $.ui.log(`update to ${version} failed: ${String(error)}`, { to: 'debug' })
    $.ui.toast(`Mise à jour ratée. À la main : claude plugin marketplace update ${at.marketplace}, puis claude plugin update ${id}`, { timeoutMs: 15_000 })
    return
  }
  $.ui.toast(`✦ spinner-gacha ${version} installé. Tape /reload-plugins pour l'activer maintenant (sinon au prochain lancement).`, { timeoutMs: 12_000 })
}

/** At launch. Any failure (offline, GitHub down, dialog dismissed) is silent: the next launch looks again. */
export async function updateAtLaunch($: EngineInterface, mode: UpdateMode): Promise<void> {
  try {
    if (mode === 'off' || !installedAs($.plugin.root)) return
    // Whoever turned Claude Code's own update checks off does not want this one either.
    if ((await $.env.get('CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC')) || (await $.env.get('DISABLE_AUTOUPDATER')) || (await $.env.get('DISABLE_UPDATES'))) return
    if (await read($, offeredRef)) return
    const { installed, newer } = await lookUp($)
    if (!newer || (mode === 'ask' && (await $.store.get(SKIPPED_KEY)) === newer)) return
    await update($, offeredRef, () => newer)
    if (mode === 'ask') {
      const answer = await $.ui.ask(
        `spinner-gacha ${newer} est disponible (tu as la ${installed}). Mettre à jour maintenant ?`,
        [YES, LATER, SKIP],
      )
      if (answer === SKIP) await $.store.set(SKIPPED_KEY, newer)
      if (answer !== YES) return
    }
    await install($, newer)
  } catch (error) {
    $.ui.log(`update check: ${String(error)}`, { to: 'debug' })
  }
}

/** /gacha update: looks now, and installs what it finds. */
export async function updateNow($: EngineInterface): Promise<string> {
  if (!installedAs($.plugin.root)) {
    return 'This copy of spinner-gacha runs from a folder: update it with git pull.'
  }
  try {
    const { installed, newer } = await lookUp($)
    if (!newer) return `Spinner gacha is up to date (${installed}).`
    void install($, newer)
    return `Updating spinner gacha ${installed} → ${newer}…`
  } catch (error) {
    return `Could not look for an update: ${String(error)}`
  }
}
