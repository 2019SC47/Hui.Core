# WPF 开发实施方案

> 2026-10-04维护：本文保留工程或平台布局约束；页面操作清单与执行批次统一见[全域检查方案](29-桌面端全域交互与布局检查方案.md)。实现状态以对应项目进度和源码为准。


2026-10-02设计基线，2026-10-04校正现状。Windows原生互联网用户端：社交聊天、内容媒体、个人文件与会员交易。基础壳及多类业务页已有实际代码；最新商城、论坛、媒体与文件差额查项目进度，不再按文本占位安排。页面存在与业务/布局/原生验收分别记录。

## 工程和页面

保持.NET 10 WPF、轻量MVVM。在现有工程按真实功能组织Views/ViewModels/Models/Services/Resources，不提前引入Prism或自研插件框架。服务不操作窗口，ViewModel不直连数据库；两处真实重复后再提取公共状态/控件。

CoreApiClient负责协议，SessionService与认证协调器管理当前会话/刷新代数，RealtimeService管理连接，NavigationService管理页面历史，TransferService管理传输。DTO以用户接口为准，不能复制Core实体。

设计基准1180×760，保持900×600最小窗口；标题栏42px，现代化目标主导航默认72px，可按偏好展开200px。社交聊天约260px二级列表+弹性详情，主区不足480px时检查器改覆盖面板。具体平台尺寸、页面结构与DPI/键盘要求见[现代桌面UI方案](19-WPF与Electron现代桌面UI方案.md)。

| 页面 | 具体功能 |
|---|---|
| 登录设置 | API地址、登录恢复、主题、通知/下载目录、设备会话；失效回登录 |
| 联系人 | 申请同意拒绝、分组备注、资料搜索、私聊入口；加载空态错误重试 |
| 消息 | 私聊群聊聊天室、成员历史、引用撤回、已读未读、附件、失败重发 |
| 内容 | 推荐/Blog/Forum/Space、搜索收藏历史；详情原生渲染，必要WebView单独论证 |
| 媒体 | Video/Podcast、播放队列/音量/进度/续播；先验证系统格式再选播放器库 |
| 文件交易 | 网盘目录/分享/回收站、拖拽剪贴板传输、商城浏览订单选定链路 |

颜色间距参考[UI规范](../../UI设计规范.md)，以ResourceDictionary适配。列表虚拟化、Tab/Enter/Esc、焦点与阅读名称、100/125/150% DPI、浅/深色必须验收。

## API与实时设计

按模块使用已发布用户API，精确版本、路径和字段见[基线索引](现有DDL与接口基线索引.md)及实际Controller/DTO。新契约按Core明确发布范围逐模块接入，不在客户端猜兼容字段或统一替换版本前缀。

- 解包success/msg/code/data并保留traceId；404对象不可用，403权限提示，401才尝试刷新。
- 认证刷新须比较发送时Token版本，复用已完成刷新，最多重放一次；退出/切换取消旧请求。
- 请求内容在发送前准备可重放形式；大文件与非幂等写入不能无条件byte[]重放。关键重试保留commandId，不离线提交支付/审批。
- SignalR只提示变化，重连通过服务端历史/序号补齐；按消息ID去重，已读位置只前进，服务端成功才显示发送成功。
- 网络文件任务可取消，UI线程只更新绑定集合；离页解绑，换账号释放连接、队列、媒体。

## 本地结构与扩展

偏好仅保存白名单偏好JSON：schemaVersion/theme/windowBounds/downloadDirectory/notificationOptions。AccessToken优先内存；记住登录的RefreshToken使用Windows凭据保护，与偏好分离，退出清除。

达到离线历史或持久传输真实需求后，再引入每用户隔离SQLite。以下是目标结构，未创建；accountScope为规范化服务器+userId的本地Hash，主键索引带范围。

| 本地表 | 字段约束 |
|---|---|
| local_conversation | account_scope/session_id TEXT,title/last_message_id TEXT?,read_position INTEGER,updated_at TEXT；PK(scope,session_id) |
| local_message | account_scope/session_id/message_id TEXT,sequence INTEGER?,payload_json/status/updated_at TEXT；PK(scope,message_id)，I(scope,session_id,sequence) |
| local_draft | account_scope/key/content_json/updated_at TEXT；PK(scope,key)，只保存草稿 |
| local_transfer | account_scope/task_id/direction/local_path/state/updated_at TEXT,file_id TEXT?,transferred_bytes/total_bytes/retry_count INTEGER；PK(scope,task_id) |
| local_schema | version INTEGER,applied_at TEXT；本地迁移记录 |

缓存不保存Token密码、不成为主数据；敏感历史/文件按需加密并提供清除入口。只有服务端明确支持Range/上传会话才开放续传，否则显示重新开始。

## 执行与验收入口

统一执行[全域检查方案](29-桌面端全域交互与布局检查方案.md)的DUI-A0–A6批次与逐页D1–D10检查，不再维护第二套批次编号。功能依赖见对应项目开发路线；完成结论写入项目进度，附真实平台、角色、操作、布局和失败恢复证据。
