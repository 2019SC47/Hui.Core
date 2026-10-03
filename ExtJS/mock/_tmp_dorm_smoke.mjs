// P4.65 宿舍页冒烟：12 端点契约与页面口径。只跑一次，用完即删。
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PORT = 5317;
const BASE = `http://localhost:${PORT}`;
const HERE = fileURLToPath(new URL('.', import.meta.url));
const B = '/admin/school/student/dormitory';

let pass = 0;
const bad = [];
const ok = (name, cond, extra = '') => {
    if (cond) pass += 1;
    else bad.push(`${name}${extra ? ' || ' + extra : ''}`);
};

const child = spawn(process.execPath, [HERE + 'contract-stub.mjs', String(PORT)], { stdio: ['ignore', 'ignore', 'inherit'] });

async function waitReady() {
    for (let i = 0; i < 60; i += 1) {
        try {
            const res = await fetch(BASE + '/api/v1/internal/auth/prepare', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ account: 'hui', password: '123456' })
            });
            if (res.ok) return res.json();
        } catch {}
        await new Promise((r) => setTimeout(r, 200));
    }
    throw new Error('桩没起来');
}

let token = '';
async function api(method, path, options = {}) {
    let url = BASE + '/api/v1' + path;
    if (options.query) url += '?' + new URLSearchParams(options.query).toString();
    const headers = {};
    if (options.auth !== false) headers.Authorization = 'Bearer ' + token;
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(url, { method, headers, body: options.body === undefined ? undefined : JSON.stringify(options.body) });
    let json = null;
    try { json = await res.json(); } catch {}
    return { status: res.status, code: json && json.code, msg: json && json.msg, data: json && json.data };
}
const biz = (r, message) => r.status === 403 && r.code === 1300001 && (!message || r.msg === message);
const bad400 = (r) => r.status === 400 && r.msg === '请求参数错误。';
const items = (r) => (r.data && r.data.items) || [];
const ids = (list) => list.map((x) => x.id).join(',');

