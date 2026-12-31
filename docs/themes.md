# 主题共建指南 · Build a Hive theme

晴昼蜂园（Sunlit Garden）是 Hive Link 目前唯一内置的主题。在 **DSH 设置 → 蜂群设置 → 主题与场景** 里，当前主题卡旁边的 **＋ 共建新主题** 会回到这里。我们想看到更多主题——比如一支用无人机编队来表现蜂群的「无人机蜂园」——同时保持 Hive 的核心结构不变。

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
- `src/client/themes.ts` 的 `HiveThemeMeta` 契约与设置卡（`ConfigCard.tsx`）结构（卡片元数据可以增补，设置卡本身由项目维护）。

主题消费同一份 `SwarmSnapshot`、`t`、选中状态和回放状态，只替换渲染层。一个无人机主题不需要复制或修改数据、回放或 host 逻辑。

**当前进度**：0.7.1 保持设置里的主题卡与共建入口，版本号与 `package.json` 一致。`themes.ts` 目前只保存设置卡片所需的元数据；**当前没有第三方渲染注册接口**，新增一条元数据只影响设置卡片预览，不改变蜂园的渲染方式。晴昼蜂园的实际渲染分散在 [`components/AtlasView.tsx`](../src/client/components/AtlasView.tsx)、[`components/AtlasBoard.tsx`](../src/client/components/AtlasBoard.tsx)、[`components/AtlasTimeline.tsx`](../src/client/components/AtlasTimeline.tsx)、[`garden.ts`](../src/client/garden.ts)、[`flight.ts`](../src/client/flight.ts)、[`amber.ts`](../src/client/amber.ts) 与 [`styles.css`](../src/client/styles.css)；`components/HiveView.tsx` 与 `components/GardenView.tsx` 仍然存在（会话外壳与舞台容器），但不再是唯一的渲染层。请先用 issue 把想做的主题和接口边界谈清楚，不要直接改共享入口；目标仍然是让主题只替换渲染层。

## 当前阶段的主题元数据

设置卡片读取的元数据在 [`src/client/themes.ts`](../src/client/themes.ts)：

| 字段 | 说明 |
| --- | --- |
| `id` | 唯一 slug，例如 `drone-garden`。 |
| `nameKey` | `src/client/dict/zh.json` 与 `src/client/dict/en.json` 里的名称 key，中英文都要有。 |
| `taglineKey` | 设置卡片上的简短介绍 key。 |
| `mark` | 主题图标注册名。目前 `garden` 映射到 `GardenMark`；新图标在 `components/HiveNavIcon.tsx` 的 `HiveNavGlyph` 与 `icons.tsx` 里登记，设置卡与侧栏入口共用同一映射。 |

当前版本只有一套真实主题（`sunlit-garden`），设置页显示当前主题卡和「＋ 共建新主题」入口。增加一条元数据只影响设置卡片，不等于新主题已经能渲染；渲染接口、多主题切换与持久化（例如 `dsh-hive.theme`）留给后续的小步迭代，先开 issue 讨论，不要先造一个假的「可选」列表。

## 主题提案需要什么

提案 issue 里请写清四件事，维护者才能判断可行性：

1. **配色 token**：背景、实体、强调与状态色（运行 / 完成 / 阻塞 / 错误），并说明与现有 `.hv-*` 变量的对应关系。
2. **场景参数**：舞台尺寸、成员与任务的排布方式、镜头与缩放范围。
3. **动效策略**：入场、采集、完成与回放的动效，以及 `prefers-reduced-motion` 下的静态替代。
4. **深浅色与对比度自检**：正文 ≥ 4.5:1、焦点环 ≥ 3:1、状态不只靠颜色区分；附浅色与深色截图。

## 贡献步骤

