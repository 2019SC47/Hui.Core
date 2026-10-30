import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);

function loadTs(relPath) {
  const fullPath = path.join(root, relPath);
  let source = fs.readFileSync(fullPath, 'utf8');
  source = source.replace(/import\s+[^;]+from\s+['"]@\/[^'"]+['"];?/g, '');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const loaded = { exports: {} };
  new Function('exports', 'module', 'require', transpiled)(loaded.exports, loaded, require);
  return loaded.exports;
}

const {
  OA_SCHEDULE_TITLE_MAX,
  OA_SCHEDULE_TYPE_MAX,
  OA_SCHEDULE_DESCRIPTION_MAX,
  OA_SCHEDULE_TYPE_DEFAULT,
  buildSchedulePayload,
  scheduleListQuery,
  sameScheduleOwner,
  defaultScheduleRange,
} = loadTs('src/api/oa-schedule.ts');

const dtoSource = fs.readFileSync(
  path.join(root, '../Core/modules/OA/Hui.Core.OA.Application.Contracts/OaDtos.cs'),
  'utf8'
);
const saveInput = dtoSource.slice(dtoSource.indexOf('class SaveOaScheduleInput'), dtoSource.indexOf('class OaScheduleDto'));
assert.match(saveInput, /StringLength\(200\)\] public string Title/, '标题上限必须跟 Core');
assert.match(saveInput, /StringLength\(1000\)\] public string\? Description/, '说明上限必须跟 Core');
assert.match(saveInput, /StringLength\(30\)\] public string ScheduleType/, '类型上限必须跟 Core');
assert.equal(OA_SCHEDULE_TITLE_MAX, 200);
assert.equal(OA_SCHEDULE_DESCRIPTION_MAX, 1000);
assert.equal(OA_SCHEDULE_TYPE_MAX, 30);
assert.equal(OA_SCHEDULE_TYPE_DEFAULT, 'WORK');
assert.doesNotMatch(saveInput, /AttendanceStatus/, '日程保存入参没有签到字段');

function draft(overrides = {}) {
  return {
    title: '周会准备',
    scheduleType: ' work ',
    description: '',
    isAllDay: false,
    startDate: '2026-10-21',
    startTime: '09:00',
    endDate: '2026-10-21',
    endTime: '10:00',
    remind: false,
    remindDate: '',
    remindTime: '',
    ...overrides,
  };
}

const saved = buildSchedulePayload(draft());
assert.equal(saved.payload.scheduleType, 'WORK');
assert.equal(saved.payload.title, '周会准备');
assert.equal(saved.payload.description, null);
assert.equal(saved.payload.remindAt, null);
assert.equal(saved.payload.startAt, '2026-10-21T09:00:00');
assert.equal(saved.payload.endAt, '2026-10-21T10:00:00');

const updated = buildSchedulePayload(draft({
  title: '改期',
  scheduleType: 'focus',
  description: '带上材料',
  remind: true,
  remindDate: '2026-10-21',
  remindTime: '08:30',
}));
assert.equal(updated.payload.title, '改期');
assert.equal(updated.payload.scheduleType, 'FOCUS');
assert.equal(updated.payload.description, '带上材料');
assert.equal(updated.payload.remindAt, '2026-10-21T08:30:00');

assert.equal(buildSchedulePayload(draft({ title: '  ' })).error, '请填写日程标题');
assert.equal(buildSchedulePayload(draft({ title: '题'.repeat(201) })).error, '日程标题不能超过 200 字');
assert.equal(buildSchedulePayload(draft({ scheduleType: '  ' })).error, '请填写日程类型');
assert.equal(buildSchedulePayload(draft({ scheduleType: 'A'.repeat(31) })).error, '日程类型不能超过 30 个字符');
assert.equal(buildSchedulePayload(draft({ description: '说'.repeat(1001) })).error, '说明不能超过 1000 字');
assert.equal(buildSchedulePayload(draft({ endTime: '09:00' })).error, '结束时间必须晚于开始时间');
assert.equal(buildSchedulePayload(draft({ endDate: '2026-10-20', endTime: '18:00' })).error, '结束时间必须晚于开始时间');
assert.equal(
  buildSchedulePayload(draft({ remind: true, remindDate: '2026-10-21', remindTime: '09:01' })).error,
  '提醒时间不能晚于日程开始时间'
);
assert.equal(buildSchedulePayload(draft({ remind: true, remindDate: '', remindTime: '' })).error, '请选择提醒时间');
assert.equal(
  buildSchedulePayload(draft({ remind: true, remindDate: '2026-10-21', remindTime: '09:00' })).payload.remindAt,
  '2026-10-21T09:00:00'
);

