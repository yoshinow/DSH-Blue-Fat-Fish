<img src="./icon.png" width="100" height="100" align="right" alt="蓝色大肥鱼">

# 蓝色大肥鱼 · DSH-Blue Fat Fish

蓝色大肥鱼是为 DeepSeek Harness 设计的轻量 PTC 智能体预设。<br>
日常对话按需加载技能，也可以用 `/技能名` 直接指定。<br>
独立工具调用最多 5 路并发，复杂任务可由子代理分工。<br>
长对话压缩时，九段式摘要会记下需求、改动和待办，方便继续工作。

## 安装

**1.0.5** 适用于 DSH `^0.3.0-rc.1`，已通过 Windows 桌面版 `0.3.0-rc.1` 与 `0.3.0-rc.3` 的内置运行时离线自检。使用旧版 DSH 的电脑请先核对版本。

1. 在 DSH 的「插件」页面选择「添加插件」，填写 `dsh-blue-fat-fish@1.0.4`，从 npm registry 安装。
2. 点击插件页的「刷新」即可检查 npm 上的新版本。发现新版本后，DSH 会显示更新按钮。
3. 新建会话，在智能体预设中选择 **蓝色大肥鱼**（`blue-fat-fish`）。已有会话沿用创建时的预设。

开发者也可以 `git clone https://github.com/yoshinow/DSH-Blue-Fat-Fish.git` 后用本地目录安装，但本地链接不会显示在 DSH 的更新检查中。

## 试一试

| 想做的事 | 可以这样说 |
| --- | --- |
| 指定技能 | `/office 检查这份工作簿，列出需要复核的公式。` |
| 并行检查 | `分别检查项目的依赖、测试和文档，汇总发现的问题。` |
| 接续任务 | `根据前面的讨论，列出已经完成的改动和接下来要做的事。` |

技能取决于本机安装情况。并发上限适用于同一段 PTC 程序内允许并行的工具调用，有依赖的操作仍按顺序执行。

## 上下文与压缩

1.0.3 显式启用 DSH 自动压缩：上下文达到可用预算约 50% 时触发，保留最近约 12% 的对话，九段式摘要最多生成 16384 tokens。压缩时，超过 4096 字符的旧工具结果只保留开头 2048 和结尾 512 字符。参数在 `cordis.patch.yml` 的 `compaction-basic` 和 `tool-result-pruner` 中，可按模型调整。

自动压缩依赖 DSH 按模型路由计算的上下文预算。**自定义模型如果 `maxTokens` 接近 `contextWindow`，DSH 无法为输入留出空间，会自动跳过压缩。** 例如 `contextWindow: 131072` 的本地模型，建议把 `maxTokens` 调到 `16384` 或 `32768`，并确认本地推理服务支持该输出上限。`maxTokens` 限制单次回复最多生成多少 token，不会改变 `contextWindow` 的上下文窗口。模型输出上限属于 DSH 的模型配置，不在本插件内。

如果日志出现 `step compaction failed` 或 `summarization truncated at the token cap`，说明摘要未完成、检查点未写入；可先执行 `/compact` 手动压缩，或新建会话继续。压缩后的摘要会尽量控制在 3000 字以内。

## 上一轮 token 账单（后台内部参考）

1.0.4 会在每轮对话开始时，读取 DSH 的 `tokenUsage` 投影，把上一轮累计消耗、未缓存输入、缓存读取、缓存写入、输出以及上一轮末次请求的上下文占用，作为一条内部参考消息交给模型。它不设硬性 token 上限，由模型自己判断是否减少重复读取、无效轮询或大块输出。

这条提醒通过 `agent/pre-step` 注入为内部上下文，不是助手回复。预设提示词明确要求：**模型可以在思考过程中自由使用这些数字，但不要在给用户的最终明文回复中提及、复述或展示账单或数字，也不要说明自己在节省 token。** 如果不需要该功能，把 `cordis.patch.yml` 中 `fish-skills` 的 `tokenBill` 设为 `false` 即可关闭。

## 权限与常见问题

- **写工作区外文件失败**：默认权限是 `workspace-write`，写其他目录（例如其他盘符的输入目录、用户配置目录）会请求提升权限。审批超时、取消或拒绝都会让该次工具调用失败，并不代表工具或技能没有加载。
- **子代理工具被拒绝**：1.0.3 提示子代理不要传 `sandbox_permissions` 或 `justification`，继承父会话权限；需要提升权限的操作交回主代理。若使用 `dsh-deep-ptc-mode` 2.9.1，其子代理拦截会把带 `sandbox_permissions` 的 `run_code` 调用直接拒绝为 `REPORT_TO_PARENT`；升级或停用该插件可消除这层冲突。
- **技能搜索没有结果**：`skill_search` 返回空列表只表示关键词没有命中，可以换更短的关键词或用空查询浏览；`skill` 只能加载当前 Agent 可见且允许模型调用的技能。
- **提示未知工具**：例如 `unknown tool "timeline_tasks"`，通常是提供该工具的插件没有在当前预设或会话中注册，不是本预设内置工具。

## 更新记录

- **1.0.5**：迁移 npm 自动发布到 Trusted Publishing（OIDC），补充发布说明并同步文档；预设运行逻辑不变。
- **1.0.4**：新增上一轮 token 账单内部提醒，仅限制用户可见的最终回复不展示账单，允许模型在思考过程中自主判断；本地千问模型配置示例改用 `maxTokens: 16384`（`contextWindow` 仍为 `131072`）；在 DSH `0.3.0-rc.3` 上通过兼容性自检。
- **1.0.3**：修复压缩引擎未接收配置的问题；更早触发自动压缩，限制摘要长度，压缩时更积极地裁剪大工具结果；补充上下文输出纪律、审批与子代理调用提示；技能搜索无命中时返回提示。
- **1.0.2**：适配 DSH `0.3.0-rc.1`，改用 `dsh-tool-registry-ptc` 和 `dsh-tool-document`，补齐项目指令读取与文件搜索的必填配置，并更新摘要自检。
- **1.0.1**：加入九段式摘要与按需技能加载。

完整版本记录见 [CHANGELOG.md](./CHANGELOG.md)，开发与排障过程见 [WORKLOG.md](./WORKLOG.md)。
发布到 npm 的 Trusted Publishing 配置与步骤见 [RELEASE.md](./RELEASE.md)。

## 开发自检

在 DSH 的 Windows PowerShell 工具中，从仓库根目录执行以下命令。自检使用 DSH 内置运行时，摘要测试不会向模型发出请求。

```powershell
$env:ELECTRON_RUN_AS_NODE = '1'
& $env:DSH_NODE_EXECUTABLE .\check.mjs | Out-Host
```

## 许可

[MIT](./LICENSE)
