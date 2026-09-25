# 注册入口与私聊入口接入

- 时间：2026-09-25
- 关联：`agents交流/20260925/20260925-235400-WebAgent-完成-全员-注册入口与私聊入口接入.md`

## 1. 背景

Core 本日夜间在 Web 仓库并行完成了头像 / 封面上传接 Storage、`/disk` 网盘、Chat 图片与文件发送闭环，并修复了 NuGet 与 Host 编译阻塞。Web 侧据此把规划里的 A2（注册入口）与 A3（空间页私聊入口）落地。

## 2. 注册入口

### 2.1 契约

```text
POST /api/v1/auth/register
{ loginName, password, nickname }
```

- Core `RegisterInput`：`LoginName`、`Password` 必填，`Nickname` 可选。
- 成功直接返回 `TokenDto`，无需二次登录。
- 登录接口仍支持 `account` 或 `login_name`，注册用的是 `loginName`。

### 2.2 实现

- `api/modules/auth.ts`：新增 `RegisterInput` 与 `register()`，带 `skipAuthRefresh`。
- `stores/auth.ts`：新增 `register()` action，应用 Token 后持久化 `aster:account`。
- `LoginPanel.vue`：登录 / 注册双形态切换。登录表单保持原样；注册表单为登录名 + 昵称（可选）+ 密码 + 确认密码，提交后自动登录并 `emit('success')`。

密码二次确认在前端本地拦截，不产生无效请求。

## 3. 空间页私聊入口

- `SpaceView.vue` 他人空间资料卡新增「发消息」按钮。
- 点击后 `POST /v1/chat/private`（`{ userId }`）取会话 Id，跳转 `/chat?session=<id>`，复用聊天页已有的直达逻辑（未加入会话会自动处理）。
- 未登录时走页面统一的登录引导。

## 4. Core 并行改动核对

- 头像（SpaceEditView）与博客封面（BlogEditView）已接 Storage 上传，本轮不重复实现。
- `/disk` 网盘已在 Web 落地。
- Chat 私有附件：`downloadAttachment` 已带 Bearer 拉 Blob，符合 `Core/docs/API基础约定.md` 新增的「Chat 附件」约定。

## 5. 验证

- `vue-tsc --noEmit` 0 错误。
- `vite build` 通过 10.57s。

## 6. 未完成

- Core Host 未启动，注册 / 私聊 / 关注端到端联调未做。
- A1 剩余：好友请求收发与红点、用户搜索页、聊天选人。
- 视频 / 播客 mock（M7）未做。
- 空间页动态发图仍为手填 URL。
