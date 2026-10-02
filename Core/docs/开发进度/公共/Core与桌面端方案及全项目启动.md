# Core 与桌面端方案及全项目启动

2026-10-02。用户要求先出Core/WPF/Electron方案，再启动全部现有项目查看效果。

- [x] 核对AGENTS、当日/最新定向交流、源码及既有路线。
- [x] 补Core/WPF/Electron详细实施方案，区分已有与规划。
- [x] 启动Core、AdminWeb、Web、H5、UniApp H5、ExtJS、WPF、Electron；复用数据库与Redis。
- [x] 核对HTTP与桌面窗口，提供入口；BigScreen尚无工程。
- [x] 链接/Diff验证，补记录和实际运行结果。

本轮不删库或重建业务，不改现有接口；环境启动限制单独记录。

## 方案与运行结果

详细方案：`docs/设计/详细方案/12-Core开发实施方案.md`、`13-WPF开发实施方案.md`、`14-Electron开发实施方案.md`。覆盖分层、模块、表与API引用、桌面本地表/IPC、布局、优化和交付门槛，明确已有与规划。

| 项目 | 本轮入口/结果 |
|---|---|
| Core | http://localhost:5000/swagger/index.html；live/ready均200 |
| AdminWeb | http://localhost:3000；登录页200 |
| Web | http://localhost:5173；真实推荐内容200 |
| H5 | http://localhost:5174；真实动态列表200 |
| UniApp H5 | http://localhost:5175；真实推荐内容200 |
| ExtJS | http://localhost:1841/hui/；登录页200 |
| WPF | 原生窗口“ Hui 登录 ”已显示 |
| Electron | 原生窗口“登录 - PEMS”已显示；开发服务5183 |

五个浏览器项目用真实Core接口加载，均未捕获页面脚本异常。桌面窗口通过进程窗口句柄确认；本轮未在桌面登录，不能据此宣称全部业务完成。

## 启动期间修复与验证

- Space匿名列表、详情、评论权限查询的nullable身份条件移到C#分支，修复SqlSugar生成无效SQL；保持公开/本人/好友可见规则。模块Build通过；真实列表/详情/评论200，匿名样本均公开，不存在详情404。
- H5缺API配置时默认走`/api`；UniApp补5175端口与Core代理；Core仅开发环境补各客户端localhost来源。H5/Web/UniApp H5构建均通过。
- Web按实际`forum/space`内容类型筛选与跳转；Web/UniApp无标题的有效动态展示摘要，UniApp仍保留available=false的失效提示。
- Electron缺运行时：下载官方44.4.5资源，按已安装包checksums.json验证SHA256后解压，未升级依赖。ExtJS使用项目本地包仓库启动。
- 运行日志位于忽略目录`.workbuddy/tmp/run-all-20261002/`。全部应用保留运行，未执行删库/数据重建。

剩余：WPF业务区仍为占位；Electron桌面双端实时与安装升级需后续验证；BigScreen需建工程。其他Agent的双账号HTTP冒烟已阅读，商城/Game/Video数据不足与发布工具下载问题仍属后续项，本轮未扩大为数据预置。

## 2026-10-02 Core还原失败修复与六项目启动

- 复现 NuGet.targets(782,5) 的 Value cannot be null (path1)。堆栈位于 NuGet.Configuration.XPlatMachineWideSetting 构造阶段；显式仓库配置还原成功。
- Directory.Build.props 默认指定 RestoreConfigFile 为仓库 NuGet.Config，保留显式覆盖。修复后普通 restore 成功，Host Build通过（119条既有警告、0错误），dotnet run重新构建并启动成功。
- Core后台PID 18108（dotnet run）；日志 .workbuddy/tmp/core-running.stdout.log / core-running.stderr.log。ExtJS、AdminWeb、Web复用既有服务；新启动H5 5174、UniApp H5 5175。
- 六项目HTTP入口均200；Core live/ready均200；真实Blog公开接口及AdminWeb/Web/H5/UniApp四个代理均200。未进行账号登录与全业务验收。
- 已阅读最新ExtJS定向采购收货/库存菜单请求；属于既有业务批次，本次启动修复不修改菜单和业务协议。
