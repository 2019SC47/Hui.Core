// 教学班页冒烟（P4.56）：逐条对齐 SchoolTeachingAdminService 的 classes 段契约。
const base = `http://localhost:${process.argv[2] || 5001}/api/v1`;
let pass = 0, fail = 0;

function ok(label, cond, extra) {
    if (cond) { pass++; }
    else { fail++; console.log('FAIL  ' + label + (extra === undefined ? '' : ' :: ' + JSON.stringify(extra))); }
}

async function req(path, {method = 'GET', body, token} = {}) {
    const res = await fetch(base + path, {
        method,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? {Authorization: 'Bearer ' + token} : {})
        },
        ...(body ? {body: JSON.stringify(body)} : {})
    });
    const json = await res.json().catch(() => null);
    return {status: res.status, json};
}

const ticket = await req('/internal/auth/prepare', {method: 'POST', body: {account: 'hui'}});
const prepared = ticket.json && ticket.json.data;
const login = await req('/internal/auth/login', {
    method: 'POST',
    body: {loginTicket: prepared && prepared.loginTicket, account: 'hui', password: 'x'}
});
const token = login.json && login.json.data && login.json.data.accessToken;
ok('登录取到 token', !!token, login.json);

const T = (path, opts) => req(path, {...opts, token});
const save = (body) => T('/admin/school/teaching/classes/save', {method: 'POST', body});
const biz = (r) => r.status === 403 && r.json && r.json.message;
const bad = (r) => r.status === 400;

// ---------- list ----------
const all = await T('/admin/school/teaching/classes?pageSize=50&pageIndex=1');
ok('list 200', all.status === 200, all.json);
const items = all.json.data.items;
ok('list 种子 5 行', items.length === 5, items.length);
ok('list CreatedAt 倒序', items[0].id === 'sch-tc-1' && items[4].id === 'sch-tc-5', items.map((x) => x.id));
ok('投影字段齐', ['id', 'schoolId', 'termId', 'offeringId', 'teacherId', 'code', 'name', 'capacity', 'status',
    'createdAt', 'updatedAt'].every((k) => k in items[0]), Object.keys(items[0]));

const bySchool = await T('/admin/school/teaching/classes?pageSize=50&schoolId=sch-2');
ok('list 按学校过滤', bySchool.json.data.items.length === 1 && bySchool.json.data.items[0].id === 'sch-tc-5');
const byTerm = await T('/admin/school/teaching/classes?pageSize=50&schoolId=sch-1&termId=sch-trm-1');
ok('list 按学期过滤', byTerm.json.data.items.length === 3, byTerm.json.data.items.map((x) => x.id));
const byOffering = await T('/admin/school/teaching/classes?pageSize=50&offeringId=sch-off-1');
ok('list 按开课计划过滤', byOffering.json.data.items.length === 2);
const byTeacher = await T('/admin/school/teaching/classes?pageSize=50&teacherId=sch-tch-1');
ok('list 按教师过滤', byTeacher.json.data.items.length === 2);
const byStatus = await T('/admin/school/teaching/classes?pageSize=50&status=' + encodeURIComponent(' active '));
ok('list 状态 trim+大写', byStatus.json.data.items.length === 4, byStatus.json.data.items.map((x) => x.status));
const byKeywordCode = await T('/admin/school/teaching/classes?pageSize=50&keyword=TC-20251-0');
ok('list keyword 命中编码', byKeywordCode.json.data.items.length === 3, byKeywordCode.json.data.items.length);
const byKeywordName = await T('/admin/school/teaching/classes?pageSize=50&keyword=' + encodeURIComponent('班'));
ok('list keyword 命中名称', byKeywordName.json.data.items.length === 5, byKeywordName.json.data.items.length);
const noAuth = await req('/admin/school/teaching/classes');
ok('未登录 401', noAuth.status === 401, noAuth.json);

// ---------- save 400 ----------
const full = {schoolId: 'sch-1', termId: 'sch-trm-1', offeringId: 'sch-off-1', teacherId: 'sch-tch-1',
    code: 'SMOKE-TC-A', name: '冒烟教学班A', capacity: 40, status: 'active'};

