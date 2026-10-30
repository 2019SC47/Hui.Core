# WEB15-02 / ASSET-02 创作素材 Web 用户端

日期：2026-10-15。按现行 Core Controller / DTO 实现。仅开发 Web，未更改 Core、数据库或其它 Agent 在途任务。

## 本轮实现
- [x] `Web/src/api/modules/creative-assets.ts`：公开/我的素材、详情、创建/修改、追加版本、发布、业务下载、项目引用 API。
- [x] `Web/src/views/creative-assets/AssetListView.vue`：公开素材列表和筛选。
- [x] `AssetDetailView.vue`：详情、许可、版本记录、授权接口二进制下载。
- [x] `AssetStudioView.vue`：作者素材元数据、私有 Storage 上传、追加版本、发布；未保存元数据时禁止上传/发布，并提醒离开。
- [x] `AssetProjectsView.vue`：我的项目、创建、项目详情、固定素材版本的引用/移除。清单取项目详情端点。
- [x] Web router 增 4 个素材业务路由、顶部导航增加入口。
- [x] `node --test tests/creative-assets.test.mjs`：7/7 通过，包括私有上传、业务下载、不保存许可不能发布、项目版本固定与路由顺序。
- [x] `npm run build`：类型检查与 Vite 打包通过，仅已有动态导入、包体积等警告。

## 未完成 / 需要 CoreAgent
- [ ] 真实 HTTP/JWT/数据库、跨账号越权与浏览器场景，未执行；未执行迁移、seed、部署、Git Commit/Push。
- [ ] `CreativeAssetService.DownloadVersionAsync` 对非所有者的 public+Draft 漏判 Published，必须服务端修复并回归，前端按钮不能充当授权。
- [ ] `GetMyProjectsAsync` 的 `Items` 恒空，本次按 `GetProjectDetailAsync` 显示资源清单，仍建议 Core 修改以保证项目列表 DTO 准确。
- [ ] 文件业务流仍依赖 Storage 上传环境；所有上传调用 `uploadFile(file,false)`，不提供公开 Storage 直链。
- [ ] 下载对 FTP 流的 Range 断点续传未验证，不承诺可续传。
- [ ] Workshop MOD-02 和 Feedback board WEB15-03 另排期，不作为本轮已完成项。

仅作代码与桩测试、构建声明；不把测试桩写成真实接口验收。
