import type { SwarmSnapshot, Translate } from '../../model'
import type { AmberGarden } from '../AtlasView'

/**
 * Replay affordance: the button is blocked while the scene is empty or still
 * loading, and the visible reason doubles as the tooltip. `hasHistory` drives the
 * feed's「回看这一程」invite.
 */
export function frameOf({ snapshot, amber, t, replaying }: {
  snapshot: SwarmSnapshot
  amber: AmberGarden
  t: Translate
  replaying: boolean
}): { replayBlocked: boolean; replayHint: string | null; hasHistory: boolean } {
  const blocked = !snapshot.agents.length || amber.loading
  const hint = blocked
    ? amber.historyFailed === true ? t('state.historyError')
      : amber.historyLoading === true ? t('state.loadingHistory')
        : snapshot.agents.length ? t('replay.empty') : t('state.emptyGarden')
    : null
  return { replayBlocked: blocked, replayHint: hint, hasHistory: !replaying && !!snapshot.lastAt && snapshot.agents.every(agent => !agent.running) }
}