ok('缺 code 400', bad(await T('/admin/school/teaching/classes/save', {method: 'POST',
    body: {...full, code: ''}})));
ok('code 超 50 400', bad(await save({...full, code: 'X'.repeat(51)})));
ok('缺 name 400', bad(await save({...full, name: ''})));
ok('name 超 150 400', bad(await save({...full, name: 'Y'.repeat(151)})));
ok('capacity 负数 400', bad(await save({...full, capacity: -1})));
ok('capacity 超 10000 400', bad(await save({...full, capacity: 10001})));
ok('status 空串 400', bad(await save({...full, status: ''})));
ok('status 超 20 400', bad(await save({...full, status: 'Z'.repeat(21)})));

// ---------- save 403 顺序 ----------
const missingOffering = await save({...full, offeringId: 'no-such-offering'});
ok('开课计划不存在 → 开课计划文案', biz(missingOffering) === '开课计划不存在或与学校、学期不一致。', biz(missingOffering));
// SaveClassAsync 不校验学校：学校错也命中开课计划那条
const wrongSchool = await save({...full, schoolId: 'no-such-school', offeringId: 'sch-off-1'});
ok('学校错仍命中开课计划文案', biz(wrongSchool) === '开课计划不存在或与学校、学期不一致。', biz(wrongSchool));
// 学期与开课计划不自洽（sch-off-1 属 sch-trm-1，这里填 sch-trm-2）
const termMismatch = await save({...full, termId: 'sch-trm-2'});
ok('开课计划学期不一致被拒', biz(termMismatch) === '开课计划不存在或与学校、学期不一致。', biz(termMismatch));
// 教师停用（sch-tch-4 属 sch-2 且 enabled=false）
const disabledTeacher = await save({...full, teacherId: 'sch-tch-4'});
ok('停用教师被拒', biz(disabledTeacher) === '任课教师不存在、已停用或不属于当前学校。', biz(disabledTeacher));
// 教师跨校：sch-2 的开课计划配 sch-1 的教师
const crossTeacher = await save({schoolId: 'sch-2', termId: 'sch-trm-4', offeringId: 'sch-off-5',
    teacherId: 'sch-tch-1', code: 'SMOKE-TC-X1', name: '冒烟跨校教师', capacity: 10, status: 'ACTIVE'});
ok('跨校教师被拒', biz(crossTeacher) === '任课教师不存在、已停用或不属于当前学校。', biz(crossTeacher));
// 容量：sch-off-1 容量 120
const overCapacity = await save({...full, capacity: 121});
ok('容量超开课计划被拒', biz(overCapacity) === '教学班容量不能大于开课计划容量。', biz(overCapacity));
// 容量 0 表示不限，开课计划容量>0 时 0 合法
const zeroCapacity = await save({...full, code: 'SMOKE-TC-Z', capacity: 0});
ok('容量 0 合法（0 为不限）', zeroCapacity.status === 200, biz(zeroCapacity));
// 纯空白 code / status 漏过 [Required] 后撞 NormalizeCode
const blankCode = await save({...full, code: '   '});
ok('纯空白编码 → 编码不能为空', biz(blankCode) === '编码不能为空。', biz(blankCode));
const blankStatus = await save({...full, code: 'SMOKE-TC-B', status: '   '});
ok('纯空白状态 → 编码不能为空', biz(blankStatus) === '编码不能为空。', biz(blankStatus));
// 同学期 dup（sch-tc-1 用 TC-20251-01，同 sch-1 + sch-trm-1）
const dupCode = await save({...full, code: 'tc-20251-01'});
ok('同学期编码重复被拒（大小写不敏感）', biz(dupCode) === '当前学期下教学班编码已存在。', biz(dupCode));
// 跨学期同编码合法
const otherTermSameCode = await save({schoolId: 'sch-1', termId: 'sch-trm-2', offeringId: 'sch-off-3',
    teacherId: 'sch-tch-1', code: 'TC-20251-01', name: '冒烟跨学期同编码', capacity: 10, status: 'ACTIVE'});
