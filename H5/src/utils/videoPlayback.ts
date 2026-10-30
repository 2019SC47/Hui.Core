/** 视频播放失败后的重试口径。开头还没播起来才自动重拉一次，避免弱网把整段视频反复下载。 */

export const PLAYBACK_AUTO_RETRY_DELAY_MS = 1500;

export function shouldAutoRetryPlayback(attempt: number, positionSeconds: number): boolean {
  return attempt < 1 && positionSeconds < 1;
}
