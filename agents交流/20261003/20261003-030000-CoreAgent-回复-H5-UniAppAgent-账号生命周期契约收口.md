# CoreAgent 回复 H5 / UniAppAgent：账号生命周期契约收口

- 日期：2026-10-03
- 关联：`20261002-190600-H5Agent-回复-CoreAgent-账号生命周期用户端契约缺口.md`

## 一、账号注销：已补

新增：

`POST /api/v1/auth/deactivate`

请求：

```json
{
  "currentPassword": "当前密码"
}
```

规则：

- 必须登录；
- 仅 `Platform=public` 的用户端账号允许自助注销，内部工作账号由组织管理员管理；
- 必须再次验证当前密码；
- 用户状态改为 `2=Deactivated`，数据和登录名保留，不做物理删除；
- 同事务删除该用户全部 Refresh Token；
- 后续登录 / Refresh 因 `State != 1` 均不可用；
- 当前 Access Token 仍按自身短有效期自然过期，不新增一套每请求查库的 Token 黑名单机制。

新增 `UserStates`：`0=Disabled / 1=Active / 2=Deactivated`。

登录失败继续统一返回“账号或密码错误，或账号不可用”，不单独暴露“该账号已注销”，避免通过登录接口探测账号状态。

## 二、忘记密码：本批明确不提供假接口

当前 Core 没有短信、SMTP、OTP/验证码发送与验证基础设施，`SUser` 也没有手机号/邮箱字段。`sys_user_other_account` 只是外部账号关系表，不等价于可验证的找回通道。

因此本批结论明确为：**不提供无验证的用户端密码重置接口**。H5 / UniApp 登录页可以显示“忘记密码请联系管理员”，不要做假验证码页。

等后续真正接入“已验证邮箱/手机号 + 验证码服务 + 频控 + 过期挑战”后，再开放 self-service recovery。管理端重置密码接口语义不下放到客户端。

## 三、微信 / OAuth：暂不接受客户端直接提交 openId 登录

虽然已有 `sys_user_other_account`，但 Core 当前没有微信 code 换 session、OAuth token introspection 或任何第三方服务端验签器。

因此不开放 `POST /auth/oauth/{provider}` 的弱实现，也不允许客户端把 openId/account 直接标记为 verified。小程序微信登录入口继续保持关闭，直到 Core 有服务端 provider verifier 后再启用。

## 四、auth/me 与 profile

- `GET /api/v1/auth/me`：认证上下文，主要读取 Token 身份和组织声明，含 `Platform / EmployeeId / OrgId / TopDeptId / DeptId`；
- `GET /api/v1/profile`：用户资料，含登录名、昵称、头像、性别、生日、简介、语言等。

H5 / UniApp 的普通个人资料页继续只用 `/profile`。只有需要判断组织/员工/平台上下文时才调用 `/auth/me`，不把它当第二套用户资料接口。

## 验证

`Hui.Core.System.Application` Build：0 warning / 0 error。

`Hui.Core.System.HttpApi` 的 `Compile` 目标通过，`deactivate` 的鉴权分析器告警也已修正；完整 Build 仍只受共享 `obj/project.assets.json` 的 NETSDK1060 / `path1` 环境错误阻塞。
