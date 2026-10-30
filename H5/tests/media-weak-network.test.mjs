import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8');
}

function load(relativePath) {
  const output = ts.transpileModule(read(relativePath), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  new Function('module', 'exports', output)(module, module.exports);
  return module.exports;
}

const podcastDetail = read('src/views/PodcastDetailView.vue');
const podcastEpisodes = read('src/views/PodcastEpisodesView.vue');
const videoDetail = read('src/views/VideoDetailView.vue');
const videoList = read('src/views/VideoListView.vue');

test('DEEP21-H5-MEDIA-01 播客音频失败有错误层与手动重试，起播成功会清掉', () => {
  assert.match(podcastDetail, /@error="onAudioError"/);
  assert.match(podcastDetail, /@playing="onAudioPlaying"/);
  assert.match(podcastDetail, /@loadedmetadata="onAudioLoadedMetadata"/);
  assert.match(podcastDetail, /音频加载失败，请检查网络后重试/);
  assert.match(podcastDetail, /@click="retryPlayback">重新加载/);

  assert.match(podcastDetail, /function onAudioError\(\) \{\s*if \(current\.value\?\.audioUrl\) \{\s*playbackFailed\.value = true;/);
  assert.match(podcastDetail, /function onAudioPlaying\(\) \{\s*playbackFailed\.value = false;/);
  assert.match(podcastDetail, /playbackFailed\.value = false;\s*current\.value = episode;/, '切集要清掉上一集的失败态');
  assert.match(podcastDetail, /element\.load\(\);\s*void startPlayback\(\);/);
  assert.match(podcastDetail, /element\.currentTime = resumePosition;/, '重新加载后应回到原播放位置');
});

test('DEEP21-H5-MEDIA-02 回前台补判媒体状态；视频隐藏时补报进度', () => {
  assert.match(podcastDetail, /document\.addEventListener\('visibilitychange', onVisibilityChange\)/);
  assert.match(podcastDetail, /document\.removeEventListener\('visibilitychange', onVisibilityChange\)/);
  assert.match(podcastDetail, /audio\.value\?\.error/, '后台期间坏掉的音频回到前台要暴露失败层');

  assert.match(videoDetail, /document\.addEventListener\('visibilitychange', onVisibilityChange\)/);
  assert.match(videoDetail, /document\.removeEventListener\('visibilitychange', onVisibilityChange\)/);
  assert.match(
    videoDetail,
    /document\.visibilityState === 'hidden'\) \{\s*flushProgress\(\);/,
    '隐藏时不补报进度会丢掉最后一段观看位置',
  );
  assert.match(videoDetail, /videoEl\.value\?\.error && !playbackRetryTimer/);
  assert.match(videoDetail, /onBeforeUnmount\(\(\) => \{\s*document\.removeEventListener/);
});

test('DEEP21-H5-MEDIA-03 续播位置不超过时长，时长未知不续播', () => {
  const { resolveResumeSeconds } = load('src/utils/videoProgress.ts');

  assert.equal(resolveResumeSeconds(null, 600), null);
  assert.equal(resolveResumeSeconds(5, 600), null);
  assert.equal(resolveResumeSeconds(60, 600), 60);
  assert.equal(resolveResumeSeconds(300, 300), null, '尾部 10 秒内不续播');
  assert.equal(resolveResumeSeconds(999, 0), null, '时长未知时服务端长进度不能直接 seek');
  assert.equal(resolveResumeSeconds(999, Number.NaN), null);
  assert.equal(resolveResumeSeconds(Number.NaN, 600), null);
  assert.equal(resolveResumeSeconds(999, 600), null, '进度超过时长按结尾处理');
});

test('DEEP21-H5-MEDIA-04 详情页按有效时长校验续播，服务端进度不覆盖本地断点', () => {
  assert.match(videoDetail, /const mediaDuration = Number\.isFinite\(element\.duration\) \? element\.duration : 0;/);
  assert.match(videoDetail, /const duration = video\.value\.durationSeconds > 0 \? video\.value\.durationSeconds : mediaDuration;/);
  assert.match(videoDetail, /resolveResumeSeconds\(video\.value\.progressSeconds, duration\)/);
  assert.match(
    videoDetail,
    /const stalled = playbackPosition\.value;\s*const target = stalled >= 1\s*\? stalled/,
    '本地错误现场断点应优先于服务端进度',
  );
});

test('DEEP21-H5-MEDIA-05 自动重试固定一次上限，手动重试不恢复额度', () => {
  const { shouldAutoRetryPlayback, PLAYBACK_AUTO_RETRY_DELAY_MS } = load('src/utils/videoPlayback.ts');

  assert.equal(PLAYBACK_AUTO_RETRY_DELAY_MS, 1500);
  assert.equal(shouldAutoRetryPlayback(0, 0), true);
  assert.equal(shouldAutoRetryPlayback(0, 0.9), true);
  assert.equal(shouldAutoRetryPlayback(0, 1), false, '已经播过就不该自动重拉');
  assert.equal(shouldAutoRetryPlayback(1, 0), false);
  assert.equal(shouldAutoRetryPlayback(9, 0), false);

  assert.match(videoDetail, /playbackAttempt \+= 1;/);
  assert.match(videoDetail, /playbackAttempt = 1;/, '手动重试重置为 1 而不是 0');
  assert.match(videoDetail, /playbackRetryTimer = 0;\s*playbackKey\.value \+= 1;/);
});

test('DEEP21-H5-MEDIA-06 时长/播放量缺失时列表不出 undefined 或 NaN', () => {
  const { formatCount, formatDuration } = load('src/utils/format.ts');

  assert.equal(formatDuration(undefined), '00:00');
  assert.equal(formatDuration(null), '00:00');
  assert.equal(formatDuration(Number.NaN), '00:00');
  assert.equal(formatCount(undefined), '0');
  assert.equal(formatCount(null), '0');
  assert.equal(formatCount(0), '0');

  assert.match(podcastEpisodes, /formatDuration\(episode\.durationSeconds\)/);
  assert.match(podcastEpisodes, /formatCount\(episode\.playCount\)/);
  assert.match(videoList, /<VideoCard/);
});
