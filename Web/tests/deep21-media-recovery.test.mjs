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

const {
  MEDIA_AUTO_RETRY_DELAY_MS,
  clampSeekSeconds,
  resolveResumeSeconds,
  shouldAutoRetryPlayback,
} = load('../src/utils/mediaPlayback.ts');

test('只有未起播才自动重拉一次，避免弱网反复下载整段媒体', () => {
  assert.equal(MEDIA_AUTO_RETRY_DELAY_MS, 1500);
  assert.equal(shouldAutoRetryPlayback(0, 0), true);
  assert.equal(shouldAutoRetryPlayback(0, 0.9), true);
  assert.equal(shouldAutoRetryPlayback(0, 1), false);
  assert.equal(shouldAutoRetryPlayback(1, 0), false);
});

test('续播位置挡住片头、片尾、越界与异常值', () => {
  assert.equal(resolveResumeSeconds(null, 600), null);
  assert.equal(resolveResumeSeconds(undefined, 600), null);
  assert.equal(resolveResumeSeconds(Number.NaN, 600), null);
  assert.equal(resolveResumeSeconds(5, 600), null);
  assert.equal(resolveResumeSeconds(89, 100), 89);
  assert.equal(resolveResumeSeconds(90, 100), null);
  assert.equal(resolveResumeSeconds(100, 60), null);
  assert.equal(resolveResumeSeconds(30, 0), 30);
});

test('播客拖动位置不能越过已有时长', () => {
  assert.equal(clampSeekSeconds(12, 60), 12);
  assert.equal(clampSeekSeconds(70, 60), 60);
  assert.equal(clampSeekSeconds(-1, 60), 0);
  assert.equal(clampSeekSeconds(Number.NaN, 60), 0);
  assert.equal(clampSeekSeconds(12, 0), 12);
  assert.equal(clampSeekSeconds(12, Number.NaN), 12);
});

test('视频详情有失败态、手动重试、限次自动重试与断点续播', () => {
  const view = readFileSync(new URL('../src/views/video/VideoDetailView.vue', import.meta.url), 'utf8');
  const player = readFileSync(new URL('../src/components/ArtDanmakuPlayer.vue', import.meta.url), 'utf8');

  assert.match(player, /video:error/);
  assert.match(player, /emit\('error'/);
  assert.match(view, /@error="onPlaybackError"/);
  assert.match(view, /@play="onPlaybackPlaying"/);
  assert.match(view, /暂时无法播放，请检查网络后重试/);
  assert.match(view, /重新播放/);
  assert.match(view, /将从 \{\{ formatDuration\(playbackPosition\) \}\} 继续播放/);
  assert.match(view, /shouldAutoRetryPlayback\(playbackAttempt, playbackPosition\.value\)/);
  assert.match(view, /:key="playbackKey"/);
  assert.match(view, /:initial-time="playbackStartSeconds"/);
  assert.match(view, /resolveResumeSeconds\(video\.value\?\.progressSeconds/);
  assert.match(view, /onBeforeUnmount\(\(\) => window\.clearTimeout\(playbackRetryTimer\)\)/);
});

test('播客音频失败有错误态、限次自动重试、手动重试与断点位置', () => {
  const store = readFileSync(new URL('../src/stores/audio.ts', import.meta.url), 'utf8');
  const player = readFileSync(new URL('../src/components/GlobalAudioPlayer.vue', import.meta.url), 'utf8');

  assert.match(store, /playbackError/);
  assert.match(store, /音频加载失败，请检查网络后重试/);
  assert.match(store, /shouldAutoRetryPlayback\(playbackAttempt, playbackPosition\)/);
  assert.match(store, /playbackAttempt = 1/);
  assert.match(store, /clampSeekSeconds\(targetSeconds, knownDuration\)/);
  assert.match(store, /resumePosition/);
  assert.match(store, /addEventListener\('error'/);
  assert.match(player, /audio\.playbackError/);
  assert.match(player, /audio\.retry\(\)/);
});
