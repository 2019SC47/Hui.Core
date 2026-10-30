import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function compile(source, modules, exported = '') {
  const code = ts.transpileModule(source + '\n' + exported, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => {
    assert.ok(name in modules, `Unexpected import: ${name}`);
    return modules[name];
  }, module, module.exports);
  return module.exports;
}

function getDiskApi() {
  const calls = [];
  const http = {
    get: async (path, config) => {
      calls.push(['get', path, config]);
      return config?.responseType === 'blob' ? new Blob(['mock-binary']) : {};
    },
    post: async (path, payload, config) => {
      calls.push(['post', path, payload, config]);
      return 'new-id';
    },
    delete: async (path, config) => {
      calls.push(['delete', path, config]);
    },
  };
  const source = readFileSync(new URL('../src/api/modules/disk.ts', import.meta.url), 'utf8');
  return { ...compile(source, { '@/api/http': { default: http } }), calls };
}

test('AT06: CloudDisk API endpoint mapping and parameter contracts', async () => {
  const api = getDiskApi();

  await api.getEntries('folder-root');
  assert.equal(api.calls[0][1], '/v1/disk/entries');
  assert.equal(api.calls[0][2].params.parentId, 'folder-root');

  await api.createFolder('My Documents', 'folder-root');
  assert.equal(api.calls[1][1], '/v1/disk/folders');
  assert.deepEqual(api.calls[1][2], { name: 'My Documents', parentId: 'folder-root' });

  await api.deleteEntry('entry-123');
  assert.equal(api.calls[2][1], '/v1/disk/entries/entry-123');

  await api.getRecycleBin();
  assert.equal(api.calls[3][1], '/v1/disk/recycle-bin');

  await api.restoreEntry('entry-123');
  assert.equal(api.calls[4][1], '/v1/disk/recycle-bin/entry-123/restore');

  await api.permanentlyDelete('entry-123');
  assert.equal(api.calls[5][1], '/v1/disk/recycle-bin/entry-123');

  await api.emptyRecycleBin();
  assert.equal(api.calls[6][1], '/v1/disk/recycle-bin');

  await api.getUsage();
  assert.equal(api.calls[7][1], '/v1/disk/usage');
});

test('AT06: File download enforces binary blob responseType', async () => {
  const api = getDiskApi();

  await api.downloadFile('file-999');
  assert.equal(api.calls[0][1], '/v1/disk/files/file-999/content');
  assert.equal(api.calls[0][2].responseType, 'blob');
});

test('AT06: Public share reading and downloading enforce skipAuthRefresh to avoid credentials pollution', async () => {
  const api = getDiskApi();

  await api.getPublicShare('share-token-abc', 'sub-folder');
  assert.equal(api.calls[0][1], '/v1/disk/public/share-token-abc');
  assert.equal(api.calls[0][2].params.parentId, 'sub-folder');
  assert.equal(api.calls[0][2].skipAuthRefresh, true);

  await api.downloadPublicFile('share-token-abc', 'file-456');
  assert.equal(api.calls[1][1], '/v1/disk/public/share-token-abc/files/file-456/content');
  assert.equal(api.calls[1][2].responseType, 'blob');
  assert.equal(api.calls[1][2].skipAuthRefresh, true);
});

test('AT06: Share creation handles expireHours conversion and revokeShare endpoint', async () => {
  const api = getDiskApi();

  await api.createShare('file-1', 24);
  assert.equal(api.calls[0][1], '/v1/disk/shares');
  assert.deepEqual(api.calls[0][2], { entryId: 'file-1', expireHours: 24 });

  await api.createShare('file-2', 0);
  assert.deepEqual(api.calls[1][2], { entryId: 'file-2', expireHours: null });

  await api.revokeShare('share-99');
  assert.equal(api.calls[2][1], '/v1/disk/shares/share-99');
});

test('AT06: PublicShareView parseShareToken extracts valid tokens from bare strings, routes and URLs', () => {
  const source = readFileSync(new URL('../src/views/disk/PublicShareView.vue', import.meta.url), 'utf8');
  const match = source.match(/function parseShareToken\(input: string\): string \{([\s\S]*?)\n\}/);
  assert.ok(match, 'parseShareToken function found in PublicShareView.vue');

  const parseShareToken = new Function('input', match[1]);

  // Bare token
  assert.equal(parseShareToken('abc123xyz'), 'abc123xyz');
  // With query and hash
  assert.equal(parseShareToken('abc123xyz?from=wechat#hash'), 'abc123xyz');
  // Web route format
  assert.equal(parseShareToken('/share/token-alpha-beta'), 'token-alpha-beta');
  // Disk share format
  assert.equal(parseShareToken('/disk/share/token-gamma-delta'), 'token-gamma-delta');
  // Core API URL format
  assert.equal(parseShareToken('http://localhost:5000/api/v1/disk/public/token-omega-777'), 'token-omega-777');
});

test('AT06: DiskView formatSize formats byte sizes across multiple thresholds', () => {
  const source = readFileSync(new URL('../src/views/disk/DiskView.vue', import.meta.url), 'utf8');
  const match = source.match(/function formatSize\(size\?: number \| null\): string \{([\s\S]*?)\n\}/);
  assert.ok(match, 'formatSize function found in DiskView.vue');

  const formatSize = new Function('size', match[1]);

  assert.equal(formatSize(null), '—');
  assert.equal(formatSize(undefined), '—');
  assert.equal(formatSize(0), '—');
  assert.equal(formatSize(512), '512 B');
  assert.equal(formatSize(1024), '1.0 KB');
  assert.equal(formatSize(1536), '1.5 KB');
  assert.equal(formatSize(1024 * 1024), '1.0 MB');
  assert.equal(formatSize(50 * 1024 * 1024), '50.0 MB');
  assert.equal(formatSize(2.5 * 1024 * 1024 * 1024), '2.5 GB');
});