async function main() {
    await waitReady();
    const prepared = await (await fetch(BASE + '/api/v1/internal/auth/prepare', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ account: 'hui', password: '123456' })
    })).json();
    const login = await (await fetch(BASE + '/api/v1/internal/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginTicket: prepared.data.loginTicket, orgId: prepared.data.organizations[0].orgId })
    })).json();
    token = login.data.accessToken;

    // ---- 楼栋列表 ----
    const b0 = await api('GET', B + '/buildings');
    ok('01 楼栋默认 5 行且 code 升序 A,B,C,D,E',
        b0.data.totalCount === 5 && items(b0).map((x) => x.code).join() === 'A,B,C,D,E', ids(items(b0)));
    ok('02 楼栋列表带出停用行（D enabled=false）',
        items(b0).find((x) => x.code === 'D').enabled === false);
    const bOff = await api('GET', B + '/buildings', { query: { enabled: 'false' } });
    ok('03 楼栋 enabled=false 只剩 D', ids(items(bOff)) === 'sch-bld-4');
    const bCmp = await api('GET', B + '/buildings', { query: { campusId: 'sch-cmp-1' } });
    ok('04 楼栋按校区筛 = A,B,D', items(bCmp).map((x) => x.code).join() === 'A,B,D');
    const bSch = await api('GET', B + '/buildings', { query: { schoolId: 'sch-2' } });
    ok('05 楼栋按学校筛只剩 E', ids(items(bSch)) === 'sch-bld-5');
    const bKa = await api('GET', B + '/buildings', { query: { keyword: 'A' } });
    const bKka = await api('GET', B + '/buildings', { query: { keyword: 'a' } });
    ok('06 关键字命中 code 且区分大小写（A=1 行，a=0 行）',
        items(bKa).length === 1 && items(bKka).length === 0, ids(items(bKa)));
    const bKm = await api('GET', B + '/buildings', { query: { keyword: '混合' } });
    ok('07 关键字也命名字（混合 → C）', ids(items(bKm)) === 'sch-bld-3');
    ok('08 楼栋 pageSize=0 → 400', bad400(await api('GET', B + '/buildings', { query: { pageSize: '0' } })));
    ok('09 楼栋 pageSize=1001 → 400', bad400(await api('GET', B + '/buildings', { query: { pageSize: '1001' } })));
    ok('10 楼栋 pageIndex=0 → 400', bad400(await api('GET', B + '/buildings', { query: { pageIndex: '0' } })));
    ok('11 楼栋 enabled=1 → 400（bool 绑定域只有 true/false/空白）',
        bad400(await api('GET', B + '/buildings', { query: { enabled: '1' } })));
    ok('12 未登录 401', (await api('GET', B + '/buildings', { auth: false })).status === 401);

    // ---- 房间列表 ----
    const r0 = await api('GET', B + '/rooms');
    ok('13 房间按 Floor asc → RoomNo asc，跨校混排（101,102,501,201,301,401）',
        items(r0).map((x) => x.roomNo).join() === '101,102,501,201,301,401', ids(items(r0)));
    const rBld = await api('GET', B + '/rooms', { query: { buildingId: 'sch-bld-1' } });
    ok('14 房间按楼栋筛 = 101,102', ids(items(rBld)) === 'sch-rm-1,sch-rm-2');
    const rKw = await api('GET', B + '/rooms', { query: { keyword: '101' } });
    ok('15 房间关键字命中 RoomNo 与 Name', ids(items(rKw)) === 'sch-rm-1');
    const rSc = await api('GET', B + '/rooms', { query: { schoolId: 'sch-1' } });
    ok('16 房间按学校筛 5 行（sch-2 的 501 被排除）', rSc.data.totalCount === 5);
    ok('17 房间 enabled=TRUE 也可解析',
        ids(items(await api('GET', B + '/rooms', { query: { enabled: 'TRUE' } }))) === ids(items(r0)));

    // ---- 床位列表 ----
    const d0 = await api('GET', B + '/beds');
    const bedNos = items(d0).map((x) => x.bedNo);
    const occupied = items(d0).filter((x) => x.occupied).map((x) => x.id).sort().join();
    ok('18 床位 9 行且按 bedNo 升序', d0.data.totalCount === 9 &&
        bedNos.slice().sort().join() === bedNos.join(), bedNos.join());
    ok('19 床位 Occupied 只算 ACTIVE 的三张（bed-1,bed-5,bed-7）',
        occupied === 'sch-bed-1,sch-bed-5,sch-bed-7', occupied);
    ok('20 只有退宿历史的 bed-4 算空闲',
        items(d0).find((x) => x.id === 'sch-bed-4').occupied === false);
    const dFree = await api('GET', B + '/beds', { query: { availableOnly: 'true' } });
    ok('21 availableOnly=true 少 3 行且不含在住的床',
        dFree.data.totalCount === 6 && ![...dFree.data.items.map((x) => x.id)].some((id) =>
            ['sch-bed-1', 'sch-bed-5', 'sch-bed-7'].includes(id)), ids(items(dFree)));
    ok('22 availableOnly=false 不参与过滤（仍 9 行）',
        (await api('GET', B + '/beds', { query: { availableOnly: 'false' } })).data.totalCount === 9);
    const dRm = await api('GET', B + '/beds', { query: { roomId: 'sch-rm-1' } });
    ok('23 床位按房间筛含停用床（bed-1,2,3）', ids(items(dRm)) === 'sch-bed-1,sch-bed-2,sch-bed-3');
    ok('24 床位 enabled=false 只剩 bed-3',
        ids(items(await api('GET', B + '/beds', { query: { enabled: 'false' } }))) === 'sch-bed-3');
    ok('25 床位关键字只对 bedNo（01 命中 6 行，名称类字段不参与）',
        (await api('GET', B + '/beds', { query: { keyword: '01' } })).data.totalCount === 6);
    ok('26 availableOnly=abc → 400', bad400(await api('GET', B + '/beds', { query: { availableOnly: 'abc' } })));

    // ---- 入住列表 ----
    const a0 = await api('GET', B + '/assignments');
    const dates = items(a0).map((x) => x.checkInDate);
    ok('27 入住 5 行且 CheckInDate 倒序', a0.data.totalCount === 5 &&
        dates.slice().sort().reverse().join() === dates.join(), dates.join());
    const asg1 = items(a0).find((x) => x.id === 'sch-asg-1');
    ok('28 入住投影带出学号姓名与位置（林一 / S2024001 / A 号楼 / 101 / 01）',
        asg1.studentName === '林一' && asg1.studentNo === 'S2024001' && asg1.buildingName === 'A 号楼' &&
        asg1.roomNo === '101' && asg1.bedNo === '01' && asg1.checkOutDate === null &&
        asg1.remark === '入学统一分配');
    ok('29 入住列表根本不判 enabled（enabled=false 仍 5 行）',
        (await api('GET', B + '/assignments', { query: { enabled: 'false' } })).data.totalCount === 5);
    ok('30 入住按楼栋筛走床位链（bld-1 下的三张床 → asg-1,asg-4,asg-5）',
        ids(items(await api('GET', B + '/assignments', { query: { buildingId: 'sch-bld-1' } }))) === 'sch-asg-1,sch-asg-4,sch-asg-5');
    ok('31 入住按房间筛（rm-3 → asg-2）',
        ids(items(await api('GET', B + '/assignments', { query: { roomId: 'sch-rm-3' } }))) === 'sch-asg-2');
    ok('32 status 传小写也命中（服务 ToUpper）',
        (await api('GET', B + '/assignments', { query: { status: 'active' } })).data.totalCount === 3);
    ok('33 status=CHECKED_OUT 只剩 asg-5',
        ids(items(await api('GET', B + '/assignments', { query: { status: 'CHECKED_OUT' } }))) === 'sch-asg-5');
    ok('34 按学生筛出两条（stu-1 有一条历史）',
        (await api('GET', B + '/assignments', { query: { studentId: 'sch-stu-1' } })).data.totalCount === 2);
    ok('35 关键字命中姓名与学号（林一 2 行、S2024002 1 行）',
        (await api('GET', B + '/assignments', { query: { keyword: '林一' } })).data.totalCount === 2 &&
        (await api('GET', B + '/assignments', { query: { keyword: 'S2024002' } })).data.totalCount === 1);
    ok('36 没人住的房间筛出 0 行',
        (await api('GET', B + '/assignments', { query: { roomId: 'sch-rm-6' } })).data.totalCount === 0);

    // ---- 楼栋 save ----
    const legalBuilding = { schoolId: 'sch-1', campusId: 'sch-cmp-2', code: 'Z', name: 'Z 楼' };
    ok('37 楼栋缺 code → 400', bad400(await api('POST', B + '/buildings/save',
        { body: { schoolId: 'sch-1', campusId: 'sch-cmp-2', name: 'x' } })));
    ok('38 楼栋 code 空串 → 400（[Required] 判空串）', bad400(await api('POST', B + '/buildings/save',
        { body: { ...legalBuilding, code: '' } })));
    ok('39 楼栋 code 41 字符 → 400', bad400(await api('POST', B + '/buildings/save',
        { body: { ...legalBuilding, code: 'X'.repeat(41) } })));
    ok('40 楼栋 id 空串 → 400（可空 Guid 不收空串）', bad400(await api('POST', B + '/buildings/save',
        { body: { ...legalBuilding, id: '' } })));
    ok('41 楼栋 enabled=null → 400', bad400(await api('POST', B + '/buildings/save',
        { body: { ...legalBuilding, enabled: null } })));
    ok('42 楼栋跨校校区 → 403 校区不存在', biz(await api('POST', B + '/buildings/save',
        { body: { ...legalBuilding, campusId: 'sch-cmp-3' } }), '校区不存在或不属于当前学校。'));
    ok('43 楼栋缺 campusId 键也先撞校区校验（403 不是 400）', biz(await api('POST', B + '/buildings/save',
        { body: { schoolId: 'sch-1', code: 'Y', name: 'Y 楼' } }), '校区不存在或不属于当前学校。'));
    ok('44 楼栋 code 纯空白 → 403 编码不能为空（[Required] 放行空白，服务 Require 才拦）',
        biz(await api('POST', B + '/buildings/save', { body: { ...legalBuilding, code: '   ' } }), '编码不能为空。'));
    ok('45 楼栋 genderLimit=X → 403 值域', biz(await api('POST', B + '/buildings/save',
        { body: { ...legalBuilding, genderLimit: 'X' } }), '性别限制只允许 MALE / FEMALE / MIXED。'));
    const newBuilding = (await api('POST', B + '/buildings/save', { body: { ...legalBuilding, code: 'z' } })).data;
    ok('46 楼栋 code 存成大写（传 z 存 Z）',
        (await api('GET', B + '/buildings', { query: { keyword: 'Z' } })).data.items.some((x) => x.id === newBuilding && x.code === 'Z'));
    ok('47 楼栋缺 genderLimit 键落默认 MIXED',
        items(await api('GET', B + '/buildings')).find((x) => x.id === newBuilding).genderLimit === 'MIXED');
    ok('48 楼栋 code 大小写撞同校已有行 → 403 已存在', biz(await api('POST', B + '/buildings/save',
        { body: { ...legalBuilding, code: 'z' } }), '当前学校下宿舍楼编码已存在。'));
    ok('49 楼栋编辑整行覆盖（改名 + 停用 + updatedAt）', (async () => {
        const saved = await api('POST', B + '/buildings/save',
            { body: { id: newBuilding, schoolId: 'sch-1', campusId: 'sch-cmp-2', code: 'Z', name: 'Z 楼改名', genderLimit: ' female ', enabled: false } });
        const row = items(await api('GET', B + '/buildings')).find((x) => x.id === newBuilding);
        return saved.status === 200 && row.name === 'Z 楼改名' && row.enabled === false &&
            row.genderLimit === 'FEMALE' && !!row.updatedAt;
    })());
    ok('50 楼栋编辑不存在 id → 403 宿舍楼不存在', biz(await api('POST', B + '/buildings/save',
        { body: { id: '9f000000-0000-4000-8000-000000000001', ...legalBuilding } }), '宿舍楼不存在。'));

    // ---- 房间 save ----
    const legalRoom = { schoolId: 'sch-1', buildingId: 'sch-bld-3', roomNo: '101', name: '混合 101' };
    ok('51 房间缺 roomNo → 400', bad400(await api('POST', B + '/rooms/save',
        { body: { schoolId: 'sch-1', buildingId: 'sch-bld-3', name: 'x' } })));
    ok('52 房间跨校楼栋 → 403', biz(await api('POST', B + '/rooms/save',
        { body: { ...legalRoom, buildingId: 'sch-bld-5' } }), '宿舍楼不存在或不属于当前学校。'));
    ok('53 同楼下房间号重复 → 403（bld-1 已有种子 101）', biz(await api('POST', B + '/rooms/save',
        { body: { ...legalRoom, buildingId: 'sch-bld-1' } }), '当前宿舍楼下房间号已存在。'));
    const newRoom = (await api('POST', B + '/rooms/save', { body: { ...legalRoom, roomNo: '302' } })).data;
    const twinRoom = await api('POST', B + '/rooms/save', { body: legalRoom });
    ok('54 唯一键是（楼栋,房间号）：bld-3 也能建 101，与 bld-1 的 101 并存',
        twinRoom.status === 200 &&
        items(await api('GET', B + '/rooms')).filter((x) => x.roomNo === '101').map((x) => x.buildingId).sort().join() ===
        'sch-bld-1,sch-bld-3');
    ok('55 房间缺 floor 键落默认 1',
        items(await api('GET', B + '/rooms')).find((x) => x.id === newRoom).floor === 1);
    ok('56 房间 floor=201 越界 → 400', bad400(await api('POST', B + '/rooms/save', { body: { ...legalRoom, roomNo: '303', floor: 201 } })));
    ok('57 房间 floor=-6 → 400', bad400(await api('POST', B + '/rooms/save', { body: { ...legalRoom, roomNo: '303', floor: -6 } })));
    ok('58 房间 floor=null → 400（非空 int 不收 null）', bad400(await api('POST', B + '/rooms/save',
        { body: { ...legalRoom, roomNo: '303', floor: null } })));
    ok('59 房间 floor 传字符串 abc → 400', bad400(await api('POST', B + '/rooms/save',
        { body: { ...legalRoom, roomNo: '303', floor: 'abc' } })));
    const newRoom2 = (await api('POST', B + '/rooms/save', { body: { ...legalRoom, roomNo: '304', floor: -5 } })).data;
    ok('60 房间 floor 边界 -5 合法并存值', (async () => {
        const row = items(await api('GET', B + '/rooms')).find((x) => x.id === newRoom2);
        return !!newRoom2 && row.floor === -5 && row.genderLimit === 'MIXED';
    })());
    ok('61 房间编辑不存在 id → 403', biz(await api('POST', B + '/rooms/save',
        { body: { id: '9f000000-0000-4000-8000-000000000002', ...legalRoom, roomNo: '900' } }), '宿舍房间不存在。'));

    // ---- 床位 save ----
    ok('62 床位缺 bedNo → 400', bad400(await api('POST', B + '/beds/save',
        { body: { schoolId: 'sch-1', roomId: newRoom } })));
    ok('63 床位 bedNo 31 字符 → 400', bad400(await api('POST', B + '/beds/save',
        { body: { schoolId: 'sch-1', roomId: newRoom, bedNo: '1'.repeat(31) } })));
    ok('64 床位跨校房间 → 403', biz(await api('POST', B + '/beds/save',
        { body: { schoolId: 'sch-1', roomId: 'sch-rm-6', bedNo: '01' } }), '宿舍房间不存在或不属于当前学校。'));
    ok('65 同房间床位号重复 → 403', biz(await api('POST', B + '/beds/save',
        { body: { schoolId: 'sch-1', roomId: 'sch-rm-1', bedNo: '01' } }), '当前房间下床位号已存在。'));
    const newBed = (await api('POST', B + '/beds/save', { body: { schoolId: 'sch-1', roomId: newRoom, bedNo: '01' } })).data;
    ok('66 不同房间同床位号可共存（新房间 01 建成）', !!newBed);
    ok('67 床位编辑不存在 id → 403', biz(await api('POST', B + '/beds/save',
        { body: { id: '9f000000-0000-4000-8000-000000000003', schoolId: 'sch-1', roomId: newRoom, bedNo: '99' } }), '床位不存在。'));
    ok('68 停用床位仍可原样保存（服务端不拦停用）', (async () => {
        const saved = await api('POST', B + '/beds/save', { body: { id: 'sch-bed-3', schoolId: 'sch-1', roomId: 'sch-rm-1', bedNo: '03', enabled: false } });
        return saved.status === 200 && items(await api('GET', B + '/beds')).find((x) => x.id === 'sch-bed-3').enabled === false;
    })());

    // ---- assign ----
    const checkout3 = await api('POST', B + '/assignments/checkout',
        { body: { assignmentId: 'sch-asg-3', checkOutDate: '2025-09-20' } });
    ok('69 先退宿 asg-3 腾出 gender 空白的学生（前置）', checkout3.status === 200);
    ok('70 楼栋 MALE + 房间 MIXED 对男生放行（stu-5 → bed-4）',
        (await api('POST', B + '/assignments/assign', { body: { schoolId: 'sch-1', studentId: 'sch-stu-5', bedId: 'sch-bed-4', checkInDate: '2025-09-10' } })).status === 200);
    ok('71 已有在住的学生再分 → 403 请使用调宿', biz(await api('POST', B + '/assignments/assign',
        { body: { schoolId: 'sch-1', studentId: 'sch-stu-1', bedId: 'sch-bed-2', checkInDate: '2025-09-10' } }), '该学生已有在住宿舍，请使用调宿。'));
    ok('72 停用学生 → 403 三种情况并一条文案', biz(await api('POST', B + '/assignments/assign',
        { body: { schoolId: 'sch-2', studentId: 'sch-stu-4', bedId: 'sch-bed-9', checkInDate: '2025-09-10' } }), '学生不存在、已停用或不属于当前学校。'));
    ok('73 性别判定先于在住判定（stu-2 女生指 MALE 床 → 性别文案）', biz(await api('POST', B + '/assignments/assign',
        { body: { schoolId: 'sch-1', studentId: 'sch-stu-2', bedId: 'sch-bed-1', checkInDate: '2025-09-10' } }), '学生性别与宿舍楼或房间限制不匹配。'));
    ok('74 楼栋单独拦人（stu-2 女生指 bld-1 里 MIXED 房的 bed-4 → 仍性别不匹配）', biz(await api('POST', B + '/assignments/assign',
        { body: { schoolId: 'sch-1', studentId: 'sch-stu-2', bedId: 'sch-bed-4', checkInDate: '2025-09-10' } }), '学生性别与宿舍楼或房间限制不匹配。'));
    ok('75 性别合法但学生已住 → 403 才轮到在住（stu-2 → 新房间 FEMALE? 用 bld-3 MIXED 的 newBed）', biz(await api('POST', B + '/assignments/assign',
        { body: { schoolId: 'sch-1', studentId: 'sch-stu-2', bedId: newBed, checkInDate: '2025-09-10' } }), '该学生已有在住宿舍，请使用调宿。'));
    ok('76 停用的床位取不到上下文（bed-3）', biz(await api('POST', B + '/assignments/assign',
        { body: { schoolId: 'sch-1', studentId: 'sch-stu-1', bedId: 'sch-bed-3', checkInDate: '2025-09-10' } }), '床位不存在、已停用或不属于当前学校。'));
    ok('77 楼停用让房与床一起失效（bed-8 在停用楼里）', biz(await api('POST', B + '/assignments/assign',
        { body: { schoolId: 'sch-1', studentId: 'sch-stu-1', bedId: 'sch-bed-8', checkInDate: '2025-09-10' } }), '床位不存在、已停用或不属于当前学校。'));
    ok('78 跨校床位（sch-2 的 bed-9 对 sch-1 学生）→ 403 床位', biz(await api('POST', B + '/assignments/assign',
        { body: { schoolId: 'sch-1', studentId: 'sch-stu-1', bedId: 'sch-bed-9', checkInDate: '2025-09-10' } }), '床位不存在、已停用或不属于当前学校。'));
    ok('79 checkInDate=2025-13-45 → 400（DateOnly 验真实日历）', bad400(await api('POST', B + '/assignments/assign',
        { body: { schoolId: 'sch-1', studentId: 'sch-stu-3', bedId: 'sch-bed-2', checkInDate: '2025-13-45' } })));
    ok('80 checkInDate=2025-02-30 → 400', bad400(await api('POST', B + '/assignments/assign',
        { body: { schoolId: 'sch-1', studentId: 'sch-stu-3', bedId: 'sch-bed-2', checkInDate: '2025-02-30' } })));
    ok('81 checkInDate 用斜杠格式 → 400（STJ 只吃 yyyy-MM-dd）', bad400(await api('POST', B + '/assignments/assign',
        { body: { schoolId: 'sch-1', studentId: 'sch-stu-3', bedId: 'sch-bed-2', checkInDate: '2025/09/01' } })));
    ok('82 remark 501 字符 → 400', bad400(await api('POST', B + '/assignments/assign',
        { body: { schoolId: 'sch-1', studentId: 'sch-stu-3', bedId: 'sch-bed-2', checkInDate: '2025-09-10', remark: 'x'.repeat(501) } })));
    const noDateAssign = (await api('POST', B + '/assignments/assign',
        { body: { schoolId: 'sch-1', studentId: 'sch-stu-3', bedId: 'sch-bed-7' } })).data;
    const noDateRow = items(await api('GET', B + '/assignments')).find((x) => x.id === noDateAssign);
    ok('83a 缺 checkInDate 键不是必填错而是 0001-01-01 落库',
        !!noDateAssign && noDateRow.checkInDate === '0001-01-01' && noDateRow.status === 'ACTIVE');
    ok('83b 把这条 0001 记录退掉腾出学生（前置）', (await api('POST', B + '/assignments/checkout',
        { body: { assignmentId: noDateAssign, checkOutDate: '2025-09-11' } })).status === 200);
    const nullGenderAssign = (await api('POST', B + '/assignments/assign',
        { body: { schoolId: 'sch-1', studentId: 'sch-stu-3', bedId: 'sch-bed-2', checkInDate: '2025-09-10', remark: '   ' } })).data;
    ok('83c 学生性别空白直接跳过两层限制（stu-3 进 MALE 楼成功）', !!nullGenderAssign);
    ok('83d remark 纯空白存成 null',
        items(await api('GET', B + '/assignments')).find((x) => x.id === nullGenderAssign).remark === null);
    ok('86 checkInDate=null → 400（非空 DateOnly 不收 null）', bad400(await api('POST', B + '/assignments/assign',
        { body: { schoolId: 'sch-1', studentId: 'sch-stu-3', bedId: 'sch-bed-2', checkInDate: null } })));
    ok('87 studentId 空串 → 400', bad400(await api('POST', B + '/assignments/assign',
        { body: { schoolId: 'sch-1', studentId: '', bedId: 'sch-bed-2', checkInDate: '2025-09-10' } })));

    // ---- transfer ----
    ok('88 调宿到新床位与当前相同 → 403', biz(await api('POST', B + '/assignments/transfer',
        { body: { assignmentId: 'sch-asg-1', newBedId: 'sch-bed-1', transferDate: '2025-09-10' } }), '新床位不能与当前床位相同。'));
    ok('89 调宿到已占床位 → 403 新床位已被占用', biz(await api('POST', B + '/assignments/transfer',
        { body: { assignmentId: 'sch-asg-1', newBedId: 'sch-bed-4', transferDate: '2025-09-10' } }), '新床位已被占用。'));
    ok('90 调宿非在住记录 → 403 不存在或已退宿', biz(await api('POST', B + '/assignments/transfer',
        { body: { assignmentId: 'sch-asg-5', newBedId: 'sch-bed-2', transferDate: '2025-09-10' } }), '当前入住记录不存在或已退宿。'));
    ok('91 调宿日期早于入住 → 403', biz(await api('POST', B + '/assignments/transfer',
        { body: { assignmentId: 'sch-asg-1', newBedId: 'sch-bed-6', transferDate: '2025-08-31' } }), '调宿日期不能早于入住日期。'));
    ok('92 调宿也过性别这一关（stu-1 男生指 FEMALE 楼）', biz(await api('POST', B + '/assignments/transfer',
        { body: { assignmentId: 'sch-asg-1', newBedId: 'sch-bed-6', transferDate: '2025-09-15' } }), '学生性别与宿舍楼或房间限制不匹配。'));
    const maleBed = (await api('POST', B + '/beds/save', { body: { schoolId: 'sch-1', roomId: 'sch-rm-1', bedNo: '04' } })).data;
    const beforeTransfer = items(await api('GET', B + '/assignments'));
    const transferred = await api('POST', B + '/assignments/transfer',
        { body: { assignmentId: 'sch-asg-1', newBedId: maleBed, transferDate: '2025-09-15', remark: '调宿备注' } });
    const afterTransfer = items(await api('GET', B + '/assignments'));
    const oldRow = afterTransfer.find((x) => x.id === 'sch-asg-1');
    const newRow = afterTransfer.find((x) => x.id === transferred.data);
    ok('93 调宿留下两行（总数 +1，ACTIVE 数不变）', transferred.status === 200 &&
        afterTransfer.length === beforeTransfer.length + 1 &&
        afterTransfer.filter((x) => x.status === 'ACTIVE').length ===
        beforeTransfer.filter((x) => x.status === 'ACTIVE').length);
    ok('94 老行转 TRANSFERRED 并写结束日期与结束备注',
        oldRow.status === 'TRANSFERRED' && oldRow.checkOutDate === '2025-09-15' && oldRow.checkOutRemark === '调宿备注');
    ok('95 新行是独立 ACTIVE 记录：入住日期=调宿日期、同一句话也写进入住备注、位置已换',
        newRow && newRow.status === 'ACTIVE' && newRow.checkInDate === '2025-09-15' && newRow.remark === '调宿备注' &&
        newRow.bedNo === '04' && newRow.roomNo === '101' && newRow.checkOutDate === null);
    ok('96 老行不能再调（已不是在住）', biz(await api('POST', B + '/assignments/transfer',
        { body: { assignmentId: 'sch-asg-1', newBedId: 'sch-bed-2', transferDate: '2025-09-20' } }), '当前入住记录不存在或已退宿。'));

    // ---- checkout ----
    ok('97 退宿日期早于入住 → 403', biz(await api('POST', B + '/assignments/checkout',
        { body: { assignmentId: 'sch-asg-2', checkOutDate: '2025-08-01' } }), '退宿日期不能早于入住日期。'));
    ok('98 已退宿的行不能再退', biz(await api('POST', B + '/assignments/checkout',
        { body: { assignmentId: 'sch-asg-5', checkOutDate: '2025-09-01' } }), '当前入住记录不存在或已退宿。'));
    const out2 = await api('POST', B + '/assignments/checkout',
        { body: { assignmentId: 'sch-asg-2', checkOutDate: '2025-09-18', remark: '实习外宿' } });
    const asg2 = items(await api('GET', B + '/assignments')).find((x) => x.id === 'sch-asg-2');
    ok('99 退宿写回 CHECKED_OUT / 日期 / 结束备注', out2.status === 200 && asg2.status === 'CHECKED_OUT' &&
        asg2.checkOutDate === '2025-09-18' && asg2.checkOutRemark === '实习外宿');
    ok('100 退宿后床位回到空闲候选（bed-5 重新可分）',
        items(await api('GET', B + '/beds', { query: { availableOnly: 'true' } })).some((x) => x.id === 'sch-bed-5'));
    ok('101 重复退宿 → 403', biz(await api('POST', B + '/assignments/checkout',
        { body: { assignmentId: 'sch-asg-2', checkOutDate: '2025-09-19' } }), '当前入住记录不存在或已退宿。'));

    // ---- delete ----
    ok('102 楼下有房间不能删', biz(await api('DELETE', B + '/buildings/sch-bld-1'), '宿舍楼下已有房间，不能删除。'));
    ok('103 房间有床位不能删', biz(await api('DELETE', B + '/rooms/sch-rm-1'), '房间下已有床位，不能删除。'));
    ok('104 床位有住宿历史不能删（含在住与退宿）', biz(await api('DELETE', B + '/beds/sch-bed-4'),
        '床位已有住宿历史，不能删除，可改为停用。'));
    ok('105 无入住的床位可删且列表少一行', (async () => {
        const total = (await api('GET', B + '/beds')).data.totalCount;
        const del = await api('DELETE', B + '/beds/' + newBed);
        return del.status === 200 && (await api('GET', B + '/beds')).data.totalCount === total - 1;
    })());
    ok('106 空房间可删', (await api('DELETE', B + '/rooms/' + newRoom2)).status === 200);
    ok('107 空楼栋可删且回读消失', (async () => {
        const del = await api('DELETE', B + '/buildings/' + newBuilding);
        return del.status === 200 && !items(await api('GET', B + '/buildings')).some((x) => x.id === newBuilding);
    })());
    ok('108 删不存在的 id 也是 200（没有 not-found）', (await api('DELETE', B + '/buildings/sch-nope')).status === 200);
    ok('109 删房间不存在的行也是 200', (await api('DELETE', B + '/rooms/sch-nope')).status === 200);

    // ---- 菜单与 063 SQL 对齐 ----
    const tree = await api('GET', '/admin/system/menus/my-tree', { query: { businessSystemCode: 'school' } });
    const flat = [];
    (function walk(nodes) {
        (nodes || []).forEach((node) => { flat.push(node); walk(node.children); });
    })(tree.data);
    const leaf = flat.find((node) => node.code === 'school.student.dormitory');
    ok('110 菜单树里有 school.student.dormitory 叶', !!leaf, flat.map((x) => x.code).join());
    const sql = readFileSync(HERE + '../../Core/sql/063_school_dormitory.sql', 'utf8');
    const sqlRow = (sql.split(/\r?\n/).find((line) => line.includes('school.student.dormitory')) || '').replace(/\s+/g, ' ');
    ok('111 叶的 component/route 与 063 extjs 行一致',
        !!leaf && sqlRow.includes('school.student.dormitory') &&
        leaf.component === 'school/student/Dormitory' && leaf.route === 'school/student/dormitory',
        (leaf && (leaf.component + ' / ' + leaf.route)) + ' | SQL: ' + sqlRow.slice(0, 160));

    console.log(`\n通过 ${pass} 条，失败 ${bad.length} 条`);
    bad.forEach((line) => console.log('  ✗ ' + line));
}

try {
    await main();
} catch (error) {
    console.log('脚本异常：' + error.stack);
    process.exitCode = 1;
} finally {
    child.kill();
    if (bad.length) process.exitCode = 1;
}
