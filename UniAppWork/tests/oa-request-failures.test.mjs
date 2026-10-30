import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const formSource = fs.readFileSync(path.join(root, 'src/pages/oa/request-form.vue'), 'utf8');

console.log('>>> [UniAppWork] 运行 OA 申请提交失败提示回归测试...');

/**
 * UniAppWork 的 utils/request.ts 只 reject、不弹提示。
 * OA 申请表有六类申请，任何一类保存失败都必须给出可读反馈，否则用户点了提交毫无反应。
 */
const requestTypes = [
  { api: 'saveOaVehicleRequest', label: '用车申请提交失败' },
  { api: 'saveOaSealRequest', label: '用印申请提交失败' },
  { api: 'saveOaVisitorRequest', label: '访客申请提交失败' },
  { api: 'saveOaCertificateLoan', label: '证照借用申请提交失败' },
  { api: 'saveOaAssetLoan', label: '资产借用申请提交失败' },
  { api: 'saveOaSupplyRequest', label: '物资领用申请提交失败' },
];

assert.match(formSource, /import\s*\{[^}]*toastError[^}]*\}\s*from\s*'@\/utils\/ui'/, '必须引入 toastError');

for (const { api, label } of requestTypes) {
  assert.ok(formSource.includes(`await ${api}(`), `${api} 调用存在`);
  assert.ok(formSource.includes(label), `${label} 兜底文案存在`);

  // 每个保存调用之后必须能找到 catch + toastError，且都在 finally 之前
  const callIndex = formSource.indexOf(`await ${api}(`);
  const tail = formSource.slice(callIndex, callIndex + 900);
  const catchIndex = tail.indexOf('} catch (error) {');
  const toastIndex = tail.indexOf('toastError(error,');
  const finallyIndex = tail.indexOf('} finally {');
  assert.ok(catchIndex > 0, `${api} 之后必须有 catch`);
  assert.ok(toastIndex > catchIndex, `${api} 的 catch 必须调用 toastError`);
  assert.ok(finallyIndex > toastIndex, `${api} 的提示必须写在 finally 复位之前`);
}

const catchCount = (formSource.match(/\} catch \(error\) \{/g) || []).length;
assert.ok(catchCount >= 6, `申请表至少 6 个 catch（实际 ${catchCount}）`);

console.log('[PASS] UniAppWork OA 申请提交失败提示回归通过');