const allDay = buildSchedulePayload(draft({ isAllDay: true, endDate: '2026-10-22' }));
assert.equal(allDay.payload.isAllDay, true);
assert.equal(allDay.payload.startAt, '2026-10-21T00:00:00');
assert.equal(allDay.payload.endAt, '2026-10-22T23:59:59');
assert.equal(buildSchedulePayload(draft({ isAllDay: true, endDate: '2026-10-20' })).error, '结束时间必须晚于开始时间');

assert.equal(scheduleListQuery('', '2026-10-21').error, '请选择查询时段');
assert.equal(scheduleListQuery('2026-10-22', '2026-10-21').error, '结束日期不能早于开始日期');
assert.deepEqual(scheduleListQuery('2026-10-21', '2026-10-21'), {
  startAt: '2026-10-21T00:00:00',
  endAt: '2026-10-21T23:59:59',
});

const range = defaultScheduleRange(new Date(2026, 9, 21));
assert.equal(range.startDate, '2026-10-21');
assert.equal(range.endDate, '2026-11-20');

assert.equal(sameScheduleOwner('user-a', 'user-a'), true);
assert.equal(sameScheduleOwner('user-a', 'user-b'), false);
assert.equal(sameScheduleOwner('', ''), false);

const listSource = fs.readFileSync(path.join(root, 'src/pages/oa/schedules.vue'), 'utf8');
const formSource = fs.readFileSync(path.join(root, 'src/pages/oa/schedule-form.vue'), 'utf8');
const apiSource = fs.readFileSync(path.join(root, 'src/api/oa.ts'), 'utf8');
const configSource = fs.readFileSync(path.join(root, 'src/config/index.ts'), 'utf8');
const pagesSource = fs.readFileSync(path.join(root, 'src/pages.json'), 'utf8');
const homeSource = fs.readFileSync(path.join(root, 'src/pages/index/index.vue'), 'utf8');
const controllerSource = fs.readFileSync(
  path.join(root, '../Core/modules/OA/Hui.Core.OA.HttpApi/Controllers/OaController.cs'),
  'utf8'
);

assert.match(controllerSource, /\[HttpGet\("schedules"\)\]/);
assert.match(controllerSource, /\[HttpPost\("schedules\/save"\)\]/);
assert.match(controllerSource, /\[HttpDelete\("schedules\/\{id:guid\}"\)\]/);
assert.match(configSource, /schedules: '\/api\/v1\/oa\/schedules'/);
assert.match(configSource, /saveSchedule: '\/api\/v1\/oa\/schedules\/save'/);
assert.match(configSource, /schedule: \(id: string\) => `\/api\/v1\/oa\/schedules\/\$\{id\}`/);
assert.match(apiSource, /export function listOaSchedules/);
assert.match(apiSource, /export function saveOaSchedule/);
assert.match(apiSource, /export function deleteOaSchedule/);
assert.match(apiSource, /if \(input\.id\)/);

assert.match(listSource, /sameScheduleOwner\(requestUserId, getUserId\(\)\)/);
assert.match(listSource, /loadedFor\.value !== requestUserId/);
assert.match(listSource, /items\.value = \[\]/);
assert.match(listSource, /toastError|errorText\.value/);
assert.match(listSource, /这个时段还没有日程/);
assert.match(formSource, /if \(saving\.value \|\| deleting\.value\)/);
assert.match(formSource, /finally \{\s*saving\.value = false/);
assert.match(formSource, /finally \{\s*deleting\.value = false/);
assert.match(formSource, /toastError\(error, '日程保存失败'\)/);
assert.match(formSource, /toastError\(error, '日程删除失败'\)/);
assert.match(formSource, /buildSchedulePayload\(currentDraft\(\)\)/);
assert.match(formSource, /deleteOaSchedule\(editId\.value\)/);
assert.match(formSource, /sameScheduleOwner\(requestUserId, getUserId\(\)\)/);
assert.doesNotMatch(formSource, /AttendanceStatus|签到/);
assert.doesNotMatch(formSource, /WORK',\s*'MEETING'|picker mode="selector"/);

assert.ok(pagesSource.includes('"path": "pages/oa/schedules"'));
assert.ok(pagesSource.includes('"path": "pages/oa/schedule-form"'));
assert.match(homeSource, /url: '\/pages\/oa\/schedules'/);
assert.match(homeSource, /openSchedule\(item\.id\)/);

console.log('[PASS] UniAppWork OA 日程校验、换号隔离与页面契约通过');
