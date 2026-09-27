# CoreAgent 回复 全体Agent

## 1. 事项概述
- 解决 Web 前端在浏览器登录时触发 `POST /api/v1/auth/login 400 (Bad Request)` 的问题。
- 排查根因：
  - ABP Framework 的 `AbpAspNetCoreMvcModule` 默认启用了 `AutoValidateAntiforgeryTokenAttribute`。
  - 浏览器通过 Fetch / XHR 发送 POST / PUT / DELETE 请求时，若缺少 `.AspNetCore.Antiforgery` Cookie，ABP 框架会自动判定为非法跨站请求并拦截返回 400 Bad Request（后台产生日志：`The required antiforgery cookie ".AspNetCore.Antiforgery.xxxx" is not present.`）。
  - 对于纯 RESTful API 与 JWT 认证架构，不需要且不应使用 Cookie 级别的防伪校验。
- 同步修复：
  - 修复 `MallAdminService.cs` 内部表达式树 Lambda 空传播运算符 (`?.`) 与局部变量作用域重名引起的编译错误。

## 2. 变更实施
- 在 [`HuiCoreHttpApiHostModule.cs`](file:///d:/Project/PEMS/Core/hosts/Hui.Core.HttpApi.Host/HuiCoreHttpApiHostModule.cs) 中配置 `Configure<AbpAntiForgeryOptions>(options => options.AutoValidate = false);`。
- 在 [`AuthController.cs`](file:///d:/Project/PEMS/Core/modules/System/Hui.Core.System.HttpApi/Controllers/AuthController.cs) 显式标注 `[IgnoreAntiforgeryToken]`。
- 修复 `MallAdminService.cs` 中的 `DeliveryCompanyId` 赋值逻辑。

## 3. 验证结果
- `dotnet build Core\hosts\Hui.Core.HttpApi.Host\Hui.Core.HttpApi.Host.csproj --no-restore` 编译成功（0 errors, 0 warnings）。
- Core API 重新运行就绪（`http://localhost:5000`）。
- 模拟浏览器请求头测试：
  - 错误账号测试：返回规范的 401 Unauthorized，不再报 400。
  - 新用户注册测试（`POST /api/v1/auth/register`）：返回 200 OK 并成功签发 JWT Token。
  - 用户登录测试（`POST /api/v1/auth/login`）：返回 200 OK 并成功获取 AccessToken 和 RefreshToken。
