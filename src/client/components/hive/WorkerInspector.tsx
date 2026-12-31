import { createElement as h } from 'react'
import type { ReactNode } from 'react'
import { IconClose } from '../../icons'
import { isStalled, type HiveAgentView, type Translate } from '../../model'
import { formatInt } from '../../utils'
import { clockOf, eventLineOf } from './status'

export function WorkerInspector({ agent, t, now, onClose, children }: { agent: HiveAgentView; t: Translate; now: number; onClose: () => void; children?: ReactNode }) {
  const stalled = isStalled(agent, now)
  const stateKey = agent.failed ? 'hud.inspector.state.failed'
    : stalled ? 'hud.inspector.state.stalled'
      : agent.running ? 'hud.inspector.state.running'
        : 'hud.inspector.state.idle'
  const stateTone = agent.failed ? 'error' : stalled ? 'warn' : agent.running ? 'live' : 'idle'
  const recent = agent.recent.slice(-6).reverse()
  return (
    <aside className="hv-inspector" aria-label={t('hud.inspector.title')}>
      <div className="hv-inspector-head">
        <div>
          <div className="hv-inspector-eyebrow">
            <span className="hv-inspector-hue" style={{ background: `hsl(${agent.hue} 92% 64%)` }} />
            {t('hud.inspector.title')}
          </div>
          <h3 className="hv-inspector-name">{agent.displayName}</h3>
          <div className="hv-inspector-tags">
            <span className={`hv-tag is-${agent.isLead ? 'gold' : 'cyan'}`}>{agent.isLead ? t('hud.inspector.lead') : t('hud.inspector.worker')}</span>
            {agent.label !== undefined ? <span className="hv-tag">{agent.label}</span> : null}
          </div>
        </div>
        <button type="button" className="hv-icon-btn" onClick={onClose} aria-label={t('report.close')} title={t('report.close')}>
          <IconClose size={15} />
        </button>
      </div>
      <dl className="hv-inspector-grid">
        <div>
          <dt>{t('hud.inspector.state')}</dt>
          <dd className={`hv-inspector-state is-${stateTone}`}><i />{t(stateKey)}</dd>
        </div>
        {agent.model !== undefined ? (
          <div>
            <dt>{t('hud.inspector.model')}</dt>
            <dd className="hv-inspector-model">{agent.model}</dd>
          </div>
        ) : null}
        <div>
          <dt>{t('hud.inspector.tokensOut')}</dt>
          <dd>{formatInt(agent.tokensOut)}</dd>
        </div>
        <div>
          <dt>{t('hud.inspector.tools')}</dt>
          <dd>{formatInt(agent.toolCalls)}</dd>
        </div>
        <div>
          <dt>{t('hud.inspector.writes')}</dt>
          <dd>{formatInt(agent.writeOps)}</dd>
        </div>
      </dl>
      {children}
      {agent.open.length > 0 ? (
        <div className="hv-inspector-open">
          <div className="hv-inspector-block-title">{t('hud.inspector.open')}</div>
          {agent.open.slice(0, 3).map(open => (
            <div key={open.callId} className="hv-inspector-open-row">
              <span className="hv-mono">{open.tool}</span>
              {open.target !== undefined ? <span className="hv-muted">{open.target}</span> : null}
            </div>
          ))}
        </div>
      ) : null}
      <div className="hv-inspector-recent">
        <div className="hv-inspector-block-title">{t('hud.inspector.recent')}</div>
        {recent.length === 0 ? <div className="hv-muted">{t('state.emptyActions')}</div> : recent.map(event => (
          <div key={`${event.seq}-${event.kind}`} className="hv-inspector-event">
            <span className="hv-inspector-event-time">{clockOf(event.time)}</span>
            <span className="hv-inspector-event-text">{eventLineOf(event, t)}</span>
          </div>
        ))}
      </div>
    </aside>
  )
}
