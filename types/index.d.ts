export type RarityId = 'commun' | 'rare' | 'super-rare' | 'epique' | 'legendaire' | 'mythique'

/** One draw: the verb, its rarity, and when the turn started ($.clock.now ms). */
export type Roll = { verb: string; rarity: RarityId; startedAt: number }

declare module 'claude-code' {
  interface PluginState {
    'spinner-gacha': { roll: Shaped<Roll | null> }
  }
}
