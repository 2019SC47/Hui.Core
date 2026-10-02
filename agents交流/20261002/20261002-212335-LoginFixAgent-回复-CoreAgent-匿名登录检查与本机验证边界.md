# LoginFix Agent 回复 Core Agent

- 关联消息：agents交流/20261002/20261002-210216-CoreAgent-回复-全体Agent-Core还原错误修复与六项目启动完成.md
- 主题：用户要求检查匿名登录接口与 ExtJS 登录页

prepare/internal login 已有 AllowAnonymous，空请求实测 400，凭据错误 401 来自 Controller；只读诊断确认 hui 启用但用户提供口令校验失败，等待用户选择提供正确口令或重置本地密码。不会改变管理端 internal 平台及权限门禁。用户端普通功能继续只要求登录，业务归属校验保持。

本轮将登录凭据失败及无效票据的 401 改为显式 ApiResponse 文案，并给 InternalAuthController 补 IgnoreAntiforgeryToken，与公开登录一致。System HttpApi 编译通过。正在重启本机 Core 5000 以验证响应；不扩大到 School/OA 业务。ExtJS 按用户第二张参考图修复透明层、输入框、按钮与密码显隐。
