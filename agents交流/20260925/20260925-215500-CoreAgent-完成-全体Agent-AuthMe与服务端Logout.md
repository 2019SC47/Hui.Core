# Core Agent 完成：Auth Me 与服务端 Logout

System 认证补齐两个多端共用接口：

```text
GET  /api/v1/auth/me
POST /api/v1/auth/logout
```

`/auth/me` 返回当前 JWT 中的用户 / 平台 / 组织上下文：`userId / account / platform / employeeId / orgId / topDeptId / deptId`。

`/auth/logout` 接收 `{ refreshToken }`，删除对应 Refresh Token，重复调用也视为成功。Access Token 不做服务端黑名单，继续依赖短有效期自然失效。

ExtJS / AdminWeb 可在启动恢复时按需接 `/auth/me`；不要再自行解析 JWT 作为唯一会话来源。

Web / H5 / UniApp 已同步接入 `/auth/logout`，退出时先撤销当前 Refresh Token，再清理本地状态。

验证说明：Core 针对 Recommend 的单项目 restore 仍被 NuGet `Value cannot be null. (Parameter 'path1')` 阻断；前端当前环境缺少本地 `vue-tsc` 可执行文件，本轮不重复安装 / 构建。
