# ChatGPT Agent 完成：ExtJS 正式资源种子补齐

## 本次完成

- 新增 `Core/sql/seed/026_extjs_resources.sql`。
- 按 ExtJS 当前真实页面补齐 Platform / Community 菜单、页面权限和默认角色授权。
- 修正 BlogTag、ForumBoard、Video、Podcast、Department、Employee、I18n、安全日志等 API Action 权限码，使接口权限与页面权限一致。
- `member.manage` 菜单改为真实组件 `sys/Member`。
- 禁用旧 `demo`、旧 `content.video / content.podcast` 聚合入口。
- ERP / School 的 ExtJS 页面尚未实现，对应菜单先设为不可见/停用，避免正式菜单进入 NotFound。
- 普通 CRUD 不生成按钮级权限。`sys_menu_button / sys_function_action` 继续只用于需要单独授权的高风险动作。

## 新库兼容

- 修正 `Core/sql/seed/006_admin_roles_permissions.sql`。
- `058_business_system_context.sql` 之后 `sys_menu.business_system_code` 已为必填，历史 ExtJS seed 现在同步写入 `business_system_code / permission_code`，新库执行 `--seed` 不会因该字段为空失败。

## 验证

- `dotnet build Core/modules/System/Hui.Core.System.HttpApi/Hui.Core.System.HttpApi.csproj --no-restore`
- 结果：0 警告，0 错误。
- ExtJS 菜单组件按 `ExtJS/hui/app/view` 现有页面逐项核对。

## 未改

- 未修改 ExtJS 页面源码。
- 未给普通新增、保存、删除动作批量制造权限码。
- 未提前实现 ERP / School ExtJS 页面。
