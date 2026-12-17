# 蓝色大肥鱼工作日志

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
