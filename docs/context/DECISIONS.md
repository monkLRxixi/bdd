# 已确认决定

## 发布前校验两个平台的产物

- **决定**　GitHub Actions 先创建 Release 草稿，待 Windows 和 Linux 安装包均上传且通过产物校验后，再将草稿转为正式发布。
- **理由**　避免单个平台失败时对外提供缺少另一平台安装包的发布。
- **范围与来源**　适用于 GitHub 的标签发布流程。依据是 [Release 工作流](../../.github/workflows/release.yml)中的 `prepare`、`bundle` 和 `publish`。执行方式见 [README 的 CI/CD](../../README.md#cicd)。
