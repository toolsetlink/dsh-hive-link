import { createElement as h } from 'react'
import { plural } from '../../i18n'
import type { SwarmSnapshot, Translate } from '../../model'
import { formatCompact } from '../../utils'
import { GardenIcon } from '../GardenView'
import { clockOf, gardenNote } from './status'

/**
 * The broadcast feed. When the tape is empty but history exists it offers the
 * replay invite instead of showing a dead panel.
 */
export function TickerFeed({ snapshot, t, hasHistory, anyRunning, loading, onStartReplay }: {
  snapshot: SwarmSnapshot
  t: Translate
  hasHistory: boolean
  anyRunning: boolean
  loading: boolean
  onStartReplay: () => void
}) {
  const tickerRows = snapshot.broadcasts.slice(-12).reverse()
  return (
    <section className="hv-panel hv-feed" aria-label={t('hud.ticker')}>
      <header className="hv-panel-head">
        <div className="hv-panel-title"><GardenIcon name="feed" />{t('theme.feed')}</div>
      </header>
      {tickerRows.length === 0 && hasHistory ? (
        <div className="hv-invite">
          <p>{plural(t, 'replay.summary', snapshot.agents.length, {
            tools: plural(t, 'overview.tools.count', snapshot.totals.toolCalls),
            honey: formatCompact(snapshot.totals.outTokens),
          })}</p>
          <button type="button" className="hv-pillbtn is-replay" disabled={loading}
            title={loading ? t('state.loadingHistory') : t('replay.invite')} onClick={onStartReplay}>
            <GardenIcon name="replay" />{t('replay.invite')}
          </button>
        </div>
      ) : tickerRows.length === 0 ? (
        <div className="hv-empty">
          <div>{anyRunning ? gardenNote(snapshot, t) : t('hud.tickerEmpty')}</div>
        </div>
      ) : (
        <ol className="hv-feed-list">
          {tickerRows.map(row => (
            <li key={row.id} className={`hv-feed-row is-${row.tone}`}>
              <time className="hv-feed-time">{clockOf(row.time)}</time>
              <i className="hv-feed-dot" aria-hidden="true" />
              <span className="hv-feed-text">{row.text}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
