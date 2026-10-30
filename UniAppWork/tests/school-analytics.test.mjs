import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const configSource = fs.readFileSync(path.join(root, 'src/config/index.ts'), 'utf8');
const apiSource = fs.readFileSync(path.join(root, 'src/api/school.ts'), 'utf8');
const academicSource = fs.readFileSync(path.join(root, 'src/pages/school/academic.vue'), 'utf8');
const classSource = fs.readFileSync(path.join(root, 'src/pages/school/teaching-class.vue'), 'utf8');
const examSource = fs.readFileSync(path.join(root, 'src/pages/school/exam-scores.vue'), 'utf8');
const courseSource = fs.readFileSync(path.join(root, 'src/pages/school/course-detail.vue'), 'utf8');
const gradesSource = fs.readFileSync(path.join(root, 'src/pages/school/grades.vue'), 'utf8');
const schoolIndexSource = fs.readFileSync(path.join(root, 'src/pages/school/index.vue'), 'utf8');
const pagesJsonSource = fs.readFileSync(path.join(root, 'src/pages.json'), 'utf8');

const controllerPath = path.join(
  root,
  '..',
  'Core/modules/School/Hui.Core.School.HttpApi/Controllers/SchoolPortalController.cs'
);
const controllerSource = fs.readFileSync(controllerPath, 'utf8');

console.log('>>> [UniAppWork] 运行校园学业档案与教学班分析闭环测试...');

/** Core 路由做参数归一，避免 {id:guid} 与 {teachingClassId:guid} 被当成两条不同路由。 */
function normalize(route) {
  return route.replace(/\{[^}]*\}/g, '{}').replace(/\/+$/, '');
}