1. 先[提个主题想法](https://github.com/toolsetlink/dsh-hive-link/issues/new?template=theme-proposal.yml&title=%5BTheme%5D%20)，说明名称、slug、场景、渲染方式、和晴昼蜂园的区别、是否愿意写代码。
2. 接口在 issue 中谈妥后，Fork 仓库并新建分支。主题专属文件放进约定的 `src/client/themes/<id>/`（场景、组件、样式、素材）；共享文件只做注册所需的元数据、i18n 与入口映射改动。
3. 样式类统一用 `.hvt-<id>-` 前缀，避免与现有 `.hv-*` 冲突；主题文件不得写入或上传会话内容，不要调用网络 API，不要改变统计口径。
4. 在 `src/client/themes.ts` 登记元数据，在 `src/client/dict/zh.json` 与 `src/client/dict/en.json` 各补一条同样的 key；需要新图标时在 `icons.tsx` 与 `components/HiveNavIcon.tsx` 里登记。
5. 如需要新依赖或第三方素材，先在 issue 中说明包名、体积、许可证与来源并等待维护者同意。优先复用已有依赖（Three.js 已在依赖中）。
6. 无障碍与降级：支持 `prefers-reduced-motion`，键盘可操作；WebGL 2 不可用时提供可点选的成员列表；360px 宽的侧栏不能横向溢出；颜色不能是唯一的状态提示。旧版 DSH 的可选能力（例如 `useProjection`、侧栏槽位）不存在时，主题仍应能降级显示。
7. 运行 `pnpm typecheck`、`pnpm test`、`pnpm build`；在 `docs/screenshots/` 增加截图，更新 `README.md`，然后提交 PR 并关联 issue。

## 报告主题问题

请使用[主题问题模板](https://github.com/toolsetlink/dsh-hive-link/issues/new?template=theme-bug.yml&title=%5BTheme+bug%5D%20)，附上主题、Hive Link 版本、DSH 版本、出现位置（会话 / 右侧栏 / 设置）、WebGL 2 是否可用、复现步骤和截图或控制台错误。分享前请遮住敏感会话内容（文件名、命令、消息预览）。

## 兼容基线

主题与 Hive Link 一起支持 DSH `0.2.0-rc.2` 及之后的版本（声明范围 `>=0.2.0-rc.2`，不设上限）。历史读取在 0.2.0/0.2.1 走 `follow` + `page`，0.2.2+ 走 `events`；不要假设只有最新版本才存在。若某个主题必须使用新版本 DSH 的能力，请在主题说明中写清最低版本。

## English

Hive Link ships one built-in theme, Sunlit Garden (晴昼蜂园). In **DSH Settings → Hive Link settings → Theme and scene** the current theme card sits beside a **＋ Build a new theme** card that leads here (the card is read-only; 0.7.1 has no theme switcher). We want more looks — for example a drone-swarm garden — without changing Hive's shared core.

**Current scope:** 0.7.1 keeps the settings card and the contribution entry; the version matches `package.json`. `themes.ts` only holds card metadata, and **there is no third-party render registration API yet** — adding metadata changes the settings preview only, never how the garden renders. The Sunlit Garden is drawn across [`components/AtlasView.tsx`](../src/client/components/AtlasView.tsx), [`components/AtlasBoard.tsx`](../src/client/components/AtlasBoard.tsx), [`components/AtlasTimeline.tsx`](../src/client/components/AtlasTimeline.tsx), [`garden.ts`](../src/client/garden.ts), [`flight.ts`](../src/client/flight.ts), [`amber.ts`](../src/client/amber.ts) and [`styles.css`](../src/client/styles.css); `components/HiveView.tsx` and `components/GardenView.tsx` still exist as the conversation shell and stage container, but they are no longer the only rendering layer. Please open an issue to agree on the rendering boundary before editing shared entry points. The goal remains that a theme replaces the rendering layer only.

A theme proposal should cover four things: colour tokens (background, bodies, accent and the running / done / blocked / error states, mapped to the existing `.hv-*` variables), scene parameters (stage size, member and task layout, camera and zoom range), motion strategy (entrance, foraging, completion and replay, plus a static fallback under `prefers-reduced-motion`), and a light/dark contrast self-check (body text ≥ 4.5:1, focus ring ≥ 3:1, status never conveyed by colour alone) with screenshots in both modes.

A theme owns its scene and rendering (Three.js, Canvas 2D, DOM/SVG...), its logo, colors, motion and copy, and its own bugs. It must not fork or rewrite `src/host`, the shared event fold in `src/shared`, the data and replay layers (`model.ts`, `store.ts`, `replay.ts`, `amber.ts`), or the settings shell. Card metadata lives in `src/client/themes.ts` and copy in `src/client/dict/{zh,en}.json` (Chinese and English); `src/client/i18n.ts` only aggregates those files.

[Propose a theme](https://github.com/toolsetlink/dsh-hive-link/issues/new?template=theme-proposal.yml&title=%5BTheme%5D%20) first and agree on the interface in the issue. Once accepted, put theme-only files under the agreed `src/client/themes/<id>/`, prefix CSS with `.hvt-<id>-`, ask before adding dependencies or assets, honour reduced motion and fallbacks, and run `pnpm typecheck && pnpm test && pnpm build` before opening a PR. Report theme bugs with the [dedicated issue template](https://github.com/toolsetlink/dsh-hive-link/issues/new?template=theme-bug.yml&title=%5BTheme+bug%5D%20); include DSH/Hive versions, location and WebGL status, and never share private session content.

Supported DSH lines: `0.2.0-rc.2` and every later version (declared range `>=0.2.0-rc.2`, with no upper bound).
