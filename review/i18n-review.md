# Hive Link 0.7.0 中英文案与文档终审

- 审查对象：`dsh-hive-link` @ `chore/0.7.0-b6`（`9ae9cdc feat(0.7.0): 总览分析与其余产品项（F3/F4）`），链式 PR #1–#7 全部合入后的终态
- 审查范围：`locale/ui.{zh,en}.json`、`locale/{zh,en}.json`、`src/**` 内的界面文案与动态键、`README.md`、`docs/themes.md`、`.github/release-notes/v0.7.0.md`、`scripts/check-i18n.mjs`
- 审查方式：全仓 grep + 静态比对 + 实际执行 `pnpm i18n:check` / `check:compat` / `test` / `build` / `package`（`package` 在 `/tmp` 副本中执行，避免污染工作树）
- 基线结果：`pnpm i18n:check` → `i18n dictionaries OK: 612 keys, zh and en aligned`；`pnpm test` → 29 文件 / 187 用例全绿；`pnpm build` → host 24.0 KB、client 883.1 KB raw / 233.3 KB gzip；`pnpm package`（补齐锁文件后）通过
- 结论：**版本文案层未达终审水位，不可直接发布**。共 9 项阻塞、10 项建议。核心问题不是字典本身（键与占位符完全对齐、英文词典零 CJK），而是：① 发行说明与命名表/实现不一致；② 主题文档仍停留在「会话内设置浮层 + 文案写在 i18n.ts」的 0.6.x 形态；③ 英文内嵌计数未做单复数；④ 界面把标签页名字指错；⑤ 锁文件漂移让 README 与 CI 的安装命令必然失败。

---

## 1. 阻塞（9）

### B-1 锁文件与 `package.json` 漂移，README 的安装命令和 CI 首步必失败

| 项 | 内容 |
| --- | --- |
| 位置 | `pnpm-lock.yaml:8-44`（importers 只列 3 个 dsh 包）、`package.json:42-47`（4 个新增 peer）、`README.md:35`、`README.md:93`、`README.md:123`、`.github/workflows/check.yml:24`、`.github/workflows/release.yml:21` |
| 现象 | `pnpm install --frozen-lockfile` 报 `ERR_PNPM_OUTDATED_LOCKFILE`：锁文件 specifiers 缺 `@deepseek-ai/dsh-api-remotes`、`dsh-client-connection`、`dsh-client-locale`、`dsh-client-ui-settings` |
| 依据 | 本地实测两条命令；`pnpm-lock.yaml` 中 4 个包名出现次数为 0；README 三处、两个 workflow 均使用 `--frozen-lockfile` |
| 影响 | 文档里的「本地开发 / 源码构建」路径不可执行；CI 的 lint、coverage、package、tag 校验根本不会跑到 |
| 修复 | 重新生成并提交 `pnpm-lock.yaml`（`pnpm install --no-frozen-lockfile`），再跑一次完整 `check.yml`。该问题与 `review/test-report.md` 的 D-1 为同一项，此处仅从「文档命令可用性」角度重复登记 |

### B-2 发行说明把唯一设置面写成「蜂园设置 / Garden settings」，与命名表和界面冲突

| 项 | 内容 |
| --- | --- |
| 位置 | `.github/release-notes/v0.7.0.md:7` |
| 现象 | 「产品设置改名 **蜂园设置 / Garden settings**」 |
| 依据 | 命名表定稿为「蜂群设置 / Hive Link settings」（`design/prototype-spec.md:34`、`product-scope.md:67`）；实现为 `locale/ui.zh.json:430-431`（`config.title`/`config.section` = 蜂群设置）、`locale/ui.en.json:430-431`（Hive Link settings）、`locale/ui.zh.json:553`（齿轮提示「设置已移到 DSH 设置 → 蜂群设置」）、`README.md:57`、`README.md:137` |
| 影响 | 发行说明是用户升级后的第一份说明书，按它找不到「蜂园设置」；同时违反命名表「同一概念只有一个主词」 |
| 修复 | 发行说明改为「蜂群设置 / Hive Link settings」；如确需更名，应先改命名表、README 与全部词条，不能只改发行说明 |

