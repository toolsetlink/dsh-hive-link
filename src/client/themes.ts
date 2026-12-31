/**
 * Hive theme registry. A theme owns the garden's visual layer; the shared
 * SwarmStore, replay model and settings shell stay put, so a new look can be
 * added without touching the rest of the project.
 */
export const HIVE_REPOSITORY_URL = 'https://github.com/toolsetlink/dsh-hive-link'
export const HIVE_LICENSE_URL = HIVE_REPOSITORY_URL + '/blob/main/LICENSE'
export const THEME_GUIDE_URL = HIVE_REPOSITORY_URL + '/blob/main/docs/themes.md'
export const THEME_PROPOSAL_URL = HIVE_REPOSITORY_URL + '/issues/new?template=theme-proposal.yml&title=%5BTheme%5D%20'
export const THEME_BUG_URL = HIVE_REPOSITORY_URL + '/issues/new?template=theme-bug.yml&title=%5BTheme+bug%5D%20'
// Search by the [Theme] / [Theme bug] title prefix so the link works even before
// a repository label exists. Both issue forms stamp that prefix in their title.
export const THEME_ISSUES_URL = HIVE_REPOSITORY_URL + '/issues?q=is%3Aissue+theme'

export type HiveThemeMark = 'garden'

export interface HiveThemeMeta {
  readonly id: string
  readonly nameKey: string
  readonly taglineKey: string
  readonly mark: HiveThemeMark
}

export const CURRENT_THEME_ID = 'sunlit-garden'

export const HIVE_THEMES: readonly HiveThemeMeta[] = [
  { id: CURRENT_THEME_ID, nameKey: 'theme.name', taglineKey: 'theme.sunlit.tagline', mark: 'garden' },
]

export function themeOf(id: string): HiveThemeMeta | undefined {
  return HIVE_THEMES.find(theme => theme.id === id)
}

export function currentTheme(): HiveThemeMeta {
  return themeOf(CURRENT_THEME_ID) ?? HIVE_THEMES[0]!
}
