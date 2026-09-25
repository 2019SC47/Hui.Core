# ExtJS7 开发路线

定位：正式企业后台管理系统，偏 ERP、重数据、重流程、重表格场景。它不是实验项目，也不是 AdminWeb 的替代品；两者共用后端协议，但服务不同使用习惯。

技术栈：ExtJS 7 Classic。

参考：

- `D:\Project\ERP_A`
- `D:\Project\ESMS_CP`
- 现有 ExtJS7 Grid / Form / 菜单 / 权限成熟实现
- `docs/UI设计规范.md`

## 第一阶段：后台骨架

- 登录 / Token 刷新。
- Viewport / 主布局。
- 顶部工具栏、左侧菜单、Tab 页面。
- 动态菜单树，使用 `systemCode=extjs`。
- 统一 Ajax / Proxy 错误处理。
- 403 / 404 / Loading / Empty / Error。
- 当前用户、退出登录。

## 第二阶段：System 管理

- 用户管理。
- 组织树管理。
- 角色与固定角色。
- 菜单、按钮、功能动作。
- API 动作管理。
- 字典管理。
- 权限配置。

页面优先使用 ExtJS 擅长的 Tree / Grid / Form / Window，不照搬 Vue 管理后台布局。

## 第三阶段：ERP 级能力

- Grid 布局保存与恢复。
- 动态列、多级表头、锁定列。
- 列权限。
- 查询条件区。
- 批量编辑 / 批量操作。
- 导入导出。
- 大数据列表分页。
- 主从表、树表、可编辑 Grid。
- 流程状态和业务动作工具栏。

## 第四阶段：业务管理

- Blog / Forum / Space 内容管理。
- Social / Chat 基础管理。
- Quartz Job 管理。
- 文件、日志、在线用户等运维页面。

## UI 方向

- 风格现代化，但保持 ERP 信息密度。
- 重点优化间距、字体、工具栏、表单分组、状态提示、弹窗层级。
- 不把 Grid 页面卡片化。
- 不为了“现代”削弱键盘、批量操作和高密度数据浏览效率。

## 明确不做

- 不复制 ERP_A 全部公共代码。
- 不把 ExtJS 再包装成一套自研低代码平台。
- 不过度封装 Grid/Form。
- 不切换 ExtJS 8，当前正式路线固定 ExtJS 7。

