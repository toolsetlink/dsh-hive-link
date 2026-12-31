import { createElement as h, useState } from 'react'
import type { HiveOverviewResult } from '../../../shared/overview'
import type { Translate } from '../../model'
import { formatCompact } from '../../utils'
import { plural } from '../../i18n'
import { pathTail } from './model'
import { CardHead, Glyph, TopCaption, TopMore } from './glyphs'

/** Cards start at the documented default and can expand to the loaded ranking. */
function useRanking(defaultShown: number | undefined, total: number | undefined, loaded: number) {
  const [expanded, setExpanded] = useState(false)
  const shown = expanded ? loaded : Math.min(defaultShown ?? loaded, loaded)
  return {
    expanded,
    shown,
    toggle: () => setExpanded(value => !value),
    canExpand: (total ?? loaded) > Math.min(defaultShown ?? loaded, loaded),
  }
}

export function ToolsCard({ data, t }: { data: HiveOverviewResult; t: Translate }) {
  const ranking = useRanking(data.topN?.tools.shown, data.topN?.tools.total, data.tools.length)
  return (
    <article className="hv-ov-card hv-ov-tools-card">
      <CardHead title={t('overview.tools')} sub={t('overview.tools.sub')}>
        <TopCaption shown={ranking.shown} total={data.topN?.tools.total} t={t} />
      </CardHead>
      {data.tools.length === 0 ? <p className="hv-ov-cardempty">{t('overview.tools.empty')}</p> : (
        <ol className="hv-ov-ranks">
          {data.tools.slice(0, ranking.shown).map(tool => (
            <li key={tool.name} className="hv-ov-rank">
              <div className="hv-ov-rank-head">
                <span className="hv-ov-rank-name" title={tool.name}>{tool.name}</span>
                <span className="hv-ov-rank-num">{plural(t, 'overview.tools.count', tool.calls, { n: formatCompact(tool.calls) })}</span>
              </div>
              <div className="hv-ov-track" aria-hidden="true"><i style={{ width: `${Math.max(4, tool.share * 100)}%` }} /></div>
              {tool.errors > 0 ? <span className="hv-ov-rank-err">{plural(t, 'overview.tools.error', tool.errors)}</span> : null}
            </li>
          ))}
        </ol>
      )}
      <TopMore expanded={ranking.expanded} shown={ranking.shown} loaded={data.tools.length}
        total={data.topN?.tools.total} t={t} onToggle={ranking.toggle} visible={ranking.canExpand} />
    </article>
  )
}

export function FilesCard({ data, t }: { data: HiveOverviewResult; t: Translate }) {
  const ranking = useRanking(data.topN?.files.shown, data.topN?.files.total, data.files.length)
  return (
    <article className="hv-ov-card hv-ov-files-card">
      <CardHead title={t('overview.files')} sub={t('overview.files.sub')}>
        <TopCaption shown={ranking.shown} total={data.topN?.files.total} t={t} />
      </CardHead>
      {data.files.length === 0 ? <p className="hv-ov-cardempty">{t('overview.files.empty')}</p> : (
        <ol className="hv-ov-files">
          {data.files.slice(0, ranking.shown).map(file => (
            <li key={file.path} className="hv-ov-file" title={file.path}>
              <span className="hv-ov-file-glyph" aria-hidden="true"><Glyph name="files" /></span>
              <span className="hv-ov-file-copy">
                <strong>{file.name}</strong>
                <span>{pathTail(file.path)}</span>
              </span>
              <span className="hv-ov-file-counts">
                <span>{t('overview.files.reads', { n: file.reads })}</span>
                <span className="is-write">{t('overview.files.writes', { n: file.writes })}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
      <TopMore expanded={ranking.expanded} shown={ranking.shown} loaded={data.files.length}
        total={data.topN?.files.total} t={t} onToggle={ranking.toggle} visible={ranking.canExpand} />
    </article>
  )
}

export function ProjectsCard({ data, t }: { data: HiveOverviewResult; t: Translate }) {
  const ranking = useRanking(data.topN?.projects.shown, data.topN?.projects.total, data.projects.length)
  const max = Math.max(1, ...data.projects.map(project => project.outTokens))
  return (
    <article className="hv-ov-card hv-ov-projects-card">
      <CardHead title={t('overview.projects')} sub={t('overview.projects.sub')}>
        <TopCaption shown={ranking.shown} total={data.topN?.projects.total} t={t} />
      </CardHead>
      {data.projects.length === 0 ? <p className="hv-ov-cardempty">{t('overview.projects.empty')}</p> : (
        <ol className="hv-ov-projects">
          {data.projects.slice(0, ranking.shown).map(project => (
            <li key={project.cwd} className="hv-ov-project">
              <div className="hv-ov-project-head">
                <strong title={project.cwd}>{project.label === '' ? t('overview.noWorkspace') : project.label}</strong>
                <span>{formatCompact(project.outTokens)}</span>
              </div>
              <div className="hv-ov-track" aria-hidden="true"><i style={{ width: `${Math.max(4, project.outTokens / max * 100)}%` }} /></div>
              <span className="hv-ov-project-meta">
                {t('overview.projects.meta', {
                  hives: plural(t, 'overview.projects.hives', project.hives, { hives: project.hives }),
                  workers: plural(t, 'overview.projects.workers', project.workers, { workers: project.workers }),
                })}
              </span>
            </li>
          ))}
        </ol>
      )}
      <TopMore expanded={ranking.expanded} shown={ranking.shown} loaded={data.projects.length}
        total={data.topN?.projects.total} t={t} onToggle={ranking.toggle} visible={ranking.canExpand} />
    </article>
  )
}
