import { toDurationSeconds } from '@/utils/podcast-admin';

/**
 * 读取本地音频时长：InnerAudioContext 两端都能装载临时文件，
 * 但 duration 要等 canplay 或首次 timeupdate 才可读，所以带超时兜底。
 * 取不到就返回 0，由界面提示手填，不猜一个值发给服务端。
 */
export function readAudioDuration(filePath: string, timeoutMs = 4000): Promise<number> {
  return new Promise((resolve) => {
    const audio = uni.createInnerAudioContext();
    let settled = false;
    let timer = 0;

    function finish(): void {
      if (settled) {
        return;
      }

      settled = true;
      if (timer) {
        clearTimeout(timer);
      }
      audio.destroy();
      resolve(toDurationSeconds(audio.duration));
    }

    function take(): void {
      if (toDurationSeconds(audio.duration) > 0) {
        finish();
      }
    }

    timer = setTimeout(finish, timeoutMs) as unknown as number;
    audio.onCanplay(take);
    audio.onTimeUpdate(take);
    audio.onError(finish);
    audio.src = filePath;
  });
}