function coreRoutes() {
  const prefix = controllerSource.match(/\[Route\("([^"]+)"\)\]/)?.[1];
  assert.ok(prefix, 'Core 控制器应声明类级 Route');
  const routes = new Set();
  for (const match of controllerSource.matchAll(/\[Http(?:Get|Post|Put|Delete)\("([^"]*)"\)/g)) {
    routes.add(normalize(`/${prefix}/${match[1]}`));
  }
  return routes;
}

const routes = coreRoutes();

/** 本次接入的端点：coreRoute 必须真实存在于 Core，config 片段必须是客户端实际使用的路径。 */
const covered = [
  { core: '/api/v1/school/student/academic-overview', snippet: "academicOverview: '/api/v1/school/student/academic-overview'" },
  { core: '/api/v1/school/student/grade-summaries', snippet: "gradeSummaries: '/api/v1/school/student/grade-summaries'" },
  {
    core: '/api/v1/school/student/courses/{}',
    snippet: 'courseDetail: (teachingClassId: string) => `/api/v1/school/student/courses/${teachingClassId}`',
  },
  { core: '/api/v1/school/student/today', snippet: "today: '/api/v1/school/student/today'" },
  { core: '/api/v1/school/student/dormitory', snippet: "dormitory: '/api/v1/school/student/dormitory'" },
  { core: '/api/v1/school/student/dormitory/history', snippet: "dormitoryHistory: '/api/v1/school/student/dormitory/history'" },
  {
    core: '/api/v1/school/teacher/teaching-classes/{}',
    snippet: 'teachingClass: (id: string) => `/api/v1/school/teacher/teaching-classes/${id}`',
  },
  {
    core: '/api/v1/school/teacher/teaching-classes/{}/students',
    snippet: 'classStudents: (id: string) => `/api/v1/school/teacher/teaching-classes/${id}/students`',
  },
  {
    core: '/api/v1/school/teacher/teaching-classes/{}/stats',
    snippet: 'classStats: (id: string) => `/api/v1/school/teacher/teaching-classes/${id}/stats`',
  },
  {
    core: '/api/v1/school/teacher/teaching-classes/{}/grade-distribution',
    snippet: 'classGradeDistribution: (id: string) => `/api/v1/school/teacher/teaching-classes/${id}/grade-distribution`',
  },
  {
    core: '/api/v1/school/teacher/teaching-classes/{}/attendance-trend',
    snippet: 'classAttendanceTrend: (id: string) => `/api/v1/school/teacher/teaching-classes/${id}/attendance-trend`',
  },
  {
    core: '/api/v1/school/teacher/teaching-classes/{}/students/{}',
    snippet: '`/api/v1/school/teacher/teaching-classes/${id}/students/${studentId}`',
  },
  { core: '/api/v1/school/teacher/exams', snippet: "exams: '/api/v1/school/teacher/exams'" },
  {
    core: '/api/v1/school/teacher/exams/{}/scores',
    snippet: 'examScores: (examId: string) => `/api/v1/school/teacher/exams/${examId}/scores`',
  },
  { core: '/api/v1/school/teacher/exam-scores', snippet: "saveExamScores: '/api/v1/school/teacher/exam-scores'" },
];

// 1. 反向校验：客户端写的每条路径都必须在 Core 控制器里真实存在，防止自造端点。
for (const item of covered) {
  assert.ok(routes.has(item.core), `Core 缺少端点 ${item.core}`);
  assert.ok(configSource.includes(item.snippet), `config 缺少路径 ${item.core}`);
}

// 2. 接口函数与返回类型对齐 DTO
for (const fn of [
  'getStudentAcademicOverview',
  'listStudentGradeSummaries',
  'getStudentCourseDetail',
  'getStudentToday',
  'getStudentDormitory',
  'listStudentDormitoryHistory',
  'getTeacherTeachingClass',
  'listTeacherClassStudents',
  'getTeacherClassStats',
  'getTeacherClassGradeDistribution',
  'listTeacherClassAttendanceTrend',
  'getTeacherClassStudentDetail',
  'listTeacherExams',
  'listTeacherExamScores',
  'saveTeacherExamScores',
]) {
  assert.ok(apiSource.includes(`export function ${fn}`), `api/school.ts 缺少 ${fn}`);
}

assert.ok(apiSource.includes('export interface SchoolStudentAcademicOverview'), '缺少学业总览类型');
assert.ok(apiSource.includes('export interface SchoolTeacherGradeDistribution'), '缺少成绩分布类型');
assert.ok(apiSource.includes('export interface SaveTeacherExamScoresInput'), '缺少考试分数保存入参');
assert.ok(apiSource.includes('export const SCHOOL_CLASS_STATUS_TEXT'), '缺少教学班状态文案');

// 3. 学生端学业档案页
assert.ok(academicSource.includes('getStudentAcademicOverview'), 'academic.vue 未取学业总览');
assert.ok(academicSource.includes('listStudentGradeSummaries'), 'academic.vue 未取学期成绩汇总');
assert.ok(academicSource.includes('getStudentToday'), 'academic.vue 未取今日安排');
assert.ok(academicSource.includes('listStudentDormitoryHistory'), 'academic.vue 未取宿舍历史');
assert.ok(academicSource.includes('getStudentDormitory'), 'academic.vue 宿舍刷新未走专用端点');
assert.ok(
  academicSource.includes("toastError(error, '宿舍信息刷新失败')"),
  'academic.vue 宿舍刷新失败必须提示'
);
assert.ok(academicSource.includes("@retry=\"load\""), 'academic.vue 缺少重试');

// 4. 教师端教学班分析页
assert.ok(classSource.includes('getTeacherTeachingClass'), 'teaching-class.vue 未取班况');
assert.ok(classSource.includes('getTeacherClassStats'), 'teaching-class.vue 未取统计');
assert.ok(classSource.includes('getTeacherClassGradeDistribution'), 'teaching-class.vue 未取成绩分布');
assert.ok(classSource.includes('listTeacherClassAttendanceTrend'), 'teaching-class.vue 未取考勤趋势');
assert.ok(classSource.includes('listTeacherClassStudents'), 'teaching-class.vue 未取名册');
assert.ok(classSource.includes('getTeacherClassStudentDetail'), 'teaching-class.vue 未取学生档案');
assert.ok(classSource.includes("toastError(error, '学生档案加载失败')"), 'teaching-class.vue 学生档案失败必须提示');
assert.ok(
  classSource.includes('listTeacherTeachingClasses'),
  'teaching-class.vue 磁贴进入需要先取任教教学班'
);
assert.ok(
  classSource.includes('total > 0 ? `${Math.round((row.count / total) * 100)}%` : \'0%\''),
  'teaching-class.vue 分布条需防除零'
);

// 5. 教师端考试评分页：写操作必须 catch 后提示，且在 finally 之后才提示，避免被 hideLoading 吞掉
assert.ok(examSource.includes('listTeacherExams'), 'exam-scores.vue 未取考试列表');
assert.ok(examSource.includes('listTeacherExamScores'), 'exam-scores.vue 未取考试分数');
assert.ok(examSource.includes('saveTeacherExamScores'), 'exam-scores.vue 未保存考试分数');
assert.ok(
  examSource.includes("toastError(failure, '考试分数保存失败，请稍后重试')"),
  'exam-scores.vue 保存失败必须提示'
);
assert.ok(
  examSource.includes('let failure: unknown = null;') && examSource.includes('} finally {'),
  'exam-scores.vue 需用 failure 变量把提示挪到 finally 之后'
);
assert.ok(
  examSource.includes('if (!Number.isFinite(numeric) || numeric < 0 || numeric > exam.maxScore)'),
  'exam-scores.vue 保存前需校验分数区间'
);

// 6. 学生端课程详情页：成绩单下钻，教学班标识缺失时不下钻
assert.ok(courseSource.includes('getStudentCourseDetail'), 'course-detail.vue 未取课程详情');
assert.ok(courseSource.includes('detail.publishedGrade'), 'course-detail.vue 未展示本人成绩');
assert.ok(courseSource.includes('detail.sessions'), 'course-detail.vue 未展示课次');
assert.ok(gradesSource.includes('openCourse'), 'grades.vue 缺少下钻函数');
assert.ok(
  gradesSource.includes('`/pages/school/course-detail?teachingClassId=${row.teachingClassId}&schoolId=${schoolId.value}`'),
  'grades.vue 未跳转课程详情'
);
assert.ok(
  gradesSource.includes('if (!row.teachingClassId) {'),
  'grades.vue 需在教学班标识缺失时不下钻'
);

// 7. 路由注册与入口磁贴
for (const page of ['academic', 'teaching-class', 'exam-scores', 'course-detail']) {
  assert.ok(pagesJsonSource.includes(`"path": "pages/school/${page}"`), `pages.json 未注册 ${page}`);
}
assert.ok(
  schoolIndexSource.includes('url: `/pages/school/academic?schoolId=${schoolId}`'),
  'school/index.vue 缺少学业档案入口'
);
assert.ok(
  schoolIndexSource.includes('url: `/pages/school/teaching-class?schoolId=${schoolId}`'),
  'school/index.vue 缺少教学班入口'
);
assert.ok(
  schoolIndexSource.includes('url: `/pages/school/exam-scores?schoolId=${schoolId}`'),
  'school/index.vue 缺少考试评分入口'
);

console.log(`[PASS] UniAppWork 校园学业档案与教学班分析 ${covered.length} 条端点契约全部对齐 Core。`);