### B-3 界面把标签页名字写错（中文「蜂群」/英文 Hive Link，实际是「蜂园 / Garden」）

| 项 | 内容 |
| --- | --- |
| 位置 | `locale/ui.zh.json:612`、`locale/ui.en.json:612`（`sidebar.openInSession.hint`）、`README.md:114` |
| 现象 | 中文提示「请在会话的「蜂群」标签页查看」；英文「open the Hive Link tab in the session」；英文 README 第 2 步「open the **Hive Link** tab in the right sidebar」 |
| 依据 | 会话视图与右侧栏标签页共用 `tab.title`：`locale/ui.zh.json:34` = 蜂园，`locale/ui.en.json:34` = Garden（注册处 `src/client/index.tsx:329-333`）；同一份词条的 `config.sidebarPanel.hint`（`locale/ui.zh.json:435`）写的是「会话里的『蜂园』标签页」，自相矛盾 |
| 影响 | 用户在界面里找不到「蜂群 / Hive Link」标签页，属于导航级误导 |
| 修复 | 改为「会话里的『蜂园』标签页」/「open the Garden tab in the session」；README 英文同步为 Garden（中文 README 第 19、70 行已经写对，可作参照） |

### B-4 英文内嵌计数没有单复数，出现 `1 tool calls` / `1 members` / `1 workers` / `1 cells`

| 项 | 内容 |
| --- | --- |
| 位置 | `locale/ui.en.json:21`（`replay.summary`）、`:48`（`ticker.expedition`）、`:383-384`（`overview.trend.tooltip`）、`:390-391`（`overview.heat.cell`）、`:594`（`hud.expandTasks`）、`:595`（`hud.tasksExpanded`） |
| 调用点 | `src/client/components/hive/TickerFeed.tsx:27`、`src/client/store.ts:314`、`src/client/components/overview/TrendChart.tsx:65`、`src/client/components/overview/Heatmap.tsx:13,90`、`src/client/components/hive/TaskBoard.tsx:133,136` |
| 现象（实测拼接结果） | `1 members · 3 tool calls · 20 honey returned`；`The swarm is out · 1 workers online`；`… · 1 tool calls`；`Show 1 more cells`；`All 1 cells shown` |
| 依据 | `overview.heat.cell.one` 与 `.other` 文本完全相同（`Heatmap.tsx` 以 `cell.toolCalls` 作为单复数选择器，但词条没有变形）；`hud.expandTasks`/`hud.tasksExpanded` 只有单条词条；`replay.summary`/`ticker.expedition` 直接用 `t()` 而非 `plural()` |
| 影响 | 英文界面在「只有蜂后」「当天仅 1 次工具调用」「任务数 1」等常见态下出现语法错误，正好落在发布说明声称「已支持单复数」的范围里 |
| 修复 | ① `heat.cell.one` 改为 `{tools} tool call`；② `replay.summary`、`ticker.expedition` 改用 `plural()`（新增 `replay.summary.one/other`、`ticker.expedition.one/other`）；③ `hud.expandTasks`/`hud.tasksExpanded` 增加 `.one` 变体（或改写为不带名词复数的句式）；④ `trend.tooltip` 的 `tools` 也要变形（当前只按 `hives` 变形，缺 `1 tool call` 分支） |

### B-5 主题文档仍写「右上角齿轮 → 设置 → 主题」，0.7.0 已删除会话内设置浮层

