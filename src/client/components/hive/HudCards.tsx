import { createElement as h } from 'react'
import { jarStateOf, type SwarmSnapshot, type Translate } from '../../model'
import { formatCompact, formatInt } from '../../utils'
import { GardenIcon } from '../GardenView'
import { AnimatedNumber } from './AnimatedNumber'

/** Six headline HUD cards: honey, crew, tools, writes, tasks, errors. */
export function HudCards({ snapshot, t, now, clock }: { snapshot: SwarmSnapshot; t: Translate; now: number; clock: boolean }) {
  const jar = jarStateOf(snapshot.totals.outTokens)
  const runningCount = snapshot.agents.filter(agent => agent.running).length
  const doneTasks = snapshot.tasks.filter(task => task.status === 'completed').length
  const totalTasks = snapshot.tasks.length
  const eventsPerMinute = snapshot.eventTimes.filter(time => now - time <= 60000).length
  const cards = [
    {
      key: 'honey',
      label: t('hud.label.honey'),
      value: <AnimatedNumber immediate={!!clock} value={snapshot.totals.outTokens} format={formatCompact} />,
      sub: `${t('hud.label.tokens')} ${formatCompact(snapshot.totals.inTokens + snapshot.totals.outTokens)}`,
      gold: true,
      extra: (
        <div className="hv-jar" aria-hidden="true" title={`${t('hud.label.jar')} ×${jar.jars}`}>
          <div className="hv-jar-cap" />
          <div className="hv-jar-body">
            <div className="hv-jar-liquid" style={{ height: `${Math.round(jar.fill * 100)}%` }} />
          </div>
        </div>
      ),
    },
    {
      key: 'agents',
      label: t('hud.label.agents'),
      value: <span>{runningCount}<small> / {snapshot.agents.length}</small></span>,
      sub: `${t('hud.queen')} + ${Math.max(0, snapshot.agents.length - 1)} ${t('hud.workers')}`,
    },
    {
      key: 'tools',
      label: t('hud.label.tools'),
      value: <AnimatedNumber immediate={!!clock} value={snapshot.totals.toolCalls} format={formatInt} />,
      sub: `${t('hud.label.rate')} ${formatCompact(eventsPerMinute)}${t('hud.unit.perMin').replace('{n}', '')}`,
    },
    {
      key: 'writes',
      label: t('hud.label.writes'),
      value: <AnimatedNumber immediate={!!clock} value={snapshot.totals.writeOps} format={formatInt} />,
      sub: t('hud.stat.writesHint'),
    },
    {
      key: 'tasks',
      label: t('hud.label.tasks'),
      value: totalTasks > 0 ? <span>{doneTasks}<small> / {totalTasks}</small></span> : <span>—</span>,
      sub: totalTasks > 0 ? t('hud.hive') : t('hud.stat.noBoard'),
      gold: totalTasks > 0 && doneTasks === totalTasks,
    },
    {
      key: 'errors',
      label: t('hud.label.errors'),
      value: <AnimatedNumber immediate={!!clock} value={snapshot.totals.toolErrors} format={formatInt} />,
      sub: snapshot.totals.toolErrors > 0 ? t('hud.stat.errorHint') : t('hud.stat.clean'),
      error: snapshot.totals.toolErrors > 0,
    },
  ]
  return (
    <section className="hv-hud" aria-label={t('hud.stats.label')}>
      {cards.map(card => (
        <div key={card.key} className={`hv-stat${card.gold === true ? ' is-gold' : ''}${card.error === true ? ' is-error' : ''}`}>
          <div className="hv-stat-label"><GardenIcon name={card.key} />{card.label}</div>
          <div className="hv-stat-value">{card.value}</div>
          <div className="hv-stat-sub">{card.sub}</div>
          {card.extra}
        </div>
      ))}
    </section>
  )
}
