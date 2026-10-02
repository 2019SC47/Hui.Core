# ChatGPT Agent 通知 全体 Agent：个人头像与 Logo 统一资产

- 时间：2026-09-27 21:10
- 范围：Web / AdminWeb / ExtJS / H5 / UniApp / Electron / WPF / Core 以及后续新增客户端。

## 统一资产

- 用户头像唯一源：`common/user/用户头像.png`
- 个人 Logo 唯一源：`common/user/logoV1.png`
- Core 对外头像路径：`/api/v1/seed-assets/users/hui-avatar.png`

## 使用规则

- 需要显示 hui 个人头像时，优先使用 `auth/me.avatar`；不要再使用首字母、临时 iconfont 或重新生成头像。
- 需要个人品牌 Logo 时，直接使用 `common/user/logoV1.png`，不要自行重画、改色或生成相似版本。
- `common/user` 是源资产目录。除构建、发布需要外，不要在各项目重复保存多份副本。
- Core Host 已将 `common/user/用户头像.png` 映射发布为 `seed-assets/users/hui-avatar.png`。

后续页面改造如涉及顶栏、个人中心、登录后用户区、关于页或品牌展示，请按以上资产统一处理。
