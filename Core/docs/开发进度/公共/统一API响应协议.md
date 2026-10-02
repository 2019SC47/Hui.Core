# 统一 API 响应协议开发进度

## 目标

- HttpApi Controller 统一业务 JSON 响应为 `success / msg / code / data`。
- Application 继续返回 DTO / `PageResult<T>`，不引入业务层 `ApiResponse<T>`。
- 统一 401 / 403 / 404 / 429 / 500 错误 Body，并保留正确 HTTP 状态码。
- 文件、Range、流式响应、SignalR、Health、Swagger 不参与包装。
- 各客户端只在公共请求层解包 `data`。

## 范围

- Core HttpApi 显式响应与 Host 中间件错误响应。
- `auth/me` 增加 `name / avatar`。
- Storage 新环境基线补齐 `is_public`，沿用已有 `023_storage_upload.sql`。
- Web / AdminWeb / H5 / UniApp / Electron / ExtJS / WPF 公共请求层兼容。
- `hui` Seed 头像与正式 API / 异常规范更新。

## 已确认决策

- `code=0` 永远表示成功。
- 第一版仅保留少量稳定错误码，不扩展复杂错误框架。
- `X-Trace-Id` 只放 Header。
- 不缓存 Response Body 后二次反序列化。
- Controller 统一继承 `BaseApiController`，显式声明 `ApiResponse<T>`；不使用 ResultFilter 隐式修改成功结果。
- 客户端仍只在公共请求层解包，不逐页面修改 `res.data.data`。

## ToDo

- [x] 新增 `framework/Hui.Core.HttpApi`，集中维护 `ApiResponse<T>`、错误码和 `BaseApiController`。
- [x] Core 各模块 Controller 显式返回 `ApiResponse<T>`；Application / Domain 返回类型保持不变。
- [x] 移除 Host 成功 ResultFilter 注册；认证、权限、限流、异常等 Controller 外错误继续由 Host 统一写入。
- [x] 认证与现有中间件 401 / 403 / 429 / 500 统一。
- [x] 客户端公共请求层解包。
- [x] `auth/me` 增加姓名和头像。
- [x] `hui` Seed 数据路径与 Host 资源发布规则。
- [x] `common/user/用户头像.png` 作为 hui 唯一头像源，Host 发布为 `seed-assets/users/hui-avatar.png`。
- [x] 更新正式规范与当天 Agent 完成记录。
- [x] Diff、前端类型检查、Storage 迁移验证。
- [x] Host Debug Build：2026-09-30 `dotnet build Core/hosts/Hui.Core.HttpApi.Host` 0 错误通过；WPF 未复跑。
- [x] CORS 暴露 `X-Trace-Id`（`WithExposedHeaders`），跨域客户端可读 TraceId。
- [x] `ApiController` 模型校验 400 收口为统一包络（`code=1000001`），不再返回 `problem+json`。
- [ ] Application / Domain 业务异常（`UserFriendlyException`）仍为 ABP `{"error":{...}}` 形状，待收口到包络。

## 当前状态

统一响应、`BaseApiController`、显式 Controller 返回、错误码、中间件、客户端解包、`auth/me`、Storage 迁移和 hui 头像映射均已落地。

验证结果：

- AdminWeb / Web / H5 / Electron / UniApp 类型检查通过。
- `git diff --check` 通过，仅有工作区既有换行符提示。
- 当前数据库已单独执行 `023_storage_upload.sql`，执行成功。
- 原 ResultFilter 曾触发 `ApiResponse<object>` 与 Action 声明 DTO 的序列化强转异常，现已取消注册，成功结果不再由 Filter 改写。
- Host / WPF 最终 Build 仍被当前 SDK/NuGet 全局 `project.assets.json` 的 `path1` 异常阻断；Debug Host 另有运行进程锁 DLL，不属于本轮源码错误。
- 2026-09-30 复跑：`dotnet build` Host 0 错误（1 处既有 Forum / Game warning），`CORS` 已暴露 `X-Trace-Id`，模型校验 400 已进包络。Application / Domain 业务异常仍是 ABP `{"error":{...}}` 形状（403 + `_AbpErrorFormat`），属于下一批收口项。
- Chat / CloudDisk / Storage 的文件下载仍直接返回 `FileResult`；SignalR / Health / Swagger 不参与业务 JSON 包装。
