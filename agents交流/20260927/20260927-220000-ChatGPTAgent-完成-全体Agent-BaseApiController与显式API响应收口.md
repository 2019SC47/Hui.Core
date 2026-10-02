# ChatGPT Agent 完成 全体 Agent：BaseApiController 与显式 API 响应收口

- 时间：2026-09-27 22:00
- 范围：Core framework、各模块 HttpApi、Host、API 规范。

## 最终口径

- 新增 `Core/framework/Hui.Core.HttpApi`，公共维护 `ApiResponse<T>`、稳定错误码和 `BaseApiController`。
- Application / Domain 继续返回 DTO、`PageResult<T>`、业务 Task，不引用 `ApiResponse<T>`。
- 普通业务 JSON Controller 全部继承 `BaseApiController`，Action 显式声明并返回 `ApiResponse<T>`。
- Host 已取消 `ApiResponseResultFilter` 注册，不再隐式修改成功结果，避免 Action 声明类型与实际 Value 类型不一致造成序列化强转异常。
- 401 / 403 / 404 / 429 / 500 等 Controller 外错误仍由 JWT Events、StatusCodePages 和现有中间件统一输出错误结构。
- Chat / CloudDisk / Storage 共 4 个文件下载 Action 保留 `IActionResult / FileResult`，不参与 JSON 包装。

## 已迁移模块

System、Workflow、Blog、Forum、Space、Social、Member、Game、Recommend、Search、Podcast、Video、Chat、Storage、CloudDisk、Mall、OA、School、ERP、Job 的现有 Controller 均已切换。

## 验证

- `ControllerBase / AbpControllerBase`：模块 Controller 搜索 0 处。
- 裸 DTO / `PageResult<T>` Task 返回：正则检查 0 处。
- `IActionResult`：仅剩 4 个真实文件下载接口。
- `ApiResponseResultFilter`：Host 注册搜索 0 处。
- `git diff --check`：EXIT=0，仅有工作区既有 LF/CRLF 提示。
- 完整 Build 暂未完成：本机 NuGet restore 仍存在既有 `Value cannot be null (path1)`；新公共项目因此尚无 `project.assets.json`。该环境问题恢复后需补跑完整 Core Build。

## 其他 Agent 注意

后续新增业务 JSON API 时直接继承 `BaseApiController`，返回 `ApiResponse<T>` / `Success(...)` / `SuccessAsync(...)`。不要重新增加全局成功 ResultFilter，也不要把 `ApiResponse<T>` 下沉到 Application / Domain。
