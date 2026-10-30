import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const configSource = fs.readFileSync(path.join(root, 'src/config/index.ts'), 'utf8');
const apiSource = fs.readFileSync(path.join(root, 'src/api/school.ts'), 'utf8');
const viewSource = fs.readFileSync(path.join(root, 'src/pages/school/advisor.vue'), 'utf8');
const schoolIndexSource = fs.readFileSync(path.join(root, 'src/pages/school/index.vue'), 'utf8');
const pagesJsonSource = fs.readFileSync(path.join(root, 'src/pages.json'), 'utf8');
const controllerSource = fs.readFileSync(
  path.join(root, '../Core/modules/School/Hui.Core.School.HttpApi/Controllers/SchoolPortalController.cs'),
  'utf8'
);

console.log('>>> [UniAppWork] 运行班主任看板契约测试...');

assert.ok(
  configSource.includes("advisorDashboard: '/api/v1/school/teacher/advisor/dashboard'"),
  'config 必须指向教师班主任看板'
);
assert.ok(
  controllerSource.includes('[HttpGet("teacher/advisor/dashboard")]'),
  'Core 必须已有 teacher/advisor/dashboard，客户端不得自造路径'
);
assert.ok(apiSource.includes('export interface SchoolAdvisorDashboard'), 'api 缺少班主任看板类型');
assert.ok(apiSource.includes('export interface SchoolAdvisorClassSummary'), 'api 缺少班级摘要类型');
assert.ok(apiSource.includes('export function getAdvisorDashboard'), 'api 缺少 getAdvisorDashboard');
assert.ok(
  apiSource.includes('API_PATHS.school.teacher.advisorDashboard'),
  '请求必须走配置里的班主任看板路径'
);

assert.ok(viewSource.includes('getAdvisorDashboard'), 'advisor.vue 必须读取班主任看板');
assert.ok(viewSource.includes('你还没有担任班主任的班级'), '空态必须说明还没有担任班主任的班级');
assert.ok(
  viewSource.includes('本学期缺勤达到 3 次，或已发布成绩不及格达到 2 门。'),
  '页面必须说明预警口径'
);
assert.ok(viewSource.includes('去审核请假'), '有待审请假时提供审核入口');
assert.ok(
  viewSource.includes('v-if="data.pendingLeaveCount > 0"'),
  '没有待审请假时不显示审核入口'
);
assert.ok(
  viewSource.includes('`/pages/school/leave-review?schoolId=${schoolId.value}`'),
  '审核入口必须进入已有请假审核页'
);
assert.ok(!viewSource.includes('{{ item.classId }}'), '班级卡不得展示班级标识');
assert.ok(!viewSource.includes('{{ data.teacherId }}'), '页面不得展示教师标识');
assert.ok(!viewSource.includes('{{ data.schoolId }}'), '页面不得展示学校标识');
assert.ok(!/\/(enable|disable|save|delete)/.test(viewSource), '班主任看板是只读页');

assert.ok(pagesJsonSource.includes('"path": "pages/school/advisor"'), 'pages.json 必须登记班主任页');
assert.ok(
  schoolIndexSource.includes("label: '班主任'") &&
    schoolIndexSource.includes('url: `/pages/school/advisor?schoolId=${schoolId}`'),
  '教师校园首页必须提供班主任磁贴'
);
const teacherBlock = schoolIndexSource.slice(schoolIndexSource.indexOf('if (isTeacher.value)'));
const teachingAt = teacherBlock.indexOf("label: '教学班'");
const advisorAt = teacherBlock.indexOf("label: '班主任'");
assert.ok(teachingAt >= 0 && advisorAt > teachingAt, '班主任磁贴放在教学班之后');

console.log('[PASS] UniAppWork 班主任看板契约通过。');
