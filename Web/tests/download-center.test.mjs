import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function read(relativePath) {
  return readFileSync(new URL(relativePath, import.meta.url), 'utf8');
}

const api = read('../src/api/modules/download.ts');
const view = read('../src/views/download/DownloadCenterView.vue');
const router = read('../src/router/index.ts');
const disk = read('../src/views/disk/DiskView.vue');

test('download client uses the announced task routes and pageIndex', () => {
  assert.match(api, /\/v1\/downloads\/tasks/);
  assert.match(api, /pageIndex/);
  assert.doesNotMatch(api, /params:\s*\{[^}]*\bpage\b/);
  assert.match(api, /sourceType/);
  assert.match(api, /\/ticket/);
  assert.match(api, /\/content/);
  assert.match(api, /ticket_expired|errorCode/);
  assert.match(router, /path: 'download'/);
  assert.match(router, /DownloadCenterView\.vue/);
});

test('download center keeps failed tasks visible and only retries retryable rows', () => {
  assert.match(view, /你还没有下载任务/);
  assert.match(view, /task\.errorMessage/);
  assert.match(view, /task\.retryable/);
  assert.match(view, /ticket_expired/);
  assert.match(view, /sourceType: 'cloud-disk'/);
  assert.match(view, /pageIndex/);
  assert.doesNotMatch(view, /\{\{\s*task\.id\s*\}\}/);
  assert.doesNotMatch(view, /zip|打包/i);
  assert.match(disk, /加入下载任务/);
  assert.match(disk, /sourceId: entry\.id/);
});
