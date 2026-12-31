import Schema from '@deepseek-ai/schemastery'

/**
 * Native DSH plugin configuration — the single source of truth for Hive
 * preferences. Every field is volatile so a change from the DSH config form
 * reaches the browser half without restarting the Host plugin.
 *
 * Numeric ranges are deliberately not enforced by the schema (schemastery does
 * not range-check volatile cells); the client clamps `volume` and normalises
 * `replaySpeed` through `shared/value.clampNum` and the replay speed enum.
 *
 * The guide state is NOT part of this schema: DSH only accepts writes to
 * volatile fields, and "first run on this browser" is a local-only signal.
 */
export const Config = Schema.object({
  sidebarPanel: Schema.boolean()
    .default(true)
    .description('在左侧边栏显示「蜂群」总览入口（关闭后仍可在会话的“蜂群”标签页使用）')
    .volatile(),
  sidebarIcon: Schema.union([
    Schema.const('garden'),
    Schema.const('honeycomb'),
    Schema.const('mono'),
  ])
    .default('garden')
    .description('左侧「蜂群」入口与设置导航的图标样式：彩蜂、蜜脾或单色线稿')
    .volatile(),
  sound: Schema.boolean()
    .default(false)
    .description('蜂园音效：起飞、采蜜与归巢的轻提示音')
    .volatile(),
  volume: Schema.number()
    .default(0.6)
    .description('音效音量，0–1；超出范围的值会在客户端收敛到 0–1')
    .volatile(),
  replaySpeed: Schema.number()
    .default(1)
    .description('回放默认速度：0.5 / 1 / 2 / 4 / 8 / 16，非法值回落 1')
    .volatile(),
  theme: Schema.string()
    .default('sunlit-garden')
    .description('蜂园视觉主题，未知主题回落内置主题')
    .volatile(),
})
