import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const repo = path.resolve(root, '..');

const configSource = fs.readFileSync(path.join(root, 'src/config/index.ts'), 'utf8');
const apiSource = fs.readFileSync(path.join(root, 'src/api/school.ts'), 'utf8');
const pageSource = fs.readFileSync(path.join(root, 'src/pages/school/student-affairs.vue'), 'utf8');
const schoolIndexSource = fs.readFileSync(path.join(root, 'src/pages/school/index.vue'), 'utf8');
const pagesJsonSource = fs.readFileSync(path.join(root, 'src/pages.json'), 'utf8');

const controllerSource = fs.readFileSync(
  path.join(repo, 'Core/modules/School/Hui.Core.School.HttpApi/Controllers/SchoolStudentAffairsController.cs'),
  'utf8'
);

console.log('>>> [UniAppWork] 运行学生奖惩与学籍异动闭环测试...');

function normalize(route) {
  return route.replace(/\{[^}]*\}/g, '{}').replace(/\/+$/, '');
}

const prefix = controllerSource.match(/\[Route\("([^"]+)"\)\]/)?.[1];
assert.ok(prefix, 'Core 学生事务控制器应声明类级 Route');
const routes = new Set();
for (const match of controllerSource.matchAll(/\[Http(?:Get|Post|Put|Delete)\("([^"]*)"\)/g)) {
  routes.add(normalize(`/${prefix}/${match[1]}`));
}

// 1. 五条端点全部对齐：Core 真实存在 + 客户端配置有模板
const covered = [
  { core: '/api/v1/school/student/award-disciplines', snippet: "awardDisciplines: '/api/v1/school/student/award-disciplines'" },
  {
    core: '/api/v1/school/student/award-disciplines/{}',
    snippet: 'awardDiscipline: (id: string) => `/api/v1/school/student/award-disciplines/${id}`',
  },
  {
    core: '/api/v1/school/student/award-disciplines/{}/actions',
    snippet: 'awardActions: (id: string) => `/api/v1/school/student/award-disciplines/${id}/actions`',
  },
  {
    core: '/api/v1/school/student/academic-changes',
    snippet: "academicChanges: '/api/v1/school/student/academic-changes'",
  },
  {
    core: '/api/v1/school/student/academic-changes/{}',
    snippet: 'academicChange: (id: string) => `/api/v1/school/student/academic-changes/${id}`',
  },
];

for (const item of covered) {
  assert.ok(routes.has(item.core), `Core 缺少端点 ${item.core}`);
  assert.ok(configSource.includes(item.snippet), `config 缺少路径 ${item.core}`);
}

// 2. 接口函数与字典
for (const fn of [
  'listStudentAwardDisciplines',
  'getStudentAwardDiscipline',
  'listStudentAwardActions',
  'listStudentAcademicChanges',
  'getStudentAcademicChange',
]) {
  assert.ok(apiSource.includes(`export function ${fn}`), `api/school.ts 缺少 ${fn}`);
}

// 3. 字典取值必须与 Core 的服务端白名单一致（写错会被服务端直接拒）
const awardService = fs.readFileSync(
  path.join(repo, 'Core/modules/School/Hui.Core.School.Admin.Application/SchoolAwardDisciplineAdminService.cs'),
  'utf8'
);
for (const value of ['AWARD', 'DISCIPLINE', 'PUBLISHED', 'REVOKED']) {
  assert.ok(awardService.includes(`"${value}"`), `Core 奖惩未使用 ${value}`);
  assert.ok(apiSource.includes(`'${value}'`), `前端字典缺少 ${value}`);
}

const portalAffairs = fs.readFileSync(
  path.join(repo, 'Core/modules/School/Hui.Core.School.Application/SchoolPortalService.StudentAffairs.cs'),
  'utf8'
);
const changeService = fs.readFileSync(
  path.join(repo, 'Core/modules/School/Hui.Core.School.Admin.Application/SchoolAcademicChangeAdminService.cs'),
  'utf8'
);
// 异动类型定义在管理端服务里，学生端只按状态过滤
for (const value of ['SUSPEND', 'RESUME', 'WITHDRAW', 'TRANSFER']) {
  assert.ok(changeService.includes(`"${value}"`), `Core 学籍异动未使用 ${value}`);
  assert.ok(apiSource.includes(`'${value}'`), `前端字典缺少 ${value}`);
}
for (const value of ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']) {
  assert.ok(portalAffairs.includes(`"${value}"`), `Core 学籍异动未使用状态 ${value}`);
  assert.ok(apiSource.includes(`'${value}'`), `前端字典缺少状态 ${value}`);
}

// 4. 页面接线
assert.ok(pageSource.includes('listStudentAwardDisciplines'), '未取奖惩列表');
assert.ok(pageSource.includes('getStudentAwardDiscipline'), '未取奖惩详情');
assert.ok(pageSource.includes('listStudentAwardActions'), '未取奖惩处理记录');
assert.ok(pageSource.includes('listStudentAcademicChanges'), '未取学籍异动列表');
assert.ok(pageSource.includes('getStudentAcademicChange'), '未取学籍异动详情');
assert.ok(
  pageSource.includes("toastError(error, '奖惩详情加载失败')"),
  '奖惩详情失败必须提示'
);
assert.ok(
  pageSource.includes("toastError(error, '学籍异动详情加载失败')"),
  '学籍异动详情失败必须提示'
);
assert.ok(
  pageSource.includes('listStudentAwardActions(row.id, schoolId.value || undefined).catch(() => []'),
  '处理记录拉取失败应降级为空列表，不挡详情主体'
);
assert.ok(pageSource.includes('RECORD_FILTERS') && pageSource.includes('CHANGE_FILTERS'), '缺少筛选');

// 5. 路由与入口
assert.ok(
  pagesJsonSource.includes('"path": "pages/school/student-affairs"'),
  'pages.json 未注册 pages/school/student-affairs'
);
assert.ok(
  schoolIndexSource.includes('url: `/pages/school/student-affairs?schoolId=${schoolId}`'),
  'school/index.vue 缺少奖惩异动入口'
);

// 6. 产品边界：互联网互动端（Web/H5/UniApp/Electron/WPF）不得出现 School 接口
const boundaryClients = ['Web/src', 'H5/src', 'UniApp/src', 'Electron/src', 'Wpf/Hui.Wpf'];
for (const dir of boundaryClients) {
  const abs = path.join(repo, dir);
  if (!fs.existsSync(abs)) continue;
  const stack = [abs];
  const hits = [];
  while (stack.length) {
    const current = stack.pop();
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      if (['node_modules', 'dist', 'obj', 'bin'].includes(entry.name)) continue;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
        continue;
      }
      if (!/\.(ts|vue|cs)$/.test(entry.name)) continue;
      const text = fs.readFileSync(full, 'utf8');
      if (/\/school\//.test(text)) {
        hits.push(path.relative(repo, full));
      }
    }
  }
  assert.deepEqual(hits, [], `${dir} 不应承载 School 接口: ${hits.join(', ')}`);
}

assert.equal(
  fs.existsSync(path.join(repo, 'Web/src/api/modules/school.ts')),
  false,
  'Web 属于互联网互动端，不应存在 School 接口模块'
);

console.log(`[PASS] UniAppWork 学生奖惩与学籍异动 ${covered.length} 条端点对齐 Core，互联网端 School 边界干净。`);
