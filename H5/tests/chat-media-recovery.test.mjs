import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

/**
 * DEEP21-H5 弱网媒体恢复：聊天图片经受权代理取字节，失败后必须有有限次自动重试，
 * 用尽后进入可点击重试态；重连 / 回到前台要重新开始一轮，不能永远停在「图片加载中」。
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const h5Root = path.resolve(__dirname, '..');

function loadTsModule(relativePath) {
  const filePath = path.join(h5Root, relativePath);
  const source = fs.readFileSync(filePath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;

  const module = { exports: {} };
  new Function('require', 'module', 'exports', transpiled)(() => ({}), module, module.exports);
  return module.exports;
}

function readSource(relativePath) {
  return fs.readFileSync(path.join(h5Root, relativePath), 'utf8');
}

test('DEEP21-H5: 图片失败退避有界，用尽后必须交给手动重试', () => {
  const { MEDIA_MAX_ATTEMPTS, mediaRetryDelay } = loadTsModule('src/utils/chatMedia.ts');

  assert.equal(MEDIA_MAX_ATTEMPTS, 3, '单轮最多尝试 3 次，禁止弱网无限重拉');
  assert.equal(mediaRetryDelay(1), 1500, '首次失败退避 1.5s');
  assert.equal(mediaRetryDelay(2), 5000, '第二次失败退避 5s');
  assert.equal(mediaRetryDelay(3), null, '第三次失败必须停止自动重试');
  assert.equal(mediaRetryDelay(4), null, '已用尽的计数不能重新退回自动重试');
});

test('DEEP21-H5: 详情页不再静默吞掉图片失败，重连与回前台会重试失败图片', () => {
  const view = readSource('src/views/ChatDetailView.vue');

  assert.match(view, /downloadAttachment\(sessionId\.value, message\.id, true\)/, '图片自动重试必须静默错误，避免逐次弹 Toast');
  assert.match(view, /mediaRetryDelay\(failedAttempts\)/, '失败后必须走有界退避');
  assert.match(view, /imageFailed\.value\[message\.id\] = true/, '重试用尽必须落到可见失败态');
  assert.match(view, /onResumed: \(\) => \{[\s\S]*?retryFailedImages\(\)/, '重连成功后要重试失败图片');
  assert.match(view, /function onVisibilityChange\(\)[\s\S]*?retryFailedImages\(\)/, '回到前台要重试失败图片');
});

test('DEEP21-H5: 气泡提供可点击的图片重试入口', () => {
  const bubble = readSource('src/components/ChatBubble.vue');
  assert.match(bubble, /imageFailed\?: boolean/);
  assert.match(bubble, /\$emit\('retryImage', message\)/, '失败气泡必须可点击重试');
  assert.match(bubble, /图片加载失败，点击重试/);
});
