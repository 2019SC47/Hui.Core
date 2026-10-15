# AdminWeb AI 治理台权限与调试修复

日期：2026-10-12。对应任务：AI04。

## 已完成

- AdminWeb 治理页按既有 `ai.platform.manage`、`ai.platform.audit` 分离可见页签和初始化请求。审计账号直接进入 Usage，不加载 Provider、Route、Prompt、Assistant 管理接口；无权账号提示不可访问。旧页签刷新时再次检查权限。
- Playground 防止重复提交，切换 Assistant、关闭窗口后忽略旧请求结果；重新提交前清空上次回答。
- Prompt 版本候选显示已发布及已冻结的历史版本，不显示草稿。后端既有逻辑允许非草稿版本，未更改接口。
- Provider 凭据输入在弹窗关闭后清空，继续只展示 `hasSecret` 状态，不回显已有密钥。
- Assistant Grant 继续复用现有角色、组织候选 API，未新建授权表或角色体系。

## 文件

- `AdminWeb/src/views/system/ai-platform/index.vue`
- `AdminWeb/tests/ai-platform-governance.test.cjs`（新增）

## 验证

- `npx vue-tsc --noEmit`：通过。
- `npm run build`：通过。Vite 保留已有的大 chunk 提示。
- `node --check tests/ai-platform-governance.test.cjs`：通过语法检查。
- `node tests/ai-platform-governance.test.cjs`：执行环境阻止启动；5 项合成场景未实际运行，不宣称通过。

## 未完成

- AI04 仍需真实后台 JWT 权限角色、组织 Grant、Prompt 发布与 Playground 真模型浏览器联调；依赖 Host、迁移和配置就绪。
- 未修改后端协议、数据表；未执行正式迁移、部署、重启、Commit/Push。其他已有暂存和工作区修改不处理。

## 2026-10-13 INT03 增量

- 修复快速打开不同 Assistant 授权弹窗时异步返回乱序，旧结果可能回填到新 Assistant 并被误保存的问题。只有最新请求可写入授权列表和当前 Assistant；关闭弹窗后旧响应失效。
- 新增乱序返回和关闭后旧请求返回两项回归；修复前用例复现 `role-a !== role-b`，修复后 `node tests/ai-platform-governance.test.cjs` 7/7 通过。
- `npx vue-tsc --noEmit` 和 `npm run build` 均通过（保留存量 chunk 提示）。
- 仅改 AI 治理 Vue 页面和已有合成测试；真实 JWT、浏览器与模型联调仍未完成。


## 2026-10-13 INT03 页面操作第二轮

- 用量与审计查询自动返回第一页，增加最新请求序号，旧筛选/分页响应不再覆盖当前数据；增加独立的查询加载与无结果提示。
- Prompt 版本抽屉在切换对象、关闭后忽略过期响应并清空旧列表；发布前确认、发布中禁止重复触发；关闭期间的草稿保存响应不再重新打开旧抽屉。
- 所有治理保存入口增加方法级提交互斥；Provider 连接测试禁止并发，Assistant 授权列表加载显示进度，授权保存结束不会误关后来打开的另一对象窗口。
- Prompt 版本候选加载并发请求，保留已发布与历史冻结版本的原筛选口径，不改授权、Route 或实际 Tool 调用规则。
- `node tests/ai-platform-governance.test.cjs`：14/14 通过，新增 Usage/Audit 乱序分页、Prompt 版本乱序及关闭、保存/发布/连接测试去重、授权保存跨对象隔离等场景。
- `node --check tests/ai-platform-governance.test.cjs`：通过；`npm run build`：通过（含 vue-tsc -b，仅存量 >500 KB chunk 提示）；Web 工作台 `node --test tests/ai-workbench.test.mjs`：16/16 通过。
- 本轮仍只更改 AdminWeb 页面及测试，未部署、执行正式迁移、启动 Host/Ollama 或提交 Git。真实浏览器、JWT、模型联调仍未完成。

