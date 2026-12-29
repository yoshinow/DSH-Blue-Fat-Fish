# 蓝色大肥鱼工作日志

## 2026-12-29：1.0.7 适配与验收

- 基于 `fd2cd27`，先以独立 npm 目录的 `@deepseek-ai/dsh@0.4.0-rc.2` 运行自检，再在升级后的桌面运行时复测。
- 对照 `compaction-basic-retain-keys`、`compaction-pressure-trigger` 和目标引擎源码，修复 `ctx.llm.resolveModelInfo is not a function` 并保留近期原始对话。核对 `tool-registry-selector` 与 `ptc-remove-execution-mode`：已直接挂载 PTC，未使用移除的执行模式键。未涉及的 CUA、SSH、工作区存储、模型目录等不迁移。
- 回归覆盖无安装路径的 Host、设置读写与校验、模拟页面点击、80/90 步、账单重新开启、下载策略、技能可见性、PTC 并发配置、原生压缩请求。自检不请求真实模型。
- 桌面验收：根据深色主题截图修复滑块与底色对比度不足的问题，加大开关并显示「已开启 / 已关闭」。12 组自检通过，用户确认验收成功。

## 2026-12-25：下载策略与按需自检（1.0.6，待验收）

### 桌面实机预设加载失败根因与修复

- 现象：DSH `0.3.0-rc.5` 桌面重启后，Agent 预设页的蓝色大肥鱼显示“加载失败”，子项 `fish-skills (dsh-blue-fat-fish)` 与 `compaction-basic (dsh-blue-fat-fish/compaction)` 均为 `never started`，新会话的预设列表无法选择。
- 根因：1.0.6 在 `index.js` 模块顶层用 `DSH_INSTALL_DIR` 解析 `@deepseek-ai/schemastery`。该变量由 shell 工具注入，桌面 Host 进程没有；回退到 `import.meta.url` 时，链接安装的插件目录没有 `node_modules`，顶层 `require` 抛出 `MODULE_NOT_FOUND`。`compaction.js` 也导入 `index.js`，因此两个入口都在导入阶段失败。此前的 `check.mjs` 通过，是因为运行它的 shell 带了 `DSH_INSTALL_DIR`。
- 修复：`index.js` 仍优先使用 DSH 提供的 schemastery；解析失败时改用内置的 Standard Schema 兼容 `Config`，保留 `tokenBill` / `downloadMode` 的默认值、枚举校验和供设置页使用的 `toJSON()`。`compaction.js` 随 `index.js` 恢复，无需改动。
- 回归：`check.mjs` 在导入 `index.js` 前删除 `DSH_INSTALL_DIR`，覆盖 Host 环境；并用真实 schemastery 重新解析 `Config.toJSON()`。离线自检六组全部通过。
- 实机状态：已在本机 profile 尝试重载 bundle，但运行中的 Host 仍显示旧失败诊断；需重启桌面 DSH 后复验预设可选与下载技能发现。

### DSH 截图验收问题修复（待复测）

- `check.mjs` 的技能读取顺序断言纳入 `download-resources`，并新增中文搜索、斜杠调用和两种配置下工具/斜杠策略注入断言。
- 将技能正文渲染和默认策略附加收敛到同一 `renderSkill` 路径，避免 `/download-resources` 与 `skill` 工具调用行为不一致。
- 下载技能描述添加中英文检索词，并明确提示使用 `skill_search`。
- 当前仓库需设置 `DSH_INSTALL_DIR` 指向 DSH profile 的 `node_modules`。通过桌面 profile 运行时，下载设置、中文搜索、斜杠调用及策略注入相关断言通过；完整 `npm test` 后续在 compaction 检查处因 profile 未安装 `@deepseek-ai/dsh-compaction-basic` 中断。未进行发布、推送或安装。

### 下载策略

