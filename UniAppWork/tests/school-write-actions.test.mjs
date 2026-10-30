import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const apiSource = fs.readFileSync(path.join(root, 'src/api/school.ts'), 'utf8');
const markSource = fs.readFileSync(path.join(root, 'src/pages/school/attendance-mark.vue'), 'utf8');
const entrySource = fs.readFileSync(path.join(root, 'src/pages/school/grade-entry.vue'), 'utf8');
const reviewSource = fs.readFileSync(path.join(root, 'src/pages/school/leave-review.vue'), 'utf8');

console.log('>>> [UniAppWork] 运行 School 写操作在途锁与失败保留回归测试...');

/** 按函数名截取源码片段，避免整页正则跨到相邻的写操作。 */
function bodyOf(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  assert.ok(start >= 0, `找不到 ${startMarker}`);
  const end = source.indexOf(endMarker, start + startMarker.length);
  assert.ok(end > start, `找不到 ${startMarker} 之后的 ${endMarker}`);
  return source.slice(start, end);
}

// 0. 页面真实调用的端点函数必须存在，不允许测试自造接口
for (const fn of ['saveTeacherAttendance', 'saveTeacherGrade', 'submitTeacherGrades', 'reviewTeacherLeave']) {
  assert.ok(apiSource.includes(`export function ${fn}`), `api/school.ts 缺少 ${fn}`);
}

