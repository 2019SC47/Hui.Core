const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

const read = relative => fs.readFileSync(path.join(__dirname, '..', relative), 'utf8')

const knowledgeApi = read('src/api/oa-knowledge.ts')
const knowledgePage = read('src/views/oa/knowledge/index.vue')
const routes = read('src/router/routes.ts')
// 契约以 Core 实际源码为准，避免前端自造端点/字段
const coreController = read('../Core/modules/OA/Hui.Core.OA.HttpApi/Controllers/OaKnowledgeController.cs')
const coreDtos = read('../Core/modules/OA/Hui.Core.OA.Application.Contracts/OaKnowledgeDtos.cs')
const coreService = read('../Core/modules/OA/Hui.Core.OA.Application/OaKnowledgeService.cs')
const coreProjectController = read('../Core/modules/OA/Hui.Core.OA.HttpApi/Controllers/OaCollaborationController.cs')
const coreProjectService = read('../Core/modules/OA/Hui.Core.OA.Application/OaCollaborationService.cs')

// ---------- 请求路径必须落在 Core 真实端点内 ----------

assert.match(coreController, /\[Route\("api\/v1\/oa\/knowledge-documents"\)\]/, 'Core 路由前缀变化，需重新对契约')

const apiUrls = [...new Set([...knowledgeApi.matchAll(/['`](\/oa\/[a-zA-Z/${}._-]*)['`]/g)].map(m => m[1]))].sort()
assert.deepEqual(apiUrls, [
  '/oa/knowledge-documents',
  '/oa/knowledge-documents/${id}',
  '/oa/knowledge-documents/${id}/versions',
  '/oa/projects'
], '知识文档接口出现契约外路径')

assert.match(knowledgeApi, /get\('\/oa\/knowledge-documents', query/, '缺文档列表接口')
assert.match(knowledgeApi, /get\(`\/oa\/knowledge-documents\/\$\{id\}`\)/, '缺文档详情接口')
assert.match(knowledgeApi, /post\('\/oa\/knowledge-documents', input\)/, '缺新建文档接口')
assert.match(knowledgeApi, /get\(`\/oa\/knowledge-documents\/\$\{id\}\/versions`, query/, '缺版本分页接口')
assert.match(knowledgeApi, /post\(`\/oa\/knowledge-documents\/\$\{id\}\/versions`, input\)/, '缺新增版本接口')

// 版本端点与控制器逐条对照（读方法、写方法各两条）
assert.equal((coreController.match(/\[HttpGet\]/g) || []).length, 1, 'Core 列表端点数量变化')
assert.match(coreController, /\[HttpGet\("\{id:guid\}"\)\]/, 'Core 缺详情端点')
assert.match(coreController, /\[HttpPost\]/, 'Core 缺新建文档端点')
assert.match(coreController, /\[HttpGet\("\{id:guid\}\/versions"\)\]/, 'Core 缺版本分页端点')
assert.match(coreController, /\[HttpPost\("\{id:guid\}\/versions"\)\]/, 'Core 缺新增版本端点')

// 契约里没有更新标题/删除/发布，前端不得出现
assert.doesNotMatch(knowledgeApi, /\bdel\(|\.put\(|\.delete\(/, 'oa-knowledge.ts 出现契约外方法')
assert.doesNotMatch(knowledgePage, /删除文档|删除版本|重命名|发布文档|归档|回滚|审批/, '出现 Core 未提供的能力入口')

// ---------- DTO 字段反向对照 ----------

for (const field of ['ProjectId', 'Title', 'CurrentVersionId', 'Visibility', 'Status', 'Revision', 'CreatedBy', 'CreatedAt', 'UpdatedBy', 'UpdatedAt']) {
  assert.ok(coreDtos.includes(`${field}`), `OaKnowledgeDocumentDto 缺字段 ${field}`)
}
for (const field of ['VersionNo', 'Content', 'Checksum', 'VersionNote']) {
  assert.ok(coreDtos.includes(field), `OaKnowledgeVersionDto 缺字段 ${field}`)
}
assert.match(knowledgeApi, /currentVersion\?: KnowledgeVersion \| null/, '文档详情缺 currentVersion（服务端仅详情返回当前版本）')
assert.match(knowledgeApi, /versionNo: number/, '版本 DTO 缺 versionNo')
assert.match(knowledgeApi, /checksum: string/, '版本 DTO 缺 checksum')

// 可见范围：服务端只接受 TEAM，前端不得提供假选项
assert.match(coreService, /visibility != TeamVisibility\) throw new UserFriendlyException\("当前只支持 TEAM 可见范围。"\)/, '服务端可见范围白名单变化')
assert.match(knowledgeApi, /export type KnowledgeVisibility = 'TEAM'/, '可见范围类型应收窄为 TEAM')
assert.match(knowledgePage, /visibility: 'TEAM'/, '新建文档应固定提交 TEAM')
assert.match(knowledgePage, /后端当前只支持团队可见/, '页面需说明可见范围只有团队可见')
assert.doesNotMatch(knowledgePage, /PUBLIC|ORG|PRIVATE/, '页面出现服务端不支持的可见范围取值')
assert.equal((knowledgePage.match(/label="可见范围"/g) || []).length, 3, '可见范围应只在列表列、详情、新建说明三处展示')
assert.doesNotMatch(knowledgePage, /visibilityOptions|form\.visibility|createForm\.visibility/, '可见范围不得做成可选控件')

// 状态：Core 只写 DRAFT
assert.match(coreService, /private const string DraftStatus = "DRAFT"/, '服务端草稿常量变化')
assert.match(knowledgePage, /status === 'DRAFT' \? '草稿' : status/, '状态文案需保留原始值兜底')
assert.equal((knowledgePage.match(/<el-option label="草稿" value="DRAFT" \/>/g) || []).length, 1, '状态筛选只应有草稿一项')
assert.doesNotMatch(knowledgePage, /PUBLISHED|APPROVED|ARCHIVED/, '页面出现服务端不会产生的状态')

// ---------- 修订号与冲突处理 ----------

assert.match(coreService, /x\.Revision == input\.ExpectedRevision/, '服务端条件更新字段变化')
assert.match(knowledgePage, /const expectedRevision = current\.revision/, '新增版本必须取详情回查的修订号')
assert.match(knowledgePage, /expectedRevision,/, '提交时需携带 expectedRevision')
assert.doesNotMatch(knowledgePage, /expectedRevision: versionForm/, '修订号不得来自表单输入')
assert.match(
  knowledgePage,
  /versionError\.value = '版本未保存，请核对下方最新修订号后重新提交'[\s\S]{0,120}await loadDetail\(documentId\)/,
  '修订冲突后应重新拉详情，不能只弹提示'
)

// ---------- 失败态与并发守卫 ----------

const listSection = knowledgePage.slice(
  knowledgePage.indexOf('async function loadDocuments'),
  knowledgePage.indexOf('function handlePageChange')
)
assert.match(listSection, /loadError\.value = true/, '列表失败需置错误态')
assert.match(listSection, /documents\.value = \[\]/, '列表失败需清空行，不能冒充空数据')
assert.equal((listSection.match(/if \(ticket !== documentsTicket\) return/g) || []).length, 2, '列表需丢弃迟到响应')

const detailSection = knowledgePage.slice(
  knowledgePage.indexOf('async function loadDetail'),
  knowledgePage.indexOf('async function loadVersions')
)
assert.match(detailSection, /=== 404/, '详情需区分 404 与其他失败')
assert.equal((detailSection.match(/if \(ticket !== detailTicket\) return/g) || []).length, 2, '详情需丢弃迟到响应')

const versionSection = knowledgePage.slice(
  knowledgePage.indexOf('async function loadVersions'),
  knowledgePage.indexOf('function handleVersionPageChange')
)
assert.match(versionSection, /versionsError\.value = true/, '版本列表失败需置错误态')
assert.equal((versionSection.match(/if \(ticket !== versionsTicket\) return/g) || []).length, 2, '版本列表需丢弃迟到响应')

assert.match(knowledgePage, /<ErrorState v-if="loadError" @retry="loadDocuments" \/>/, '列表错误态需可重试')
assert.match(knowledgePage, /<ErrorState v-if="versionsError" @retry="loadVersions" \/>/, '版本错误态需可重试')
assert.match(knowledgePage, /<ErrorState v-if="detailFailed"[\s\S]{0,80}@retry="reloadDetail"/, '详情失败需可重试')
assert.match(knowledgePage, /v-else-if="detailNotFound"/, '404 需单独走空态')
assert.equal((knowledgePage.match(/detailNotFound[\s\S]{0,40}@retry/g) || []).length, 0, '404 不应给重试按钮')

// 保存按钮在途锁，finally 解锁
const submitSection = knowledgePage.slice(knowledgePage.indexOf('async function submitVersion'))
assert.match(submitSection, /savingVersion\.value = true[\s\S]*finally \{\s*savingVersion\.value = false/, '新增版本需在途锁并在 finally 解锁')
assert.match(knowledgePage, /:loading="savingVersion"/, '保存按钮需绑定在途状态')
assert.match(knowledgePage, /:loading="creating"/, '创建按钮需绑定在途状态')

// 正文空值前端先拦，避免把服务端的 403 当正常流程
assert.match(knowledgePage, /if \(!versionForm\.content\.trim\(\)\)/, '空正文需前端先拦')

// ---------- 项目候选复用真实端点（与知识文档同可见口径） ----------

assert.match(coreProjectController, /\[Route\("api\/v1\/oa\/projects"\)\]/, '项目候选端点不存在')
assert.match(coreProjectService, /member\.UserId == userId/, '项目列表未按成员过滤，与知识文档可见口径不一致')
assert.match(knowledgeApi, /get\('\/oa\/projects'/, '项目候选应复用真实项目端点')

// ---------- 路由登记 ----------

assert.match(routes, /path: 'oa\/knowledge-documents'/, '缺知识文档本地路由')
assert.match(
  routes,
  /path: 'oa\/knowledge-documents',[\s\S]{0,400}hidden: true/,
  '知识文档入口在菜单 seed 前应为隐藏路由'
)
assert.match(
  routes,
  /component: \(\) => import\('@\/views\/oa\/knowledge\/index\.vue'\)/,
  '路由未指向知识文档页面'
)

console.log('oa-knowledge-consumer: all assertions passed')
