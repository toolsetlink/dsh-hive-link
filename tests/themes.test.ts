import { describe, expect, it } from 'vitest'
import { DICTS, DICT_EN, DICT_ZH } from '../src/client/i18n'
import {
  CURRENT_THEME_ID, HIVE_REPOSITORY_URL, HIVE_THEMES, THEME_BUG_URL, THEME_GUIDE_URL,
  THEME_ISSUES_URL, THEME_PROPOSAL_URL, currentTheme, themeOf,
} from '../src/client/themes'

describe('Hive theme registry', () => {
  it('registers the current Sunlit Garden theme', () => {
    expect(HIVE_THEMES.map(theme => theme.id)).toEqual(['sunlit-garden'])
    expect(CURRENT_THEME_ID).toBe('sunlit-garden')
    expect(currentTheme()).toMatchObject({ id: 'sunlit-garden', nameKey: 'theme.name', mark: 'garden' })
    expect(themeOf('missing')).toBeUndefined()
  })

  it('has non-empty Chinese and English copy for every theme', () => {
    for (const theme of HIVE_THEMES) {
      for (const key of [theme.nameKey, theme.taglineKey]) {
        expect(DICT_ZH[key], key + ' zh').toBeTruthy()
        expect(DICT_EN[key], key + ' en').toBeTruthy()
      }
    }
  })

  it('keeps the Chinese and English dictionaries in key parity', () => {
    expect(Object.keys(DICT_ZH).sort()).toEqual(Object.keys(DICT_EN).sort())
    expect(Object.keys(DICTS).sort()).toEqual(['en', 'zh'])
  })

  it('keeps the settings theme copy in both dictionaries', () => {
    for (const key of [
      'settings.theme', 'settings.theme.lead', 'settings.theme.current', 'settings.theme.add',
      'settings.theme.add.hint', 'settings.theme.external', 'settings.theme.propose', 'settings.theme.report',
      'settings.theme.issues',
    ]) {
      expect(DICT_ZH[key], key + ' zh').toBeTruthy()
      expect(DICT_EN[key], key + ' en').toBeTruthy()
    }
  })
})

describe('theme contribution links', () => {
  it('points at the guide, the profile and the issue trackers', () => {
    expect(HIVE_REPOSITORY_URL).toBe('https://github.com/toolsetlink/dsh-hive-link')
    expect(THEME_GUIDE_URL).toBe(HIVE_REPOSITORY_URL + '/blob/main/docs/themes.md')
    expect(THEME_PROPOSAL_URL).toBe(HIVE_REPOSITORY_URL + '/issues/new?template=theme-proposal.yml&title=%5BTheme%5D%20')
    expect(THEME_BUG_URL).toBe(HIVE_REPOSITORY_URL + '/issues/new?template=theme-bug.yml&title=%5BTheme+bug%5D%20')
    expect(THEME_ISSUES_URL).toBe(HIVE_REPOSITORY_URL + '/issues?q=is%3Aissue+theme')
  })
})