- 设置界面：新增 `client.js`，通过 `settings.section` 槽位在 DSH「设置」左侧注册 **蓝色大肥鱼** 页面，提供“直连优先 / 速度优先”选项。Host 在 `/dsh-blue-fat-fish/settings` 提供读取与保存接口，选择保存到 `~/.dsh/dsh-blue-fat-fish.json`；加载插件时优先读取该文件，其次使用预设 `fish-skills.downloadMode` 默认值。`skill` 工具和 `/download-resources` 两条路径都读取同一份生效设置。
- 导航图标：`settings.section.icon` 使用插件自身 `icon.png`，客户端通过 DSH 包资源路由 `/plugins/dsh-blue-fat-fish/assets/icon.png` 加载；`package.json` 增加 `./assets/icon.png` 导出映射。
- 客户端模块发现：DSH 的 `clientModules` 只扫描顶层 Host Loader 条目；`dsh-blue-fat-fish` 原先只作为预设内的子插件出现，因此 `client.js` 不会被扫描。bundle patch 新增顶层扫描行 `blue-fat-fish-client-host`（`name: dsh-blue-fat-fish`, `config.clientHostOnly: true`），其 `apply` 直接返回，不注册工具或路由；预设子插件仍负责技能、策略与设置接口。
- 自检新增：保存偏好覆盖 YAML 默认值、设置接口 GET/POST/非法值/非法方法、客户端注册 `settings.section` 与打包清单包含 `client.js`。
- 新增插件配置 `downloadMode`，枚举 `direct-first` / `speed-first`，默认直连优先，并保留 token 账单开关。依照同一插件其他配置通过 schemastery schema 声明。
- 下载技能仍随插件包内置并按需加载，不增加常驻预设上下文或另发独立技能包；选择逻辑按估算整体完成时间，写明阈值、线路适用性、安全和校验限制。
- 当前运行时目录没有 `@deepseek-ai/dsh-tools`，旧自检依赖的 DSH 模块加载失败；不能据此宣称端到端测试通过。设置 schema 的独立默认值/枚举校验可通过；`npm pack --dry-run --json` 显示 14 个文件并含下载技能。完整 `npm test` 仍待匹配的 DSH 运行时环境验证。
- `skill-filesystem.customSkillDirs` 在预设 patch 中加入插件技能目录并保留 DSH 内置技能目录；该路径解析和真实 `skill_search` 发现尚待目标 DSH 会话验收。

### 核心逻辑复核

- **按需技能**：搜索只列可见模型技能摘要，最多五条分页；正文只在显式 `/技能名` 或精确 `skill` 调用时读取。没有将下载策略添加到 persona 常驻提示词。
- **步数提醒**：目前由 session 的 `step/start` 事件累计并在约第 80、90 步提醒。它按会话步事件计数而不是用户轮次；若 DSH payload `step` 的语义稳定，可考虑以后直接使用原生字段简化逻辑。尚未取得本机完整 agent runtime 源码验证恢复会话语义，因此本次不改动计数算法。
- **摘要/裁剪**：当前自动压缩阈值 50%、headroom 16384、保留比例 12%、摘要上限 16384；工具结果旧内容裁剪为开头 2048、结尾 512（触发阈值 4096）。这些是预算参数，不保证所有模型都能达到目标；本机模型 `maxTokens` 与 context window 的配置关系仍需随模型检查。
- **token 账单**：默认开启，在后续轮第一步注入上轮累计差值和末次上下文占用；可关闭。提示约束只规定用户可见最终回复不要暴露账单，属于模型指令而非强制数据隔离或安全边界。
- **PTC/子代理**：并发 5 是单个工具注册表配置上限，不等于任何工作都应该开 5 路；persona 已要求按依赖调度且子代理默认不再派生。工具输出裁剪不替代 `run_code` 内部限制输出。
- **下载择路边界**：插件设置和技能目前只提供策略指导，不能在不增设 HTTP/下载执行层的前提下独立、自动地测量所有线路。实际测速只能来自当前任务可用工具的真实响应/传输观测；大文件 Range 探测、镜像内容校验和用户配置代理需要在目标运行时/任务中验证。
- **建议后续优化**：补测下载任务中不同 provider/响应码/大文件 Range 支持/校验失败场景；运行目标 DSH 版本自检后再决定是否调整 session step 计数。

