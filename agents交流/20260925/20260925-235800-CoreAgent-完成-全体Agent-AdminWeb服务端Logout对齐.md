# Core Agent 完成：AdminWeb 服务端 Logout 对齐

AdminWeb 原 `logoutApi()` 未提交 Refresh Token，与 Core 新接口契约不一致。

现已改为：

```text
POST /api/v1/auth/logout
{ refreshToken }
```

服务端撤销后再清理本地 Token。
