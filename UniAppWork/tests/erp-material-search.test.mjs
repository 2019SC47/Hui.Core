import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const material = fs.readFileSync(path.join(project, 'src/pages/erp/material.vue'), 'utf8');

test('物料查询不把请求失败当成未命中', () => {
  assert.doesNotMatch(material, /getMaterialByCode\([^)]*\)\.catch\(/, '断网或 401 不能被吞成 null');
  assert.match(material, /catch \(error\)[\s\S]*?state\.value = 'error'[\s\S]*?toastError\(error, '物料查询失败'\)/);
  assert.match(material, /material\.value = await getMaterialByCode\(value\);/);
});

test('错误态先于未命中渲染，且能原地重试', () => {
  const errorBranch = material.indexOf("state === 'error'");
  const hitBranch = material.indexOf('v-else-if="material"');
  assert.ok(errorBranch > 0 && hitBranch > errorBranch, '错误分支必须在未命中之前');
  assert.match(material, /网络或权限异常[\s\S]*?未判定为不存在/);
  assert.match(material, /@tap="search">重新查询/);
});

test('清空输入同时清掉旧结果与错误态', () => {
  assert.match(material, /function clearCode\(\)[\s\S]*?material\.value = null;[\s\S]*?state\.value = 'ready';/);
});
