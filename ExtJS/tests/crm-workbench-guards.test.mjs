import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8')

console.log('>>> [ExtJS] 运行 CRM 线索工作台路由锁定、行级在途锁与幂等命令静态回归...')

// 用大括号配对截出函数体，避免正则跨函数误判（同 erp-oa-grid-guards.test.mjs）
function bodyOf(source, signature) {
  const start = source.indexOf(signature)
  assert.ok(start >= 0, `未找到函数：${signature}`)

  const open = source.indexOf('{', start)
  let depth = 0

  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') {
      depth++
    } else if (source[i] === '}') {
      depth--
      if (depth === 0) {
        return source.slice(open, i + 1)
      }
    }
  }

  throw new Error(`函数体未闭合：${signature}`)
}

const lead = read('hui/app/view/crm/Lead.js')

// 1. 路由锁定：只允许 Core CrmLeadAdminController 的六个端点，多一个 admin 前缀都算臆造
const adminUrls = [...lead.matchAll(/'admin\/[a-z][a-z-/]*'/g)].map((m) => m[0])

assert.deepEqual([...new Set(adminUrls)].sort(), [
  "'admin/crm/leads'",
  "'admin/crm/leads/'",
  "'admin/crm/leads/save'",
  "'admin/crm/owners/options'"
], 'CRM 页面只允许出现 admin/crm 前缀的列表/保存/负责人端点')
assert.match(lead, /'admin\/crm\/leads\/' \+ leadId \+ '\/activities'/, '跟进列表与登记必须拼在 leads/{id}/activities 上')
assert.match(lead, /'admin\/crm\/leads\/' \+ record\.get\('id'\)/, '编辑前重查详情必须走 leads/{id}')

// 2. 无未定业务入口：客户转换/合并/赢单未定，且 Core 没有删除端点
//    （只匹配真实入口标记——按钮 text 与行内链接，页面头部的边界说明注释不算入口）
assert.doesNotMatch(lead, /method: 'DELETE'/, 'Core 无删除端点，页面不得出现 DELETE')
assert.doesNotMatch(lead, /text: '[^']*(转客户|合并|赢单|商机)/, '客户转换/合并/赢单未定，不得建按钮入口')
assert.doesNotMatch(lead, /data-act="[^"]*"[^>]*>(转客户|合并|赢单|商机)/, '操作列不得出现未定业务的链接入口')
assert.doesNotMatch(lead, /Ext\.Msg\.confirm/, '无删除/状态流转就没有确认框；引入确认框时取消分支必须先于请求')

// 3. 登记跟进：行级在途锁早退、请求用已占用行 ID、finally 释放、commandId 指纹复用
const saveActivity = bodyOf(lead, 'function saveActivity(button)')

const guardPos = saveActivity.indexOf("if (actingLeadId === currentLead.get('id'))")
const occupyPos = saveActivity.indexOf("actingLeadId = currentLead.get('id')")
const requestPos = saveActivity.indexOf('Hui.util.Api.request')

assert.ok(guardPos >= 0, '登记跟进必须按线索 ID 挡在途重复提交')
assert.ok(occupyPos > guardPos, '在途锁占用必须写在早退守卫之后')
assert.ok(requestPos > occupyPos, '请求必须写在占用之后，且 URL 使用已占用的行')
assert.match(saveActivity, /url: 'admin\/crm\/leads\/' \+ actingLeadId \+ '\/activities'/,
  '登记跟进请求必须使用已占用的线索 ID')
assert.match(saveActivity, /\.finally\(function \(\) \{\s*actingLeadId = null;\s*\}\)/,
  '登记跟进无论成功失败都要释放在途锁')
assert.match(saveActivity, /if \(!pendingActivity\.commandId \|\| pendingActivity\.fingerprint !== fingerprint\)/,
  '同一提交的重试复用 commandId，内容/时间/版本变化时必须换新命令')
