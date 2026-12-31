# 蜂群 · Hive Link

把 DeepSeek Harness 里的多智能体会话，变成一座看得见的 3D 蜂园。

蜂后代表主会话，工蜂代表子智能体；在会话里看它们起飞、采蜜、归巢，用回放重看每一步，或在 **蜂群总览** 里比较本机所有会话的产出。

[![npm 版本](https://img.shields.io/npm/v/dsh-hive-link?label=npm)](https://www.npmjs.com/package/dsh-hive-link)
[![npm 近 30 天下载量](https://img.shields.io/npm/dm/dsh-hive-link?label=downloads)](https://www.npmjs.com/package/dsh-hive-link)

[npm](https://www.npmjs.com/package/dsh-hive-link) · [安装](#安装) · [60 秒上手](#60-秒上手) · [功能地图](#功能地图) · [常见问题](#常见问题) · [English](#english)

![Hive Link 飞行回放，点亮蜂群的每一步](https://raw.githubusercontent.com/toolsetlink/dsh-hive-link/main/docs/screenshots/flight.webp)

*画面由插件渲染，演示会话使用虚构的数据。*

## 60 秒上手

1. **安装**　DSH **插件 → 添加插件 ▾ → 安装第三方插件**，输入 `dsh-hive-link` 并确认来源。Web profile 用 `dsh plugin --profile web add dsh-hive-link` 后运行 `dsh web`。
2. **打开蜂园**　进入任意会话，点会话视图里的 **蜂园**；窗口较窄时从 **更多会话视图** 里找，或在右侧栏打开 **蜂园** 标签页。首次打开会走三步引导（成员、花与蜂巢、回放入口），随时可以从右上角 **帮助** 重看。
3. **看一次回放**　点右上角 **回放**，选一个章节或拖动曲线，看花朵、蜜脾和成员记录一起变化；播完可以「再看一次」或「回到实时」。

## 环境要求

- DeepSeek Harness `0.2.0-rc.2` 及之后版本（声明范围 `>=0.2.0-rc.2`，不设上限）。
- 3D 场景需要 **WebGL 2**；不可用时会自动换成可点选的成员与场景列表，功能不丢。
- 只有从源码开发才需要 Node.js 22.19+（22.x）或 24+ 与 pnpm 10.11.0。

## 安装

| 方式 | 做法 |
| --- | --- |
| DSH 插件市场（推荐） | **插件 → 添加插件 ▾ → 安装第三方插件**，输入 `dsh-hive-link` |
| Web profile | `dsh plugin --profile web add dsh-hive-link`，然后 `dsh web` |
| 离线包 | 下载 [Releases](https://github.com/toolsetlink/dsh-hive-link/releases/latest) 的 `.tgz`，在同一输入框填绝对路径；或解压 `dsh-hive-link-版本号.zip` 后填目录绝对路径并保留该目录 |
| 本地开发 | `pnpm install --frozen-lockfile && pnpm build`，把仓库目录作为本地插件添加 |

刚发布时部分 DSH 版本对新包有 [24 小时等待期](https://dshmarket.com/zh/guides/release-age-wait/)。若市场里暂时找不到，可在同一输入框写明版本号（版本见页面顶部 badge），或稍后重试。GitHub 自动生成的 Source code 压缩包需要自行构建。

## 升级与重命名

- **从 0.6.x 升级**　直接覆盖安装即可。旧版存在浏览器里的音效、音量与回放速度会在首次启动时写入 DSH 原生配置；写入失败时保留本机值并在设置卡提示。引导会再出现一次，并在第 1 步说明命名变化。
- **从更早的项目升级**　先卸载 `@toolsetlink/dsh-hive` 或早期本地开发版，再安装 `dsh-hive-link`，避免重复注册同一会话视图。已保存的 DSH 会话可以继续回放。npm 上的 `dsh-hive` 属于另一款工具。
- **命名**　插件叫 **蜂群 / Hive Link**，会话视图叫 **蜂园 / Garden**，左侧全局页叫 **蜂群总览 / Colony overview**。界面里的隐喻可在 **帮助 → 蜂园词典** 查对照。

## 卸载

在 DSH **插件** 列表里移除 `dsh-hive-link`，或执行 `dsh plugin remove dsh-hive-link`。插件的设置随 DSH 配置一起移除；浏览器里 `dsh-hive.*` 键（引导状态、Star 记录、场景标签偏好）可留作重装后恢复，也可手动清除。

## 功能地图

1. **蜂园（会话视图与右侧栏）**　蜂后与工蜂在花田、蜂巢和巢口之间飞行；成员档案显示工种、输入、推理、缓存命中率与最近动作；安静陪伴，音效默认关闭。
2. **任务巢格与蜂群小记**　团队任务板优先，否则显示 DSH 任务树的叶子任务。巢格用四种状态区分待办、进行中、已完成与阻塞，图例常驻，读屏会念出负责人与前置任务。
3. **蜜脾、花田与来信**　蜜脾用 100 格表示上下文窗口，图例列出系统提示词、工具定义、注入、消息、可用空间与为压缩预留的空间，点任一项可展开格数、占比与 token；花田按文件聚合读写；蜂后完成一轮后巢门口来信。
4. **回放**　按章节或时间点回放成员入场、工具调用、回复、压缩与清巢；章节可悬停/聚焦预览该轮提问与回答；播放速度 0.5×–16×；播完有「再看一次」与「回到实时」两个出口。
5. **蜂群总览**　左侧一级入口（默认开启）。按 7 天 / 30 天 / 全部汇总蜂蜜、工具、文件、蜂巢与工蜂，含环比、Top-N、最近蜂巢与工作区；可按工作区筛选。

偏好集中在 **DSH 设置 → 蜂群设置**（同一张卡片也可从 **插件 → 已安装插件 → 蜂群** 进入）：侧栏入口、图标样式、音效、音量、回放默认速度；主题卡只读展示当前主题与共建入口（D11，不做运行时切换）。全部实时生效；会话里的齿轮会跳到同一分区，不再打开独立浮层。**帮助** 菜单提供重看引导、蜂园词典与关于（版本、许可、仓库与 Star）。

## 数据与隐私

- 只读取 DSH 自己的会话日志与投影，不另存聊天正文或工具参数，不向第三方发送会话数据。
- 总览在 Host 内存中按日汇总计数与文件路径，最多读取最近 250 个会话；尚未读完或日志不可读时页面会标明。
- 上下文分项、压缩净变化与为压缩预留的空间都是估算；蜂蜜按输出 token 计算（`1 罐 = 10,000`），不是账单。
- Star 是可选动作：只在帮助/关于与设置卡内联出现，30 天至多一次，停留 1.5 秒才计一次；「不再提示」永久生效。

## 常见问题

**打不开或黑屏？**　先确认 DSH 版本在兼容范围内，再确认浏览器可用 WebGL 2（`chrome://gpu`）。仍黑屏时刷新一次；3D 不可用会自动切到列表视图，若列表也空白请附上控制台报错提 issue。

**看不到「蜂园」入口？**　窗口较窄时入口收进 **更多会话视图**；也可以在会话右侧栏打开 **蜂园** 标签页。左侧的 **蜂群总览** 可在 DSH 设置里关闭，关闭后只隐藏左侧一级入口。

**蜂群总览是空的？**　首次打开需要分批读取会话日志，进度会在页头显示；没有历史会话时本就会是空态。若长时间停在「正在清点蜂巢…」，检查会话日志目录权限。

**设置改了但没生效？**　设置在 DSH 配置里，改动即时推送；若卡片显示「仅此浏览器」，说明当前宿主不提供写入能力，偏好只在本机生效。

**重命名后找不到旧入口？**　旧会话视图已并入 **蜂园**；先卸载旧包 `@toolsetlink/dsh-hive` 再安装 `dsh-hive-link`，避免重复注册。

**蜂蜜和工具成功率怎么算？**　蜂蜜是输出 token（1 罐 = 10,000）；工具成功率按成功事件 / 工具调用事件计算。两者都只是会话统计，不是账单。

**会把我的会话发到哪里？**　不会。只有你在帮助/关于里点 Star 或主题链接时才会打开外部页面；插件本身不发起外部请求（检查 npm 更新除外）。

**怎么彻底卸载？**　在 DSH 插件列表移除即可；需要清理浏览器状态时，删除 `dsh-hive.*` 开头的本地存储键。

**总览里的「蜂巢」和「工蜂」？**　蜂巢按主会话计数，子代理的 token、工具与文件并入所属主会话；「工蜂」显示为蜂巢卡的附注，避免重复计数。

**为什么引导只出现一次？**　每个浏览器在新装与本次升级后各出现一次；跳过也算已看过。想重看，用右上角 **帮助 → 新手引导**。

## 开发与主题

```sh
git clone https://github.com/toolsetlink/dsh-hive-link.git
cd dsh-hive-link
pnpm install --frozen-lockfile
pnpm build
pnpm package
```

`pnpm package` 依次执行兼容性检查、文案对齐、类型检查、单元测试、构建与打包，输出 `dist/*.tgz`、`dist/*.zip` 与 `dist/SHA256SUMS`。下载附件后可在同一目录执行 `shasum -a 256 -c SHA256SUMS`。

- `src/host` 注册 DSH 投影、配置 schema 与总览聚合路由；`src/shared` 是实时与回放共用的处理与聚合逻辑。
- `src/client` 包含 Three.js 场景、回放、会话视图、总览与设置卡。`amber.ts` 整理历史，`amberScene.ts` 负责蜂岛交互，`components/Atlas*.tsx` 是交互层，`components/overview/` 是总览卡片，`config.ts` 连接 DSH 原生配置，`guide.ts` 管理引导状态。
- 主题元数据在 `themes.ts`，贡献方式见[主题共建指南](https://github.com/toolsetlink/dsh-hive-link/blob/main/docs/themes.md)。
- DSH 组合包开发见[官方文档](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/publish.zh.md)。

## English

Hive Link turns multi-agent sessions in DeepSeek Harness into a live 3D bee garden. The queen follows the main conversation; each worker is a subagent. Watch them take off, forage and return, replay every step, or compare all local sessions in the colony overview.

![Hive Link flight replay](https://raw.githubusercontent.com/toolsetlink/dsh-hive-link/main/docs/screenshots/flight.webp)

### Quick start

1. **Install** — in DSH open **Plugins → Add plugin ▾ → Install third-party plugin** and enter `dsh-hive-link`. For the Web profile run `dsh plugin --profile web add dsh-hive-link`, then `dsh web`.
2. **Open the garden** — in any conversation pick **Hive Link** (or **Garden**), or open the **Garden** tab in the right sidebar. A three-step guide runs on first launch; replay it any time from **Help**.
3. **Watch a replay** — press **Replay**, choose a chapter or drag the rail, then use **Play again** or **Back to live**.

### Requirements

DeepSeek Harness `0.2.0-rc.2` or later (declared range `>=0.2.0-rc.2`, no upper bound). The 3D scene needs WebGL 2 and falls back to a clickable list without it. Building from source needs Node.js 22.19+ (22.x) or 24+ and pnpm 10.11.0.

### Installation

Use the DSH plugin market, the Web profile command above, an offline `.tgz` or `.zip` from [Releases](https://github.com/toolsetlink/dsh-hive-link/releases/latest), or a local build (`pnpm install --frozen-lockfile && pnpm build`) added as a local plugin. Some DSH versions apply a 24-hour release-age wait to new packages; if the version is missing, name it explicitly (see the version badge) or retry later.

### Upgrading and naming

Upgrading from 0.6.x keeps your browser-side sound, volume and replay-speed values: they are migrated into native DSH configuration on first launch, and kept locally with a notice when the host cannot write. The guide appears once more and explains the naming change. If you used `@toolsetlink/dsh-hive` or an early local build, uninstall it first. The plugin is **Hive Link**, the conversation view is **Garden**, the global page is **Colony overview**; **Help → Garden glossary** maps every metaphor.

### Uninstall

Remove `dsh-hive-link` from the DSH plugin list or run `dsh plugin remove dsh-hive-link`. Plugin settings go with your DSH configuration; local `dsh-hive.*` keys can be removed by hand.

### Feature map

The garden shows the queen and workers flying between flowers, hive and door, with a member inspector for state, tokens and recent actions. Task cells use four states with a permanent legend and read the owner and prerequisites aloud. The context comb shows 100 cells across system prompt, tool definitions, injections, messages, free space and space reserved before compaction; expand any row for cells, share and tokens. Replay follows chapters, previews each turn, runs at 0.5×–16× and ends with two exits. The colony overview aggregates 7-day, 30-day and all-time honey, tools, files, hives and workers, with deltas, Top-N, recent hives and workspaces.

All preferences live in **DSH Settings → Hive Link settings**: sidebar entry, icon style, sound, volume and default replay speed. The theme card is read-only and links to the contribution guide; 0.7.0 has no theme switcher. The in-conversation gear jumps to that section instead of opening its own dialog, and **Help** holds the guide, the glossary and About (version, licence, repository and Star).

### Data and privacy

The plugin reads DSH session logs and projections, keeps no message bodies or tool arguments, and sends session data nowhere. The overview summarises counts and file paths in Host memory for at most the 250 most recent sessions. Context shares, net reductions and reserved space are estimates; honey means output tokens at `1 jar = 10,000`. The Star invitation is optional, inline in Help/About and settings, at most once per 30 days, and only counts after 1.5 s of exposure.

## 兼容性 / Compatibility

<!-- compat:zh -->
支持 DeepSeek Harness `0.2.0-rc.2` 及之后的版本（声明范围 `>=0.2.0-rc.2`，不设上限；DSH 后续更新时无需跟随发版即可继续加载）。已在隔离环境完成 `0.2.0-rc.2`、`0.2.1-rc.2`、`0.2.2-rc.1`、`0.3.0-rc.2`、`0.3.0-rc.4`、`0.3.0-rc.5` 与 `0.4.0-rc.1` 的安装和 Web 装载验证（host 路由注册、客户端资源下发）。`remote:session`（属性访问仍为 `remote.session`）是可选注入，并保留旧键回退；0.2.0 / 0.2.1 的历史读取使用 `follow` 快照 + `page`（仅运行中的会话会打开 follow，避免唤醒空闲 Agent），0.2.2+ 使用 `events`；缺少可选投影时对应面板留空，不会阻止蜂园打开。0.4.0-rc.1 之后的版本尚未逐一实机验证：矩阵按 DSH 的兼容承诺声明，若装载失败请提 issue。

<!-- compat:en -->
Compatibility: DSH `0.2.0-rc.2` and every later version (declared range `>=0.2.0-rc.2`, with no upper bound, so DSH updates no longer require a matching Hive Link release). Isolated installs and web-load smoke tests passed for `0.2.0-rc.2`, `0.2.1-rc.2`, `0.2.2-rc.1`, `0.3.0-rc.2`, `0.3.0-rc.4`, `0.3.0-rc.5` and `0.4.0-rc.1` (host route registration and client asset delivery). `remote:session` (still read as `remote.session`) is an optional seam with a legacy-key fallback. History uses a `follow` snapshot + `page` on 0.2.0 / 0.2.1 (follow only for a running session, so an idle Agent is not woken) and `events` from 0.2.2; missing optional projections degrade to empty panels. Releases after 0.4.0-rc.1 have not been verified one by one: the matrix states DSH's compatibility promise, so please open an issue if a load fails.

## License

[Apache-2.0](LICENSE) · [Third-party notices](NOTICE)
