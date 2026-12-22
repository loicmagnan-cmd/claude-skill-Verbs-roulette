export type RarityId =
  | 'common' | 'rare' | 'super-rare' | 'epic' | 'legendary' | 'mythic'
  | 'ancestral' | 'divine' | 'ultimate' | 'transcendent' | 'fable'

/**
 * One draw: its rarity, its exclusive verb (null: Claude Code's own verb for
 * the turn), and when the turn started ($.clock.now ms).
 */
export type Roll = { verb: string | null; rarity: RarityId; startedAt: number }

declare module 'claude-code' {
  interface PluginState {
    'spinner-gacha': {
      roll: Shaped<Roll | null>
      /** Whether the gacha runs in this session (null: not chosen yet, the install option decides). */
      isOn: boolean | null
      /** A rarity /gacha force pinned for this session's pulls (null: a fair draw). */
      forced: RarityId | null
      /** The version already offered in this session (null: none), so a reload does not ask again. */
      updateOffered: string | null
    }
  }
}
