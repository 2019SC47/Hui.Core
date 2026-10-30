import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const configSource = fs.readFileSync(path.join(root, 'src/config/index.ts'), 'utf8');
const apiSource = fs.readFileSync(path.join(root, 'src/api/school.ts'), 'utf8');
const aidViewSource = fs.readFileSync(path.join(root, 'src/pages/school/aid.vue'), 'utf8');
const schoolIndexSource = fs.readFileSync(path.join(root, 'src/pages/school/index.vue'), 'utf8');
const pagesJsonSource = fs.readFileSync(path.join(root, 'src/pages.json'), 'utf8');

console.log('>>> [UniAppWork] 运行学生资助服务闭环测试...');

// 1. API 路由与配置
assert.ok(configSource.includes("aidPrograms: '/api/v1/school/student/aid/programs'"), 'config contains aidPrograms');
assert.ok(configSource.includes("aidApplications: '/api/v1/school/student/aid/applications'"), 'config contains aidApplications');
assert.ok(configSource.includes("cancelAidApplication: (id: string) => `/api/v1/school/student/aid/applications/${id}/cancel`"), 'config contains cancelAidApplication');

// 2. API 接口函数与契约
assert.ok(apiSource.includes('export function listStudentAidPrograms'), 'api exports listStudentAidPrograms');
assert.ok(apiSource.includes('export function submitStudentAid'), 'api exports submitStudentAid');
assert.ok(apiSource.includes('export function listStudentAidApplications'), 'api exports listStudentAidApplications');
assert.ok(apiSource.includes('export function cancelStudentAid'), 'api exports cancelStudentAid');
assert.ok(apiSource.includes('export const SCHOOL_AID_STATUS'), 'api exports SCHOOL_AID_STATUS');
assert.ok(apiSource.includes('export function schoolAidChip'), 'api exports schoolAidChip');

// 3. 页面视图交互与错误防御
assert.ok(aidViewSource.includes('submitStudentAid'), 'aid.vue calls submitStudentAid');
assert.ok(aidViewSource.includes('cancelStudentAid'), 'aid.vue calls cancelStudentAid');
assert.ok(aidViewSource.includes('toastError(error, \'资助申请提交失败\')'), 'aid.vue handles submit failure with toastError');
assert.ok(aidViewSource.includes('toastError(error, \'撤回失败\')'), 'aid.vue handles cancel failure with toastError');
assert.ok(aidViewSource.includes('commandId: newCommandId()') && aidViewSource.includes('expectedRevision: row.revision'), 'cancel passes commandId and expectedRevision');

// 4. 路由注册与导航
assert.ok(pagesJsonSource.includes('"path": "pages/school/aid"'), 'pages.json registers pages/school/aid');
assert.ok(schoolIndexSource.includes("url: `/pages/school/aid?schoolId=${schoolId}`"), 'school/index.vue exposes aid entry');

console.log('[PASS] UniAppWork 学生资助服务 4 项核心断言全部通过！');
