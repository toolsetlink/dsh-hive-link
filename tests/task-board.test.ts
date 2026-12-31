import { describe, expect, it } from 'vitest'
import { DICT_ZH } from '../src/client/i18n'
import { MAX_DISPLAY_TASKS, TASK_PAGE_SIZE } from '../src/client/model'
import { taskCellGlyphOf, taskCellLabelOf } from '../src/client/components/hive/status'
import type { HiveTaskView } from '../src/client/model/types'

const t = (key: string, params: Record<string, string | number> = {}) =>
  (DICT_ZH[key] ?? key).replace(/\{(\w+)\}/g, (match, name: string) => name in params ? String(params[name]) : match)

function task(overrides: Partial<HiveTaskView> = {}): HiveTaskView {
  return {
    id: 't1', subject: '整理蜂巢', status: 'pending',
    blockedBy: [], ready: true, blocked: false,
    ...overrides,
  }
}

describe('Task comb cells (D)', () => {
  it('shows 24 cells first and appends one page at a time', () => {
    expect(MAX_DISPLAY_TASKS).toBe(24)
    expect(TASK_PAGE_SIZE).toBe(24)
  })

  it('uses one glyph per state, including blocked', () => {
    expect(taskCellGlyphOf(task())).toBe('○')
    expect(taskCellGlyphOf(task({ status: 'in_progress', ownerId: 'a', ownerName: '阿蜂' }))).toBe('●')
    expect(taskCellGlyphOf(task({ status: 'completed' }))).toBe('✓')
    expect(taskCellGlyphOf(task({ status: 'pending', blocked: true, blockedBy: ['x'] }))).toBe('⏸')
  })

  it('announces owner, state and prerequisites instead of raw colours', () => {
    expect(taskCellLabelOf(task(), t)).toBe('待办：整理蜂巢，暂无负责人')
    expect(taskCellLabelOf(task({ status: 'in_progress', ownerId: 'a', ownerName: '阿蜂' }), t))
      .toContain('负责人 阿蜂')
    expect(taskCellLabelOf(task({ blocked: true, blockedBy: ['x'], ownerName: '阿蜂' }), t))
      .toBe('阻塞：整理蜂巢，负责人 阿蜂，等待前置任务')
    expect(taskCellLabelOf(task({ blocked: true, blockedBy: ['x', 'y'], ownerName: '阿蜂' }), t))
      .toBe('阻塞：整理蜂巢，负责人 阿蜂，等待 2 个前置任务')
  })

  it('keeps the legend copy aligned with the four states', () => {
    for (const key of ['hud.cell.todo', 'hud.cell.inProgress', 'hud.cell.completed', 'hud.cell.blocked']) {
      expect(DICT_ZH[key]).toBeTruthy()
    }
    expect(DICT_ZH['hud.expandTasks.one']).toContain('{count}')
    expect(DICT_ZH['hud.tasksExpanded.other']).toContain('{count}')
  })
})
