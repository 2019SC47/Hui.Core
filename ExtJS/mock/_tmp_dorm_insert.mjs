import fs from 'node:fs';

const p = 'D:/Project/PEMS/ExtJS/mock/contract-stub.mjs';
let t = fs.readFileSync(p, 'utf8');
const EOL = t.includes('\r\n') ? '\r\n' : '\n';
const norm = (s) => s.replace(/\r?\n/g, EOL);
function rep(from, to) {
    from = norm(from); to = norm(to);
    const c = t.split(from).length - 1;
    if (c !== 1) throw new Error(`count ${c} for ${JSON.stringify(from.slice(0, 50))}`);
    t = t.split(from).join(to);
}
const read = (f) => fs.readFileSync(`D:/Project/PEMS/ExtJS/mock/${f}`, 'utf8');

// 1) 种子 + 助手：接在账号绑定的 boundSubjectIds 之后
const anchorA = `function boundSubjectIds(type) {
    return new Set(schoolAccountBindings.filter((x) => x.subjectType === type).map((x) => x.subjectId));
}`;
rep(anchorA, anchorA + '\n\n' + read('_tmp_dorm_seeds.md').trimEnd() + '\n' + read('_tmp_dorm_helpers.md').trimEnd() + '\n');

// 2) 菜单叶：接在学籍异动叶之后（063 的 extjs 行）
const anchorM = `    menu('m-school-student-academic-change', 'm-school-student', 'school.student.academic-change', '学籍异动',
        'school/student/academic-changes', 'school/AcademicChange', 'x-fa fa-arrows-rotate', 30, 'school')`;
rep(anchorM, `    // 063 的 extjs 行：宿舍分配 / route school/student/dormitory / component school/student/Dormitory / icon icon-zhuye / sort 10
    menu('m-school-student-dormitory', 'm-school-student', 'school.student.dormitory', '宿舍分配',
        'school/student/dormitory', 'school/student/Dormitory', 'iconfont icon-zhuye', 10, 'school'),
` + anchorM);

// 3) 12 个端点：接在账号绑定段之后、考试段之前
const anchorE = '    // 考试（SchoolTeachingOperationAdminController + SchoolTeachingOperationAdminService）：逐字镜像 exams 与 exams/score 段。';
rep(anchorE, read('_tmp_dorm_api.md') + anchorE);

// 4) 去重：账号绑定那段自己写的分页/bool 解析改用公共助手
rep(`        // PageRequest 的 [Range(1,int.MaxValue)] / [Range(1,1000)] 是所有分页请求的公共约束，
        // 越界或非数字都是模型绑定错误（桩此前不判，这里按本页真实行为收紧）
        const bindPageIndex = Number(query.pageIndex || 1);
        const bindPageSize = Number(query.pageSize || 20);
        if (!(bindPageIndex >= 1) || !(bindPageSize >= 1) || bindPageSize > 1000) {
            return fail(res, 400, 'The PageSize field is out of range.');
        }`,
    `        if (!pagingOk(query)) return fail(res, 400, 'The PageSize field is out of range.');`);
rep(`        // bool? 的绑定域只有 true/false（大小写与首尾空格可容），交别的字符串是模型绑定错误而不是"当作 false"
        let enabled = null;
        if (query.enabled !== undefined && String(query.enabled).trim() !== '') {
            const flag = String(query.enabled).trim().toLowerCase();
            if (flag !== 'true' && flag !== 'false') return fail(res, 400, 'The Enabled field is invalid.');
            enabled = flag === 'true';
        }`,
    `        const enabled = boolOrNull(query.enabled);

        if (enabled === 'invalid') return fail(res, 400, 'The Enabled field is invalid.');`);

fs.writeFileSync(p, t);
console.log('dormitory blocks inserted');