| 项 | 内容 |
| --- | --- |
| 位置 | `docs/themes.md:3`（中文）、`docs/themes.md:68`（英文）、`docs/themes.md:20`（「设置弹层结构……设置弹层本身由项目维护」） |
| 现象 | 文档让贡献者从齿轮进入「设置 → 主题」；实际齿轮只跳转 DSH 设置分区，`SettingsOverlay.tsx` 已整体删除 |
| 依据 | `src/client/components/SettingsButton.tsx:16-48`（仅 `pluginNavigation.openBundle` 跳转或给出「设置已移到 DSH 设置 → 蜂群设置」提示）；0.7.0 删除 `src/client/components/SettingsOverlay.tsx`（`git status` 为 D）；主题卡在 `src/client/components/ConfigCard.tsx:182-205` |
| 影响 | 贡献者按文档找不到主题卡；文档还把已下线的浮层描述成「由项目维护」，误导接口边界 |
| 修复 | 改为「DSH 设置 → 蜂群设置 → 主题」（英文 DSH Settings → Hive Link settings → Theme）；第 20 行「设置弹层结构」改为「设置卡（`ConfigCard.tsx`）结构」 |

### B-6 主题文档仍把文案位置写成 `src/client/i18n.ts`

| 项 | 内容 |
| --- | --- |
| 位置 | `docs/themes.md:33`（`nameKey` 说明）、`docs/themes.md:53`（第 4 步）、`docs/themes.md:74`（英文段） |
| 现象 | 三处要求贡献者去 `src/client/i18n.ts` 补中英文案 |
| 依据 | 0.7.0 已把字典外置：`src/client/i18n.ts:2-3` 只 `import` 并在 `:9-13` 聚合，实际文案在 `locale/ui.zh.json` / `locale/ui.en.json`（发行说明 `v0.7.0.md:33` 的 T10 已写明）；`i18n.ts` 仅 28 行，不含任何词条 |
| 影响 | 贡献者改错文件，PR 会被 `pnpm i18n:check` 或人工评审打回 |
| 修复 | 三处统一改为「`locale/ui.zh.json` 与 `locale/ui.en.json` 各补一条，键名一致」，并保留 `src/client/i18n.ts` 只作为聚合入口的说明 |

### B-7 发行说明的构建门禁数字与脚本不一致

| 项 | 内容 |
| --- | --- |
| 位置 | `.github/release-notes/v0.7.0.md:42` |
| 现象 | 「host 21 KB ≤ 80 KB；client 双指标门禁 830 KB raw / 230 KB gzip」 |
| 依据 | `scripts/build.mjs:19-20`：`CLIENT_BUNDLE_MAX_BYTES = 900 * 1024`、`CLIENT_GZIP_MAX_BYTES = 240 * 1024`；本地实测输出 `lib/index.js 24.0 KB (budget 80 KB)`、`lib/client.js 883.1 KB raw / 233.3 KB gzip (budget 900 KB / 240 KB)` |
| 影响 | 验证记录不可复核：830/230 是 0.6.3 的基线，不是 0.7.0 的门禁；host 也不是 21 KB |
| 修复 | 改为实测值：host 24.0 KB ≤ 80 KB；client 883.1 KB / 233.3 KB，门禁 900 KB / 240 KB。同时把 `scripts/build.mjs:18` 注释里的 882.6 / 233.2 一并更新 |

### B-8 英文界面仍有 CJK：Host 配置 schema 的 6 条描述全是中文

| 项 | 内容 |
| --- | --- |
| 位置 | `src/host/config.ts:18`、`:26`、`:30`、`:34`、`:38`、`:42` |
| 现象 | `sidebarPanel` / `sidebarIcon` / `sound` / `volume` / `replaySpeed` / `theme` 的 `description()` 均为中文；0.7.0 新增了后 4 条 |
| 依据 | 全仓源码 grep 后，除该文件外 `src/**` 已无中文字符串（其余命中均为注释）；`locale/ui.en.json` 与渲染测试（`tests/i18n-completeness.test.ts:144-198`）均零 CJK，说明这条路径没被现有测试覆盖 |
| 影响 | 自定义设置卡 `ConfigCard` 只在宿主提供 `configForms` 时注册（`src/client/index.tsx:256-320`）。兼容矩阵仍声明支持 `0.2.0-rc.2` 起（`package.json` 的 `dsh.compatibility`），在更老宿主上由 DSH 原生表单按 schema 的 `description` 渲染 → 英文界面会出现中文。属「英文界面零 CJK」的缺口，且 0.7.0 扩大了面积 |
| 修复 | 确认 DSH 原生表单是否渲染 `description`：会渲染则改为英文（或在 DSH 支持多语言描述前只保留语言中立短句）；确认不渲染可关闭本项并降为建议 |