## 2026-12-17：切换 npm 安装并迁移到 Trusted Publishing

### 本机切换为 npm 版本

- npm registry 最新版本为 `dsh-blue-fat-fish@1.0.4`（另外存在早期 `0.0.0-stage`）。本地仓库先同步到用户推送的 `74ae995`（加入 npm 发布配置与检查更新说明）。
- 从 profile 移除旧的本地 `link:` 依赖后，清理残留 junction，再由插件管理器安装 `dsh-blue-fat-fish@1.0.4`。
- 验证：profile 依赖为 `dsh-blue-fat-fish: 1.0.4`；`node_modules/dsh-blue-fat-fish` 为普通目录；锁文件 integrity `sha512-WEkHmyM5xmk+...` 与 npm registry 一致；插件来源为 `dsh-blue-fat-fish@1.0.4`，bundle 启用、`preset-blue-fat-fish` 为 `active`。
- 安装文件与仓库 `74ae995` 对比，除 Windows CRLF/LF 换行外内容一致；在 DSH `0.3.0-rc.3` 下 `check.mjs` 五组全部通过。

### 发布链路迁移

- 发现 `Publish to npm` 工作流运行 `50007212109` 在 `npm publish` 阶段失败：`EOTP`，说明仓库里的 `NPM_TOKEN` 是需要交互式一次性密码的令牌，不能用于无人值守 CI；本机 `npm whoami` 也返回 `ENEEDAUTH`。
- 根据 GitHub Changelog `2026-07-08` 与 `2026-12-14`：绕过 2FA 的 Granular Token 已不能用于敏感账户/包管理操作，直接发布能力计划于 `2027-02-28` 停止并自动过期。因此不再采用“新造一个 bypass-2FA token”的临时方案。
- 将 `.github/workflows/publish.yml` 改为 npm Trusted Publishing：增加 `permissions.id-token: write`，移除 `NODE_AUTH_TOKEN`，使用 Node.js 24，检查 npm CLI ≥ 11.5.1，继续先 dry-run 再 `npm publish --access public`。
- 新增 `RELEASE.md`，记录 npmjs.com Trusted Publisher 字段、发布步骤和验证方法。
- 1.0.5 用于把上述发布链路与文档同步到 npm，并验证 Trusted Publishing 自动发布。

### 1.0.5 发布验证结果

- 用户已在 npmjs.com 完成 Trusted Publisher 配置（GitHub `yoshinow/DSH-Blue-Fat-Fish`、工作流 `publish.yml`）。
- 提交 `a702f7b` 将版本升至 `1.0.5` 并同步发布文档；创建 GitHub Release `v1.0.5` 后，`Publish to npm` 工作流运行 `50031566581` 成功。
- npm 发布日志显示由 GitHub Actions 生成并发布 provenance，最终版本为 `dsh-blue-fat-fish@1.0.5`，提交 `a702f7b`，完整性 `sha512-oUzwCouEOEgAMMql0RKBOR/tCxOKNezk+BtBJv0J/d1hFub0AL+YmLbBUk7ML/+5RaIXQKI48s8SevjfwyKRMg==`。
- 本机 DSH profile 已从 `1.0.4` 更新为 `dsh-blue-fat-fish@1.0.5`（普通 npm 包目录，非 link）；插件管理器显示 `source: dsh-blue-fat-fish@1.0.5`、`enabled/installed: true`，`preset-blue-fat-fish` 为 `active`。
- 安装包文件与仓库在 CRLF/LF 归一化后全部一致；在 DSH `0.3.0-rc.3` 下 `check.mjs` 五组全部通过。

## 2026-12-16：上下文优化、后台 token 账单与 DSH 0.3.0-rc.3 自检

### 诊断

