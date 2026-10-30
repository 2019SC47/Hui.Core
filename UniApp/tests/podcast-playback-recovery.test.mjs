import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8');

function compile(relativePath) {
  return ts.transpileModule(read(relativePath), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
}

function load(relativePath) {
  const module = { exports: {} };
  new Function('module', 'exports', compile(relativePath))(module, module.exports);
  return module.exports;
}

function createAudioStub() {
  const handlers = {};
  let srcSets = 0;
  let srcValue = '';

  return {
    title: '',
    coverImgUrl: '',
    currentTime: 0,
    duration: 0,
    paused: true,
    playCalls: 0,
    pauseCalls: 0,
    stopCalls: 0,
    destroyCalls: 0,
    get srcSets() {
      return srcSets;
    },
    get src() {
      return srcValue;
    },
    set src(value) {
      srcValue = value;
      srcSets += 1;
    },
    play() {
      this.playCalls += 1;
      this.paused = false;
      handlers.play?.();
    },
    pause() {
      this.pauseCalls += 1;
      this.paused = true;
      handlers.pause?.();
    },
    stop() {
      this.stopCalls += 1;
      this.paused = true;
      handlers.stop?.();
    },
    destroy() {
      this.destroyCalls += 1;
    },
    onPlay: (fn) => (handlers.play = fn),
    onPause: (fn) => (handlers.pause = fn),
    onStop: (fn) => (handlers.stop = fn),
    onEnded: (fn) => (handlers.ended = fn),
    onError: (fn) => (handlers.error = fn),
    onTimeUpdate: (fn) => (handlers.time = fn),
    emitError(code) {
      handlers.error?.({ errCode: code });
    },
    emitPlay() {
      handlers.play?.();
    },
  };
}

function createAudioHarness() {
  const inner = createAudioStub();
  const background = createAudioStub();
  const podcastPlayback = load('src/utils/podcastPlayback.ts');
  const module = { exports: {} };

  new Function(
    'module',
    'exports',
    'require',
    'uni',
    compile('src/composables/use-podcast-audio.ts')
  )(
    module,
    module.exports,
    (id) => {
      if (id === 'vue') {
        return { ref: (value) => ({ value }) };
      }

      if (id === '@/utils/format') {
        return {
          formatDuration: (seconds) => `${seconds}s`,
          toFileUrl: (url) => (url ? `abs:${url}` : ''),
        };
      }

      if (id === '@/utils/podcastPlayback') {
        return podcastPlayback;
      }

      throw new Error(`未预期的模块依赖：${id}`);
    },
    {
      createInnerAudioContext: () => inner,
      getBackgroundAudioManager: () => background,
    }
  );

  return { audio: module.exports.usePodcastAudio(), inner, background };
}

test('音频错误按 uni errCode 给出可读文案，空地址不进入重试', () => {
  const { describeAudioError, canRetryAudio } = load('src/utils/podcastPlayback.ts');
  assert.equal(describeAudioError(10002), '网络不稳定，播放失败');
  assert.equal(describeAudioError(10003), '音频无法加载，播放失败');
  assert.equal(describeAudioError(10004), '音频无法加载，播放失败');
  assert.equal(describeAudioError(10001), '播放失败，请重试');
  assert.equal(describeAudioError(undefined), '播放失败，请重试');
  assert.equal(canRetryAudio('/files/episode.mp3'), true);
  assert.equal(canRetryAudio('   '), false);
  assert.equal(canRetryAudio(null), false);
});

test('内置音频出错后进入失败态，点播放按钮重新装载同一地址', () => {
  const { audio, inner } = createAudioHarness();

  audio.playTrack({ url: '/files/ep1.mp3', title: '第一集 - 测试专辑' });
  assert.equal(inner.src, 'abs:/files/ep1.mp3');
  assert.equal(audio.playing.value, true);
  assert.equal(audio.failed.value, false);

  inner.emitError(10002);
  assert.equal(audio.playing.value, false);
  assert.equal(audio.failed.value, true);
  assert.equal(audio.errorText.value, '网络不稳定，播放失败');

  audio.toggle();
  assert.equal(audio.failed.value, false);
  assert.equal(audio.errorText.value, '');
  assert.equal(inner.srcSets, 2, '失败后必须重设 src，只调 play 不会重新拉流');
  assert.equal(audio.playing.value, true);
});

test('小程序后台音频的 onError 同样落到失败态，离开页面后不再误报', () => {
  const { audio, background } = createAudioHarness();

  audio.playTrack({ url: '/files/ep2.mp3', title: '第二集 - 测试专辑' });
  assert.equal(background.title, '第二集 - 测试专辑');
  assert.equal(background.src, 'abs:/files/ep2.mp3');

  background.emitError(10003);
  assert.equal(audio.failed.value, true);
  assert.equal(audio.errorText.value, '音频无法加载，播放失败');

  audio.stop();
  assert.equal(audio.failed.value, false);
  background.emitError(10003);
  assert.equal(audio.failed.value, false, 'stop 清掉音轨后迟到的错误事件不该再亮失败态');
});

test('没有装载音轨时 retry 不动作，成功后播放会清掉失败态', () => {
  const { audio, inner } = createAudioHarness();

  assert.equal(audio.retry(), false);

  audio.playTrack({ url: '/files/ep3.mp3', title: '第三集 - 测试专辑' });
  inner.emitError(10001);
  assert.equal(audio.failed.value, true);

  audio.retry();
  assert.equal(audio.failed.value, false);
  inner.emitPlay();
  assert.equal(audio.playing.value, true);
  assert.equal(audio.failed.value, false);
});

test('播客详情把失败态显示在播放条上，按钮触发重试，缺时长不直出 00:00', () => {
  const view = read('src/pages/podcast/detail.vue');
  assert.match(view, /errorText: playbackError/);
  assert.match(view, /if \(failed\.value\) \{\s*touched\.value = true;\s*retry\(\);\s*return;\s*\}/);
  assert.match(view, /点左侧按钮重试/);
  assert.match(view, /v-if="episode\.durationSeconds > 0"/);
});
