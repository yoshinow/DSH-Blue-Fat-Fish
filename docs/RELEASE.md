# 发布到 npm

项目使用 npm Trusted Publishing（GitHub Actions OIDC）发布，不依赖长期 `NPM_TOKEN`。

## 一次性配置

1. 登录 npmjs.com，打开 `dsh-blue-fat-fish` 包的 **Settings → Trusted Publisher**。
2. 选择 **GitHub Actions**，填写：
   - Organization or user：`yoshinow`
   - Repository：`DSH-Blue-Fat-Fish`
   - Workflow filename：`publish.yml`（只填文件名）
   - Environment name：留空
3. 保存时允许直接发布（`npm publish`）。如果 npm 界面提供 Allowed actions，请开启直接发布权限。
4. 确保仓库的 GitHub Actions 使用 GitHub-hosted runner。工作流通过 `id-token: write` 获取短期 OIDC 凭据，要求 npm CLI ≥ 11.5.1、Node.js ≥ 22.14.0；当前工作流使用 Node.js 24。

配置完成后，`NPM_TOKEN` 不再是发布所需；可以删除旧的 `NPM_TOKEN` secret，并撤销曾经使用的 2FA-bypass token。

## 每次发布

1. 更新 `package.json` 的版本号，并同步更新 `docs/releases/CHANGELOG.md`、`docs/WORKLOG.md` 和 README。
2. 在 DSH 0.3.0-rc.3 或当前支持的版本上运行 `check.mjs`，确认全部通过。
3. 提交并推送 GitHub `main`。
4. 在 GitHub 创建 Release：tag 使用 `v<package.json version>`，例如 `v1.0.5`；或到 Actions 手动运行 `Publish to npm` 工作流。工作流会先检查 tag 与版本号一致，再执行 `npm publish --dry-run` 和 `npm publish`。
5. 发布后检查 `https://registry.npmjs.org/dsh-blue-fat-fish/latest` 的版本，再在 DSH 插件页刷新/更新本机安装。

## 参考

- [npm Trusted Publishing 文档](https://docs.npmjs.com/trusted-publishers/)
- [GitHub Changelog：npm 将停止绕过 2FA 的令牌直接发布](https://github.blog/changelog/2026-12-14-npm-ending-bypass-2fa-direct-publishing-feb-28-2027-whats-next-ga/)