- 只读分析本机 DSH 会话日志，定位上下文增长和工具调用失败的原因。
- 旧版压缩默认阈值为上下文窗口的 80%，还须扣除输出预留和 headroom；1M 窗口路由实际约在 727K token 才触发压缩。一条大肥鱼会话跑到 22 轮、194 步、约 565K token 时仍未触发压缩。
- PTC 的工具输出是主要增长来源：该会话 172 次工具结果合计约 111 万字符，单次 `run_code` 输出最高约 5 万字符。
- 本地千问 `qw/qwen4-35b-a3b-ud-iq4_xs` 的 DSH 模型配置为 `contextWindow: 131072`、`maxTokens: 131064`，仅留下 8 token 输入预算，自动压缩无法计算预算；手动 `/compact` 也多次出现 `summarization truncated at the token cap`。
- 3 个子代理会话的 `run_code` 调用带 `sandbox_permissions`，被 `dsh-deep-ptc-mode` 2.9.1 的子代理交互 hook 拒绝为 `REPORT_TO_PARENT`；这是外部插件冲突，不是大肥鱼工具未注册。
- 审批超时/取消、工作区外写入的 `EPERM` 属于 DSH 权限与沙箱策略；`skill_search` 返回空列表是关键词未命中，不是技能加载失败。

### 1.0.3 改动

- 修复 `compaction.js` 调用 `ctx.plugin(FishCompaction, config)` 时丢弃配置的问题。
- 压缩配置：`auto: true`、`thresholdRatio: 0.5`、`headroomTokens: 16384`、`retainRatio: 0.12`、`maxTokens: 16384`。
- 旧工具结果裁剪：`thresholdChars: 4096`、`headChars: 2048`、`tailChars: 512`。
- 九段式摘要提示精简为每节 1–4 条、尽量 3000 字以内；补充上下文输出纪律、审批与子代理调用规则。
- `skill_search` 无命中时返回可重试提示。

### 1.0.4 改动

- 新增 `token-bill.js`，在每轮第一步通过 `agent/pre-step` 读取 `tokenUsage` 投影，按轮差值注入上一轮 token 账单。
- 账单包含总消耗、未缓存输入、缓存读取、缓存写入、输出，以及上一轮末次请求的上下文占用。
- 账单作为后台内部上下文，不设硬性 token 上限，让模型自行判断是否调整策略；思考过程可自由使用数字，最终用户可见回复禁止提及、复述或展示账单数字。
- 新增 `tokenBill` 开关，默认开启。
- 本机 DSH 模型配置中的本地千问 `maxTokens` 调整为 `16384`，`contextWindow: 131072` 保持不变（属于 DSH profile 配置，不在本仓库代码内）。

### DSH 0.3.0-rc.3 兼容性自检

- 环境：Windows 桌面版 DSH，`Runtime.getVersion()` 返回 `0.3.0-rc.3`；可执行文件 `FileVersion` 为 `0.3.0-rc.3`，卸载注册表 `DisplayVersion` 为 `0.3.0-rc.3`。
- 插件管理器：`dsh-blue-fat-fish` 版本 `1.0.4`、`enabled: true`、`installed: true`，来源为本仓库 `link:` 目录；`include:preset-blue-fat-fish` 的 `fiberPhase` 为 `active`。
- `check.mjs` 五组离线自检全部通过：
  1. 不预加载完整技能目录；限量搜索、可见性、斜杠技能调用、80/90 步提醒。
  2. 上一轮 token 账单每轮只注入一次，包含隐私边界与关闭开关。
  3. 九段式摘要提示保留前缀并正常调用 DSH 原生压缩引擎。
  4. PTC 注册表配置为最多 5 路并发，保留 spawn/fork 子代理。
  5. 预设与 DSH 运行包均可解析，元数据与版本号有效。
- 结论：`engines.dsh: ^0.3.0-rc.1` 接受 `0.3.0-rc.3`，没有发现需要修改的代码。
- 未验证项：离线自检不请求真实模型，因此实际压缩耗时/回落幅度、账单注入后的真实模型行为需在新会话中继续观察。

### 发布

- 本地提交：`c15ad2a`（1.0.3）、`a438399`（1.0.4），以及补充本日志与更新记录的文档提交。
- 本日志与更新记录随本次提交一并推送到 GitHub 仓库 `yoshinow/DSH-Blue-Fat-Fish` 的 `main` 分支。
