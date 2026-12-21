# 主题共建指南 · Build a Hive theme

晴昼蜂园（Sunlit Garden）是 Hive Link 目前唯一内置的主题。在右上角齿轮 → **设置** → **主题** 里，当前主题卡旁边的 **＋ 共建新主题** 会回到这里。我们想看到更多主题——比如一支用无人机编队来表现蜂群的「无人机蜂园」——同时保持 Hive 的核心结构不变。

**入口**：[提个主题想法](https://github.com/toolsetlink/dsh-hive-link/issues/new?template=theme-proposal.yml&title=%5BTheme%5D%20) · [报告主题问题](https://github.com/toolsetlink/dsh-hive-link/issues/new?template=theme-bug.yml&title=%5BTheme+bug%5D%20) · [主题问题与进展](https://github.com/toolsetlink/dsh-hive-link/issues?q=is%3Aissue+theme)

## 主题负责什么，不负责什么

一个主题只负责「看起来、动起来是什么样」：

- 场景与渲染：Three.js 3D、Canvas 2D、DOM/SVG 动画，或另一种完全不同的表现方式；
- 主题 logo、配色、动效和文案；
- 这个主题自己的组件与 Bug 修复。

主题不需要、也不应该改这些共享结构：

- `src/host/`：DSH 会话投影与版本路由；
- `src/shared/hive.ts`、`src/shared/fold.ts`：DSH 事件到蜂群状态的语义与 wire schema；
- `src/client/model.ts`、`store.ts`、`replay.ts`、`amber.ts`：成员家族、任务、历史与回放数据；
- `src/client/themes.ts` 的 `HiveThemeMeta` 契约与设置弹层结构（卡片元数据可以增补，设置弹层本身由项目维护）。

主题消费同一份 `SwarmSnapshot`、`t`、选中状态和回放状态，只替换渲染层。一个无人机主题不需要复制或修改数据、回放或 host 逻辑。

**当前进度**：0.4.0 先开放了设置里的主题卡与共建入口；`themes.ts` 目前只保存设置卡片所需的元数据，实际渲染仍是晴昼蜂园（`HiveView` / `GardenView` 等），尚未抽出可注册的渲染接口。请先用 issue 把想做的主题和接口边界谈清楚，不要直接改共享入口；目标仍然是让主题只替换渲染层。

## 当前阶段的主题元数据

设置卡片读取的元数据在 [`src/client/themes.ts`](../src/client/themes.ts)：

| 字段 | 说明 |
| --- | --- |
| `id` | 唯一 slug，例如 `drone-garden`。 |
| `nameKey` | `src/client/i18n.ts` 里的名称 key，中英文都要有。 |
| `taglineKey` | 设置卡片上的简短介绍 key。 |
| `mark` | 主题图标注册名。目前 `garden` 映射到 `GardenMark`；新图标在 `components/SettingsOverlay.tsx` 的 `ThemeMark` 映射里登记。 |

当前版本只有一套真实主题（`sunlit-garden`），设置页显示当前主题卡和「＋ 共建新主题」入口。增加一条元数据只影响设置卡片，不等于新主题已经能渲染；渲染接口、多主题切换与持久化（例如 `dsh-hive.theme`）留给后续的小步迭代，先开 issue 讨论，不要先造一个假的「可选」列表。

## 贡献步骤

1. 先[提个主题想法](https://github.com/toolsetlink/dsh-hive-link/issues/new?template=theme-proposal.yml&title=%5BTheme%5D%20)，说明名称、slug、场景、渲染方式、和晴昼蜂园的区别、是否愿意写代码。
2. 接口在 issue 中谈妥后，Fork 仓库并新建分支。主题专属文件放进约定的 `src/client/themes/<id>/`（场景、组件、样式、素材）；共享文件只做注册所需的元数据、i18n 与入口映射改动。
3. 样式类统一用 `.hvt-<id>-` 前缀，避免与现有 `.hv-*` 冲突；主题文件不得写入或上传会话内容，不要调用网络 API，不要改变统计口径。
4. 在 `src/client/themes.ts` 登记元数据，在 `src/client/i18n.ts` 为 `zh` 与 `en` 同时补齐文案；需要新图标时在 `icons.tsx` 与 `ThemeMark` 映射里登记。
5. 如需要新依赖或第三方素材，先在 issue 中说明包名、体积、许可证与来源并等待维护者同意。优先复用已有依赖（Three.js 已在依赖中）。
6. 无障碍与降级：支持 `prefers-reduced-motion`，键盘可操作；WebGL 2 不可用时提供可点选的成员列表；360px 宽的侧栏不能横向溢出；颜色不能是唯一的状态提示。旧版 DSH 的可选能力（例如 `useProjection`、侧栏槽位）不存在时，主题仍应能降级显示。
7. 运行 `pnpm typecheck`、`pnpm test`、`pnpm build`；在 `docs/screenshots/` 增加截图，更新 `README.md`，然后提交 PR 并关联 issue。

## 报告主题问题

请使用[主题问题模板](https://github.com/toolsetlink/dsh-hive-link/issues/new?template=theme-bug.yml&title=%5BTheme+bug%5D%20)，附上主题、Hive Link 版本、DSH 版本、出现位置（会话 / 右侧栏 / 设置）、WebGL 2 是否可用、复现步骤和截图或控制台错误。分享前请遮住敏感会话内容（文件名、命令、消息预览）。

## 兼容基线

主题与 Hive Link 一起支持 DSH `0.2.0-rc.2+`、`0.2.1-rc.2+`、`0.2.2-rc.1+`、`0.3.0-rc.2+` 的 0.2 / 0.3 系列。历史读取在 0.2.0/0.2.1 走 `follow` + `page`，0.2.2+ 走 `events`；不要假设只有最新版本才存在。若某个主题必须使用新版本 DSH 的能力，请在主题说明中写清最低版本。

## English

Hive Link ships one built-in theme, Sunlit Garden (晴昼蜂园). In the top-right gear → **Settings** → **Theme**, the current theme card sits beside a **＋ Build a new theme** card that leads here. We want more looks — for example a drone-swarm garden — without changing Hive's shared core.

**Current scope:** 0.4.0 adds the settings card and the contribution entry. `themes.ts` only holds card metadata so far; rendering is still Sunlit Garden (`HiveView` / `GardenView` and friends), with no pluggable renderer yet. Please open an issue to agree on the rendering boundary before editing shared entry points. The goal remains that a theme replaces the rendering layer only.

A theme owns its scene and rendering (Three.js, Canvas 2D, DOM/SVG...), its logo, colors, motion and copy, and its own bugs. It must not fork or rewrite `src/host`, the shared event fold in `src/shared`, the data and replay layers (`model.ts`, `store.ts`, `replay.ts`, `amber.ts`), or the settings shell. Card metadata lives in `src/client/themes.ts` and copy in `src/client/i18n.ts` (Chinese and English).

[Propose a theme](https://github.com/toolsetlink/dsh-hive-link/issues/new?template=theme-proposal.yml&title=%5BTheme%5D%20) first and agree on the interface in the issue. Once accepted, put theme-only files under the agreed `src/client/themes/<id>/`, prefix CSS with `.hvt-<id>-`, ask before adding dependencies or assets, honour reduced motion and fallbacks, and run `pnpm typecheck && pnpm test && pnpm build` before opening a PR. Report theme bugs with the [dedicated issue template](https://github.com/toolsetlink/dsh-hive-link/issues/new?template=theme-bug.yml&title=%5BTheme+bug%5D%20); include DSH/Hive versions, location and WebGL status, and never share private session content.

Supported DSH lines: `0.2.0-rc.2+`, `0.2.1-rc.2+`, `0.2.2-rc.1+`, `0.3.0-rc.2+` (the 0.2.x and 0.3.x series).
