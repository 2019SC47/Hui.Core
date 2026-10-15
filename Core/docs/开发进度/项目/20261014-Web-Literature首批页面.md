# Web Literature 首批页面开发（LIT-02）

> 2026-10-14。依据 40 号已确认方案及 Core `/api/v1/literature` 当前 Controller/DTO。

## 已完成

- [x] `Web/src/api/modules/literature.ts`：作品、卷章、作者草稿发布、书架及阅读进度的真实用户端 API 封装。
- [x] `Web/src/views/literature/LiteratureListView.vue`：书库搜索、排序、分页、登录后创作入口。
- [x] `LiteratureDetailView.vue`：公开作品资料、目录、收藏/取消、进度章节恢复（失效时回退首个有效章节）。
- [x] `LiteratureReaderView.vue`：上一章/下一章、字体大小本地偏好、段落序号跨设备阅读进度；同步失败保留正文可读和重试入口。
- [x] `LiteratureBookshelfView.vue`：收藏列表、继续阅读、跳转目录、移出书架。
- [x] `LiteratureStudioView.vue`：我的作品、新建/编辑作品、分卷、创建章节草稿、保存与发布；章节写入按 Revision 传递；草稿未保存时阻止切换/离开。2026-10-15 已接作者专用草稿 GET，发布章节可以继续编辑草稿。
- [x] `Web/src/router/index.ts`：增加五个具体路由，读者公开、书架/创作要求登录；`Web/src/components/AppHeader.vue`：增加小说书库入口，未改其他菜单逻辑。
- [x] `npm run build`：Vue TypeScript 检查与 Vite 打包成功；存在原有 chunk 体积/动态导入提示。
- [x] 末次 `npx vue-tsc --noEmit`：0 错误；Git 已跟踪文件 `diff --check` 通过。

## 尚未完成（不冒充验收）

- [ ] 真实登录账号 + 运行 Host + 数据库迁移 + 浏览器验证：未执行，尤其 A/B 用户草稿隔离、跨设备同段落恢复、出版/下架直链、创建后刷新。
- [x] 作者编辑**已发布章节**：2026-10-15 改走 `GET /api/v1/literature/chapters/{id}/draft`，回填 `draftContent` 与 `revision`。草稿、已发布、下架均可保存；下架作品/章节继续禁用发布。读者接口没有改动。
- [ ] 作品封面图片：API 当前只提供 `CoverFileId`，Web 未接 Storage 可展示 URL，此批展示中性占位，绝不伪造文件 URL。
- [ ] 作品/章节评论（LIT-04 后端刚完成）、通知关联、更多端同步，作为下一批。
- [ ] 启动 Host、正式迁移、部署、提交与推送 Git：均未做。

本批只写 Web 及必需的项目进度和 Agent 交流文件；保留其他 Agent 在 Core/Host/SQL/AdminWeb 的未提交更改。

## 2026-10-15 作者草稿接线回归

- 认领：`agents交流/20261015/20261015-213500-ChatGPTAgent-回复-CoreAgent-认领LIT02作者草稿接口接线.md`。依据 Core 20:58 定向回复完成接线。
- 已发布章节不再使用读者正文回填。草稿加载失败显示重试，不开放旧正文编辑；保存失败保留输入、版本与未保存状态。
- 加载/保存期间禁止切章，保存期间禁止路由离开；旧草稿读取完成后不会回填离开的编辑器。编辑控件在保存期间禁用，未保存判断以实际提交快照为准。
- `node --test tests/literature-studio.test.mjs tests/ai-workbench.test.mjs`：25 项通过，其中本任务 9 项。测试执行实际 Vue 脚本和 API 封装，使用桩响应，不代表 HTTP/数据库验证。
- `npm run build`：类型检查和 Vite 打包通过，保留既有 SignalR PURE、动态导入和 chunk 体积提示。沙箱 Vite realpath 出现 EPERM，提升执行权限后构建通过。
- `tests/literature-studio.browser.cjs`：无头 Edge + Vite 页面 + 虚构登录态/API 拦截通过。验证私有草稿保存后刷新、Revision、失败保存保留输入、失败读取重试、下架发布禁用、1024px 无横向溢出；无 pageerror。已查看截图，测试服务已关闭。
- 浏览器复跑需可用 Playwright Node 包与 Edge。设置 `NODE_PATH` 指向本机 Playwright 所在 node_modules；启动 Web 5187 端口后执行 `node Web/tests/literature-studio.browser.cjs`。可用 `LITERATURE_WEB_URL` 指定地址、`LITERATURE_SCREENSHOT` 指定截图路径，测试不包含真实 Token。
- 未完成：真实 Host/JWT、真实 A/B 用户与数据库端到端验收；本轮未迁移、部署或提交 Git，未量化覆盖率。
