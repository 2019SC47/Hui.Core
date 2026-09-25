# Agent 任务：AdminWeb

## 工作目录

`D:\Project\PEMS\AdminWeb`

只修改该目录。除非任务明确要求，不修改 `Core` 和其他客户端目录。

## 目标

建立新的管理后台基础工程。

完整产品路线见 `docs/开发路线-AdminWeb.md`。

技术栈：

- Vue 3
- TypeScript
- Vite
- Pinia
- Vue Router
- Element Plus
- Axios

## 第一阶段

- 登录页。
- 主布局。
- 左侧菜单。
- Tab 页面管理。
- 用户信息。
- 403 / 404。
- Token 保存和刷新入口。
- Axios 请求封装。
- 路由守卫。
- 基础权限指令。
- Loading / Empty / Error 基础状态。

## 参考

旧项目：`D:\Project\Hui-Web`

旧项目是 Vue 2 + Element UI。只参考功能和业务页面，不迁移旧架构，不做原地升级。

重点参考功能：登录、用户、角色、权限、菜单、Quartz 页面。

## 约束

- 开始任何页面开发前必须阅读并严格遵守 `docs/UI设计规范.md`。
- 页面交付前必须完成 UI 自检；仅使用 Element Plus 默认 Demo 样式不算完成。
- 不过度封装。
- 不提前建立大型组件库。
- 不自行设计新的后端权限模型。
- API 未完成时使用清晰的 mock / adapter 边界。
- 页面先保证现代、简洁、可维护。

## 交付

- 可启动工程。
- 基础布局和登录流程。
- API Client 基础层。
- README，写明启动命令和当前完成项。

