# 蓝色大肥鱼 · DSH-Blue Fat Fish

<p align="center">
  <img src="./icon.png" width="128" height="128" alt="蓝色大肥鱼插件图标">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-1.0.7-2563EB" alt="版本 1.0.7">
  <img src="https://img.shields.io/npm/v/dsh-blue-fat-fish?label=npm&color=CB3837" alt="npm 版本">
  <img src="https://img.shields.io/badge/Made%20with-DSH-0EA5E9" alt="参与制作：DSH">
  <img src="https://img.shields.io/badge/Made%20with-Codex-7C3AED" alt="参与制作：Codex">
  <img src="https://img.shields.io/badge/Made%20with-Antigravity-14B8A6" alt="参与制作：Antigravity">
  <img src="https://img.shields.io/badge/updated-2026--12--29-64748B" alt="更新日期 2026-12-29">
  <img src="https://img.shields.io/badge/license-MIT-22C55E" alt="MIT 开源协议">
</p>

蓝色大肥鱼是为 DeepSeek Harness 设计的轻量 PTC 智能体预设。<br>
日常对话按需加载技能，也可以用 `/技能名` 直接指定。<br>
下载资源时可按需加载下载技能，依据用户偏好的速度优先或直连优先选择可用线路。<br>
独立工具调用最多 5 路并发，复杂任务可由子代理分工。<br>
长对话压缩时，九段式摘要会记下需求、改动和待办，方便继续工作。

## 安装

**1.0.7** 适用于 DSH `^0.4.0-rc.2`，已在 `0.4.0-rc.2` 桌面版验收。仍使用 DSH 0.3 的用户请保留 1.0.6，不要跳过版本检查。

1. 在 DSH「插件 → 添加插件」中输入 `dsh-blue-fat-fish@1.0.7`，从 npm 安装。已通过 npm 安装的用户可以在插件页刷新并检查更新。
2. 如果此前使用本地链接，先从插件页移除本地版，再添加 npm 版。确认版本显示为 1.0.7，并按 DSH 的提示重新加载。
3. 新建会话，在智能体预设中选择 **蓝色大肥鱼**（`blue-fat-fish`）。已有会话沿用创建时的预设。

开发者也可以 `git clone https://github.com/yoshinow/DSH-Blue-Fat-Fish.git` 后用本地目录安装，但本地链接不会显示在 DSH 的更新检查中。

## 试一试

| 想做的事 | 可以这样说 |
| --- | --- |
| 指定技能 | `/office 检查这份工作簿，列出需要复核的公式。` |
| 下载资源 | `优先直连下载这个 GitHub Release；如果明显过慢，再查找适用镜像或我已配置的代理。` |
| 并行检查 | `分别检查项目的依赖、测试和文档，汇总发现的问题。` |
| 接续任务 | `根据前面的讨论，列出已经完成的改动和接下来要做的事。` |

技能取决于本机安装情况。内置下载技能会随插件包安装到 DSH 的技能发现目录，并只在搜索或点名时读取；它只提供按需决策指导，不拦截网络请求或自行测速，实际线路测试依赖当前可用的下载工具返回。并发上限适用于同一段 PTC 程序内允许并行的工具调用，有依赖的操作仍按顺序执行。

## AI 提醒设置

在「设置 → 蓝色大肥鱼 → AI 提醒」中分别切换，默认均开启。改动保存到本机，与下载线路偏好互不覆盖。只影响后续提醒，不删除已经发送的内容。

| 开关 | 作用 |
| --- | --- |
| 账单提醒 | 测试功能：每轮账单都会发给AI，然而并不知道AI会干什么！开启后先记录基线，从下一轮开始提醒，不补发关闭期间的消耗。 |
| 100 步提醒 | 同一会话累计到第 80 步时提醒 AI 优先验证，第 90 步时提醒交付和整理接续信息。不是硬性上限，也不会强制结束会话。 |

## 下载方式设置

