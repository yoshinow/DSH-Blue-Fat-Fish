# 更新记录

## 1.0.5 — 2026-12-17

- npm 发布链路迁移到 Trusted Publishing（OIDC），移除工作流对长期 `NPM_TOKEN` 的依赖。
- 补充 `RELEASE.md` 发布步骤，同步更新记录与工作日志到 npm 包。
- 预设运行逻辑不变；在 DSH `0.3.0-rc.3` 下离线自检全部通过。

## 1.0.4 — 2026-12-16

- 新增每轮后台 token 账单提醒：读取 DSH `tokenUsage` 投影，按轮注入总量、未缓存输入、缓存读取、缓存写入、输出和上一轮末次请求上下文占用。
- 账单只供模型内部自主判断；提示词明确允许在思考过程中自由使用，仅禁止在给用户的最终明文回复中提及、复述或展示账单数字。
- 新增 `fish-skills.config.tokenBill` 开关（默认开启）。
- 在 DSH `0.3.0-rc.3` 上完成兼容性自检，结果与 `0.3.0-rc.1` 一致，全部通过。

## 1.0.3 — 2026-12-16

- 修复 `compaction.js` 未把 YAML 配置传给 `BasicCompactionEngine` 的问题。
- 自动压缩配置更新为：`thresholdRatio: 0.5`、`headroomTokens: 16384`、`retainRatio: 0.12`、`maxTokens: 16384`。
- 压缩时裁剪旧工具结果的阈值调整为 `thresholdChars: 4096`、`headChars: 2048`、`tailChars: 512`。
- 九段式摘要提示收敛篇幅，并强化 `run_code` 的输出纪律。
- 补充审批、子代理 `sandbox_permissions` 使用规则，以及 `skill_search` 无命中时的提示。

## 1.0.2 — 2026-12-15

- 适配 DSH `0.3.0-rc.1`：PTC 改用 `dsh-tool-registry-ptc`，Office 工具改用 `dsh-tool-document`。
- 补齐 `agent-instructions` 与 `tool-fs-search` 的必填配置。
- 更新图标为圆角蓝色外框，补充 README 和四行简介。

## 1.0.1 — 2026-12-14

- 蓝色大肥鱼首个发布版本：轻量 PTC、按需技能加载、子代理协作与九段式摘要。
