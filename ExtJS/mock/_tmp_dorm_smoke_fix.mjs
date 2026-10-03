import { readFileSync, writeFileSync } from 'node:fs';

const FILE = new URL('./_tmp_dorm_smoke.mjs', import.meta.url);
let text = readFileSync(FILE, 'utf8');
const crlf = text.includes('\r\n');
if (crlf) text = text.replace(/\r\n/g, '\n');

function rep(from, to, expect) {
    const count = text.split(from).length - 1;
    if (count !== expect) {
        console.log(`MISS expect ${expect} got ${count} for: ${from.slice(0, 60)}`);
        process.exitCode = 1;
        return;
    }
    text = text.split(from).join(to);
}

// 取证 81 那条断言里 checkInDate 的真实字符（47=/ 45=-）
const lines = text.split('\n');
const idx = lines.findIndex((line) => line.includes('81 checkInDate'));
const body = lines[idx + 1] || '';
const got = /checkInDate: '([^']*)'/.exec(body);
console.log('81 断言日期 = ' + JSON.stringify(got && got[1]));

// 1. 这条必须真的传斜杠：把该行的日期串换成 2025/09/01
const fixed = body.replace(/checkInDate: '[^']*'/, "checkInDate: '2025" + "/" + "09" + "/" + "01'");
if (fixed === body) {
    console.log('81 行没匹配到日期串，跳过');
    process.exitCode = 1;
} else {
    lines[idx + 1] = fixed;
    text = lines.join('\n');
}

// 2. 假 id 要能过 STJ 的 Guid 解析，否则拿到的是 400 而不是服务的"不存在"
rep("id: '00000000-0000-0000-0000-0000000000zz'", "id: '9f000000-0000-4000-8000-000000000001'", 1);
rep("id: '00000000-0000-0000-0000-0000000000yy'", "id: '9f000000-0000-4000-8000-000000000002'", 1);
rep("id: '00000000-0000-0000-0000-0000000000xx'", "id: '9f000000-0000-4000-8000-000000000003'", 1);

// 3. 去掉多余的 .valueOf()
rep(", flat.map((x) => x.code).join()).valueOf();", ", flat.map((x) => x.code).join());", 1);

// 4. 缺日期这条得排在腾出学生之前，且目标床位当时真空闲
rep(
`    const nullGenderAssign = (await api('POST', B + '/assignments/assign',
        { body: { schoolId: 'sch-1', studentId: 'sch-stu-3', bedId: 'sch-bed-2', checkInDate: '2025-09-10', remark: '   ' } })).data;
    ok('83 学生性别空白直接跳过两层限制（stu-3 进 MALE 楼成功）', !!nullGenderAssign);
    ok('84 remark 纯空白存成 null',
        items(await api('GET', B + '/assignments')).find((x) => x.id === nullGenderAssign).remark === null);
    const noDateAssign = (await api('POST', B + '/assignments/assign',
        { body: { schoolId: 'sch-1', studentId: 'sch-stu-1', bedId: 'sch-bed-6' } })).data;
    ok('85 缺 checkInDate 键不是必填错而是 0001-01-01 落库', (async () => {
        const row = items(await api('GET', B + '/assignments')).find((x) => x.id === noDateAssign);
        return !!noDateAssign && row.checkInDate === '0001-01-01' && row.status === 'ACTIVE';
    })());`,
`    const noDateAssign = (await api('POST', B + '/assignments/assign',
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
        items(await api('GET', B + '/assignments')).find((x) => x.id === nullGenderAssign).remark === null);`,
1);

writeFileSync(FILE, crlf ? text.replace(/\n/g, '\r\n') : text);
console.log(process.exitCode ? 'PATCH 有 MISS' : 'PATCH OK');
