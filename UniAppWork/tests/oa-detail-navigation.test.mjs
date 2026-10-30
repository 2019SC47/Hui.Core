import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const list = fs.readFileSync(path.join(project, 'src/pages/oa/index.vue'), 'utf8');
const detail = fs.readFileSync(path.join(project, 'src/pages/oa/detail.vue'), 'utf8');
const pages = JSON.parse(fs.readFileSync(path.join(project, 'src/pages.json'), 'utf8'));

test('OA 十类列表按当前页签跳转正确的详情类型', () => {
  const mapping = list.match(/const DETAIL_TYPE_BY_TAB:[\s\S]*?= \{([\s\S]*?)\};/);
  assert.ok(mapping, 'OA 列表必须包含页签到详情类型的明确映射');
  const actual = Object.fromEntries(
    [...mapping[1].matchAll(/(\w+): '(\w+)'/g)].map((match) => [match[1], match[2]])
  );
  assert.deepEqual(actual, {
    leaves: 'leave',
    trips: 'trip',
    overtimes: 'overtime',
    expenses: 'expense',
    vehicles: 'vehicle',
    seals: 'seal',
    supplies: 'supply',
    visitors: 'visitor',
    certificates: 'certificate',
    assets: 'asset',
  });
  assert.match(list, /type=\$\{DETAIL_TYPE_BY_TAB\[active\.value\]\}/);
  assert.ok(pages.pages.some((page) => page.path === 'pages/oa/detail'));
});

test('证照和资产详情分别调用真实 OA 详情接口', () => {
  assert.match(detail, /type\.value === 'certificate'[\s\S]*?getOaCertificateLoan\(id\.value\)/);
  assert.match(detail, /type\.value === 'asset'[\s\S]*?getOaAssetLoan\(id\.value\)/);
});