### B-9 英文把「任务巢格」写成 Task comb，与命名表的 Task cells 冲突

| 项 | 内容 |
| --- | --- |
| 位置 | `locale/ui.en.json:25`（`theme.tasks` = `Task comb`） |
| 依据 | 命名表定稿「任务巢格 / **Task cells**」（`product-scope.md:76`）；同文件 `:100` 的 `hud.hive` 已经是 `Task cells`，`:459-463` 的 `hud.cell.*` 也用 cells；中文侧 `locale/ui.zh.json:25` 是「任务巢格」，一致 |
| 影响 | 同一对象在蜂园面板（Task comb）与任务板（Task cells）两个名字并存；`comb` 在词典里已经表示「蜜脾 / Context comb」（`locale/ui.en.json:538-539`），复用后含义打架 |
| 修复 | `theme.tasks` 改为 `Task cells`（中文保持不变） |

---

## 2. 建议（10）

| 编号 | 位置 | 问题 | 建议 |
| --- | --- | --- | --- |
| S-1 | `locale/ui.en.json:140-143`、`:180`、`:182`、`:84`、`:92-93`、`:102`、`:118`、`:135`、`:153`、`:172-173`、`:14-15`、`:486-487`、`:300` | 20 个词条在 `src/` 与 `tests/` 中零引用（`hud.sidebar.open/moreTasks/workers.one/other`、`app.name`、`app.backToTab`、`hud.label.elapsed`、`hud.unit.agents`、`hud.unit.jars`、`hud.inspector.role`、`hud.refresh`、`hud.tooltip.lead`、`report.saved`、`report.sectionMission`、`broadcast.none`、`replay.cut`、`replay.end`、`config.migrate.failed`、`config.migrate.none`、`atlas.waggle.empty`）。其中 `app.name` 是命名表要求的产品名词条，却没有任何组件渲染 | 随本版清理死词条；顺带确认产品名是否需要在 About/标题外再出现一次。`src/client/i18n.ts:26` 的 `EYEBROW.settings` 同样无引用（与 test-report D-18 同一项），一并处理 |
| S-2 | `src/client/utils.ts:10` 及 20+ 调用点 | `formatInt(value, locale = 'en-US')` 默认写死 `en-US`，所有调用点都没传 locale；发行说明「千分位改用 `Intl.NumberFormat`」属实，但「随语言分组」并未生效 | 明确取舍：若中英分组一致可保留，但应在注释/发行说明里写「固定 en-US 分组」；否则把 locale 从 `t`/宿主透传下来 |
| S-3 | 见各条 | 中英文案口径不一致（不是漏译，是同一概念两种说法）：① `hud.label.agents` 英文 `Active bees` / 中文「采集中」（`ui.en.json:74` / `ui.zh.json:74`，中文是状态不是名词）；② `hud.status.idle`「巢边休息」与 `hud.inspector.state.idle`「歇脚中」（`ui.zh.json:66,106`，英文两者都是 Resting）；③ `report.footer` 英文 `Hive Link` / 中文 `Hive Link · 蜂群`（`ui.*.json:169`），发行说明 `v0.7.0.md:17` 却称「报告页脚统一」；④ `hud.event.ok/fail` 英文 `ok`/`failed`、中文 `✓`/`✗`（`:454-455`），同一位置两套表达；⑤ `amber.post` 英文 `Bee mail` 与词典 `glossary.post` `Letter`（`:235` / `:546`）指向同一对象；⑥ `amber.retry` 英文 `Retry`、中文「重新读取」，而 `settings.version.retry` 中文是「重试」（`:272` / `:191`）；⑦ `config.sidebarPanel` 英文 `Show Hive Link in the left sidebar`，但左侧入口名是 `Colony overview`（`:433`，中文「在左侧边栏显示蜂群总览」是对的）；⑧ `guide.step3.body` 英文漏掉「点蜂巢看蜜脾」（`:506`）；⑨ `amber.signature` 英文 `Until our next flight, Queen Bee` / 中文「等你再出发的蜂后」（`:244`） | 逐条对齐到命名表与英文主词；第 ⑦ 条建议英文改为 `Show Colony overview in the left sidebar` |
| S-4 | `.github/release-notes/v0.7.0.md:17` | 「英文计数支持单复数（`1 worker` / `2 workers` 等 12 组）」与实际不符：字典里 `.one/.other` 共 16 对（`locale/ui.en.json:142-143`、`:247-250`、`:353-360`、`:367-368`、`:383-384`、`:390-391`、`:394-395`、`:399-402`、`:417-420`、`:424-427`），其中 15 对在用 | 改为「15 组」或直接不写数量；修完 B-4 后重新计数 |
| S-5 | `.github/release-notes/v0.7.0.md:12` | 引用界面文案「＋N 个巢格未展开」，实际词条是「展开其余 {count} 个巢格」/「已显示全部 {count} 个巢格」（`locale/ui.zh.json:594-595`） | 引用真实文案，或改成描述性表述「超出 24 格后分批展开」 |
| S-6 | `README.md:72` | FAQ 让用户看「长时间停在『正在读取』」，但总览加载文案是「正在清点蜂巢…」/「正在整理蜂巢 {done} / {total}」（`locale/ui.zh.json:351-352`） | 改为引用真实文案，避免用户对照不到 |
| S-7 | `README.md:115` | 英文快速上手写「use **Watch again** or **Back to live**」，界面按钮是 `Play again`（`locale/ui.en.json:10`）与 `Back to live`（`:7`） | 改为 `Play again`；中文 README 第 20 行的「再看一次 / 回到实时」是正确的 |
| S-8 | `scripts/check-i18n.mjs:30-49` | 门禁只校验「键集 / 占位符 / 空值」：英文词典里混入中文不会失败（当前恰好为零 CJK，但无护栏）；`locale/en.json`、`locale/zh.json` 的 `meta.title/description` 完全不在校验范围 | 增加两条断言：`ui.en.json` 不含 `\u4e00-\u9fff`；`locale/en.json` 与 `locale/zh.json` 的键集一致。另：`locale/en.json:4` 的描述比中文少「回放/来信」信息，可顺手对齐 |
| S-9 | `locale/ui.zh.json:536-537`、`ui.en.json:536-537` 对照 `:365`、`:409-414` | 词典把「蜂巢 / Hive」定义为「上下文 / Context」，总览又把「蜂巢 / Hive」用作「会话」（`Hives (sessions)`、`最近蜂巢`、`未命名蜂巢`）。命名表确实两义并存，但词典是用户在界面里查词的地方，没有注明总览义 | 在 `glossary.hive.meaning` 补一句「总览里的『蜂巢』指会话」，或让总览统一带「（会话）」后缀 |
| S-10 | `locale/ui.zh.json:507`、`locale/ui.en.json:507` | 升级引导写「总览叫蜂群，会话叫蜂园」/「the overview is Colony」，与正式名「蜂群总览 / Colony overview」差一个词 | 统一为「总览叫蜂群总览」/「the overview is Colony overview」 |