打开 DSH「设置」，在左侧选择 **蓝色大肥鱼**，即可在「下载线路策略」中选择 **直连优先** 或 **速度优先**。选择会立即保存到 `~/.dsh/dsh-blue-fat-fish.json`，并覆盖预设配置中的默认值；后续通过 `skill` 工具或 `/download-resources` 加载下载技能时，注入的策略会随选择更新。对话中明确指定的下载策略仍然优先于这里的默认值。

直连优先会先尝试官方原始地址，预计明显过慢或失败时再考虑适用镜像和已配置代理；速度优先会比较可用线路的实测表现并估算完整下载耗时。这里的设置只影响下载技能的策略指导，不会拦截或重写网络请求，也不会自动测速。

## 上下文与压缩

自动压缩阈值取上下文窗口的 50% 与窗口减去 16384 tokens 中较小者。常规压力压缩启用 `retainTail`，按扣除输出上限后预算的 12% 保留近期原始消息；手动 `/compact` 和溢出恢复不保留原始尾部。九段式摘要上限为 16384 tokens，至少需有 4096 tokens 可用输出空间。超过 4096 字符的旧工具结果只保留开头 2048 和结尾 512 字符。

DSH 0.4.0-rc.2 不再从触发阈值中扣除模型输出上限。由于本预设使用 `retainRatio`，请仍将模型输出上限设为小于上下文窗口的值。

如果日志出现 `step compaction failed` 或 `summarization truncated at the token cap`，说明摘要未完成、检查点未写入；可先执行 `/compact` 手动压缩，或新建会话继续。压缩后的摘要会尽量控制在 3000 字以内。

## 上一轮 token 账单（后台内部参考）

1.0.4 会在每轮对话开始时，读取 DSH 的 `tokenUsage` 投影，把上一轮累计消耗、未缓存输入、缓存读取、缓存写入、输出以及上一轮末次请求的上下文占用，作为一条内部参考消息交给模型。它不设硬性 token 上限，由模型自己判断是否减少重复读取、无效轮询或大块输出。

这条提醒通过 `agent/pre-step` 注入为内部上下文，不是助手回复。提示词要求模型不在最终回复中展示账单数字，但这不是强制过滤。设置页保存的选项优先于 `fish-skills` 的 `tokenBill` 和 `stepReminder` 默认值。

## 权限与常见问题

- **写工作区外文件失败**：默认权限是 `workspace-write`，写其他目录（例如其他盘符的输入目录、用户配置目录）会请求提升权限。审批超时、取消或拒绝都会让该次工具调用失败，并不代表工具或技能没有加载。
- **子代理工具被拒绝**：1.0.3 提示子代理不要传 `sandbox_permissions` 或 `justification`，继承父会话权限；需要提升权限的操作交回主代理。若使用 `dsh-deep-ptc-mode` 2.9.1，其子代理拦截会把带 `sandbox_permissions` 的 `run_code` 调用直接拒绝为 `REPORT_TO_PARENT`；升级或停用该插件可消除这层冲突。
- **技能搜索没有结果**：`skill_search` 返回空列表只表示关键词没有命中，可以换更短的关键词或用空查询浏览；`skill` 只能加载当前 Agent 可见且允许模型调用的技能。
- **提示未知工具**：例如 `unknown tool "timeline_tasks"`，通常是提供该工具的插件没有在当前预设或会话中注册，不是本预设内置工具。

完整版本记录见[更新日志](./docs/releases/CHANGELOG.md)，开发与排障过程见[工作日志](./docs/WORKLOG.md)。npm Trusted Publishing 配置与步骤见[发布说明](./docs/RELEASE.md)。

## 开发自检

在 DSH 的 Windows PowerShell 工具中，从仓库根目录执行以下命令。自检使用 DSH 内置运行时，摘要测试不会向模型发出请求。

```powershell
$env:ELECTRON_RUN_AS_NODE = '1'
& $env:DSH_NODE_EXECUTABLE .\check.mjs | Out-Host
```

## 许可

[MIT](./LICENSE)
