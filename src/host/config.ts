import Schema from '@deepseek-ai/schemastery'

/**
 * Native DSH plugin configuration. The sidebar opt-in is volatile so changing
 * it from the Plugins config form reaches the browser half without restarting
 * the Host plugin. It defaults to on: the colony overview is Hive's global home.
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
})
