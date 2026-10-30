import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function load(relativePath) {
  const source = readFileSync(new URL(relativePath, import.meta.url), 'utf8');
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('module', 'exports', code)(module, module.exports);
  return module.exports;
}

const { buildTrackingUrl } = load('../src/utils/mall-tracking.ts');

test('tracking template substitutes and encodes the waybill number', () => {
  const url = buildTrackingUrl('https://track.example/q?no={trackingNo}&from={trackingNo}', 'SF 1/2');
  assert.equal(url, 'https://track.example/q?no=SF%201%2F2&from=SF%201%2F2');
});

test('missing placeholder, empty number, and non-http schemes are not links', () => {
  assert.equal(buildTrackingUrl('https://track.example', 'SF1'), null);
  assert.equal(buildTrackingUrl('https://track.example/?no={trackingNo}', '  '), null);
  assert.equal(buildTrackingUrl('javascript:alert({trackingNo})', 'SF1'), null);
  assert.equal(buildTrackingUrl('not a url {trackingNo}', 'SF1'), null);
});

test('order page uses the user delivery company list and does not print the company id', () => {
  const view = readFileSync(new URL('../src/pages/mall/order.vue', import.meta.url), 'utf8');
  const api = readFileSync(new URL('../src/api/mall.ts', import.meta.url), 'utf8');
  const config = readFileSync(new URL('../src/config/index.ts', import.meta.url), 'utf8');
  assert.match(config, /deliveryCompanies: '\/api\/v1\/mall\/delivery-companies'/);
  assert.match(api, /API_PATHS\.shop\.deliveryCompanies/);
  assert.match(view, /getDeliveryCompanies/);
  assert.match(view, /buildTrackingUrl/);
  assert.match(view, /查看物流轨迹/);
  assert.match(view, /跟踪链接已复制，请在浏览器中打开/);
  assert.match(view, /物流跟踪地址没有加载成功/);
  assert.doesNotMatch(view, /\{\{\s*[^}]*deliveryCompanyId/);
});
