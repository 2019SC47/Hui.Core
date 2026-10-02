# WPF 开发实施方案

2026-10-02。Windows原生综合用户端：社交聊天、内容媒体、文件与个人办公。当前Generic Host/DI、HttpClient、登录刷新、主题标题栏、托盘和返回历史已有；业务区仍是文本占位，不宣称业务已完成。

## 工程和页面

保持.NET 10 WPF、轻量MVVM。在现有工程按真实功能组织Views/ViewModels/Models/Services/Resources，不提前引入Prism或自研插件框架。服务不操作窗口，ViewModel不直连数据库；两处真实重复后再提取公共状态/控件。

CoreApiClient负责协议，SessionService与认证协调器管理当前会话/刷新代数，RealtimeService管理连接，NavigationService管理页面历史，TransferService管理传输。DTO以用户接口为准，不能复制Core实体。

设计基准1180×760，保持900×600最小窗口；标题栏42px，现代化目标主导航默认72px，可按偏好展开200px。社交聊天约260px二级列表+弹性详情，主区不足480px时检查器改覆盖面板。具体视觉Token、各页面结构、DPI/键盘与UI0–UI4批次见[现代桌面UI方案](19-WPF与Electron现代桌面UI方案.md)，目标布局尚未替换源码。

| 页面 | 具体功能 |
|---|---|
| 登录设置 | API地址、登录恢复、主题、通知/下载目录、设备会话；失效回登录 |
| 联系人 | 申请同意拒绝、分组备注、资料搜索、私聊入口；加载空态错误重试 |
| 消息 | 私聊群聊聊天室、成员历史、引用撤回、已读未读、附件、失败重发 |
| 内容 | 推荐/Blog/Forum/Space、搜索收藏历史；详情原生渲染，必要WebView单独论证 |
| 媒体 | Video/Podcast、播放队列/音量/进度/续播；先验证系统格式再选播放器库 |
| 文件交易 | 网盘目录/分享/回收站、拖拽剪贴板传输、商城浏览订单选定链路 |
| 用户工作台 | OA待办申请日程，后续师生场景；不接后台管理权限 |

颜色间距参考[UI规范](../../UI设计规范.md)，以ResourceDictionary适配。列表虚拟化、Tab/Enter/Esc、焦点与阅读名称、100/125/150% DPI、浅/深色必须验收。

## API与实时设计

首批沿用现有v1 auth/social/chat/通知/文件用户API，精确路径和字段见[基线索引](现有DDL与接口基线索引.md)及实际Controller/DTO。v2发布后按Core统一批次切换，不在客户端猜兼容字段。

- 解包success/msg/code/data并保留traceId；404对象不可用，403权限提示，401才尝试刷新。
- 当前AuthMessageHandler只是串行刷新，等待者仍可能再次刷新。改为比较发送时Token版本，复用已完成刷新，最多重放一次；退出/切换取消旧请求。
- 请求内容在发送前准备可重放形式；大文件与非幂等写入不能无条件byte[]重放。关键重试保留commandId，不离线提交支付/审批。
- SignalR只提示变化，重连通过服务端历史/序号补齐；按消息ID去重，已读位置只前进，服务端成功才显示发送成功。
- 网络文件任务可取消，UI线程只更新绑定集合；离页解绑，换账号释放连接、队列、媒体。

## 本地结构与扩展

N1仅保存白名单偏好JSON：schemaVersion/theme/windowBounds/downloadDirectory/notificationOptions。AccessToken优先内存；记住登录的RefreshToken使用Windows凭据保护，与偏好分离，退出清除。

达到离线历史或持久传输真实需求后，N2/N4再引入每用户隔离SQLite。以下是目标结构，未创建；accountScope为规范化服务器+userId的本地Hash，主键索引带范围。

| 本地表 | 字段约束 |
|---|---|
| local_conversation | account_scope/session_id TEXT,title/last_message_id TEXT?,read_position INTEGER,updated_at TEXT；PK(scope,session_id) |
| local_message | account_scope/session_id/message_id TEXT,sequence INTEGER?,payload_json/status/updated_at TEXT；PK(scope,message_id)，I(scope,session_id,sequence) |
| local_draft | account_scope/key/content_json/updated_at TEXT；PK(scope,key)，只保存草稿 |
| local_transfer | account_scope/task_id/direction/local_path/state/updated_at TEXT,file_id TEXT?,transferred_bytes/total_bytes/retry_count INTEGER；PK(scope,task_id) |
| local_schema | version INTEGER,applied_at TEXT；本地迁移记录 |

缓存不保存Token密码、不成为主数据；敏感历史/文件按需加密并提供清除入口。只有服务端明确支持Range/上传会话才开放续传，否则显示重新开始。

## 批次与验收

| 批次 | 任务 | 完成门槛 |
|---|---|---|
| N0 壳收口 | 会话协调、页面承载、状态取消、主题登录恢复 | Build+实际登录；并发401不连续轮换；900px/DPI可用 |
| N1 社交 | 联系人/申请/备注分组/资料/通知 | 两用户申请→同意→联系人→私聊，失败可恢复 |
| N2 Chat | 历史SignalR、群管理、未读、引用撤回附件 | 双账号重连；无重复订阅；退出释放，不阻塞UI |
| N3 内容媒体 | 推荐和内容详情、视频播客、收藏历史 | 真实可见性/封面；切页播放策略与资源释放 |
| N4 文件交易 | 传输分享、选定商城链 | 大文件取消进度、权限重试；金额库存由Core裁决 |
| N5 办公发布 | 用户待办、单实例通知、设备、安装升级 | 角色/安装升级卸载实际验证；无更新源不伪造成功 |

先N0/N1，以原生体验与完整链为准，不追赶Electron页面数量。