---

## 3. 已核对通过（无需改动）

- **键与占位符对齐**：`pnpm i18n:check` 通过，612 键，zh/en 完全一致，无空值、无重复键。
- **英文词典零 CJK**：`locale/ui.en.json` 与 `locale/en.json` 均无任何中文字符（英文破折号 `—` 属正常排版）。
- **渲染层零 CJK**：`tests/i18n-completeness.test.ts:144-198` 覆盖总览、设置卡、帮助菜单/词典/关于、收获卡、蜂园主界面，英文渲染均断言无 CJK 且全部通过；人工抽查 `WorkerInspector`、`TaskBoard`、`TickerFeed`、`HudCards`、`AtlasBoard`、`reportImage.ts` 也全部走 `t()`，无硬编码文案。
- **术语主词**：压缩（封盖）、清巢（剪枝）、花田、蜜脾、写入、任务巢格、收获卡、回放（全仓无「重放」）均在位；`EYEBROW` 三处品牌常量与发行说明一致（`src/client/i18n.ts:24-28`）。
- **命名表落地**：会话视图 `tab.title` = 蜂园 / Garden（`ui.*.json:34`），全局页 = 蜂群总览 / Colony overview（`:341-342`），设置面 = 蜂群设置 / Hive Link settings（`:430-431`），收获卡 = 收获卡 / Harvest card（`:94`），动态流 / 事件速率（`:26`、`:83`）均正确。
- **README 关键数字与代码一致**：250 个会话上限（`src/host/overview.ts:42`）、Star 30 天 + 1.5 秒（`src/client/starPrompt.ts:6,8`）、0.5×–16×（`src/client/preferences.ts:6`）、1 罐 = 10,000（`src/client/model/types.ts:103`）、100 格蜜脾（`locale/ui.zh.json:602`）、8 秒连击窗口（`locale/ui.zh.json:71`）、`hive` 投影 `v: 2`（`src/shared/hive.ts:3`）。
- **兼容矩阵与脚本**：`pnpm check:compat` 通过，README 中英段落与 `package.json` 的 6 个版本（含 `0.3.0-rc.4`）一致；T6 peer 断言、T7 分目录覆盖率门槛、T8 Node 22/24 + biome + tag 守卫、T9 `apiUrl()` 单入口、T10 字典外置、T12 `exports.types` / sourcemap 均与发行说明相符。
- **文档渲染文件清单**：`docs/themes.md:24` 与 `:70` 列出的 `AtlasView / AtlasBoard / AtlasTimeline / garden.ts / flight.ts / amber.ts / styles.css`、`HiveView.tsx`、`GardenView.tsx` 均存在。

