# 蜂群 · Hive Link

在 DeepSeek Harness 里，看一群蜜蜂把一次对话酿成蜜。

把多智能体（多 Agent）协作的任务进度、工具调用和上下文变化，变成一座看得见的 3D 蜂园。蜂后代表主会话，工蜂代表子智能体；在会话页、右侧栏或蜂群总览里，点一只蜂看看它刚刚做了什么，用「飞行回放」重新看一遍它们如何分头出发、采集、归巢。

在 **晴昼蜂园**，文件读写会让雏菊开花。等蜂群回来，巢门口还会有一封给你的信。

[![npm 近 30 天下载量](https://img.shields.io/npm/dm/dsh-hive-link?label=npm%20downloads)](https://www.npmjs.com/package/dsh-hive-link)

[npm](https://www.npmjs.com/package/dsh-hive-link) · [安装](#安装) · [飞行回放](#飞行回放) · [离线包](https://github.com/toolsetlink/dsh-hive-link/releases/latest) · [反馈问题](https://github.com/toolsetlink/dsh-hive-link/issues) · [English](#english)

![Hive Link 飞行回放，点亮蜂群的每一步](https://raw.githubusercontent.com/toolsetlink/dsh-hive-link/main/docs/screenshots/flight.webp)

*画面由插件渲染，演示会话使用虚构的数据。*

## 安装

在 DSH **插件 → 添加插件 ▾ → 安装第三方插件** 的「包名或地址」中输入下面的包名，核对来源后安装。

```text
dsh-hive-link
```

打开任意会话，点击 **蜂园**。窗口较窄时，从 **更多会话视图** 里查找。也可以在会话右侧栏打开 **蜂园** 标签页。无需配置或 API 密钥。

**首次发布提示**　部分 DSH 版本对新包有 [24 小时等待期](https://dshmarket.com/zh/guides/release-age-wait/)。刚发布时若找不到版本，可以在同一输入框指定 `dsh-hive-link@0.7.0`，或稍后重试。

**从旧版升级**　先卸载本项目原先的 `@toolsetlink/dsh-hive` 或早期本地开发版，再安装 `dsh-hive-link`，避免重复注册同一会话视图。已保存的 DSH 会话可以继续回放。npm 上的 `dsh-hive` 属于另一款工具。

### Web 版

```sh
dsh plugin --profile web add dsh-hive-link
dsh web
```

### 兼容和离线安装

<!-- compat:zh -->
支持 DeepSeek Harness `0.2.0-rc.2` 及之后的版本（声明范围 `>=0.2.0-rc.2`，不设上限；DSH 后续更新时无需跟随发版即可继续加载）。已在隔离环境完成 `0.2.0-rc.2`、`0.2.1-rc.2`、`0.2.2-rc.1`、`0.3.0-rc.2`、`0.3.0-rc.4` 与 `0.4.0-rc.1` 的安装和 Web 装载验证（host 路由注册、客户端资源下发）。`remote:session`（属性访问仍为 `remote.session`）是可选注入，并保留旧键回退；0.2.0 / 0.2.1 的历史读取使用 `follow` 快照 + `page`（仅运行中的会话会打开 follow，避免唤醒空闲 Agent），0.2.2+ 使用 `events`；缺少可选投影时对应面板留空，不会阻止蜂园打开。3D 画面需要 WebGL 2，无法使用时会显示可点选的成员列表。0.4.0-rc.1 之后的版本尚未逐一实机验证：矩阵按 DSH 的兼容承诺声明，若装载失败请提 issue。

如果 npm 暂时无法连接，下载 [GitHub Releases](https://github.com/toolsetlink/dsh-hive-link/releases/latest) 中的预构建 `.tgz`，在同一个输入框中填写文件的绝对路径。也可解压发行页的 `dsh-hive-link-版本号.zip`，填入解压后的 `dsh-hive-link` 目录绝对路径并保留该目录。GitHub 自动生成的 Source code 压缩包需要自行构建。

## 蜂园里有什么

- **出发与归巢**　会话开始后，蜂后从高处起飞，工蜂在花丛和巢口间穿梭。成功的工具调用和有输出的回复会送回一滴蜜。拖动画面可水平和垂直调整视角，右下角可复位。
- **成员档案**　点选蜜蜂或名册，查看成员的状态、最近动作和工具调用。蜂园最多同时绘制 12 只蜂，优先展示工作中的成员，名册与统计仍包含整个会话家族。
- **任务巢格**　团队任务板有任务时优先使用它，否则显示当前 DSH 任务树的叶子任务。任务全部完成且蜂群收工，才显示「满载归巢」。
- **收获**　每 10,000 个输出 token 酿成一罐蜜。打开「收获」可复制采蜜手记或保存 PNG。蜜量只代表输出量，工具错误会单独统计。
- **安静陪伴**　音效默认关闭。开启系统的减少动态效果后，蜂群保持静止，进度仍会更新。

## 晴昼蜂园

主页面和右侧栏都可以看蜂群飞行、查看任务和动态、打开收获卡、回放章节。蜜蜂歇脚时也会轻轻悬停。拖动空白处可以旋转蜂岛，点右下角的箭头重置。右上角可进入沉浸模式，也可以在 **设置** 调整音效、音量和默认回放速度。

npm 发布更高的正式版本后，蜂园顶部会显示可升级的版本。点击提示可打开 DSH 的插件详情。设置中会显示当前安装版本并同步提示可升级的新版本；检查失败时可以直接重试。

右上角齿轮 → **设置** → **主题** 展示当前主题卡和「＋ 共建新主题」入口。更多主题的渲染接口还在共建讨论中：目标是让新主题只替换渲染层，复用同一份成员、任务与回放数据，不改 host 或 `model` / `store` / `replay`。先看[主题共建指南](https://github.com/toolsetlink/dsh-hive-link/blob/main/docs/themes.md)，也欢迎直接[提个主题想法](https://github.com/toolsetlink/dsh-hive-link/issues/new?template=theme-proposal.yml&title=%5BTheme%5D%20)。

设置底部还展示项目仓库地址 `https://github.com/toolsetlink/dsh-hive-link`。首次进入设置时会出现一个居中的 Star 小弹窗：同一浏览器最多提示两次、间隔 14 天；「以后再说」、关闭按钮、遮罩或 Esc 会重新开始 14 天冷却，点「去 GitHub Star」或「不再提示」后不再自动出现。

![晴昼蜂园里归巢的蜜蜂、花田、来信与蜜罐，使用模拟会话](https://raw.githubusercontent.com/toolsetlink/dsh-hive-link/main/docs/screenshots/garden.png)

[查看右侧栏截图](https://raw.githubusercontent.com/toolsetlink/dsh-hive-link/main/docs/screenshots/sidebar.png)

- **点蜜蜂**　它会朝你歪歪头。档案里有工种、输入、推理、缓存命中率和最近动作。点 **看看蜜脾** 查看它的上下文，点 **蜂群小记** 查看蜂群分工、传话和事件。
- **点雏菊**　每个文件对应一朵花。读写成功时花朵舒展，写过的花会变成珊瑚色。不同成员访问同一路径会合并计数。岛上保留六个花位，点 **花田** 可以查看所有文件、成功次数、失败和进行中的操作。点首次或最近活动的时间可以跳到对应回放。
- **点蜂巢**　小蜜脾用 100 格表示上下文窗口。把指针移到图例上可以看清每个分项。斜纹表示按 DSH 默认自动压缩策略与请求输出上限估算的预留空间。缺少参数时不画斜纹。
- **点信封**　蜂后完成一轮、蜂群都回巢后，巢门前会出现带心形封蜡的信。信里的花朵和蜜罐来自这次会话。下一轮出发时，信封会收起来。
- **点回放**　选择对话章节，或拖动曲线回到某一刻，花朵、蜜脾与成员记录会一起变化。选中时间线后可用左右方向键逐步查看。点 **压缩前** 和 **压缩后** 比较上下文变化，清巢（剪枝）另标为清巢。只有旧记录与替换内容能对应时，才显示扣除摘要成本后的净减少量。

当前会话优先使用 DSH 的 `contextPressure`、`contextBreakdown`、`turnOutline`、`sessionStats` 和 `goal` 投影。安装 dsh-context 后，还可利用 `contextTimeline` 补充技能与注入的估算。蜂园打开时会分批读取当前会话家族的历史事件，之后按游标增量更新。回放使用开始时的历史记录，缺失的数据会标明或留空。上下文分项与压缩净变化均为估算，不能作为计费依据。

## 蜂群总览

左侧一级菜单的 **蜂群总览** 打开跨会话的「蜂群总览」。它把本机所有会话看成一片蜂场：蜂后对应主会话，工蜂对应子代理会话。

![蜂群总览：按近 30 天汇总的蜂巢、工蜂、蜂蜜、工具调用与花田](https://raw.githubusercontent.com/toolsetlink/dsh-hive-link/main/docs/screenshots/overview.webp)

- **指标卡**　所选时间内活跃的蜂巢数、工蜂数、蜂蜜（输出 token）、工具调用数和触碰过的文件数。
- **采蜜趋势**　近 7 天 / 近 30 天按天、全部按月份汇总输出 token；悬停柱子可看当天的工具数与蜂巢数。
- **花期热力**　最近 8 周每天的输出强度、活跃天数与最忙的一天。
- **采集工具 / 花田**　最常用的工具（含报错数）与读写最多的文件。
- **最近蜂巢 / 工作区花圃**　按最近活动排序的会话列表（点击可直接回到该会话），以及按项目目录汇总的产出。

原生配置在 **设置 → 蜂群** 的「蜂群配置」卡片中（同一张卡片也从 **插件 → 已安装插件 → 蜂群** 进入）：

- **在左侧边栏显示蜂群总览**　默认开启。关闭后只隐藏左侧一级入口，会话内的 **蜂园** 标签页和右侧栏仍然可用。
- **图标样式**　可选 **彩蜂**（默认）、**蜜脾**、**单色**，决定左侧入口与设置导航中的图标。

两项修改都会实时生效并保存在 DSH 配置中，无需重启。

总览与「上下文洞察」不同，它不需要额外插件，只读取 DSH 自己的会话日志：首次打开时在 Host 内存中按日汇总这段会话的 token、工具调用和文件、错误计数，分批载入期间页面会轮询进度。汇总只保留计数与文件路径，不复制消息正文或工具参数，不写入第三方，也不会重新调用模型。最多读取最近 250 个会话；尚未读完或部分日志不可读时页面会标明。蜂蜜按输出 token 计算（`1 罐 = 10,000`），不是账单；工具成功率也只是会话事件统计。

## 飞行回放

在主页面或右侧栏点 **回放**，可以按时间回看当前会话及已知子会话中的成员入场、工具调用、回复、任务进度和归巢。拖动时间轴前后查看，选择 0.5× 至 16× 调整速度。播完可选「再看一次」，也可以随时「回到实时」。

- 回放会压缩长等待，并给紧邻的动作留出观看时间。上方时钟显示原事件时间，进度条显示剪辑后的播放时长。
- 回放只读，不会重新调用模型、运行工具或写回会话。当前视图的回放与其它蜂园视图相互独立。返回实时后再开始新一轮回放，即可包含新产生的记录。
- 历史无法完整读取时会标明「部分记录不可用」，对应成员仅回放可读的近期片段。未记录的内容无法还原。
- 回放包含换路（`request/context`）、封盖与清巢事件，时间线会按事件发生的时刻显示它们。
- Hive 使用 DSH 自身的事件和投影，不另存聊天正文或工具结果，也不向第三方发送会话数据。界面可能显示文件名、命令摘要、搜索词、任务名称、消息摘要与对话章节预览。分享截图或手记前请检查可见信息。

![Hive Link 导出的示例收获卡](https://raw.githubusercontent.com/toolsetlink/dsh-hive-link/main/docs/screenshots/harvest.png)

## 开发与打包

需要 Node.js 22.19+（22.x）或 24+，以及 pnpm 10.11.0。打包脚本在 macOS 和 Linux 上使用 npm、tar 和 zip。

```sh
git clone https://github.com/toolsetlink/dsh-hive-link.git
cd dsh-hive-link
pnpm install --frozen-lockfile
pnpm build
pnpm package
```

开发时将构建后的仓库目录作为本地插件添加到 DSH。`pnpm package` 依次执行类型检查、单元测试、构建和打包，输出 `dist/*.tgz`、`dist/*.zip` 和 `dist/SHA256SUMS`。下载发行附件后，可在同一目录下执行 `shasum -a 256 -c SHA256SUMS` 验证两份安装包。

- `src/host` 注册 DSH 会话投影，`src/shared` 保存实时与回放共用的事件处理逻辑。
- `src/client` 包含 Three.js 场景、回放、会话视图和侧栏。由 `amber.ts` 整理历史，`amberScene.ts` 为原有蜂岛添加交互和动效，`components/Atlas*.tsx` 负责交互。`preferences.ts` 与 `components/SettingsOverlay.tsx` 管理回放和产品设置；`themes.ts` 是主题元数据注册表，主题贡献见[主题共建指南](https://github.com/toolsetlink/dsh-hive-link/blob/main/docs/themes.md)。
- [DSH 组合包开发文档](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/publish.zh.md)介绍了安装和 profile 机制。

## English

Hive Link visualizes multi-agent sessions in DeepSeek Harness as a live 3D bee garden. The queen follows the main conversation; each worker represents a subagent. Click a bee to inspect its latest actions and task progress, or select **Replay** to revisit recorded events without running tools again. It is available in the conversation view, the right sidebar and the colony overview.

Under **Plugins**, open the menu next to **Add plugin**, choose the third-party option, and enter `dsh-hive-link`. Open **Hive Link** in a conversation. For the Web profile, run `dsh plugin --profile web add dsh-hive-link`. The plugin needs no API keys and sends no conversation data to third parties.

The **Sunlit Garden** is available in the conversation view and right sidebar. A notice at the top appears when a newer stable build is available on npm. Tap a bee for a little greeting and its work history. Flowers bloom when a bee reads or writes a file. Open the envelope by the door when the bees return. Click the hive for a 100-cell view of the context window, then use **Replay** to visit a chapter or compare the moments before and after compaction. Replay uses a snapshot of recorded events. **Back to live** restores the latest activity.

Settings also shows the installed version and repeats the update notice when a newer stable release is available; a failed check can be retried there.

Open the top-right gear → **Settings** → **Theme** to see the current theme card and the **＋ Build a new theme** entry. The rendering interface for more themes is still being discussed: the goal is for a theme to replace only the visual layer and reuse the same members, tasks and replay data. Start with the [theme guide](https://github.com/toolsetlink/dsh-hive-link/blob/main/docs/themes.md) or [propose a theme](https://github.com/toolsetlink/dsh-hive-link/issues/new?template=theme-proposal.yml&title=%5BTheme%5D%20).

The bottom of Settings also shows the repository address `https://github.com/toolsetlink/dsh-hive-link`. The first time you open Settings, a centered Star dialog invites you to star Hive Link on GitHub — at most twice per browser, 14 days apart. **Maybe later**, close, the backdrop or Esc restarts the 14-day cooldown; **Star on GitHub** or **Don't ask again** stops future prompts.

<!-- compat:en -->
Compatibility: DSH `0.2.0-rc.2` and every later version (declared range `>=0.2.0-rc.2`, with no upper bound, so DSH updates no longer require a matching Hive Link release). Isolated installs and web-load smoke tests passed for `0.2.0-rc.2`, `0.2.1-rc.2`, `0.2.2-rc.1`, `0.3.0-rc.2`, `0.3.0-rc.4` and `0.4.0-rc.1` (host route registration and client asset delivery). `remote:session` (still read as `remote.session`) is an optional seam with a legacy-key fallback. History uses a `follow` snapshot + `page` on 0.2.0 / 0.2.1 (follow only for a running session, so an idle Agent is not woken) and `events` from 0.2.2; missing optional projections degrade to empty panels. Releases after 0.4.0-rc.1 have not been verified one by one: the matrix states DSH's compatibility promise, so please open an issue if a load fails.

### Colony overview

**Hive Link** in the left sidebar opens the cross-session colony overview. It treats every local session as a hive: queens are main sessions and workers are subagent sessions. The page shows active hives and workers, output-token honey, tool calls and files touched; a 7-day / 30-day daily or all-time monthly harvest trend; an eight-week bloom heatmap; top tools and files; recent hives (click one to jump back to that session); and workspace-level output.

Native settings live in **Settings → Hive Link** (the same card is also reachable from **Plugins → Installed → Hive Link**):

- **Show Hive Link in the left sidebar** — on by default. Turning it off hides only the left navigation entry; the in-conversation **Hive Link** tab and right sidebar remain available.
- **Icon style** — choose **Garden bee** (default), **Honeycomb**, or **Mono** for the sidebar entry and Settings navigation glyph.

Both apply immediately and are saved in DSH configuration without a restart. The overview summarises DSH session logs into compact per-day counts in Host memory while the page warms up, keeps only counts and file paths (no message bodies or tool arguments), caps itself at the 250 most recent sessions, and marks unread sessions or unreadable logs. Honey means output tokens at `1 jar = 10,000` and is not a billing figure.

Context composition, reserved space and net reductions are estimates. The plugin uses DSH session projections and paginated event history. The optional dsh-context plugin can provide additional detail about skills and injected context.

## License

[Apache-2.0](LICENSE) · [Third-party notices](NOTICE)