// 1. 考勤点名：写锁 + 失败提示 + 失败不清空名单 + 错误态可重试
const markSave = bodyOf(markSource, 'async function save()', 'onLoad(');
assert.match(markSource, /const saving = ref\(false\)/, 'attendance-mark 缺少 saving 锁');
assert.match(markSource, /:disabled="saving"/, '点名提交按钮必须绑定 :disabled="saving"');
assert.match(markSave, /if \(saving\.value \|\| !rows\.value\.length\)/, '点名提交前必须判断在途锁');
assert.match(markSave, /finally \{\s*saving\.value = false;/, '点名提交必须在 finally 复位锁');
assert.match(markSave, /catch \(error\) \{\s*toastError\(error, '提交失败'\);\s*\}/, '点名失败必须 toastError 且不改动名单');
assert.ok(!/rows\.value\s*=\s*\[\]/.test(markSave), '点名失败不能清空用户已点的名单');
assert.match(markSource, /state\.value = 'error'/, '点名加载失败必须进入 error 态');
assert.match(markSource, /:error-text="errorText"/, '点名错误态必须展示错误文案');
assert.match(markSource, /@retry="load"/, '点名错误态必须能原地重试');

// 2. 成绩录入：确认框前占锁，取消释放；保存失败保留编辑面板与已填分数
assert.match(entrySource, /:disabled="submitting"/, '整班提交按钮必须绑定 :disabled="submitting"');
assert.match(entrySource, /if \(!row \|\| !teachingClassId \|\| saving\.value\)/, '单生保存必须有在途锁');
const entryClose = bodyOf(entrySource, 'function closeEditor()', 'function toScore(');
assert.match(entryClose, /if \(saving\.value\) \{\s*return;/, '保存中不能关闭编辑面板');

const entrySubmit = bodyOf(entrySource, 'async function submitGrades()', 'onLoad(');
const submitLockIndex = entrySubmit.indexOf('submitting.value = true;');
const confirmIndex = entrySubmit.indexOf('await showConfirm(');
assert.ok(submitLockIndex > 0, '整班提交必须有 submitting 锁');
assert.ok(confirmIndex > submitLockIndex, '整班提交必须先占锁再弹确认框，防止连点弹两次');
assert.match(
  entrySubmit,
  /if \(!\(await showConfirm\([\s\S]*?\)\)\) \{\s*submitting\.value = false;\s*return;\s*\}/,
  '确认框取消必须释放锁，且不能当成请求失败'
);
assert.match(entrySubmit, /catch \(error\) \{\s*toastError\(error, '提交失败'\);\s*\}/, '整班提交失败必须 toastError');
assert.match(entrySubmit, /finally \{\s*submitting\.value = false;/, '整班提交必须在 finally 复位锁');
assert.match(
  entrySubmit,
  /showToast\('成绩已提交', 'success'\);[\s\S]*?await loadGrades\(\)\.catch\(\(\) => \{\}\);/,
  '提交成功后的列表刷新失败不能落入提交失败提示'
);

const entrySave = bodyOf(entrySource, 'async function saveEditor()', 'async function submitGrades()');
assert.match(entrySave, /catch \(error\) \{\s*toastError\(error, '保存失败'\);\s*\}/, '单生保存失败必须 toastError');
assert.ok(
  !/catch \(error\) \{[\s\S]{0,80}closeEditor\(\)/.test(entrySave),
  '单生保存失败不能关闭面板，否则用户已填分数丢失'
);
assert.ok(
  !/catch \(error\) \{[\s\S]{0,80}editForm\.value\s*=/.test(entrySave),
  '单生保存失败不能重置 editForm'
);
assert.match(
  entrySave,
  /finally \{\s*saving\.value = false;\s*\}\s*if \(!saved\) \{\s*return;\s*\}[\s\S]*?closeEditor\(\);/,
  '只有保存成功后才允许关闭编辑面板'
);
assert.match(entrySource, /:class="\{ 'is-disabled': saving \}"/, '编辑面板按钮必须体现保存中禁用');
assert.match(entrySource, /if \(classError\.value\) \{\s*return 'error';/, '教学班失败必须走独立 error 态');
assert.match(entrySource, /:error-text="pageErrorText"/, '错误态必须展示真正失败那次的文案');
assert.match(entrySource, /@retry="reload"/, '错误态必须能原地重试');

// 3. 请假审核：行级锁覆盖意见输入与请求，取消不落入请求失败分支
assert.match(reviewSource, /const actingId = ref\(''\)/, 'leave-review 缺少行级在途锁');
const reviewBody = bodyOf(reviewSource, 'async function onReview(', 'onLoad(');
const reviewLockIndex = reviewBody.indexOf('actingId.value = row.id;');
const promptIndex = reviewBody.indexOf('await promptText(');
assert.ok(reviewLockIndex > 0, '请假审核必须先取得行级锁');
assert.ok(promptIndex > reviewLockIndex, '请假审核必须先占锁再弹意见框');
assert.match(reviewBody, /if \(actingId\.value\) \{\s*return;\s*\}/, '请假审核在途时必须直接返回');
assert.match(reviewBody, /if \(comment === null\) \{\s*actingId\.value = '';\s*return;\s*\}/, '取消意见框必须释放锁且直接返回');
const reviewCatchIndex = reviewBody.indexOf('} catch (error) {');
const reviewCatch = reviewBody.slice(reviewCatchIndex, reviewBody.indexOf('} finally', reviewCatchIndex));
assert.ok(!reviewCatch.includes('comment === null'), '取消与请求失败不能共用 catch');
assert.ok(reviewCatch.includes("toastError(error, '处理失败')"), '请假审核失败必须 toastError');
assert.match(reviewBody, /finally \{\s*actingId\.value = '';/, '请假审核必须在 finally 释放锁');
assert.match(
  reviewBody,
  /showToast\(approved \? '已批准' : '已驳回', 'success'\);[\s\S]*?await reload\(\)\.catch\(\(\) => \{\}\);/,
  '审核成功后的刷新失败不能落入处理失败提示'
);
assert.equal(
  (reviewSource.match(/:class="\{ 'is-disabled': actingId === row\.id \}"/g) || []).length,
  2,
  '批准与驳回按钮都要绑定在途禁用态'
);
assert.match(reviewSource, /:state="list\.state\.value"/, '请假审核列表必须用分页三态');
assert.match(reviewSource, /:error-text="list\.errorText\.value"/, '请假审核错误态必须展示错误文案');
assert.match(reviewSource, /@retry="reload"/, '请假审核错误态必须能原地重试');

console.log('[PASS] UniAppWork School 写操作在途锁、失败保留与确认取消分离回归通过');
