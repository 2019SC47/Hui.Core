import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const source = fs.readFileSync(path.join(root, 'hui/app/view/servicedesk/ServiceRequest.js'), 'utf8')

console.log('>>> [ExtJS] 运行服务台工单工作台消费契约回归...')

//#region 端点与产品边界
assert.match(source, /Ext\.define\('Hui\.view\.servicedesk\.ServiceRequest'/, '类名必须与菜单组件 servicedesk/ServiceRequest 对应')
assert.match(source, /absUrl\('admin\/service-desk\/requests'\)/, '列表必须走管理端工单分页端点')
assert.match(source, /url: 'admin\/service-desk\/requests\/' \+ id/, '详情必须按工单 ID 实查')
assert.match(source, /absUrl\('admin\/service-desk\/requests\/' \+ id \+ '\/notes'\)/, '处理记录必须走单工单 notes 端点')
assert.match(source, /absUrl\('admin\/service-desk\/handlers\/options'\)/, '处理人候选必须走 handlers/options')
assert.match(source, /url: 'admin\/service-desk\/requests\/' \+ detail\.id \+ '\/assign'/, '指派端点必须与后端一致')
assert.match(source, /url: 'admin\/service-desk\/requests\/' \+ detail\.id \+ '\/notes'/, '登记处理端点必须与后端一致')

const urls = (source.match(/'admin\/[^']+'/g) || []).map((value) => value.slice(1, -1))
const allowed = [
  'admin/service-desk/requests',
  'admin/service-desk/requests/',
  'admin/service-desk/requests/00000000-0000-0000-0000-000000000000/notes',
  'admin/service-desk/handlers/options'
]
assert.deepEqual([...new Set(urls)].sort(), allowed.sort(), '不得调用其他产品线接口或臆造端点')
assert.ok(!/\bcmdb|sla|approval|workflow\b/i.test(urls.join(' ')), 'SLA/审批/外部工单未交付，不得自造路径')
assert.ok(!/method: 'DELETE'/.test(source), '后端无删除端点，页面不得发 DELETE')
assert.ok(!/text: '(关闭|完成|确认解决)'/.test(source), '后端没有关闭/申请人确认，页面不得提供关闭入口')
//#endregion

//#region 状态机
assert.match(source, /STATUS_TEXT = \{OPEN: '待指派', ASSIGNED: '已指派', PROCESSING: '处理中'\}/,
  '状态枚举必须与 ServiceDeskStatuses 一致')
assert.ok(!/CLOSED|RESOLVED|CANCELLED/.test(source), '不得显示后端未定义的状态')
assert.match(source, /handleBtn\.setDisabled\(detail\.status === 'OPEN'\)/, 'OPEN 时登记处理必须先禁用')
assert.match(source, /if \(detail\.status === 'OPEN'\) \{\s*Ext\.toast\('请先指派处理人'\)/, '提交前再次确认状态，与服务端拒绝口径一致')
//#endregion

//#region 命令幂等与版本
assert.match(source, /function newCommandId\(\)/, '命令 ID 必须由前端生成')
assert.ok(!/commandId: newCommandId\(\)/.test(source), '命令 ID 必须在弹窗打开时生成，重试复用同一个，不能每次提交重新生成')
assert.match(source, /var commandId = newCommandId\(\)/, '每次打开弹窗生成一个命令 ID')
assert.match(source, /commandId: commandId,/, '两个命令都必须带同一个命令 ID')
assert.equal((source.match(/expectedRevision: detail\.revision/g) || []).length, 2,
  '指派与登记处理都必须使用详情实查的 revision')
assert.ok(!/expectedRevision: currentDetail\.revision/.test(source), '不能用列表行或旧详情版本提交条件更新')
const assignFreshAt = source.indexOf("+ currentDetail.id}).then(function (detail) {")
assert.ok(assignFreshAt > 0, '指派前必须重新实查详情拿最新版本与状态')
assert.ok(source.indexOf('buildAssignWindow(detail)', assignFreshAt) > 0, '实查成功后必须用最新详情打开指派弹窗')
assert.match(source, /result\.replayed \? '该指派已提交过，结果已重放'/, '重放结果必须如实提示')
assert.match(source, /result\.replayed \? '该处理记录已提交过，结果已重放'/, '登记处理重放同样要提示')
assert.match(source, /失败保留 commandId/, '失败重试必须复用命令 ID 才能被服务端重放识别')
assert.match(source, /if [!a-zA-Z ]*\(!basic\.isValid\(\) \|\| inFlight\)/, '重复提交必须挡在请求前')
//#endregion

//#region 迟到响应与刷新
assert.match(source, /token = \+\+detailToken;/)
assert.equal((source.match(/token !== detailToken/g) || []).length, 2, '详情成功与失败分支都必须丢弃过期响应')
assert.match(source, /notesStore\.getProxy\(\)\.setUrl\([\s\S]*id \+ '\/notes'\)/, '切换工单必须把处理记录代理指向当前工单')
assert.match(source, /function refreshAfterCommand\(\) \{\s*ReloadGrid\(\);[\s\S]*loadDetail\(currentDetail\.id\)/, '命令成功后必须同时刷新列表与详情')
assert.match(source, /if \(search\.status\) \{[\s\S]*extraParams\.status = search\.status;/, '状态为空时不得发送空串参数')
//#endregion

console.log('服务台工单工作台消费契约断言全部通过')
