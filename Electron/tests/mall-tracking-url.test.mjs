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

const { buildTrackingUrl } = load('../src/utils/mallTracking.ts');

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

test('order detail opens the tracking page through the desktop shell', () => {
  const view = readFileSync(new URL('../src/views/MallOrderDetailView.vue', import.meta.url), 'utf8');
  const api = readFileSync(new URL('../src/api/modules/mall.ts', import.meta.url), 'utf8');
  assert.match(api, /\/v1\/mall\/delivery-companies/);
  assert.match(view, /getDeliveryCompanies/);
  assert.match(view, /buildTrackingUrl/);
  assert.match(view, /openExternal\(trackingUrl\.value\)/);
  assert.match(view, /查看物流轨迹/);
  assert.match(view, /物流跟踪地址没有加载成功/);
  assert.doesNotMatch(view, /\{\{\s*[^}]*deliveryCompanyId/);
});
