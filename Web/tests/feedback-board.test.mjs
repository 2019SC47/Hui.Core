import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function compile(source, modules, exported = '') {
  const code = ts.transpileModule(source + '\n' + exported, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)((name) => {
    assert.ok(name in modules, `Unexpected import: ${name}`);
    return modules[name];
  }, module, module.exports);
  return module.exports;
}

function getApi() {
  const calls = [];
  const http = {
    get: async (path, config) => {
      calls.push(['get', path, config]);
      return {};
    },
    post: async (path, payload) => {
      calls.push(['post', path, payload]);
      return {};
    },
    delete: async (path) => {
      calls.push(['delete', path]);
      return {};
    },
  };
  const source = readFileSync(new URL('../src/api/modules/feedback.ts', import.meta.url), 'utf8');
  return { ...compile(source, { '@/api/http': { default: http } }), calls };
}

test('feedback board list and detail call public v1 endpoints without authentication requirement', async () => {
  const api = getApi();
  await api.getFeedbackBoard({ pageIndex: 1, pageSize: 15, productCode: 'web' });
  await api.getFeedbackBoardDetail('test-suggestion-id');

  assert.equal(api.calls[0][0], 'get');
  assert.equal(api.calls[0][1], '/v1/feedback/board');
  assert.equal(api.calls[0][2].params.pageIndex, 1);
  assert.equal(api.calls[0][2].params.productCode, 'web');

  assert.equal(api.calls[1][0], 'get');
  assert.equal(api.calls[1][1], '/v1/feedback/board/test-suggestion-id');
});

test('feature suggestion publish and unpublish use exact author endpoints', async () => {
  const api = getApi();
  await api.publishFeedback('feature-id');
  await api.unpublishFeedback('feature-id');

  assert.equal(api.calls[0][0], 'post');
  assert.equal(api.calls[0][1], '/v1/feedback/feature-id/publish');

  assert.equal(api.calls[1][0], 'post');
  assert.equal(api.calls[1][1], '/v1/feedback/feature-id/unpublish');
});

test('suggestion voting and cancellation route through POST and DELETE on /vote', async () => {
  const api = getApi();
  await api.voteFeedback('suggestion-id');
  await api.unvoteFeedback('suggestion-id');

  assert.equal(api.calls[0][0], 'post');
  assert.equal(api.calls[0][1], '/v1/feedback/suggestion-id/vote');

  assert.equal(api.calls[1][0], 'delete');
  assert.equal(api.calls[1][1], '/v1/feedback/suggestion-id/vote');
});

test('feedback routes order keeps public board routes before generic id route', () => {
  const source = readFileSync(new URL('../src/router/index.ts', import.meta.url), 'utf8');
  const boardIndex = source.indexOf("path: 'feedback/board'");
  const boardDetailIndex = source.indexOf("path: 'feedback/board/:id'");
  const detailIndex = source.indexOf("path: 'feedback/:id'");

  assert.ok(boardIndex > 0, 'feedback/board route must exist');
  assert.ok(boardDetailIndex > boardIndex, 'feedback/board/:id route must follow board list');
  assert.ok(detailIndex > boardDetailIndex, 'feedback/:id must come AFTER board routes to avoid param collision');

  // Anonymous access check: board routes should not require auth
  const boardRouteSnippet = source.substring(boardIndex, boardDetailIndex);
  assert.ok(!boardRouteSnippet.includes('requiresAuth: true'), 'public board must allow anonymous browsing');

  const boardDetailSnippet = source.substring(boardDetailIndex, detailIndex);
  assert.ok(!boardDetailSnippet.includes('requiresAuth: true'), 'public board detail must allow anonymous browsing');
});

test('public feedback DTO types are strictly sanitized without private traces', () => {
  const source = readFileSync(new URL('../src/api/modules/feedback.ts', import.meta.url), 'utf8');
  const boardItemDef = source.substring(
    source.indexOf('export interface FeedbackBoardItem'),
    source.indexOf('export interface FeedbackBoardDetail')
  );
  assert.ok(!boardItemDef.includes('attachments'), 'FeedbackBoardItem must not include attachments');
  assert.ok(!boardItemDef.includes('events'), 'FeedbackBoardItem must not include events');
  assert.ok(!boardItemDef.includes('submitterUserId'), 'FeedbackBoardItem must not leak submitterUserId');

  const boardDetailDef = source.substring(
    source.indexOf('export interface FeedbackBoardDetail'),
    source.indexOf('export interface FeedbackBoardQuery')
  );
  assert.ok(!boardDetailDef.includes('attachments'), 'FeedbackBoardDetail must not include attachments');
  assert.ok(!boardDetailDef.includes('events'), 'FeedbackBoardDetail must not include events');
  assert.ok(!boardDetailDef.includes('submitterUserId'), 'FeedbackBoardDetail must not leak submitterUserId');
});
