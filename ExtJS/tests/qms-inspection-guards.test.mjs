import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')

console.log('>>> [ExtJS] 运行 QMS 检验基础维护消费契约回归...')

const itemSource = read('hui/app/view/qms/InspectionItem.js')
const planSource = read('hui/app/view/qms/InspectionPlan.js')

//#region 检验项目页
assert.match(itemSource, /Ext\.define\('Hui\.view\.qms\.InspectionItem'/, '检验项目页类名必须与菜单组件一致')
assert.match(itemSource, /absUrl\('admin\/qms\/inspection-items'\)/, '列表必须走 QMS 检验项目分页端点')
assert.match(itemSource, /url: 'admin\/qms\/inspection-items\/save'/, '保存必须走 QMS 检验项目保存端点')

const itemUrls = (itemSource.match(/'admin\/[^']+'/g) || []).map((value) => value.slice(1, -1))
assert.deepEqual(
  [...new Set(itemUrls)].sort(),
  ['admin/qms/inspection-items', 'admin/qms/inspection-items/save'],
  '项目页不得调用其他域接口或臆造端点'
)
assert.ok(!/method: 'DELETE'/.test(itemSource), 'Core 没有项目删除端点，页面不得发 DELETE')
assert.match(itemSource, /expectedRevision: record \? record\.get\('revision'\) : null/,
  '编辑必须携带列表行的 revision 做条件更新，新增不带')
assert.match(itemSource, /'qualitative'[\s\S]*'quantitative'/, '检验类型只允许定性与定量两种')
assert.ok(!/value: 'measured'|value: 'boolean'/.test(itemSource), '不得自造检验类型')
assert.match(itemSource, /type === 'quantitative' && !unit \? '定量项目必须填写单位' : ''/,
  '定量项目必须在前端先校验单位')
assert.match(itemSource, /measurementType: values\.measurementType/, '字段名必须是服务端 DTO 的 measurementType')
assert.match(itemSource, /if \(actingId\) \{[\s\S]*return;[\s\S]*actingId = record \? record\.get\('id'\) : 'new'/,
  '保存必须有在途锁，重复提交直接返回')
assert.match(itemSource, /\.finally\(function \(\) \{\s*actingId = null;/, '在途锁必须在 finally 释放')
assert.match(itemSource, /delete store\.proxy\.extraParams\.enabled;[\s\S]*if \(search\.enabled !== ''\)/,
  '未选状态时不得把空串发给可空 bool 参数')
assert.ok(!/crm|partner|erp\//.test(itemUrls.join(' ')), '项目页不得借用其他产品线接口兜底')
//#endregion

//#region 检验方案页
assert.match(planSource, /Ext\.define\('Hui\.view\.qms\.InspectionPlan'/, '检验方案页类名必须与菜单组件一致')
assert.match(planSource, /absUrl\('admin\/qms\/inspection-plans'\)/, '列表必须走方案分页端点')
assert.match(planSource, /url: 'admin\/qms\/inspection-plans\/' \+ record\.get\('id'\)/,
  '编辑必须回查方案详情，不能拿列表投影当明细')
assert.match(planSource, /url: 'admin\/qms\/inspection-plans\/save'/, '保存必须走方案保存端点')
assert.ok(!/method: 'DELETE'/.test(planSource), 'Core 没有方案删除端点，页面不得发 DELETE')

const planUrls = (planSource.match(/'admin\/[^']+'/g) || []).map((value) => value.slice(1, -1))
assert.deepEqual(
  [...new Set(planUrls)].sort(),
  [
    'admin/qms/inspection-items',
    'admin/qms/inspection-plans',
    'admin/qms/inspection-plans/',
    'admin/qms/inspection-plans/save'
  ],
  '方案页只允许项目候选、方案列表/详情/保存四类路径'
)
assert.ok(!planUrls.some((url) => /results|tasks|accept|release|judge|iqc/i.test(url)),
  'IQC 任务/结果/放行后端未交付，页面不得自造入口或端点')

// 连续点不同方案时，旧详情响应不能覆盖最后一次打开的弹窗
assert.match(planSource, /token = \+\+detailToken;/)
assert.equal((planSource.match(/token !== detailToken/g) || []).length, 2,
  '详情成功与失败分支都必须丢弃过期响应')

const openEditorBody = planSource.slice(
  planSource.indexOf('function openEditor(record)'),
  planSource.indexOf('function buildWindow(detail, lines)')
)
assert.ok(
  openEditorBody.indexOf('token !== detailToken') < openEditorBody.indexOf('buildWindow(detail, detail.lines || [])'),
  '过期详情不得打开弹窗'
)
assert.ok(openEditorBody.indexOf('token !== detailToken') > 0, '详情回调必须先校验序号')

assert.match(planSource, /expectedRevision: detail \? detail\.revision : null/,
  '方案编辑必须携带详情实查的 revision')
assert.match(planSource, /lines: rows/, '保存必须提交完整行数组')
assert.match(planSource, /inspectionItemId: itemId,[\s\S]*acceptanceCriteria: criteria,[\s\S]*isRequired: line\.get\('isRequired'\) !== false/,
  '行字段必须与服务端 SaveInspectionPlanLineInput 一致')
assert.match(planSource, /MAX_LINES = 500/, '客户端上限与服务端 MaxLength(500) 对齐')
assert.match(planSource, /if \(seen\[itemId\]\)/, '同一项目不得在方案内重复')
assert.match(planSource, /if \(!itemId \|\| !criteria\)/, '未选项目或验收标准空白必须先挡')
assert.match(planSource, /if \(editing && editing\.editing\) \{\s*editing\.completeEdit\(\);/, '保存前必须结束单元格编辑')
assert.match(planSource, /extraParams: \{enabled: 'true'\}/, '项目候选只列启用项，服务端拒绝引用停用项目')
assert.match(planSource, /xtype: 'checkcolumn', text: '必检'/, '必检列必须可编辑并写回 isRequired')
//#endregion

console.log('QMS 检验基础维护消费契约断言全部通过')