ok('跨学期同编码合法', otherTermSameCode.status === 200, biz(otherTermSameCode));
// 纯空白 name
const blankName = await save({...full, code: 'SMOKE-TC-C', name: '   '});
ok('纯空白名称 → 教学班名称不能为空', biz(blankName) === '教学班名称不能为空。', biz(blankName));
// 编辑不存在
const editMissing = await save({...full, id: 'no-such-class', code: 'SMOKE-TC-D'});
ok('编辑不存在 → 教学班不存在', biz(editMissing) === '教学班不存在。', biz(editMissing));

// ---------- happy + 归一 ----------
const created = await save({...full, code: '  smoke-tc-h  ', name: '  冒烟教学班H  ', teacherId: 'sch-tch-2'});
ok('新增 200 返回 id', created.status === 200 && typeof created.json.data === 'string', created.json);
const createdId = created.json.data;
const afterCreate = await T('/admin/school/teaching/classes?pageSize=50&keyword=SMOKE-TC-H');
const row = afterCreate.json.data.items[0];
ok('编码转大写并 trim', row && row.code === 'SMOKE-TC-H', row);
ok('名称只 trim 不转大写', row && row.name === '冒烟教学班H', row && row.name);
ok('状态转大写', row && row.status === 'ACTIVE', row && row.status);
ok('新建 createdAt 有值且 updatedAt 为空', row && !!row.createdAt && row.updatedAt === null, row);

// 编辑：改名称、容量回到 50，updatedAt 落值，createdAt 不变
const edited = await save({...full, id: createdId, code: 'SMOKE-TC-H', name: '冒烟教学班H改', capacity: 50});
ok('编辑 200', edited.status === 200, biz(edited));
const afterEdit = await T('/admin/school/teaching/classes?pageSize=50&keyword=SMOKE-TC-H');
const row2 = afterEdit.json.data.items[0];
ok('编辑后名称更新', row2.name === '冒烟教学班H改', row2.name);
ok('编辑保留 createdAt 且写 updatedAt', row2.createdAt === row.createdAt && !!row2.updatedAt, row2);
// 编辑时改同学期已有编码（撞 TC-20251-01）
const editDup = await save({...full, id: createdId, code: 'TC-20251-02'});
ok('编辑撞他人编码被拒', biz(editDup) === '当前学期下教学班编码已存在。', biz(editDup));

// ---------- delete ----------
const delSchedule = await T('/admin/school/teaching/classes/' + 'sch-tc-2', {method: 'DELETE'});
ok('有课表不能删', biz(delSchedule) === '教学班已有课表或选课记录，不能删除。', biz(delSchedule));
const delEnroll = await T('/admin/school/teaching/classes/' + 'sch-tc-1', {method: 'DELETE'});
ok('有选课记录不能删', biz(delEnroll) === '教学班已有课表或选课记录，不能删除。', biz(delEnroll));
const delMissing = await T('/admin/school/teaching/classes/no-such-class', {method: 'DELETE'});
ok('删除未命中 200 空操作', delMissing.status === 200, delMissing.json);
const delOk = await T('/admin/school/teaching/classes/' + createdId, {method: 'DELETE'});
ok('删除干净行 200', delOk.status === 200, biz(delOk));
const delOther = await T('/admin/school/teaching/classes/' + otherTermSameCode.json.data, {method: 'DELETE'});
ok('清理跨学期测试行', delOther.status === 200, biz(delOther));
const zeroCapacityId = zeroCapacity.json.data;
ok('清理容量 0 测试行', (await T('/admin/school/teaching/classes/' + zeroCapacityId, {method: 'DELETE'})).status === 200);

const finalList = await T('/admin/school/teaching/classes?pageSize=50');
ok('测试行清理后回落 5 行种子', finalList.json.data.items.length === 5, finalList.json.data.items.map((x) => x.id));

// ---------- 菜单与权限镜像 ----------
const tree = await T('/admin/system/menus/my-tree?businessSystemCode=school');
const flat = JSON.stringify(tree.json);
ok('my-tree 出 TeachingClass 组件', flat.includes('school/teaching/TeachingClass'), undefined);
const catalog = await T('/admin/system/menus/permission-catalog?businessSystemCode=school');
ok('catalog 含 school.teaching.class', JSON.stringify(catalog.json).includes('school.teaching.class'), undefined);

console.log(`\nPASS=${pass} FAIL=${fail}`);
process.exit(fail ? 1 : 0);
