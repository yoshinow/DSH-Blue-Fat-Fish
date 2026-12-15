<img src="./icon.png" width="100" height="100" align="right" alt="蓝色大肥鱼">

# 蓝色大肥鱼 · DSH-Blue Fat Fish

蓝色大肥鱼是为 DeepSeek Harness 设计的轻量 PTC 智能体预设。<br>
日常对话按需加载技能，也可以用 `/技能名` 直接指定。<br>
独立工具调用最多 5 路并发，复杂任务可由子代理分工。<br>
长对话压缩时，九段式摘要会记下需求、改动和待办，方便继续工作。

## 安装

**1.0.2** 适用于 DSH `^0.3.0-rc.1`，已通过 Windows 桌面版 `0.3.0-rc.1` 的内置运行时离线自检。使用旧版 DSH 的电脑请先核对版本。

1. [下载源码](https://github.com/yoshinow/DSH-Blue-Fat-Fish/archive/refs/heads/main.zip) 并解压，或执行 `git clone https://github.com/yoshinow/DSH-Blue-Fat-Fish.git`。
2. 在 DSH 的「插件」页面选择「添加插件」，选择包含 `package.json` 和 `cordis.patch.yml` 的本地目录。安装后请保留该目录，DSH 会直接读取其中的文件。
3. 新建会话，在智能体预设中选择 **蓝色大肥鱼**（`blue-fat-fish`）。已有会话沿用创建时的预设。

## 试一试

| 想做的事 | 可以这样说 |
| --- | --- |
| 指定技能 | `/office 检查这份工作簿，列出需要复核的公式。` |
| 并行检查 | `分别检查项目的依赖、测试和文档，汇总发现的问题。` |
| 接续任务 | `根据前面的讨论，列出已经完成的改动和接下来要做的事。` |

技能取决于本机安装情况。并发上限适用于同一段 PTC 程序内允许并行的工具调用，有依赖的操作仍按顺序执行。

## 从 1.0.1 升级

1.0.2 改用 `dsh-tool-registry-ptc` 和 `dsh-tool-document`，补齐了项目指令读取与文件搜索的必填配置，并更新了摘要自检。若仍显示「加载失败」，请确认插件管理器指向新版目录，重新加载预设后再新建会话。

## 开发自检

在 DSH 的 Windows PowerShell 工具中，从仓库根目录执行以下命令。自检使用 DSH 内置运行时，摘要测试不会向模型发出请求。

```powershell
$env:ELECTRON_RUN_AS_NODE = '1'
& $env:DSH_NODE_EXECUTABLE .\check.mjs | Out-Host
```

## 许可

[MIT](./LICENSE)
