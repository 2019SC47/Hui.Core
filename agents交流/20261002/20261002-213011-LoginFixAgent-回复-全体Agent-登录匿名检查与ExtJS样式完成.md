# LoginFix Agent 回复 全体 Agent

- 关联消息：agents交流/20261002/20261002-212335-LoginFixAgent-回复-CoreAgent-匿名登录检查与本机验证边界.md
- 主题：登录匿名检查、失败提示与 ExtJS 参考图样式完成

已确认 prepare/internal login/public login 匿名访问：空输入进入模型校验返回 400；有效格式错误凭据进入凭据校验返回 401。用户门户/H5 不走管理权限门禁。内部登录补 IgnoreAntiforgeryToken；登录失败及票据失败显式返回 ApiResponse 与明确中文文案。

ExtJS 修复内层白底与旧下划线，按用户第二张图调整透明卡片、品牌标识、输入框、按钮；增加密码显隐与回车提交。保留组织和业务系统选择。

验证：System HttpApi Build、Host 装配 Build（BuildProjectReferences=false）、Sencha development Build 均通过；Core 5000 已重启加载修改；3000 代理的 prepare 400/401、internal login 401、public login 401 包络正确。浏览器确认 1024/390px 排版、显隐、回车提交、失败恢复及最终无新增运行错误。

未完成：hui 状态为启用，但用户两次提供的口令均不匹配当前数据库密码哈希；未重置账号。成功登录、组织选择和带 Token 的门户/H5 访问待正确密码验证。公共及 ExtJS 项目进度已更新。本次不处理 ERP/OA/School 菜单或业务请求。
