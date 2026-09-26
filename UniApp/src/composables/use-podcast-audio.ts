import { ref } from 'vue';
import { formatDuration, toFileUrl } from '@/utils/format';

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
  const progressText = ref('');

  function tick(current: number, total: number): void {
    progressText.value = total > 0 ? `${formatDuration(current)} / ${formatDuration(total)}` : formatDuration(current);
  }

  function stopLocalState(): void {
    playing.value = false;
  }

  // #ifdef H5
  const inner = uni.createInnerAudioContext();
  inner.onTimeUpdate(() => tick(inner.currentTime, inner.duration));
  inner.onPlay(() => {
    playing.value = true;
  });
  inner.onPause(stopLocalState);
  inner.onEnded(stopLocalState);
  inner.onStop(stopLocalState);
  inner.onError(stopLocalState);
  // #endif

  // #ifndef H5
  const background = uni.getBackgroundAudioManager();
  background.onTimeUpdate(() => tick(background.currentTime, background.duration));
  background.onPlay(() => {
    playing.value = true;
  });
  background.onPause(stopLocalState);
  background.onEnded(stopLocalState);
  background.onStop(stopLocalState);
  // #endif

  /** 装载并立即播放一集。 */
  function playTrack(track: PodcastAudioTrack): void {
    progressText.value = '';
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

  /** 播放条的播放 / 暂停切换。 */
  function toggle(): void {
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
    progressText.value = '';
  }

  function destroy(): void {
    stop();
    // #ifdef H5
    inner.destroy();
    // #endif
  }

  return { playing, progressText, playTrack, toggle, pause, stop, destroy };
}
