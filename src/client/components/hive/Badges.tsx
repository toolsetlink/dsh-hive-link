import { Fragment, createElement as h } from 'react'
import type { SwarmSnapshot, Translate } from '../../model'

export function Badges({ snapshot, t, now }: { snapshot: SwarmSnapshot; t: Translate; now: number }) {
  const badges: { key: string; titleKey: string }[] = []
  if (snapshot.bestCombo >= 35) badges.push({ key: 'badge.rapid', titleKey: 'badge.rapid.title' })
  if (snapshot.bestCombo >= 20) badges.push({ key: 'badge.frenzy', titleKey: 'badge.frenzy.title' })
  if (snapshot.totals.writeOps >= 10) badges.push({ key: 'badge.architect', titleKey: 'badge.architect.title' })
  const hour = new Date(snapshot.lastAt ?? now).getHours()
  if (hour < 5 && snapshot.observed) badges.push({ key: 'badge.night', titleKey: 'badge.night.title' })
  return (
    <>
      {badges.slice(0, 3).map(badge => (
        <span key={badge.key} className="hv-badge" title={t(badge.titleKey)}>{t(badge.key)}</span>
      ))}
    </>
  )
}
