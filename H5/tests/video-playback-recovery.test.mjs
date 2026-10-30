import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function load(relativePath) {
  const source = fs.readFileSync(path.join(root, relativePath), 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('module', 'exports', output)(module, module.exports);
  return module.exports;
}

test('开头失败只自动重拉一次，播过之后交给重新播放', () => {
  const { PLAYBACK_AUTO_RETRY_DELAY_MS, shouldAutoRetryPlayback } = load('src/utils/videoPlayback.ts');
  assert.equal(PLAYBACK_AUTO_RETRY_DELAY_MS, 1500);
  assert.equal(shouldAutoRetryPlayback(0, 0), true);
  assert.equal(shouldAutoRetryPlayback(0, 12), false);
  assert.equal(shouldAutoRetryPlayback(1, 0), false);
});

test('视频详情把播放失败留在画面上，并能从断点重载', () => {
  const view = fs.readFileSync(path.join(root, 'src/views/VideoDetailView.vue'), 'utf8');
  assert.match(view, /@error="onPlaybackError"/);
  assert.match(view, /暂时无法播放，请重试/);
  assert.match(view, /重新播放/);
  assert.match(view, /shouldAutoRetryPlayback\(playbackAttempt, playbackPosition\.value\)/);
  assert.match(view, /:key="playbackKey"/);
  assert.match(view, /stalled >= 1/);
});