assert.match(saveActivity, /commandId: commandId,\s*expectedRevision: currentLead\.get\('revision'\)/,
  '登记跟进必须携带 commandId 与线索当前版本')
assert.match(saveActivity, /currentLead\.set\('revision', result\.leadRevision\)/,
  '登记成功后用服务端返回的 leadRevision 刷新线索版本')

// 4. 编辑保存：expectedRevision 只能来自编辑前重查的详情
const openEditor = bodyOf(lead, 'function openEditor(record)')

assert.match(openEditor, /loaded = \{id: isEdit \? record\.get\('id'\) : null, revision: null\}/,
  '编辑窗口必须先声明待回填的版本')
assert.match(openEditor, /loaded\.revision = dto\.revision/, '编辑前必须重查详情取最新 revision')
assert.match(openEditor, /payload\.expectedRevision = loaded\.revision/, '编辑保存必须携带 expectedRevision 条件更新')
assert.match(openEditor, /\.catch\(function \(error\) \{\s*win\.close\(\);/,
  '详情重查失败（404 等）必须关窗并提示，不能拿空表单保存')

// 5. 负责人选项走远程分页，不拉全量员工
const ownerStore = bodyOf(lead, 'function createOwnerOptionStore()')

assert.match(ownerStore, /pageSize: 20/, '负责人选项必须分页拉取')
assert.match(lead, /queryParam: 'keyword'/, '负责人远程搜索必须用 keyword 参数')
assert.match(lead, /forceSelection: true/, '负责人必须强制从候选选择，避免裸值落库')
assert.doesNotMatch(lead, /admin\/system\/employees/, '不得绕过 owners/options 拉全量员工')

// 6. 两张表都挂 hui-paging：加载序号守卫由 PagingBar.bindStore → GridCrud.guardLoad 统一安装
assert.equal((lead.match(/bbar: \{xtype: 'hui-paging'\}/g) || []).length, 2,
  '主表与跟进表都必须挂 hui-paging（含加载守卫）')

// 7. 契约桩 CRM 段与 Core 契约同形：六个路由、鉴权覆盖、业务 403 文案、版本与命令重放
const stub = read('mock/contract-stub.mjs')

assert.match(stub, /adminModuleRe = \/\^\\\/admin\\\/\([^)]*crm/,
  '契约桩必须把 admin/crm 纳入登录态鉴权')
assert.match(stub, /path === '\/admin\/crm\/leads' && req\.method === 'GET'/, '桩缺少线索分页')
assert.match(stub, /path === '\/admin\/crm\/leads\/save' && req\.method === 'POST'/, '桩缺少线索保存')
assert.match(stub, /path === '\/admin\/crm\/owners\/options' && req\.method === 'GET'/, '桩缺少负责人选项')
assert.equal(stub.split('/activities$/.test(path)').length - 1, 2,
  '桩的跟进列表与登记共用同一路径正则')
assert.match(stub, /return fail\(res, 404, '资源不存在。'\);\n            return send\(res, 200, crmLeadDto\(row\)\);/,
  '桩的详情未命中必须是 404 固定文案（SuccessOrNotFound），不是业务 403')
assert.match(stub, /线索不存在或已被修改，请刷新后重试。/, '桩必须保留版本冲突原文')
assert.match(stub, /同一跟进命令不能用于不同内容。/, '桩必须保留命令重放冲突原文')
assert.match(stub, /replay\.leadRevision !== body\.expectedRevision \+ 1/, '桩的重放判定必须与 Core 同参数比较')
assert.match(stub, /replayed: true/, '桩的重复命令必须回放原记录而不是新建')
assert.doesNotMatch(stub.slice(stub.indexOf('===== CRM 线索与跟进'), stub.indexOf('===== Workflow / OA')), /DELETE/,
  '桩的 CRM 段不得出现删除端点')

console.log('[PASS] ExtJS CRM 线索工作台路由锁定、行级在途锁与幂等命令静态回归通过')
