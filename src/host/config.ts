import Schema from '@deepseek-ai/schemastery'

/**
 * Native DSH plugin configuration. Every field is volatile so a change in the
 * Plugins config form reaches the browser half without restarting the Host
 * plugin. Descriptions stay language-neutral English because older hosts render
 * this schema in DSH's own form, where the plugin has no locale hook.
 */
export const Config = Schema.object({
  sidebarPanel: Schema.boolean()
    .default(true)
    .description('Show Colony overview in the left sidebar (the in-session Garden tab stays available)')
    .volatile(),
  sidebarIcon: Schema.union([
    Schema.const('garden'),
    Schema.const('honeycomb'),
    Schema.const('mono'),
  ])
    .default('garden')
    .description('Icon for the sidebar entry and the settings navigation: garden bee, honeycomb or mono')
    .volatile(),
  sound: Schema.boolean()
    .default(false)
    .description('Play short cues for take-off, foraging and homing')
    .volatile(),
  volume: Schema.number()
    .default(0.6)
    .description('Cue volume, 0 to 1')
    .volatile(),
  replaySpeed: Schema.number()
    .default(1)
    .description('Default replay speed: 0.5, 1, 2, 4, 8 or 16')
    .volatile(),
})
