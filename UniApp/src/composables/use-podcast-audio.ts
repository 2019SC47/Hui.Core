import { ref } from 'vue';
import { formatDuration, toFileUrl } from '@/utils/format';
import { canRetryAudio, describeAudioError } from '@/utils/podcastPlayback';

export interface PodcastAudioTrack {
  /** 站内相对或绝对音频地址，内部统一补全为绝对地址。 */
  url: string;
  /** 微信小程序 BackgroundAudioManager 要求 title 非空才起播，这里统一传「单集 - 专辑」。 */
  title: string;
}

/**
 * 跨端播客播放器：
 * - H5：uni-h5 运行时没有 getBackgroundAudioManager，用 InnerAudioContext（内部即 HTMLAudioElement）。
 * - 小程序 / App：用 BackgroundAudioManager，切 src 自动起播，锁屏可继续控制。
 * 两端只向页面暴露同一组状态与动作，播放条 UI 不感知平台差异。
 */
export function usePodcastAudio() {
  const playing = ref(false);
  const failed = ref(false);
  const errorText = ref('');
  const progressText = ref('');
  let loadedTrack: PodcastAudioTrack | null = null;

  function tick(current: number, total: number): void {
    progressText.value = total > 0 ? `${formatDuration(current)} / ${formatDuration(total)}` : formatDuration(current);
  }

  function stopLocalState(): void {
    playing.value = false;
  }

  /** 失败态只对当前已装载的音轨生效，空 src 或切轨后的迟到事件不改状态。 */
  function markFailed(result?: { errCode?: number }): void {
    playing.value = false;
    if (!loadedTrack) {
      return;
    }

    failed.value = true;
    errorText.value = describeAudioError(result?.errCode);
  }

  function clearFailure(): void {
    failed.value = false;
    errorText.value = '';
  }

  // #ifdef H5
  const inner = uni.createInnerAudioContext();
  inner.onTimeUpdate(() => tick(inner.currentTime, inner.duration));
  inner.onPlay(() => {
    playing.value = true;
    clearFailure();
  });
  inner.onPause(stopLocalState);
  inner.onEnded(stopLocalState);
  inner.onStop(stopLocalState);
  inner.onError(markFailed);
  // #endif

  // #ifndef H5
  const background = uni.getBackgroundAudioManager();
  background.onTimeUpdate(() => tick(background.currentTime, background.duration));
  background.onPlay(() => {
    playing.value = true;
    clearFailure();
  });
  background.onPause(stopLocalState);
  background.onEnded(stopLocalState);
  background.onStop(stopLocalState);
  background.onError(markFailed);
  // #endif

  function load(track: PodcastAudioTrack): void {
    // #ifdef H5
    inner.stop();
    inner.src = toFileUrl(track.url);
    inner.play();
    // #endif
    // #ifndef H5
    // 微信端 title 必须在 src 之前给值，且设置 src 即自动播放，不需要再调 play。
    background.title = track.title;
    background.coverImgUrl = '';
    background.src = toFileUrl(track.url);
    // #endif
  }

  /** 装载并立即播放一集。 */
  function playTrack(track: PodcastAudioTrack): void {
    loadedTrack = track;
    progressText.value = '';
    clearFailure();
    load(track);
  }

  /** 失败后重新装载同一地址：只调 play 不会让已出错的 InnerAudioContext 重新拉流。 */
  function retry(): boolean {
    if (!loadedTrack || !canRetryAudio(loadedTrack.url)) {
      return false;
    }

    playing.value = false;
    progressText.value = '';
    clearFailure();
    load(loadedTrack);
    return true;
  }

  /** 播放条的播放 / 暂停切换；失败时这一下就是重试。 */
  function toggle(): void {
    if (failed.value) {
      retry();
      return;
    }

    // #ifdef H5
    if (playing.value) {
      inner.pause();
    } else {
      inner.play();
    }
    // #endif
    // #ifndef H5
    if (playing.value) {
      background.pause();
    } else {
      background.play();
    }
    // #endif
  }

  /** 页面隐藏时暂停，保留当前音轨便于回到页面后继续播。 */
  function pause(): void {
    // #ifdef H5
    inner.pause();
    // #endif
    // #ifndef H5
    background.pause();
    // #endif
  }

  /** 离开页面（onUnload）必须收口，避免小程序后台继续出声。 */
  function stop(): void {
    // #ifdef H5
    inner.stop();
    // #endif
    // #ifndef H5
    background.stop();
    // #endif
    stopLocalState();
    loadedTrack = null;
    clearFailure();
    progressText.value = '';
  }

  function destroy(): void {
    stop();
    // #ifdef H5
    inner.destroy();
    // #endif
  }

  return { playing, failed, errorText, progressText, playTrack, toggle, pause, retry, stop, destroy };
}