---

## 4. 复现命令

```sh
git -C /workspace/dsh-hive-link-h5za3lve switch chore/0.7.0-b6
pnpm i18n:check                 # 通过：612 keys
pnpm install --frozen-lockfile  # 失败：ERR_PNPM_OUTDATED_LOCKFILE（B-1）

# 文案/单复数实测：输出 `2026-12-20 Mon · 10 tokens · 1 tool calls`
node -e "const en=require('./locale/ui.en.json');const t=(k,p={})=>(en[k]??k).replace(/\{(\w+)\}/g,(m,n)=>n in p?String(p[n]):m);const pl=(k,n,p={})=>t(k+'.'+(n===1?'one':'other'),{n,count:n,...p});console.log(pl('overview.heat.cell',1,{date:'2026-12-20',weekday:'Mon',honey:'10',tools:1}))"

# 在临时副本里跑完整流水线（不污染工作树）
cp -a . /tmp/hive-test && cd /tmp/hive-test
pnpm install --no-frozen-lockfile && pnpm package   # 全绿，输出 883.1 KB / 233.3 KB
```

---

## 5. 与 `review/test-report.md` 的关系

- 同一项：锁文件漂移（本文 B-1 = test-report D-1），test-report 已从 T6/T8/CI 角度详述，本文只从 README 命令可用性角度登记，修复一次即可。
- 互补项：test-report 关注验收项与埋点，本文关注中英文案、命名表、README/主题文档/发行说明的可核对性；两者对 `pnpm i18n:check`、`187 用例全绿`、`883.1 KB` 的实测值一致。
- 本次未重复登记 test-report 已列的产品口径项（总览 I、埋点 E/F/G/J/K、侧栏精简 J），避免同一问题两处计分。
