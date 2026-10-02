# 2026-10-02 登录匿名访问检查与 ExtJS 登录页

已核实 prepare/internal login/public login 均允许匿名，用户端接口不走管理门禁。内部 Controller 补 IgnoreAntiforgeryToken，公开登录和 prepare 的凭据失败、内部 login 的票据失败统一返回 ApiResponse 401 与明确文案。鉴权范围保持用户/管理 API 分离。

System HttpApi Build：0 警告、0 错误。全 Host 首次 Build 遇到并行 School 毕业模块语法错误；停止本机运行 Host 后，以 BuildProjectReferences=false 验证 Host 装配成功（0 警告、0 错误）并重启 5000。3000 代理验证：prepare 空请求 400；无效凭据 401；无效票据 401，均正确包络。

ExtJS 登录页参考图样式及交互完成，客户端进度见项目/ExtJS.md。只读账号诊断：hui 状态 1，两次用户提供口令的 PasswordHasher 校验均 Failed。用户随后明确授权重置本地 hui 密码。通过现有 UserService.ResetPasswordAsync 和 IUnitOfWork 完成重置并撤销旧刷新令牌，哈希校验成功。真实 HTTP 验证 prepare、internal login、auth/me、ExtJS 业务系统清单均成功；Web 5173/H5 5174 的 public Token 调用 auth/me 成功，public Token 访问 admin 返回 403。浏览器完成组织选择、业务系统选择并进入用户管理页，无未完成项。
